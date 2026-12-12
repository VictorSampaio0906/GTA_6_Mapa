"""Portal de acesso do Atlas de Leonida. Python 3.11+."""
import hashlib
import hmac
import json
import os
import re
import secrets
import smtplib
import sqlite3
import ssl
import sys
import time
from contextlib import closing
from email.message import EmailMessage
from http.cookies import SimpleCookie, CookieError
from pathlib import Path
from urllib.parse import urlsplit
from wsgiref.simple_server import make_server

ROOT = Path(__file__).resolve().parent
LOCAL = os.getenv("ATLAS_LOCAL_TEST") == "1"
BASE_URL = os.getenv("ATLAS_BASE_URL", "http://127.0.0.1:8780" if LOCAL else "").rstrip("/")
WEBHOOK_KEY = os.getenv("ATLAS_WEBHOOK_KEY", "")
PRODUCT = os.getenv("ATLAS_PRODUCT_ID", "atlas-leonida")
SMTP_HOST = os.getenv("ATLAS_SMTP_HOST", "")
SMTP_PORT = int(os.getenv("ATLAS_SMTP_PORT", "465"))
SMTP_FROM = os.getenv("ATLAS_SMTP_FROM", "")
SMTP_USER = os.getenv("ATLAS_SMTP_USER", "")
SMTP_PASSWORD = os.getenv("ATLAS_SMTP_PASSWORD", "")
DATABASE = Path(os.getenv("ATLAS_DB_PATH", ROOT / "data" / "atlas.sqlite3"))
data_text = (ROOT / "dados.js").read_text().strip().removeprefix("window.LEONIDA_DATA=").removesuffix(";")
catalogue = json.loads(data_text)
POINT_IDS = {point[0] for point in catalogue["points"]}
MISSION_IDS = {mission["id"] for mission in catalogue["missions"]}
del data_text, catalogue
STATIC = {
    "/atlas.css": ("atlas.css", "text/css; charset=utf-8"),
    "/atlas.js": ("atlas.js", "text/javascript; charset=utf-8"),
    "/conta.js": ("conta.js", "text/javascript; charset=utf-8"),
}
PRIVATE = {
    "/dados.js": ("dados.js", "text/javascript; charset=utf-8"),
    "/leonida-day.webp": ("leonida-day.webp", "image/webp"),
    "/leonida-night.webp": ("leonida-night.webp", "image/webp"),
}
POST_ROUTES = {
    "/api/login", "/api/logout", "/api/send-link", "/api/activate",
    "/api/progress", "/api/payment-event", "/api/local-test-order",
}
ONE_DAY = 86400
SESSION_AGE = ONE_DAY * 14
TOKEN_AGE = 3600
COOKIE = "atlas_session" if LOCAL else "__Host-atlas_session"

SCHEMA = """
CREATE TABLE IF NOT EXISTS accounts(email TEXT PRIMARY KEY, password TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS orders(
    id TEXT PRIMARY KEY, email TEXT NOT NULL, product TEXT NOT NULL, status TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS orders_access ON orders(email, product, status);
CREATE TABLE IF NOT EXISTS events(id TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS access_tokens(token TEXT PRIMARY KEY, email TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS access_tokens_email ON access_tokens(email);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, email TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS sessions_email ON sessions(email);
CREATE TABLE IF NOT EXISTS point_progress(
    email TEXT NOT NULL, point TEXT NOT NULL, saved INTEGER NOT NULL DEFAULT 0,
    done INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(email, point)
);
CREATE TABLE IF NOT EXISTS limits(scope TEXT NOT NULL, key TEXT NOT NULL, slot INTEGER NOT NULL,
    hits INTEGER NOT NULL, PRIMARY KEY(scope, key, slot)
);
CREATE TABLE IF NOT EXISTS mail_queue(
    email TEXT PRIMARY KEY, attempts INTEGER NOT NULL DEFAULT 0, next_try INTEGER NOT NULL,
    version TEXT NOT NULL
);
"""

HTTP = {
    200: "OK", 202: "Accepted", 400: "Bad Request", 401: "Unauthorized",
    403: "Forbidden", 404: "Not Found", 405: "Method Not Allowed", 409: "Conflict",
    413: "Payload Too Large", 415: "Unsupported Media Type", 429: "Too Many Requests",
    500: "Internal Server Error",
}


class RequestError(Exception):
    def __init__(self, status, message):
        self.status = status
        self.message = message


def configure():
    base = urlsplit(BASE_URL)
    if LOCAL:
        if base.scheme != "http" or base.hostname != "127.0.0.1" or base.path or base.query or base.fragment:
            raise ValueError("O teste local usa http://127.0.0.1:porta.")
    elif (base.scheme != "https" or not base.hostname or base.path or base.query or base.fragment
          or len(WEBHOOK_KEY) < 32 or not SMTP_HOST or not SMTP_FROM):
        raise ValueError("Configure ATLAS_BASE_URL (origem HTTPS), ATLAS_WEBHOOK_KEY, ATLAS_SMTP_HOST e ATLAS_SMTP_FROM.")
    DATABASE.parent.mkdir(parents=True, exist_ok=True)
    with closing(connect()) as db:
        db.execute("PRAGMA journal_mode=WAL")
        db.executescript(SCHEMA)


def connect():
    db = sqlite3.connect(DATABASE, timeout=5)
    db.row_factory = sqlite3.Row
    return db


def now():
    return int(time.time())


def fingerprint(value):
    return hashlib.sha256(value.encode()).hexdigest()


def clean_email(value):
    if not isinstance(value, str):
        raise RequestError(400, "Informe o e-mail da compra.")
    value = value.strip().lower()
    if len(value) > 254 or not re.fullmatch(r"[^@\s]+@[^@\s.]+(?:\.[^@\s.]+)+", value):
        raise RequestError(400, "Informe um e-mail válido.")
    return value


def grant_active(db, email):
    return db.execute(
        "SELECT 1 FROM orders WHERE email=? AND product=? AND status='approved' LIMIT 1", (email, PRODUCT)
    ).fetchone() is not None


def payment_event(db, event):
    action = event.get("type")
    if action not in ("sale.approved", "sale.refunded"):
        raise RequestError(400, "Tipo de evento inválido.")
    if event.get("product") != PRODUCT:
        raise RequestError(400, "Produto desconhecido.")
    event_id = event.get("event_id")
    order_id = event.get("order_id")
    if not all(isinstance(item, str) and re.fullmatch(r"[A-Za-z0-9_.:-]{1,120}", item) for item in (event_id, order_id)):
        raise RequestError(400, "Identificadores obrigatórios.")
    email = clean_email(event.get("email"))
    with db:
        db.execute("BEGIN IMMEDIATE")
        if db.execute("SELECT 1 FROM events WHERE id=?", (event_id,)).fetchone():
            return
        order = db.execute("SELECT email, product, status FROM orders WHERE id=?", (order_id,)).fetchone()
        if order and (order["email"] != email or order["product"] != PRODUCT):
            raise RequestError(409, "O pedido já possui outro comprador ou produto.")
        db.execute("INSERT INTO events VALUES (?)", (event_id,))
        if not order:
            db.execute("INSERT INTO orders VALUES (?,?,?,?)", (
                order_id, email, PRODUCT, "approved" if action == "sale.approved" else "refunded"
            ))
            if action == "sale.approved" and not LOCAL:
                enqueue_mail(db, email)
        elif action == "sale.refunded" and order["status"] != "refunded":
            db.execute("UPDATE orders SET status='refunded' WHERE id=?", (order_id,))
            if not grant_active(db, email):
                for table in ("sessions", "access_tokens", "mail_queue"):
                    db.execute(f"DELETE FROM {table} WHERE email=?", (email,))


def create_token(db, email):
    value = secrets.token_urlsafe(32)
    db.execute("INSERT INTO access_tokens VALUES (?,?,?)", (fingerprint(value), email, now() + TOKEN_AGE))
    return f"{BASE_URL}/acesso#ativar={value}"


def enqueue_mail(db, email):
    db.execute(
        """INSERT INTO mail_queue(email, attempts, next_try, version) VALUES (?,0,?,?)
        ON CONFLICT(email) DO UPDATE SET attempts=0, next_try=excluded.next_try, version=excluded.version""",
        (email, now(), secrets.token_hex(12)),
    )


def process_mail():
    with closing(connect()) as db:
        with db:
            db.execute("BEGIN IMMEDIATE")
            job = db.execute("SELECT * FROM mail_queue WHERE next_try<=? ORDER BY next_try LIMIT 1", (now(),)).fetchone()
            if not job:
                return False
            email = job["email"]
            version = job["version"]
            if not grant_active(db, email):
                db.execute("DELETE FROM mail_queue WHERE email=?", (email,))
                return True
            delay = min(3600, 30 * 2 ** min(job["attempts"], 7))
            db.execute("UPDATE mail_queue SET attempts=attempts+1,next_try=? WHERE email=?", (now() + delay, email))
            db.execute("DELETE FROM access_tokens WHERE expires<=?", (now(),))
            link = create_token(db, email)
        mail = EmailMessage()
        mail["Subject"] = "Seu acesso ao Atlas de Leonida"
        mail["From"] = SMTP_FROM
        mail["To"] = email
        mail.set_content(f"Crie ou atualize sua senha pelo link abaixo. Ele expira em uma hora.\n\n{link}\n")
        try:
            with smtplib.SMTP_SSL(SMTP_HOST, SMTP_PORT, context=ssl.create_default_context(), timeout=10) as client:
                if SMTP_USER:
                    client.login(SMTP_USER, SMTP_PASSWORD)
                client.send_message(mail)
        except (OSError, smtplib.SMTPException) as error:
            print(f"Entrega de e-mail pendente ({type(error).__name__}). A fila tentará novamente.", file=sys.stderr)
            return False
        with db:
            db.execute("DELETE FROM mail_queue WHERE email=? AND version=?", (email, version))
        return True


def rate_limit(db, key, scope, maximum, duration):
    current = now()
    slot = current // duration * duration
    with db:
        db.execute("DELETE FROM limits WHERE slot<?", (current - ONE_DAY,))
        db.execute("""INSERT INTO limits VALUES (?,?,?,1)
            ON CONFLICT(scope,key,slot) DO UPDATE SET hits=hits+1""", (scope, fingerprint(key), slot))
        count = db.execute("SELECT hits FROM limits WHERE scope=? AND key=? AND slot=?",
                           (scope, fingerprint(key), slot)).fetchone()["hits"]
    if count > maximum:
        raise RequestError(429, "Muitas tentativas. Aguarde alguns minutos.")


def hash_password(password, salt):
    return hashlib.scrypt(password.encode(), salt=salt, n=2**17, r=8, p=1, maxmem=192 * 1024**2).hex()


def password_input(payload, minimum):
    password = payload.get("password")
    if not isinstance(password, str) or not minimum <= len(password) <= 128:
        message = "A senha deve ter entre 12 e 128 caracteres." if minimum == 12 else "E-mail ou senha inválidos."
        raise RequestError(400, message)
    return password


def sign_in(db, email):
    value = secrets.token_urlsafe(32)
    db.execute("DELETE FROM sessions WHERE expires<=?", (now(),))
    db.execute("INSERT INTO sessions VALUES (?,?,?)", (fingerprint(value), email, now() + SESSION_AGE))
    return session_header(value, SESSION_AGE)


def session_header(value, max_age):
    secure = "" if LOCAL else "; Secure"
    return ("Set-Cookie", f"{COOKIE}={value}; Path=/; Max-Age={max_age}; HttpOnly; SameSite=Lax{secure}")


def session_token(environ):
    jar = SimpleCookie()
    try:
        jar.load(environ.get("HTTP_COOKIE", ""))
    except CookieError:
        return None
    item = jar.get(COOKIE)
    if item and re.fullmatch(r"[A-Za-z0-9_-]{43}", item.value):
        return fingerprint(item.value)
    return None


def account_for(db, environ):
    token = session_token(environ)
    if not token:
        return None
    session = db.execute("SELECT email FROM sessions WHERE token=? AND expires>?", (token, now())).fetchone()
    if session and grant_active(db, session["email"]):
        return session["email"]
    return None


def require_access(db, environ):
    email = account_for(db, environ)
    if not email:
        raise RequestError(403, "Entre com uma conta que tenha acesso ao mapa.")
    return email


def login(db, email, payload):
    password = password_input(payload, 1)
    rate_limit(db, email, "login-email", 8, 900)
    account = db.execute("SELECT password FROM accounts WHERE email=?", (email,)).fetchone()
    salt, expected = account["password"].split(":") if account else ("00" * 16, "0" * 128)
    calculated = hash_password(password, bytes.fromhex(salt))
    if not hmac.compare_digest(calculated, expected) or not account:
        raise RequestError(401, "E-mail ou senha inválidos.")
    with db:
        db.execute("BEGIN IMMEDIATE")
        if not grant_active(db, email):
            raise RequestError(401, "E-mail ou senha inválidos.")
        return sign_in(db, email)


def activate(db, email, payload):
    password = password_input(payload, 12)
    token = payload.get("token")
    error = RequestError(403, "Link expirado ou inválido para esse e-mail. Solicite um novo link.")
    if not isinstance(token, str) or not re.fullmatch(r"[A-Za-z0-9_-]{43}", token):
        raise error
    token_hash = fingerprint(token)
    if not db.execute("SELECT 1 FROM access_tokens WHERE token=? AND email=? AND expires>?",
                      (token_hash, email, now())).fetchone():
        raise error
    salt = secrets.token_bytes(16)
    password_record = f"{salt.hex()}:{hash_password(password, salt)}"
    with db:
        db.execute("BEGIN IMMEDIATE")
        if not grant_active(db, email) or not db.execute("DELETE FROM access_tokens WHERE token=? AND email=? AND expires>?",
                                                         (token_hash, email, now())).rowcount:
            raise error
        db.execute("DELETE FROM access_tokens WHERE email=?", (email,))
        db.execute("DELETE FROM sessions WHERE email=?", (email,))
        db.execute("DELETE FROM mail_queue WHERE email=?", (email,))
        db.execute("INSERT INTO accounts VALUES (?,?) ON CONFLICT(email) DO UPDATE SET password=excluded.password",
                   (email, password_record))
        return sign_in(db, email)


def reply(start, status, body, headers=(), content_type="application/json; charset=utf-8"):
    if not isinstance(body, bytes):
        body = json.dumps(body, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    security = [
        ("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
         "img-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"),
        ("Referrer-Policy", "no-referrer"),
        ("Cache-Control", "no-store"),
        ("X-Content-Type-Options", "nosniff"),
    ]
    start(f"{status} {HTTP[status]}", [("Content-Type", content_type), ("Content-Length", str(len(body))), *security, *headers])
    return [body]


def request_body(environ):
    if not environ.get("CONTENT_TYPE", "").lower().split(";", 1)[0].strip() == "application/json":
        raise RequestError(415, "Envie os dados em JSON.")
    try:
        length = int(environ.get("CONTENT_LENGTH") or 0)
    except ValueError:
        raise RequestError(400, "Requisição inválida.") from None
    if not 0 < length <= 8192:
        raise RequestError(413, "Tamanho de requisição inválido.")
    raw = environ["wsgi.input"].read(length)
    try:
        payload = json.loads(raw)
    except (UnicodeDecodeError, json.JSONDecodeError, RecursionError):
        raise RequestError(400, "JSON inválido.") from None
    if not isinstance(payload, dict):
        raise RequestError(400, "JSON inválido.")
    return raw, payload


def verify_payment_signature(environ, raw):
    timestamp = environ.get("HTTP_X_ATLAS_TIMESTAMP", "")
    signature = environ.get("HTTP_X_ATLAS_SIGNATURE", "")
    if not WEBHOOK_KEY or not re.fullmatch(r"\d{10}", timestamp) or abs(now() - int(timestamp)) > 300:
        raise RequestError(401, "Evento de pagamento sem assinatura válida.")
    expected = hmac.new(WEBHOOK_KEY.encode(), timestamp.encode() + b"." + raw, "sha256").hexdigest()
    if not re.fullmatch(r"[a-f0-9]{64}", signature) or not hmac.compare_digest(signature, expected):
        raise RequestError(401, "Evento de pagamento sem assinatura válida.")


def get_request(db, environ, start, path):
    if path in ("/", "/acesso"):
        email = account_for(db, environ)
        if path == "/acesso" or not email:
            page = (ROOT / "acesso.html").read_bytes()
        else:
            page = (ROOT / "index.html").read_text().replace(
                '<script src="dados.js" defer></script>',
                '<script src="/server-mode.js" defer></script><script src="/dados.js" defer></script>',
            ).encode("utf-8")
        return reply(start, 200, page, content_type="text/html; charset=utf-8")
    if path == "/server-mode.js":
        require_access(db, environ)
        return reply(start, 200, b"window.ATLAS_SERVER=true;", content_type="text/javascript; charset=utf-8")
    if path in STATIC or path in PRIVATE:
        files = STATIC
        if path in PRIVATE:
            require_access(db, environ)
            files = PRIVATE
        filename, content_type = files[path]
        return reply(start, 200, (ROOT / filename).read_bytes(), content_type=content_type)
    if path == "/api/options":
        return reply(start, 200, {"test": LOCAL})
    if path == "/api/session":
        email = account_for(db, environ)
        answer = {"account": None, "progress": {}}
        if email:
            rows = db.execute("SELECT point, saved, done FROM point_progress WHERE email=?", (email,))
            answer = {"account": {"email": email}, "progress": {
                row["point"]: {"saved": bool(row["saved"]), "done": bool(row["done"])} for row in rows
            }}
        return reply(start, 200, answer)
    raise RequestError(404, "Página indisponível.")


def post_request(db, environ, start, path):
    if path not in POST_ROUTES:
        raise RequestError(404, "Página indisponível.")
    if path != "/api/payment-event" and (environ.get("HTTP_ORIGIN") not in (None, BASE_URL)
                                        or environ.get("HTTP_SEC_FETCH_SITE") == "cross-site"):
        raise RequestError(403, "Origem inválida.")
    raw, payload = request_body(environ)
    if path == "/api/payment-event":
        verify_payment_signature(environ, raw)
        payment_event(db, payload)
        return reply(start, 200, {"received": True})
    if path == "/api/progress":
        email = require_access(db, environ)
        point = payload.get("id")
        key = payload.get("key")
        value = payload.get("value")
        valid_point = isinstance(point, str) and (point in POINT_IDS or (point in MISSION_IDS and key == "done"))
        if not valid_point or key not in ("saved", "done") or not isinstance(value, bool):
            raise RequestError(400, "Alteração inválida.")
        with db:
            db.execute(f"""INSERT INTO point_progress(email, point, {key}) VALUES (?,?,?)
                ON CONFLICT(email, point) DO UPDATE SET {key}=excluded.{key}""", (email, point, int(value)))
            row = db.execute("SELECT saved, done FROM point_progress WHERE email=? AND point=?", (email, point)).fetchone()
        return reply(start, 200, {"progress": {"saved": bool(row["saved"]), "done": bool(row["done"])}})
    if path == "/api/logout":
        with db:
            db.execute("DELETE FROM sessions WHERE token=?", (session_token(environ),))
        return reply(start, 200, {"ok": True}, [session_header("", 0)])
    ip = environ.get("REMOTE_ADDR", "unknown")
    rate_limit(db, ip, "auth", 35, 900)
    email = clean_email(payload.get("email"))
    if path == "/api/login":
        return reply(start, 200, {"ok": True}, [login(db, email, payload)])
    if path == "/api/activate":
        return reply(start, 200, {"ok": True}, [activate(db, email, payload)])
    if path == "/api/send-link":
        try:
            rate_limit(db, email, "mail", 3, 900)
            with db:
                db.execute("BEGIN IMMEDIATE")
                if grant_active(db, email) and not LOCAL:
                    enqueue_mail(db, email)
        except RequestError as error:
            if error.status != 429:
                raise
        return reply(start, 202, {"ok": True})
    if not LOCAL or ip != "127.0.0.1":
        raise RequestError(404, "Página indisponível.")
    order = "local-" + secrets.token_hex(10)
    payment_event(db, {"event_id": order, "order_id": order, "type": "sale.approved",
                       "product": PRODUCT, "email": email})
    with db:
        link = create_token(db, email)
    return reply(start, 200, {"link": link})


def application(environ, start):
    try:
        with closing(connect()) as db:
            path = environ.get("PATH_INFO", "")
            method = environ.get("REQUEST_METHOD", "")
            if method == "GET":
                return get_request(db, environ, start, path)
            if method == "POST":
                return post_request(db, environ, start, path)
            raise RequestError(405, "Método indisponível.")
    except RequestError as error:
        return reply(start, error.status, {"error": error.message})
    except (OSError, sqlite3.Error) as error:
        print(f"Erro no portal ({type(error).__name__}).", file=sys.stderr)
        return reply(start, 500, {"error": "O portal está temporariamente indisponível."})


configure()

if __name__ == "__main__":
    if sys.argv[1:] == ["email-worker"] and not LOCAL:
        while True:
            try:
                if not process_mail():
                    time.sleep(3)
            except (OSError, sqlite3.Error) as error:
                print(f"Fila de e-mail temporariamente indisponível ({type(error).__name__}).", file=sys.stderr)
                time.sleep(5)
    elif LOCAL and not sys.argv[1:]:
        port = urlsplit(BASE_URL).port or 80
        with make_server("127.0.0.1", port, application) as server:
            print(f"Atlas de Leonida · teste local em {BASE_URL}", flush=True)
            server.serve_forever()
    else:
        raise SystemExit("Use ATLAS_LOCAL_TEST=1 para teste local ou inicie a aplicação em um servidor WSGI.")
