"use strict";

const card = document.getElementById("gate-card");
const token = new URLSearchParams(location.hash.slice(1)).get("ativar");
let localTest = false;

async function request(path,payload) {
  const result = await fetch(path,payload === undefined ? {} : {
    method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)
  });
  const data = await result.json();
  if (!result.ok) throw new Error(data.error || "Não foi possível continuar.");
  return data;
}

const forms = {
  login:{
    title:"Entre no App GTA VI",
    text:"Use o e-mail da compra e sua senha para abrir o mapa.",
    button:"Entrar no mapa", path:"/api/login", password:true
  },
  activate:{
    title:"Crie sua senha",
    text:"Use o e-mail da compra e uma senha de pelo menos 12 caracteres.",
    button:"Criar senha e entrar", path:"/api/activate", password:true, fresh:true
  },
  email:{
    title:"Acesso por e-mail",
    text:"Informe o e-mail da compra para receber um link de ativação ou recuperação.",
    button:"Enviar link", path:"/api/send-link"
  },
  test:{
    title:"Conta de teste",
    text:"Informe um e-mail fictício para abrir o fluxo de ativação local.",
    button:"Abrir link de teste", path:"/api/local-test-order"
  }
};

function render(mode) {
  const form = forms[mode];
  card.innerHTML = `<div class="kicker"><span></span> APP GTA VI</div><h1>${form.title}</h1><p>${form.text}</p>
    <form id="gate-form"><label for="email">E-mail da compra</label><input id="email" name="email" type="email" required maxlength="254" autocomplete="email">
    ${form.password ? `<label for="password">${form.fresh ? "Nova senha" : "Senha"}</label><input id="password" name="password" type="password" required ${form.fresh ? 'minlength="12"' : ""} maxlength="128" autocomplete="${form.fresh ? "new-password" : "current-password"}">` : ""}
    ${form.fresh ? '<label for="confirm">Confirme a senha</label><input id="confirm" name="confirm" type="password" required minlength="12" maxlength="128" autocomplete="new-password">' : ""}
    <button type="submit" class="button primary">${form.button}</button><p id="gate-status" role="status"></p></form>
    <div class="secondary-actions">${mode === "login" ? '<button type="button" class="text-action" data-mode="email">Criar senha ou recuperar acesso</button>' : '<button type="button" class="text-action" data-mode="login">Voltar ao login</button>'}
    ${localTest && mode === "login" ? '<button type="button" class="text-action" data-mode="test">Criar conta de teste</button>' : ""}</div>`;
  card.querySelectorAll("[data-mode]").forEach((button) => {
    button.onclick = () => render(button.dataset.mode);
  });
  document.getElementById("gate-form").onsubmit = async (event) => {
    event.preventDefault();
    const status = document.getElementById("gate-status");
    const button = event.currentTarget.querySelector('[type="submit"]');
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    if (form.fresh && fields.password !== fields.confirm) {
      status.textContent = "As senhas precisam ser iguais.";
      return;
    }
    button.disabled = true;
    status.textContent = "";
    try {
      const result = await request(form.path,{email:fields.email,password:fields.password,token});
      if (mode === "email") status.textContent = "Se houver acesso aprovado para esse e-mail, o link será enviado.";
      else if (mode === "test") location.assign(result.link);
      else location.replace("/");
    } catch (error) {
      status.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  };
}

request("/api/options").then((options) => {
  localTest = options.test;
  render(token ? "activate" : "login");
}).catch(() => {
  render("login");
  document.getElementById("gate-status").textContent = "O portal está temporariamente indisponível.";
});
