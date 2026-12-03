// Woody Salón: rejilla de portadas; la información va en la ficha al tocar cada una.
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MES = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
const fm = f => f ? MES[+f.slice(5, 7) - 1] + ' ' + f.slice(0, 4) : '';
const eur = p => p.toLocaleString('es-ES', {minimumFractionDigits: p % 1 ? 2 : 0, maximumFractionDigits: 2}) + ' €';
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const anio = it => (it.ini || it.fin || '').slice(0, 4);
const COL = {morado:'Descatalogado · no aparece', rojo:'2ª mano, solo una parte', amarillo:'Descatalogado · completa de 2ª mano', azul:'En librerías, con tomos descatalogados', verde:'En librerías'};
const LEY = {morado:'no aparece', rojo:'solo una parte', amarillo:'completa 2ª mano', azul:'librerías, faltan tomos', verde:'en librerías'};
const ORDEN_COL = Object.keys(COL);
const es = (...c) => it => c.includes(it.col);
const PASO = 60;

let D = [], vista = localStorage.getItem('ws_vista2') || 'salon', limite = PASO;
const F0 = {salon: {sit:'todo', ed:'todo', gen:'todo', ord:'disp', asc:true}, todo: {sit:'desc', ed:'todo', gen:'todo', ord:'fecha', asc:true}};
let FV = JSON.parse(localStorage.getItem('ws_filtros3') || 'null') || structuredClone(F0);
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
const POR_COL = ORDEN_COL.map(c => [c, COL[c], es(c)]);
const SIT = {
  salon: [['todo', 'Situación: todas', () => true], ...POR_COL],
  todo: [['desc', 'Descatalogado (todo)', es('morado', 'rojo', 'amarillo')], ['venta', 'Sigue en librerías (todo)', es('azul', 'verde')], ...POR_COL, ['todo', 'Todo lo que busco', () => true]],
};
const TIPO = {corta: 'Historias cortas', terror: 'Terror', otras: 'Series largas'};
// en el Salón se filtra por tus tipos (historias cortas, terror…); en todo lo demás, por género
const gen = it => vista === 'salon' ? TIPO[it.tipo] || '' : it.gen;
const ORD = {salon: [['disp', 'Orden: situación'], ['prio', 'Orden: tu prioridad'], ['fecha', 'Orden: fecha'], ['ed', 'Orden: editorial'], ['alfa', 'Orden: A–Z']],
             todo: [['fecha', 'Orden: fecha'], ['disp', 'Orden: situación'], ['ed', 'Orden: editorial'], ['alfa', 'Orden: A–Z']]};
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
function cambia() { limite = PASO; localStorage.setItem('ws_filtros3', JSON.stringify(FV)); filtros(); pinta(); }

function lista() {
  const f = F(), l = base().filter(it => pasa(it));
  const fk = it => it.ini || it.fin || (f.asc ? '9999' : '0000');
  const fecha = (a, b) => (f.asc ? fk(a).localeCompare(fk(b)) : fk(b).localeCompare(fk(a)));
  const alfa = (a, b) => a.t.localeCompare(b.t, 'es');
  const disp = it => ORDEN_COL.indexOf(it.col);
  if (f.ord === 'prio') l.sort((a, b) => a.salon - b.salon);
  else if (f.ord === 'disp') l.sort((a, b) => disp(a) - disp(b) || (a.salon ?? 1e9) - (b.salon ?? 1e9) || fecha(a, b) || alfa(a, b));
  else if (f.ord === 'fecha') l.sort((a, b) => fecha(a, b) || alfa(a, b));
  else if (f.ord === 'ed') l.sort((a, b) => a.edn.localeCompare(b.edn, 'es') || fk(a).localeCompare(fk(b)) || alfa(a, b));
  else l.sort(alfa);
  return l;
}
const grupo = it => F().ord === 'disp' ? COL[it.col] : F().ord === 'fecha' ? (anio(it) || 'Sin fecha') : F().ord === 'ed' ? it.edn : F().ord === 'alfa' ? (norm(it.t).match(/[a-z]/)?.[0] || '#').toUpperCase() : '';

function tarjeta(it) {
  const pie = [F().ord === 'fecha' ? '' : anio(it), F().ord === 'ed' ? '' : it.edn].filter(Boolean).join(' · ');
  return `<button class="card c-${esc(it.col)}${COMPRADO[it.k] ? ' comprado' : ''}" data-k="${esc(it.k)}"><div class="cover"><span class="ph">${esc(it.t)}</span>${it.img ? `<img data-src="${esc(it.img)}" alt="" decoding="async">` : ''}</div><h3>${esc(it.t)}</h3><p>${esc(pie)}</p></button>`;
}

function pinta() {
  const l = lista(), vis = l.slice(0, limite);
  $('contador').textContent = l.length + (l.length === 1 ? ' colección' : ' colecciones');
  let html = `<div class="ley">${ORDEN_COL.map(c => `<span><i class="c-${c}"></i>${LEY[c]}</span>`).join('')}</div>`;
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
  if (it.col === 'verde' || it.col === 'azul') return `<p class="precio">Se vende nuevo${it.esq && it.esq.med ? ` · ~<b>${eur(it.esq.med)}</b> el tomo` : it.pvp ? ` · ~<b>${esc(it.pvp)}</b> el tomo` : ''}</p>`;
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
  const porTienda = {}; (it.otras || []).forEach(o => (porTienda[o.tienda] = porTienda[o.tienda] || []).push(o));
  const otras = (it.otras || []).length ? `<h4>Con stock en otras tiendas</h4><div class="esq">${Object.entries(porTienda).map(([t, l]) => `<div><b>${esc(t)}</b><span class="chips">${l.map(o => `<a href="${esc(o.u)}" target="_blank" rel="noopener">${it.n > 1 ? o.n : 'ver'}</a>`).join('')}</span></div>`).join('')}</div>` : '';
  const e = it.esq;
  const esq = e && (e.med || e.caros.length || e.sin.length) ? `<h4>Por tomo</h4><div class="esq">${e.med ? `<div><b>Precio medio</b><span>${eur(e.med)} el tomo · ${e.nmed} ${e.nmed == 1 ? 'tomo' : 'tomos'} con stock (~${eur(Math.round(e.med * e.nmed))})</span></div>` : e.nmed ? `<div><b>Con stock</b><span>${e.nmed} ${e.nmed == 1 ? 'tomo' : 'tomos'}</span></div>` : ''}${e.sin.length ? `<div><b>${e.mirado ? 'Sin stock en ninguna tienda' : 'Stock sin confirmar'}</b><span>${e.sin.length > 1 ? 'tomos ' : 'tomo '}${rango(e.sin)}</span></div>` : ''}${e.caros.length ? `<div><b>Precio fuera de la media</b><span class="chips">${e.caros.map(c => `<a href="${esc(c.u)}" target="_blank" rel="noopener" title="${esc(c.tienda)}">${c.n} · ${eur(c.p)}</a>`).join('')}</span></div>` : ''}</div>` : '';
  const an = (it.anuncios || []).slice(0, 8).map(a => `<a href="${esc(a.u)}" target="_blank" rel="noopener"><span class="src">${esc(a.src)}</span><span class="t">${esc(a.t)}${a.lugar ? ' · ' + esc(a.lugar) : ''}</span><span class="p">${a.p != null ? eur(a.p) : ''}</span></a>`).join('');
  const marca = !esq && it.col === 'azul' && agot.length && agot.length < it.need.length ? 'Sin stock: ' + (agot.length > 1 ? 'tomos ' : 'tomo ') + rango(agot) : '';
  const pills = [`<span class="pill est c-${esc(it.col)}">${esc(COL[it.col])}</span>`, marca && `<span class="pill">${esc(marca)}</span>`,
    it.ed && `<span class="pill">${esc(it.ed)}</span>`, it.n && `<span class="pill">${it.n} ${it.n == 1 ? 'tomo' : 'tomos'}</span>`, fechas(it) && `<span class="pill">${esc(fechas(it))}</span>`,
    it.estado && `<span class="pill">${esc(it.estado)}</span>`, it.gen && `<span class="pill">${esc(it.gen)}</span>`, it.tienes ? `<span class="pill">tienes ${it.tienes}</span>` : ''].filter(Boolean).join('');
  $('detailContent').innerHTML = `<div class="ficha"><img class="gran" src="${esc(it.img || 'icono-192.png')}" alt=""><div><h2>${esc(it.t)}</h2><div class="au">${esc(it.a)}</div><div class="pills">${pills}</div>${precio(it)}${it.resumen ? `<p class="res">${esc(it.resumen)}</p>` : ''}${it.objetivo ? `<p class="res">${esc(it.objetivo)}</p>` : ''}</div></div>${esq}${tomos}${otras}${an ? `<h4>Anuncios de colección completa</h4><div class="an">${an}</div>` : ''}<div class="acc"><button id="comp" class="${COMPRADO[k] ? 'on' : ''}">${COMPRADO[k] ? '✓ Comprado' : 'Marcar comprado'}</button>${it.wk ? `<a href="${esc(it.wk)}" target="_blank" rel="noopener">Whakoom</a>` : ''}${it.lm ? `<a href="https://www.listadomanga.es/coleccion.php?id=${it.lm}" target="_blank" rel="noopener">Listado Manga</a>` : ''}<a href="https://es.wallapop.com/app/search?keywords=${encodeURIComponent(it.t.replace(/\(.*?\)/g, '') + ' manga')}" target="_blank" rel="noopener">Buscar en Wallapop</a></div>`;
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
