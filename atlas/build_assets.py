from collections import Counter
from pathlib import Path
import html
import json
import math
import re
import sys
import unicodedata

from PIL import Image, ImageDraw

SOURCE = Path(sys.argv[1])
SITE = Path(sys.argv[2])
BOUNDS = (153, 192, 652, 792)
CATEGORY_NAMES = {
    "flamingo":"Flamingos de cocaína","card":"Cartas colecionáveis","scoop":"Caixas SCOOP","waink":"Leituras WAiNK",
    "magazine":"Revistas e livros","meditation":"Meditação","underwater":"Descobertas subaquáticas",
    "kenton":"Conjuntos Kenton","playlist":"Playlists","hoop":"Quadras de basquete","bret":"Alvos do Bret",
    "stunt":"Saltos e acrobacias","race":"Corridas","drone":"Desafios de drone","range":"Estandes de tiro",
    "arcade":"Arcade, sinuca e minigolfe","gang":"Operações de gangues","bank":"Bancos","smash":"Quebra e pega",
    "store":"Lojas para roubar","fence":"Receptadores e oficinas","kittylab":"Laboratórios clandestinos",
    "loot":"Caixas amarelas","doubloon":"Dobrões","watch":"Relógios de luxo","clothing":"Roupas para coletar",
    "easteregg":"Segredos e easter eggs","other":"Outros","package":"Pacotes escondidos","meteorite":"Meteoritos",
    "treasure":"Tesouros","bottle":"Mensagens em garrafa","bookswap":"Troca de livros","mural":"Murais 1010",
    "streetart":"Arte de rua Ahol","vehicle":"Veículos em destaque","bridge":"Passagens sob pontes",
    "knife":"Voos de lado","basejump":"Saltos BASE e paraquedas","fishing":"Pesca","hunting":"Caça",
    "event":"Eventos aleatórios","safe":"Cofres","towatm":"Caixas eletrônicos rebocáveis","payday":"Financeiras",
    "weapon":"Armas para coletar","safehouse":"Esconderijos e garagens","shop":"Lojas e serviços","food":"Comida e noite",
    "hotel":"Hotéis","transport":"Transporte","civic":"Polícia, saúde e serviços públicos","leisure":"Lazer e esportes",
    "nature":"Natureza","building":"Prédios e pontos turísticos",
}
GROUPS = {
    "Collectibles":"Colecionáveis","Activities":"Atividades","Crime":"Roubos e operações","Places":"Locais e serviços","Other":"Exploração"
}
CODES = {
    "$250,000 Money":"GTA$ 250.000","Drunk":"Embriaguez","Raise Heat Level":"Aumentar a pressão policial",
    "Raise Wanted Level":"Aumentar o nível de procurado","Unlimited Focus":"Foco ilimitado","No Fall Damage":"Sem dano de queda",
    "Parachute":"Paraquedas","Body Armor":"Colete balístico","Repair Vehicle":"Reparar veículo","Unlimited Nitrous":"Nitro ilimitado",
    "Max Ammo":"Munição máxima","Infinite Ammo":"Munição infinita","No Reload":"Sem recarga","All Explosive Weapons":"Armas explosivas",
    "Incendiary Ammo":"Munição incendiária","Exploding Bottles":"Garrafas explosivas","Explosive Shotgun":"Escopeta explosiva",
    "Attack Force":"Força de ataque","Exploding Balls":"Bolas explosivas","Vehicle Force":"Força veicular",
    "Move Time Forward":"Avançar o horário","Pause Time of Day":"Pausar o relógio","Cycle Weather":"Alternar clima",
}
UNLOCKS = {
    "$250,000 Money": "Termine a campanha.",
    "Drunk": "Gaste GTA$ 2.500 com bebidas no jogo.",
    "Raise Heat Level": "Escape 25 vezes de uma perseguição de três estrelas.",
    "Raise Wanted Level": "Escape 50 vezes de uma perseguição de três estrelas.",
    "Unlimited Focus": "Termine a campanha.",
    "No Fall Damage": "Sobreviva a 20 quedas de pelo menos 40 pés.",
    "Parachute": "Some 50 saltos BASE ou de paraquedas a partir de 300 pés.",
    "Body Armor": "Conclua 100 treinos físicos.",
    "Repair Vehicle": "Vença 10 corridas em Gellhorn Raceway, Thrillbilly Mud Club e Boone Speedway.",
    "Unlimited Nitrous": "Complete 50 saltos acrobáticos.",
    "Max Ammo": "Conquiste medalhas de bronze ou melhores nos estandes. Confira a meta no menu do jogo.",
    "Infinite Ammo": "Ganhe 25 medalhas de prata ou melhores nos estandes.",
    "No Reload": "Ganhe 25 medalhas de ouro nos estandes.",
    "All Explosive Weapons": "Use 100 granadas no jogo.",
    "Incendiary Ammo": "Cause dano de fogo em 100 inimigos no jogo.",
    "Exploding Bottles": "Use 100 coquetéis Molotov no jogo.",
    "Explosive Shotgun": "Atinja 100 inimigos com dano explosivo no jogo.",
    "Hauners H-AT": "Destrua 100 veículos no jogo.",
    "Attack Force": "Termine a campanha.",
    "Exploding Balls": "Atinja 20 inimigos com dano explosivo no jogo.",
    "Vehicle Force": "Acumule 25 eliminações usando veículos no jogo.",
    "Spawn Interstate Ambulance": "Registre a ambulância Interstate no menu Progresso.",
    "Spawn Airboat 09": "Complete 5 desafios de sobrevivência.",
    "Spawn Bravado Banshee": "Termine os desafios de combate.",
    "Spawn Tuff BMX": "Conclua 5 desafios físicos.",
    "Spawn Maibatsu Boomazoom": "Conclua 5 desafios de compras.",
    "Spawn Nagasaki Carbon RS": "Termine os desafios de exploração.",
    "Spawn '65 Vapid Dominator": "Termine os desafios físicos.",
    "Spawn Progen Emerus": "Termine os desafios de veículos.",
    "Spawn Inflatable Flamingo": "Destrua 50 flamingos colecionáveis.",
    "Spawn MTL Pumper": "Registre o MTL Pumper no menu Progresso.",
    "Spawn Vapid Stanier G2 Taxi": "Conclua 5 desafios esportivos.",
    "Spawn Hauners P-996 Lazer": "Conclua os desafios do jogo.",
    "Spawn HVY Bulldozer": "Registre o HVY Bulldozer no menu Progresso.",
    "Spawn Lapwing Mallard": "Conclua 5 desafios de veículos.",
    "Spawn Brimstone Golfer": "Termine os desafios esportivos.",
    "Spawn Hauners Rhino Tank": "Termine os desafios de sobrevivência.",
    "Spawn Maibatsu Sanchez": "Conclua 5 desafios de crime no jogo.",
    "Spawn Nagasaki Sea Sparrow": "Conclua 5 desafios de exploração.",
    "Spawn Speeder 700 GT": "Conclua 5 desafios de combate.",
    "Spawn Truffade Thrax": "Termine os desafios de compras.",
    "Spawn Western Zombie Bobber": "Termine os desafios de crime no jogo.",
    "Move Time Forward": "Encontre 10 relógios colecionáveis.",
    "Pause Time of Day": "Encontre 20 relógios colecionáveis.",
    "Cycle Weather": "Após a campanha, confira o requisito no menu Progresso. As fontes divergem sobre a condição.",
    "Golden Hour": "Passe 4 horas de mãos dadas com o parceiro.",
    "Powdered Sugar": "Escaneie todos os detritos espaciais pelo WAiNK.",
    "Pinhole": "Conclua 25 operações de gangues ao lado do parceiro.",
    "Neon Jungle": "Descubra os 16 veículos Girlypop.",
    "Yesteryear": "Descubra o Ridgeway.",
    "Cataclysm": "Registre o Vamos da Martha no menu Progresso.",
    "Videotape": "Conclua 50 atividades ao lado do parceiro.",
    "Dark Mirror": "Receba GTA$ 500.000 com vendas de veículos.",
    "Migraine": "Sobreviva por 6 minutos com seis estrelas.",
    "Dollhouse": "Passe 8 horas com o parceiro.",
    "Bubblegum": "Encontre as 24 cartas Vice City Flamingos.",
    "Fast Forward": "Conclua 50 sessões de meditação.",
    "Fisheye": "Pesque 100 peixes.",
    "Faded Glory": "Conclua 50 roubos a lojas com o parceiro no jogo.",
    "Pixel Art": "Receba GTA$ 250.000 com vendas de colecionáveis.",
    "Hellscape": "Roube 100 veículos policiais no jogo.",
}
CODE_GROUPS = ["Jogador", "Combate", "Veículos", "Tempo e clima", "Filtros visuais"]

def read(name):
    return json.loads((SOURCE / name).read_text())

def clean(markup):
    return " ".join(html.unescape(re.sub(r"<[^>]+>", " ", markup)).split())

def folded(text):
    return "".join(c for c in unicodedata.normalize("NFD", text.casefold()) if c.isalnum())

def get_missions():
    doc = (SOURCE / "mission-index.html").read_text()
    token = r'<h2[^>]*>(Prologue|Chapter [1-5])</h2>|<a href="(/(?:gta-6/missions|missions/gta-6)/[^"]+)" class="items-row[^"]*">(?:(?!</a>).)*?<h3[^>]*>(.*?)</h3>'
    chapter = "Prólogo"
    missions = []
    for match in re.finditer(token, doc, flags=re.S):
        if match[1]:
            chapter = match[1].replace("Chapter", "Capítulo").replace("Prologue", "Prólogo")
            continue
        title = re.search(r'<span class="gtm-title">(.*?)</span>', match[3], flags=re.S)
        index = re.search(r'<span class="field-value[^"]*">(\d+)</span>', match[3])
        if title:
            name = clean(title[1])
        else:
            name = clean(re.split(r'<span class="gtm-badges', match[3])[0])
            name = re.sub(r"^\d+\s*\.\s*", "", name)
        path = match[2]
        if not name or not re.fullmatch(r"/(?:gta-6/missions|missions/gta-6)/[a-z0-9-]+", path):
            continue
        missions.append({"id":"story-" + path.rsplit("/", 1)[-1], "name":name,
                         "chapter":chapter, "optional":bool(title) and not index,
                         "source":"https://www.gtabase.com" + path})
    return list({mission["id"]:mission for mission in missions}.values())

def get_codes():
    doc = (SOURCE / "playnesta-cheats.html").read_text()
    cheats = []
    for table in re.findall(r"<table[^>]*>(.*?)</table>", doc, re.S):
        rows = []
        for match in re.finditer(r"<tr[^>]*>\s*<td[^>]*>(.*?)</td>\s*<td[^>]*>\s*<span class=\"seq\">([↑↓←→\s]+)</span></td>", table, re.S):
            name = clean(match[1])
            arrow = re.findall("[↑↓←→]", match[2])
            visible_name = CODES.get(name, name.replace("Spawn ", "Gerar ", 1) if name.startswith("Spawn ") else name)
            rows.append({"name":visible_name, "sourceName":name, "keys":arrow, "unlock":UNLOCKS.get(name,"Confira o requisito no menu Progresso.")})
        if rows:
            group = CODE_GROUPS[len({item["group"] for item in cheats})]
            cheats.extend(dict(row, group=group) for row in sorted(rows, key=lambda row: row["name"].casefold()))
    return cheats

def get_points():
    points = []
    seen_places = set()
    upstream = read("locations.json") + read("places.json")
    for item in upstream:
        key = folded(item["name"]), round(item["x"]), round(item["y"])
        if item.get("same_as") or key in seen_places:
            continue
        seen_places.add(key)
        name = item["name"]
        region = item.get("region") or item.get("area") or ""
        source_type = item.get("type") or ""
        note = " ".join((item.get("description") or "").split())
        points.append([item["id"], item["kind"], round(item["x"], 2), round(item["y"], 2),
                       name, region, source_type, note, item.get("confidence") or "",
                       item.get("edition") or ""])
    return points

def build_catalog():
    categories = {}
    for item in read("categories.json")["kinds"]:
        key = item["key"]
        categories[key] = {
            "name": CATEGORY_NAMES[key], "group": GROUPS[item["group"]],
            "color": item["colour"], "track": item["pinnable"]
        }
    points = get_points()
    counts = Counter(row[1] for row in points)
    for kind in counts:
        if kind not in categories:
            raise ValueError(f"Categoria nova: {kind}")
    missions = get_missions()
    points_by_name = {}
    for point in points:
        points_by_name.setdefault(folded(point[4]), []).append(point[0])
    for mission in missions:
        matching = points_by_name.get(folded(mission["name"]), [])
        if len(matching) == 1:
            mission["marker"] = matching[0]
    codes = get_codes()
    if not (len(points) > 9000 and len(missions) > 90 and len(codes) == 61):
        raise ValueError(f"Importação incompleta: {(len(points), len(missions), len(codes))}")
    result = {"bounds": BOUNDS, "labels": read("labels.json"), "categories": categories, "points": points,
              "missions": missions, "codes": codes,
              "commit": read("git-commit.json")["sha"],
              "stamp": read("git-commit.json")["commit"]["committer"]["date"][:10]}
    (SITE / "dados.js").write_text("window.LEONIDA_DATA=" + json.dumps(result, ensure_ascii=False, separators=(",",":")).replace("<","\\u003c") + ";\n")
    print(f"{len(points)} pontos, {len(counts)} categorias, {len(missions)} missões e tarefas "
          f"({sum(bool(m.get('marker')) for m in missions)} vinculadas ao mapa), {len(codes)} códigos.")

PALETTES = {
    "night":{
        "water":"#142c30","coast":"#577a6d","land":"#364e41","shallow":"#1e3e41","sand":"#6d7161",
        "park":"#2b5946","urban":"#4e6355","paved":"#636e5f","building":"#83917e",
        "minor":"#607365","street":"#899483","main":"#adad91","highway":"#d0af85","rail":"#b48973"
    },
    "day":{
        "water":"#8bbbc0","coast":"#577b72","land":"#bdc1a1","shallow":"#9fcccb","sand":"#e1d5b0",
        "park":"#9cae86","urban":"#ded2b5","paved":"#a6abb0","building":"#bca994",
        "minor":"#cdd2ad","street":"#f3e9d7","main":"#fff9e9","highway":"#f9d28c","rail":"#8b6655"
    },
}

def render_maps():
    x0,y0,x1,y1 = BOUNDS
    factor = 4.2
    size = (round((x1-x0)*factor), round((y1-y0)*factor))
    land = read("land.json")
    surface = read("surface.json")["features"]
    roads = read("roads.json")["features"]
    rails = read("rails.json")["features"]

    def ring(points):
        return [((x-x0)*factor,(y-y0)*factor) for x,y in points]

    for mode, colors in PALETTES.items():
        image = Image.new("RGB", size, colors["water"])
        draw = ImageDraw.Draw(image)
        for polygon in land:
            draw.polygon(ring(polygon[0]), fill=colors["land"], outline=colors["coast"], width=2)
            for hole in polygon[1:]:
                draw.polygon(ring(hole), fill=colors["water"], outline=colors["coast"], width=1)
        for layer in ("shallow","sand","park","urban","paved","building"):
            for feature in surface:
                if feature["properties"].get("layer") != layer:
                    continue
                geo = feature["geometry"]
                polygons = [geo["coordinates"]] if geo["type"] == "Polygon" else geo["coordinates"]
                for polygon in polygons:
                    draw.polygon(ring(polygon[0]), fill=colors[layer])
        for feature in rails:
            geometry = feature["geometry"]
            lines = [geometry["coordinates"]] if geometry["type"] == "LineString" else geometry["coordinates"]
            for points in lines:
                draw.line(ring(points), fill=colors["rail"], width=1)
        for rank,width in (("minor",1),("street",2),("main",3),("highway",5)):
            for feature in roads:
                if feature["properties"].get("kind") != rank:
                    continue
                geo = feature["geometry"]
                lines = [geo["coordinates"]] if geo["type"] == "LineString" else geo["coordinates"]
                for points in lines:
                    pixels = ring(points)
                    if width >= 3:
                        draw.line(pixels, fill=colors["land"], width=width+2, joint="curve")
                    draw.line(pixels, fill=colors[rank], width=width, joint="curve")
        image.save(SITE / f"leonida-{mode}.webp", quality=88, method=6)

build_catalog()
render_maps()
