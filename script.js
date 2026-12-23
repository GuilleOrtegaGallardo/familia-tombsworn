'use strict';

/* ============================================================
   CONFIGURACIÓN
   Para estado compartido entre todo el grupo, crea un proyecto
   gratuito en supabase.com, ejecuta el SQL del README y pega
   aquí la URL del proyecto y la clave "anon public".
   Si quedan vacíos, la app funciona en modo local
   (localStorage: solo se ve en este navegador).
   ============================================================ */
const CONFIG = {
  supabaseUrl: '',
  supabaseAnonKey: '',
  pollMs: 5000
};

const MIEMBROS = [
  { id: 'william',   personaje: 'William Tombsworn',   real: 'Guille',         clase: 'Paladín no-muerto',   extra: 'Protección / Reprensión', img: 'images/william.jpg' },
  { id: 'zekken',    personaje: 'Zekken Tombsworn',    real: 'Roberto',        clase: 'Pícaro no-muerto',    img: 'images/zekken.jpg' },
  { id: 'jenara',    personaje: 'Jenara Tombsworn',    real: 'Daniel Quesada', clase: 'Cazador orco',        img: 'images/jenara.jpg' },
  { id: 'tertuliana',personaje: 'Tertuliana Tombsworn',real: 'Javier Jerez',   clase: 'Paladín no-muerto',   img: 'images/tertuliana.jpg' },
  { id: 'monolita',  personaje: 'Monolita Tombsworn',  real: 'Manolito',       clase: 'Druida Skyborne',     img: 'images/monolita.jpg' },
  { id: 'kanutova',  personaje: 'Kanutova Tombsworn',  real: 'Kanutova',       clase: 'Sacerdote no-muerto', img: 'images/kanutova.jpg' },
  { id: 'js',        personaje: 'Wiskicola Tombsworn',        real: 'Js',             clase: 'Cazador orco',        img: 'images/js.jpg' },
  { id: 'roncola',   personaje: 'Ronnaranja Tombsworn', real: 'Ronnaranja',        clase: 'Mago troll',          img: 'images/roncola.jpg' }
];

const ESTADOS = [
  { id: 'voy',    label: 'Voy',         badge: 'VOY' },
  { id: 'quizas', label: 'Quizás',      badge: 'QUIZÁS' },
  { id: 'tarde',  label: 'Llego tarde', badge: 'TARDE' },
  { id: 'novoy',  label: 'No voy',      badge: 'NO VOY' }
];
const ROLES_POR_CLASE = {
  william: ['tanque','dps','sanador'], tertuliana: ['tanque','dps','sanador'],
  monolita: ['tanque','dps','sanador'],
  zekken: ['dps'], roncola: ['dps'], jenara: ['dps'], js: ['dps'],
  kanutova: ['dps','sanador']
};
const ROLES = [
  { id: '',        label: 'Rol…' },
  { id: 'tanque',  label: '🛡️ Tanque' },
  { id: 'sanador', label: '✨ Sanador' },
  { id: 'dps',     label: '⚔️ DPS' }
];

const COMPARTIDO = Boolean(CONFIG.supabaseUrl && CONFIG.supabaseAnonKey);
const LS_KEY = 'familia-tombsworn-v1';
const GATE_HASH = '812dcf966a06c33ca3db2ff5f4ea3f8992d3ad645885ffbd5248fa1929583bdd';
const GATE_SESSION_KEY = 'familia-tombsworn-acceso';

let convocatorias = [];   // {id,titulo,dia,hora_inicio,hora_fin,archivada}
let respuestas = [];      // {convocatoria_id,participante,estado,rol,nota}
let vista = { tipo: 'lista' };          // o {tipo:'detalle', id}
let editando = null;                    // id de convocatoria en edición o 'nueva'

const app = document.getElementById('app');
document.getElementById('modo').textContent = COMPARTIDO
  ? 'Estado compartido: lo que marque cada uno se refleja para todo el grupo.'
  : 'Modo local: los cambios solo se guardan en este navegador (configura Supabase para compartir).';

/* ---------- utilidades ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now() + '-' + Math.random().toString(16).slice(2));
const miembro = id => MIEMBROS.find(m => m.id === id);
const respuestaDe = (convId, partId) => respuestas.find(r => r.convocatoria_id === convId && r.participante === partId);
const estadoDe = (convId, partId) => (respuestaDe(convId, partId) || {}).estado || 'pendiente';

function toast(msg) {
  let t = document.querySelector('.toast');
  if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2200);
}

function fmtDia(dia) {
  if (!dia) return 'Sin día';
  const d = new Date(dia + 'T12:00:00');
  return d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
}
const fmtHora = h => (h || '').slice(0, 5);

/* ---------- capa de datos ---------- */
async function api(path, opts = {}) {
  const res = await fetch(CONFIG.supabaseUrl.replace(/\/$/, '') + '/rest/v1/' + path, {
    ...opts,
    headers: {
      apikey: CONFIG.supabaseAnonKey,
      Authorization: 'Bearer ' + CONFIG.supabaseAnonKey,
      'Content-Type': 'application/json',
      ...(opts.headers || {})
    }
  });
  if (!res.ok) throw new Error('Supabase ' + res.status + ': ' + (await res.text()));
  const txt = await res.text();
  return txt ? JSON.parse(txt) : null;
}

function guardarLocal() {
  localStorage.setItem(LS_KEY, JSON.stringify({ convocatorias, respuestas }));
}
function cargarLocal() {
  try {
    const d = JSON.parse(localStorage.getItem(LS_KEY) || '{}');
    convocatorias = d.convocatorias || [];
    respuestas = d.respuestas || [];
  } catch { convocatorias = []; respuestas = []; }
}

async function cargar() {
  if (!COMPARTIDO) { cargarLocal(); return; }
  const [c, r] = await Promise.all([
    api('convocatorias?select=*&order=created_at.desc'),
    api('respuestas?select=*')
  ]);
  convocatorias = c || [];
  respuestas = r || [];
}

async function crearConvocatoria(datos) {
  const conv = { id: uid(), archivada: false, ...datos };
  if (COMPARTIDO) {
    const [fila] = await api('convocatorias', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(conv) });
    convocatorias.unshift(fila);
    return fila;
  }
  convocatorias.unshift(conv); guardarLocal();
  return conv;
}

async function actualizarConvocatoria(id, cambios) {
  if (COMPARTIDO) {
    const [fila] = await api('convocatorias?id=eq.' + encodeURIComponent(id), { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(cambios) });
    convocatorias = convocatorias.map(c => c.id === id ? fila : c);
  } else {
    convocatorias = convocatorias.map(c => c.id === id ? { ...c, ...cambios } : c);
    guardarLocal();
  }
}

async function borrarConvocatoria(id) {
  if (COMPARTIDO) await api('convocatorias?id=eq.' + encodeURIComponent(id), { method: 'DELETE' });
  convocatorias = convocatorias.filter(c => c.id !== id);
  respuestas = respuestas.filter(r => r.convocatoria_id !== id);
  if (!COMPARTIDO) guardarLocal();
}

async function guardarRespuesta(convId, partId, cambios) {
  const actual = respuestaDe(convId, partId) || { convocatoria_id: convId, participante: partId, estado: '', rol: '', nota: '' };
  const fila = { ...actual, ...cambios };
  if (COMPARTIDO) {
    const [guardada] = await api('respuestas?on_conflict=convocatoria_id,participante', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      body: JSON.stringify(fila)
    });
    respuestas = [...respuestas.filter(r => !(r.convocatoria_id === convId && r.participante === partId)), guardada];
  } else {
    respuestas = [...respuestas.filter(r => !(r.convocatoria_id === convId && r.participante === partId)), fila];
    guardarLocal();
  }
}

/* ---------- resumen ---------- */
function resumen(convId) {
  const r = { voy: 0, quizas: 0, tarde: 0, novoy: 0, pendiente: 0, roles: { tanque: 0, sanador: 0, dps: 0 } };
  for (const m of MIEMBROS) {
    const resp = respuestaDe(convId, m.id);
    const est = (resp && resp.estado) || 'pendiente';
    r[est] = (r[est] || 0) + 1;
    if (resp && (est === 'voy' || est === 'tarde') && r.roles[resp.rol] !== undefined) r.roles[resp.rol]++;
  }
  return r;
}
const pills = r => `
  <div class="counts">
    <span class="pill voy">✅ ${r.voy}/${MIEMBROS.length} van</span>
    <span class="pill quizas">🤔 ${r.quizas} quizás</span>
    <span class="pill tarde">⏰ ${r.tarde} tarde</span>
    <span class="pill novoy">❌ ${r.novoy} no van</span>
    <span class="pill pend">⏳ ${r.pendiente} pendientes</span>
  </div>
  <p class="roles">🛡️ ${r.roles.tanque} tanque(s) · ✨ ${r.roles.sanador} sanador(es) · ⚔️ ${r.roles.dps} DPS</p>`;

/* ---------- vistas ---------- */
function formConvocatoria(conv) {
  const v = conv || { titulo: '', dia: '', hora_inicio: '21:00', hora_fin: '23:00' };
  return `
  <form class="conv" id="form-conv">
    <label>Título de la convocatoria
      <input name="titulo" required maxlength="80" placeholder="Ej.: Monte Hyjal, Onixia…" value="${esc(v.titulo)}">
    </label>
    <div class="form-row">
      <label>Día <input type="date" name="dia" required value="${esc(v.dia || '')}"></label>
      <label>Hora inicio <input type="time" name="hora_inicio" required value="${esc(fmtHora(v.hora_inicio))}"></label>
      <label>Hora fin <input type="time" name="hora_fin" required value="${esc(fmtHora(v.hora_fin))}"></label>
    </div>
    <div class="form-actions">
      <button type="button" class="btn" data-act="cancelar-form">Cancelar</button>
      <button type="submit" class="btn primary">${conv ? 'Guardar cambios' : 'Crear convocatoria'}</button>
    </div>
  </form>`;
}

function tarjetaConvocatoria(c) {
  const r = resumen(c.id);
  return `
  <article class="card" data-act="abrir" data-id="${c.id}">
    <h3>${esc(c.titulo)}</h3>
    <p class="when">📅 ${esc(fmtDia(c.dia))} · 🕘 ${esc(fmtHora(c.hora_inicio))}–${esc(fmtHora(c.hora_fin))}</p>
    ${pills(r)}
    <div class="avatars">
      ${MIEMBROS.map(m => `
        <figure class="st-${estadoDe(c.id, m.id)}" title="${esc(m.personaje)}">
          <img src="${m.img}" alt="${esc(m.personaje)}">
          <figcaption>${esc(m.personaje.split(' ')[0])}</figcaption>
        </figure>`).join('')}
    </div>
  </article>`;
}

function vistaLista() {
  const activas = convocatorias.filter(c => !c.archivada);
  const archivadas = convocatorias.filter(c => c.archivada);
  app.innerHTML = `
    <img class="logo-banner" src="images/logo.jpg" alt="Familia Tombsworn">
    <div class="toolbar">
      <h2>Convocatorias</h2>
      <button class="btn primary" data-act="nueva">＋ Nueva convocatoria</button>
    </div>
    ${editando === 'nueva' ? formConvocatoria(null) : ''}
    ${activas.length
      ? `<div class="grid">${activas.map(tarjetaConvocatoria).join('')}</div>`
      : `<div class="empty">Todavía no hay convocatorias.<br>Crea la primera con «Nueva convocatoria» y ponle el título que quieras.</div>`}
    ${archivadas.length ? `
      <h3 class="section-title">Archivadas</h3>
      <div class="grid">${archivadas.map(tarjetaConvocatoria).join('')}</div>` : ''}
  `;
}

function tarjetaMiembro(conv, m) {
  const resp = respuestaDe(conv.id, m.id) || { estado: '', rol: '', nota: '' };
  const est = ESTADOS.find(e => e.id === resp.estado);
  return `
  <article class="member">
    <div class="photo">
      <img class="blur" src="${m.img}" alt="" aria-hidden="true"><img class="poster" src="${m.img}" alt="${esc(m.personaje)}">
      <span class="badge ${resp.estado || ''}">${est ? est.badge : 'SIN RESPONDER'}</span>
    </div>
    <div class="body">
      <h3>${esc(m.personaje)}</h3>
      <p class="who">${esc(m.real)} · ${esc(m.clase)}${m.extra ? ' · ' + esc(m.extra) : ''}</p>
      <div class="seg">
        ${ESTADOS.map(e => `<button data-act="estado" data-part="${m.id}" data-estado="${e.id}" class="${resp.estado === e.id ? 'on-' + e.id : ''}">${e.label}</button>`).join('')}
      </div>
      <select data-act="rol" data-part="${m.id}" aria-label="Rol de ${esc(m.personaje)}">
        ${ROLES.map(r => { const permitido = r.id === '' || (ROLES_POR_CLASE[m.id] || []).includes(r.id); return `<option value="${r.id}" ${resp.rol === r.id && permitido ? 'selected' : ''} ${permitido ? '' : 'disabled'}>${r.label}</option>`; }).join('')}
      </select>
      <input type="text" data-act="nota" data-part="${m.id}" maxlength="120" placeholder="Nota (opcional)" value="${esc(resp.nota || '')}">
    </div>
  </article>`;
}

function circuloGrupo(conv) {
  const confirmados = MIEMBROS.filter(m => estadoDe(conv.id, m.id) === 'voy').length;
  const slots = MIEMBROS.map((m, i) => {
    const ang = (i / MIEMBROS.length) * Math.PI * 2 - Math.PI / 2;
    const x = 50 + 42 * Math.cos(ang), y = 50 + 42 * Math.sin(ang);
    const dentro = estadoDe(conv.id, m.id) === 'voy';
    const resp = respuestaDe(conv.id, m.id);
    const iconoRol = dentro && resp ? ({ tanque: '🛡️', sanador: '✨', dps: '⚔️' }[resp.rol] || '') : '';
    const claseCorta = { william:'Paladín', tertuliana:'Paladín', zekken:'Pícaro', jenara:'Cazador', js:'Cazador', monolita:'Druida', kanutova:'Sacerdote', roncola:'Mago' }[m.id] || '';
    const iconoClase = { william:'🔨', tertuliana:'🔨', zekken:'🗡️', jenara:'🏹', js:'🏹', monolita:'🌿', kanutova:'☀️', roncola:'🔮' }[m.id] || '';
    const colorClase = { william:'#f58cba', tertuliana:'#f58cba', zekken:'#fff569', jenara:'#aad372', js:'#aad372', monolita:'#ff7c0a', kanutova:'#ffffff', roncola:'#3fc7eb' }[m.id] || '#3fae5a';
    return `<div class="slot ${dentro ? 'in' : ''}" style="left:${x}%;top:${y}%;--clase:${colorClase}">
      <img src="${m.img}" alt="${esc(m.personaje)}">${iconoClase ? `<em class="clase-icon" title="${esc(claseCorta)}">${iconoClase}</em>` : ''}${dentro ? '<em class="check-icon">✓</em>' : ''}${iconoRol ? `<em class="rol-icon" title="${esc(resp.rol)}">${iconoRol}</em>` : ''}<span>${esc(m.personaje.split(' ')[0])}</span></div>`;
  }).join('');
  const CLASE_CORTA = { william:'Paladín', tertuliana:'Paladín', zekken:'Pícaro', jenara:'Cazador', js:'Cazador', monolita:'Druida', kanutova:'Sacerdote', roncola:'Mago' };
  const COLOR_CLASE = { william:'#f58cba', tertuliana:'#f58cba', zekken:'#fff569', jenara:'#aad372', js:'#aad372', monolita:'#ff7c0a', kanutova:'#ffffff', roncola:'#3fc7eb' };
  const confirmadosLista = MIEMBROS.filter(m => estadoDe(conv.id, m.id) === 'voy');
  const grupos = [
    { rol:'tanque',  titulo:'🛡️ Tanques' },
    { rol:'dps',     titulo:'⚔️ DPS' },
    { rol:'sanador', titulo:'✨ Healers' },
    { rol:'',        titulo:'Sin rol' }
  ].map(g => {
    const gente = confirmadosLista.filter(m => ((respuestaDe(conv.id, m.id) || {}).rol || '') === g.rol);
    if (!gente.length && g.rol === '') return '';
    const items = gente.map(m => `<li style="color:${COLOR_CLASE[m.id] || '#e8e3d3'}">${esc(CLASE_CORTA[m.id] || '')} ${g.rol === 'tanque' ? 'tanque' : g.rol === 'dps' ? 'DPS' : g.rol === 'sanador' ? 'healer' : ''} — ${esc(m.personaje.split(' ')[0])}</li>`).join('');
    return `<div class="desglose-grupo"><h4>${g.titulo}: ${gente.length}</h4>${gente.length ? `<ul>${items}</ul>` : '<p class="roles">Ninguno todavía</p>'}</div>`;
  }).join('');
  return `
  <section class="circle-wrap">
    <h3>Grupo confirmado</h3>
    <p class="roles">${confirmados} de ${MIEMBROS.length} dentro del círculo</p>
    <div class="circle"><div class="center">${confirmados}/${MIEMBROS.length}</div>${slots}</div>
    <div class="desglose">${grupos}</div>
  </section>`;
}

function vistaDetalle(id) {
  const conv = convocatorias.find(c => c.id === id);
  if (!conv) { vista = { tipo: 'lista' }; return vistaLista(); }
  const r = resumen(conv.id);
  app.innerHTML = `
    <button class="btn small" data-act="volver">← Convocatorias</button>
    <div class="detail-head">
      <img class="logo-mini" src="images/logo.jpg" alt="Familia Tombsworn">
      <div>
        <h2>${esc(conv.titulo)}${conv.archivada ? ' <small>(archivada)</small>' : ''}</h2>
        <p class="when">📅 ${esc(fmtDia(conv.dia))} · 🕘 ${esc(fmtHora(conv.hora_inicio))}–${esc(fmtHora(conv.hora_fin))}</p>
        ${pills(r)}
      </div>
      <div class="actions">
        <button class="btn small" data-act="editar" data-id="${conv.id}">✏️ Editar</button>
        <button class="btn small" data-act="archivar" data-id="${conv.id}">${conv.archivada ? '↩️ Desarchivar' : '🗄️ Archivar'}</button>
        <button class="btn small danger" data-act="borrar" data-id="${conv.id}">🗑️ Borrar</button>
      </div>
    </div>
    ${editando === conv.id ? formConvocatoria(conv) : ''}
    <div class="members">${MIEMBROS.map(m => tarjetaMiembro(conv, m)).join('')}</div>
    ${circuloGrupo(conv)}
  `;
}

function render() {
  if (vista.tipo === 'detalle') vistaDetalle(vista.id);
  else vistaLista();
}

/* ---------- eventos ---------- */
app.addEventListener('click', async e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  try {
    if (act === 'nueva') { editando = 'nueva'; render(); }
    else if (act === 'cancelar-form') { editando = null; render(); }
    else if (act === 'abrir') { vista = { tipo: 'detalle', id: el.dataset.id }; editando = null; render(); window.scrollTo(0, 0); }
    else if (act === 'volver') { vista = { tipo: 'lista' }; editando = null; render(); }
    else if (act === 'editar') { editando = el.dataset.id; render(); }
    else if (act === 'archivar') {
      const conv = convocatorias.find(c => c.id === el.dataset.id);
      await actualizarConvocatoria(conv.id, { archivada: !conv.archivada });
      toast(conv.archivada ? 'Convocatoria desarchivada' : 'Convocatoria archivada');
      render();
    }
    else if (act === 'borrar') {
      const conv = convocatorias.find(c => c.id === el.dataset.id);
      if (!confirm(`¿Borrar la convocatoria «${conv.titulo}» y todas sus respuestas?`)) return;
      await borrarConvocatoria(conv.id);
      vista = { tipo: 'lista' }; toast('Convocatoria borrada'); render();
    }
    else if (act === 'estado') {
      const convId = vista.id, part = el.dataset.part;
      const actual = estadoDe(convId, part);
      await guardarRespuesta(convId, part, { estado: actual === el.dataset.estado ? '' : el.dataset.estado });
      render();
    }
  } catch (err) { console.error(err); toast('Error al guardar. Revisa la conexión.'); }
});

app.addEventListener('change', async e => {
  const el = e.target.closest('[data-act]');
  if (!el || vista.tipo !== 'detalle') return;
  try {
    if (el.dataset.act === 'rol') { await guardarRespuesta(vista.id, el.dataset.part, { rol: el.value }); render(); }
    if (el.dataset.act === 'nota') { await guardarRespuesta(vista.id, el.dataset.part, { nota: el.value.trim() }); toast('Nota guardada'); }
  } catch (err) { console.error(err); toast('Error al guardar. Revisa la conexión.'); }
});

app.addEventListener('submit', async e => {
  if (e.target.id !== 'form-conv') return;
  e.preventDefault();
  const f = new FormData(e.target);
  const datos = {
    titulo: String(f.get('titulo')).trim(),
    dia: String(f.get('dia')),
    hora_inicio: String(f.get('hora_inicio')),
    hora_fin: String(f.get('hora_fin'))
  };
  try {
    if (editando === 'nueva') {
      const conv = await crearConvocatoria(datos);
      editando = null; vista = { tipo: 'detalle', id: conv.id };
      toast('Convocatoria creada');
    } else {
      await actualizarConvocatoria(editando, datos);
      editando = null; toast('Cambios guardados');
    }
    render();
  } catch (err) { console.error(err); toast('Error al guardar. Revisa la conexión.'); }
});

/* ---------- acceso del grupo ---------- */
async function sha256Hex(texto) {
  const datos = new TextEncoder().encode(texto);
  const hash = await crypto.subtle.digest('SHA-256', datos);
  return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, '0')).join('');
}

let appIniciada = false;
async function iniciarApp() {
  if (appIniciada) return;
  appIniciada = true;
  document.getElementById('gate').hidden = true;
  document.getElementById('app-shell').hidden = false;
  try { await cargar(); } catch (err) { console.error(err); toast('No se pudo cargar el estado compartido.'); }
  render();
  if (COMPARTIDO) {
    setInterval(async () => {
      if (editando || document.activeElement?.matches('input,select,textarea')) return;
      try { await cargar(); render(); } catch (err) { console.warn('Refresco fallido', err); }
    }, CONFIG.pollMs);
  }
}

document.getElementById('gate-form').addEventListener('submit', async e => {
  e.preventDefault();
  const input = document.getElementById('gate-password');
  const error = document.getElementById('gate-error');
  try {
    if (await sha256Hex(input.value) === GATE_HASH) {
      sessionStorage.setItem(GATE_SESSION_KEY, '1');
      input.value = '';
      error.hidden = true;
      await iniciarApp();
    } else {
      error.hidden = false;
      input.select();
    }
  } catch (err) {
    console.error(err);
    error.textContent = 'No se pudo comprobar la contraseña en este navegador.';
    error.hidden = false;
  }
});

if (sessionStorage.getItem(GATE_SESSION_KEY) === '1') {
  iniciarApp();
}
