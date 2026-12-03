// Woody Salón: rejilla de portadas; la información va en la ficha al tocar cada una.
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MES = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
const fm = f => f ? MES[+f.slice(5, 7) - 1] + ' ' + f.slice(0, 4) : '';
const eur = p => p.toLocaleString('es-ES', {minimumFractionDigits: p % 1 ? 2 : 0, maximumFractionDigits: 2}) + ' €';
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const anio = it => (it.ini || it.fin || '').slice(0, 4);
const EST = {noaparece:'No aparece a la venta', dificil:'Solo sueltos, sin completa', segunda:'Completa de 2ª mano', tienda:'Se vende nuevo', sin:'Sin edición española'};
const DESC = {desc:'Descatalogado', restos:'Descatalogado · quedan restos en librerías', agotado:'Aún se edita, con tomos sin stock'};
const esDesc = it => it.desc === 'desc' || it.desc === 'restos';
const PASO = 60;

let D = [], vista = localStorage.getItem('ws_vista2') || 'salon', limite = PASO;
const F0 = {salon: {sit:'todo', ed:'todo', gen:'todo', ord:'disp', asc:true}, todo: {sit:'desc', ed:'todo', gen:'todo', ord:'fecha', asc:true}};
let FV = JSON.parse(localStorage.getItem('ws_filtros2') || 'null') || structuredClone(F0);
let Q = '';
let COMPRADO = JSON.parse(localStorage.getItem('ws_comprado') || '{}');
const F = () => FV[vista];

const rango = a => {
  const n = [...new Set(a.map(Number))].sort((x, y) => x - y), r = [];
  for (let i = 0; i < n.length; i++) { let j = i; while (j + 1 < n.length && n[j + 1] === n[j] + 1) j++; r.push(j > i ? n[i] + '–' + n[j] : '' + n[i]); i = j; }
  return r.join(', ');
};

async function carga() {
  const j = await (await fetch('datos.json', {cache: 'no-cache'})).json();
  D = j.items;
  $('summary').textContent = `Datos del ${j.fecha}. ${j.n_salon} colecciones en la lista del Salón; ${j.n_busco} en todo lo que buscas (edición española), de ellas ${j.n_desc} descatalogadas.`;
  $('fuentes').textContent = j.aviso || '';
  ponVista(vista, false);
}

// --- filtros: cada desplegable cuenta lo que queda aplicando los demás ---
const SIT = {
  salon: [['todo', 'Disponibilidad', () => true], ...Object.keys(EST).map(k => [k, EST[k], it => it.cat === k]), ['desc', 'Descatalogado', esDesc]],
  todo: [['desc', 'Descatalogado', esDesc], ['agotado', 'Aún se edita, con tomos sin stock', it => it.desc === 'agotado'],
         ['venta', 'Se sigue vendiendo nuevo', it => !it.desc], ['todo', 'Todo lo que busco', () => true]],
};
const ORDEN_DISP = ['noaparece', 'dificil', 'segunda', 'tienda', 'sin'];
const TIPO = {corta: 'Historias cortas', terror: 'Terror', otras: 'Series largas'};
// en el Salón se filtra por tus tipos (historias cortas, terror…); en todo lo demás, por género
const gen = it => vista === 'salon' ? TIPO[it.tipo] || '' : it.gen;
const ORD = {salon: [['disp', 'Orden: disponibilidad'], ['prio', 'Orden: tu prioridad'], ['fecha', 'Orden: fecha'], ['ed', 'Orden: editorial'], ['alfa', 'Orden: A–Z']],
             todo: [['fecha', 'Orden: fecha'], ['ed', 'Orden: editorial'], ['alfa', 'Orden: A–Z']]};
const base = () => D.filter(it => vista === 'salon' ? it.salon != null : it.busco);
const pasa = (it, sin) => {
  const f = F(), q = norm(Q);
  return (sin === 'sit' || (SIT[vista].find(s => s[0] === f.sit) || SIT[vista][0])[2](it)) &&
    (sin === 'ed' || f.ed === 'todo' || it.edn === f.ed) && (sin === 'gen' || f.gen === 'todo' || gen(it) === f.gen) &&
    (!q || norm(it.t + ' ' + it.a + ' ' + it.ed).includes(q));
};
function opciones(sel, campo, lista) {
  sel.innerHTML = lista.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('');
  if (!lista.some(o => o[0] === F()[campo])) F()[campo] = lista[0][0];
  sel.value = F()[campo];
  sel.onchange = () => { F()[campo] = sel.value; cambia(); };
}
function filtros() {
  const b = base(), f = F();
  const sb = b.filter(it => pasa(it, 'sit'));
  opciones($('fSit'), 'sit', SIT[vista].map(([k, t, fn]) => [k, `${t} (${sb.filter(fn).length})`]));
  const cuenta = (campo, fn) => { const c = {}; b.filter(it => pasa(it, campo)).forEach(it => { const v = fn(it); if (v) c[v] = (c[v] || 0) + 1; }); return c; };
  const eds = cuenta('ed', it => it.edn), gens = cuenta('gen', gen);
  if (f.ed !== 'todo' && !eds[f.ed]) eds[f.ed] = 0;
  if (f.gen !== 'todo' && !gens[f.gen]) gens[f.gen] = 0;
  const tot = o => Object.values(o).reduce((a, x) => a + x, 0);
  opciones($('fEd'), 'ed', [['todo', `Todas las editoriales (${tot(eds)})`], ...Object.entries(eds).sort((a, c) => c[1] - a[1] || a[0].localeCompare(c[0], 'es')).map(([e, n]) => [e, `${e} (${n})`])]);
  opciones($('fGen'), 'gen', [['todo', vista === 'salon' ? 'Todos los tipos' : 'Todos los géneros'], ...Object.entries(gens).sort((a, c) => c[1] - a[1]).map(([g, n]) => [g, `${g} (${n})`])]);
  opciones($('fOrd'), 'ord', ORD[vista]);
  $('sentido').hidden = f.ord !== 'fecha';
  $('sentido').textContent = f.asc ? '↑ Antiguo primero' : '↓ Nuevo primero';
}
function cambia() { limite = PASO; localStorage.setItem('ws_filtros2', JSON.stringify(FV)); filtros(); pinta(); }

function lista() {
  const f = F(), l = base().filter(it => pasa(it));
  const fk = it => it.ini || it.fin || (f.asc ? '9999' : '0000');
  const fecha = (a, b) => (f.asc ? fk(a).localeCompare(fk(b)) : fk(b).localeCompare(fk(a)));
  const alfa = (a, b) => a.t.localeCompare(b.t, 'es');
  const disp = it => { const i = ORDEN_DISP.indexOf(it.cat); return i < 0 ? 9 : i; };
  if (f.ord === 'prio') l.sort((a, b) => a.salon - b.salon);
  else if (f.ord === 'disp') l.sort((a, b) => disp(a) - disp(b) || a.salon - b.salon);
  else if (f.ord === 'fecha') l.sort((a, b) => fecha(a, b) || alfa(a, b));
  else if (f.ord === 'ed') l.sort((a, b) => a.edn.localeCompare(b.edn, 'es') || fk(a).localeCompare(fk(b)) || alfa(a, b));
  else l.sort(alfa);
  return l;
}
const grupo = it => F().ord === 'disp' ? (EST[it.cat] || 'Sin comprobar') : F().ord === 'fecha' ? (anio(it) || 'Sin fecha') : F().ord === 'ed' ? it.edn : F().ord === 'alfa' ? (norm(it.t).match(/[a-z]/)?.[0] || '#').toUpperCase() : '';

function tarjeta(it) {
  const pie = [F().ord === 'fecha' ? '' : anio(it), F().ord === 'ed' ? '' : it.edn].filter(Boolean).join(' · ');
  return `<button class="card${COMPRADO[it.k] ? ' comprado' : ''}" data-k="${esc(it.k)}"><div class="cover"><span class="ph">${esc(it.t)}</span>${it.img ? `<img data-src="${esc(it.img)}" alt="" decoding="async">` : ''}<span class="dif ${esc(it.cat || 'sin')}"></span></div><h3>${esc(it.t)}</h3><p>${esc(pie)}</p></button>`;
}

function pinta() {
  const l = lista(), vis = l.slice(0, limite);
  $('contador').textContent = l.length + (l.length === 1 ? ' colección' : ' colecciones');
  let html = `<div class="ley"><span><i class="dif noaparece"></i>no aparece</span><span><i class="dif dificil"></i>solo sueltos</span><span><i class="dif segunda"></i>completa 2ª mano</span><span><i class="dif tienda"></i>en librerías</span></div>`;
  const cuenta = {}; l.forEach(it => { const g = grupo(it); cuenta[g] = (cuenta[g] || 0) + 1; });
  let ult = null;
  for (const it of vis) {
    const g = grupo(it);
    if (g && g !== ult) { html += `<h2 class="anio">${esc(g)}<small>${cuenta[g]}</small></h2>`; ult = g; }
    html += tarjeta(it);
  }
  if (!l.length) html = '<p class="empty">Nada con esos filtros.</p>';
  $('grid').innerHTML = html;
  const quedan = l.length - vis.length;
  $('mas').hidden = quedan <= 0;
  $('mas').textContent = `Mostrar más (quedan ${quedan})`;
  observa();
}

// Portadas: se cargan al acercarse a la pantalla y se reintentan si fallan.
const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); pon(e.target); } }), {rootMargin: '400px'}) : null;
function pon(img, intento = 0) {
  img.onload = () => { img.classList.add('ok'); const ph = img.previousElementSibling; if (ph) ph.hidden = true; };
  img.onerror = () => { if (intento < 3) setTimeout(() => pon(img, intento + 1), 800 * (intento + 1)); };
  img.src = img.dataset.src + (intento ? '?r=' + intento : '');
}
function observa() { document.querySelectorAll('#grid img[data-src]:not([src])').forEach(i => io ? io.observe(i) : pon(i)); }

function precio(it) {
  if (it.mejor) return `<p class="precio">Completa más barata: <b>${eur(it.mejor.p)}</b><br><small>${esc(it.mejor.donde)}</small></p>`;
  if (it.cat === 'tienda') return `<p class="precio">Se vende nuevo${it.pvp ? ` · ~<b>${esc(it.pvp)}</b> el tomo` : ''}</p>`;
  if (!it.cat) return `<p class="precio">Sin comprobar todavía en tiendas y segunda mano</p>`;
  return `<p class="precio">Sin colección completa a la venta ahora mismo</p>`;
}
function fechas(it) {
  if (it.ini && it.fin && it.ini !== it.fin) return fm(it.ini) + ' – ' + (/curso|abierta/i.test(it.estado || '') ? 'hoy' : fm(it.fin));
  return it.ini ? fm(it.ini) : it.fin ? 'acabó ' + fm(it.fin) : '';
}
function abre(k) {
  const it = D.find(x => x.k === k); if (!it) return;
  const agot = (it.need || []).filter(n => !(it.stock || []).includes(n));
  const tomos = it.n > 1 && it.need && it.need.length ? `<h4>Tomos que te faltan${(it.stock || []).length ? ' · en verde, los que hay en librerías' : ''}</h4><div class="tomos">${it.need.map(n => `<span class="${(it.stock || []).includes(n) ? 'st' : ''}">${n}</span>`).join('')}</div>` : '';
  const an = (it.anuncios || []).slice(0, 8).map(a => `<a href="${esc(a.u)}" target="_blank" rel="noopener"><span class="src">${esc(a.src)}</span><span class="t">${esc(a.t)}${a.lugar ? ' · ' + esc(a.lugar) : ''}</span><span class="p">${a.p != null ? eur(a.p) : ''}</span></a>`).join('');
  const marca = it.desc === 'agotado' && agot.length ? 'Sin stock: ' + (agot.length === it.need.length ? 'ningún tomo' : (agot.length > 1 ? 'tomos ' : 'tomo ') + rango(agot)) : DESC[it.desc];
  const pills = [it.cat && `<span class="pill est ${esc(it.cat)}">${esc(EST[it.cat] || it.cat)}</span>`, marca && `<span class="pill">${esc(marca)}</span>`,
    it.ed && `<span class="pill">${esc(it.ed)}</span>`, it.n && `<span class="pill">${it.n} ${it.n == 1 ? 'tomo' : 'tomos'}</span>`, fechas(it) && `<span class="pill">${esc(fechas(it))}</span>`,
    it.estado && `<span class="pill">${esc(it.estado)}</span>`, it.gen && `<span class="pill">${esc(it.gen)}</span>`, it.tienes ? `<span class="pill">tienes ${it.tienes}</span>` : ''].filter(Boolean).join('');
  $('detailContent').innerHTML = `<div class="ficha"><img class="gran" src="${esc(it.img || 'icono-192.png')}" alt=""><div><h2>${esc(it.t)}</h2><div class="au">${esc(it.a)}</div><div class="pills">${pills}</div>${precio(it)}${it.resumen ? `<p class="res">${esc(it.resumen)}</p>` : ''}${it.objetivo ? `<p class="res">${esc(it.objetivo)}</p>` : ''}</div></div>${tomos}${an ? `<h4>Anuncios de colección completa</h4><div class="an">${an}</div>` : ''}<div class="acc"><button id="comp" class="${COMPRADO[k] ? 'on' : ''}">${COMPRADO[k] ? '✓ Comprado' : 'Marcar comprado'}</button>${it.wk ? `<a href="${esc(it.wk)}" target="_blank" rel="noopener">Whakoom</a>` : ''}${it.lm ? `<a href="https://www.listadomanga.es/coleccion.php?id=${it.lm}" target="_blank" rel="noopener">Listado Manga</a>` : ''}<a href="https://es.wallapop.com/app/search?keywords=${encodeURIComponent(it.t.replace(/\(.*?\)/g, '') + ' manga')}" target="_blank" rel="noopener">Buscar en Wallapop</a></div>`;
  $('comp').onclick = () => { if (COMPRADO[k]) delete COMPRADO[k]; else COMPRADO[k] = Date.now(); localStorage.setItem('ws_comprado', JSON.stringify(COMPRADO)); abre(k); const c = document.querySelector(`.card[data-k="${CSS.escape(k)}"]`); c && c.classList.toggle('comprado', !!COMPRADO[k]); };
  if (!$('detail').open) $('detail').showModal();
}

function ponVista(v, arriba = true) {
  vista = v in F0 ? v : 'salon'; localStorage.setItem('ws_vista2', vista); document.body.dataset.vista = vista;
  if (!FV[vista]) FV[vista] = structuredClone(F0[vista]);
  document.querySelectorAll('.nav').forEach(b => b.classList.toggle('active', b.dataset.view === vista));
  limite = PASO; filtros(); pinta(); if (arriba) scrollTo(0, 0);
}
document.querySelectorAll('.nav').forEach(b => b.onclick = () => ponVista(b.dataset.view));
$('grid').onclick = e => { const c = e.target.closest('.card'); if (c) abre(c.dataset.k); };
$('mas').onclick = () => { limite += PASO * 2; pinta(); };
$('closeDetail').onclick = () => $('detail').close();
$('detail').onclick = e => { if (e.target === $('detail')) $('detail').close(); };
$('search').oninput = e => { Q = e.target.value; limite = PASO; filtros(); pinta(); };
$('sentido').onclick = () => { F().asc = !F().asc; cambia(); };
$('reset').onclick = () => { FV[vista] = structuredClone(F0[vista]); Q = ''; $('search').value = ''; cambia(); };
$('infoBtn').onclick = () => { const p = $('infoPanel'); p.hidden = !p.hidden; $('infoBtn').setAttribute('aria-expanded', !p.hidden); };
carga();
