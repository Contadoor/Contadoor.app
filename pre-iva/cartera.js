/* ============================================================
   pre-iva/cartera.js — Pre-IVA · Pantalla 1: Cartera de Pre-IVA del mes
   Una fila por cliente que el usuario puede ver (la RLS de `clientes` decide: Master/pagos/comercial ven todos,
   contable y RRHH solo los suyos). Solo LECTURA:
     clientes (id, rut, razon_social, plan, estado, analista_contable, analista_contable_usuario_id)
     planes (codigo, nombre, incluye_preiva)            → ¿el plan del cliente incluye Pre-IVA?
     preiva_historial (una fila por cliente y período)   → borrador (fecha_envio null) o enviado
     periodos (periodo, estado)                          → meses del selector
     rcv_consultas (cliente_id, tipo, estado, origen, finalizado_at) → última consulta al SII del mes (solo informativo)
   Preparada para el Pre-IVA AUTOMÁTICO (conector SII · RCV): columnas futuras de preiva_historial (fuente, calculado_at,
   revisado_at, facturas aceptadas / en plazo / reclamadas) se muestran si existen; hoy no existen y todo se ve "Manual".
   Nada se escribe desde esta pantalla. "No disponible" nunca se muestra como $0.
   El botón "Abrir Pre-IVA" lleva a la Pantalla 2 (index.html?cliente=<id>&periodo=AAAA-MM).
   Modo demostración: ver cartera-demo.js (solo ?demo=1 en localhost; ?vivo=1 simula el Pre-IVA vivo).
   27-11 (Luciano) · PRE-IVA VIVO: si existe la RPC public.preiva_cartera_viva (pre-iva/preiva-vivo.js), TODAS las empresas conectadas
   muestran el cálculo vivo desde Cartapra (RCV del SII) sin abrir nada: IVA del mes, PPM y F29 «Estimado» a la fecha (el mismo monto de
   MiContadoor). El estado deja de ser «Pendiente = sin abrir»: es «Estimado · Cartapra», «Enviado» o «Sin conexión al SII».
   La pantalla se refresca sola (cada 15 minutos y al volver a la pestaña). Sin la RPC (PGRST202) todo queda como antes.
   ============================================================ */
(function(){
'use strict';

var HOST=location.hostname, LOCAL=(HOST==='localhost'||HOST==='127.0.0.1'||HOST==='[::1]');
var DEMO=window.PV_DEMO===true&&LOCAL&&!!window.PV_DEMO_API;   // candado 3: además del HTML y del archivo demo

/* ── Íconos (trazo estilo Lucide). Los del menú común vienen de gIcon (gestoor-menu.js) ── */
var PX={
  lupa:'<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  'flecha-der':'<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  info:'<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  recargar:'<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>'
};
function ic(n){
  if(PX[n])return '<svg class="g-ic" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+PX[n]+'</svg>';
  return window.gIcon?window.gIcon(n):'';
}
function I(n,c){return '<i class="ic '+(c||'')+'">'+ic(n)+'</i>';}

/* ── Formato (estilo contador: separador de miles chileno, sin decimales) ── */
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function miles(n){return Math.round(Math.abs(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g,'.');}
function clpT(n){if(n==null||!isFinite(n))return 'No disponible';return (n<0?'−':'')+'$'+miles(n);}
function entero(n){return Number(n).toLocaleString('es-CL');}
function z(n){return (n<10?'0':'')+n;}
function fFechaHora(iso){if(!iso)return '';var d=new Date(iso);if(isNaN(d))return '';return z(d.getDate())+'-'+z(d.getMonth()+1)+'-'+d.getFullYear()+' · '+z(d.getHours())+':'+z(d.getMinutes());}
function fCorta(iso){var d=new Date(iso);if(isNaN(d))return '';return z(d.getDate())+'-'+z(d.getMonth()+1)+' '+z(d.getHours())+':'+z(d.getMinutes());}
function fDia(d){return z(d.getDate())+'-'+z(d.getMonth()+1)+'-'+d.getFullYear();}
var MESES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
var DIAS=['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
function $(id){return document.getElementById(id);}
function num(v){if(v==null||v==='')return null;var n=Number(v);return isFinite(n)?n:null;}
function norm(s){return String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');}

/* ── Períodos (AAAA-MM, igual que preiva_historial y reportes_mensuales) ── */
var RE_PER=/^\d{4}-(0[1-9]|1[0-2])$/;
function perHoy(){var d=new Date();return d.getFullYear()+'-'+z(d.getMonth()+1);}
/* Luciano 01-12: son DOS cosas distintas y se ven juntas. El Pre-IVA es SIEMPRE el mes en curso (vivo desde Cartapra);
   aparte, la columna «IVA a pagar» muestra el F29 del mes anterior (el que vence el día 20). */
function perMover(p,k){var y=+p.slice(0,4), m=+p.slice(5,7)-1+k;y+=Math.floor(m/12);m=((m%12)+12)%12;return y+'-'+z(m+1);}
function perTxt(p){return MESES[+p.slice(5,7)-1].replace(/^./,function(c){return c.toUpperCase();})+' '+p.slice(0,4);}
/* Vencimiento del F29 del período P: día 20 del mes siguiente; si cae sábado o domingo se corre al lunes.
   (Los feriados no están en Gestoor: si el 20 es feriado, el plazo real es el día hábil siguiente.) */
function vencF29(p){
  var s=perMover(p,1), d=new Date(+s.slice(0,4),+s.slice(5,7)-1,20);
  while(d.getDay()===0||d.getDay()===6)d.setDate(d.getDate()+1);
  return d;
}
function diasA(d){var h=new Date();h.setHours(0,0,0,0);return Math.round((d-h)/86400000);}

/* ── Acceso a datos: real (supabase.js, JWT del usuario; falla cerrado sin sesión) o demostración local ── */
function errLeer(status,texto){var j=null;try{j=JSON.parse(texto);}catch(e){}var e=new Error((j&&j.message)||texto||('HTTP '+status));e.status=status;e.code=j&&j.code;return e;}
function leer(r){if(!r.ok)return r.text().then(function(t){throw errLeer(r.status,t);});return r.status===204?null:r.json();}
var API=DEMO?window.PV_DEMO_API:{
  // sbFetch pone el JWT del usuario; a diferencia de sbGet, un error de lectura se muestra (no se convierte en lista vacía).
  get:function(path){return sbFetch(path).then(leer);}
};
// Pre-IVA vivo (27-11): lectura de la RPC (nunca lanza). En la demo, PV_DEMO_API.vivo (si existe; si no, «no instalada»).
function leerVivo(per){
  if(DEMO)return API.vivo?API.vivo(per):Promise.resolve({estado:'no_disponible'});
  return window.PreIvaVivo?window.PreIvaVivo.leerCartera(per):Promise.resolve({estado:'no_disponible'});
}
/* Lectura completa con paginación (PostgREST corta en 1000 filas por defecto) */
function getTodo(path){
  var out=[], P=1000;
  function pag(off){return API.get(path+(path.indexOf('?')<0?'?':'&')+'limit='+P+'&offset='+off).then(function(r){r=r||[];out=out.concat(r);return r.length<P||off>50000?out:pag(off+P);});}
  return pag(0);
}
function usuario(){if(DEMO)return API.usuario||{};try{return (typeof getUsuario==='function'?getUsuario():{})||{};}catch(e){return {};}}
function esMaster(){var u=usuario();return u.esMaster===true||u.rol==='master'||u.rol==='admin';}
function miUsId(){if(DEMO)return API.usId!=null?API.usId:null;try{return typeof gestoorMiUsuarioSistemaId==='function'?gestoorMiUsuarioSistemaId():null;}catch(e){return null;}}
function textoError(e){
  var m=(e&&e.message)||String(e||'');
  if(m==='GESTOOR_NO_SESSION'||m==='GESTOOR_SDK_TIMEOUT')return 'Tu sesión no está activa. Vuelve a ingresar a Gestoor.';
  if(e&&(e.status===401))return 'Tu sesión expiró. Vuelve a ingresar a Gestoor.';
  if(e&&(e.status===403||e.code==='42501'))return 'No tienes permiso para leer estos datos.';
  return 'Gestoor respondió: '+m;
}

/* Respaldo si assets/equipo.js no cargó (por ejemplo, un HTML antiguo en caché): la cartera sigue funcionando sin fotos ni filtro por responsable */
if(!window.GEquipo)window.GEquipo={TODOS:'todos',SIN:'sin',leerUrl:function(){return 'todos';},escribirUrl:function(){},valida:function(){return 'todos';},pasa:function(){return true;},
  opciones:function(){return [];},filtroHtml:function(){return '';},nombreDe:function(){return null;},
  celda:function(n){n=String(n||'').trim();return n?n.replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}):'<span class="nd">Sin asignar</span>';}};
/* ── Estado ── */
var URLP=new URLSearchParams(location.search);
var perPedido=URLP.get('periodo');
var S={
  per:RE_PER.test(perPedido||'')?perPedido:perHoy(),
  periodos:[], planes:null, errPlanes:null, clientes:null, hist:{}, errHist:null,
  cargando:true, cargandoMes:false, error:null, tok:0, tokMes:0, rcv:{}, errRcv:null,
  vivo:null, vivoEstado:null, vivoAt:0,   // Pre-IVA vivo: {porId, periodo, generadoEn} · 'ok' | 'no_disponible' | 'sin_permiso' | 'error'
  q:'', filtro:'todos', orden:'prioridad', mis:false,
  resp:window.GEquipo.leerUrl()   // filtro por responsable (?resp=, componente común assets/equipo.js)
};
/* Semáforo: color + texto (nunca solo color) + orden de prioridad */
var EST={
  PENDIENTE:['rojo','Pendiente',0],
  ACUSE:['ambar','Pendiente de acuse',1],                         // automático: hay facturas recibidas en plazo de reclamo
  CALCULADO:['lila','Calculado por el sistema · por revisar',2],  // automático: el sistema lo calculó desde el RCV y nadie lo revisó
  BORRADOR:['ambar','Borrador guardado',3],
  SIN_CONFIRMAR:['gris','Sin confirmar',4],
  ENVIADO:['verde','Enviado',5],
  NO_INCLUIDO:['gris','No incluido en el plan',6],
  // Pre-IVA vivo (27-11): no requiere revisión del asesor; siempre «Estimado»
  SIN_CONEXION:['rojo','Sin conexión al SII',0.5],
  VIVO:['lila','Estimado · Cartapra',2.5]
};
function vivoOk(){return S.vivoEstado==='ok'&&!!S.vivo;}
var FILTROS=[['todos','Todos'],['pendientes','Pendientes'],['revisar','Por revisar'],['borradores','Borradores'],['enviados','Enviados'],['remanente','Con remanente'],['noinc','No incluidos']];
var FILTROS_VIVO=[['todos','Todos'],['vivos','Estimados'],['enviados','Enviados'],['sinconexion','Sin conexión al SII'],['faltarem','Falta remanente'],['variacion','Variación notoria'],['pendcompras','Compras pendientes'],['remanente','Con remanente'],['noinc','Fuera del plan']];
function filtrosActivos(){return vivoOk()?FILTROS_VIVO:FILTROS;}
var NOTA_SII='Disponible cuando se active la conexión con el SII';
var ORDENES=[['prioridad','Prioridad (pendientes primero)'],['f29','Mayor F29 estimado'],['iva','Mayor IVA · así vamos'],['ivaEst','Mayor IVA estimado a fin de mes'],['envio','Envío más reciente'],['nombre','Cliente (A–Z)'],['resp','Responsable']];

/* ── Carga ── */
function toast(t){var el=$('pvToast');el.innerHTML=t;el.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(function(){el.classList.remove('on');},3800);}
function app(html){$('pvApp').innerHTML=html;}
function iniciar(){
  if(DEMO){$('pvDemo').hidden=false;document.documentElement.classList.remove('auth-pending');}
  S.cargando=true;S.error=null;render();
  var tok=++S.tok;
  Promise.all([
    getTodo('clientes?select=id,rut,razon_social,plan,estado,analista_contable,analista_contable_usuario_id,iva_condicion&estado=eq.activo&order=razon_social.asc,id.asc'),
    API.get('planes?select=codigo,nombre,incluye_preiva').then(function(r){return r||[];},function(e){S.errPlanes=e;return null;}),
    API.get('periodos?select=periodo,estado&order=periodo.desc&limit=36').then(function(r){return r||[];},function(){return [];})
  ]).then(function(r){
    if(tok!==S.tok)return;
    S.clientes=r[0]||[];
    if(r[1]){S.planes={};r[1].forEach(function(p){if(p&&p.codigo)S.planes[String(p.codigo).toLowerCase()]=p;});}
    S.periodos=(r[2]||[]).map(function(p){return p&&p.periodo;}).filter(function(p){return RE_PER.test(p||'');});
    return cargarMes();
  }).catch(function(e){if(tok!==S.tok)return;S.cargando=false;S.error=e;render();});
}
function cargarMes(){
  // Token propio del mes: cambiar de mes nunca invalida la carga de clientes (revisión independiente)
  var tok=++S.tokMes;
  var per=S.per;S.cargandoMes=true;S.errHist=null;S.vivo=null;S.vivoEstado=null;S.vivoAnt=null;render();
  var pAnt=cargarAnterior(per,tok);
  cargarRcv(per,tok);
  var pVivo=leerVivo(per).then(function(r){
    if(tok!==S.tokMes||per!==S.per)return;
    S.vivoEstado=r.estado;S.vivo=r.estado==='ok'&&window.PreIvaVivo?window.PreIvaVivo.indexarCartera(r.datos):null;S.vivoAt=Date.now();
    if(S.vivoEstado==='ok'&&!S.vivo)S.vivoEstado='no_disponible';
  });
  var pHist=getTodo('preiva_historial?periodo=eq.'+encodeURIComponent(per)+'&select=cliente_rut,periodo,debito_iva,credito_iva,remanente,f29,ppm,tasa_ppm,enviado_por,fecha_envio&order=id.asc')
    .then(function(rows){
      if(tok!==S.tokMes||per!==S.per)return;
      var h={};(rows||[]).forEach(function(x){if(x&&x.cliente_rut)h[x.cliente_rut]=x;});
      S.hist=h;
    },function(e){
      if(tok!==S.tokMes||per!==S.per)return;
      S.hist={};S.errHist=e;   // no se inventa "Pendiente": cada fila queda "Sin confirmar"
    });
  return Promise.all([pHist,pVivo,pAnt]).then(function(){
      if(tok!==S.tokMes||per!==S.per)return;
      S.cargando=false;S.cargandoMes=false;animarBarras();render();
    });
}

/* «IVA a pagar» (Luciano 01-12): con el mes en curso a la vista, se lee también el cálculo vivo del MES ANTERIOR (su F29 vence el 20).
   Si falla, la columna dice «No disponible» (nunca $0) y el Pre-IVA no se bloquea. */
function cargarAnterior(per,tok){
  if(per!==perHoy())return Promise.resolve();
  return leerVivo(perMover(per,-1)).then(function(r){
    if(tok!==S.tokMes||per!==S.per)return;
    S.vivoAnt=r.estado==='ok'&&window.PreIvaVivo?window.PreIvaVivo.indexarCartera(r.datos):null;
  },function(){});
}
function conPagar(){return S.per===perHoy();}
/* 05-12 (Luciano): flecha tipo bolsa en el F29 estimado vs el F29 del MES ANTERIOR (declarado en el SII si ya está; si no, su estimado).
   Sube = paga más (rojo) · baja = paga menos (verde). Ojo: el mes en curso es «a la fecha», el anterior es el mes completo. */
function f29Anterior(f){
  var a=S.vivoAnt?(S.vivoAnt.porId[f.id]||null):null;if(!a)return null;
  if(a.f29Declarado&&a.f29Declarado.montos&&a.f29Declarado.total!=null)return a.f29Declarado.total;
  if(!a.conectado||!a.hayDatos)return null;
  return f.exenta&&a.ppm!=null?a.ppm:(a.total!=null?a.total:null);
}
/* Alerta de variación NOTORIA (05-12, Luciano). El mes en curso es «a la fecha» y el anterior es el mes completo, por eso:
   · SUBE ≥ 30 % y ≥ $100.000 → alerta siempre (ya supera el mes anterior completo).
   · BAJA ≥ 50 % y ≥ $100.000 → alerta solo desde el día 24 (antes es normal que vaya más bajo). */
var ALERTA_SUBE=30, ALERTA_BAJA=50, ALERTA_MIN=100000, ALERTA_DIA_BAJA=24;
function variacionMes(f){
  var cur=f.f29, ant=f29Anterior(f);if(cur==null||ant==null||!(ant>0))return null;
  var p=Math.round((cur-ant)/ant*100), dif=cur-ant, dia=+(new Date().toLocaleString('en-CA',{timeZone:'America/Santiago',day:'numeric'}));
  var alerta=(p>=ALERTA_SUBE&&dif>=ALERTA_MIN)||(p<=-ALERTA_BAJA&&-dif>=ALERTA_MIN&&(S.per!==perHoy()||dia>=ALERTA_DIA_BAJA));
  return {p:p,ant:ant,alerta:alerta};
}
function flechaMes(f){
  var cur=f.f29, ant=f29Anterior(f), mes=MESES[+perMover(S.per,-1).slice(5,7)-1].slice(0,3).toLowerCase();
  if(cur==null||ant==null)return '';
  if(!(ant>0))return cur>0?'<small class="pvc-var sube" title="El mes anterior fue $0">▲ nuevo vs '+esc(mes)+'</small>':'';
  var p=Math.round((cur-ant)/ant*100), txt=(p>0?'+':p<0?'−':'')+Math.abs(p).toLocaleString('es-CL')+' %';
  var cls=p>0?'sube':p<0?'baja':'igual', fl=p>0?'▲':p<0?'▼':'=';
  return '<small class="pvc-var '+cls+'" title="F29 de '+esc(mes)+': '+esc(clpT(ant))+'">'+fl+' '+txt+' vs '+esc(mes)+'</small>';
}
function celdaPagar(f){
  var a=S.vivoAnt?(S.vivoAnt.porId[f.id]||null):null, pa=perMover(S.per,-1), d=diasA(vencF29(pa));
  if(!a)return '<span class="nd">No disponible</span>';
  if(a.f29Declarado){
    return (a.f29Declarado.montos&&a.f29Declarado.total!=null?'<small class="t-verde">Presentado en el SII</small><b class="t-verde">'+clpT(a.f29Declarado.total)+'</b>':'<b class="t-verde">Presentado en el SII</b>')
      +'<small class="pvc-ref">folio '+esc(a.f29Declarado.folio)+'</small>';
  }
  if(!a.conectado)return '<span class="nd">Sin conexión</span>';
  if(!a.hayDatos)return '<span class="nd">Sin datos del mes</span>';
  var t=f.exenta&&a.ppm!=null?a.ppm:a.total;
  var venc=d<0?'venció hace '+(-d)+' día'+(d===-1?'':'s'):d===0?'vence HOY':'vence en '+d+' día'+(d===1?'':'s');
  return (t==null?'<span class="nd">'+(a.remanenteFalta?'Falta remanente':'No disponible')+'</span>':'<small>F29 por declarar</small><b>'+clpT(t)+'</b>')
    +'<small class="pvc-ref'+(d<=3?' t-rojo':'')+'">'+esc(venc)+'</small>';
}

/* Pre-IVA vivo: refresco silencioso (sin botón, sin spinner): cada 15 minutos con la pestaña visible y al volver a ella (si pasaron 5). */
var REFRESCO_MS=15*60000, REFRESCO_VOLVER_MS=5*60000;
function refrescarVivo(){
  if(S.cargando||S.cargandoMes||S.error||S.vivoEstado!=='ok')return;
  var tok=S.tokMes, per=S.per;
  leerVivo(per).then(function(r){
    if(tok!==S.tokMes||per!==S.per||r.estado!=='ok'||!window.PreIvaVivo)return;   // un fallo pasajero no borra lo que se ve
    S.vivo=window.PreIvaVivo.indexarCartera(r.datos);S.vivoAt=Date.now();render();
  });
  cargarAnterior(per,tok).then(function(){if(tok===S.tokMes&&per===S.per)render();});
}
setInterval(function(){if(document.visibilityState==='visible')refrescarVivo();},REFRESCO_MS);
document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible'&&Date.now()-S.vivoAt>REFRESCO_VOLVER_MS)refrescarVivo();});

/* Última consulta al SII del mes (rcv_consultas, solo lectura, RLS por cliente visible). Si falla, no bloquea la cartera. */
function cargarRcv(per,tok){
  S.rcv={};S.errRcv=null;
  getTodo('rcv_consultas?periodo=eq.'+encodeURIComponent(per)+'&select=cliente_id,tipo,estado,origen,finalizado_at&finalizado_at=not.is.null&order=finalizado_at.desc,id.desc')
    .then(function(rows){
      if(tok!==S.tokMes||per!==S.per)return;
      var m={};(rows||[]).forEach(function(x){var c=m[x.cliente_id]=m[x.cliente_id]||{};if(!c.ultima)c.ultima=x;if(x.estado==='completado'&&!c[x.tipo])c[x.tipo]=x;});
      S.rcv=m;if(!S.cargando&&!S.cargandoMes)render();
    },function(e){if(tok!==S.tokMes||per!==S.per)return;S.errRcv=e;});
}
/* ── Filas ── */
function filas(){
  var venc=vencF29(S.per), dias=diasA(venc);
  return (S.clientes||[]).map(function(c){
    var plan=c.plan?String(c.plan).toLowerCase():'';
    var pl=S.planes&&plan?S.planes[plan]:null;
    var incluye=pl?(pl.incluye_preiva===true?true:pl.incluye_preiva===false?false:null):null;
    var h=S.errHist?null:(S.hist[c.rut]||null);
    var f={id:c.id,rut:c.rut||'',nombre:c.razon_social||('Cliente #'+c.id),plan:plan,planNombre:pl?pl.nombre:(c.plan||''),incluye:incluye,
      resp:c.analista_contable||'',resp_id:c.analista_contable_usuario_id,h:h,motivos:[],chips:[],
      exenta:c.iva_condicion==='exento'};   // empresa exenta de IVA: el Pre-IVA es solo el PPM (si la ficha no lo indica, flujo normal)
    // Pre-IVA automático (futuro): h.fuente='SII' + facturas en plazo → "Pendiente de acuse"; sin revisar → "Calculado por el sistema"
    f.auto=!!(h&&h.fuente==='SII');
    f.fact=h&&h.facturas_aceptadas!=null?{ok:num(h.facturas_aceptadas),plazo:num(h.facturas_en_plazo),rec:num(h.facturas_reclamadas),vence:h.plazo_reclamo_vence||null}:null;
    f.estado=S.errHist?'SIN_CONFIRMAR':h?(h.fecha_envio?'ENVIADO':f.auto&&f.fact&&f.fact.plazo>0?'ACUSE':f.auto&&!h.revisado_at?'CALCULADO':'BORRADOR'):(incluye===false?'NO_INCLUIDO':'PENDIENTE');
    f.rcv=S.rcv[c.id]||null;
    // Montos guardados por la Pantalla 2 (solo si hay fila del mes)
    f.iva=null;f.ivaEst=null;f.ppm=null;f.f29=null;f.sinLibros=false;f.sinTasa=false;f.remFalta=null;
    f.v=vivoOk()?(S.vivo.porId[c.id]||null):null;   // Pre-IVA vivo de la empresa (null: la RPC no la trae o no está instalada)
    if(h){
      var deb=num(h.debito_iva), cred=num(h.credito_iva), rem=num(h.remanente);
      f.sinLibros=!f.exenta&&!(deb>0)&&!(cred>0);   // débito y crédito en 0: no se cargaron libros (no se asume IVA $0)
      f.iva=(!f.exenta&&!f.sinLibros&&deb!=null&&cred!=null&&rem!=null)?deb-cred-rem:null;
      var ppm=num(h.ppm), tasa=num(h.tasa_ppm);
      f.sinTasa=ppm===0&&!(tasa>0);
      f.ppm=f.sinTasa?null:ppm;
      var f29=num(h.f29);
      f.f29=(f.sinLibros&&!(f29>0))?null:f29;
      // Referencia estimada a fin de mes (solo el mes en curso): F29 guardado − PPM guardado (lo proyectado por el Pre-IVA)
      if(S.per===perHoy()&&!f.exenta&&f.f29!=null&&ppm!=null){var ivaE=f.f29-ppm;f.ivaEst=ivaE>0?ivaE:0;}   // F29 estimado ya incluye el PPM: aquí solo se separa para mostrar
    }
    f.f29Guardado=f.f29;
    // ── Pre-IVA vivo (27-11): manda el cálculo desde Cartapra; lo guardado/enviado queda como referencia ──
    if(f.v){
      var v=f.v;
      if(v.conectado&&v.hayDatos){
        f.iva=f.exenta?null:v.iva;f.ivaEst=null;f.sinLibros=false;f.sinTasa=v.sinTasa;f.ppm=v.ppm;f.f29=v.total;f.remFalta=f.exenta?null:v.remanenteFalta;
        if(f.exenta&&v.ppm!=null)f.f29=v.ppm;   // exenta: el F29 es solo el PPM
      }else{f.iva=null;f.ivaEst=null;f.ppm=null;f.f29=null;}
      f.estado=h&&h.fecha_envio?'ENVIADO':v.conectado?'VIVO':h?'BORRADOR':'SIN_CONEXION';   // 05-12 (Luciano): TODAS las empresas tienen Pre-IVA en la cartera; el plan solo limita lo que ve el cliente
      f.motivos=[];
    }
    // Motivos (orientación) y vencimiento
    if(f.v){
      if(f.estado==='SIN_CONEXION')f.motivos.push('conecta la empresa en Cartapra para tener su Pre-IVA vivo');
      else if(f.v.conectado&&!f.v.hayDatos)f.motivos.push('Cartapra aún no trae compras ni ventas de este mes');
      if(f.remFalta)f.motivos.push('remanente: '+f.remFalta);
      var vm=f.v.conectado&&f.v.hayDatos?variacionMes(f):null;f.alertaVar=!!(vm&&vm.alerta);
      if(f.alertaVar)f.motivos.push('⚠ el F29 '+(vm.p>0?'sube':'baja')+' '+Math.abs(vm.p).toLocaleString('es-CL')+' % vs '+MESES[+perMover(S.per,-1).slice(5,7)-1]+' ('+clpT(vm.ant)+'): revisar');
      if(f.v.pendientes.n>0)f.motivos.push(f.v.pendientes.n+' compra'+(f.v.pendientes.n===1?'':'s')+' pendiente'+(f.v.pendientes.n===1?'':'s')+' en el SII');
      if(f.v.conectado&&f.v.hayDatos&&!f.v.coberturaCompleta)f.motivos.push('el SII aún no entrega completo este mes');
      if(f.estado!=='ENVIADO'&&f.estado!=='NO_INCLUIDO'){if(dias<0)f.motivos.push('el F29 de este mes ya venció');else if(dias<=3)f.motivos.push(dias===0?'el F29 vence hoy':'el F29 vence en '+dias+' día'+(dias===1?'':'s'));}
      if(h&&!h.fecha_envio)f.chips.push(['ambar','Borrador guardado']);
      if(S.errHist)f.chips.push(['gris','Envío al cliente sin confirmar (no se pudo leer lo guardado)']);
    }
    else if(f.estado==='PENDIENTE'||f.estado==='BORRADOR'||f.estado==='CALCULADO'||f.estado==='ACUSE'){
      if(f.estado==='BORRADOR')f.motivos.push('falta enviarlo al cliente');
      if(f.estado==='CALCULADO')f.motivos.push('revisar y enviar');
      if(f.estado==='ACUSE')f.motivos.push('esperar el acuse de las facturas recibidas en plazo');
      if(dias<0)f.motivos.push('el F29 de este mes ya venció');
      else if(dias<=3)f.motivos.push(dias===0?'el F29 vence hoy':'el F29 vence en '+dias+' día'+(dias===1?'':'s'));
    }
    if(f.exenta)f.chips.push(['lila','Exenta · solo PPM']);
    if(incluye===false&&(h||f.v))f.chips.push(['gris','Fuera del plan ('+(f.planNombre||f.plan)+')'+(f.v?' · el cliente no lo ve':'')]);
    if(incluye===null)f.chips.push(['gris',S.errPlanes?'Plan sin confirmar (no se pudo leer la tabla de planes)':(f.plan?'Plan "'+f.plan+'" sin regla de Pre-IVA':'Sin plan en la ficha')]);
    f.prio=EST[f.estado][2];
    return f;
  });
}
function pasaFiltro(f,filtro){
  switch(filtro){
    case 'pendientes':return f.estado==='PENDIENTE';
    case 'borradores':return f.estado==='BORRADOR';
    case 'revisar':return f.estado==='CALCULADO'||f.estado==='ACUSE';
    case 'enviados':return f.estado==='ENVIADO';
    case 'remanente':return f.iva!=null&&f.iva<0;
    case 'noinc':return f.v?f.incluye===false:f.estado==='NO_INCLUIDO';
    case 'vivos':return f.estado==='VIVO';
    case 'sinconexion':return f.estado==='SIN_CONEXION';
    case 'faltarem':return !!f.remFalta;
    case 'variacion':return !!f.alertaVar;
    case 'pendcompras':return !!(f.v&&f.v.pendientes.n>0);
  }
  return true;
}
function pasaMis(f){var id=miUsId();return !S.mis||id==null||Number(f.resp_id)===Number(id);}
function pasaResp(f){return window.GEquipo.pasa(f,S.resp);}
function visibles(todas){
  var q=norm(S.q.trim());
  var r=todas.filter(function(f){
    if(!pasaMis(f))return false;
    if(!pasaResp(f))return false;
    if(q&&norm(f.nombre+' '+f.rut+' '+f.resp).indexOf(q)<0)return false;
    return pasaFiltro(f,S.filtro);
  });
  var nom=function(a,b){return a.nombre.localeCompare(b.nombre,'es');};
  var n=function(x){return x==null?-Infinity:x;};
  var cmp={
    prioridad:function(a,b){return a.prio-b.prio||n(b.f29)-n(a.f29)||nom(a,b);},
    f29:function(a,b){return n(b.f29)-n(a.f29)||nom(a,b);},
    iva:function(a,b){return n(b.iva)-n(a.iva)||nom(a,b);},
    ivaEst:function(a,b){return n(b.ivaEst)-n(a.ivaEst)||nom(a,b);},
    envio:function(a,b){var fa=a.h&&a.h.fecha_envio||'', fb=b.h&&b.h.fecha_envio||'';return fa<fb?1:fa>fb?-1:nom(a,b);},
    nombre:nom,
    resp:function(a,b){return (a.resp||'~').localeCompare(b.resp||'~','es')||nom(a,b);}
  }[S.orden]||nom;
  return r.sort(cmp);
}
function totales(fs){
  var t={n:fs.length,env:0,bor:0,pend:0,noinc:0,sinc:0,rev:0,iva:0,rem:0,f29:0,nIva:0,nF29:0,conFila:0,vivo:0,sinCon:0,faltaRem:0,
    enPlan:0,envPlan:0,porEnviar:0,sinDatos:0,atencion:0,fuera:0,varN:0};
  fs.forEach(function(f){
    if(f.estado==='ENVIADO')t.env++;else if(f.estado==='BORRADOR')t.bor++;else if(f.estado==='CALCULADO'||f.estado==='ACUSE')t.rev++;else if(f.estado==='PENDIENTE')t.pend++;else if(f.estado==='NO_INCLUIDO')t.noinc++;
    else if(f.estado==='VIVO')t.vivo++;else if(f.estado==='SIN_CONEXION')t.sinCon++;else t.sinc++;
    if(f.remFalta)t.faltaRem++;
    // 05-12: indicadores de gestión (cantidades, no montos)
    if(f.incluye===false)t.fuera++;else{t.enPlan++;if(f.estado==='ENVIADO')t.envPlan++;else if(f.estado!=='NO_INCLUIDO')t.porEnviar++;}
    if(f.v&&f.v.conectado&&!f.v.hayDatos)t.sinDatos++;
    if(f.alertaVar)t.varN++;
    if(f.estado==='SIN_CONEXION'||f.remFalta||f.alertaVar||(f.v&&f.v.conectado&&!f.v.hayDatos))t.atencion++;
    if(f.v?f.v.hayDatos:f.h){t.conFila++;   // con el Pre-IVA vivo cuentan las empresas con datos del SII (no solo las guardadas)
      if(f.iva!=null){t.nIva++;if(f.iva>0)t.iva+=f.iva;else if(f.iva<0)t.rem+=-f.iva;}
      if(f.f29!=null){t.nF29++;t.f29+=f.f29;}
    }
  });
  return t;
}

/* ── Pantalla ── */
function animarBarras(){document.body.classList.add('pvc-animar');clearTimeout(animarBarras.t);animarBarras.t=setTimeout(function(){document.body.classList.remove('pvc-animar');},700);}
function urlEstado(){
  try{var p=new URLSearchParams(location.search);p.set('periodo',S.per);window.GEquipo.escribirUrl(p,S.resp);p.delete('q');/* la búsqueda no va a la URL */history.replaceState(null,'',location.pathname+'?'+p.toString());}catch(e){}
}
function opcionesMes(){
  var hoy=perHoy(), set={}, l=[];
  for(var i=0;i<13;i++)set[perMover(hoy,-i)]=1;
  S.periodos.forEach(function(p){set[p]=1;});set[S.per]=1;
  Object.keys(set).forEach(function(p){l.push(p);});
  l.sort().reverse();
  var abiertos={};S.periodos.forEach(function(p){abiertos[p]=1;});
  return l.map(function(p){return '<option value="'+esc(p)+'"'+(p===S.per?' selected':'')+'>'+esc(perTxt(p))+(p===hoy?' · mes en curso':abiertos[p]?' · abierto en Gestoor':'')+'</option>';}).join('');
}
function cabecera(){
  return '<div class="pvc-cab"><div><h2 class="pvc-titulo">Cartera de <span>Pre-IVA</span></h2><p class="pvc-preg">Cómo va el Pre-IVA de cada cliente en el mes: si ya se envió, quién lo hizo y cuánto le viene en el F29.</p></div>'
    +'<label class="pvc-mes"><span>Mes del Pre-IVA</span><select id="pvMes" aria-label="Mes del Pre-IVA"'+(S.cargando||S.cargandoMes?' disabled':'')+'>'+opcionesMes()+'</select></label></div>';
}
function render(){
  urlEstado();
  var act=document.activeElement, enBusqueda=act&&act.id==='pvBuscar', pos=enBusqueda?act.selectionStart:0;
  var h=cabecera();
  if(S.error){app(h+'<div class="aviso rojo">'+I('alerta','ic-roj')+'<span>No se pudo leer la cartera: '+esc(textoError(S.error))+'</span> <button type="button" class="btn sec chico" data-act="recargar">Reintentar</button></div>');return;}
  if(S.cargando||S.cargandoMes){app(h+'<div class="aviso lila"><span class="pvc-spin"></span>Cargando la cartera de Pre-IVA de '+esc(perTxt(S.per))+'…</div>');return;}
  var todas=filas(), EQ=window.GEquipo;
  // Filtro por responsable: opciones = analistas presentes (respetando "Mis clientes"); contador = clientes en la vista (estado y Mis clientes, sin la búsqueda)
  var rOpts=EQ.opciones(todas.filter(pasaMis),function(f){return pasaFiltro(f,S.filtro);});
  if(S.resp!==EQ.TODOS&&!rOpts.some(function(x){return x.clave===S.resp;})){S.resp=EQ.TODOS;urlEstado();}
  var rTot=rOpts.reduce(function(s,x){return s+x.n;},0), rNom=EQ.nombreDe(rOpts,S.resp);
  var fs=visibles(todas), t=totales(fs);
  var venc=vencF29(S.per), dias=diasA(venc);
  var vencTxt=dias>1?entero(dias)+' días':dias===1?'1 día':dias===0?'Vence hoy':'Vencido';
  var vencSub=(dias<0?'venció el ':'vence el ')+DIAS[venc.getDay()]+' '+fDia(venc)+' (F29 de '+perTxt(S.per).toLowerCase()+')';
  var incluidos=t.n-t.noinc, sinIva=t.conFila-t.nIva, sinF29=t.conFila-t.nF29;
  var pct=function(x){return incluidos>0?(x/incluidos*100):0;};
  var VV=vivoOk(), deN=VV?'de '+entero(t.conFila)+' empresa'+(t.conFila===1?'':'s')+' con datos del SII (Cartapra)':'de '+entero(t.conFila)+' Pre-IVA guardado'+(t.conFila===1?'':'s');
  // 05-12 (Luciano): sin totales en pesos (no sirven para gestionar). Solo cuánto falta: días y cantidades.
  var den=VV?t.n:incluidos;
  pct=function(x){return den>0?(x/den*100):0;};
  h+='<section class="pvc-tot" aria-label="Avance de la cartera">'
    +'<div class="pvc-k '+(dias<0?'rojo':dias<=3?'ambar':'lila')+'"><small>Días al vencimiento del F29</small><b>'+vencTxt+'</b><span>'+esc(vencSub)+'</span></div>'
    +'<div class="pvc-k '+(t.porEnviar?'ambar':'verde')+'"><small>Faltan por enviar</small><b>'+entero(t.porEnviar)+'</b><span>de '+entero(t.enPlan)+' cliente'+(t.enPlan===1?'':'s')+' con Pre-IVA en su plan'+(rNom?' · '+esc(rNom):'')+'</span></div>'
    +'<div class="pvc-k verde"><small>Enviados</small><b>'+entero(t.envPlan)+'</b><span>'+(t.enPlan?Math.floor(t.envPlan/t.enPlan*100).toLocaleString('es-CL')+' % de los que van al cliente':'ya los tiene el cliente')+'</span></div>'
    +(VV?'<div class="pvc-k '+(t.atencion?'rojo':'verde')+'"><small>Requieren atención</small><b>'+entero(t.atencion)+'</b><span>'+([t.sinCon?entero(t.sinCon)+' sin conexión al SII':'',t.faltaRem?entero(t.faltaRem)+' sin remanente del mes anterior':'',t.sinDatos?entero(t.sinDatos)+' sin datos del mes':'',t.varN?entero(t.varN)+' con variación notoria':''].filter(Boolean).join(' · ')||'todo en orden')+'</span></div>'
        :'<div class="pvc-k rojo"><small>Pendientes</small><b>'+entero(t.pend)+'</b><span>sin Pre-IVA este mes'+(t.bor?' · '+entero(t.bor)+' borrador'+(t.bor===1?'':'es'):'')+'</span></div>')
    +'<div class="pvc-k ancho"><small>Avance del mes</small>'
      +(VV?'<div class="pvc-av"><div class="pvc-av-barra" role="img" aria-label="'+esc(entero(t.env)+' enviados, '+entero(t.vivo)+' estimados desde Cartapra y '+entero(t.sinCon)+' sin conexión al SII de '+entero(incluidos)+' clientes con Pre-IVA')+'">'
          +(t.env?'<i class="verde" style="width:'+pct(t.env).toFixed(2)+'%"></i>':'')+(t.vivo?'<i class="lila" style="width:'+pct(t.vivo).toFixed(2)+'%"></i>':'')+(t.bor?'<i class="ambar" style="width:'+pct(t.bor).toFixed(2)+'%"></i>':'')+(t.sinCon?'<i class="rojo" style="width:'+pct(t.sinCon).toFixed(2)+'%"></i>':'')+'</div></div>'
          +'<div class="pvc-av-ley"><span><i class="verde"></i><b>'+entero(t.env)+'</b> enviados</span><span><i class="lila"></i><b>'+entero(t.vivo)+'</b> estimados · Cartapra</span>'+(t.bor?'<span><i class="ambar"></i><b>'+entero(t.bor)+'</b> borradores</span>':'')+'<span><i class="rojo"></i><b>'+entero(t.sinCon)+'</b> sin conexión</span><span>'+(incluidos>0?Math.floor(pct(t.env+t.vivo)).toLocaleString('es-CL')+' % con Pre-IVA vivo o enviado':'—')+'</span></div></div>'
       :'<div class="pvc-av"><div class="pvc-av-barra" role="img" aria-label="'+esc(entero(t.env)+' enviados, '+entero(t.bor)+' borradores y '+entero(t.pend)+' pendientes de '+entero(incluidos)+' clientes con Pre-IVA')+'">'
      +(t.env?'<i class="verde" style="width:'+pct(t.env).toFixed(2)+'%"></i>':'')+(t.rev?'<i class="lila" style="width:'+pct(t.rev).toFixed(2)+'%"></i>':'')+(t.bor?'<i class="ambar" style="width:'+pct(t.bor).toFixed(2)+'%"></i>':'')+(t.pend?'<i class="rojo" style="width:'+pct(t.pend).toFixed(2)+'%"></i>':'')+'</div></div>'
      +'<div class="pvc-av-ley"><span><i class="verde"></i><b>'+entero(t.env)+'</b> enviados</span>'+(t.rev?'<span><i class="lila"></i><b>'+entero(t.rev)+'</b> por revisar</span>':'')+'<span><i class="ambar"></i><b>'+entero(t.bor)+'</b> borradores</span><span><i class="rojo"></i><b>'+entero(t.pend)+'</b> pendientes</span><span>'+(incluidos>0?Math.floor(pct(t.env)).toLocaleString('es-CL')+' % enviado':'—')+'</span></div></div>')
    +'</section>';
  if(S.errHist)h+='<div class="aviso ambar">'+I('alerta','ic-amb')+'<span>No se pudo leer el estado del Pre-IVA de '+esc(perTxt(S.per))+' desde Gestoor ('+esc(textoError(S.errHist))+'). Los estados quedan "Sin confirmar": no se asume que estén pendientes.</span> <button type="button" class="btn sec chico" data-act="recargar-mes">Reintentar</button></div>';
  if(VV){var gen=window.PreIvaVivo.fechaChile(S.vivo.generadoEn);
    h+='<div class="aviso lila pvc-sii" id="pvNotaSii">'+I('info','ic-cel')+'<span><b>Pre-IVA vivo:</b> se calcula solo, para todas las empresas conectadas, con las compras y ventas del SII que trae Cartapra (sincroniza a las 08:00, 15:00 y 18:00). Es un <b>estimado a la fecha</b> (el mismo monto que ve el cliente en MiContadoor) y no requiere abrirlo ni revisarlo. Calculado el '+esc(gen||'—')+' (hora de Chile); esta pantalla se actualiza sola cada 15 minutos.</span></div>';}
  else if(S.vivoEstado==='error'||S.vivoEstado==='sin_permiso')h+='<div class="aviso ambar">'+I('alerta','ic-amb')+'<span>No se pudo leer el Pre-IVA vivo desde Cartapra'+(S.vivoEstado==='sin_permiso'?' (sin permiso)':'')+': se muestra lo guardado en Gestoor.</span></div>';
  if(!VV)h+='<div class="aviso gris pvc-sii" id="pvNotaSii">'+I('info','ic-cel')+'<span><b>Pre-IVA automático desde el SII:</b> cuando se active la conexión (RCV de compras y ventas), Gestoor consultará solo los días 2, 12 y 18, primero hará el acuse de las facturas recibidas y después calculará el Pre-IVA con las compras aceptadas (expresas o tácitas a los 8 días; las reclamadas no cuentan). El analista revisa y envía. Hoy todo es <b>Manual</b>. El botón "Actualizar desde el SII" estará '+esc(NOTA_SII.charAt(0).toLowerCase()+NOTA_SII.slice(1))+'.</span></div>';
  if(S.errPlanes)h+='<div class="aviso ambar">'+I('alerta','ic-amb')+'<span>No se pudo leer la tabla de planes: no se sabe qué clientes tienen Pre-IVA incluido. Se muestran todos como si lo tuvieran.</span></div>';
  // Herramientas
  var id=miUsId();
  h+='<div class="pvc-filtros"><label class="pvc-buscar"><span class="sr">Buscar cliente, RUT o responsable</span>'+I('lupa','ic-cel')+'<input type="search" id="pvBuscar" placeholder="Buscar cliente, RUT o responsable…" value="'+esc(S.q)+'" autocomplete="off"></label>'
    +(esMaster()&&id!=null?'<div class="g-seg pvc-seg" role="group" aria-label="Clientes"><button type="button" class="fb'+(S.mis?' on':'')+'" aria-pressed="'+S.mis+'" data-mis="1">Mis clientes</button><button type="button" class="fb'+(!S.mis?' on':'')+'" aria-pressed="'+!S.mis+'" data-mis="0">Todos</button></div>':'')
    +(rOpts.length?EQ.filtroHtml(rOpts,S.resp,rTot):'')
    +'<div class="g-seg pvc-seg" role="group" aria-label="Filtrar">'+filtrosActivos().map(function(x){
      var n=x[0]==='todos'?null:todas.filter(function(f){return pasaMis(f)&&pasaResp(f)&&pasaFiltro(f,x[0]);}).length;
      return '<button type="button" class="fb'+(S.filtro===x[0]?' on':'')+'" aria-pressed="'+(S.filtro===x[0])+'" data-filtro="'+x[0]+'">'+esc(x[1])+(n!=null?' <b>'+n+'</b>':'')+'</button>';}).join('')+'</div>'
    +'<label class="pvc-orden"><span>Orden</span><select id="pvOrden">'+ORDENES.map(function(x){return '<option value="'+x[0]+'"'+(S.orden===x[0]?' selected':'')+'>'+esc(x[1])+'</option>';}).join('')+'</select></label>'
    +'<button type="button" class="btn sec chico" data-act="csv">'+I('descargar','ic-ver')+'Descargar cartera (Excel/CSV)</button></div>';
  if(!fs.length)h+='<div class="aviso gris">'+I('info','ic-cel')+'<span>'+(todas.length?'Ningún cliente coincide con la búsqueda o el filtro.':'No hay clientes activos en tu cartera.')+'</span></div>';
  else h+='<div class="pvc-tabla-box"><table class="pvc-tabla"><caption class="sr">Cartera de Pre-IVA de '+esc(perTxt(S.per))+': una fila por cliente</caption><thead><tr>'
    +'<th scope="col">Cliente</th><th scope="col">'+(VV?'Estado del cálculo':'Último guardado o envío')+'</th><th scope="col" class="num">'+(S.per===perHoy()?'📍 Pre-IVA · así vamos ('+esc(MESES[+S.per.slice(5,7)-1])+')':'IVA del mes')+'</th><th scope="col" class="num">PPM del mes</th><th scope="col" class="num">'+(S.per===perHoy()?'Pre-IVA · F29 estimado':'F29')+'</th>'+(conPagar()?'<th scope="col" class="num pvc-pagar">💰 IVA a pagar · '+esc(MESES[+perMover(S.per,-1).slice(5,7)-1])+'<br><small>vence el '+esc(fDia(vencF29(perMover(S.per,-1))).slice(0,5))+'</small></th>':'')+'<th scope="col">Responsable</th><th scope="col"><span class="sr">Acciones</span></th></tr></thead><tbody>'
    +fs.map(filaHtml).join('')+'</tbody></table></div>';
  if(VV)h+='<p class="nota">📍 Así vamos · IVA del mes = débito de las ventas − crédito de las compras registradas − remanente del mes anterior (cód. 504 del F29 del SII), con el RCV del SII que trae Cartapra, a la fecha (sin proyectar). PPM = (ventas netas + exentas) × tasa del último F29 (o la de la ficha). F29 estimado = IVA a pagar + PPM: el mismo cálculo que ve el cliente en MiContadoor. Las compras pendientes y reclamadas no suman crédito. Sin remanente conocido el IVA y el F29 quedan sin calcular (nunca $0). '
    +'Semáforo: lila estimado · verde enviado · rojo sin conexión al SII · gris no incluido en el plan. El F29 vence el día 20 del mes siguiente (si cae fin de semana, el lunes; los feriados no se consideran).</p>';
  else h+='<p class="nota">📍 Así vamos · IVA del mes = débito − crédito − remanente del mes anterior, con lo registrado al último guardado del Pre-IVA (sin proyectar). El estimado a fin de mes es una proyección lineal y puede cambiar. F29 estimado = el que calculó y guardó el Pre-IVA (proyectado al cierre, con lo editado en "Editar reporte"). PPM = el del Pre-IVA. '
    +'"No disponible" nunca se asume en $0. Semáforo: rojo pendiente · ámbar borrador sin enviar · verde enviado · gris no incluido en el plan. El F29 vence el día 20 del mes siguiente (si cae fin de semana, el lunes; los feriados no se consideran).</p>';
  app(h);
  if(enBusqueda){var b=$('pvBuscar');if(b){b.focus();try{b.setSelectionRange(pos,pos);}catch(e){}}}
}
function montoCol(v,ndTxt,signo){
  if(v==null)return '<span class="nd">'+esc(ndTxt||'No disponible')+'</span>';
  if(signo&&v<0)return '<small class="t-verde">Remanente a favor</small><b class="t-verde">'+clpT(-v)+'</b>';
  if(signo)return '<small>'+(v>0?'A pagar':'Sin saldo')+'</small><b>'+clpT(v)+'</b>';
  return '<b>'+clpT(v)+'</b>';
}
function filaHtml(f){
  var e=EST[f.estado], h=f.h;
  var guard;
  if(f.estado==='ENVIADO')guard='<span class="pvc-fecha">Enviado el '+esc(fFechaHora(h.fecha_envio))+'</span><small>'+(h.enviado_por?'por '+esc(h.enviado_por):'quién lo envió: no registrado')+'</small>';
  else if(f.estado==='BORRADOR')guard='<span class="pvc-fecha">Borrador guardado</span><small>fecha y autor del borrador: no se registran aún</small>';
  else if(f.estado==='CALCULADO')guard='<span class="pvc-fecha">Calculado por el sistema'+(h.calculado_at?' el '+esc(fFechaHora(h.calculado_at)):'')+'</span><small>nadie lo ha revisado todavía</small>';
  else if(f.estado==='ACUSE')guard='<span class="pvc-fecha">Calculado con las compras aceptadas'+(h.calculado_at?' ('+esc(fFechaHora(h.calculado_at))+')':'')+'</span><small>hay facturas en plazo de reclamo: el monto puede cambiar</small>';
  else if(f.estado==='NO_INCLUIDO')guard='<span class="nd">No corresponde según el plan</span>';
  else if(f.estado==='SIN_CONFIRMAR')guard='<span class="nd">No se pudo leer</span>';
  else if(f.estado==='VIVO')guard=f.v.hayDatos?'<span class="pvc-fecha">Estimado al '+esc(f.v.datosAlTxt||'—')+'</span><small>Cartapra · sin revisión del asesor</small>'
    :'<span class="pvc-fecha">Conectado al SII</span><small>Cartapra aún no trae compras ni ventas de este mes</small>';
  else if(f.estado==='SIN_CONEXION')guard='<span class="nd">Sin conexión al SII</span><small>no está conectada en Cartapra</small>';
  else guard='<span class="nd">Sin Pre-IVA este mes</span>';
  if(f.v&&f.estado==='ENVIADO'&&f.v.hayDatos)guard+='<small>estimado vivo al '+esc(f.v.datosAlTxt||'—')+'</small>';
  if(f.v)return filaHtmlVivo(f,e,guard);
  var sinFila=!h?(f.estado==='SIN_CONFIRMAR'?'No disponible':'—'):null;
  var enCurso=S.per===perHoy();
  var iva=f.exenta?'<span class="nd">No aplica</span>':sinFila?'<span class="nd">'+sinFila+'</span>':montoCol(f.iva,f.sinLibros?'Sin libros cargados':'No disponible',true)
    +(enCurso?(f.ivaEst!=null?'<small class="pvc-ref">estimado a fin de mes '+clpT(f.ivaEst)+'</small>':''):(f.iva!=null?'<small class="pvc-ref">mes cerrado · valor registrado</small>':''));
  var ppm=sinFila?'<span class="nd">'+sinFila+'</span>':montoCol(f.ppm,f.sinTasa?'Sin tasa PPM':'No disponible',false);
  if(!sinFila&&enCurso&&f.ppm!=null)ppm+='<small class="pvc-ref">estimado a fin de mes</small>';   // el PPM guardado es el proyectado
  var f29=sinFila?'<span class="nd">'+sinFila+'</span>':montoCol(f.f29,f.sinLibros?'Sin libros cargados':'No disponible',false);
  // Fuente del dato + última consulta al SII + facturas recibidas (acuse). Hoy: "Manual" y facturas en blanco.
  var fuente=f.auto?'<span class="estado cel pvc-chip">SII automático'+(h.calculado_at?' (RCV del '+esc(fCorta(h.calculado_at))+')':'')+'</span>':(h?'<span class="estado gris pvc-chip">Manual</span>':'<span class="nd">—</span>');
  var r=f.rcv;
  fuente+=r&&r.ultima?'<small>Última consulta al SII: '+esc(fFechaHora(r.ultima.finalizado_at))+(r.ultima.estado==='completado'?'':' (con error)')+'</small>':'<small>Sin consultas al SII este mes</small>';
  fuente+=f.fact?'<small class="pvc-fact">Facturas recibidas: <b>'+entero(f.fact.ok||0)+'</b> aceptadas · <b>'+entero(f.fact.plazo||0)+'</b> en plazo de reclamo'+(f.fact.plazo>0&&f.fact.vence?' (vence '+esc(String(f.fact.vence).slice(8,10)+'-'+String(f.fact.vence).slice(5,7))+')':'')+' · <b>'+entero(f.fact.rec||0)+'</b> reclamadas</small>'
    :'<small class="pvc-fact nd">Facturas recibidas: — (con la conexión al SII)</small>';
  var url='index.html?cliente='+encodeURIComponent(String(f.id))+'&periodo='+encodeURIComponent(S.per);
  var bot='<a class="btn chico'+(f.estado==='NO_INCLUIDO'?' sec':'')+'" href="'+esc(url)+'" aria-label="Abrir el Pre-IVA de '+esc(f.nombre)+' ('+esc(perTxt(S.per))+')">'+I('flecha-der')+(f.estado==='NO_INCLUIDO'?'Abrir igual':'Abrir Pre-IVA')+'</a>'
    +'<button type="button" class="btn sec chico pvc-sii-btn" disabled aria-disabled="true" aria-describedby="pvNotaSii" title="'+esc(NOTA_SII)+'">'+I('recargar','ic-cel')+'Actualizar desde el SII</button>';
  return '<tr class="pvc-fila p-'+e[0]+'">'
    +'<td data-l="Cliente"><div class="pvc-cli"><span class="pvc-sem '+e[0]+'"><i aria-hidden="true"></i>'+esc(e[1])+'</span><b>'+esc(f.nombre)+'</b>'
      +'<small>'+esc([f.rut,f.planNombre].filter(Boolean).join(' · '))+'</small>'
      +(f.motivos.length?'<small class="pvc-mot">'+esc(f.motivos.join(' · '))+'</small>':'')
      +f.chips.map(function(c){return '<span class="estado '+c[0]+' pvc-chip">'+esc(c[1])+'</span>';}).join('')+'</div></td>'
    +'<td data-l="Último guardado"><div class="pvc-col">'+guard+'</div></td>'
    +'<td data-l="IVA del mes" class="num"><div class="pvc-col der">'+iva+'</div></td>'
    +'<td data-l="PPM del mes" class="num"><div class="pvc-col der">'+ppm+'</div></td>'
    +'<td data-l="F29 estimado" class="num"><div class="pvc-col der">'+f29+'</div></td>'
    +(conPagar()?'<td data-l="IVA a pagar" class="num pvc-pagar"><div class="pvc-col der">'+celdaPagar(f)+'</div></td>':'')
    +'<td data-l="Responsable">'+window.GEquipo.celda(f.resp)+'</td>'
    +'<td class="pvc-accs"><div class="pvc-accs-in">'+bot+'</div></td></tr>';
}

/* Fila con el Pre-IVA vivo (27-11): montos desde Cartapra; sin botón de sincronización (se actualiza solo) */
function filaHtmlVivo(f,e,guard){
  var v=f.v, enCurso=S.per===perHoy(), sinDato=!(v.conectado&&v.hayDatos), ndTxt=v.conectado?'Sin datos del mes':'Sin conexión';
  var ref='<small class="pvc-ref">'+(enCurso?'estimado a la fecha':'estimado con el RCV del mes')+'</small>';
  var iva=f.exenta?'<span class="nd">No aplica</span>':sinDato?'<span class="nd">'+ndTxt+'</span>'
    :montoCol(f.iva,f.remFalta?'Falta remanente':'No disponible',true)+(f.remFalta?'<small class="pvc-ref">'+esc(f.remFalta)+'</small>':ref);
  var ppm=sinDato?'<span class="nd">'+ndTxt+'</span>':montoCol(f.ppm,f.sinTasa?'Sin tasa PPM':'No disponible',false)+(f.ppm!=null&&v.ppmTasa!=null?'<small class="pvc-ref">tasa '+esc(String(v.ppmTasa).replace('.',','))+' %'+(v.ppmTasaFuente==='ficha'?' (ficha)':'')+'</small>':'');
  var f29=sinDato?'<span class="nd">'+ndTxt+'</span>':montoCol(f.f29,f.remFalta?'Falta remanente':'No disponible',false)+(f.f29!=null?'<small class="pvc-ref">Estimado</small>':'');
  if(v.f29Declarado&&v.f29Declarado.montos&&v.f29Declarado.total!=null)f29+='<small class="pvc-ref">F29 presentado en el SII: '+clpT(v.f29Declarado.total)+'</small>';
  else if(v.f29Declarado)f29+='<small class="pvc-ref">F29 ya presentado (folio '+esc(v.f29Declarado.folio)+')</small>';
  if(!sinDato)f29+=flechaMes(f);   // 05-12: ▲/▼ % vs el F29 del mes anterior (como en la bolsa)
  if(f.h&&f.h.fecha_envio&&f.f29Guardado!=null&&f.f29!=null&&Math.round(f.f29Guardado)!==Math.round(f.f29))f29+='<small class="pvc-ref">enviado al cliente: '+clpT(f.f29Guardado)+'</small>';
  var fuente=v.conectado?'<span class="estado cel pvc-chip">SII · Cartapra</span>'+(v.sincronizadoTxt?'<small>Sincronizado: '+esc(v.sincronizadoTxt)+'</small>':'<small>Aún sin sincronizar este mes</small>')
    :'<span class="estado gris pvc-chip">Sin conexión</span><small>Conéctala en Cartapra</small>';
  if(v.hayDatos){
    fuente+='<small class="pvc-fact">Facturas recibidas: <b>'+entero(v.docsCompras||0)+'</b> registradas · <b>'+entero(v.pendientes.n)+'</b> pendientes'+(v.pendientes.n>0?' (IVA '+clpT(v.pendientes.iva)+')':'')+' · <b>'+entero(v.reclamadas.n)+'</b> reclamadas</small>'
      +'<small class="pvc-fact">Ventas: <b>'+entero(v.docsVentas||0)+'</b> documentos</small>';
    if(!v.coberturaCompleta)fuente+='<small class="pvc-fact">el SII aún no entrega completo este mes</small>';
  }
  var url='index.html?cliente='+encodeURIComponent(String(f.id))+'&periodo='+encodeURIComponent(S.per);
  var bot='<a class="btn chico'+(f.estado==='NO_INCLUIDO'?' sec':'')+'" href="'+esc(url)+'" aria-label="Abrir el Pre-IVA de '+esc(f.nombre)+' ('+esc(perTxt(S.per))+')">'+I('flecha-der')+(f.estado==='NO_INCLUIDO'?'Abrir igual':'Abrir Pre-IVA')+'</a>';
  return '<tr class="pvc-fila p-'+e[0]+'">'
    +'<td data-l="Cliente"><div class="pvc-cli"><span class="pvc-sem '+e[0]+'"><i aria-hidden="true"></i>'+esc(e[1])+'</span><b>'+esc(f.nombre)+'</b>'
      +'<small>'+esc([f.rut,f.planNombre].filter(Boolean).join(' · '))+'</small>'
      +(f.motivos.length?'<small class="pvc-mot">'+esc(f.motivos.join(' · '))+'</small>':'')
      +f.chips.map(function(c){return '<span class="estado '+c[0]+' pvc-chip">'+esc(c[1])+'</span>';}).join('')+'</div></td>'
    +'<td data-l="Estado del cálculo"><div class="pvc-col">'+guard+'</div></td>'
    +'<td data-l="IVA del mes" class="num"><div class="pvc-col der">'+iva+'</div></td>'
    +'<td data-l="PPM del mes" class="num"><div class="pvc-col der">'+ppm+'</div></td>'
    +'<td data-l="F29 estimado" class="num"><div class="pvc-col der">'+f29+'</div></td>'
    +(conPagar()?'<td data-l="IVA a pagar" class="num pvc-pagar"><div class="pvc-col der">'+celdaPagar(f)+'</div></td>':'')
    +'<td data-l="Responsable">'+window.GEquipo.celda(f.resp)+'</td>'
    +'<td class="pvc-accs"><div class="pvc-accs-in">'+bot+'</div></td></tr>';
}

/* ── Descargar cartera: se arma en el navegador (CSV con ; y BOM para Excel en español). No se sube nada. ── */
function csvCelda(x){if(x==null)return '';if(typeof x==='number')return String(Math.round(x));var s=String(x);if(/^[=+\-@\t\r]/.test(s))s="'"+s;return /[;"\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;}
function descargarCsv(){
  var fs=visibles(filas()), hoy=new Date().toISOString().slice(0,10);
  var cab=['Estado','Motivo','Cliente','RUT','Plan','Responsable','Mes','Fuente','Fecha de envío','Enviado por','Débito IVA registrado','Crédito IVA registrado','Remanente mes anterior','IVA del mes a pagar','Remanente a favor','PPM del mes','F29 estimado'];
  var L=[cab.map(csvCelda).join(';')];
  if(vivoOk()){
    L=[['Estado','Motivo','Cliente','RUT','Plan','Responsable','Mes','Fuente','Datos del SII al','Fecha de envío','Enviado por','Débito IVA (SII)','Crédito IVA (SII)','Remanente mes anterior','IVA del mes a pagar','Remanente a favor','PPM del mes','F29 estimado','Compras pendientes','IVA compras pendientes'].map(csvCelda).join(';')];
    fs.forEach(function(f){
      var v=f.v, h=f.h, d=v&&v.conectado&&v.hayDatos, nd=function(x){return d?(x==null?'No disponible':x):'';};
      L.push([EST[f.estado][1],f.motivos.concat(f.chips.map(function(c){return c[1];})).join(' · '),f.nombre,f.rut,f.planNombre||f.plan,f.resp||'Sin asignar',S.per,
        v?(v.conectado?'SII · Cartapra (estimado)':'Sin conexión al SII'):(h?'Guardado en Gestoor':''),v&&v.datosAlTxt||'',h&&h.fecha_envio?fFechaHora(h.fecha_envio):'',h&&h.enviado_por||'',
        f.exenta?'No aplica':nd(v&&v.debito),f.exenta?'No aplica':nd(v&&v.credito),f.exenta?'No aplica':(d?(v.remanente==null?'Falta: '+(f.remFalta||''):v.remanente):''),
        f.exenta?'No aplica':(d?(f.iva==null?'No disponible':(f.iva>0?f.iva:0)):''),f.exenta?'No aplica':(d?(f.iva==null?'No disponible':(f.iva<0?-f.iva:0)):''),
        nd(f.ppm),nd(f.f29),d?v.pendientes.n:'',d?v.pendientes.iva:''].map(csvCelda).join(';'));
    });
  }
  else fs.forEach(function(f){
    var h=f.h, nd=function(v){return h?(v==null?'No disponible':v):'';};
    L.push([EST[f.estado][1],f.motivos.concat(f.chips.map(function(c){return c[1];})).join(' · '),f.nombre,f.rut,f.planNombre||f.plan,f.resp||'Sin asignar',S.per,h?(f.auto?'SII automático':'Manual'):'',
      h&&h.fecha_envio?fFechaHora(h.fecha_envio):'',h&&h.enviado_por||'',
      f.exenta?'No aplica':h?(f.sinLibros?'Sin libros cargados':nd(num(h.debito_iva))):'',f.exenta?'No aplica':h?(f.sinLibros?'Sin libros cargados':nd(num(h.credito_iva))):'',f.exenta?'No aplica':h?nd(num(h.remanente)):'',
      f.exenta?'No aplica':h?(f.iva==null?'No disponible':(f.iva>0?f.iva:0)):'',f.exenta?'No aplica':h?(f.iva==null?'No disponible':(f.iva<0?-f.iva:0)):'',
      h?nd(f.ppm):'',h?nd(f.f29):''].map(csvCelda).join(';'));
  });
  var blob=new Blob(['﻿'+L.join('\r\n')],{type:'text/csv;charset=utf-8'}), url=URL.createObjectURL(blob), a=document.createElement('a');
  a.href=url;a.download='PreIVA_cartera_'+S.per+'_'+hoy+'.csv';document.body.appendChild(a);a.click();
  setTimeout(function(){URL.revokeObjectURL(url);a.remove();},500);
  toast(I('check','ic-ver')+' Cartera descargada ('+fs.length+' cliente'+(fs.length===1?'':'s')+', con los filtros actuales).');
}

/* ── Eventos ── */
document.addEventListener('click',function(e){
  var fl=e.target.closest('[data-filtro]');if(fl){S.filtro=fl.getAttribute('data-filtro');render();return;}
  var mi=e.target.closest('[data-mis]');if(mi){S.mis=mi.getAttribute('data-mis')==='1';render();return;}
  var rp=e.target.closest('[data-resp]');if(rp){S.resp=window.GEquipo.valida(rp.getAttribute('data-resp'));render();return;}
  var a=e.target.closest('[data-act]');if(!a)return;
  var act=a.getAttribute('data-act');
  if(act==='recargar')iniciar();
  else if(act==='recargar-mes')cargarMes();
  else if(act==='csv')descargarCsv();
});
document.addEventListener('change',function(e){
  if(e.target.id==='pvMes'){var p=e.target.value;if(RE_PER.test(p)&&p!==S.per){S.per=p;cargarMes();}}
  else if(e.target.id==='pvOrden'){S.orden=e.target.value;render();}
  else if(e.target.classList&&e.target.classList.contains('geq-sel-in')){S.resp=window.GEquipo.valida(e.target.value);render();}
});
document.addEventListener('input',function(e){if(e.target.id==='pvBuscar'){S.q=e.target.value;render();}});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',iniciar);else iniciar();
})();
