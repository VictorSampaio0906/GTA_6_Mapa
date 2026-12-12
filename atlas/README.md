# Atlas de Leonida

Aplicação em português para consultar o mapa durante GTA VI. A compilação contém mapa diurno e noturno, 9.745 pontos em 53 categorias, 136 registros de campanha e tarefas opcionais, 61 sequências de direcional com treino, guias de exploração, favoritos e contadores de progresso.

## Abra o atlas

O HTML portátil entregue separadamente abre direto no navegador, com cartografia e catálogo embutidos. Abra **Locais** ou digite um nome na busca. Em **Carros** e **Segredos**, use **Ver no mapa** para centralizar o ponto. A versão portátil salva no navegador. Abra **Meu progresso** para exportar e importar em outro aparelho.

O `index.html` no ZIP também funciona como aplicação estática. Mantenha `atlas.css`, `atlas.js`, `dados.js` e os dois arquivos `leonida-*.webp` na mesma pasta.

## Acesso por conta

A versão de servidor dá ao comprador um login por e-mail e senha e guarda o progresso na conta. O protocolo de integração recebe a confirmação de acesso do seu checkout ou sistema de membros. A interface do atlas começa no acesso à conta.

Para testar em uma máquina com Python 3.11 ou mais recente, execute dentro da pasta extraída.

```sh
ATLAS_LOCAL_TEST=1 python3 portal.py
```

Abra `http://127.0.0.1:8780`, use **Criar conta de teste** e informe um e-mail fictício. O portal mostra o link de teste localmente. Depois de criar a senha, entre, salve um ponto e conclua uma missão. Saia e entre de novo para conferir os registros na conta.

Para publicar, sirva `portal:application` com um servidor WSGI atrás de HTTPS. Use um volume persistente para o SQLite e configure `ATLAS_DB_PATH`, `ATLAS_BASE_URL`, `ATLAS_PRODUCT_ID` e uma `ATLAS_WEBHOOK_KEY` com pelo menos 32 caracteres. Configure `ATLAS_SMTP_HOST`, `ATLAS_SMTP_FROM` e, quando aplicável, `ATLAS_SMTP_USER`, `ATLAS_SMTP_PASSWORD` e `ATLAS_SMTP_PORT`. O SMTP usa TLS na porta 465 por padrão. Rode `python3 portal.py email-worker` em um processo separado com o mesmo banco e ambiente. Informe o IP real do cliente à aplicação por meio do servidor reverso confiável para aplicar os limites de tentativas.

O adaptador valida a notificação do provedor e chama `POST /api/payment-event` em JSON. Inclua `X-Atlas-Timestamp` em segundos Unix e `X-Atlas-Signature` com o HMAC-SHA256 em hexadecimal minúsculo de `timestamp + "." + corpo JSON original`. Use a chave compartilhada configurada no portal. Calcule a assinatura em cada envio e mantenha `event_id` estável em uma repetição. Envie `sale.approved` para confirmação e `sale.refunded` para revogação.

```json
{"event_id":"evento-001","order_id":"pedido-001","type":"sale.approved","email":"cliente@exemplo.com","product":"atlas-leonida"}
```

## Catálogo e atribuição

- **Mapa e pontos.** Open GTA 6 Map, de fbritoferreira e colaboradores. Compilei a cartografia diurna e noturna a partir da geometria, traduzi os nomes de categorias e removi sobreposições de pontos encontradas na importação. Usei os dados declarados sob CC BY 4.0, com crédito dentro do atlas. Revisão ba217ce300de9ca0a3ace98302c99bb547c91cea, de 11 de dezembro de 2026. [Dados e licença](https://github.com/fbritoferreira/gta6/tree/ba217ce300de9ca0a3ace98302c99bb547c91cea#license) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.pt-br)
- **Campanha.** Os registros trazem nome, capítulo, indicação de tarefa opcional quando fornecida e link ao guia público correspondente. Três títulos têm um ponto associado pelo catálogo. As demais entradas funcionam como checklist e referência. Alguns pontos trazem observações da fonte em inglês. [Lista de missões](https://www.gtabase.com/gta-6/missions/)
- **Códigos.** Sequências de direcional reportadas publicamente, com títulos traduzidos quando aplicável e treino PlayStation e Xbox. [Referências e verificação das sequências](https://www.playnesta.com/games/gta6/guides/gta6-cheats-guide)

Parte das coordenadas foi publicada pela comunidade e pode ser aproximada. A identidade visual, os textos de interface, o treino e os guias do aplicativo foram implementados para este atlas.

### Atualização da base

`build_assets.py` aceita uma pasta de fontes com os JSONs `locations`, `places`, `categories`, `labels`, `land`, `roads`, `rails` e `surface` da revisão fixada. Inclua também o JSON da revisão do GitHub como `git-commit.json`, a lista pública de missões como `mission-index.html` e a referência de códigos como `playnesta-cheats.html`. Com o Pillow instalado, execute `python3 build_assets.py /pasta/das/fontes .`. O script gera o catálogo e os dois mapas WebP.
