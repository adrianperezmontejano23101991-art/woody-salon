// Woody Salón: rejilla de portadas; la información va en la ficha al tocar cada una.
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MES = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
const fm = f => f ? MES[+f.slice(5, 7) - 1] + ' ' + f.slice(0, 4) : '';
const EST = {noaparece:'No aparece a la venta', dificil:'Solo sueltos, sin completa', segunda:'Completa de 2ª mano', tienda:'Se vende nuevo', sin:'Sin edición española'};
const DESC = {desc:'Descatalogado', restos:'Descatalogado · quedan restos en librerías', agotado:'Tomos sin stock en librerías'};
const PASO = 60;
let D = [], META = {}, vista = localStorage.getItem('ws_vista') || 'salon', limite = PASO;
let F = {est:'todo', ed:'todo', tipo:'todo', q:'', asc:true};
let COMPRADO = JSON.parse(localStorage.getItem('ws_comprado') || '{}');

const rango = a => { // [1,2,3,5] -> "1-3, 5"
  const n = [...new Set(a.map(Number))].sort((x, y) => x - y), r = [];
  for (let i = 0; i < n.length; i++) { let j = i; while (j + 1 < n.length && n[j + 1] === n[j] + 1) j++; r.push(j > i ? n[i] + '–' + n[j] : '' + n[i]); i = j; }
  return r.join(', ');
};
const eur = p => p.toLocaleString('es-ES', {minimumFractionDigits: p % 1 ? 2 : 0, maximumFractionDigits: 2}) + ' €';
const anio = it => (it.ini || it.fin || '').slice(0, 4);
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

async function carga() {
  const r = await fetch('datos.json', {cache: 'no-cache'});
  const j = await r.json();
  D = j.items; META = j;
  $('summary').textContent = `Datos del ${j.fecha}. ${j.n_salon} colecciones en la lista del Salón; ${j.n_desc} descatalogadas o con tomos agotados entre todo lo que te falta.`;
  $('fuentes').textContent = j.aviso || '';
  $('descCount').textContent = j.n_desc;
  filtros(); pinta();
}

function opciones(sel, campo, lista) {
  sel.innerHTML = lista.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('');
  sel.value = F[campo];
  sel.onchange = () => { const antes = F.est; F[campo] = sel.value; limite = PASO; if (vista === 'desc' && campo === 'est' && (antes === 'agotado') !== (F.est === 'agotado')) filtros(); pinta(); };
}
const esDesc = it => it.desc === 'desc' || it.desc === 'restos';
function base() { return D.filter(it => vista === 'salon' ? it.salon != null : F.est === 'agotado' ? it.desc === 'agotado' : esDesc(it)); }
function filtros() {
  const b = base(), cuenta = f => b.filter(f).length;
  const eds = {}; b.forEach(it => eds[it.edn] = (eds[it.edn] || 0) + 1);
  opciones($('fEst'), 'est', vista === 'salon'
    ? [['todo', 'Disponibilidad'], ...Object.keys(EST).map(k => [k, `${EST[k]} (${cuenta(it => it.cat === k)})`]), ['desc', `Descatalogado (${cuenta(esDesc)})`]]
    : [['todo', `Todo lo descatalogado (${D.filter(esDesc).length})`], ['desc', `Ya no se vende nuevo (${D.filter(it => it.desc === 'desc').length})`], ['restos', `Quedan restos en librerías (${D.filter(it => it.desc === 'restos').length})`], ['agotado', `Aún se edita, con tomos sin stock (${D.filter(it => it.desc === 'agotado').length})`]]);
  opciones($('fEd'), 'ed', [['todo', 'Editorial'], ...Object.entries(eds).sort((a, c) => c[1] - a[1]).map(([e, n]) => [e, `${e} (${n})`])]);
  const tipos = {}; b.forEach(it => it.tipo && (tipos[it.tipo] = (tipos[it.tipo] || 0) + 1));
  opciones($('fTipo'), 'tipo', [['todo', 'Género'], ...Object.entries(tipos).sort((a, c) => c[1] - a[1]).map(([t, n]) => [t, `${t[0].toUpperCase() + t.slice(1)} (${n})`])]);
  $('sentido').hidden = vista !== 'desc';
}

function lista() {
  const q = norm(F.q);
  let l = base().filter(it =>
    (F.est === 'todo' || (vista === 'desc' ? it.desc === F.est : F.est === 'desc' ? esDesc(it) : it.cat === F.est)) &&
    (F.ed === 'todo' || it.edn === F.ed) && (F.tipo === 'todo' || it.tipo === F.tipo) &&
    (!q || norm(it.t + ' ' + it.a + ' ' + it.ed).includes(q)));
  if (vista === 'salon') l.sort((a, b) => a.salon - b.salon);
  else {
    const fk = it => it.ini || it.fin || (F.asc ? '9999' : '0000');
    l.sort((a, b) => (F.asc ? fk(a).localeCompare(fk(b)) : fk(b).localeCompare(fk(a))) || a.t.localeCompare(b.t, 'es'));
  }
  return l;
}

function tarjeta(it) {
  const pie = vista === 'desc' ? [anio(it), it.edn].filter(Boolean).join(' · ') : [it.edn, it.n ? it.n + (it.n == 1 ? ' tomo' : ' tomos') : ''].filter(Boolean).join(' · ');
  return `<button class="card${COMPRADO[it.k] ? ' comprado' : ''}" data-k="${esc(it.k)}"><div class="cover"><span class="ph">${esc(it.t)}</span>${it.img ? `<img data-src="${esc(it.img)}" alt="" decoding="async">` : ''}<span class="dif ${esc(it.cat || 'sin')}"></span></div><h3>${esc(it.t)}</h3><p>${esc(pie)}</p></button>`;
}

function pinta() {
  const l = lista(), vis = l.slice(0, limite);
  $('contador').textContent = l.length + (l.length === 1 ? ' colección' : ' colecciones');
  let html = `<div class="ley"><span><i class="dif noaparece"></i>no aparece</span><span><i class="dif dificil"></i>solo sueltos</span><span><i class="dif segunda"></i>completa 2ª mano</span><span><i class="dif tienda"></i>en librerías</span></div>`;
  if (vista === 'desc') {
    let ult = null;
    const porAnio = {}; l.forEach(it => { const a = anio(it) || 'Sin fecha'; porAnio[a] = (porAnio[a] || 0) + 1; });
    for (const it of vis) {
      const a = anio(it) || 'Sin fecha';
      if (a !== ult) { html += `<h2 class="anio">${a}<small>${porAnio[a]}</small></h2>`; ult = a; }
      html += tarjeta(it);
    }
  } else html += vis.map(tarjeta).join('');
  if (!l.length) html = '<p class="empty">Nada con esos filtros.</p>';
  $('grid').innerHTML = html;
  $('mas').hidden = l.length <= limite;
  $('mas').textContent = `Mostrar más (${l.length - limite} restantes)`;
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
  const pills = [it.cat && `<span class="pill est ${esc(it.cat)}">${esc(EST[it.cat] || it.cat)}</span>`, it.desc && `<span class="pill">${esc(it.desc === 'agotado' && agot.length ? 'Sin stock: ' + (agot.length === it.need.length ? 'ningún tomo' : (agot.length > 1 ? 'tomos ' : 'tomo ') + rango(agot)) : DESC[it.desc])}</span>`,
    it.ed && `<span class="pill">${esc(it.ed)}</span>`, it.n && `<span class="pill">${it.n} ${it.n == 1 ? 'tomo' : 'tomos'}</span>`, fechas(it) && `<span class="pill">${esc(fechas(it))}</span>`,
    it.estado && `<span class="pill">${esc(it.estado)}</span>`, it.tienes ? `<span class="pill">tienes ${it.tienes}</span>` : ''].filter(Boolean).join('');
  $('detailContent').innerHTML = `<div class="ficha"><img class="gran" src="${esc(it.img || 'woody-library.png')}" alt=""><div><h2>${esc(it.t)}</h2><div class="au">${esc(it.a)}</div><div class="pills">${pills}</div>${precio(it)}${it.resumen ? `<p class="res">${esc(it.resumen)}</p>` : ''}${it.objetivo ? `<p class="res">${esc(it.objetivo)}</p>` : ''}</div></div>${tomos}${an ? `<h4>Anuncios de colección completa</h4><div class="an">${an}</div>` : ''}<div class="acc"><button id="comp" class="${COMPRADO[k] ? 'on' : ''}">${COMPRADO[k] ? '✓ Comprado' : 'Marcar comprado'}</button>${it.wk ? `<a href="${esc(it.wk)}" target="_blank" rel="noopener">Whakoom</a>` : ''}${it.lm ? `<a href="https://www.listadomanga.es/coleccion.php?id=${it.lm}" target="_blank" rel="noopener">Listado Manga</a>` : ''}<a href="https://es.wallapop.com/app/search?keywords=${encodeURIComponent(it.t.replace(/\(.*?\)/g, '') + ' manga')}" target="_blank" rel="noopener">Buscar en Wallapop</a></div>`;
  $('comp').onclick = () => { if (COMPRADO[k]) delete COMPRADO[k]; else COMPRADO[k] = Date.now(); localStorage.setItem('ws_comprado', JSON.stringify(COMPRADO)); abre(k); const c = document.querySelector(`.card[data-k="${CSS.escape(k)}"]`); c && c.classList.toggle('comprado', !!COMPRADO[k]); };
  if (!$('detail').open) $('detail').showModal();
}

function ponVista(v) {
  vista = v; localStorage.setItem('ws_vista', v); document.body.dataset.vista = v;
  document.querySelectorAll('.nav').forEach(b => b.classList.toggle('active', b.dataset.view === v));
  F.est = F.ed = F.tipo = 'todo'; limite = PASO; filtros(); pinta(); scrollTo(0, 0);
}
document.querySelectorAll('.nav').forEach(b => b.onclick = () => ponVista(b.dataset.view));
$('grid').onclick = e => { const c = e.target.closest('.card'); if (c) abre(c.dataset.k); };
$('mas').onclick = () => { limite += PASO * 2; pinta(); };
$('closeDetail').onclick = () => $('detail').close();
$('detail').onclick = e => { if (e.target === $('detail')) $('detail').close(); };
$('search').oninput = e => { F.q = e.target.value; limite = PASO; pinta(); };
$('sentido').onclick = () => { F.asc = !F.asc; $('sentido').textContent = F.asc ? '↑ Más antiguo primero' : '↓ Más nuevo primero'; pinta(); };
$('infoBtn').onclick = () => { const p = $('infoPanel'); p.hidden = !p.hidden; $('infoBtn').setAttribute('aria-expanded', !p.hidden); };
document.querySelectorAll('.nav').forEach(b => b.classList.toggle('active', b.dataset.view === vista));
document.body.dataset.vista = vista;
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
carga();
