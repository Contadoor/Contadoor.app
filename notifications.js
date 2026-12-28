// ═══════════════════════════════════════════════════════════
// GESTOOR — CAMPANA DE NOTIFICACIONES (P0-Campana, catálogo de notificaciones §3.6)
// notifications.js — se carga en TODAS las páginas del menú (assets/gestoor-menu.js la agrega sola si la página no la trae).
// · Fuente única: RPC mis_alertas() → SOLO las alertas del usuario (destinatario = yo; la difusión a un rol se reparte al crear, una
//   fila por persona; constancias sin destinatario solo el Master). Títulos ≤ 120 y textos ≤ 300 se muestran COMPLETOS (sin recorte CSS);
//   en el historial, la línea abreviada lleva el texto completo en title. Corrige H3 (el Master veía las de todos) sin depender de la RLS.
// · Todos los módulos se muestran (H1): un módulo desconocido aparece como "Sistema"; nunca se oculta. Por módulo (Luciano 23-oct):
//   chips con contador de no leídas (solo módulos con avisos; la elección se recuerda), avisos agrupados Hoy / Ayer / Anteriores,
//   y en la página de un módulo la campana abre filtrada por él con "Ver todos".
// · Marcar = RPC alerta_marcar(id, 'leida'|'ejecutada'); sin PATCH directo a la tabla.
// · Enlaces normalizados a rutas absolutas /modulo/… (H7); cualquier otra cosa (http:, javascript:, //) se descarta.
// · V1 (localStorage) retirada: crearNotificacion() ahora solo muestra un aviso breve (toast) a quien hizo la acción.
// · Botón "Activar avisos en este celular" dentro del panel, para cualquier usuario (usa avisos-push.js).
// · AVISOS-CAMPANA (24-11): vista «Por tipo» (agrupa los pendientes por evento, ordenados por prioridad, con contador y acciones
//   por grupo: «Marcar leídas» para los informativos y «Marcar ejecutadas» —con confirmación— para los de acción). La insignia usa el
//   total real de mis_alertas_resumen() (no solo los 200 cargados). Marcar en grupo = RPC alerta_marcar_lote (mismas reglas que
//   alerta_marcar); si aún no está instalada, se marca uno por uno. La elección de vista se recuerda en este dispositivo.
// · Sonido de avisos (4-nov): suena assets/gestoor-aviso.mp3 al llegar un aviso nuevo con Gestoor a la vista; botón para silenciarlo
//   por dispositivo (también silencia el sonido del sistema en los push, vía sw.js).
// ═══════════════════════════════════════════════════════════
(function(){
if(window.__gestoorCampana) return;          // idempotente: la página y el menú pueden cargarla los dos
window.__gestoorCampana=true;

var BASE=(function(){                         // carpeta raíz del sitio, según dónde se cargó este archivo
  try{var s=document.currentScript&&document.currentScript.src;if(s)return s.replace(/notifications\.js(\?.*)?$/,'');}catch(e){}
  return '/';
})();

var _cache=[];        // filas de mis_alertas
var _resumen=null;    // filas de mis_alertas_resumen (null = no disponible)
var _cargando=false;
var _yaCargo=false;

// ── RPC ─────────────────────────────────────────────────────
function rpc(fn,args){
  if(typeof sbFetch!=='function') return Promise.reject(new Error('SIN_SUPABASE'));
  return sbFetch('rpc/'+fn,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(args||{})})
    .then(function(r){return r.json().catch(function(){return null;}).then(function(j){
      if(!r.ok) throw new Error((j&&(j.message||j.hint))||('HTTP '+r.status));
      return j;
    });});
}

// ── Enlaces: solo rutas absolutas del sitio ─────────────────
// '/facturacion/index.html?fa=1' → igual · '../reportes-contable/' → '/reportes-contable/' · 'facturacion/' → '/facturacion/'
function normEnlace(u){
  if(!u||typeof u!=='string') return null;
  u=u.trim();
  if(/^[a-z][a-z0-9+.-]*:/i.test(u)||u.indexOf('//')===0||u.indexOf('\\')>=0) return null;   // http:, javascript:, //host
  while(u.indexOf('../')===0) u=u.slice(3);
  if(u.indexOf('./')===0) u=u.slice(2);
  if(u.charAt(0)!=='/') u='/'+u;
  if(!/^\/[a-z0-9-]+\/[A-Za-z0-9._~\/?&=%#-]*$/.test(u)||u.indexOf('..')>=0||u.indexOf('//')>=0) return null;
  // 23-11 (Luciano: «Abrir ficha» debe llevar a la ficha): avisos antiguos de Comercial que apuntaban al listado de prospectos
  // (/prospectos/index.html?id=N o /prospectos/simple.html?id=N) abren DIRECTO la ficha del CRM.
  var m=/^\/prospectos\/(?:index|simple)\.html\?id=(\d{1,18})$/.exec(u);
  if(m) u='/prospectos/crm.html?lead='+m[1];
  return u;
}

// ── Mapeo fila → UI ─────────────────────────────────────────
function mapRow(row){
  return {
    id:row.id, evento:row.evento||'', modulo:row.modulo||'sistema', tipo:row.tipo||'info', prioridad:row.prioridad||'media',
    clienteRut:row.cliente_rut||'', periodo:row.periodo||'', titulo:row.titulo||'', mensaje:row.descripcion||'',
    url:normEnlace(row.evento==='conv.cuota_transferida'?'/convenios/index.html?paso=gestion':row.accion_url), pendiente:(row.estado||'pendiente')==='pendiente', leida:!!row.leida_at,
    accionRequerida:row.tipo==='accion_requerida'||row.tipo==='reapertura',
    resueltaPor:row.resuelta_por||'', resueltaTs:row.resuelta_at?new Date(row.resuelta_at).getTime():null,
    ts:row.created_at?new Date(row.created_at).getTime():Date.now(), creadaPor:row.creada_por||'', difusion:!!row.difusion
  };
}

// ── Carga ───────────────────────────────────────────────────
function cargarAlertas(){
  if(typeof sbFetch!=='function'||_cargando) return;
  _cargando=true;
  rpc('mis_alertas',{p_limite:200}).then(function(rows){
    _cargando=false; _yaCargo=true;
    _cache=(Array.isArray(rows)?rows:[]).map(mapRow);
    renderBadge(); if(panelAbierto()) renderPanel();
    // Resumen agrupado (best-effort: si la RPC aún no existe o falla, la campana sigue con lo cargado)
    rpc('mis_alertas_resumen',{}).then(function(r){_resumen=Array.isArray(r)?r:null;renderBadge();if(panelAbierto())renderPanel();})
      .catch(function(){_resumen=null;});
    revisarNuevos();
  }).catch(function(e){
    _cargando=false;
    if(!e||e.message!=='GESTOOR_NO_SESSION') console.warn('[Campana] No se pudieron cargar las alertas:',e&&e.message||e);
  });
}
window.gestoorCampanaRecargar=cargarAlertas;

// ── Módulos (todos visibles; desconocido = Sistema) ─────────
// Ícono de línea con color propio sobre placa con tinte suave (regla gestoor-iconos-color). ic = nombre de gIcon (assets/gestoor-menu.js);
// si la página no tiene el menú, se usa el emoji (em).
var MOD_CONFIG={
  facturacion:{label:'Facturación',   ic:'factura',    em:'📄', color:'#0E8FCF'},
  cobranza:   {label:'Cobranza',      ic:'cobranza',   em:'💳', color:'#924893'},
  trabajos:   {label:'Trabajos esp.', ic:'lista',      em:'🛠️', color:'#B7791F'},
  pagos:      {label:'Pagos',         ic:'pagos',      em:'💸', color:'#2F6FDB'},
  impuestos:  {label:'Contable',      ic:'contable',   em:'🧾', color:'#B7791F'},
  preiva:     {label:'Pre-IVA',       ic:'iva',        em:'🧮', color:'#1D9E75'},
  rrhh:       {label:'RRHH',          ic:'rrhh',       em:'👥', color:'#0F8A6A'},
  seguridad:  {label:'Seguridad',     ic:'candado',    em:'🔒', color:'#C2410C'},
  simpleapi:  {label:'SimpleAPI',     ic:'transferir', em:'🔌', color:'#0F766E'},
  mirenta:    {label:'MiRenta',       ic:'grafico',    em:'📊', color:'#7C3AED'},
  comercial:  {label:'Comercial',     ic:'objetivo',   em:'🎯', color:'#BE185D'},
  agenda:     {label:'Agenda',        ic:'calendario', em:'📅', color:'#4338CA'},
  asesorias:  {label:'Asesorías',     ic:'chat',       em:'💬', color:'#0E9F9A'},
  sistema:    {label:'Sistema',       ic:'admin',      em:'⚙️', color:'#5c4a5d'}
};
var ORDEN_MOD=['facturacion','cobranza','trabajos','pagos','impuestos','preiva','rrhh','seguridad','simpleapi','mirenta','comercial','agenda','asesorias','sistema'];
var ALIAS={contable:'impuestos',reportes:'impuestos',trabajos_especiales:'trabajos',te:'trabajos',prospectos:'comercial',crm:'comercial',
           asistente:'sistema',correos:'sistema',convenios:'pagos',aprobaciones:'pagos','pre-iva':'preiva',pre_iva:'preiva'};
function modKey(m){m=String(m||'sistema').toLowerCase();m=ALIAS[m]||m;return MOD_CONFIG[m]?m:'sistema';}
// Página actual → módulo (la campana abre filtrada por él).
var PAGINA_MOD={'facturacion':'facturacion','cobranza':'cobranza','trabajos-especiales':'trabajos','pagos':'pagos','reportes-pagos':'pagos',
  'convenios':'pagos','conciliacion':'pagos','reportes-contable':'impuestos','tributario-contable':'impuestos','pre-iva':'preiva',
  'reportes-rrhh':'rrhh','pir':'mirenta','prospectos':'comercial','asesorias':'asesorias','sii-tramites':'impuestos'};
function moduloDePagina(){try{var seg=(location.pathname.split('/')[1]||'').toLowerCase();return PAGINA_MOD[seg]||null;}catch(e){return null;}}
function tinte(hex,a){var h=hex.replace('#','');return 'rgba('+parseInt(h.substr(0,2),16)+','+parseInt(h.substr(2,2),16)+','+parseInt(h.substr(4,2),16)+','+a+')';}
function icono(k,tam){
  var c=MOD_CONFIG[k], svg=(typeof window.gIcon==='function')?window.gIcon(c.ic):'';
  return '<span class="not-ic" aria-hidden="true" style="width:'+tam+'px;height:'+tam+'px;background:'+tinte(c.color,.16)+';color:'+c.color+'">'+(svg||c.em)+'</span>';
}
function modCfg(m){return MOD_CONFIG[modKey(m)];}
var TIPO_CONFIG={
  accion_requerida:{label:'Acción requerida', color:'#C0392B', bg:'#fee2e2'},
  reapertura:      {label:'Acción requerida', color:'#C0392B', bg:'#fee2e2'},
  alerta:          {label:'Alerta',           color:'#C07A1A', bg:'#fef3c7'},
  info:            {label:'Info',             color:'#5c4a5d', bg:'#f0ebff'}
};

function pendientes(mod){return _cache.filter(function(n){return n.pendiente&&(!mod||modKey(n.modulo)===mod);});}
function noLeidas(mod){return pendientes(mod).filter(function(n){return !n.leida;});}

// ── Insignia ────────────────────────────────────────────────
// ── Números por módulo en el menú lateral (Luciano 28-11: «individualizar las notificaciones») ──
// Cada aviso pendiente suma en la entrada del menú a la que apunta su enlace (p. ej. /conciliacion/… → Conciliación,
// /prospectos/onboarding.html → Onboarding). Los totales salen de mis_alertas_resumen (todos los pendientes, no solo los
// 200 cargados); el enlace de cada tipo de aviso se toma de un aviso cargado de ese tipo o, si no hay, del módulo.
var MOD_SEG={facturacion:'facturacion',cobranza:'cobranza',trabajos:'trabajos-especiales',pagos:'conciliacion',impuestos:'reportes-contable',
  contable:'clientes',clientes:'clientes',preiva:'pre-iva',rrhh:'reportes-rrhh',mirenta:'pir',comercial:'prospectos',agenda:'prospectos',asesorias:'asesorias'};
function rutaDe(u){var m=/^(?:\.\.)?\/([a-z0-9-]+)\/([a-z0-9-]+\.html)?/i.exec(String(u||''));return m?{seg:m[1].toLowerCase(),file:(m[2]||'index.html').toLowerCase()}:null;}
function renderMenu(){
  var items=[].slice.call(document.querySelectorAll('.sidebar a.sb-item[href]'));if(!items.length)return;
  var rutas=items.map(function(a){return rutaDe(a.getAttribute('href'));});
  function buscar(seg,file){var i,k=-1;for(i=0;i<rutas.length;i++){if(!rutas[i]||rutas[i].seg!==seg)continue;if(rutas[i].file===file)return i;if(k<0)k=i;}return k;}
  var ej={};_cache.forEach(function(n){if(n.url&&!ej[n.evento])ej[n.evento]=n.url;});
  var fuente=_resumen?_resumen.map(function(r){return {evento:r.evento||'',modulo:r.modulo||'',n:Number(r.pendientes)||0};})
    :(function(){var g={};pendientes().forEach(function(n){var k=n.evento+'|'+n.modulo;if(!g[k])g[k]={evento:n.evento,modulo:n.modulo,n:0};g[k].n++;});return Object.keys(g).map(function(k){return g[k];});})();
  var cnt=items.map(function(){return 0;});
  fuente.forEach(function(f){if(!f.n)return;var r=rutaDe(ej[f.evento]),i=r?buscar(r.seg,r.file):-1;
    if(i<0&&MOD_SEG[f.modulo])i=buscar(MOD_SEG[f.modulo],'index.html');if(i>=0)cnt[i]+=f.n;});
  items.forEach(function(a,i){var b=a.querySelector('.sb-badge');
    if(!cnt[i]){if(b)b.remove();return;}
    if(!b){b=document.createElement('span');b.className='sb-badge';a.appendChild(b);}
    b.textContent=cnt[i]>99?'99+':String(cnt[i]);b.setAttribute('aria-label',cnt[i]+' aviso'+(cnt[i]===1?'':'s')+' pendiente'+(cnt[i]===1?'':'s'));});
}
function renderBadge(){
  try{renderMenu();}catch(e){}
  var badge=document.getElementById('notBadge');
  if(!badge) return;
  var count=pendientes().length;
  if(_resumen){var tot=_resumen.reduce(function(s,x){return s+(Number(x.pendientes)||0);},0);if(tot>count)count=tot;}   // total real (más de 200)
  badge.textContent=count>99?'99+':count;
  badge.style.display=count>0?'flex':'none';
  var btn=document.getElementById('notBtn');
  if(btn) btn.setAttribute('aria-label',count>0?('Notificaciones: '+count+' pendiente'+(count!==1?'s':'')):'Notificaciones');
}

// ── Helpers ─────────────────────────────────────────────────
var MESES=['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
function timeAgo(ts){
  if(!ts) return '';
  var diff=Math.floor((Date.now()-ts)/1000);
  if(diff<60) return 'Hace un momento';
  if(diff<3600) return 'Hace '+Math.floor(diff/60)+' min';
  if(diff<86400) return 'Hace '+Math.floor(diff/3600)+' h';
  if(diff<604800){var dd=Math.floor(diff/86400);return 'Hace '+dd+(dd===1?' día':' días');}
  var d=new Date(ts); return d.getDate()+' '+MESES[d.getMonth()];
}
function hesc(s){
  if(s===null||s===undefined) return '';
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}
function notToast(msg){
  if(typeof window.toast==='function'){try{window.toast(msg);return;}catch(e){}}
  var t=document.getElementById('notToast');
  if(!t){t=document.createElement('div');t.id='notToast';t.setAttribute('role','status');t.setAttribute('aria-live','polite');
    t.style.cssText='position:fixed;left:50%;bottom:24px;transform:translateX(-50%);max-width:min(92vw,520px);background:#1a0a1b;color:#fff;padding:10px 16px;border-radius:12px;font-size:13px;line-height:1.45;z-index:9999;box-shadow:0 8px 28px rgba(0,0,0,.25);display:none';
    document.body.appendChild(t);}
  t.textContent=msg; t.style.display='block';
  clearTimeout(t._h); t._h=setTimeout(function(){t.style.display='none';},5000);
}

// ── Sonido de avisos (assets/gestoor-aviso.mp3, obra propia) ─
// Suena con Gestoor abierto y a la vista: al llegar un aviso nuevo a la campana o un push (sw.js avisa a la página).
// Preferencia por dispositivo en localStorage 'gestoor.sonido' ('0' = silenciado) y copia en Cache Storage para que sw.js
// también silencie el sonido del sistema en los push. Web Audio se "desbloquea" con el primer toque/tecla (exigencia de iPhone).
var CLAVE_SONIDO='gestoor.sonido', CLAVE_VISTO='gestoor.sonido.visto';
var _ctx=null, _buf=null, _ultimoSonido=0;
function sonidoActivo(){try{return localStorage.getItem(CLAVE_SONIDO)!=='0';}catch(e){return true;}}
function copiarPrefAlSW(){
  try{ if(window.caches) caches.open('gestoor-prefs').then(function(c){return c.put('/__gestoor/sonido',new Response(sonidoActivo()?'1':'0'));}).catch(function(){}); }catch(e){}
}
function prepararAudio(){
  if(_ctx) return;
  var AC=window.AudioContext||window.webkitAudioContext; if(!AC) return;
  try{_ctx=new AC();}catch(e){_ctx=null;return;}
  fetch(BASE+'assets/gestoor-aviso.mp3').then(function(r){return r.arrayBuffer();})
    .then(function(a){return new Promise(function(ok,mal){_ctx.decodeAudioData(a,ok,mal);});})
    .then(function(b){_buf=b;}).catch(function(){});
}
function desbloquear(){ prepararAudio(); if(_ctx&&_ctx.state==='suspended') _ctx.resume().catch(function(){}); }
function tocarSonido(forzar){
  if(!forzar&&(!sonidoActivo()||document.hidden)) return;
  var ahora=Date.now(); if(!forzar&&ahora-_ultimoSonido<5000) return;     // push + campana del mismo aviso: suena una vez
  _ultimoSonido=ahora;
  prepararAudio();
  if(_ctx&&_buf&&_ctx.state==='running'){
    var src=_ctx.createBufferSource(), g=_ctx.createGain(); g.gain.value=0.8;
    src.buffer=_buf; src.connect(g); g.connect(_ctx.destination); src.start(0); return;
  }
  try{var a=new Audio(BASE+'assets/gestoor-aviso.mp3');a.volume=0.8;var p=a.play();if(p&&p.catch)p.catch(function(){});}catch(e){}  // respaldo
}
// Aviso nuevo en la campana: el más reciente pendiente y no leído es posterior al último que ya sonó. La primera carga solo marca la base.
function revisarNuevos(){
  var max=0; _cache.forEach(function(n){if(n.pendiente&&!n.leida&&n.ts>max)max=n.ts;});
  if(!max) return;
  var visto=null; try{visto=localStorage.getItem(CLAVE_VISTO);}catch(e){}
  try{localStorage.setItem(CLAVE_VISTO,String(Math.max(max,+visto||0)));}catch(e){}
  if(visto!==null&&max>+visto){tocarSonido(false);try{flotantes(+visto);}catch(e){}}
}
// ── Avisos flotantes abajo a la derecha (Luciano 28-11): como el de «versión nueva», solo para los procesos importantes ──
// Importante = prioridad alta del catálogo (acción requerida: asesoría por confirmar, factura por aprobar, cotización aceptada,
// carta del SII, ingreso sin identificar…) o un pago recibido. Se quedan hasta que la persona los cierre o toque «Ver»
// (que nada se pase). Máximo 3 a la vista; el resto queda resumido con acceso a la campana. La campana sigue igual.
var FLOT_EXTRA={'conc.pago_recibido':1,'cob.pago_recibido':1,'ase.solicitada':1,'ase.cancelada':1};
function importante(n){return n.prioridad==='alta'||FLOT_EXTRA[n.evento]===1;}
function flotEstilos(){
  if(document.getElementById('nf-estilos'))return;
  var st=document.createElement('style');st.id='nf-estilos';
  st.textContent='#nf-pila{position:fixed;right:20px;bottom:20px;z-index:2147482990;display:flex;flex-direction:column-reverse;gap:8px;max-width:330px;width:calc(100vw - 40px)}'
    +'.nf{position:relative;display:flex;gap:10px;align-items:center;padding:9px 34px 9px 10px;background:#fff;color:#1A121C;border:1px solid #E7DEE9;border-left:3px solid #E07A6E;border-radius:12px;'
    +'box-shadow:0 2px 5px rgba(26,18,28,.06),0 8px 22px rgba(146,72,147,.16);font:500 12.5px/1.3 Inter,system-ui,sans-serif;opacity:0;transform:translateY(8px);transition:opacity .2s ease,transform .2s ease;cursor:pointer}'
    +'.nf.on{opacity:1;transform:none}.nf .not-ic{width:28px!important;height:28px!important;flex:none}.nf .nf-tx{flex:1;min-width:0}'
    +'.nf .nf-tx b{display:block;font:700 12.5px/1.25 Montserrat,Inter,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    +'.nf .nf-tx span{display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden;font-size:11.5px;color:#5C4F60;margin-top:1px}'
    +'.nf .nf-ver{flex:none;height:26px;padding:0 10px;border:0;border-radius:8px;cursor:pointer;background:#F5EAF5;color:#803889;font:700 11.5px Montserrat,Inter,sans-serif}'
    +'.nf .nf-ver:hover{background:#ECD9EE}.nf .nf-ac{display:contents}'
    +'.nf .nf-x{position:absolute;top:4px;right:4px;width:24px;height:24px;border:0;border-radius:6px;background:transparent;color:#8A7C8E;cursor:pointer;font-size:15px;line-height:1}'
    +'.nf .nf-x:hover{background:#F6F2F8;color:#1A121C}.nf button:focus-visible{outline:2px solid #924893;outline-offset:2px}'
    +'.nf.mas{border-left-color:#924893;padding:7px 12px}.nf.mas .nf-tx b{font-size:12px}'
    +'@media (max-width:600px){#nf-pila{left:10px;right:10px;bottom:10px;width:auto;max-width:none}}@media (prefers-reduced-motion:reduce){.nf{transition:none}}';
  (document.head||document.documentElement).appendChild(st);
}
var _flot=[];   // ids a la vista
function flotantes(desde){
  if(!document.body)return;
  var nuevos=_cache.filter(function(n){return n.pendiente&&!n.leida&&n.ts>desde&&importante(n)&&_flot.indexOf(n.id)<0;}).sort(function(a,b){return a.ts-b.ts;});
  if(!nuevos.length)return;
  flotEstilos();
  var pila=document.getElementById('nf-pila');
  if(!pila){pila=document.createElement('div');pila.id='nf-pila';pila.setAttribute('aria-live','polite');document.body.appendChild(pila);}
  nuevos.forEach(function(n){_flot.push(n.id);});
  pintarFlot();
}
function pintarFlot(){
  var pila=document.getElementById('nf-pila');if(!pila)return;
  _flot=_flot.filter(function(id){var n=_cache.find(function(x){return x.id===id;});return n&&n.pendiente&&!n.leida;});
  var vis=_flot.slice(-3), resto=_flot.length-vis.length;
  pila.innerHTML='';
  vis.forEach(function(id){
    var n=_cache.find(function(x){return x.id===id;});if(!n)return;
    var d=document.createElement('div');d.className='nf';d.setAttribute('role','status');
    d.innerHTML=icono(modKey(n.modulo),28)+'<div class="nf-tx"><b></b><span></span></div>'+(n.url?'<button type="button" class="nf-ver">Ver</button>':'')
      +'<button type="button" class="nf-x" aria-label="Cerrar aviso" title="Cerrar">&times;</button>';
    d.querySelector('.nf-tx b').textContent=n.titulo||'Aviso de Gestoor';d.querySelector('.nf-tx span').textContent=n.mensaje||'';
    var cerrar=function(){_flot=_flot.filter(function(x){return x!==id;});pintarFlot();};
    d.querySelector('.nf-x').addEventListener('click',function(ev){ev.stopPropagation();cerrar();});
    var abrir=function(ev){if(ev&&ev.target&&ev.target.closest('.nf-x'))return;if(!n.url)return;var u=n.url;cerrar();window.notMarcar(id,'leida').catch(function(){}).then(function(){location.href=u;});};d.addEventListener('click',abrir);
    var v=d.querySelector('.nf-ver');if(v)v.addEventListener('click',function(ev){ev.stopPropagation();var u=n.url;cerrar();window.notMarcar(id,'leida').catch(function(){}).then(function(){location.href=u;});});
    pila.appendChild(d);requestAnimationFrame(function(){d.classList.add('on');});
  });
  if(resto>0){var m=document.createElement('div');m.className='nf mas on';m.setAttribute('role','button');m.tabIndex=0;
    m.innerHTML='<div class="nf-tx"><b></b><span>Ábrelos en la campana 🔔</span></div>';
    m.querySelector('.nf-tx b').textContent='Y '+resto+' aviso'+(resto===1?'':'s')+' importante'+(resto===1?'':'s')+' más';
    m.addEventListener('click',function(){var b=document.getElementById('notBtn');if(b)b.click();});pila.appendChild(m);}
}
function pintarSonido(){
  var b=document.getElementById('notSonidoBtn'); if(!b) return;
  var on=sonidoActivo();
  b.textContent=on?'🔊 Sonido de avisos: activado':'🔇 Sonido de avisos: silenciado';
  b.setAttribute('aria-pressed',on?'true':'false');
  b.title=on?'Toca para silenciar el sonido de los avisos en este dispositivo':'Toca para volver a activar el sonido de los avisos en este dispositivo';
}
window.notCambiarSonido=function(){
  var on=!sonidoActivo();
  try{localStorage.setItem(CLAVE_SONIDO,on?'1':'0');}catch(e){}
  copiarPrefAlSW(); pintarSonido();
  if(on){desbloquear();setTimeout(function(){tocarSonido(true);},60);}            // muestra cómo suena
  notToast(on?'🔊 Sonido de avisos activado en este dispositivo.':'🔇 Sonido de avisos silenciado en este dispositivo.');
};
window.GestoorSonido={activo:sonidoActivo,tocar:function(){tocarSonido(false);}};

// ── Marcar ──────────────────────────────────────────────────
function aplicar(id,res){
  var n=_cache.find(function(x){return x.id===id;}); if(!n||!res) return;
  n.pendiente=(res.estado||'pendiente')==='pendiente'; n.leida=!!res.leida_at;
  n.resueltaPor=res.resuelta_por||n.resueltaPor; n.resueltaTs=res.resuelta_at?new Date(res.resuelta_at).getTime():n.resueltaTs;
}
window.notMarcar=function(id,accion){
  return rpc('alerta_marcar',{p_id:id,p_accion:accion}).then(function(res){
    aplicar(id,res); renderBadge(); if(panelAbierto()) renderPanel(); return res;
  }).catch(function(e){
    console.warn('[Campana] alerta_marcar',id,accion,e&&e.message||e);
    notToast('⚠️ No se pudo marcar el aviso. Revisa tu conexión e intenta de nuevo.');
  });
};
// Compatibilidad con llamadas antiguas desde otras páginas
window.ejecutarNotificacion=function(id){return window.notMarcar(id,'ejecutada');};
window.ignorarNotificacion=function(id){return window.notMarcar(id,'leida');};
window.eliminarNotificacion=function(id){return window.notMarcar(id,'leida');};
// "Marcar todas como leídas": solo las informativas (las de acción requerida se marcan una a una al ejecutarlas).
window.marcarTodasEjecutadas=function(mod){
  var ids=pendientes(mod||null).filter(function(n){return !n.accionRequerida;}).map(function(n){return n.id;});
  return Promise.all(ids.map(function(id){return rpc('alerta_marcar',{p_id:id,p_accion:'leida'}).then(function(r){aplicar(id,r);}).catch(function(){});}))
    .then(function(){renderBadge();if(panelAbierto())renderPanel();});
};
window.notIr=function(id){        // "Ver →": una informativa queda leída al abrirla
  var n=_cache.find(function(x){return x.id===id;});
  if(n&&n.pendiente&&!n.accionRequerida) rpc('alerta_marcar',{p_id:id,p_accion:'leida'}).catch(function(){});
  return true;
};

// ── V1 retirada: solo aviso breve a quien hizo la acción ────
window.crearNotificacion=function(opts){
  var o=opts||{}; var m=o.mensaje||o.titulo||''; if(m) notToast(m);
};

// ── Panel ───────────────────────────────────────────────────
function panelAbierto(){var w=document.getElementById('notPanelWrap');return !!(w&&w.classList.contains('on'));}

function tarjeta(n){
  var m=modCfg(n.modulo), t=TIPO_CONFIG[n.tipo]||TIPO_CONFIG.info, nid=JSON.stringify(n.id);
  var h='<div class="not-card" style="border-left:3px solid '+m.color+'">';
  h+='<div style="display:flex;align-items:flex-start;gap:10px">';
  h+=icono(modKey(n.modulo),32);
  h+='<div style="flex:1;min-width:0">';
  h+='<div style="display:flex;align-items:center;gap:6px;margin-bottom:3px;flex-wrap:wrap">';
  h+='<span style="font-size:10px;font-weight:700;color:'+m.color+'">'+hesc(m.label)+'</span>';
  h+='<span style="font-size:10px;font-weight:700;background:'+t.bg+';color:'+t.color+';border-radius:20px;padding:2px 8px">'+t.label+'</span>';
  if(n.prioridad==='alta') h+='<span style="font-size:9px;font-weight:700;background:#fee2e2;color:#C0392B;border-radius:20px;padding:1px 7px">● Alta</span>';
  h+='<span style="font-size:10px;color:#9a849b">'+timeAgo(n.ts)+'</span>';
  if(n.periodo) h+='<span style="font-size:9px;background:#f0ebff;color:#5c4a5d;border-radius:20px;padding:1px 7px">'+hesc(n.periodo)+'</span>';
  if(n.difusion) h+='<span style="font-size:9px;background:#f4f1f4;color:#5c4a5d;border-radius:20px;padding:1px 7px">Para el equipo</span>';
  h+='</div>';
  h+='<div class="not-tit">'+hesc(n.titulo)+'</div>';
  if(n.mensaje&&n.mensaje!==n.titulo) h+='<div class="not-msg">'+hesc(n.mensaje)+'</div>';
  if(n.clienteRut) h+='<div style="font-size:10px;color:#9a849b;margin-bottom:4px">RUT '+hesc(n.clienteRut)+'</div>';
  h+='<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">';
  if(n.accionRequerida) h+='<button type="button" class="not-b pri" onclick="notMarcar('+nid+',\'ejecutada\')">✅ Marcar ejecutado</button>';
  else h+='<button type="button" class="not-b pri" onclick="notMarcar('+nid+',\'leida\')">✓ Marcar leída</button>';
  if(n.url) h+='<a class="not-b" href="'+hesc(n.url)+'" onclick="return notIr('+nid+')">Ver →</a>';
  if(n.accionRequerida&&n.leida) h+='<span style="font-size:10px;color:#9a849b;align-self:center">Leída · falta ejecutar</span>';
  h+='</div></div></div></div>';
  return h;
}

// Grupo por fecha local: Hoy / Ayer / Anteriores.
function grupoFecha(ts){
  var d=new Date(ts), hoy=new Date(); hoy.setHours(0,0,0,0);
  var t=new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime(), h0=hoy.getTime();
  if(t>=h0) return 'Hoy'; if(t>=h0-86400000) return 'Ayer'; return 'Anteriores';
}
// ── Vista «Por tipo» (AVISOS-CAMPANA) ──────────────────────
var EVENTO_LABEL={
  'com.sin_proximo_paso':'Prospectos sin próximo paso','com.nuevo_sin_responsable':'Prospectos nuevos sin responsable','com.reunion_manana':'Reuniones de mañana',
  'com.reunion_15min':'Reuniones en 15 minutos','com.bitacora_sin_cerrar':'Bitácoras sin cerrar','com.no_asistio':'No asistió · reagendar','com.accion_vencida':'Acciones vencidas',
  'com.onboarding_nuevo':'Clientes nuevos por iniciar','sii.carta_nueva':'Cartas nuevas del SII','sii.historial_listo':'Historial SII listo','sii.historia_cargada':'Historia SII cargada',
  'renta.prep_respondida':'Preparemos tu Renta · respuestas','renta.prep_por_aprobar':'Preparemos tu Renta · por aprobar','renta.prep_resuelta':'Preparemos tu Renta · resueltas',
  'fa.enviada':'Facturas por aprobar','fa.aprobada':'Facturas aprobadas','fa.emitida':'Facturas emitidas','fa.incierta':'Facturas inciertas','fa.rechazada':'Facturas rechazadas',
  'fa.devuelta':'Facturas devueltas','fa.auto_aprobada':'Facturas auto-aprobadas (control)','cont.reapertura':'Reportes reabiertos','cont.remanente_conflicto':'Remanente en conflicto',
  'pagos.obligacion_revision':'Obligaciones F29 en revisión','rrhh.iu_cambio':'Cambios de IU desde RRHH','cred.masivo':'Seguridad · muchas claves vistas',
  'cob.compromiso_incumplido':'Compromisos de pago incumplidos','cob.factura_diferencia':'Facturas que no entraron a Cobranza','cob.sincronizacion_detenida':'Sincronización de Cobranza',
  'mc.alta':'MiContadoor · accesos nuevos','mc.revocacion':'MiContadoor · accesos revocados','sistema.utm_falta':'Falta la UTM del mes',
  'cot.por_vencer':'Cotizaciones por vencer','cot.vencida':'Cotizaciones vencidas','te.cuota_vencida':'Trabajos especiales · cuotas vencidas',
  'te.aceptado_sin_facturar':'Trabajos especiales · aceptados sin factura'
};
var PRIO_RANGO={alta:0,media:1,baja:2};
var CLAVE_VISTA='gestoor.campana.vista';
function leerVista(){try{return localStorage.getItem(CLAVE_VISTA)==='tipo'?'tipo':'fecha';}catch(e){return 'fecha';}}
function guardarVista(v){try{localStorage.setItem(CLAVE_VISTA,v);}catch(e){}}
var _vista=leerVista();
var _abiertos={};
function claveGrupo(n){return n.evento||('mod:'+modKey(n.modulo)+':'+n.tipo);}
function etiquetaGrupo(k,items){
  if(EVENTO_LABEL[k]) return EVENTO_LABEL[k];
  var t=(items[0]&&items[0].titulo)||'Avisos'; return t.replace(/\s*·.*$/,'');
}
function totalResumen(k){
  if(!_resumen) return null; var s=0;
  _resumen.forEach(function(x){ if((x.evento||'')===k) s+=Number(x.pendientes)||0; }); return s||null;
}
function gruposPorTipo(pend){
  var m={},orden=[];
  pend.forEach(function(n){var k=claveGrupo(n);if(!m[k]){m[k]=[];orden.push(k);}m[k].push(n);});
  return orden.map(function(k){var it=m[k];
    var pr=it.reduce(function(a,n){return Math.min(a,PRIO_RANGO[n.prioridad]!=null?PRIO_RANGO[n.prioridad]:1);},2);
    return {k:k,items:it,prio:pr,label:etiquetaGrupo(k,it),noLeidas:it.filter(function(n){return !n.leida;}).length,
            info:it.filter(function(n){return !n.accionRequerida;}).length,accion:it.filter(function(n){return n.accionRequerida;}).length,total:totalResumen(k)};
  }).sort(function(a,b){return (a.prio-b.prio)||(b.items.length-a.items.length)||a.label.localeCompare(b.label);});
}
function grupoHtml(g){
  var m=modCfg(g.items[0].modulo), abierto=!!_abiertos[g.k], gid=JSON.stringify(g.k).replace(/"/g,'&quot;');
  var h='<div class="not-grupo" data-grupo="'+hesc(g.k)+'" style="border-left:3px solid '+m.color+'">';
  h+='<div class="not-grupo-cab">'+icono(modKey(g.items[0].modulo),28)+'<div style="flex:1;min-width:0">';
  h+='<div class="not-tit" style="margin:0">'+hesc(g.label)+'</div><div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:3px">';
  h+='<span class="not-cnt" style="background:'+m.color+';font-size:10px">'+g.items.length+(g.total&&g.total>g.items.length?' de '+g.total:'')+'</span>';
  if(g.prio===0) h+='<span style="font-size:9px;font-weight:700;background:#fee2e2;color:#C0392B;border-radius:20px;padding:1px 7px">● Alta</span>';
  if(g.noLeidas) h+='<span style="font-size:10px;color:#9a849b">'+g.noLeidas+' sin leer</span>';
  h+='<span style="font-size:10px;color:#9a849b">'+hesc(m.label)+' · último '+timeAgo(g.items[0].ts)+'</span></div></div></div>';
  h+='<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">';
  h+='<button type="button" class="not-b" onclick="notGrupoVer('+gid+')" aria-expanded="'+abierto+'">'+(abierto?'Ocultar':'Ver '+g.items.length)+'</button>';
  if(g.info) h+='<button type="button" class="not-b" onclick="notGrupoMarcar('+gid+',\'leida\')">✓ Marcar '+g.info+' leída'+(g.info!==1?'s':'')+'</button>';
  if(g.accion) h+='<button type="button" class="not-b" onclick="notGrupoMarcar('+gid+',\'ejecutada\')">✅ Marcar '+g.accion+' ejecutada'+(g.accion!==1?'s':'')+'</button>';
  h+='</div>';
  if(abierto){ h+='<div style="margin-top:8px">'+g.items.slice(0,30).map(tarjeta).join('')+(g.items.length>30?'<div class="not-vacio" style="padding:8px">… y '+(g.items.length-30)+' más</div>':'')+'</div>'; }
  return h+'</div>';
}
window.notGrupoVer=function(k){_abiertos[k]=!_abiertos[k];renderPanel();};
window.notSetVista=function(v){_vista=v==='tipo'?'tipo':'fecha';guardarVista(_vista);renderPanel();};
// Marca un grupo: informativos → 'leida'; acción requerida → 'ejecutada' (pide confirmación: no reemplaza hacer la tarea).
window.notGrupoMarcar=function(k,accion){
  var it=pendientes(null).filter(function(n){return claveGrupo(n)===k&&(accion==='ejecutada'?n.accionRequerida:!n.accionRequerida);});
  if(!it.length) return Promise.resolve();
  if(accion==='ejecutada'&&typeof window.confirm==='function'&&!window.confirm('¿Marcar '+it.length+' aviso(s) como ejecutados? Hazlo solo si ya están resueltos.')) return Promise.resolve();
  var ids=it.map(function(n){return n.id;}).slice(0,200);
  return rpc('alerta_marcar_lote',{p_ids:ids,p_accion:accion}).then(function(r){
    (r&&r.alertas||[]).forEach(function(x){aplicar(x.id,x);});
  }).catch(function(e){
    if(/alerta_marcar_lote|PGRST202|Could not find/i.test(e&&e.message||'')){   // RPC aún no instalada → uno por uno
      return Promise.all(ids.map(function(id){return rpc('alerta_marcar',{p_id:id,p_accion:accion}).then(function(x){aplicar(id,x);}).catch(function(){});}));
    }
    notToast('⚠️ No se pudieron marcar los avisos: '+(e&&e.message||e));
  }).then(function(){renderBadge();if(panelAbierto())renderPanel();cargarAlertas();});
};

var _modPagina=moduloDePagina();
var _verTodos=false;                 // en la página de un módulo: el usuario pidió "Ver todos"
var CLAVE_TAB='gestoor.campana.modulo';
function leerTab(){try{return localStorage.getItem(CLAVE_TAB)||'todos';}catch(e){return 'todos';}}
function guardarTab(t){try{localStorage.setItem(CLAVE_TAB,t);}catch(e){}}
var _activeTab=leerTab();

function renderPanel(){
  var panel=document.getElementById('notPanel');
  if(!panel) return;
  // Chips: Todos + cada módulo con avisos (orden fijo), cada uno con su contador de NO leídas.
  var mods=ORDEN_MOD.filter(function(k){return _cache.some(function(n){return modKey(n.modulo)===k;});});
  var tab=_activeTab;
  if(_modPagina&&!_verTodos&&mods.indexOf(_modPagina)>=0) tab=_modPagina;      // en la página del módulo, abre filtrada
  if(tab!=='todos'&&mods.indexOf(tab)<0) tab='todos';
  var html='';
  if(_modPagina&&tab===_modPagina&&!_verTodos){
    html+='<div class="not-filtro"><span>Mostrando avisos de <b>'+hesc(MOD_CONFIG[_modPagina].label)+'</b></span><button type="button" class="not-b" onclick="notVerTodos()">Ver todos</button></div>';
  }
  var nl=noLeidas().length;
  html+='<div class="not-chips" role="tablist" aria-label="Módulos">';
  html+='<button type="button" role="tab" aria-selected="'+(tab==='todos')+'" class="not-chip'+(tab==='todos'?' on':'')+'" onclick="notSetTab(\'todos\')">Todos'+(nl?' <span class="not-cnt">'+nl+'</span>':'')+'</button>';
  mods.forEach(function(k){
    var cfg=MOD_CONFIG[k], cnt=noLeidas(k).length, on=tab===k;
    html+='<button type="button" role="tab" aria-selected="'+on+'" class="not-chip'+(on?' on':'')+'" data-mod="'+k+'" onclick="notSetTab(\''+k+'\')"'+(on?' style="border-color:'+cfg.color+';background:'+tinte(cfg.color,.12)+';color:'+cfg.color+'"':'')+'>'
      +'<i class="not-dot" style="background:'+cfg.color+'"></i>'+cfg.label+(cnt>0?' <span class="not-cnt" style="background:'+cfg.color+'">'+cnt+'</span>':'')+'</button>';
  });
  html+='</div>';
  html+='<div class="not-vista" role="group" aria-label="Agrupar avisos">'
    +'<button type="button" class="not-seg'+(_vista==='fecha'?' on':'')+'" aria-pressed="'+(_vista==='fecha')+'" onclick="notSetVista(\'fecha\')">🗓️ Por fecha</button>'
    +'<button type="button" class="not-seg'+(_vista==='tipo'?' on':'')+'" aria-pressed="'+(_vista==='tipo')+'" onclick="notSetVista(\'tipo\')">🗂️ Por tipo</button></div>';

  var lista=_cache.filter(function(n){return tab==='todos'||modKey(n.modulo)===tab;});
  var pend=lista.filter(function(n){return n.pendiente;}).sort(function(a,b){return b.ts-a.ts;});
  var hechas=lista.filter(function(n){return !n.pendiente;}).slice(0,10);
  if(pend.length>0){
    var hayInfo=pend.some(function(n){return !n.accionRequerida;});
    html+='<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap">';
    html+='<div class="not-sec">'+pend.length+' pendiente'+(pend.length!==1?'s':'')+'</div>';
    if(hayInfo) html+='<button type="button" class="not-b" onclick="marcarTodasEjecutadas(\''+(tab==='todos'?'':tab)+'\')">Marcar informativas como leídas</button>';
    html+='</div>';
  }
  if(!_yaCargo&&_cache.length===0){
    html+='<div class="not-vacio">Cargando avisos…</div>';
  }else if(pend.length===0&&hechas.length===0){
    html+='<div class="not-vacio"><div aria-hidden="true" style="font-size:28px;margin-bottom:8px">🔕</div>Sin notificaciones</div>';
  }
  if(_vista==='tipo'){
    gruposPorTipo(pend).forEach(function(g){html+=grupoHtml(g);});
  }else{
    var grupoActual=null;
    pend.forEach(function(n){
      var g=grupoFecha(n.ts);
      if(g!==grupoActual){grupoActual=g;html+='<div class="not-fecha">'+g+'</div>';}
      html+=tarjeta(n);
    });
  }
  if(hechas.length>0){
    html+='<div class="not-sec" style="margin:12px 0 8px;color:#9a849b">Historial reciente</div>';
    hechas.forEach(function(n){
      var m=modCfg(n.modulo);
      html+='<div class="not-hecha"><span aria-hidden="true" style="font-size:13px;color:'+m.color+';flex-shrink:0;font-weight:700">✓</span>';
      html+='<div style="flex:1;min-width:0"><div title="'+hesc(n.titulo||n.mensaje)+'" style="font-size:11.5px;color:#5c4a5d;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+hesc(n.titulo||n.mensaje)+'</div>';
      html+='<div style="font-size:10px;color:#9a849b">'+(n.resueltaPor?'Marcada por '+hesc(n.resueltaPor)+' · ':'')+timeAgo(n.resueltaTs||n.ts)+'</div></div>';
      if(n.url) html+='<a class="not-b" href="'+hesc(n.url)+'">Ver →</a>';
      html+='</div>';
    });
  }
  panel.innerHTML=html;
  panel.setAttribute('data-tab',tab);
}
window.notSetTab=function(t){_activeTab=t;guardarTab(t);if(_modPagina)_verTodos=(t!==_modPagina);renderPanel();};
window.notVerTodos=function(){_verTodos=true;_activeTab='todos';guardarTab('todos');renderPanel();};

window.toggleNotPanel=function(e){
  if(e) e.stopPropagation();
  var wrap=document.getElementById('notPanelWrap');
  if(!wrap) return;
  var abrir=!wrap.classList.contains('on');
  wrap.classList.toggle('on',abrir);
  var btn=document.getElementById('notBtn'); if(btn) btn.setAttribute('aria-expanded',abrir?'true':'false');
  if(abrir){ _verTodos=false; renderPanel(); cargarAlertas(); montarAvisosCelular(); }   // cada apertura en la página de un módulo vuelve a filtrar por él
};

// ── Botón "Activar avisos en este celular" (cualquier usuario) ──
var _avisosMontado=false;
function montarAvisosCelular(){
  var btn=document.getElementById('notAvisosBtn');
  if(!btn||_avisosMontado) return;
  var montar=function(){
    if(!window.GestoorAvisosPush||_avisosMontado) return;
    _avisosMontado=true;
    window.GestoorAvisosPush.montar(btn,notToast);
  };
  if(window.GestoorAvisosPush){montar();return;}
  if(document.querySelector('script[data-gestoor-avisos-push]')) return;
  var s=document.createElement('script'); s.src=BASE+'avisos-push.js'; s.async=true; s.setAttribute('data-gestoor-avisos-push','1');
  s.onload=montar; document.head.appendChild(s);
}

// ── Inyectar la campana en el topbar ────────────────────────
function injectNotUI(){
  var topbar=document.querySelector('.topbar');
  if(!topbar) return;
  var btn=document.getElementById('notBtn');
  if(btn){ btn.onclick=window.toggleNotPanel; }        // páginas con campana propia (p. ej. Aprobaciones): se reutiliza
  else{
    btn=document.createElement('button');
    btn.type='button'; btn.id='notBtn'; btn.onclick=window.toggleNotPanel;
    btn.style.cssText='position:relative;cursor:pointer;display:flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:8px;border:0;padding:0;background:rgba(255,255,255,.08);transition:.15s;flex-shrink:0;';
    btn.innerHTML='<i class="ti ti-bell" style="font-size:18px;color:rgba(255,255,255,.75)"></i>'
      +'<div id="notBadge" style="display:none;position:absolute;top:2px;right:2px;min-width:16px;height:16px;background:#C0392B;border-radius:20px;font-size:9px;font-weight:700;color:#fff;align-items:center;justify-content:center;padding:0 4px;border:1.5px solid #08040f;"></div>';
    var tbTitle=topbar.querySelector('.tb-title');
    if(tbTitle&&tbTitle.parentNode===topbar){topbar.insertBefore(btn,tbTitle.nextSibling);}
    else{topbar.appendChild(btn);}
  }
  btn.setAttribute('aria-haspopup','dialog'); btn.setAttribute('aria-expanded','false'); btn.setAttribute('aria-label','Notificaciones');
  if(!document.getElementById('notBadge')){
    var b=document.createElement('div'); b.id='notBadge';
    b.style.cssText='display:none;position:absolute;top:2px;right:2px;min-width:16px;height:16px;background:#C0392B;border-radius:20px;font-size:9px;font-weight:700;color:#fff;align-items:center;justify-content:center;padding:0 4px;';
    btn.appendChild(b);
  }

  if(!document.getElementById('notPanelWrap')){
    var panel=document.createElement('div');
    panel.id='notPanelWrap'; panel.setAttribute('role','dialog'); panel.setAttribute('aria-label','Notificaciones');
    panel.innerHTML='<div class="not-hdr"><div style="font-size:14px;font-weight:700;color:#1a0a1b">Notificaciones</div>'
      +'<button type="button" aria-label="Cerrar" onclick="toggleNotPanel(event)" style="background:none;border:none;color:#9a849b;cursor:pointer;font-size:18px;line-height:1">✕</button></div>'
      +'<button type="button" id="notAvisosBtn" class="not-b not-avisos" hidden>🔔 Activar avisos en este celular</button>'
      +'<button type="button" id="notSonidoBtn" class="not-b not-avisos not-sonido" aria-pressed="true" onclick="notCambiarSonido()">🔊 Sonido de avisos: activado</button>'
      +'<div id="notPanel"></div>';
    var style=document.createElement('style');
    style.textContent='#notPanelWrap{display:none;position:absolute;top:54px;right:12px;width:420px;max-width:calc(100vw - 24px);max-height:80vh;overflow-y:auto;background:#fff;border:1px solid #e8dde8;border-radius:14px;padding:16px;z-index:200;box-shadow:0 8px 32px rgba(0,0,0,.15);box-sizing:border-box;text-align:left;font-family:Inter,system-ui,sans-serif}'
      +'#notPanelWrap.on{display:block!important}'
      +'.not-hdr{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;padding-bottom:10px;border-bottom:1px solid #e8dde8}'
      +'.not-avisos{width:100%;justify-content:center;margin-bottom:12px}'
      +'.not-b.not-sonido{margin-top:-6px;color:#5c4a5d;background:#faf7fa}.not-b.not-sonido[aria-pressed="false"]{color:#9a849b}'
      +'.not-chips{display:flex;gap:6px;margin-bottom:12px;flex-wrap:wrap}'
      +'.not-chip{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:999px;border:1px solid #e8dde8;background:#fff;color:#5c4a5d;font-size:11.5px;font-weight:600;cursor:pointer;font-family:inherit;white-space:nowrap}'
      +'.not-chip:hover{background:#faf5fa}.not-chip.on{border-color:#924893;background:rgba(146,72,147,.1);color:#924893}'
      +'.not-chip .not-cnt{background:#924893}'
      +'.not-dot{width:8px;height:8px;border-radius:50%;display:inline-block;flex-shrink:0}'
      +'.not-ic{display:inline-flex;align-items:center;justify-content:center;border-radius:9px;flex-shrink:0;font-size:15px;line-height:1}'
      +'.not-ic svg{width:17px;height:17px}'
      +'.not-fecha{font-size:10.5px;font-weight:700;color:#9a849b;text-transform:uppercase;letter-spacing:.7px;margin:10px 0 6px}'
      +'.not-filtro{display:flex;align-items:center;justify-content:space-between;gap:8px;background:#faf5fa;border:1px solid #efe3ef;border-radius:10px;padding:8px 10px;margin-bottom:10px;font-size:12px;color:#5c4a5d}'
      +'.not-cnt{color:#fff;border-radius:10px;padding:1px 6px;font-size:9px}'
      +'.not-vista{display:flex;gap:6px;margin:-4px 0 12px}'
      +'.not-seg{display:inline-flex;align-items:center;gap:5px;padding:4px 10px;border-radius:8px;border:1px solid #e8dde8;background:#fff;color:#5c4a5d;font-size:11px;font-weight:600;cursor:pointer;font-family:inherit}'
      +'.not-seg.on{border-color:#924893;background:rgba(146,72,147,.1);color:#924893}'
      +'.not-grupo{background:#fff;border:1px solid #e8dde8;border-radius:10px;padding:10px 12px;margin-bottom:8px}'
      +'.not-grupo-cab{display:flex;align-items:flex-start;gap:10px}'
      +'.not-card{background:#fff;border:1px solid #e8dde8;border-radius:10px;padding:12px 14px;margin-bottom:8px}'
      +'.not-tit{font-size:13px;font-weight:600;color:#1a0a1b;line-height:1.4;margin-bottom:2px;overflow-wrap:anywhere}'
      +'.not-msg{font-size:12px;color:#5c4a5d;line-height:1.5;margin-bottom:4px;overflow-wrap:anywhere}'
      +'.not-sec{font-size:11px;font-weight:700;color:#5c4a5d;text-transform:uppercase;letter-spacing:.7px}'
      +'.not-b{display:inline-flex;align-items:center;gap:4px;background:transparent;color:#924893;border:1px solid #e8dde8;border-radius:6px;padding:5px 12px;font-size:11px;font-weight:600;cursor:pointer;text-decoration:none;font-family:inherit}'
      +'.not-b.pri{background:#924893;color:#fff;border-color:#924893}.not-b:disabled{opacity:.6;cursor:default}'
      +'.not-hecha{padding:8px 12px;margin-bottom:6px;border-radius:8px;background:#faf7fa;border:1px solid #e8dde8;display:flex;align-items:center;gap:10px}'
      +'.not-vacio{text-align:center;padding:32px 16px;color:#9a849b;font-size:13px}'
      +'@media (max-width:600px){#notPanelWrap{position:fixed;top:64px;left:12px;right:12px;width:auto;max-height:calc(100vh - 80px)}}';
    document.head.appendChild(style);
    var layout=document.querySelector('.layout')||document.body;
    if(getComputedStyle(layout).position==='static') layout.style.position='relative';
    layout.appendChild(panel);
    panel.addEventListener('click',function(e){e.stopPropagation();});
    document.addEventListener('click',function(e){
      var w=document.getElementById('notPanelWrap'), b2=document.getElementById('notBtn');
      if(w&&b2&&w.classList.contains('on')&&!w.contains(e.target)&&!b2.contains(e.target)){w.classList.remove('on');b2.setAttribute('aria-expanded','false');}
    });
    document.addEventListener('keydown',function(e){
      if(e.key==='Escape'&&panelAbierto()){window.toggleNotPanel();var b3=document.getElementById('notBtn');if(b3&&b3.focus)b3.focus();}
    });
  }
  renderBadge(); pintarSonido();
}

// ── Inicio ──────────────────────────────────────────────────
function init(){
  injectNotUI();
  copiarPrefAlSW();
  ['pointerdown','keydown','touchend'].forEach(function(ev){document.addEventListener(ev,desbloquear,{capture:true,passive:true});});
  // Push recibido con Gestoor a la vista (sw.js): refrescar la campana y tocar el sonido de Gestoor.
  try{ if(navigator.serviceWorker) navigator.serviceWorker.addEventListener('message',function(e){
    if(e&&e.data&&e.data.tipo==='gestoor-aviso'){ tocarSonido(false); cargarAlertas(); }
  }); }catch(e){}
  if(window._sbAuthReady===true) cargarAlertas();
  window.addEventListener('gestoor-auth-ready',cargarAlertas);
  setInterval(function(){ if(!document.hidden) cargarAlertas(); },30000);
  document.addEventListener('visibilitychange',function(){ if(!document.hidden) cargarAlertas(); });
}
window.__gestoorCampanaNorm=normEnlace;   // expuesto para pruebas
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init); else init();
})();
