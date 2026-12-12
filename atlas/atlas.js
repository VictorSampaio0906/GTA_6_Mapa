"use strict";

const $ = (id) => document.getElementById(id);
const all = (sel) => [...document.querySelectorAll(sel)];
const data = window.LEONIDA_DATA;
const number = new Intl.NumberFormat("pt-BR");
const safe = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const fold = (value) => String(value ?? "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const icons = {
  compass:'<circle cx="12" cy="12" r="9"/><path d="m17 7-3 7-7 3 3-7z"/>',
  map:'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15"/>',
  flag:'<path d="M5 21V4m0 1c5-5 9 4 15 0v10c-6 4-10-5-15 0"/>',
  car:'<path d="M3 17v-5l3-6h12l3 6v5zM3 12h18M7 15h.01m10 0h.01M5 17v2m14-2v2"/>',
  spark:'<path d="M12 2c0 6-4 10-10 10 6 0 10 4 10 10 0-6 4-10 10-10-6 0-10-4-10-10z"/>',
  game:'<path d="M7 7h10c3 0 4 5 4 8 0 2-2 3-4 1l-2-2H9l-2 2c-2 2-4 1-4-1 0-3 1-8 4-8zm1 2v4m-2-2h4m6-1h.1m2 2h.1"/>',
  book:'<path d="M12 6c-2-2-6-3-9-2v14c3-1 7 0 9 2 2-2 6-3 9-2V4c-3-1-7 0-9 2zm0 0v14"/>',
  target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  check:'<path d="m5 12 5 5 9-10"/>',
  locate:'<circle cx="12" cy="12" r="6"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  minus:'<path d="M5 12h14"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>',
  expand:'<path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 1 1 4.4 2.6c-1 .5-1.5.9-1.5 2.4m0 3h.01"/>',
  pin:'<path d="M20 10c0 5-8 11-8 11s-8-6-8-11a8 8 0 1 1 16 0z"/><circle cx="12" cy="10" r="2"/>',
  list:'<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  arrow:'<path d="m9 5 7 7-7 7"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  bookmark:'<path d="M6 4h12v17l-6-4-6 4z"/>',
  gem:'<path d="M3 9 7 4h10l4 5-9 11zM3 9h18m-9 11L8 9l2-5m4 0 2 5-4 11"/>',
  key:'<circle cx="8" cy="9" r="4"/><path d="m11 12 9 8m-4-4 2-2m0 4 2-2"/>',
  layers:'<path d="m12 3 9 5-9 5-9-5zm-9 9 9 5 9-5M3 16l9 5 9-5"/>'
};
const icon = (name) => `<svg class="ico ico-${name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.pin}</svg>`;
const groupGlyph = {"Colecionáveis":"gem","Atividades":"flag","Roubos e operações":"key","Locais e serviços":"pin","Exploração":"compass"};
const regionNames = {
  vice:"Vice City", hamlet:"Hamlet", keys:"Leonida Keys", gellhorn:"Port Gellhorn",
  grassrivers:"Grassrivers", ambrosia:"Ambrosia", capri:"Capri", watson:"Watson Bay",
  kalaga:"Mt. Kalaga", "waning sands":"Waning Sands"
};
const placeName = (region) => region ? (regionNames[fold(region)] || region) : "";
function nearestPlace(point) {
  let best = "";
  let distance = Infinity;
  for (const label of data.labels) {
    const gap = Math.hypot(point.x - label.x, point.y - label.y);
    if (gap < distance) {
      distance = gap;
      best = label.name;
    }
  }
  return best;
}
function placeLabel(point) {
  const written = point.region && !regionNames[fold(point.region)] ? point.region : "";
  return written || nearestPlace(point) || placeName(point.region) || "Leonida";
}
const points = data.points.map(([id,kind,x,y,name,region,type,note,confidence,edition]) => ({
  id,kind,x,y,name,region,type,note,confidence,edition,
  search:fold([name,region,placeName(region),type,data.categories[kind].name].join(" "))
}));
const pointMap = new Map(points.map((point) => [point.id,point]));
const anchors = Object.fromEntries(data.labels.map((label) => [label.name, label]));
if (anchors.Hamlet && anchors["Key Lento"]) {
  const hamlet = anchors.Hamlet;
  const lento = anchors["Key Lento"];
  anchors["Leonida Keys"] = { name:"Leonida Keys", x:(hamlet.x + lento.x) / 2, y:(hamlet.y + lento.y) / 2 };
}
const chapterAnchor = {
  "Prólogo":"Leonida Keys",
  "Capítulo 1":"Leonida Keys",
  "Capítulo 2":"Port Gellhorn",
  "Capítulo 3":"Vice City",
  "Capítulo 4":"Vice City",
  "Capítulo 5":"Vice City"
};
const missionPlaces = {
  "Unwanted Attention":"Hamlet",
  "Coming Home":"Hamlet",
  "Clean Up After Donnie":"Hamlet",
  "Don Gone":"Key Lento",
  "Donnie's Lost Drugs":"Key Lento",
  "Discharge Time":"Vice City",
  "What's in the Bag?":"Port Gellhorn",
  "Hit Avery Pawn":"Port Gellhorn",
  "Prepare for Vice City":"Vice City",
  "Checking Out":"Vice City",
  "Welcome to Vice City":"Vice City",
  "Dubious Provenance":"Capri",
  "Get Your Wheels":"Vice City",
  "Boobie Time":"Vice City",
  "Yasmani's Jewelry Jobs":"Vice City",
  "Ocean Beach":"Vice Beach"
};
const vehicleLabels = { car:"Carro", truck:"Caminhonete", bike:"Moto", boat:"Barco", plane:"Avião", heli:"Helicóptero" };
let vehicleShot = 0;
const shotDefs = (id) => `<defs><linearGradient id="${id}b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe4f4"/><stop offset=".22" stop-color="#ff4fa3"/><stop offset="1" stop-color="#6d28f0"/></linearGradient><linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#3ee0ff" stop-opacity=".18"/></linearGradient><radialGradient id="${id}n" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ff4fa3" stop-opacity=".75"/><stop offset="1" stop-color="#ff4fa3" stop-opacity="0"/></radialGradient><clipPath id="${id}c"><rect width="320" height="120"/></clipPath></defs>`;
const shotBackdrop = () => `<rect width="320" height="120" fill="#120816"/><ellipse cx="168" cy="28" rx="130" ry="42" fill="#ff4fa3" opacity=".14"/><ellipse cx="230" cy="18" rx="70" ry="28" fill="#3ee0ff" opacity=".12"/>`;
const shotWheel = (cx, cy, r = 16) => `<g transform="translate(${cx} ${cy})"><g class="wheel"><circle r="${r}" fill="#140812" stroke="#fff6fb" stroke-width="3"/><circle r="${r - 6}" fill="none" stroke="#3ee0ff" stroke-width="1.6"/><path d="M0 ${4 - r}v${(r - 4) * 2}M${4 - r} 0h${(r - 4) * 2}" stroke="#ff4fa3" stroke-width="1.8" stroke-linecap="round"/><circle r="3.4" fill="#3ee0ff"/></g></g>`;
const shotShine = (id) => `<g clip-path="url(#${id}c)"><rect class="veh-shine" x="-70" y="-10" width="42" height="150" fill="#fff" opacity=".22"/></g>`;
const vehicleScenes = {
  car: (id) => `${shotDefs(id)}${shotBackdrop()}<ellipse class="veh-glow" cx="168" cy="108" rx="112" ry="9" fill="url(#${id}n)"/><g class="veh-float"><path fill="url(#${id}b)" d="M52 98V84c18-6 40-22 70-28l40-14c18-6 38-2 50 12l22 20h62c8 0 12 6 12 12v12H52z"/><path fill="url(#${id}g)" d="M128 60l32-14h28l18 18H128z"/><rect class="veh-beam" x="284" y="78" width="14" height="8" rx="2" fill="#e8fbff"/><circle cx="64" cy="86" r="3.2" fill="#ff4fa3"/><path d="M84 98h156" stroke="#3ee0ff" stroke-width="3" stroke-linecap="round" opacity=".75"/>${shotWheel(104, 96)}${shotWheel(228, 96)}</g>${shotShine(id)}`,
  truck: (id) => `${shotDefs(id)}${shotBackdrop()}<ellipse class="veh-glow" cx="168" cy="110" rx="120" ry="8" fill="url(#${id}n)"/><g class="veh-float"><path fill="url(#${id}b)" d="M42 98V70h112v-16l28-20h58l36 28h22v36H42z"/><path fill="#7a2bff" opacity=".55" d="M46 74h104v20H46z"/><path fill="url(#${id}g)" d="M188 42h36l24 22h-60z"/><rect x="292" y="78" width="10" height="6" rx="1" fill="#e8fbff" class="veh-beam"/><path d="M58 96h196" stroke="#3ee0ff" stroke-width="3" stroke-linecap="round" opacity=".65"/>${shotWheel(96, 96, 17)}${shotWheel(236, 96, 17)}</g>${shotShine(id)}`,
  bike: (id) => `${shotDefs(id)}${shotBackdrop()}<ellipse class="veh-glow" cx="160" cy="112" rx="100" ry="8" fill="url(#${id}n)"/><g class="veh-float"><path d="M92 90h78" fill="none" stroke="url(#${id}b)" stroke-width="10" stroke-linecap="round"/><rect x="152" y="72" width="34" height="26" rx="6" fill="url(#${id}b)"/><path fill="url(#${id}b)" d="M162 72c10-22 46-22 54 2l-16 10h-34z"/><path fill="#3ee0ff" d="M118 76c14-16 46-16 52 2l-8 8h-40z"/><path d="M186 68 228 90" fill="none" stroke="url(#${id}b)" stroke-width="8" stroke-linecap="round"/><path d="M178 64l16-16h24" fill="none" stroke="#fff6fb" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle class="veh-beam" cx="214" cy="46" r="3.2" fill="#e8fbff"/>${shotWheel(92, 90, 20)}${shotWheel(228, 90, 20)}</g>${shotShine(id)}`,
  boat: (id) => `${shotDefs(id)}${shotBackdrop()}<g class="wave"><path d="M8 102q34-16 68 0t68 0 68 0 68 0" fill="none" stroke="#3ee0ff" stroke-width="3.5" stroke-linecap="round"/><path d="M8 112q34-10 68 0t68 0 68 0 68 0" fill="none" stroke="#ff4fa3" stroke-width="2.4" stroke-linecap="round" opacity=".7"/></g><g class="veh-float"><path fill="url(#${id}b)" d="M36 76 232 58l42 14-36 16C160 108 70 104 36 86z"/><path fill="url(#${id}g)" d="M132 72 154 46h34l22 26z"/><path d="M170 46V30" stroke="#fff6fb" stroke-width="3" stroke-linecap="round"/><path d="M170 34h30" stroke="#3ee0ff" stroke-width="3" stroke-linecap="round"/><circle class="veh-beam" cx="268" cy="66" r="3.2" fill="#e8fbff"/></g>${shotShine(id)}`,
  plane: (id) => `${shotDefs(id)}${shotBackdrop()}<path class="contrail" d="M28 70H8" stroke="#3ee0ff" stroke-width="3" stroke-linecap="round" stroke-dasharray="5 7"/><g class="veh-float"><path fill="url(#${id}b)" d="M70 66 42 34h20l28 28z"/><path fill="url(#${id}b)" d="M52 74c0-16 46-26 104-26h86c28 0 52 8 60 18 6 8-6 16-36 18H140C86 86 52 82 52 74z"/><path fill="#9af6ff" d="M156 76 214 104h-16L146 76z"/><path fill="url(#${id}g)" d="M228 54h34c8 0 14 3 16 8h-50z"/><g fill="#e8fbff"><circle cx="128" cy="68" r="2.4"/><circle cx="142" cy="68" r="2.4"/><circle cx="156" cy="68" r="2.4"/><circle cx="170" cy="68" r="2.4"/><circle cx="292" cy="70" r="3" class="veh-beam"/></g></g>${shotShine(id)}`,
  heli: (id) => `${shotDefs(id)}${shotBackdrop()}<g class="veh-float"><path fill="url(#${id}b)" d="M118 64h84c20 0 34 12 34 26v8H112V80c0-10 2-16 6-16z"/><path fill="url(#${id}b)" d="M112 76H70l-10 10h44z"/><path fill="url(#${id}g)" d="M138 70h42c6 0 12 4 14 10H138z"/><path d="M124 98h78M132 98v8M190 98v8" fill="none" stroke="#fff6fb" stroke-width="3" stroke-linecap="round"/><path d="M170 64V46" stroke="#fff6fb" stroke-width="3"/><g transform="translate(170 42)"><g class="rotor"><rect x="-86" y="-3" width="172" height="6" rx="3" fill="#3ee0ff"/></g></g><g transform="translate(58 74)"><g class="rotor rotor-tail"><rect x="-11" y="-2" width="22" height="4" rx="2" fill="#ff4fa3"/></g></g></g>${shotShine(id)}`
};
function vehicleClass(name) {
  const text = fold(name);
  if (/\b(bike|bmx|manchez|avarus|bobber|faggio|sanchez|bati|akuma|hexer|daemon|scorcher|erode|nightblade|hakuchou|shinobi|diabolus|innovation|sovereign|bagger|wolfsbane|cliffhanger|gargoyle|defiler|esskey|ruffian|vader|pcj|thrust|vortex|stryder|reever|powersurge|shotaro|fcr|carbon)\b/.test(text)) return "bike";
  if (/\b(bison|slamvan|burrito|boxville|mule|phantom|hauler|rancher|rebel|caracara|sandking|yosemite|marshall|injection|youga|reclaimer|walton|camper|journey|rumpo|speedo|pony|moonbeam|paradise|guardian|benson|pounder|packer|stockade|bus|coach|hellion|crawler|verus|mesa|granger|patriot|dubsta|baller|cavalcade|contender|riata|kamacho|freecrawler|everon|outlaw|vagrant|winky|squaddie|aleutian|dorado|terminus|castigator|boor|ratel|draugur|bobcat|sadler|bodhi|dloader|kalahari|bifta|dune|blazer)\b/.test(text)) return "truck";
  if (/\b(volatus|maverick|buzzard|frogger|cargobob|swift|supervolito|heli|savage|hunter|akula|havok|seasparrow|annihilator|valkyrie|sparrow)\b/.test(text) || text.includes("helicopter")) return "heli";
  if (/\b(jet|jets|mammatus|plane|sungrazer|lazer|mallard|dodo|vestra|luxor|shamal|cuban|velum|nimbus|hydra|besra|miljet|titan|pyro|starling|seabreeze|nokota|molotok|alkonost|bombushka|volatol|howard)\b/.test(text) || text.includes("fighter") || text.includes("seaplane")) return "plane";
  if (/\b(boat|dinghy|speeder|jetmax|marquis|tropic|squalo|seashark|toro|suntrap|longfin|tug|predator|kosatka|avisa)\b/.test(text)) return "boat";
  return "car";
}
function vehicleArt(name, thumb = false) {
  const kind = vehicleClass(name);
  const id = `v${vehicleShot++}`;
  return `<svg class="vehicle-shot${thumb ? " is-thumb" : ""}" viewBox="0 0 320 120" role="img" aria-label="${safe(vehicleLabels[kind])}">${vehicleScenes[kind](id)}</svg>`;
}
function missionSpot(mission) {
  if (mission.marker && pointMap.has(mission.marker)) {
    const point = pointMap.get(mission.marker);
    return { text:`Ponto no mapa · ${placeLabel(point)}`, point:point.id, region:"" };
  }
  const named = missionPlaces[mission.name];
  if (named && anchors[named]) return { text:`Referência · ${named}`, point:"", region:named };
  const region = chapterAnchor[mission.chapter] || "Vice City";
  return { text:`Região da campanha · ${region}`, point:"", region };
}
const missionIds = new Set(data.missions.map((mission) => mission.id));
const counts = new Map();
for (const point of points) counts.set(point.kind,(counts.get(point.kind) || 0) + 1);
const kinds = Object.keys(data.categories).filter((kind) => counts.has(kind));
const grouped = new Map();
for (const kind of kinds) {
  const group = data.categories[kind].group;
  if (!grouped.has(group)) grouped.set(group, []);
  grouped.get(group).push(kind);
}

const ui = {
  page:"map", pane:"layers", active:new Set(["vehicle","easteregg","safehouse","stunt","treasure"]),
  query:"", focusedKind:null, hideFound:false, selected:null, region:"", listLimit:70,
  openGroups:new Set(["Exploração","Atividades"]), libraryQuery:"", libraryScope:"", libraryLimit:42,
  platform:"ps5", mode:"night", found:new Set(), saved:new Set(), missions:new Set()
};
const persistenceKey = "atlas-leonida-progress-v1";
let toastTimer;
const serverMode = window.ATLAS_SERVER === true;
let progressBusy = false;

async function portal(path, payload) {
  const response = await fetch(path, payload === undefined ? {cache:"no-store"} : {
    method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(payload)
  });
  if (response.status === 403) {
    window.location.replace("/");
    throw new Error("Sua sessão expirou.");
  }
  if (!response.ok) throw new Error("Não foi possível salvar o progresso na conta.");
  return response.json();
}

function restoreProgress(value, merge = false) {
  if (!value || value.version !== 1) throw new Error("Arquivo de progresso inválido.");
  const safeList = (key, allowed) => {
    if (!Array.isArray(value[key])) throw new Error("Arquivo de progresso inválido.");
    return value[key].filter((id) => typeof id === "string" && allowed.has(id));
  };
  const found = safeList("found",pointMap);
  const saved = safeList("saved",pointMap);
  const missions = safeList("missions",missionIds);
  ui.found = new Set(merge ? [...ui.found,...found] : found);
  ui.saved = new Set(merge ? [...ui.saved,...saved] : saved);
  ui.missions = new Set(merge ? [...ui.missions,...missions] : missions);
}

function progressData() {
  return {version:1, found:[...ui.found], saved:[...ui.saved], missions:[...ui.missions]};
}

function saveLocal() {
  try {
    localStorage.setItem(persistenceKey,JSON.stringify(progressData()));
  } catch {
    announce("O navegador bloqueou o armazenamento local. Exporte o progresso para guardá-lo.");
  }
}

function announce(message) {
  $("toast").textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").textContent="",3000);
}

async function toggleProgress(key,id) {
  if (progressBusy) return;
  const entries = ui[key];
  const value = !entries.has(id);
  if (serverMode) {
    progressBusy = true;
    try {
      await portal("/api/progress",{id,key:key === "saved" ? "saved" : "done",value});
    } catch (error) {
      announce(error.message);
      return;
    } finally {
      progressBusy = false;
    }
  }
  if (value) entries.add(id);
  else entries.delete(id);
  if (!serverMode) saveLocal();
  if (ui.page === "map") {
    renderSide(false);
    detail();
  } else {
    renderLibraryRows();
  }
}

const canvas = $("map");
const context = canvas.getContext("2d");
const [left,north,right,bottom] = data.bounds;
const camera = {x:0,y:0,zoom:1,base:1,width:0,height:0,dpr:1,frame:0,hits:[]};
const basemaps = {};
const readyMaps = new Set();

function loadBasemap(mode) {
  if (basemaps[mode]) return;
  const image = new Image();
  basemaps[mode] = image;
  image.onload = () => {
    readyMaps.add(mode);
    drawSoon();
  };
  image.onerror = () => announce("A cartografia não pôde ser carregada.");
  image.src = (window.LEONIDA_MAPS && window.LEONIDA_MAPS[mode]) || `leonida-${mode}.webp`;
}

let sizing = false;
let sizingAgain = false;
function updateCanvasSize() {
  if (sizing) {
    sizingAgain = true;
    return;
  }
  const box = $("map-frame").getBoundingClientRect();
  if (box.width < 5 || box.height < 5) return;
  sizing = true;
  const fitted = !camera.x;
  const ratio = camera.base > 0 ? camera.zoom / camera.base : 1;
  camera.width = box.width;
  camera.height = box.height;
  camera.dpr = Math.min(devicePixelRatio || 1,2);
  const nextWidth = Math.round(camera.width*camera.dpr);
  const nextHeight = Math.round(camera.height*camera.dpr);
  if (canvas.width !== nextWidth) canvas.width = nextWidth;
  if (canvas.height !== nextHeight) canvas.height = nextHeight;
  camera.base = Math.min(camera.width/(right-left),camera.height/(bottom-north));
  if (fitted) home();
  else {
    camera.zoom = Math.max(camera.base*.87,Math.min(camera.base*18,ratio*camera.base));
    drawSoon();
  }
  sizing = false;
  if (sizingAgain) {
    sizingAgain = false;
    updateCanvasSize();
  }
}

function home() {
  camera.x = (left+right)/2;
  camera.y = (north+bottom)/2;
  camera.zoom = camera.base;
  ui.region = "";
  drawSoon();
  renderRegions();
}

function screen(x,y) {
  return [(x-camera.x)*camera.zoom+camera.width/2,(y-camera.y)*camera.zoom+camera.height/2];
}

function world(x,y) {
  return [(x-camera.width/2)/camera.zoom+camera.x,(y-camera.height/2)/camera.zoom+camera.y];
}

function clampCenter() {
  camera.x = Math.max(left,Math.min(right,camera.x));
  camera.y = Math.max(north,Math.min(bottom,camera.y));
}

function zoomAt(multiplier,x=camera.width/2,y=camera.height/2) {
  const before = world(x,y);
  camera.zoom = Math.max(camera.base*.87,Math.min(camera.base*18,camera.zoom*multiplier));
  const after = world(x,y);
  camera.x += before[0]-after[0];
  camera.y += before[1]-after[1];
  clampCenter();
  drawSoon();
}

function drawSoon() {
  if (camera.frame || $("map-page").hidden) return;
  camera.frame = requestAnimationFrame(() => {
    camera.frame = 0;
    drawMap();
  });
}

function mapPoints() {
  const query = fold(ui.query).trim();
  const terms = query.split(/\s+/).filter(Boolean);
  return points.filter((point) => {
    if (ui.hideFound && ui.found.has(point.id)) return false;
    if (ui.pane === "saved" && !ui.saved.has(point.id)) return false;
    if (ui.focusedKind && point.kind !== ui.focusedKind) return false;
    if (terms.length) return terms.every((term) => point.search.includes(term));
    return ui.pane === "saved" || ui.focusedKind || ui.active.has(point.kind);
  });
}

let visiblePoints = [];
function drawMap() {
  if (!camera.width || !camera.height) return;
  const ctx = context;
  ctx.setTransform(camera.dpr,0,0,camera.dpr,0,0);
  ctx.fillStyle = ui.mode === "night" ? "#142c30" : "#8bbbc0";
  ctx.fillRect(0,0,camera.width,camera.height);
  const [x1,y1] = screen(left,north);
  if (readyMaps.has(ui.mode)) {
    ctx.drawImage(basemaps[ui.mode],x1,y1,(right-left)*camera.zoom,(bottom-north)*camera.zoom);
  }
  const step = Math.max(26,32*camera.zoom);
  const origin = screen(0,0);
  ctx.beginPath();
  for (let x = ((origin[0]%step)+step)%step; x < camera.width; x += step) {
    ctx.moveTo(x,0);
    ctx.lineTo(x,camera.height);
  }
  for (let y = ((origin[1]%step)+step)%step; y < camera.height; y += step) {
    ctx.moveTo(0,y);
    ctx.lineTo(camera.width,y);
  }
  ctx.strokeStyle = ui.mode === "night" ? "#e1f9ef12" : "#13393919";
  ctx.lineWidth = 1;
  ctx.stroke();
  drawClusters(ctx);
  ctx.font = `700 ${camera.zoom > camera.base*4 ? 13 : 10}px ui-monospace, monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const label of data.labels) {
    const [x,y] = screen(label.x,label.y);
    if (x<-100 || y<45 || x>camera.width+100 || y>camera.height-20) continue;
    ctx.lineWidth = 3;
    ctx.strokeStyle = ui.mode === "night" ? "#1b2927dd" : "#faf0d6dd";
    ctx.fillStyle = ui.mode === "night" ? "#e4eee0" : "#263833";
    ctx.strokeText(label.name.toLocaleUpperCase("pt-BR"),x,y);
    ctx.fillText(label.name.toLocaleUpperCase("pt-BR"),x,y);
  }
  if (ui.selected) {
    const point = ui.selected;
    const [x,y] = screen(point.x,point.y);
    circle(ctx,x,y,14,"#21352b","#f8d6b8",2);
    circle(ctx,x,y,7,data.categories[point.kind].color);
  }
  $("map-zoom").textContent = `${Math.round(camera.zoom/camera.base*100)}%`;
  placePulse();
}

function placePulse() {
  const pulse = $("pin-pulse");
  if (!pulse) return;
  if (!ui.selected || $("map-page").hidden) {
    pulse.hidden = true;
    return;
  }
  const [x,y] = screen(ui.selected.x,ui.selected.y);
  const visible = x > -40 && y > -40 && x < camera.width+40 && y < camera.height+40;
  pulse.hidden = !visible;
  pulse.style.left = `${x}px`;
  pulse.style.top = `${y}px`;
}

function circle(ctx,x,y,r,color,stroke,width=1) {
  ctx.beginPath();
  ctx.arc(x,y,r,0,2*Math.PI);
  ctx.fillStyle = color;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

function drawClusters(ctx) {
  const clusters = new Map();
  const level = camera.zoom/camera.base;
  const cell = level > 9 ? 15 : level > 3.5 ? 24 : 31;
  for (const point of visiblePoints) {
    if (ui.selected?.id === point.id) continue;
    const [x,y] = screen(point.x,point.y);
    if (x<-20 || x>camera.width+20 || y<-20 || y>camera.height+20) continue;
    const key = `${Math.floor(x/cell)},${Math.floor(y/cell)}`;
    const bucket = clusters.get(key);
    if (bucket) {
      bucket.x += x;
      bucket.y += y;
      bucket.points.push(point);
    } else {
      clusters.set(key,{x,y,points:[point]});
    }
  }
  camera.hits = [];
  for (const bucket of clusters.values()) {
    const n = bucket.points.length;
    const x = bucket.x/n;
    const y = bucket.y/n;
    const point = bucket.points[0];
    const color = data.categories[point.kind].color;
    const radius = n > 1 ? n > 99 ? 12 : 10 : level > 4 ? 7 : 5;
    circle(ctx,x,y,radius,n > 1 ? "#213c32" : ui.found.has(point.id) ? "#375144" : color,n > 1 ? "#b2c9b0" : "#1a2e29",1);
    if (n > 1) {
      ctx.fillStyle = "#eef6e8";
      ctx.font = "700 9px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(n,x,y+.2);
    } else if (ui.found.has(point.id)) {
      ctx.strokeStyle = "#d1ebc0";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x-3,y);
      ctx.lineTo(x-1,y+2);
      ctx.lineTo(x+3,y-3);
      ctx.stroke();
    }
    camera.hits.push({x,y,radius,points:bucket.points});
  }
}

function hitMap(x,y) {
  const near = camera.hits.filter((item) => Math.hypot(x-item.x,y-item.y)<item.radius+5);
  near.sort((a,b) => Math.hypot(x-a.x,y-a.y)-Math.hypot(x-b.x,y-b.y));
  const hit = near[0];
  if (!hit) {
    ui.selected = null;
    detail();
    drawSoon();
    return;
  }
  if (hit.points.length === 1) {
    openPoint(hit.points[0]);
    return;
  }
  if (camera.zoom >= camera.base*17.9) {
    const options = hit.points.slice(0,40).map(resultRow).join("");
    dialog("Pontos neste local", `<div>${options}</div>`);
    return;
  }
  const [wx,wy] = world(hit.x,hit.y);
  camera.x = wx;
  camera.y = wy;
  camera.zoom = Math.min(camera.base*18,camera.zoom*1.85);
  drawSoon();
}

function localPointer(event) {
  const box = canvas.getBoundingClientRect();
  return {x:event.clientX-box.left,y:event.clientY-box.top};
}

function mapEvents() {
  const pointers = new Map();
  let distance = 0;
  let moved = false;
  let start = null;
  canvas.addEventListener("pointerdown",(event) => {
    if (event.button !== 0) return;
    const point = localPointer(event);
    if (!pointers.size) {
      start = point;
      moved = false;
    }
    pointers.set(event.pointerId,point);
    if (pointers.size > 1) {
      const [a,b] = [...pointers.values()];
      distance = Math.hypot(a.x-b.x,a.y-b.y);
      moved = true;
    }
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove",(event) => {
    const last = pointers.get(event.pointerId);
    if (!last) return;
    const point = localPointer(event);
    pointers.set(event.pointerId,point);
    if (pointers.size > 1) {
      const [a,b] = [...pointers.values()];
      const next = Math.hypot(a.x-b.x,a.y-b.y);
      if (distance > 2 && next > 2) zoomAt(next/distance,(a.x+b.x)/2,(a.y+b.y)/2);
      distance = next;
      return;
    }
    if (!moved && start && Math.hypot(point.x-start.x,point.y-start.y)<4) return;
    moved = true;
    canvas.classList.add("dragging");
    camera.x -= (point.x-last.x)/camera.zoom;
    camera.y -= (point.y-last.y)/camera.zoom;
    clampCenter();
    drawSoon();
  });
  canvas.addEventListener("pointerup",(event) => {
    pointers.delete(event.pointerId);
    canvas.classList.remove("dragging");
    if (!moved && !pointers.size) {
      const point = localPointer(event);
      hitMap(point.x,point.y);
    }
  });
  canvas.addEventListener("pointercancel",(event) => {
    pointers.delete(event.pointerId);
    canvas.classList.remove("dragging");
  });
  canvas.addEventListener("wheel",(event) => {
    event.preventDefault();
    const point = localPointer(event);
    zoomAt(Math.exp(-event.deltaY*.0013),point.x,point.y);
  },{passive:false});
  canvas.addEventListener("keydown",(event) => {
    if (["-","+","="].includes(event.key)) {
      event.preventDefault();
      zoomAt(event.key === "-" ? .8 : 1.25);
    }
    const delta = {ArrowUp:[0,-35],ArrowDown:[0,35],ArrowLeft:[-35,0],ArrowRight:[35,0]}[event.key];
    if (delta) {
      event.preventDefault();
      camera.x += delta[0]/camera.zoom;
      camera.y += delta[1]/camera.zoom;
      clampCenter();
      drawSoon();
    }
  });
}

function renderRegions() {
  const featured = ["Vice City","Vice Beach","Port Gellhorn","Ambrosia","Key Lento","Waning Sands"];
  $("regions").innerHTML = featured.filter((name) => data.labels.some((label) => label.name === name))
    .map((name) => `<button type="button" data-region="${safe(name)}" class="${ui.region === name ? "current" : ""}">${safe(name)}</button>`).join("");
}

function groupIcon(kind) {
  if (kind === "vehicle") return "car";
  if (kind === "easteregg") return "spark";
  return groupGlyph[data.categories[kind].group] || "pin";
}

function glyph(kind) {
  const category = data.categories[kind];
  return `<span class="glyph" style="--marker:${category.color}">${icon(groupIcon(kind))}</span>`;
}

function resultRow(point) {
  const category = data.categories[point.kind];
  const found = ui.found.has(point.id);
  const lead = point.kind === "vehicle" ? vehicleArt(point.name, true) : glyph(point.kind);
  return `<button type="button" class="result" data-point="${safe(point.id)}">${lead}<span class="result-copy"><strong>${safe(point.name)}</strong><small>${safe(placeLabel(point))}</small></span><i aria-hidden="true">${icon(found ? "check" : "arrow")}</i></button>`;
}

function renderSide(reset = true) {
  all("[data-pane]").forEach((button) => {
    button.classList.toggle("current",button.dataset.pane === ui.pane);
    button.setAttribute("aria-pressed",String(button.dataset.pane === ui.pane));
  });
  visiblePoints = mapPoints();
  const isLayers = ui.pane === "layers" && !ui.query.trim();
  const target = $("side-body");
  const previousScroll = reset ? 0 : target.scrollTop;
  if (isLayers) {
    $("side-tools").innerHTML = `<div class="tools-row"><span>${ui.active.size} camadas ativas</span><div><button class="text-action" type="button" data-layers="all">Tudo</button><button class="text-action" type="button" data-layers="none">Limpar</button></div></div>`;
    target.innerHTML = `<div class="group">${[...grouped].map(([group,entries]) => `<details data-group="${safe(group)}"${ui.openGroups.has(group) ? " open" : ""}><summary>${icon(groupGlyph[group])}${safe(group)}</summary>${entries.map((kind) => {
      const entry = data.categories[kind];
      return `<div class="layer-row"><button type="button" data-kind="${kind}" aria-pressed="${ui.active.has(kind)}" class="layer-toggle" style="--marker:${entry.color}"><span class="layer-dot"></span><strong>${safe(entry.name)}</strong><small>${number.format(counts.get(kind))}</small></button><button type="button" class="layer-list" aria-label="Listar ${safe(entry.name)}" data-list-kind="${kind}">${icon("list")}</button></div>`;
    }).join("")}</details>`).join("")}</div>`;
  } else {
    const categoryLabel = ui.focusedKind ? ` · ${data.categories[ui.focusedKind].name}` : "";
    $("side-tools").innerHTML = `<div class="tools-row"><span>${number.format(visiblePoints.length)} resultados${safe(categoryLabel)}</span>${ui.focusedKind ? '<button type="button" class="text-action" id="clear-kind">Todas as camadas</button>' : ""}</div>`;
    target.innerHTML = visiblePoints.slice(0,ui.listLimit).map(resultRow).join("") ||
      `<p class="empty">${ui.pane === "saved" ? "Seus pontos salvos aparecem aqui." : "Nenhum ponto para estes filtros."}</p>`;
    if (visiblePoints.length>ui.listLimit) target.insertAdjacentHTML("beforeend",'<button type="button" class="button more" id="side-more">Mostrar mais locais</button>');
  }
  target.scrollTop = previousScroll;
  drawSoon();
}

function detail() {
  const host = $("marker-detail");
  const point = ui.selected;
  host.hidden = !point;
  if (!point) return;
  const open = host.querySelector("details")?.open;
  const category = data.categories[point.kind];
  const reference = point.confidence === "community" ? "Registro comunitário" : "Fonte cartográfica aberta";
  const subtype = { "Vehicle request":"Pedido de veículo","Vehicle spawn":"Ponto de aparecimento","Standout vehicle":"Veículo em destaque" }[point.type];
  const where = placeLabel(point);
  host.innerHTML = `<div class="detail-top" style="--marker:${category.color}">${glyph(point.kind)}<span>${safe(subtype || category.name)}</span><button type="button" class="close" id="close-point" aria-label="Fechar ponto">${icon("close")}</button></div>
    ${point.kind === "vehicle" ? vehicleArt(point.name) : ""}
    <h2 id="point-name" tabindex="-1">${safe(point.name)}</h2>
    <p>${safe(where)} · ${reference}${point.edition ? " · Ultimate Edition" : ""}</p>
    ${point.note ? `<details${open ? " open" : ""}><summary>Localização e observações da fonte</summary><p lang="en">${safe(point.note)}</p></details>` : ""}
    <div class="btn-row"><button type="button" id="found-point" class="button ${ui.found.has(point.id) ? "" : "primary"}" aria-pressed="${ui.found.has(point.id)}">${icon("check")} ${ui.found.has(point.id) ? "Achado" : "Marcar como achado"}</button><button type="button" id="save-point" class="button" aria-pressed="${ui.saved.has(point.id)}">${icon("bookmark")} ${ui.saved.has(point.id) ? "Salvo" : "Salvar"}</button></div>
    <button type="button" class="text-action" id="next-point" ${visiblePoints.some((entry) => entry.kind === point.kind && entry.id !== point.id && !ui.found.has(entry.id)) ? "" : "disabled"}>Próximo da mesma categoria</button>`;
}

function openPoint(point, focus = false) {
  if (!point) return;
  if ($("modal").open) $("modal").close();
  if (ui.page !== "map") {
    ui.query = "";
    $("map-search").value = "";
    ui.focusedKind = point.kind;
    ui.pane = "points";
    ui.listLimit = 70;
    showPage("map");
  }
  ui.selected = point;
  camera.x = point.x;
  camera.y = point.y;
  camera.zoom = Math.max(camera.zoom,camera.base*5);
  detail();
  drawSoon();
  if (focus) $("point-name")?.focus({preventScroll:true});
}

function nextPoint() {
  const current = ui.selected;
  if (!current) return;
  let best = null;
  let distance = Infinity;
  for (const point of visiblePoints) {
    if (point.id === current.id || point.kind !== current.kind || ui.found.has(point.id)) continue;
    const candidate = Math.hypot(point.x-current.x,point.y-current.y);
    if (candidate < distance) {
      distance = candidate;
      best = point;
    }
  }
  openPoint(best,true);
}

const libraryInfo = {
  missions:["Campanha","Missões de Leonida","Checklist por capítulo, com a região da campanha e atalho para o mapa.", "flag"],
  vehicles:["Garagem","Veículos em destaque","Ilustração por tipo, região e ponto exato no mapa.", "car"],
  secrets:["Exploração","Segredos de Leonida","Descubra easter eggs, tesouros e pacotes escondidos.", "spark"],
  codes:["PlayStation · Xbox","Códigos e treino","Consulte as sequências publicadas e pratique no direcional.", "game"],
  guides:["Guia de campo","Guias de exploração","Encontre uma atividade, monte uma rota e confira as atualizações do jogo.", "book"]
};
const sourceLinks = {
  map:"https://github.com/fbritoferreira/gta6#license",
  missions:"https://www.gtabase.com/gta-6/missions/",
  codes:"https://www.playnesta.com/games/gta6/guides/gta6-cheats-guide",
  news:"https://www.rockstargames.com/newswire/article/39akk424a9oo53/grand-theft-auto-vi-now-available",
  notes:"https://support.rockstargames.com/game/gta-vi"
};
const libraryViews = {
  missions:[["","Todos os capítulos"],...[...new Set(data.missions.map((row) => row.chapter))].map((chapter) => [chapter,chapter]),["optional","Somente opcionais"],["pending","Somente pendentes"]],
  vehicles:[["","Todos os veículos"],["Vehicle request","Pedidos de veículo"],["Standout vehicle","Veículos em destaque"],["Vehicle spawn","Pontos de aparecimento"]],
  secrets:[["","Todos os segredos"],["easteregg","Easter eggs"],["treasure","Tesouros"],["package","Pacotes escondidos"]],
  codes:[["","Todos os efeitos"],...[...new Set(data.codes.map((row) => row.group))].map((group) => [group,group])]
};

function showPage(page) {
  const changed = ui.page !== page;
  ui.page = page;
  all(".nav [data-page]").forEach((button) => {
    button.classList.toggle("current",button.dataset.page === page);
    if (button.dataset.page === page) button.setAttribute("aria-current","page");
    else button.removeAttribute("aria-current");
  });
  $("map-page").hidden = page !== "map";
  $("library").hidden = page === "map";
  if (page === "map") {
    renderSide();
    detail();
    requestAnimationFrame(updateCanvasSize);
  } else {
    if (changed) {
      ui.libraryQuery = "";
      ui.libraryScope = "";
      ui.libraryLimit = 42;
    }
    renderLibrary();
  }
}

function renderLibrary() {
  const [tag,title,caption] = libraryInfo[ui.page];
  const options = libraryViews[ui.page];
  const controls = options ? `<div class="library-tools"><label class="search">${icon("search")}<input type="search" id="library-search" aria-label="Buscar neste catálogo" placeholder="Buscar por nome" autocomplete="off"></label><select id="library-scope" aria-label="Filtrar catálogo">${options.map(([value,label]) => `<option value="${safe(value)}">${safe(label)}</option>`).join("")}</select>${ui.page === "codes" ? '<select id="platform" aria-label="Plataforma"><option value="ps5">PlayStation 5</option><option value="xbox">Xbox Series</option></select>' : ""}</div>` : "";
  $("library").innerHTML = `<header class="library-top"><div><p class="kicker"><span></span>${safe(tag)}</p><h1>${safe(title)}<span>.</span></h1><p>${safe(caption)}</p></div><div class="map-summary" id="library-count"></div></header>${controls}<div class="library-grid" id="library-rows"></div><div id="library-more"></div>`;
  if (options) {
    $("library-search").value = ui.libraryQuery;
    $("library-scope").value = ui.libraryScope;
  }
  if ($("platform")) $("platform").value = ui.platform;
  renderLibraryRows();
}

function missionRow(mission) {
  const marked = ui.missions.has(mission.id);
  const spot = missionSpot(mission);
  const jump = spot.point
    ? `<button type="button" class="button" data-point="${safe(spot.point)}">${icon("pin")} Ver ponto no mapa</button>`
    : `<button type="button" class="button" data-region="${safe(spot.region)}">${icon("pin")} Ver região no mapa</button>`;
  return `<article class="entry ${marked ? "is-done" : ""}"><span class="mission-mark ${mission.optional ? "is-optional" : ""}" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16 9"/></svg></span><span class="tag">${safe(mission.chapter)}${mission.optional ? " · Opcional" : ""}</span><h2>${safe(mission.name)}</h2><p class="where">${icon("pin")} ${safe(spot.text)}</p><div class="entry-actions">
    <button type="button" class="button ${marked ? "primary" : ""}" data-mission="${safe(mission.id)}" aria-pressed="${marked}">${icon("check")} ${marked ? "Concluída" : "Concluir"}</button>
    ${jump}
    <a class="link-button" href="${safe(mission.source)}" target="_blank" rel="noopener">Ver guia da missão</a></div></article>`;
}

function pointEntry(point) {
  const category = data.categories[point.kind];
  const marked = ui.found.has(point.id);
  const where = placeLabel(point);
  const vehicle = point.kind === "vehicle";
  const subtype = { "Vehicle request":"Pedido de veículo", "Vehicle spawn":"Ponto de aparecimento", "Standout vehicle":"Veículo em destaque" }[point.type];
  const tag = vehicle ? `${vehicleLabels[vehicleClass(point.name)]}${where ? ` · ${where}` : ""}` : (where || category.name);
  return `<article class="entry">${vehicle ? vehicleArt(point.name) : ""}<div class="entry-head">${vehicle ? "" : glyph(point.kind)}<div><span class="tag">${safe(tag)}</span><h2>${safe(point.name)}</h2></div></div>
    ${vehicle ? `<p>${safe(subtype || "Veículo")}${where ? ` em ${safe(where)}` : ". Abra no mapa para ver o ponto exato"}.</p>` : ""}
    <div class="entry-actions"><button type="button" class="button primary" data-point="${safe(point.id)}">${icon("pin")} Ver no mapa</button>${marked ? '<span class="tag">Achado</span>' : ""}</div></article>`;
}

function codeRow(row,index) {
  return `<article class="entry"><span class="tag">${safe(row.group)}</span><h2>${safe(row.name)}</h2><div class="cheat-keys" aria-label="${safe(row.keys.join(" "))}">${row.keys.map((key) => `<kbd>${key}</kbd>`).join("")}</div><p><strong>Como liberar</strong><br>${safe(row.unlock)}</p><button type="button" class="button" data-train="${index}">${icon("game")} Treinar</button></article>`;
}

function guideCards() {
  const cards = [
    ["Colecionáveis","Cartas colecionáveis","Filtre só as cartas. Depois de cada coleta, abra o próximo ponto da categoria.", "card"],
    ["Exploração","Saltos e acrobacias","Use a lista para escolher um salto pelo nome ou abra direto no mapa.", "stunt"],
    ["Pedidos de veículo","Garagem","Veja as localizações de veículos do catálogo e os pedidos disponíveis.", "page:vehicles"],
    ["Exploração","Segredos e easter eggs","Abra os detalhes no mapa para consultar as observações da fonte.", "page:secrets"],
    ["Campanha","Checklist da história","Confira as missões por capítulo e marque as que concluiu.", "page:missions"],
    ["Colecionáveis","Pacotes escondidos","Filtre os pacotes e esconda a coleta que já marcou.", "package"],
  ];
  const guides = cards.map(([tag,title,copy,action]) => `<article class="entry"><span class="tag">${tag}</span><h2>${title}</h2><p>${copy}</p><div class="entry-actions"><button type="button" class="button primary" ${action.startsWith("page:") ? `data-page="${action.slice(5)}"` : `data-guide="${action}"`}>Abrir ${icon("arrow")}</button></div></article>`);
  guides.push(`<article class="entry"><span class="tag">Atualizações</span><h2>Notícias e suporte</h2><p>Consulte os anúncios e as notas de atualização publicados pela Rockstar.</p><a href="${sourceLinks.news}" target="_blank" rel="noopener">Newswire</a><a href="${sourceLinks.notes}" target="_blank" rel="noopener">Suporte de GTA VI</a></article>`);
  guides.push(`<article class="entry"><span class="tag">Créditos</span><h2>Fontes do atlas</h2><p>Cartografia reestilizada e catálogo adaptado do Open GTA 6 Map. Nomes de missões e sequências de comandos incluem referências para consulta.</p><a href="${sourceLinks.map}" target="_blank" rel="noopener">Mapa e licença CC BY 4.0</a><a href="${sourceLinks.missions}" target="_blank" rel="noopener">Lista de missões</a><a href="${sourceLinks.codes}" target="_blank" rel="noopener">Referências de códigos</a></article>`);
  return guides.join("");
}

function libraryMatches(text) {
  return fold(ui.libraryQuery).trim().split(/\s+/).every((term) => fold(text).includes(term));
}

function renderLibraryRows() {
  const dest = $("library-rows");
  const extra = $("library-more");
  if (!dest || !extra) return;
  if (ui.page === "guides") {
    dest.innerHTML = guideCards();
    return;
  }
  const scope = ui.libraryScope;
  let rows, markup, suffix = "";
  if (ui.page === "missions") {
    rows = data.missions.filter((row) => libraryMatches(row.name) &&
      (!scope || (scope === "pending" && !ui.missions.has(row.id)) ||
        (scope === "optional" && row.optional) || row.chapter === scope));
    markup = missionRow;
    suffix = ` · ${ui.missions.size} concluídas`;
  } else if (ui.page === "codes") {
    rows = data.codes.filter((row) => (!scope || row.group === scope) &&
      libraryMatches(`${row.name} ${row.sourceName} ${row.group}`));
    markup = (row) => codeRow(row,data.codes.indexOf(row));
  } else {
    const group = ui.page === "vehicles" ? ["vehicle"] : ["easteregg","treasure","package"];
    rows = points.filter((row) => group.includes(row.kind) &&
      (!scope || scope === row.kind || scope === row.type) && libraryMatches(row.search));
    markup = pointEntry;
  }
  $("library-count").innerHTML = `<strong>${number.format(rows.length)}</strong><span>resultados${suffix}</span>`;
  dest.innerHTML = rows.slice(0,ui.libraryLimit).map(markup).join("") || '<p class="empty">Nenhum resultado para estes filtros.</p>';
  extra.innerHTML = rows.length > ui.libraryLimit ? '<button type="button" class="button more" id="load-more">Mostrar mais</button>' : "";
  if (ui.page === "codes") extra.insertAdjacentHTML("beforeend",`<p class="foot">Sequências reportadas pela comunidade. <a href="${sourceLinks.codes}" target="_blank" rel="noopener">Consultar referências</a></p>`);
}

const modal = $("modal");
let trainer = null;

function dialog(title,markup) {
  modal.innerHTML = `<button type="button" class="close" id="close-modal" aria-label="Fechar">${icon("close")}</button><h2 id="modal-title">${safe(title)}</h2>${markup}`;
  if (!modal.open) modal.showModal();
}

function help() {
  dialog("Use o App GTA VI durante o jogo", `<ol><li>Busque um lugar ou navegue pelas camadas do mapa.</li><li>Selecione um ponto para abrir as informações disponíveis na fonte.</li><li>Salve o ponto para voltar depois ou marque como achado para atualizar seu progresso.</li></ol><button type="button" class="button primary" id="close-help">Explorar</button>`);
}

function journal() {
  const groups = [
    ["Pontos marcados",ui.found.size,points.length],
    ["Missões concluídas",ui.missions.size,data.missions.length],
    ["Veículos em destaque",points.filter((point) => point.kind === "vehicle" && ui.found.has(point.id)).length,counts.get("vehicle")],
    ["Easter eggs",points.filter((point) => point.kind === "easteregg" && ui.found.has(point.id)).length,counts.get("easteregg")]
  ];
  dialog("Meu progresso",`<p>${number.format(ui.saved.size)} ${ui.saved.size === 1 ? "ponto salvo" : "pontos salvos"}. ${serverMode ? "O progresso fica disponível na sua conta." : "O progresso fica neste navegador e pode ser levado para outro aparelho com um arquivo."}</p><div class="meter-list">${groups.map(([label,done,total],i) => `<div><label for="meter-${i}"><span>${label}</span><span>${number.format(done)} / ${number.format(total)}</span></label><progress id="meter-${i}" value="${done}" max="${total}"></progress></div>`).join("")}</div><div class="btn-row"><button class="button primary" type="button" id="export-progress">Exportar progresso</button>${serverMode ? '<button class="button" type="button" id="sign-out">Sair da conta</button>' : '<button class="button" type="button" id="import-progress">Importar progresso</button><input type="file" id="progress-file" accept=".json,application/json" hidden>'}</div>`);
}

function exportProgress() {
  const url = URL.createObjectURL(new Blob([JSON.stringify(progressData())],{type:"application/json"}));
  const link = document.createElement("a");
  link.href = url;
  link.download = "atlas-leonida-progresso.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url),1000);
}

async function importProgress(file) {
  if (!file) return;
  try {
    if (file.size>1024*1024) throw new Error("O arquivo é muito grande.");
    restoreProgress(JSON.parse(await file.text()),true);
    saveLocal();
    renderSide();
    detail();
    if (ui.page !== "map") renderLibraryRows();
    journal();
    announce("Progresso importado.");
  } catch (error) {
    announce(error instanceof SyntaxError ? "Arquivo de progresso inválido." : error.message);
  }
}

function openTrainer(index) {
  const code = data.codes[index];
  if (!code) return;
  trainer = {code,entered:0,error:false};
  const platform = ui.platform === "ps5" ? "L1 + R1" : "LB + RB";
  dialog(code.name,`<p>Treino de direcional · ${safe(platform)}</p><div class="trainer-board" id="trainer-board"></div><div class="trainer-actions">${["←","↑","↓","→"].map((key) => `<button type="button" class="button" data-code-key="${key}">${key}</button>`).join("")}</div><p id="trainer-status" role="status"></p><button type="button" class="button" id="restart-code">Recomeçar</button>`);
  trainerUpdate();
}

function trainerUpdate() {
  if (!trainer || !$("trainer-board")) return;
  $("trainer-board").innerHTML = trainer.code.keys.map((key,index) => `<kbd class="${index < trainer.entered ? "correct" : index === trainer.entered ? "next" : ""}">${key}</kbd>`).join("");
  $("trainer-status").textContent = trainer.entered === trainer.code.keys.length ? "Sequência concluída." :
    trainer.error ? "Sequência reiniciada. Tente desde a primeira seta." : "Use as setas do teclado ou toque nos botões.";
}

function trainerInput(key) {
  if (!trainer || trainer.entered >= trainer.code.keys.length) return;
  trainer.error = trainer.code.keys[trainer.entered] !== key;
  trainer.entered = trainer.error ? 0 : trainer.entered+1;
  trainerUpdate();
}

function setPane(pane, kind = null) {
  ui.pane = pane;
  ui.focusedKind = kind;
  ui.listLimit = 70;
  renderSide();
}

function focusKind(kind) {
  if (!counts.has(kind)) return;
  ui.query = "";
  $("map-search").value = "";
  ui.selected = null;
  setPane("points",kind);
  showPage("map");
}

function pageClick(event) {
  const button = event.target.closest("button");
  if (!button) return;
  const play = button.dataset;
  if (play.page) showPage(play.page);
  else if (play.pane) setPane(play.pane);
  else if (play.kind) {
    const kind = play.kind;
    if (ui.active.has(kind)) ui.active.delete(kind);
    else ui.active.add(kind);
    renderSide(false);
    $("side-body").querySelector(`[data-kind="${kind}"]`)?.focus({preventScroll:true});
  } else if (play.listKind) setPane("points",play.listKind);
  else if (play.layers) {
    ui.active = new Set(play.layers === "all" ? kinds : []);
    renderSide(false);
  } else if (play.point) openPoint(pointMap.get(play.point),true);
  else if (play.region) {
    const label = anchors[play.region];
    if (!label) return;
    if (ui.page !== "map") {
      showPage("map");
      ui.selected = null;
      detail();
    }
    ui.region = data.labels.some((item) => item.name === label.name) ? label.name : "";
    camera.x = label.x;
    camera.y = label.y;
    camera.zoom = Math.max(camera.base * 3.6, Math.min(camera.zoom || camera.base, camera.base * 8));
    renderRegions();
    drawSoon();
  } else if (play.guide) focusKind(play.guide);
  else if (play.mission) toggleProgress("missions",play.mission);
  else if (play.train !== undefined) openTrainer(Number(play.train));
  else if (play.codeKey) trainerInput(play.codeKey);
  else if (button.id === "map-home") home();
  else if (button.id === "map-plus") zoomAt(1.3);
  else if (button.id === "map-minus") zoomAt(1/1.3);
  else if (button.id === "map-mode") {
    ui.mode = ui.mode === "night" ? "day" : "night";
    button.setAttribute("aria-pressed",String(ui.mode === "day"));
    loadBasemap(ui.mode);
    drawSoon();
  } else if (button.id === "map-size") {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => announce("Não foi possível sair da tela cheia."));
    else if ($("map-frame").requestFullscreen) $("map-frame").requestFullscreen().catch(() => announce("Tela cheia indisponível neste navegador."));
    else announce("Tela cheia indisponível neste navegador.");
  } else if (button.id === "side-more") {
    ui.listLimit += 70;
    renderSide(false);
  } else if (button.id === "clear-kind") setPane(ui.pane);
  else if (button.id === "load-more") {
    ui.libraryLimit += 42;
    renderLibraryRows();
  } else if (button.id === "close-point") {
    ui.selected = null;
    detail();
    drawSoon();
  } else if (button.id === "found-point" && ui.selected) toggleProgress("found",ui.selected.id);
  else if (button.id === "save-point" && ui.selected) toggleProgress("saved",ui.selected.id);
  else if (button.id === "next-point") nextPoint();
  else if (button.id === "journal") journal();
  else if (button.id === "help") help();
  else if (button.id === "close-modal" || button.id === "close-help") modal.close();
  else if (button.id === "export-progress") exportProgress();
  else if (button.id === "import-progress") $("progress-file").click();
  else if (button.id === "sign-out") portal("/api/logout",{}).then(() => window.location.replace("/")).catch((error) => announce(error.message));
  else if (button.id === "restart-code" && trainer) {
    trainer.entered = 0;
    trainer.error = false;
    trainerUpdate();
  }
}

async function init() {
  try {
    if (serverMode) {
      const session = await portal("/api/session");
      if (!session.account) {
        window.location.replace("/");
        return;
      }
      const found = [], saved = [], missions = [];
      for (const [id,progress] of Object.entries(session.progress)) {
        if (progress.done) (missionIds.has(id) ? missions : found).push(id);
        if (progress.saved && pointMap.has(id)) saved.push(id);
      }
      restoreProgress({version:1,found,saved,missions});
    } else {
      const stored = localStorage.getItem(persistenceKey);
      if (stored) restoreProgress(JSON.parse(stored));
    }
  } catch {
    announce(serverMode ? "O progresso da sua conta não pôde ser carregado." : "O progresso deste navegador não pôde ser carregado.");
  }
  all("[data-icon]").forEach((node) => node.innerHTML = icon(node.dataset.icon));
  $("catalog-count").textContent = number.format(points.length);
  $("journal").setAttribute("aria-label","Meu progresso");
  $("side-body").addEventListener("toggle",(event) => {
    const group = event.target.dataset.group;
    if (!group || !event.target.isConnected) return;
    if (event.target.open) ui.openGroups.add(group);
    else ui.openGroups.delete(group);
  },true);
  document.addEventListener("click",pageClick);
  document.addEventListener("input",(event) => {
    if (event.target.id === "map-search") {
      ui.query = event.target.value;
      if (ui.pane === "layers") ui.pane = "points";
      ui.listLimit = 70;
      renderSide();
    }
    if (event.target.id === "library-search") {
      ui.libraryQuery = event.target.value;
      ui.libraryLimit = 42;
      renderLibraryRows();
    }
  });
  document.addEventListener("change",(event) => {
    if (event.target.id === "hide-found") {
      ui.hideFound = event.target.checked;
      renderSide(false);
    }
    if (event.target.id === "library-scope") {
      ui.libraryScope = event.target.value;
      ui.libraryLimit = 42;
      renderLibraryRows();
    }
    if (event.target.id === "platform") ui.platform = event.target.value;
    if (event.target.id === "progress-file") importProgress(event.target.files[0]);
  });
  document.addEventListener("keydown",(event) => {
    const arrow = {ArrowLeft:"←",ArrowUp:"↑",ArrowDown:"↓",ArrowRight:"→"}[event.key];
    if (arrow && trainer && modal.open) {
      event.preventDefault();
      trainerInput(arrow);
      return;
    }
    if (event.key === "/" && !event.target.matches("input,textarea,select") && !modal.open && ui.page === "map") {
      event.preventDefault();
      $("map-search").focus();
    }
    if (event.key === "Enter" && event.target.id === "map-search" && visiblePoints.length) openPoint(visiblePoints[0],true);
  });
  modal.addEventListener("close",() => trainer = null);
  mapEvents();
  new ResizeObserver(updateCanvasSize).observe($("map-frame"));
  loadBasemap(ui.mode);
  renderRegions();
  renderSide();
  updateCanvasSize();
}

init();
