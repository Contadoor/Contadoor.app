/* ============================================================
   facturacion/facturacion.js — Pantalla "Facturación" de Gestoor (F1b)
   Lee el motor SQL F1a (facturacion_lotes, facturacion, facturacion_adicionales,
   facturacion_eventos, facturacion_historial) y llama SOLO sus RPC reales:
     facturacion_yo · facturacion_lote_preparar · facturacion_adicional_agregar ·
     facturacion_adicional_eliminar · facturacion_trabajadores_registrar ·
     facturacion_lote_enviar_revision · facturacion_lote_aprobar ·
     facturacion_lote_devolver · facturacion_lote_anular
   La emisión (reclamar/resultado/conciliar/correo) es de F1c/F1d: aquí "Emitir"
   queda siempre deshabilitado. En pantalla se dice "grupo" (en el motor: lote).
   [F1a-DOC/CORREO] Con el grupo emitido: Ver PDF/XML oficiales, estado SII y correo de
   aviso al cliente, todo por la Edge facturacion-emitir (nunca reemite). Si existe un grupo
   REAL (PRODUCCION) del período se muestra primero, con selector Real / Prueba.
   Modo demostración: ver demo-datos.js (solo ?demo=1 en localhost).
   ============================================================ */
(function(){
'use strict';
var DEMO=window.FX_DEMO===true&&!!window.FX_DEMO_API;
var MODO='PRODUCCION';   // FACT-REAL-SIMPLE (02-12): todo se factura por Gestoor. Flujo: el facturador prepara → envía a aprobación → el Master
// aprueba → el facturador emite al SII. Los grupos de PRUEBA antiguos ya no se muestran (quedan en la base, solo historia).
// FACT-VER-REAL (13-11): la vista del grupo mensual también MUESTRA el grupo REAL (PRODUCCION) del período, en SOLO LECTURA.
// Preparar/recalcular/enviar/aprobar/devolver/anular/editar siguen solo para el grupo de PRUEBA (MODO). Fail-closed: cualquier
// grupo cuyo modo no sea exactamente MODO se trata como de solo lectura.

/* ── Íconos (trazos Lucide, mismos que gestoor-menu.js) ── */
var P={
 clientes:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
 aprobar:'<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
 calc:'<rect width="16" height="20" x="4" y="2" rx="2"/><path d="M8 6h8"/><path d="M16 14v4"/><path d="M16 10h.01"/><path d="M12 10h.01"/><path d="M8 10h.01"/><path d="M12 14h.01"/><path d="M8 14h.01"/>',
 factura:'<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M8 7h8"/><path d="M8 11h8"/><path d="M8 15h5"/>',
 grafico:'<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="m19 9-5 5-4-4-3 3"/>',
 lista:'<path d="M11 12H3"/><path d="M16 6H3"/><path d="M16 18H3"/><path d="M18 9v6"/><path d="M21 12h-6"/>',
 correo:'<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
 calendario:'<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
 personas:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
 enviar:'<path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/>',
 ver:'<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
 check:'<path d="M20 6 9 17l-5-5"/>',
 reloj:'<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
 alerta:'<circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
 lapiz:'<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/>',
 candado:'<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
 repetir:'<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
 devolver:'<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
 basura:'<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
 mas:'<path d="M5 12h14"/><path d="M12 5v14"/>',
 cerrar:'<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
 escudo:'<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
 probeta:'<path d="M14.5 2v17.5c0 1.4-1.1 2.5-2.5 2.5s-2.5-1.1-2.5-2.5V2"/><path d="M8.5 2h7"/><path d="M14.5 16h-5"/>',
 pausa:'<circle cx="12" cy="12" r="10"/><path d="M10 15V9"/><path d="M14 15V9"/>',
 buscar:'<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
 regalo:'<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
 edificio:'<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4"/><path d="M10 10h4"/><path d="M10 14h4"/>',
 transferir:'<path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/>',
 subir:'<path d="m18 15-6-6-6 6"/>',
 bajar:'<path d="m6 9 6 6 6-6"/>',
 pdf:'<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 13H8"/><path d="M16 17H8"/><path d="M16 13h-2"/>',
 sii:'<path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z"/><path d="m9 12 2 2 4-4"/><path d="M12 6v1"/>'
};
function ic(n){return P[n]?'<svg class="g-ic" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+P[n]+'</svg>':'';}
function I(n,c){return '<i class="ic '+(c||'')+'">'+ic(n)+'</i>';}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function clp(n){n=Number(n)||0;var s=Math.round(Math.abs(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g,'.');return (n<0?'−':'')+'$'+s;}
function sig(n){return n>0?'+'+clp(n):(n<0?clp(n):'$0');}
function ufFmt(n){var p=(Number(n)||0).toFixed(2).split('.');return p[0].replace(/\B(?=(\d{3})+(?!\d))/g,'.')+','+p[1];}
function dec(n){return String(+(+n).toFixed(6)).replace('.',',');}
function fFecha(iso){if(!iso)return '—';var p=String(iso).slice(0,10).split('-');return p[2]+'-'+p[1]+'-'+p[0];}
function fHora(iso){if(!iso)return '';var d=new Date(iso);if(isNaN(d))return '';function z(n){return (n<10?'0':'')+n;}return z(d.getDate())+'-'+z(d.getMonth()+1)+'-'+d.getFullYear()+' · '+z(d.getHours())+':'+z(d.getMinutes());}
var MESES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
function mesTxt(per,cap){if(!per)return '';var m=MESES[+per.slice(5,7)-1]+' '+per.slice(0,4);return cap?m.charAt(0).toUpperCase()+m.slice(1):m;}
function rutN(r){return String(r||'').replace(/\./g,'').toUpperCase();}
window.FX_UTIL={ic:ic,I:I,esc:esc,clp:clp,sig:sig,ufFmt:ufFmt,dec:dec,fFecha:fFecha};

/* ── Acceso a datos: real (supabase.js) o demostración local ── */
function errMotor(status,texto){
  var j=null;try{j=JSON.parse(texto);}catch(e){}
  var e=new Error((j&&j.message)||texto||('HTTP '+status));
  e.fx={code:j&&j.code,message:(j&&j.message)||texto||'',status:status};
  return e;
}
var API=DEMO?window.FX_DEMO_API:{
  get:function(path){return sbGet(path);},   // sbGet: JWT del usuario, nunca la clave anon como Bearer
  rpc:function(fn,args){
    return sbFetch('rpc/'+fn,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(args||{})})
      .then(function(r){if(!r.ok)return r.text().then(function(t){throw errMotor(r.status,t);});return r.status===204?null:r.json();});
  }
};

/* ── Errores del motor → mensajes claros en español ── */
var ERRORES={
  SIN_SESION:'Tu sesión no está activa. Vuelve a ingresar a Gestoor.',
  SOLO_FACTURADOR:'Esta acción la hace solo el facturador (rol Pagos o módulo Facturación habilitado en Administración).',
  SOLO_MASTER:'Esta acción la hace solo el Master.',
  PERIODO_INVALIDO:'El período elegido no es válido.',
  TIPO_INVALIDO:'El grupo elegido no es válido (FIJO o VARIABLE).',
  MODO_INVALIDO:'El modo no es válido.',
  UF_NO_DISPONIBLE:'El período contable no está abierto en Panel de Control con la UF del día 1 del mes siguiente. Ábrelo allí y vuelve a intentar.',
  LOTE_NO_EDITABLE:'El grupo ya no se puede modificar: solo se edita en Borrador o Devuelto. Recarga para ver su estado actual.',
  LINEA_NO_EDITABLE:'Esta línea ya no se puede modificar en su estado actual.',
  LOTE_NO_EXISTE:'El grupo ya no existe. Recarga la pantalla.',
  LINEA_NO_EXISTE:'La línea ya no existe. Recarga la pantalla.',
  ADICIONAL_NO_EXISTE:'Ese adicional ya fue eliminado. Recarga la pantalla.',
  GLOSA_INVALIDA:'La glosa del adicional debe tener entre 3 y 80 caracteres.',
  MONTO_INVALIDO:'El monto debe ser en pesos enteros y mayor a $0.',
  NO_APLICA:'Los trabajadores solo se ingresan en el grupo VARIABLE.',
  CANTIDAD_INVALIDA:'La cantidad de trabajadores no es válida.',
  NOTA_OBLIGATORIA:'La nota es obligatoria: indica de dónde sale la cantidad (mínimo 5 caracteres).',
  REPORTE_FINALIZADO_EXISTE:'Este cliente ya tiene el reporte de remuneraciones del mes finalizado: manda esa cantidad, no se ingresa a mano. Usa "Recalcular grupo".',
  LOTE_BLOQUEADO:'El grupo está bloqueado por empresas con un tratamiento de facturación inválido (por ejemplo, "a través de" sin empresa relacionada o con la relacionada inactiva). Corrígelo en la ficha de Clientes y recalcula.',
  SIN_LINEAS_LISTAS:'No hay clientes listos para facturar en este grupo. Resuelve las líneas pendientes y recalcula.',
  LOTE_NO_EN_REVISION:'El grupo ya no está en revisión (otra persona pudo actuar). Recarga la pantalla.',
  HUELLA_NO_COINCIDE:'El grupo cambió desde que lo abriste: no es lo que revisaste. Recarga la pantalla y revísalo de nuevo antes de aprobar.',
  COMENTARIO_OBLIGATORIO:'El comentario es obligatorio: explica qué corregir (mínimo 5 caracteres).',
  MOTIVO_OBLIGATORIO:'El motivo es obligatorio (mínimo 10 caracteres).',
  LOTE_ANULADO:'El grupo ya está anulado.',
  LOTE_CON_EMISIONES:'No se puede anular: hay facturas emitidas, en emisión o por conciliar.',
  REDONDEO_INCONSISTENTE:'El motor detectó un problema de redondeo en una línea y no guardó nada. Avisa a soporte con el nombre del cliente.',
  DETALLE_NO_CUADRA:'El detalle de la factura no cuadra con el total y el motor no guardó nada. Avisa a soporte.'
};
function mensajeError(e){
  var fx=e&&e.fx||{}, m=fx.message||(e&&e.message)||'';
  if(e&&e.message==='GESTOOR_NO_SESSION')return ERRORES.SIN_SESION;
  var code=(m.match(/^([A-Z_]{4,}):?/)||[])[1];
  if(code&&ERRORES[code]){
    var extra='';
    if(code==='UF_NO_DISPONIBLE'||code==='LOTE_NO_EDITABLE'||code==='LINEA_NO_EDITABLE'||code==='LOTE_NO_EN_REVISION'){var d=m.split(':').slice(1).join(':').trim().replace(/\blote\b/g,'grupo').replace(/\bBORRADOR\b/,'Borrador').replace(/\bDEVUELTO\b/,'Devuelto').replace(/\bEN_REVISION\b/,'En revisión').replace(/\bAPROBADO\b/,'Aprobado').replace(/\bANULADO\b/,'Anulado');if(d)extra=' (Detalle del motor: '+d+')';}
    if(code==='LOTE_BLOQUEADO'){try{var b=JSON.parse(m.slice(m.indexOf('[')));extra=' Empresas: '+b.map(function(x){return x.rut+' ('+({SIN_PAGADOR:'sin empresa relacionada',PAGADOR_INACTIVO:'relacionada inactiva',PAGADOR_NO_NORMAL:'relacionada no factura normal'}[x.motivo]||x.motivo)+')';}).join(', ')+'.';}catch(x){}}
    return ERRORES[code]+extra;
  }
  if(fx.code==='23505')return 'Ya existe un grupo vigente para ese período y tipo. Recarga la pantalla.';
  if(fx.code==='42501'||fx.status===401||fx.status===403)return 'No tienes permiso para esta acción. Si crees que es un error, pídele al Master que revise tu acceso en Administración.';
  if(/Failed to fetch|NetworkError/i.test(m))return 'No hay conexión con el servidor. Revisa internet y vuelve a intentar.';
  return 'El motor rechazó la acción: '+(m||'error desconocido')+'. No se guardó nada.';
}

/* ── Estado de la pantalla ── */
var S={sii:{},par:null,previa:null,docsAviso:null,yo:null,periodos:[],periodo:null,vista:'FIJO',verModo:null,hayReal:false,hayPrueba:false,lote:null,lineas:[],adic:{},eventos:[],anterior:{},tab:'lineas',filtro:false,sel:null,dtab:'glosa',ocupado:false,cargando:true};
var $=function(id){return document.getElementById(id);};

var EST_LOTE={
 BORRADOR:['Borrador','fx-est gris','El facturador está preparando el grupo.'],
 DEVUELTO:['Devuelto','fx-est amb','El Master lo devolvió con un comentario. El facturador corrige y reenvía.'],
 EN_REVISION:['En espera de aprobación','fx-est cel','Esperando que el Master apruebe o devuelva.'],
 APROBADO:['Aprobado · listo para emitir','fx-est ver','Aprobado por el Master. El facturador ya puede emitir al SII.'],
 EMITIENDO:['Emitiendo','fx-est cel','Hay facturas en emisión.'],
 EMITIDO:['Emitido','fx-est ver','Todas las facturas aprobadas fueron emitidas.'],
 EMITIDO_PARCIAL:['Emitido parcial','fx-est ama','Hay líneas emitidas y otras con error o por conciliar.'],
 ANULADO:['Anulado','fx-est roj','El Master anuló el grupo.']
};
var EST_LINEA={BORRADOR:['No lista','fx-est amb'],LISTA:['Lista','fx-est ver'],EMITIENDO:['Emitiendo','fx-est cel'],INCIERTO:['Incierta','fx-est ama'],EMITIDA:['Emitida','fx-est ver'],ERROR:['Error','fx-est roj'],EXCLUIDA:['Excluida','fx-est gris'],ANULADA:['Anulada','fx-est roj']};
var ALERTA={
 CLIENTE_NUEVO:['Cliente nuevo','c-nuevo','No tuvo factura el mes anterior.'],
 CLIENTE_FALTA:['Cliente que falta','c-falta','Se facturó el mes anterior y hoy no está listo o no está activo.'],
 CAMBIO_FICHA:['Cambio de ficha','c-ficha','Plan, monto base o valor por trabajador distintos al mes anterior.'],
 TRABAJADORES_BAJAN:['Bajan trabajadores','c-bajan','Bajan 2 o más, o un 30 % o más: posible omisión.'],
 VARIACION_ALTA:['Diferencia > $1.000','c-var','Diferencia sin explicar por UF, trabajadores ni adicionales, mayor al umbral.'],
 DATO_MANUAL:['Dato manual','c-manual','Trabajadores ingresados a mano (sin reporte finalizado).'],
 ADICIONAL:['Adicional del mes','c-adic','La línea tiene cobros adicionales ingresados este mes.'],
 CUBRE:['Paga por otra','c-cubre','Esta empresa paga también por otra (empresa relacionada o cortesía).']
};
var MOTIVO={
 'FICHA_INCOMPLETA:razon_social':'Ficha incompleta: falta la razón social','FICHA_INCOMPLETA:giro':'Ficha incompleta: falta el giro',
 'FICHA_INCOMPLETA:direccion':'Ficha incompleta: falta la dirección','FICHA_INCOMPLETA:comuna':'Ficha incompleta: falta la comuna',
 'FICHA_INCOMPLETA:email':'Ficha incompleta: falta el correo','FICHA_INCOMPLETA:email_invalido':'Ficha incompleta: el correo no es válido',
 'FICHA_INCOMPLETA:monto_base':'Ficha incompleta: falta el monto del plan','FICHA_INCOMPLETA:moneda_plan':'Ficha incompleta: falta la moneda del plan',
 'FICHA_INCOMPLETA:moneda_variable':'Ficha incompleta: falta la moneda del valor por trabajador',
 SIN_TRABAJADORES:'Sin trabajadores del mes: no hay reporte finalizado ni dato manual',
 GATE_REPORTES_PENDIENTES:'Reportes del mes pendientes (modo estricto)',TOTAL_CERO:'El total queda en $0'
};
function motivoTxt(m){return MOTIVO[m]||m;}

/* ── Roles ── */
function esFact(){return !!(S.yo&&S.yo.puede_preparar);}
function esMaster(){return !!(S.yo&&S.yo.puede_aprobar);}
function esReal(){return !!S.lote&&S.lote.modo!==MODO;}   // fail-closed: todo lo que no sea PRUEBA es solo lectura
function verReal(){return false;}   // FACT-REAL-SIMPLE: ya no hay selector Real / Prueba
function esProd(){return !!S.lote&&S.lote.modo==='PRODUCCION';}
function editable(){return !!S.lote&&!esReal()&&(S.lote.estado==='BORRADOR'||S.lote.estado==='DEVUELTO');}
function enEmision(){return !!S.lote&&['EMITIENDO','EMITIDO','EMITIDO_PARCIAL'].indexOf(S.lote.estado)>=0;}

/* ── Carga ── */
function iniciar(){
  pintarIconosEstaticos();
  // Enlace de los avisos (F1c-N): ?tab=adicional abre directo "Facturación adicional"; adicional-real.js ubica ?fa=<id>.
  try{if(new URLSearchParams(location.search).get('tab')==='adicional')S.vista='ADICIONAL';}catch(e){}
  if(DEMO){
    $('fxDemo').hidden=false;$('verComo').hidden=false;
    document.documentElement.classList.remove('auth-pending');
  }
  API.rpc('facturacion_yo',{}).then(function(yo){
    S.yo=yo||{};
    if(!S.yo.puede_leer){sinPermiso();return;}
    pintarQuien();cargarEmision();
    return API.get('periodos?select=periodo,uf&order=periodo.desc&limit=12').then(function(rows){
      S.periodos=(rows||[]).filter(function(r){return r&&r.periodo;});
      var sel=$('selPeriodo');
      sel.innerHTML=S.periodos.map(function(r){return '<option value="'+esc(r.periodo)+'">'+esc(mesTxt(r.periodo,true))+(r.uf?'':' · sin UF')+'</option>';}).join('')||'<option value="">Sin períodos abiertos</option>';
      S.periodo=S.periodos.length?S.periodos[0].periodo:null;
      sel.value=S.periodo||'';
      return cargar();
    });
  }).catch(function(e){
    var m=mensajeError(e);
    if(e&&e.fx&&(e.fx.code==='42501'||/SIN_SESION|SOLO_/.test(e.fx.message||'')))sinPermiso(m);
    else errorCarga(m);
  });
}
function sinPermiso(m){
  $('fxMain').innerHTML='<div class="g-card fx-aviso" style="margin:0">'+I('candado','placa ic-amb')+'<div><b>No tienes acceso a Facturación.</b><p>'+esc(m||'Facturación es para el facturador (rol Pagos o módulo Facturación habilitado en Administración) y el Master.')+' Si lo necesitas, pídeselo al Master.</p></div></div>';
}
function errorCarga(m){
  $('fxEstado').innerHTML='<div class="fx-aviso" style="background:rgba(224,122,110,.08);border-color:rgba(224,122,110,.4)">'+I('alerta','placa ic-roj')+'<div><b>No se pudo cargar Facturación.</b><p>'+esc(m)+'</p><p><button type="button" class="g-btn sm" data-act="recargar">'+I('repetir','ic-cel')+'Reintentar</button></p></div></div>';
}
function cargar(){
  S.cargando=true;S.sel=null;cerrarDrawer();
  if(!S.resumen||S.resumen.per!==S.periodo)cargarResumen();
  if(S.vista==='ADICIONAL'||S.vista==='HISTORIAL'){S.cargando=false;render();return Promise.resolve();}
  if(!S.periodo){S.lote=null;S.lineas=[];S.cargando=false;render();return Promise.resolve();}
  $('fxEstado').innerHTML='<p class="ninguna">Cargando el grupo '+esc(S.vista)+' de '+esc(mesTxt(S.periodo))+'…</p>';
  return API.get('facturacion_lotes?select=*&periodo=eq.'+encodeURIComponent(S.periodo)+'&tipo=eq.'+S.vista+'&modo=eq.'+MODO+'&order=id.desc&limit=20').then(function(lotes){
    lotes=lotes||[];
    var ls=lotes.filter(function(l){return l.modo===MODO;});   // fail-closed: solo grupos reales
    S.lote=ls.filter(function(l){return l.estado!=='ANULADO';})[0]||ls[0]||null;S.sii={};S.previa=null;S.docsAviso=null;
    if(!S.lote){S.lineas=[];S.adic={};S.eventos=[];S.anterior={};return;}
    var lid=S.lote.id;
    return Promise.all([
      API.get('facturacion?select=id,cliente_id,cliente_rut,razon_social,plan,moneda,monto_base,valor_por_trab,moneda_variable,trab_incluidos,n_trabajadores,origen_trabajadores,trab_manual_nota,adicionales_total,descuento,total_clp,estado,motivos,alertas,calculo,detalle,snapshot,of_folio,doc_estado,correo_estado,error,tipo_lote,modo,doc_error,correo_error,correo_intentos,correo_destino,correo_enviado_at,correo_reclamo_at,aprobada_at&lote_id=eq.'+lid+'&order=razon_social.asc'),
      API.get('facturacion_eventos?select=id,linea_id,tipo,actor,actor_usuario_id,detalle,creado_at&lote_id=eq.'+lid+'&order=creado_at.desc&limit=300'),
      cargarAnterior(S.lote)
    ]).then(function(r){
      S.lineas=r[0]||[];S.eventos=r[1]||[];S.anterior=r[2]||{};
      var ids=S.lineas.map(function(l){return l.id;});
      if(!ids.length){S.adic={};return;}
      return Promise.all([cargarDocs(ids),API.get('facturacion_adicionales?select=id,linea_id,glosa,detalle,monto,creado_at&linea_id=in.('+ids.join(',')+')&order=id.asc').then(function(ad){
        S.adic={};(ad||[]).forEach(function(a){(S.adic[a.linea_id]=S.adic[a.linea_id]||[]).push(a);});
      })]);
    });
  }).then(function(){S.cargando=false;$('fxEstado').innerHTML='';render();})
    .catch(function(e){S.cargando=false;errorCarga(mensajeError(e));});
}
/* ── RESUMEN DEL PERÍODO (18-11): la facturación TOTAL del período en una sola vista (FIJO + VARIABLE + adicionales),
   sin tener que cambiar de grupo. Solo lectura. Cuenta solo lo REAL (PRODUCCION): emitido y por emitir. Los adicionales
   del período son los reales con fecha de emisión en el mes siguiente al período (misma regla que la mensual). ── */
function mesSig(per){var y=+per.slice(0,4),m=+per.slice(5,7)+1;if(m>12){m=1;y++;}return y+'-'+(m<10?'0':'')+m;}
function mesAntP(per){var y=+per.slice(0,4),m=+per.slice(5,7)-1;if(m<1){m=12;y--;}return y+'-'+(m<10?'0':'')+m;}
function cargarResumen(){
  var per=S.periodo, box=$('fxResumen');
  if(!box)return Promise.resolve();
  if(!per){box.innerHTML='';return Promise.resolve();}
  var em=mesSig(per), desde=em+'-01', hasta=mesSig(em)+'-01', q=encodeURIComponent(per);
  return Promise.all([
    API.get('facturacion_lotes?select=tipo,modo,estado,totales&periodo=eq.'+q+'&estado=neq.ANULADO&order=id.desc&limit=20'),
    API.get('facturacion?select=tipo_lote,estado,total_clp&periodo=eq.'+q+'&modo=eq.PRODUCCION&limit=2000'),
    API.get('facturas_adicionales?select=estado,total&modo=eq.PRODUCCION&fecha_emision=gte.'+desde+'&fecha_emision=lt.'+hasta+'&limit=1000'),
    // FACT-REAL-SIMPLE: comparativo «Facturado vs mes anterior» (solo facturas reales EMITIDAS del período anterior + sus adicionales)
    API.get('facturacion?select=total_clp&periodo=eq.'+encodeURIComponent(mesAntP(per))+'&modo=eq.PRODUCCION&estado=eq.EMITIDA&limit=2000'),
    API.get('facturas_adicionales?select=total&modo=eq.PRODUCCION&estado=eq.EMITIDA&fecha_emision=gte.'+per+'-01&fecha_emision=lt.'+desde+'&limit=1000')
  ]).then(function(r){if(per!==S.periodo)return;
    var sum=function(a,k){return (a||[]).reduce(function(s,x){return s+(+x[k]||0);},0);};
    S.resumen={per:per,lotes:r[0]||[],lineas:r[1]||[],adic:r[2]||[],ant:{per:mesAntP(per),n:(r[3]||[]).length+(r[4]||[]).length,monto:sum(r[3],'total_clp')+sum(r[4],'total')}};renderResumen();})
    .catch(function(){if(per===S.periodo)box.innerHTML='';});
}
var FUERA={EXCLUIDA:1,ANULADA:1};
function resGrupo(tipo){
  var R=S.resumen, ls=R.lineas.filter(function(x){return x.tipo_lote===tipo;});
  var em=ls.filter(function(x){return x.estado==='EMITIDA';}), pe=ls.filter(function(x){return x.estado!=='EMITIDA'&&!FUERA[x.estado];});
  var suma=function(a){return a.reduce(function(s,x){return s+(+x.total_clp||0);},0);};
  var o={n:em.length,monto:suma(em),nPend:pe.length,pend:suma(pe),prep:null};
  if(!ls.length){var lp=R.lotes.filter(function(l){return l.tipo===tipo&&l.modo===MODO;})[0];if(lp)o.prep=+((lp.totales||{}).monto_listas)||0;}
  return o;
}
function cajaAnt(a,emitido,conPend){
  if(!a)return '';
  var mes=mesTxt(a.per), d=emitido-a.monto, d2=conPend-a.monto;
  var pct=function(x){return a.monto>0?' ('+(x>=0?'+':'−')+Math.abs(x*100/a.monto).toFixed(1).replace('.',',')+' %)':'';};
  var cls=function(x){return x>0?'sube':(x<0?'baja':'');};
  return '<div class="fx-res-caja comp"><span class="l">'+I('grafico','ic-cel')+'Vs '+esc(mes)+'</span><span class="v cifra">'+clp(a.monto)+'</span>'
    +'<span class="s">Facturado en '+esc(mes)+' ('+a.n+' factura'+(a.n===1?'':'s')+')</span>'
    +'<span class="s '+cls(d)+'">Emitido hoy: '+sig(d)+pct(d)+'</span>'
    +(conPend!==emitido?'<span class="s '+cls(d2)+'">Con lo pendiente: '+sig(d2)+pct(d2)+'</span>':'')+'</div>';
}
function renderResumen(){
  var R=S.resumen, box=$('fxResumen');if(!R||!box)return;
  var f=resGrupo('FIJO'), v=resGrupo('VARIABLE');
  var aEm=R.adic.filter(function(x){return x.estado==='EMITIDA';}), aPe=R.adic.filter(function(x){return x.estado!=='EMITIDA'&&x.estado!=='ANULADA';});
  var a={n:aEm.length,monto:aEm.reduce(function(s,x){return s+(+x.total||0);},0),nPend:aPe.length,pend:aPe.reduce(function(s,x){return s+(+x.total||0);},0),prep:null};
  var tot=f.monto+v.monto+a.monto, nTot=f.n+v.n+a.n, pend=f.pend+v.pend+a.pend, nPend=f.nPend+v.nPend+a.nPend;
  function sub(o){
    if(o.n||o.nPend)return (o.nPend?'<span class="s pend">'+I('reloj','ic-amb')+'Por emitir: '+o.nPend+' · '+clp(o.pend)+'</span>':'<span class="s ok">'+I('check','ic-ver')+'Todo emitido</span>');
    if(o.prep!=null)return '<span class="s">Preparado: '+clp(o.prep)+'</span>';
    return '<span class="s">Sin facturas reales</span>';
  }
  function caja(tipo,tit,icn,icc,o){
    return '<button type="button" class="fx-res-caja'+(S.vista===tipo?' on':'')+'" data-act="ir-vista" data-id="'+tipo+'" aria-pressed="'+(S.vista===tipo?'true':'false')+'">'
      +'<span class="l">'+I(icn,icc)+esc(tit)+'</span><span class="v cifra">'+clp(o.monto)+'</span>'
      +'<span class="s">'+o.n+' factura'+(o.n===1?'':'s')+' emitida'+(o.n===1?'':'s')+'</span>'+sub(o)+'</button>';
  }
  box.innerHTML='<div class="fx-res-h">'+I('grafico','ic-mor')+'<b>Facturación total · '+esc(mesTxt(R.per,true))+'</b><small>Solo facturas reales (SII). Haz clic en un grupo para ver su detalle.</small></div>'
    +'<div class="fx-res-grid">'
    +'<div class="fx-res-caja total"><span class="l">'+I('factura','ic-mor')+'Total emitido</span><span class="v cifra">'+clp(tot)+'</span>'
    +'<span class="s">'+nTot+' factura'+(nTot===1?'':'s')+'</span>'
    +(nPend?'<span class="s pend">'+I('reloj','ic-amb')+'Por emitir: '+nPend+' · '+clp(pend)+'</span><span class="s">Total con lo pendiente: <b>'+clp(tot+pend)+'</b></span>':'<span class="s ok">'+I('check','ic-ver')+'Nada pendiente</span>')+'</div>'
    +cajaAnt(R.ant,tot,tot+pend)
    +caja('FIJO','Grupo FIJO','calendario','ic-ver',f)
    +caja('VARIABLE','Grupo VARIABLE','personas','ic-cel',v)
    +caja('ADICIONAL','Adicionales','factura','ic-ama',a)
    +'</div>';
}
/* Estado real de la emisión: el aviso y la etiqueta "MODO PRUEBA" fijos quedaron desactualizados al abrir la emisión real (18-11). */
function cargarEmision(){
  if(DEMO)return;
  API.get('facturacion_parametros?select=produccion_habilitada&id=eq.1').then(function(r){
    if(!r||!r[0]||r[0].produccion_habilitada!==true)return;
    var b=$('fxBadgePrueba');if(b)b.hidden=true;
    var a=$('fxAvisoEmision');if(a){a.classList.add('ok');a.innerHTML=I('check','placa ic-ver')+'<div><b>Emisión real activa.</b><p>El facturador prepara el grupo → el Master lo aprueba → el facturador lo emite al SII con «Emitir al SII». Luego PDF y XML, estado SII y correo al cliente.</p></div>';}
  }).catch(function(){});
}
/* Total del mes anterior por RUT (misma fuente que usó el motor para el comparativo) */
function cargarAnterior(l){
  var a=l.totales&&l.totales.anterior;if(!a||!a.periodo)return Promise.resolve({});
  if(a.fuente==='GESTOOR')return API.get('facturacion?select=cliente_rut,total_clp,n_trabajadores&periodo=eq.'+a.periodo+'&modo=eq.PRODUCCION&estado=eq.EMITIDA').then(function(rows){
    var m={};(rows||[]).forEach(function(r){m[rutN(r.cliente_rut)]={total:+r.total_clp,n:r.n_trabajadores};});return m;});
  return API.get('facturacion_historial?select=cliente_rut,total,n_trabajadores,estatus&periodo=eq.'+a.periodo).then(function(rows){
    var m={};(rows||[]).forEach(function(r){if(String(r.estatus||'').toUpperCase().trim()!=='ACTIVO'||!(+r.total>0))return;var k=rutN(r.cliente_rut);if(!m[k]||+r.total>m[k].total)m[k]={total:+r.total,n:r.n_trabajadores};});return m;});
}

/* ── Presentación de alertas (decisión 2 de Luciano: con CAMBIO_FICHA no se muestra VARIACION_ALTA) ── */
function alertasVista(l){
  var a=(l.alertas||[]), cods=[], cubre=[];
  a.forEach(function(x){if(x.codigo==='CUBRE'){cubre.push(x);return;}if(cods.indexOf(x.codigo)<0)cods.push(x.codigo);});
  if(cods.indexOf('CAMBIO_FICHA')>=0)cods=cods.filter(function(c){return c!=='VARIACION_ALTA';});
  if(cubre.length)cods.push('CUBRE');
  return {cods:cods,cubre:cubre};
}
function chip(code,cubre){var a=ALERTA[code]||[code,'c-cubre',''];var extra=code==='CUBRE'&&cubre?' ('+cubre.length+')':'';
  var t=code+': '+a[2]+(code==='CUBRE'&&cubre?' '+cubre.map(function(x){return x.razon_social;}).join(', '):'');
  return '<span class="chip '+a[1]+'" title="'+esc(t)+'">'+esc(a[0])+extra+'</span>';}
function prevDe(l){return S.anterior[rutN(l.cliente_rut)]||null;}

/* ── Botones con explicación ── */
function btn(o){
  var b='<button type="button" class="g-btn '+(o.cls||'')+'"'+(o.ok&&!S.ocupado?'':' disabled')+' data-act="'+(o.act||'')+'"'+(o.id!=null?' data-id="'+o.id+'"':'')+'>'+(o.ic?I(o.ic,o.ok?o.icc:''):'')+esc(o.txt)+'</button>';
  return '<span class="tipw" tabindex="'+(o.ok?'-1':'0')+'" data-tip="'+esc(o.tip)+'">'+b+'</span>';
}

/* ── Render ── */
function render(){
  var ad=S.vista==='ADICIONAL', hi=S.vista==='HISTORIAL';
  $('vistaGrupo').hidden=ad||hi;$('vistaAdic').hidden=!ad;$('vistaHist').hidden=!hi;$('fxPeriodoBox').hidden=hi;
  $('tbSub').textContent=hi?'historial por cliente':(ad?'adicional':'mensual');
  document.querySelectorAll('[data-vista]').forEach(function(b){b.classList.toggle('on',b.getAttribute('data-vista')===S.vista);b.setAttribute('aria-pressed',b.getAttribute('data-vista')===S.vista?'true':'false');});
  if(S.resumen)renderResumen();
  document.body.classList.toggle('fx-ver-real',!ad&&!hi&&(verReal()||esReal()));
  if(hi){if(window.FX_HISTORIAL)window.FX_HISTORIAL.render({demo:DEMO});return;}
  if(ad){if(window.FX_ADICIONAL)window.FX_ADICIONAL.render({demo:DEMO,rol:esMaster()?'master':(esFact()?'facturador':'lectura'),periodo:S.periodo,uf:ufPeriodo()});return;}
  renderModo();renderHero();renderPasos();renderAcciones();renderDocs();renderTabla();renderAnalisis();renderNoFact();renderBitacora();
  if(S.sel)renderDrawer();
}
function ufPeriodo(){var r=S.periodos.filter(function(p){return p.periodo===S.periodo;})[0];return r&&r.uf?+r.uf:null;}
function renderHero(){
  var l=S.lote, per=S.periodo;
  if(!l){
    var uf=ufPeriodo();
    $('hero').innerHTML='<div class="hero-top"><div><small class="k">Período contable</small><h2>'+esc(mesTxt(per,true)||'Sin período')+' · <span>Grupo '+S.vista+'</span></h2>'
      +'<div class="meta"><span class="it">'+I('grafico','ic-cel')+(uf?'UF <b class="cifra">$'+ufFmt(uf)+'</b> (día 1 del mes siguiente)':'<b>Sin UF</b>: abre el período en Panel de Control')+'</span><span class="it">'+I('factura','ic-mor')+'Factura exenta <b>DTE 34</b></span></div></div>'
      +'<div class="estado-lote"><span class="fx-est gris grande">'+'Sin preparar'+'</span>'+etiquetaModo(null)+'</div></div>'
      +selectorModo()
      +'<div class="desfase">'+I('alerta','ic-cel')+'<span>'+(esFact()?'Aún no se prepara este grupo. Usa "Preparar grupo": el motor toma los clientes activos del grupo '+S.vista+' y calcula cada línea.':'Aún no se prepara este grupo. Lo prepara el facturador.')+'</span></div>';
    return;
  }
  var t=l.totales||{}, a=t.anterior||{}, e=l.estado, dif=+t.diferencia||0, pct=t.diferencia_pct;
  var cls=dif>0?'sube':(dif<0?'baja':'neutro'), mesAnt=a.periodo?mesTxt(a.periodo):'mes anterior';
  var nl=+t.n_lineas||0, nok=+t.n_listas||0;
  $('hero').innerHTML=
   '<div class="hero-top"><div><small class="k">Período contable</small><h2>'+esc(mesTxt(l.periodo,true))+' · <span>Grupo '+esc(l.tipo)+'</span></h2>'
   +'<div class="meta"><span class="it">'+I('grafico','ic-cel')+'UF <b class="cifra">$'+ufFmt(l.uf_valor)+'</b> ('+fFecha(l.uf_fecha)+')</span>'
   +'<span class="it">'+I('calendario','ic-ver')+'Emisión <b>'+fFecha(l.fecha_emision)+'</b></span><span class="it">'+I('reloj','ic-amb')+'Vencimiento <b>'+fFecha(l.fecha_vencimiento)+'</b></span>'
   +'<span class="it">'+I('factura','ic-mor')+'Factura exenta <b>DTE 34</b></span></div></div>'
   +'<div class="estado-lote"><span class="'+(EST_LOTE[e]||['',''])[1]+' grande">'+esc((EST_LOTE[e]||[e])[0])+'</span>'+etiquetaModo(l)+'</div></div>'
   +selectorModo()
   +(enEmision()?kpisReal():'')
   +'<div class="fx-kpis">'
   +'<div class="fx-kpi"><span class="l">Líneas listas</span><span class="v cifra">'+nok+' <small style="font-size:15px;color:var(--t2)">de '+nl+'</small></span><span class="s">'+(nl-nok)+' no lista(s) quedan fuera al aprobar</span></div>'
   +'<div class="fx-kpi"><span class="l">Monto total</span><span class="v cifra">'+clp(t.monto_listas)+'</span><span class="s">Solo líneas listas</span></div>'
   +'<div class="fx-kpi"><span class="l">'+esc(mesTxt(a.periodo,true)||'Mes anterior')+'</span><span class="v cifra">'+clp(a.monto)+'</span><span class="s">'+(a.uf?'UF $'+ufFmt(a.uf)+' · ':'')+'fuente: '+(a.fuente==='GESTOOR'?'Gestoor':'historial Excel')+'</span></div>'
   +'<div class="fx-kpi"><span class="l">Diferencia vs '+esc(mesAnt)+'</span><span class="v cifra '+cls+'">'+sig(dif)+'</span><span class="s '+cls+'">'+(pct==null?'sin base':(pct>=0?'+':'−')+Math.abs(pct).toFixed(1).replace('.',',')+' %')+' · ver "Análisis"</span></div>'
   +'</div>'
   +'<div class="desfase">'+I('alerta','ic-cel')+'<span>Emisión desfasada: la factura siempre lleva fecha '+fFecha(l.fecha_emision)+' y vence el '+fFecha(l.fecha_vencimiento)+', aunque el grupo se prepare otro día.</span></div>'
   +(e==='DEVUELTO'&&l.comentario_devolucion?'<div class="desfase" style="color:var(--amb)">'+I('devolver','ic-amb')+'<span><b>Comentario del Master:</b> '+esc(l.comentario_devolucion)+'</span></div>':'')
   +(e==='ANULADO'&&l.motivo_anulacion?'<div class="desfase" style="color:var(--roj)">'+I('basura','ic-roj')+'<span><b>Motivo de la anulación:</b> '+esc(l.motivo_anulacion)+'</span></div>':'')
   +((l.bloqueos||[]).length?'<div class="desfase" style="color:var(--roj)">'+I('alerta','ic-roj')+'<span><b>Grupo bloqueado:</b> '+l.bloqueos.length+' empresa(s) con tratamiento de facturación inválido. Corrígelo en Clientes y recalcula.</span></div>':'');
}
/* ── FACT-VER-REAL: selector Real / Prueba, etiqueta y totales emitidos (solo lectura) ── */
function etiquetaModo(l){
  return '';   // FACT-REAL-SIMPLE: sin etiqueta de modo (todo es real); el estado del grupo ya lo dice
  var est=l?(l.estado==='EMITIDO'?'EMITIDO':(EST_LOTE[l.estado]||[l.estado])[0].toUpperCase()):'';
  return '<span class="prueba fx-real">'+ic('escudo')+'REAL'+(est?' · '+esc(est):'')+'</span>';
}
function selectorModo(){
  return '';   // FACT-REAL-SIMPLE: sin selector Real / Prueba
  function b(m,txt,icn,icc,hay){var on=S.verModo===m;
    return '<button type="button" class="fb'+(on?' on':'')+'" data-act="'+(m==='PRODUCCION'?'ver-real':'ver-prueba')+'" aria-pressed="'+(on?'true':'false')+'">'+I(icn,icc)+esc(txt)+(hay?'':' <small>(sin grupo)</small>')+'</button>';}
  return '<div class="g-seg fx-modo" role="group" aria-label="Ver grupo real o de prueba">'
    +b('PRODUCCION','Real · emitido al SII','escudo','ic-ver',S.hayReal)+b(MODO,'Prueba','probeta','ic-amb',S.hayPrueba)+'</div>';
}
function emitidas(){return S.lineas.filter(function(x){return x.estado==='EMITIDA';});}
function rangoFolios(ls){var f=ls.map(function(x){return Number(x.of_folio);}).filter(function(n){return isFinite(n)&&n>0;}).sort(function(a,b){return a-b;});
  return f.length?(f[0]===f[f.length-1]?String(f[0]):f[0]+'–'+f[f.length-1]):'—';}
function kpisReal(){
  var em=emitidas(), monto=em.reduce(function(a,x){return a+(+x.total_clp||0);},0);
  var otras=S.lineas.length-em.length, exc=S.lineas.filter(function(x){return x.estado==='EXCLUIDA';}).length;
  return '<div class="fx-kpis fx-kpis-real">'
   +'<div class="fx-kpi"><span class="l">Facturas emitidas (reales)</span><span class="v cifra">'+em.length+' <small style="font-size:15px;color:var(--t2)">de '+S.lineas.length+'</small></span><span class="s">'+(otras?otras+' sin emitir'+(exc?' ('+exc+' excluida(s) al aprobar)':''):'Todas emitidas')+'</span></div>'
   +'<div class="fx-kpi"><span class="l">Monto emitido</span><span class="v cifra">'+clp(monto)+'</span><span class="s">Suma de las facturas emitidas</span></div>'
   +'<div class="fx-kpi"><span class="l">Folios</span><span class="v cifra" style="font-size:20px">'+esc(rangoFolios(em))+'</span><span class="s">Factura exenta DTE 34</span></div>'
   +'</div>';
}
function renderPasos(){
  var e=S.lote?S.lote.estado:null;
  var PS=[['Borrador','El facturador prepara'],['Revisar alertas','Facturador'],['Enviar a aprobación','Aviso al Master'],['Aprobado (Master)','Huella congelada'],['Emitir','Al SII (facturador)'],['Documentos y correo','PDF, XML y aviso']];
  var actual=e==null?0:({BORRADOR:1,DEVUELTO:1,EN_REVISION:3,APROBADO:4,EMITIENDO:5,EMITIDO:6,EMITIDO_PARCIAL:5,ANULADO:-1}[e]);
  $('pasos').innerHTML=PS.map(function(p,i){
    var c=i<actual?'hecho':(i===actual?'actual':'');
    if(e==='ANULADO')c='';
    var n=i<actual?ic('check'):(i===4&&c.indexOf('bloq')>=0?ic('candado'):(i+1));
    return '<div class="fx-paso '+c+'"><span class="n">'+n+'</span><span><b>'+p[0]+'</b><small>'+p[1]+'</small></span></div>';
  }).join('');
}
function renderAcciones(){
  var l=S.lote, e=l?l.estado:null, h='';
  var noListas=S.lineas.filter(function(x){return x.estado==='BORRADOR';}).length;
  if(verReal()||esReal()){   // grupo REAL: solo lectura, sin ningún botón de acción
    $('acciones').innerHTML='<div class="quien">'+I('escudo','ic-ver')+'<span><b>Grupo REAL · solo lectura</b>: '+(l?'son las facturas emitidas al SII. Aquí no se prepara, recalcula, aprueba, emite ni anula.':'no hay grupo real para este período.')+' Las acciones están solo en "Prueba".</span></div>';
    return;
  }
  if(esFact()){
    if(!l||e==='ANULADO')h+=btn({txt:'Preparar grupo',ic:'repetir',cls:'pri',ok:!!S.periodo,act:'preparar',tip:'Crea el grupo '+S.vista+' de '+mesTxt(S.periodo)+' con los clientes activos y calcula cada línea con la UF del período.'});
    else h+=btn({txt:'Recalcular grupo',ic:'repetir',icc:'ic-cel',ok:editable(),act:'preparar',tip:editable()?'Vuelve a calcular todas las líneas con la ficha y la UF vigentes.':'Solo se recalcula en Borrador o Devuelto. Ahora el grupo está "'+(EST_LOTE[e]||[e])[0]+'".'});
    h+=btn({txt:'Enviar a aprobación',ic:'enviar',cls:'pri',ok:editable(),act:'enviar',tip:editable()?'Congela el grupo y avisa al Master.'+(noListas?' Las '+noListas+' línea(s) no listas quedarán EXCLUIDAS al aprobar.':''):(l?'Ya se envió o el grupo no está editable (estado: '+(EST_LOTE[e]||[e])[0]+').':'Primero prepara el grupo.')});
    var porEm=porEmitir(), puedeEm=!!l&&['APROBADO','EMITIENDO','EMITIDO_PARCIAL'].indexOf(e)>=0&&porEm.length>0;
    h+=btn({txt:'Emitir al SII'+(puedeEm?' ('+porEm.length+')':''),ic:'factura',icc:'ic-ver',cls:'pri',ok:puedeEm,act:'emitir',tip:puedeEm?'Emite las '+porEm.length+' factura(s) aprobadas al SII, una por una. Nunca se emite dos veces la misma.':(e==='EN_REVISION'?'Falta la aprobación del Master.':(l&&(e==='BORRADOR'||e==='DEVUELTO')?'Primero envía el grupo a aprobación.':'No hay facturas aprobadas por emitir.'))});
  }
  if(esMaster()){
    var rev=e==='EN_REVISION';
    h+=btn({txt:'Aprobar grupo',ic:'aprobar',cls:'pri',ok:rev,act:'aprobar',tip:rev?'Aprueba lo que estás viendo (se envía la huella de revisión). Si algo cambió, el motor lo rechaza.':'Solo se aprueba un grupo "En revisión". Estado actual: '+(l?(EST_LOTE[e]||[e])[0]:'sin preparar')+'.'});
    h+=btn({txt:'Devolver',ic:'devolver',icc:'ic-amb',ok:rev,act:'devolver',tip:rev?'Devuelve el grupo al facturador con un comentario obligatorio.':'Solo se devuelve un grupo "En revisión".'});
    var anulable=!!l&&e!=='ANULADO'&&!S.lineas.some(function(x){return ['EMITIENDO','INCIERTO','EMITIDA'].indexOf(x.estado)>=0;});
    h+=btn({txt:'Anular',ic:'basura',icc:'ic-roj',cls:'peligro',ok:anulable,act:'anular',tip:anulable?'Anula el grupo completo con un motivo. Solo mientras no haya emisiones.':(!l?'No hay grupo que anular.':(e==='ANULADO'?'El grupo ya está anulado.':'No se puede anular: ya hay facturas emitidas o por conciliar.'))});
  }
  var quien=esFact()?I('factura','ic-ama')+'<span><b>Facturador</b>: prepara el grupo, lo envía a aprobación y, cuando el Master lo aprueba, lo emite al SII. No aprueba.</span>'
    :esMaster()?I('escudo','ic-cel')+'<span><b>Master</b>: aprueba, devuelve o anula. Nunca emite.</span>'
    :I('ver','ic-mor')+'<span><b>Solo lectura</b>: puedes revisar el grupo, pero no hacer acciones.</span>';
  $('acciones').innerHTML='<div class="quien">'+quien+'</div>'+h;
}
function trabCelda(l){
  if(l.tipo_lote==='FIJO'||!(+l.valor_por_trab>0))return '<span class="ninguna">No aplica</span>';
  if(l.n_trabajadores==null)return '<span class="chip c-motivo">Falta dato</span>';
  var adic=l.calculo?l.calculo.adicionales_trab:Math.max(0,l.n_trabajadores-(l.trab_incluidos||0));
  return '<span class="trab"><span title="Liquidados">'+l.n_trabajadores+'</span>/<span title="Incluidos en el plan">'+(l.trab_incluidos||0)+'</span>/<span class="adic" title="Adicionales">'+adic+'</span></span>'
   +'<span class="sub">'+(l.origen_trabajadores==='MANUAL'?'Ingreso manual':'Reporte RRHH finalizado')+'</span>';
}
function planCelda(l){
  var nom=l.plan?String(l.plan).charAt(0).toUpperCase()+String(l.plan).slice(1):'—';
  var s=l.moneda==='UF'?'<b class="cifra">'+dec(l.monto_base)+' UF</b><span class="sub">Plan '+esc(nom)+'</span>':'<b class="cifra">'+(l.monto_base!=null?clp(l.monto_base):'—')+'</b><span class="sub">Plan '+esc(nom)+(l.moneda==='CLP'?' · CLP fijo':'')+'</span>';
  if(+l.valor_por_trab>0)s+='<span class="sub">+ '+(l.moneda_variable==='UF'?dec(l.valor_por_trab)+' UF':clp(l.valor_por_trab))+' por trabajador adic.</span>';
  return s;
}
function accionesLinea(l){
  var h='';
  if(esReal())return h;   // grupo REAL: sin acciones por línea
  if(enEmision()&&l.estado==='INCIERTO'){
    h+=btn({txt:'Conciliar',ic:'buscar',cls:'sm',ok:false,act:'conciliar',id:l.id,tip:'Conciliar llega en F1c: buscará el documento en OpenFactura por su clave. Nunca se reemite.'});
  }else if(enEmision()&&l.estado==='EMITIDA'&&l.doc_estado!=='OBTENIDOS'){
    h+=btn({txt:l.doc_estado==='ERROR'?'Reintentar PDF':'Traer PDF',ic:'bajar',icc:'ic-ver',cls:'sm',ok:opera(),act:'doc-linea',id:l.id,tip:opera()?'Pide el PDF y el XML oficiales a OpenFactura (nunca reemite).':'Solo el facturador o el Master.'});
  }else if(enEmision()&&l.estado==='EMITIDA'&&correoIncierto(l)){
    h+=btn({txt:'Correo incierto',ic:'alerta',icc:'ic-amb',cls:'sm',ok:esMaster(),act:'resolver-correo',id:l.id,tip:esMaster()?'Revisa Enviados de reportes@ y marca si salió.':'Lo resuelve el Master revisando Enviados.'});
  }else if(enEmision()&&l.estado==='EMITIDA'&&l.correo_estado==='FALLIDO'){
    h+=btn({txt:'Reenviar correo',ic:'correo',icc:'ic-mor',cls:'sm',ok:opera()&&(!esProd()||(S.par&&S.par.correo_envio_habilitado===true)),act:'correo-linea',id:l.id,tip:'Microsoft rechazó el envío anterior (no salió): se puede reintentar. Máximo 3 intentos.'});
  }else if(!enEmision()&&l.tipo_lote==='VARIABLE'&&+l.valor_por_trab>0&&(l.n_trabajadores==null||l.origen_trabajadores==='MANUAL')&&['BORRADOR','LISTA'].indexOf(l.estado)>=0){
    var ok=esFact()&&editable();
    h+=btn({txt:l.n_trabajadores==null?'Ingresar trabajadores':'Editar trabajadores',ic:'lapiz',icc:'ic-ama',cls:'sm',ok:ok,act:'trabajadores',id:l.id,
      tip:!esFact()?'Solo el facturador edita trabajadores.':(editable()?'Ingreso manual con nota obligatoria (queda la alerta "Dato manual").':'Solo con el grupo en Borrador o Devuelto.')});
  }else if(!enEmision()&&['BORRADOR','LISTA'].indexOf(l.estado)>=0){
    var ok2=esFact()&&editable();
    h+='<span class="tipw" data-tip="'+esc(!esFact()?'Solo el facturador agrega adicionales.':(editable()?'Agregar un cobro adicional del mes (por ejemplo, emisión de documentos).':'Solo con el grupo en Borrador o Devuelto.'))+'"><button type="button" class="g-ico" aria-label="Agregar adicional a '+esc(l.razon_social)+'" data-act="adicional" data-id="'+l.id+'"'+(ok2&&!S.ocupado?'':' disabled')+'>'+I('mas',ok2?'ic-ver':'')+'</button></span>';
  }
  return h;
}
// Buscador de la tabla: sin tildes, mayúsculas, puntos ni guiones (así "76.123.456-7" y "761234567" coinciden).
function normBusca(s){return String(s==null?'':s).normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[.\-]/g,'').trim();}
function renderTabla(){
  var porResolver=S.lineas.filter(function(x){return x.estado==='BORRADOR';});
  if(!porResolver.length)S.filtro=false;
  var ls=S.filtro?porResolver:S.lineas, h='';
  var q=normBusca(S.q);
  if(q)ls=ls.filter(function(l){return normBusca([l.razon_social,l.cliente_rut,l.of_folio].join(' ')).indexOf(q)>=0;});
  ls.forEach(function(l){
    var est=EST_LINEA[l.estado]||[l.estado,'fx-est gris'], av=alertasVista(l), p=prevDe(l);
    var noLista=l.estado==='BORRADOR';
    var difN=p&&l.total_clp!=null?(+l.total_clp)-p.total:null;
    var dif=noLista?'<span class="ninguna" title="No se factura mientras no esté lista">—</span>':(difN==null?'<span class="ninguna">Sin mes anterior</span>':'<b class="cifra '+(difN>0?'sube':(difN<0?'baja':'neutro'))+'">'+sig(difN)+'</b>');
    var chips=av.cods.map(function(c){return chip(c,av.cubre);}).join('');
    if(noLista)chips+=(l.motivos||[]).map(function(m){return '<span class="chip c-motivo" title="Motivo por el que no está lista">'+esc(motivoTxt(m).split(':')[0])+'</span>';}).join('');
    var mini='';
    if(l.estado==='EMITIDA')mini=miniDoc(l);
    else if(l.estado==='INCIERTO')mini='<span class="mini-est"><span class="mini"><span class="dot pen"></span>Conciliar · nunca reemitir</span></span>';
    var ads=S.adic[l.id]||[];
    var monto=l.total_clp==null||(noLista&&l.tipo_lote==='VARIABLE'&&l.n_trabajadores==null)?'<span class="ninguna">—</span>':(noLista?'<span class="cifra" style="color:var(--t2)">'+clp(l.total_clp)+'</span>':'<b class="cifra">'+clp(l.total_clp)+'</b>');
    var adic=+l.adicionales_total>0?'<b class="cifra" style="color:var(--ver)">'+clp(l.adicionales_total)+'</b><span class="sub">'+esc(ads[0]?ads[0].glosa:'')+(ads.length>1?' + '+(ads.length-1):'')+'</span>':'<span class="ninguna">—</span>';
    var rcls=(noLista?'nolista':'')+(l.estado==='INCIERTO'?' incierto':'');
    h+='<tr class="'+rcls+'" data-id="'+l.id+'" tabindex="0" aria-label="Ver detalle de '+esc(l.razon_social)+'">'
     +'<td class="cli"><b>'+esc(l.razon_social||'—')+'</b><small>'+esc(l.cliente_rut)+'</small></td>'
     +'<td>'+planCelda(l)+'</td><td>'+trabCelda(l)+'</td><td class="num">'+adic+'</td>'
     +'<td class="num">'+monto+'</td><td class="num">'+dif+'</td>'
     +'<td><div class="chips">'+(chips||'<span class="ninguna">Sin alertas</span>')+'</div></td>'
     +'<td><span class="'+est[1]+'">'+est[0]+'</span>'+mini+'</td>'
     +'<td style="white-space:nowrap">'+accionesLinea(l)+' <button type="button" class="g-ico" aria-label="Ver detalle" data-act="ver" data-id="'+l.id+'">'+I('ver','ic-mor')+'</button></td></tr>';
  });
  if(!S.lote)h='<tr><td colspan="9" class="ninguna" style="padding:22px;cursor:default">'+(esFact()?'Aún no hay grupo. Usa "Preparar grupo".':'Aún no hay grupo preparado para este período.')+'</td></tr>';
  else if(!ls.length)h='<tr><td colspan="9" class="ninguna" style="padding:22px;cursor:default">'+(q?'Ninguna línea coincide con la búsqueda.':'El grupo no tiene líneas.')+'</td></tr>';
  $('tbody').innerHTML=h;
  $('tLote').textContent='grupo '+S.vista;
  $('cntLineas').textContent=S.lineas.length;
  var t=S.lote&&S.lote.totales||{};
  $('porResolver').innerHTML=porResolver.length?'<button type="button" class="ind-ind'+(S.filtro?' on':'')+'" data-act="filtro" aria-pressed="'+(S.filtro?'true':'false')+'" title="'+(S.filtro?'Ver todas las líneas':'Ver solo las líneas por resolver')+'">'+I('alerta')+' <b>'+porResolver.length+'</b> por resolver'+(S.filtro?' · ver todas':'')+'</button>':(S.lote?'<span class="fx-est ver">Todas las líneas listas</span>':'');
  $('pie').innerHTML=S.lote?'<span>'+I('check','ic-ver')+' '+(+t.n_listas||0)+' listas · '+clp(t.monto_listas)+'</span><span>'+I('alerta','ic-amb')+' '+porResolver.length+' no listas (quedan EXCLUIDAS al aprobar)</span>':'';
  if(esReal()){var em=emitidas();$('porResolver').innerHTML='<span class="fx-est ver">REAL · solo lectura</span>';
    $('pie').innerHTML='<span>'+I('check','ic-ver')+' '+em.length+' emitidas · '+clp(em.reduce(function(a,x){return a+(+x.total_clp||0);},0))+'</span><span>'+I('factura','ic-mor')+' Folios '+esc(rangoFolios(em))+'</span><span>'+I('escudo','ic-ver')+' Grupo REAL: solo lectura</span>';}
}
function renderAnalisis(){
  var t=S.lote&&S.lote.totales;
  if(!t){$('expl').innerHTML='<p class="ninguna">Sin grupo preparado.</p>';$('alist').innerHTML='';$('cntAlertas').textContent='0';return;}
  var ex=t.explicacion||{}, ant=t.anterior||{};
  var filas=[['Variación de la UF',+ex.uf||0,'var(--cel)'],['Trabajadores',+ex.trabajadores||0,'var(--amb)'],['Adicionales del mes',+ex.adicionales||0,'var(--ver)'],['Descuentos',+ex.descuentos||0,'var(--mor2)'],['Clientes nuevos',+ex.clientes_nuevos||0,'var(--mor)'],['Clientes que salen o no están listos',+ex.clientes_que_salen||0,'var(--roj)'],['Otras (sin explicar)',+ex.otras||0,'var(--ama)']];
  var max=Math.max.apply(null,filas.map(function(f){return Math.abs(f[1]);}))||1, h='';
  filas.forEach(function(f){var w=Math.abs(f[1])/max*50;
    h+='<div class="expl-row"><span>'+f[0]+'</span><span class="fx-bar"><i style="background:'+f[2]+';'+(f[1]>=0?'left:50%':'right:50%')+';width:'+w+'%"></i></span><span class="m '+(f[1]>0?'sube':(f[1]<0?'baja':'neutro'))+'">'+sig(f[1])+'</span></div>';});
  h+='<div class="expl-total"><span>Diferencia total vs '+esc(mesTxt(ant.periodo)||'mes anterior')+'</span><span class="cifra">'+sig(t.diferencia)+'</span></div>'
   +'<p class="nota">'+I('check','ic-ver')+'<span>La suma de la explicación da exactamente la diferencia (lo garantiza el motor). Mes anterior: '+clp(ant.monto)+' · Este mes: '+clp(t.monto_listas)+'.</span></p>';
  $('expl').innerHTML=h;
  $('tExplMes').textContent='vs '+(mesTxt(ant.periodo)||'mes anterior');
  var cuenta={};
  S.lineas.forEach(function(l){var av=alertasVista(l);av.cods.forEach(function(c){(cuenta[c]=cuenta[c]||[]).push(l.razon_social);});});
  var cmp=S.lote.comparativo||{};
  (cmp.universo_sin_linea||[]).forEach(function(x){if(x.codigo==='CLIENTE_FALTA')(cuenta.CLIENTE_FALTA=cuenta.CLIENTE_FALTA||[]).push((x.razon_social||x.rut)+' ('+({NO_EXISTE_EN_BASE:'no existe en la base',NO_INCLUIDO:'no incluido'}[x.motivo]||String(x.motivo||'').replace('ESTADO_','').toLowerCase())+')');});
  var orden=['VARIACION_ALTA','CLIENTE_FALTA','TRABAJADORES_BAJAN','CAMBIO_FICHA','DATO_MANUAL','CLIENTE_NUEVO','ADICIONAL','CUBRE'], a='', tot=0;
  (S.lote.bloqueos||[]).forEach(function(b){a+='<div class="arow"><span class="chip c-falta">Bloqueo</span><div><p>'+esc(b.rut+' · '+({SIN_PAGADOR:'"A través de" sin empresa relacionada',PAGADOR_INACTIVO:'empresa relacionada inactiva',PAGADOR_NO_NORMAL:'la relacionada no factura normal'}[b.motivo]||b.motivo))+'</p></div><span class="q">!</span></div>';tot++;});
  orden.forEach(function(k){if(!cuenta[k])return;tot+=k==='CUBRE'||k==='ADICIONAL'?0:cuenta[k].length;
    a+='<div class="arow">'+chip(k)+'<div><p>'+esc(cuenta[k].join(' · '))+'</p></div><span class="q">'+cuenta[k].length+'</span></div>';});
  $('alist').innerHTML=a||'<p class="ninguna">Sin alertas.</p>';
  $('cntAlertas').textContent=tot;
}
var TIPO_NF={A_TRAVES:['Facturado a través de empresa relacionada','fx-est mor','transferir','ic-mor'],CORTESIA:['Cortesía','fx-est ver','regalo','ic-ver'],PROPIA:['Empresa propia','fx-est cel','edificio','ic-cel'],
  EN_OTRO_LOTE:['En el otro grupo','fx-est gris','transferir','ic-cel'],CLIENTE_FALTA:['Sale o inactivo','fx-est gris','pausa','ic-roj']};
function renderNoFact(){
  var cmp=S.lote&&S.lote.comparativo||{}, items=[];
  (cmp.tratamientos||[]).forEach(function(x){items.push({t:x.tratamiento,nom:x.razon_social,rut:x.rut,pag:x.pagador,mot:x.justificacion});});
  (cmp.universo_sin_linea||[]).forEach(function(x){
    if(x.codigo==='EN_OTRO_LOTE')items.push({t:'EN_OTRO_LOTE',nom:x.razon_social||x.rut,rut:x.rut,mot:'Se factura en el otro grupo de este período.'});
    else if(x.codigo==='CLIENTE_FALTA'&&/^ESTADO_/.test(x.motivo||''))items.push({t:'CLIENTE_FALTA',nom:x.razon_social||x.rut,rut:x.rut,mot:'Estado en la ficha: '+String(x.motivo).replace('ESTADO_','').toLowerCase()+'. El mes anterior se facturó '+clp(x.total_anterior)+'.',falta:true});
  });
  $('nfgrid').innerHTML=items.map(function(n){var t=TIPO_NF[n.t]||[n.t,'fx-est gris','pausa','ic-amb'];
    return '<div class="nf"><div class="top">'+I(t[2],'placa '+t[3])+'<div><b>'+esc(n.nom)+'</b><small>'+esc(n.rut)+'</small></div></div>'
     +'<span class="'+t[1]+'">'+esc(t[0])+'</span>'+(n.falta?' '+chip('CLIENTE_FALTA'):'')
     +(n.pag?'<div class="pag">'+I('transferir','ic-cel')+'<span>Empresa relacionada que paga: <b>'+esc(n.pag)+'</b></span></div>':'')
     +'<p>'+esc(n.mot)+'</p></div>';}).join('')||'<p class="ninguna">'+(S.lote?'Todas las empresas activas se facturan normalmente.':'Sin grupo preparado.')+'</p>';
  $('cntNF').textContent=items.length;
}
var EV={
 LOTE_CREADO:['Grupo preparado','repetir','ic-cel'],LOTE_RECALCULADO:['Grupo recalculado','repetir','ic-cel'],ADICIONAL_AGREGADO:['Adicional agregado','mas','ic-ver'],
 ADICIONAL_ELIMINADO:['Adicional eliminado','basura','ic-roj'],TRABAJADORES_MANUAL:['Trabajadores a mano','lapiz','ic-ama'],ENVIADO_REVISION:['Enviado a aprobación','enviar','ic-mor'],
 APROBADO:['Aprobado','aprobar','ic-ver'],DEVUELTO:['Devuelto','devolver','ic-amb'],ANULADO:['Anulado','basura','ic-roj']
};
function actorTxt(e){
  if(e.actor==='servicio')return 'Sistema';
  if(S.yo&&e.actor_usuario_id!=null&&e.actor_usuario_id===S.yo.usuario_id)return 'Tú';
  return ['APROBADO','DEVUELTO','ANULADO'].indexOf(e.tipo)>=0?'Master':'Facturador';
}
function detalleEv(e){
  var d=e.detalle||{}, p=[];
  if(d.glosa)p.push(d.glosa+(d.monto!=null?' '+clp(d.monto):''));
  if(d.ahora!=null&&e.tipo==='TRABAJADORES_MANUAL')p.push(d.ahora+' trabajadores'+(d.nota?' · nota: '+d.nota:''));
  if(d.comentario)p.push('Comentario: '+d.comentario);
  if(d.motivo)p.push('Motivo: '+d.motivo);
  if(d.uf)p.push('UF $'+ufFmt(d.uf));
  if(d.n_listas!=null)p.push(d.n_listas+' líneas listas');
  if(d.lineas_aprobadas!=null)p.push(d.lineas_aprobadas+' aprobadas · '+(d.lineas_excluidas||0)+' excluidas');
  if(e.linea_id){var l=S.lineas.filter(function(x){return x.id===e.linea_id;})[0];if(l)p.unshift(l.razon_social);}
  return p.join(' · ');
}
function listaEventos(evs){
  return evs.map(function(e){var m=EV[e.tipo]||[e.tipo,'reloj','ic-cel'];
    return '<li><time>'+esc(fHora(e.creado_at))+'</time>'+I(m[1],'placa '+m[2])+'<div><code>'+esc(e.tipo)+'</code> <b>'+esc(actorTxt(e))+'</b><div class="q">'+esc(m[0]+(detalleEv(e)?' · '+detalleEv(e):''))+'</div></div></li>';}).join('');
}
function renderBitacora(){$('bitLote').innerHTML=listaEventos(S.eventos)||'<li class="ninguna" style="display:block">Sin movimientos.</li>';}

/* ── Panel de detalle ── */
function lineaSel(){return S.lineas.filter(function(x){return x.id===S.sel;})[0];}
function glosa(l){
  var d=l.detalle||{}, items=d.items||[], snap=l.snapshot||null, rec=snap&&snap.receptor;
  var h='<div class="dte"><div class="dte-h"><div><b>Receptor: '+esc(rec?rec.razon_social:l.razon_social)+'</b><small>RUT '+esc(l.cliente_rut)+' · '+(rec?esc([rec.giro,rec.direccion,rec.comuna].filter(Boolean).join(' · ')):'<span id="drReceptor">giro, dirección y comuna desde la ficha</span>')+'</small></div>'
   +'<div class="tipo">FACTURA NO AFECTA<br>O EXENTA · DTE 34<br>'+(l.of_folio?'N° '+esc(l.of_folio):'Folio al emitir')+'</div></div>'
   +'<div class="kv"><div><span>Fecha de emisión</span>'+fFecha(S.lote.fecha_emision)+'</div><div><span>Fecha de vencimiento</span>'+fFecha(S.lote.fecha_vencimiento)+'</div><div><span>Forma de pago</span>Crédito</div><div><span>Término de pago</span>Paga hasta el '+fFecha(S.lote.fecha_vencimiento)+'</div></div>'
   +'<table class="det"><thead><tr><th>Detalle (NmbItem / DscItem)</th><th class="num">Cant. × precio</th><th class="num">Monto</th></tr></thead><tbody>';
  items.forEach(function(it,i){var nm={PLAN:'PLAN BASE',TRABAJADORES:'TRABAJADORES',ADICIONAL:'ADICIONAL'}[it.linea]||it.linea;
    h+='<tr><td><span class="ln">LÍNEA '+(i+1)+' · '+esc(nm)+'</span><span class="nm">'+esc(it.NmbItem)+'</span>'+(it.DscItem?'<span class="ds">'+esc(it.DscItem)+'</span>':'')+'</td><td class="num cifra" style="white-space:nowrap">'+dec(it.QtyItem)+' × '+(Number(it.PrcItem)%1?'$'+ufFmt(it.PrcItem):clp(it.PrcItem))+'</td><td class="num cifra"><b>'+clp(it.MontoItem)+'</b></td></tr>';});
  if(!items.length)h+='<tr><td colspan="3" class="ninguna">Sin detalle: la línea aún no se puede calcular.</td></tr>';
  if(d.descuento_global)h+='<tr><td><span class="ln">DESCUENTO</span><span class="nm">'+esc(d.descuento_global.GlosaDR||'Descuento')+'</span></td><td></td><td class="num cifra"><b>−'+clp(d.descuento_global.ValorDR)+'</b></td></tr>';
  h+='</tbody></table><div class="dte-tot"><span>Monto exento</span><b class="cifra">'+clp(d.MntExe!=null?d.MntExe:l.total_clp)+'</b></div></div>';
  h+='<p class="nota">'+I('check','ic-ver')+'<span>El total del DTE calza exacto con el cálculo del grupo (el motor lo verifica). Redondeo a peso entero solo en el total de la línea.</span></p>';
  if(!rec&&!DEMO)setTimeout(function(){cargarReceptor(l);},0);
  return h;
}
function cargarReceptor(l){
  API.get('clientes?select=giro,direccion,comuna&id=eq.'+Number(l.cliente_id)).then(function(r){
    var el=$('drReceptor');if(!el)return;var c=r&&r[0];
    el.textContent=c?[c.giro||'giro: falta',c.direccion||'dirección: falta',c.comuna||'comuna: falta'].join(' · '):'giro, dirección y comuna desde la ficha';
  });
}
function calculo(l){
  var c=l.calculo||{}, h='<ol class="calc">';
  if(l.moneda==='UF')h+='<li><span>Plan base<small>'+dec(l.monto_base)+' UF × $'+ufFmt(c.uf)+' = $'+ufFmt(c.base_clp_exacto)+'</small></span><span class="m">'+clp(c.L1_plan)+'</span></li>';
  else h+='<li><span>Plan base mensual<small>Monto fijo en pesos de la ficha</small></span><span class="m">'+clp(c.L1_plan)+'</span></li>';
  if(l.tipo_lote==='VARIABLE'&&+l.valor_por_trab>0){
    if(l.n_trabajadores==null)h+='<li><span>Trabajadores<small>Falta el dato del mes (reporte no finalizado y sin ingreso manual)</small></span><span class="m">—</span></li>';
    else h+='<li><span>Trabajadores adicionales<small>máx(0, '+l.n_trabajadores+' liquidados − '+(l.trab_incluidos||0)+' incluidos) = '+c.adicionales_trab+' × '+(l.moneda_variable==='UF'?dec(l.valor_por_trab)+' UF ($'+ufFmt(c.valor_trab_clp_exacto)+')':clp(l.valor_por_trab))+' · fuente: '+(l.origen_trabajadores==='MANUAL'?'ingreso manual':'reporte RRHH finalizado')+'</small></span><span class="m">'+clp(c.L2_trabajadores)+'</span></li>';
  }
  h+='<li><span>Descuento vigente<small>'+(c.descuento_vigente?'Según la ficha del cliente':'Sin descuento en la ficha')+'</small></span><span class="m">'+(c.descuento?'−'+clp(c.descuento):'$0')+'</span></li>';
  var ads=S.adic[l.id]||[], puede=esFact()&&editable()&&['BORRADOR','LISTA'].indexOf(l.estado)>=0;
  ads.forEach(function(a){h+='<li><span>Adicional: '+esc(a.glosa)+'<small>'+esc(a.detalle||'')+'</small></span><span class="m">'+clp(a.monto)+(puede?' <button type="button" class="g-ico" style="width:30px;height:30px;margin-left:6px" aria-label="Quitar adicional '+esc(a.glosa)+'" data-act="quitar-adicional" data-id="'+a.id+'"'+(S.ocupado?' disabled':'')+'>'+I('basura','ic-roj')+'</button>':'')+'</span></li>';});
  h+='<li class="tot"><span><b>Total de la línea</b><small>Redondeo a peso entero, mitad hacia arriba, solo al final</small></span><span class="m">'+clp(c.total!=null?c.total:l.total_clp)+'</span></li></ol>';
  var p=prevDe(l);
  if(p&&l.estado!=='BORRADOR'){
    var al=(l.alertas||[]), va=al.filter(function(x){return x.codigo==='VARIACION_ALTA';})[0], cf=al.filter(function(x){return x.codigo==='CAMBIO_FICHA';})[0];
    h+='<div class="bloque-t">'+I('grafico','ic-cel')+'Diferencia vs mes anterior: '+sig(l.total_clp-p.total)+'</div><ol class="calc">'
     +'<li><span>Mes anterior<small>'+(p.n!=null?p.n+' trabajadores':'')+'</small></span><span class="m">'+clp(p.total)+'</span></li>'
     +(cf?'<li><span>Cambio de ficha<small>Antes: '+esc(cf.antes&&cf.antes.base)+' '+esc(cf.antes&&cf.antes.moneda)+' · Ahora: '+esc(cf.ahora&&cf.ahora.base)+' '+esc(cf.ahora&&cf.ahora.moneda)+'</small></span><span class="m">—</span></li>':'')
     +(va&&!cf?'<li><span>Sin explicar<small>Umbral de alerta: '+clp(va.umbral)+'</small></span><span class="m" style="color:var(--roj)">'+sig(va.sin_explicar)+'</span></li>':'')
     +'</ol>';
  }
  if(l.trab_manual_nota&&l.origen_trabajadores==='MANUAL')h+='<p class="nota">'+I('lapiz','ic-ama')+'<span><b>Nota del ingreso manual:</b> '+esc(l.trab_manual_nota)+'</span></p>';
  if(l.estado==='BORRADOR'&&(l.motivos||[]).length)h+='<p class="nota">'+I('alerta','ic-amb')+'<span><b>No está lista:</b> '+esc((l.motivos||[]).map(motivoTxt).join('; '))+'. Si no se corrige antes de aprobar, queda EXCLUIDA.</span></p>';
  return h;
}
function historial(l){
  var box='<div id="drHist"><p class="ninguna">Cargando historial…</p></div>';
  setTimeout(function(){
    API.get('facturacion_historial?select=periodo,total,n_trabajadores,estado_pago&cliente_rut=eq.'+encodeURIComponent(rutN(l.cliente_rut))+'&order=periodo.desc&limit=6').then(function(rows){
      var el=$('drHist');if(!el)return;
      rows=(rows||[]).sort(function(a,b){return a.periodo<b.periodo?-1:1;});
      var h='<table class="hist"><thead><tr><th>Período</th><th>Trab.</th><th class="num">Monto</th><th>Pago</th></tr></thead><tbody>';
      rows.forEach(function(r){var pg=String(r.estado_pago||'').toUpperCase();h+='<tr><td>'+esc(mesTxt(r.periodo,true))+'</td><td class="cifra">'+(r.n_trabajadores!=null?esc(r.n_trabajadores):'—')+'</td><td class="num cifra"><b>'+clp(r.total)+'</b></td><td><span class="fx-est '+(pg==='PAGADA'||pg==='PAGADO'?'ver':(pg?'amb':'gris'))+'">'+esc(r.estado_pago||'—')+'</span></td></tr>';});
      h+='<tr><td><b>'+esc(mesTxt(S.lote.periodo,true))+'</b><span class="sub">este grupo</span></td><td class="cifra">'+(l.n_trabajadores!=null?l.n_trabajadores:'—')+'</td><td class="num cifra"><b style="color:var(--mor)">'+clp(l.total_clp)+'</b></td><td><span class="fx-est gris">'+esc((EST_LINEA[l.estado]||[l.estado])[0])+'</span></td></tr>';
      h+='</tbody></table><p class="nota">'+I('alerta','ic-cel')+'<span>Fuente: historial importado del Excel de facturación'+(rows.length?'':' (sin filas para este RUT)')+'.</span></p>';
      el.innerHTML=h;
    });
  },0);
  return box;
}
function eventosLinea(l){var ev=S.eventos.filter(function(e){return e.linea_id===l.id;});return ev.length?'<ul class="bit" style="padding:0">'+listaEventos(ev)+'</ul>':'<p class="ninguna">Sin movimientos propios de esta línea. Ver la bitácora del grupo.</p>';}
function renderDrawer(){
  var l=lineaSel();if(!l){cerrarDrawer();return;}
  $('drTitulo').textContent=l.razon_social||'—';
  $('drSub').textContent='RUT '+l.cliente_rut+' · Grupo '+l.tipo_lote+' · '+(EST_LINEA[l.estado]||[l.estado])[0];
  var av=alertasVista(l);$('drChips').innerHTML=av.cods.map(function(c){return chip(c,av.cubre);}).join('');
  var b={glosa:glosa,calculo:calculo,historial:historial,eventos:eventosLinea}[S.dtab](l);
  var acc=accionesLinea(l);
  if(acc&&l.estado!=='EMITIDA'&&S.dtab!=='eventos'&&/<button(?![^>]*disabled)/.test(acc))b='<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px">'+acc+'</div>'+b;
  if(l.estado==='EMITIDA'&&S.dtab!=='eventos')b=bloqueDocDrawer(l)+b;
  if(l.estado==='INCIERTO')b='<div class="fx-aviso" style="background:rgba(255,210,77,.08);border-color:rgba(255,210,77,.4)">'+I('alerta','placa ic-ama')+'<div><b>Línea incierta: no se debe reemitir.</b><p>'+esc(l.error||'El proveedor no confirmó la emisión.')+' En F1c se concilia buscando el documento por su clave.</p></div></div>'+b;
  $('drBody').innerHTML=b;
  document.querySelectorAll('[data-dtab]').forEach(function(t){var on=t.getAttribute('data-dtab')===S.dtab;t.classList.toggle('on',on);t.setAttribute('aria-selected',on?'true':'false');});
}
var focoPrevio=null;
function abrirDrawer(id){focoPrevio=document.activeElement;S.sel=+id;S.dtab='glosa';renderDrawer();$('drawer').classList.add('on');$('drawer').setAttribute('aria-hidden','false');$('velo').classList.add('on');$('drCerrar').focus();}
function cerrarDrawer(){var d=$('drawer');if(!d)return;var abierto=d.classList.contains('on');d.classList.remove('on');d.setAttribute('aria-hidden','true');$('velo').classList.remove('on');S.sel=null;if(abierto&&focoPrevio&&focoPrevio.focus)focoPrevio.focus();}

/* ── Modal y aviso ── */
var toastT;
function toast(t){var el=$('toast');el.innerHTML=t;el.classList.add('on');clearTimeout(toastT);toastT=setTimeout(function(){el.classList.remove('on');},4200);}
function modal(o){
  var icEl=$('mIc');icEl.className='ic placa '+(o.icc||'ic-mor');icEl.innerHTML=ic(o.ic||'lapiz');
  $('mTitulo').textContent=o.t;$('mBody').innerHTML=o.b+'<div class="m-err" id="mErr" role="alert" hidden></div>';
  $('mFoot').innerHTML='<button type="button" class="g-btn sm" data-m="no">Cancelar</button>'+(o.ok?'<button type="button" class="g-btn sm '+(o.cls||'pri')+'" data-m="si">'+esc(o.ok)+'</button>':'');
  $('modal').classList.add('on');$('mvelo').classList.add('on');
  var f=document.querySelector('#mBody textarea,#mBody input');(f||document.querySelector('#mFoot [data-m="si"]')||document.querySelector('#mFoot [data-m="no"]')).focus();
  modal.cb=o.cb;
}
modal.error=function(m){var e=$('mErr');if(!e)return toast(I('alerta','ic-amb')+' '+esc(m));e.textContent=m;e.hidden=false;};
function cerrarModal(){$('modal').classList.remove('on');$('mvelo').classList.remove('on');modal.cb=null;}
window.FX_UI={modal:modal,cerrarModal:cerrarModal,toast:toast,btn:btn};

/* Ejecuta una RPC del motor: bloquea botones, muestra el error en español y recarga al terminar */
function ejecutar(fn,args,okMsg,enModal){
  if(S.ocupado)return Promise.resolve(false);
  S.ocupado=true;var si=document.querySelector('#mFoot [data-m="si"]');if(si){si.disabled=true;si.textContent='Guardando…';}
  render();
  return API.rpc(fn,args).then(function(r){
    S.ocupado=false;if(enModal)cerrarModal();toast(okMsg);return cargar().then(function(){return r||true;});
  }).catch(function(e){
    S.ocupado=false;var m=mensajeError(e);
    if(enModal&&$('modal').classList.contains('on')){modal.error(m);var b=document.querySelector('#mFoot [data-m="si"]');if(b){b.disabled=false;b.textContent=b.getAttribute('data-txt')||'Reintentar';}}
    else toast(I('alerta','ic-amb')+' '+esc(m));
    render();return false;
  });
}

/* ── Acciones ── */
function accion(act,id){
  var l=id!=null?S.lineas.filter(function(x){return x.id===+id;})[0]:null, lt=S.lote;
  if(act==='recargar'){$('fxEstado').innerHTML='';iniciar();return;}
  if(accionDoc(act,l))return;
  if(act==='ver'){abrirDrawer(id);return;}
  if(act==='ir-vista'){if(S.ocupado||!/^(FIJO|VARIABLE|ADICIONAL)$/.test(id||''))return;S.vista=id;S.verModo=null;S.filtro=false;cargar();return;}
  if(act==='ver-real'||act==='ver-prueba'){if(S.ocupado)return;S.verModo=act==='ver-real'?'PRODUCCION':MODO;S.filtro=false;cargar();return;}
  if(act!=='filtro'&&(verReal()||esReal()))return;   // fail-closed: con el grupo REAL a la vista no se ejecuta ninguna acción del motor
  if(act==='filtro'){S.filtro=!S.filtro;renderTabla();var b=document.querySelector('[data-act="filtro"]');if(b)b.focus();return;}
  if(act==='preparar'){
    var nuevo=!lt||lt.estado==='ANULADO';
    modal({t:nuevo?'Preparar grupo '+S.vista:'Recalcular grupo '+S.vista,ic:'repetir',icc:'ic-cel',ok:nuevo?'Preparar':'Recalcular',
      b:'<p>'+(nuevo?'Se creará el <b>grupo '+S.vista+'</b> de <b>'+esc(mesTxt(S.periodo))+'</b> con los clientes activos que corresponden a este grupo. Queda en <b>Borrador</b>: nada se emite hasta que el Master lo apruebe y lo emitas.':'Se vuelven a calcular todas las líneas del <b>grupo '+S.vista+'</b> con la ficha y la UF vigentes del período.')+'</p>'
       +'<p>La UF sale de la fila del período en Panel de Control (UF del día 1 del mes siguiente).</p>'
       // 02-12-2026 (Luciano): el grupo FIJO cobra un plan fijo y NO depende de los reportes del mes → sin modo estricto.
       +(S.vista==='FIJO'?'<p class="nota">El grupo FIJO cobra el valor del plan: no espera los reportes del mes.</p>':'<label class="chk"><input type="checkbox" id="mEstricto"'+(lt&&lt.gate_estricto?' checked':'')+'> Modo estricto: exigir reportes del mes completados (contable y remuneraciones)</label>'),
      cb:function(){var me=$('mEstricto');ejecutar('facturacion_lote_preparar',{p_periodo:S.periodo,p_tipo:S.vista,p_modo:MODO,p_estricto:S.vista!=='FIJO'&&!!(me&&me.checked)},I('repetir','ic-cel')+' Grupo '+S.vista+(nuevo?' preparado.':' recalculado.'),true);return false;}});
    return;
  }
  if(act==='emitir'){emitirGrupo();return;}
  if(act==='enviar'){var t=lt.totales||{}, nr=S.lineas.filter(function(x){return x.estado==='BORRADOR';}).length;
    modal({t:'Enviar a aprobación',ic:'enviar',icc:'ic-mor',ok:'Enviar al Master',b:'<p>Se enviará el <b>grupo '+esc(lt.tipo)+'</b> de '+esc(mesTxt(lt.periodo))+' al Master: <b>'+(+t.n_listas||0)+' líneas listas por '+clp(t.monto_listas)+'</b>.</p><p>El motor recalcula todo antes de congelarlo.'+(nr?' <b>'+nr+' línea(s) no listas</b> quedarán EXCLUIDAS al aprobar.':'')+'</p>',
      cb:function(){ejecutar('facturacion_lote_enviar_revision',{p_lote:lt.id},I('enviar','ic-mor')+' Grupo en espera de aprobación. Se avisó al Master.',true);return false;}});return;}
  if(act==='aprobar'){var t2=lt.totales||{};
    modal({t:'Aprobar grupo '+lt.tipo,ic:'aprobar',icc:'ic-ver',ok:'Aprobar grupo',b:'<p>Apruebas <b>'+(+t2.n_listas||0)+' facturas por '+clp(t2.monto_listas)+'</b> (diferencia vs mes anterior '+sig(t2.diferencia)+').</p><p>Se envía la huella de lo que estás viendo: si el grupo cambió, el motor lo rechaza y tendrás que recargar.</p>',
      cb:function(){ejecutar('facturacion_lote_aprobar',{p_lote:lt.id,p_huella:lt.huella_revision},I('aprobar','ic-ver')+' Grupo aprobado. El facturador ya puede emitirlo al SII.',true);return false;}});return;}
  if(act==='devolver'){modal({t:'Devolver con comentario',ic:'devolver',icc:'ic-amb',ok:'Devolver al facturador',b:'<p>El grupo vuelve a <b>Devuelto</b> y el facturador recibe tu comentario.</p><label for="mCom">Comentario (obligatorio, mínimo 5 caracteres)</label><textarea id="mCom" maxlength="2000" placeholder="Ej.: revisar la diferencia de un cliente antes de reenviar"></textarea>',
    cb:function(){var v=$('mCom').value.trim();if(v.length<5){modal.error(ERRORES.COMENTARIO_OBLIGATORIO);$('mCom').focus();return false;}ejecutar('facturacion_lote_devolver',{p_lote:lt.id,p_comentario:v},I('devolver','ic-amb')+' Grupo devuelto con comentario.',true);return false;}});return;}
  if(act==='anular'){modal({t:'Anular grupo',ic:'basura',icc:'ic-roj',ok:'Anular grupo',cls:'peligro',b:'<p>Se anulará el <b>grupo '+esc(lt.tipo)+'</b> completo. Solo es posible porque no hay facturas emitidas. Después se puede preparar uno nuevo para el mismo período.</p><label for="mMot">Motivo (obligatorio, mínimo 10 caracteres)</label><textarea id="mMot" maxlength="1000" placeholder="Ej.: se preparó con la UF equivocada"></textarea>',
    cb:function(){var v=$('mMot').value.trim();if(v.length<10){modal.error(ERRORES.MOTIVO_OBLIGATORIO);$('mMot').focus();return false;}ejecutar('facturacion_lote_anular',{p_lote:lt.id,p_motivo:v},I('basura','ic-roj')+' Grupo anulado.',true);return false;}});return;}
  if(act==='trabajadores'&&l){modal({t:'Trabajadores de '+mesTxt(lt.periodo),ic:'lapiz',icc:'ic-ama',ok:'Guardar dato manual',b:'<p><b>'+esc(l.razon_social)+'</b> no tiene reporte de remuneraciones finalizado. Ingresa la cantidad liquidada en el mes.</p><label for="mTrab">Trabajadores liquidados</label><input id="mTrab" type="number" min="0" max="100000" step="1" inputmode="numeric" value="'+(l.n_trabajadores!=null?l.n_trabajadores:'')+'"><label for="mNota">Nota (obligatoria, mínimo 5 caracteres)</label><textarea id="mNota" maxlength="500" placeholder="Ej.: dato confirmado con el analista de RRHH">'+esc(l.origen_trabajadores==='MANUAL'?l.trab_manual_nota||'':'')+'</textarea><p style="margin-top:10px">Quedará la alerta <b>Dato manual</b> con tu nombre y la fecha.</p>',
    cb:function(){var n=$('mTrab').value.trim(), v=$('mNota').value.trim();if(!/^\d+$/.test(n)||+n>100000){modal.error('Ingresa una cantidad entera entre 0 y 100.000.');$('mTrab').focus();return false;}if(v.length<5){modal.error(ERRORES.NOTA_OBLIGATORIA);$('mNota').focus();return false;}
      ejecutar('facturacion_trabajadores_registrar',{p_linea:l.id,p_n:+n,p_nota:v},I('lapiz','ic-ama')+' Trabajadores guardados para '+esc(l.razon_social)+'.',true);return false;}});return;}
  if(act==='adicional'&&l){modal({t:'Agregar adicional del mes',ic:'mas',icc:'ic-ver',ok:'Agregar',b:'<p>Cobro extra solo para este mes en <b>'+esc(l.razon_social)+'</b>. Saldrá como una línea más del DTE.</p><label for="mG">Glosa (3 a 80 caracteres)</label><input id="mG" maxlength="80" placeholder="Ej.: Emisión de documentos"><label for="mD">Detalle (opcional)</label><input id="mD" maxlength="300" placeholder="Ej.: Emisión de 50 documentos en el mes"><label for="mM">Monto en pesos</label><input id="mM" type="number" min="1" step="1" inputmode="numeric" placeholder="25000">',
    cb:function(){var g=$('mG').value.trim(), m=$('mM').value.trim(), d=$('mD').value.trim();if(g.length<3||g.length>80){modal.error(ERRORES.GLOSA_INVALIDA);$('mG').focus();return false;}if(!/^\d+$/.test(m)||+m<=0){modal.error(ERRORES.MONTO_INVALIDO);$('mM').focus();return false;}
      ejecutar('facturacion_adicional_agregar',{p_linea:l.id,p_glosa:g,p_monto:+m,p_detalle:d||null},I('mas','ic-ver')+' Adicional agregado a '+esc(l.razon_social)+'.',true);return false;}});return;}
  if(act==='quitar-adicional'){var ad=null;Object.keys(S.adic).forEach(function(k){S.adic[k].forEach(function(a){if(a.id===+id)ad=a;});});if(!ad)return;
    modal({t:'Quitar adicional',ic:'basura',icc:'ic-roj',ok:'Quitar',cls:'peligro',b:'<p>Se quitará <b>'+esc(ad.glosa)+'</b> ('+clp(ad.monto)+') y la línea se recalcula.</p>',
      cb:function(){ejecutar('facturacion_adicional_eliminar',{p_adicional:ad.id},I('basura','ic-roj')+' Adicional quitado.',true);return false;}});return;}
}

/* ── FACT-REAL-SIMPLE: emitir el grupo APROBADO al SII, una línea por llamada (Edge facturacion-emitir · emitir_linea).
   Todas las reglas viven en el servidor (facturacion_emision_reclamar): grupo aprobado, línea LISTA y aprobada, huella intacta,
   nunca reemite (idempotency_key por línea). Secuencial; se DETIENE ante un resultado incierto o un error para revisar. ── */
function porEmitir(){return S.lineas.filter(function(x){return x.estado==='LISTA'&&!!x.aprobada_at;});}
function emitirGrupo(){
  var lt=S.lote, ls=porEmitir();
  if(!lt||!ls.length||!esFact())return;
  var monto=ls.reduce(function(a,x){return a+(+x.total_clp||0);},0);
  modal({t:'Emitir el grupo '+lt.tipo+' al SII',ic:'factura',icc:'ic-roj',ok:'Emitir '+ls.length+' factura(s)',cls:'pri fa-btn-real',
    b:'<p>Se emitirán <b>'+ls.length+' factura(s) reales</b> por <b>'+clp(monto)+'</b> al SII, con fecha <b>'+fFecha(lt.fecha_emision)+'</b>.</p>'
     +'<p>Se emiten una por una. Ninguna se emite dos veces: si una queda con resultado incierto, la emisión se detiene para revisarla.</p>'
     +'<p>Después: «Traer PDF y XML», «Consultar estado SII» y «Enviar correos del grupo».</p>'
     +'<label for="mConfE">Escribe <b>EMITIR</b> para confirmar</label><input id="mConfE" autocomplete="off" spellcheck="false" placeholder="EMITIR">',
    cb:function(){if($('mConfE').value.trim().toUpperCase()!=='EMITIR'){modal.error('Escribe EMITIR para confirmar.');return false;}
      cerrarModal();correrEmision(ls.map(function(x){return x.id;}));return false;}});
}
function correrEmision(ids){
  if(S.ocupado)return;S.ocupado=true;render();
  var ok=0, i=0, parada=null;
  function paso(){
    if(i>=ids.length)return Promise.resolve();
    var id=ids[i++];
    return edgeMensual('emitir_linea',{linea_id:id}).then(function(r){
      if(r&&r.estado==='EMITIDA'){ok++;toast(I('factura','ic-ver')+' Emitiendo… '+ok+' de '+ids.length);return paso();}
      parada=(r&&r.codigo)||(r&&r.estado)||'RESULTADO_DESCONOCIDO';return null;
    }).catch(function(e){parada=e.codigo||e.message||'ERROR';});
  }
  return paso().then(function(){
    S.ocupado=false;
    toast(parada?I('alerta','ic-amb')+' Emisión detenida: '+ok+' de '+ids.length+' emitida(s). Motivo: '+esc(String(txtDoc(parada)).replace(/\.?\s*$/,'.'))+' Revisa la línea y vuelve a presionar «Emitir al SII» (lo emitido no se repite).'
      :I('check','ic-ver')+' Listo: '+ok+' factura(s) emitidas al SII. Sigue con «Traer PDF y XML».');
    return cargar();
  });
}

/* ── [F1a-DOC/CORREO] Documentos oficiales, estado SII y correo de la factura mensual ─────────────────────
   Todo pasa por la Edge facturacion-emitir con el JWT del usuario (sbH): el bucket es privado y el navegador nunca lo
   toca. Ver PDF/XML: quien puede leer Facturación. Traer documentos, estado SII y correo: facturador o Master.
   Correo de prueba a info@contadoor.cl y resolver un correo incierto: solo el Master. Un solo correo por factura
   (las reglas viven en el SQL: facturacion_correo_preparar). */
var EDGE=(typeof SB_URL!=='undefined'?SB_URL:'')+'/functions/v1/facturacion-emitir';
function edgeMensual(accion,extra){
  if(DEMO)return Promise.reject(Object.assign(new Error('DEMO'),{codigo:'DEMO'}));
  var h;try{h=sbH();}catch(e){return Promise.reject(e);}
  return fetch(EDGE,{method:'POST',headers:h,body:JSON.stringify(Object.assign({accion:accion},extra||{}))}).then(function(r){
    return r.json().catch(function(){return {};}).then(function(j){if(!r.ok){var e=new Error(j.error||('HTTP '+r.status));e.codigo=j.error;throw e;}return j;});
  });
}
var COD_DOC={
  DEMO:'No disponible en la demostración local.',SIN_PERMISO:'No tienes permiso para ver documentos de Facturación.',SOLO_FACTURADOR:ERRORES.SOLO_FACTURADOR,SOLO_MASTER:ERRORES.SOLO_MASTER,
  SIN_DOCUMENTOS:'Esta factura aún no tiene su PDF y XML oficiales guardados. Usa "Traer PDF y XML".',DOCUMENTO_ALTERADO:'El archivo guardado no coincide con su huella: no se muestra. Avisa a soporte.',
  LECTURA_NO_HABILITADA_EN_EDGE:'La lectura de documentos reales está apagada (candado de lectura). Se enciende con el GO de la fase 3.',
  CONFIG_PROD_INCOMPLETA:'Falta la clave de OpenFactura en la Edge (se carga solo con GO).',
  DOCUMENTOS_INVALIDOS:'El PDF/XML descargado NO calza con la factura emitida (huella, folio, total o RUT). No se guardó: revisa la evidencia.',
  HUELLA_AMBIGUA:'Hay más de una respuesta de emisión para el folio: revisión manual.',PDF_NO_DISPONIBLE:'OpenFactura aún no entrega el PDF; intenta en unos minutos.',
  XML_NO_DISPONIBLE:'OpenFactura aún no entrega el XML; intenta en unos minutos.',CORREO_NO_HABILITADO:'El envío de correos de facturas reales está APAGADO. Lo enciende el Master con el GO.',
  CORREO_AUTO_APAGADO:'El envío automático está apagado.',
  CORREO_YA_ENVIADO:'Este correo ya se envió: nunca se manda dos veces.',CORREO_EN_CURSO:'El correo se está enviando ahora mismo. Espera unos segundos y recarga.',
  CORREO_INCIERTO:'No se sabe si el correo salió (corte o timeout). El Master revisa "Enviados" de reportes@ y lo resuelve: no se reenvía solo.',
  CORREO_MAX_INTENTOS:'Ya hubo 3 envíos rechazados por Microsoft para esta factura: Gestoor no lo intenta más. Revisa el correo de la ficha del cliente y avisa a soporte.',SII_RECHAZADO:'El SII rechazó este DTE: no se envía aviso al cliente.',
  ESPERA_ESTADO_SII:'Primero consulta el estado SII (debe estar aceptado).',DESTINO_NO_PERMITIDO:'El destino no coincide con el correo aprobado en la factura.',
  SIN_DOCUMENTOS_CORREO:'Faltan el PDF y el XML oficiales.',AZURE_NO_CONFIGURADO:'El correo (Microsoft 365) no está configurado en la Edge.',
  REMITENTE_INVALIDO:'El remitente configurado no es una casilla @contadoor.cl.',NO_INCIERTO:'Ese correo no está incierto: no hay nada que resolver.',
  SII_NO_ACEPTADO:'El SII aún no acepta esta factura (o no hay consulta válida): no se envía aviso.',
  SII_REPAROS_REVISION:'Aceptada con reparos que no son solo el de fecha (o no identificados): queda DETENIDA para revisión manual.',
  CANCELADO_ANTES_DE_ENVIAR:'Se canceló antes de enviar (interruptor apagado, estado SII cambió o reclamo vencido). No salió y no cuenta como intento; se puede volver a enviar.',
  PREVIA_CAMBIO:'La lista cambió desde que la revisaste (otra persona actuó o cambió un estado). Vuelve a abrir "Enviar correos del grupo".',
  PREVIA_OBLIGATORIA:'Primero revisa la lista del servidor ("Enviar correos del grupo").',
  CORREO_BLOQUEADO_EN_EDGE:'El envío real está bloqueado en el servidor hasta la autorización formal (GO). No salió nada.',
  ALMACEN_OBJETO_DISTINTO:'Ya existe un archivo distinto guardado para esta factura: no se sobrescribe. Revisión manual.',
  ALMACEN_SUBIR_FALLIDO:'No se pudo guardar el archivo. Reintenta: lo ya guardado se reutiliza.',
  DOCUMENTO_NO_DISPONIBLE:'El archivo no está en el almacenamiento. Avisa a soporte.',TAMANO_EXCEDIDO:'El documento supera el tamaño permitido: revisión manual.',
  EVIDENCIA_INSUFICIENTE:'Para marcar "no salió" se necesita la traza de mensajes de Exchange: la ausencia en Enviados no lo prueba.',
  EVIDENCIA_REF_OBLIGATORIA:'Indica el id de la traza o del mensaje (mínimo 6 caracteres).',LINEA_NO_PERTENECE_AL_LOTE:'La factura no pertenece a este grupo.',
  SOLICITUD_INVALIDA:'La solicitud de prueba venció o no corresponde. Vuelve a intentarlo.',
  CORREO_REQUIERE_REVISION:'El envío anterior fue rechazado por Microsoft (solicitud o configuración): las tandas no lo reintentan. Corrige y usa "Enviar correo" en la factura.',
  PRUEBA_YA_RECLAMADA:'Esa prueba ya se está enviando o ya se envió: no se manda dos veces.',PRUEBA_EN_CURSO:'Ya hay una prueba de esta factura en curso. Espera su resultado.',
  SOLICITUD_VENCIDA:'La solicitud de prueba venció (15 min). Pide otra.',
  PRUEBA_INCIERTA_SIN_RESOLVER:'La prueba anterior de esta factura quedó incierta (no se sabe si llegó a info@). El Master la resuelve con evidencia antes de pedir otra.',
  REGISTRO_TARDIO:'La respuesta de Microsoft llegó tarde: la prueba queda incierta hasta que el Master la resuelva (revisa la bandeja de info@).',
  PRUEBA_NO_INCIERTA:'Esa prueba no está incierta: no hay nada que resolver.',PRUEBA_NO_EXISTE:'La prueba no existe.',
  CONJUNTO_INVALIDO:'La lista confirmada no es válida (vacía, repetida o con facturas de otro grupo). No se envió nada: vuelve a abrir "Enviar correos del grupo".',
  PREVIA_ERROR:'No se pudo verificar la lista en el servidor. No se envió nada; reintenta.',DESDE_INVALIDO:'Parámetro de avance inválido. Recarga la página.',
  CUERPO_DEMASIADO_GRANDE:'La solicitud es demasiado grande. Recarga la página.',FACTURA_INVALIDA:'Factura inválida. Recarga la página.',
  ALMACEN_BAJAR_FALLIDO:'No se pudo leer el archivo guardado (error del almacenamiento). No se muestra nada; reintenta o avisa a soporte.',
  ALMACEN_NO_EXISTE:'El archivo no está en el almacenamiento. Avisa a soporte.',ALMACEN_YA_EXISTE:'Ya hay un archivo guardado para esta factura: no se sobrescribe.',ESTADO_SII_NO_CALZA_CON_CUERPO:'La respuesta del SII no coincide con lo declarado: se registró como desconocida.'
};
function txtDoc(c){c=String(c||'').split(':')[0];
  if(c==='GRAPH_400'||c==='GRAPH_413'||c==='GRAPH_422')return 'Microsoft rechazó el correo por ser una solicitud inválida ('+c.slice(6)+'): no salió. Las tandas y el automático NO lo reintentan; revisa el correo de la ficha y, ya corregido, usa "Enviar correo" en la factura (máximo 3 envíos en total).';
  if(c==='GRAPH_401'||c==='GRAPH_403'||c==='GRAPH_404')return 'Microsoft rechazó la autorización o la casilla ('+c.slice(6)+'): no salió. Hay que corregir la configuración del correo (no es un problema pasajero); la tanda se detuvo.';
  if(c==='GRAPH_429')return 'Microsoft limitó los envíos por un momento (429): no salió. Ya se reintentó una vez; la tanda se detuvo. Reintenta en unos minutos (cada envío rechazado cuenta para el máximo de 3).';if(/^GRAPH_4\d\d$/.test(c))return 'Microsoft rechazó el correo ('+c.slice(6)+'): no salió. Las tandas y el automático NO lo reintentan; tras revisar, usa "Enviar correo" en la factura (máximo 3 envíos en total).';if(/^INCIERTO/.test(c))return COD_DOC.CORREO_INCIERTO;return COD_DOC[c]||ERRORES[c]||('Código: '+c);}
var SII_TXT={ACEPTADO:['SII aceptada','ok'],ACEPTADO_CON_REPAROS:['SII con reparos','pen'],PENDIENTE:['SII pendiente','inf'],RECHAZADO:['SII rechazada','err'],DESCONOCIDO:['SII sin dato','pen']};
function siiTxt(e){return SII_TXT[e]||['SII: '+String(e||'sin dato'),'pen'];}   // [FE-01] estado desconocido: nunca rompe el render
var CORREO_TXT={PENDIENTE:['Correo pendiente','pen'],ENVIANDO:['Enviando…','inf'],ENVIADO:['Correo enviado','ok'],FALLIDO:['Correo fallido','err']};
function opera(){return esFact()||esMaster();}
function correoIncierto(l){return (l.correo_estado==='FALLIDO'&&/^INCIERTO/.test(l.correo_error||''))||(l.correo_estado==='ENVIANDO'&&l.correo_reclamo_at&&(Date.now()-new Date(l.correo_reclamo_at).getTime())>10*60000);}
// "No instalado" (la migración F1a-DOC aún no está): tabla o función inexistente. Cualquier otro error se MUESTRA (FE-04).
// [A5-04] Solo códigos de "objeto inexistente" (no un 404 genérico): PGRST202/205 (función/tabla fuera del esquema), 42P01, 42883.
function noInstalado(e){var fx=e&&e.fx||{}, m=String(fx.message||(e&&e.message)||''), c=String(fx.code||'');return /^(PGRST202|PGRST205|42P01|42883)$/.test(c)||/Could not find the (function|table)|relation "[^"]+" does not exist/i.test(m);}
// [R12.1 A8-04/A6-06] Falla CERRADA: un error que no es "no instalado" se muestra y deja el envío sin elegibles; si una parte responde
// "no instalado" y otra sí está, la instalación está INCOMPLETA → aviso y nada enviable (nunca se asume que "no hay nada").
function cargarDocs(ids){
  var faltan=0, hay=0;
  var aviso=function(e){if(noInstalado(e)){faltan++;return;}S.docsAviso='No se pudo leer el estado de documentos y correo: '+mensajeError(e);};
  var instaladoOk=function(){hay++;};
  var p1=API.get('facturacion_consultas_proveedor?select=linea_id,tipo,resumen,referencia,creado_at&tipo=eq.ESTADO_SII&linea_id=in.('+ids.join(',')+')&order=creado_at.desc')
    .then(function(rows){instaladoOk();S.sii={};(rows||[]).forEach(function(r){if(!S.sii[r.linea_id])S.sii[r.linea_id]=Object.assign({at:r.creado_at},r.resumen||{});});}).catch(function(e){S.sii={};aviso(e);});
  var p2=API.get('facturacion_parametros?select=*&id=eq.1').then(function(r){S.par=(r&&r[0])||null;}).catch(function(e){S.par=null;aviso(e);});
  // [R12.1 C01] Pruebas de correo INCIERTAS sin resolver (o RECLAMADAS vencidas): el Master las resuelve antes de pedir otra.
  S.pruebaInc={};
  var p4=esMaster()?API.get('facturacion_correo_pruebas?select=id,linea_id,estado,reclamado_at,resuelto_at&resuelto_at=is.null&estado=in.(INCIERTA,RECLAMADA)&linea_id=in.('+ids.join(',')+')')
    .then(function(rows){instaladoOk();(rows||[]).forEach(function(r){if(r.estado==='INCIERTA'||(r.reclamado_at&&(Date.now()-new Date(r.reclamado_at).getTime())>10*60000))S.pruebaInc[r.linea_id]=r;});})
    .catch(function(e){aviso(e);}):Promise.resolve();
  // Decisión del SERVIDOR por línea (destinatario autorizado, SII, elegible) — solo facturador/Master y con el grupo emitido.
  var p3=(opera()&&S.lineas.some(function(l){return l.estado==='EMITIDA';}))?API.rpc('facturacion_correo_previa',{p_lote:S.lote.id}).then(function(r){instaladoOk();S.previa=r||null;}).catch(function(e){S.previa=null;aviso(e);}):Promise.resolve();
  return Promise.all([p1,p2,p3,p4]).then(function(){
    if(faltan&&hay){S.previa=null;S.docsAviso='La instalación de documentos y correo está INCOMPLETA (una parte responde y otra no existe). No se envía nada hasta corregirla: avisa a soporte.';}
  });
}
function previaDe(id){var p=S.previa&&S.previa.lineas||[];for(var i=0;i<p.length;i++)if(+p[i].linea_id===+id)return p[i];return null;}
function enRevision(l){var p=previaDe(l.id);return !!(p&&/^SII_REPAROS_REVISION/.test(p.sii||''));}   // decisión SII del servidor (independiente del interruptor)
function miniDoc(l){
  var sii=S.sii[l.id], c=CORREO_TXT[l.correo_estado]||[l.correo_estado,''], h='<span class="mini-est"><span class="mini">Folio '+esc(l.of_folio||'—')+'</span>';
  if(l.doc_estado==='OBTENIDOS')h+='<button type="button" class="mini mini-btn" data-act="ver-pdf" data-id="'+l.id+'" aria-label="Ver PDF de la factura '+esc(l.of_folio)+'">'+I('pdf','ic-ver')+'Ver PDF</button>';
  else h+='<span class="mini"><span class="dot '+(l.doc_estado==='ERROR'?'err':'pen')+'"></span>PDF/XML '+(l.doc_estado==='ERROR'?'con error':'pendiente')+'</span>';
  if(enRevision(l))h+='<span class="mini" title="'+esc(txtDoc('SII_REPAROS_REVISION'))+'"><span class="dot err"></span>Revisión manual (reparo)</span>';
  else if(sii)h+='<span class="mini" title="'+esc((sii.texto_estado||'')+((sii.reparos||[]).length?' · '+sii.reparos.join(' · '):''))+'"><span class="dot '+siiTxt(sii.estado)[1]+'"></span>'+siiTxt(sii.estado)[0]+'</span>';
  h+='<span class="mini"'+(l.correo_destino?' title="'+esc(l.correo_destino)+'"':'')+'><span class="dot '+(correoIncierto(l)?'pen':c[1])+'"></span>'+(correoIncierto(l)?'Correo incierto':c[0])+'</span>';
  return h+'</span>';
}
// 28-11: el selector Real / Prueba es el de FACT-VER-REAL (selectorModo/verReal, ya publicado); este queda sin efecto.
function renderModo(){return false;}
function renderDocs(){
  var box=$('fxDocs');if(!box)return;
  var em=S.lineas.filter(function(l){return l.estado==='EMITIDA';});
  if(!S.lote||!em.length||S.vista==='ADICIONAL'){box.hidden=true;box.innerHTML='';return;}
  box.hidden=false;
  var n=em.length, cnt=function(f){return em.filter(f).length;};
  var dOk=cnt(function(l){return l.doc_estado==='OBTENIDOS';}), dErr=cnt(function(l){return l.doc_estado==='ERROR';});
  var sOk=cnt(function(l){var x=S.sii[l.id];return x&&x.estado==='ACEPTADO';}), sRep=cnt(function(l){var x=S.sii[l.id];return x&&x.estado==='ACEPTADO_CON_REPAROS';}), sRec=cnt(function(l){var x=S.sii[l.id];return x&&x.estado==='RECHAZADO';});
  var sRev=cnt(enRevision);
  var cOk=cnt(function(l){return l.correo_estado==='ENVIADO';}), cInc=cnt(correoIncierto), cFal=cnt(function(l){return l.correo_estado==='FALLIDO'&&!correoIncierto(l);});
  var par=S.par||{}, instalado=par.correo_envio_habilitado!==undefined;
  var envio=esProd()?par.correo_envio_habilitado===true:true;
  var barra=function(v,t,cls){var pct=t?Math.round(v*100/t):0;return '<div class="dc-barra"><span class="'+cls+'" style="width:'+pct+'%"></span></div>';};
  var kpi=function(icn,icc,tit,v,t,cls,sub){return '<div class="dc-kpi"><div class="dc-t">'+I(icn,icc)+'<b>'+tit+'</b></div><div class="dc-v cifra">'+v+' <small>de '+t+'</small></div>'+barra(v,t,cls)+'<div class="dc-s">'+sub+'</div></div>';};
  var interruptor=!instalado?'<span class="chip c-cubre" title="La migración F1a-DOC aún no está instalada">Correo: por instalar</span>'
    :'<span class="chip '+(par.correo_envio_habilitado?'c-nuevo':'c-var')+'">'+(par.correo_envio_habilitado?'Envío real ENCENDIDO':'Envío real APAGADO')+'</span>'
     +'<span class="chip '+(par.correo_auto_habilitado?'c-nuevo':'c-cubre')+'">'+(par.correo_auto_habilitado?'Automático (al aceptar el SII): sí':'Automático (al aceptar el SII): no')+'</span>';
  // [FE-11/12] Lo enviable lo decide el SERVIDOR (facturacion_correo_previa): nunca se calcula en el navegador.
  var pendDoc=n-dOk-dErr, pendSii=n-sOk-sRep-sRec, pendCorreo=S.previa?(+S.previa.elegibles||0):0;
  var b=btn({txt:'Traer PDF y XML'+(pendDoc?' ('+pendDoc+')':''),ic:'bajar',icc:'ic-ver',ok:opera()&&pendDoc>0,act:'tanda-docs',tip:!opera()?'Solo el facturador o el Master.':(pendDoc?'Descarga de OpenFactura los documentos oficiales y los valida contra la huella guardada al emitir. Nunca reemite.':'Todas las facturas ya tienen su PDF y XML.')})
    +btn({txt:'Consultar estado SII',ic:'sii',icc:'ic-cel',ok:opera(),act:'tanda-sii',tip:opera()?'Consulta en OpenFactura el estado de cada factura en el SII (aceptada, con reparos o rechazada) y guarda la evidencia.':'Solo el facturador o el Master.'})
    +btn({txt:'Enviar correos del grupo'+(pendCorreo?' ('+pendCorreo+')':''),ic:'correo',icc:'ic-mor',cls:'pri',ok:opera()&&envio&&pendCorreo>0,act:'tanda-correo',
      tip:!opera()?'Solo el facturador o el Master.':(!envio?'El envío real está apagado: lo enciende el Master con el GO.':(pendCorreo?'Muestra la lista del servidor (destinatarios y montos) para confirmar; un solo correo por factura.':'El servidor no tiene facturas elegibles (documentos, SII aceptado y correo pendiente).'))})
    +(esMaster()?btn({txt:'Configurar correo',ic:'escudo',icc:'ic-amb',ok:instalado,act:'config-correo',tip:instalado?'Enciende o apaga el envío real y el automático (firma corporativa Asesorías Contadoor Ltda.).':'Disponible cuando se instale la migración F1a-DOC.'}):'');
  box.innerHTML='<div class="g-sec-h"><i class="ic placa ic-ver" data-ic="pdf"></i><h2>Documentos y <span>correo</span></h2><div class="chips" style="margin-left:auto">'+interruptor+'</div></div>'
    +(S.docsAviso?'<div class="fx-aviso" role="alert" style="background:rgba(224,122,110,.08);border-color:rgba(224,122,110,.4)">'+I('alerta','placa ic-roj')+'<div><b>Atención.</b><p>'+esc(S.docsAviso)+'</p></div></div>':'')
    +'<div class="dc-grid">'
    +kpi('pdf','ic-ver','PDF y XML oficiales',dOk,n,'v',dErr?'<span style="color:var(--roj)">'+dErr+' con error (revisa el detalle)</span>':(pendDoc?pendDoc+' por traer':'Todos guardados y validados'))
    +kpi('sii','ic-cel','Aceptadas por el SII (sin reparos)',sOk,n,'c',(sRep?sRep+' con reparos'+(sRev?' (<span style="color:var(--roj)">'+sRev+' en revisión manual</span>)':'')+' · ':'')+(sRec?'<span style="color:var(--roj)">'+sRec+' rechazadas</span> · ':'')+(pendSii?pendSii+' sin consultar, pendientes o sin dato':''))
    +kpi('correo','ic-mor','Correos enviados',cOk,n,'m',(cInc?'<span style="color:var(--amb)">'+cInc+' incierto(s) (los resuelve el Master)</span> · ':'')+(cFal?cFal+' fallido(s) · ':'')+(esProd()?'a los correos de la ficha':'en prueba: solo a info@contadoor.cl'))
    +'</div><div class="dc-acc">'+b+'</div>';
}
function bajarB64(b64,tipo){var bin=atob(b64),u=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return URL.createObjectURL(new Blob([u],{type:tipo==='pdf'?'application/pdf':'application/xml'}));}
function verDoc(l,tipo){
  // La ventana se abre en el mismo clic (si no, el navegador la bloquea) y luego recibe el PDF.
  var w=tipo==='pdf'?window.open('','_blank'):null;
  if(w){try{w.document.title='Factura '+l.of_folio;w.document.body.innerHTML='<p style="font:15px Inter,Arial,sans-serif;color:#5C4A5D;padding:28px">Abriendo la factura N° '+esc(l.of_folio)+'…</p>';}catch(e){}}
  return edgeMensual('ver_documento',{linea_id:l.id,tipo:tipo}).then(function(r){
    var url=bajarB64(r.b64,tipo);
    if(w){w.location.href=url;}else{var a=document.createElement('a');a.href=url;a.download=r.nombre;document.body.appendChild(a);a.click();a.remove();}
    setTimeout(function(){URL.revokeObjectURL(url);},120000);
  }).catch(function(e){if(w)try{w.close();}catch(x){}toast(I('alerta','ic-amb')+' '+esc(txtDoc(e.codigo||e.message)));});
}
function correrDoc(p,okTxt){
  if(S.ocupado)return;S.ocupado=true;render();
  return p.then(function(r){S.ocupado=false;cerrarModal();toast(okTxt(r));return cargar();})
    .catch(function(e){S.ocupado=false;var m=txtDoc(e.codigo||e.message);if($('modal').classList.contains('on'))modal.error(m);else toast(I('alerta','ic-amb')+' '+esc(m));render();});
}
// Tandas de 10 (la Edge no procesa más por llamada) [R12-04]. TODAS avanzan con cursor (desde_id → ultimo_id), así una factura que no
// avanza no se repite. En el envío masivo la huella y el conjunto confirmado son los MISMOS en todas las vueltas (lista cerrada).
// [R12.1 C03] Resultado final (sumando vueltas). Se distingue RECORRIDO TERMINADO (la Edge ya no tiene más facturas que mirar) de
// OBJETIVO CUMPLIDO (todas las recorridas quedaron listas):
//   DETENIDA    → la Edge se detuvo (configuración, Graph, cambio de lista): NO terminó.
//   INCOMPLETA  → la última vuelta fue PARCIAL (quedan facturas), no avanzó el cursor, se llegó al límite de vueltas o el resultado es
//                 desconocido: NO terminó, aunque ok === proc. Se vuelve a presionar para continuar (el cursor parte de nuevo y lo hecho
//                 no se repite).
//   COMPLETA    → terminó el recorrido y TODAS las recorridas quedaron listas (proc > 0).
//   CON_AVISOS / SIN_AVANCE → terminó el recorrido, pero algunas / ninguna quedaron listas (revisar el detalle).
//   SIN_PENDIENTES → terminó y no había nada que hacer.
var TANDA_TXT={COMPLETA:['check','ic-ver','completa: todas las recorridas quedaron listas'],CON_AVISOS:['alerta','ic-amb','recorrido terminado con avisos (no todas quedaron listas)'],
  DETENIDA:['alerta','ic-amb','detenida (no terminó el recorrido)'],SIN_AVANCE:['alerta','ic-roj','recorrido terminado sin avance: revisa el detalle de cada factura'],
  INCOMPLETA:['alerta','ic-amb','NO terminó el recorrido: vuelve a presionar para continuar'],SIN_PENDIENTES:['check','ic-ver','no había facturas pendientes']};
var TANDA_MAX_VUELTAS=60;
function finTanda(r,ok,proc){
  r=r||{};
  if(r.resultado==='DETENIDA')return 'DETENIDA';
  var termino=(r.resultado==='COMPLETA'||r.resultado==='CON_AVISOS'||r.resultado==='SIN_AVANCE')&&!(+r.quedan>0);
  if(!termino)return 'INCOMPLETA';   // PARCIAL (por límite de vueltas o cursor sin avance), quedan > 0 o resultado desconocido
  if(proc===0)return 'SIN_PENDIENTES';
  return ok===proc?'COMPLETA':(ok===0?'SIN_AVANCE':'CON_AVISOS');
}
function tanda(accion,titulo,extra){
  if(S.ocupado||!S.lote)return;S.ocupado=true;render();
  var proc=0, ok=0, desde=0, vueltas=0, ult=null, avisos=0, sii={ACEPTADO:0,ACEPTADO_CON_REPAROS:0,PENDIENTE:0,SIN_INFO:0,RECHAZADO:0};
  function paso(){
    vueltas++;
    var b={lote_id:S.lote.id,desde_id:desde};if(accion==='correo_lote'){b.huella=extra.huella;b.lineas_autorizadas=extra.ids;}
    return edgeMensual(accion,b).then(function(r){
      ult=r;var p=r.procesadas||[];proc+=p.length;
      // En la consulta SII "lista" = estado conocido (aceptada, con reparos, pendiente o rechazada); sin información NO cuenta como lista.
      ok+=accion==='estado_lote'?p.filter(function(x){return /^(ACEPTADO|ACEPTADO_CON_REPAROS|PENDIENTE|RECHAZADO)$/.test(x.estado_sii||'');}).length:(+r.exitosas||0);
      // [R12.1 A3-04] desglose SII de lo consultado en esta tanda (todo lo que no es un estado final conocido = sin información).
      if(accion==='estado_lote')p.forEach(function(x){var e=x.estado_sii;sii[(e==='ACEPTADO'||e==='ACEPTADO_CON_REPAROS'||e==='PENDIENTE'||e==='RECHAZADO')?e:'SIN_INFO']++;});
      avisos+=p.filter(function(x){return x.codigo&&x.documentos!=='OBTENIDOS'&&x.correo!=='ENVIADO'&&!x.estado_sii;}).length;
      var avanzo=(+r.ultimo_id||0)>desde;desde=+r.ultimo_id||desde;
      toast(I('repetir','ic-cel')+' '+esc(titulo)+': '+ok+' listo(s)'+(r.quedan?' · quedan '+r.quedan:''));
      if(r.resultado==='PARCIAL'&&avanzo&&vueltas<TANDA_MAX_VUELTAS)return paso();
      return r;
    });
  }
  return paso().then(function(r){
    S.ocupado=false;
    var fin=finTanda(r,ok,proc);
    var t=TANDA_TXT[fin];
    toast(I(t[0],t[1])+' '+esc(titulo)+' '+esc(t[2])+' ('+ok+' de '+proc+' recorrida(s) listas).'+(+r.quedan>0?' Quedan '+(+r.quedan)+' por recorrer.':'')
      +(accion==='estado_lote'?' SII: '+sii.ACEPTADO+' aceptada(s) · '+sii.ACEPTADO_CON_REPAROS+' con reparos · '+sii.PENDIENTE+' pendiente(s) · '+sii.SIN_INFO+' sin información · '+sii.RECHAZADO+' rechazada(s).':'')
      +(r.detenida?' Motivo: '+esc(txtDoc(r.detenida)):'')+(avisos?' '+avisos+' con aviso (ver el detalle de cada factura).':''));
    return cargar();
  }).catch(function(e){S.ocupado=false;toast(I('alerta','ic-amb')+' '+esc(txtDoc(e.codigo||e.message)));render();});
}
window.FX_DOC={finTanda:finTanda,txtDoc:txtDoc};   // [R12.1] lógica pura expuesta (como FX_UTIL) para las pruebas
function bloqueDocDrawer(l){
  if(l.estado!=='EMITIDA')return '';
  var sii=S.sii[l.id], c=CORREO_TXT[l.correo_estado]||[l.correo_estado,''], inc=correoIncierto(l);
  var fila=function(icn,icc,t,v){return '<div class="dc-fila">'+I(icn,icc)+'<span>'+t+'</span><b>'+v+'</b></div>';};
  var acc=(l.doc_estado==='OBTENIDOS'?btn({txt:'Ver PDF',ic:'pdf',icc:'ic-ver',cls:'sm pri',ok:true,act:'ver-pdf',id:l.id,tip:'Abre el PDF oficial (OpenFactura) guardado en Gestoor.'})+btn({txt:'Descargar XML',ic:'bajar',icc:'ic-cel',cls:'sm',ok:true,act:'ver-xml',id:l.id,tip:'XML firmado del DTE.'})
      :btn({txt:l.doc_estado==='ERROR'?'Reintentar PDF y XML':'Traer PDF y XML',ic:'bajar',icc:'ic-ver',cls:'sm',ok:opera(),act:'doc-linea',id:l.id,tip:opera()?'Los pide a OpenFactura por el token y los valida contra la huella de la emisión. Nunca reemite.':'Solo el facturador o el Master.'}))
    +btn({txt:'Estado SII',ic:'sii',icc:'ic-cel',cls:'sm',ok:opera(),act:'sii-linea',id:l.id,tip:'Consulta el estado de esta factura en el SII y guarda la evidencia.'})
    +(l.correo_estado!=='ENVIADO'&&!inc?btn({txt:'Enviar correo',ic:'correo',icc:'ic-mor',cls:'sm',ok:opera()&&l.doc_estado==='OBTENIDOS'&&(!esProd()||(S.par&&S.par.correo_envio_habilitado===true)),act:'correo-linea',id:l.id,
        tip:l.doc_estado!=='OBTENIDOS'?'Primero el PDF y el XML.':(esProd()&&!(S.par&&S.par.correo_envio_habilitado)?'El envío real está apagado.':'Envía el aviso con el PDF y el XML al correo aprobado en la factura.')}):'')
    +(esMaster()&&l.doc_estado==='OBTENIDOS'?btn({txt:'Prueba a info@',ic:'probeta',icc:'ic-amb',cls:'sm',ok:!(S.pruebaInc&&S.pruebaInc[l.id]),act:'prueba-linea',id:l.id,tip:S.pruebaInc&&S.pruebaInc[l.id]?COD_DOC.PRUEBA_INCIERTA_SIN_RESOLVER:'Envía este mismo correo SOLO a info@contadoor.cl, con una franja de prueba. No cuenta como el correo de la factura.'}):'')
    +(esMaster()&&S.pruebaInc&&S.pruebaInc[l.id]?btn({txt:'Resolver prueba incierta',ic:'escudo',icc:'ic-amb',cls:'sm',ok:true,act:'resolver-prueba',id:l.id,tip:'Revisa la bandeja de info@ (o la traza de Exchange) y marca si la prueba llegó.'}):'')
    +(esMaster()&&inc?btn({txt:'Resolver correo incierto',ic:'escudo',icc:'ic-amb',cls:'sm',ok:true,act:'resolver-correo',id:l.id,tip:'Revisa "Enviados" de reportes@ y marca si salió o no.'}):'');
  return '<div class="fx-aviso dc-dr">'+I('pdf','placa ic-ver')+'<div style="flex:1"><b>Factura N° '+esc(l.of_folio)+' · documentos y correo</b>'
    +fila('pdf','ic-ver','PDF y XML',l.doc_estado==='OBTENIDOS'?'Guardados y validados':(l.doc_estado==='ERROR'?'Con error: '+esc(txtDoc(l.doc_error)):'Pendientes'))
    +fila('sii','ic-cel','Estado SII',sii?esc(siiTxt(sii.estado)[0])+(sii.texto_estado?' · '+esc(sii.texto_estado):'')+((sii.reparos||[]).length?'<br><small>'+sii.reparos.map(esc).join('<br>')+'</small>':''):'Sin consultar')
    +fila('correo','ic-mor','Correo',(inc?'Incierto: '+esc(txtDoc('CORREO_INCIERTO')):esc(c[0]))+(l.correo_destino?' · '+esc(l.correo_destino):'')+(l.correo_enviado_at?' · '+esc(fHora(l.correo_enviado_at)):'')+(l.correo_estado==='FALLIDO'&&!inc&&l.correo_error?'<br><small>'+esc(txtDoc(l.correo_error))+'</small>':''))
    +'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">'+acc+'</div></div></div>';
}
function accionDoc(act,l){
  if(act==='ver-pdf'&&l){verDoc(l,'pdf');return true;}
  if(act==='ver-xml'&&l){verDoc(l,'xml');return true;}
  if(act==='doc-linea'&&l){correrDoc(edgeMensual('documentos_linea',{linea_id:l.id}),function(r){return r.documentos==='OBTENIDOS'?I('check','ic-ver')+' PDF y XML guardados y validados (folio '+esc(l.of_folio)+').':I('alerta','ic-amb')+' '+esc(txtDoc(r.codigo));});return true;}
  if(act==='sii-linea'&&l){correrDoc(edgeMensual('estado_linea',{linea_id:l.id}),function(r){return I('sii','ic-cel')+' Estado SII: '+esc(siiTxt(r.estado_sii)[0])+(r.texto?' · '+esc(r.texto):'');});return true;}
  if(act==='tanda-docs'){tanda('documentos_lote','PDF y XML');return true;}
  if(act==='tanda-sii'){tanda('estado_lote','Estado SII');return true;}
  if(act==='correo-linea'&&l){
    var pv=previaDe(l.id);
    modal({t:'Enviar el correo de la factura',ic:'correo',icc:'ic-mor',ok:'Enviar correo',b:'<p>Se enviará el aviso de la <b>factura N° '+esc(l.of_folio)+'</b> ('+clp(l.total_clp)+') de <b>'+esc(l.razon_social)+'</b> con el PDF y el XML adjuntos a:</p><p><b>'+esc(pv?pv.destino:'(sin confirmar por el servidor)')+'</b> <span class="sub">destinatario autorizado por el servidor</span></p>'
      +(pv&&!pv.elegible?'<p style="color:var(--amb)"><b>El servidor no la considera enviable ahora:</b> '+esc(txtDoc(pv.motivo))+'</p>':'')+'<p>Se envía una sola vez. Si algo falla, no se reenvía solo.</p>',
      cb:function(){correrDoc(edgeMensual('correo_linea',{linea_id:l.id}),function(r){return r.correo==='ENVIADO'?I('correo','ic-ver')+' Correo aceptado por Microsoft para '+esc(r.destino||'')+' (aceptado no es lo mismo que entregado).':I('alerta','ic-amb')+' '+esc(txtDoc(r.codigo));});return false;}});return true;}
  if(act==='prueba-linea'&&l){
    modal({t:'Correo de prueba a info@',ic:'probeta',icc:'ic-amb',ok:'Enviar prueba',b:'<p>Se envía el correo de la <b>factura N° '+esc(l.of_folio)+'</b> <b>solo a info@contadoor.cl</b>, con la franja de prueba que muestra a quién iría. No cuenta como el correo de la factura: el cliente no recibe nada.</p>',
      cb:function(){correrDoc(edgeMensual('correo_prueba_linea',{linea_id:l.id}),function(r){return r.correo_prueba==='ENVIADA'?I('probeta','ic-ver')+' Prueba enviada a info@contadoor.cl.':I('alerta','ic-amb')+' '+esc(txtDoc(r.codigo));});return false;}});return true;}
  if(act==='resolver-prueba'&&l&&S.pruebaInc&&S.pruebaInc[l.id]){
    var pi=S.pruebaInc[l.id];
    modal({t:'Resolver prueba incierta',ic:'escudo',icc:'ic-amb',ok:'Guardar',b:'<p>Prueba N° '+esc(pi.id)+' del correo de la factura N° '+esc(l.of_folio)+' (iba <b>solo a info@contadoor.cl</b>). Mientras no se resuelva, no se puede pedir otra prueba de esta factura.</p>'
      +'<p style="color:var(--amb)"><b>Ojo:</b> para marcar "no llegó" se necesita la <b>traza de mensajes de Exchange</b>.</p>'
      +'<label class="chk"><input type="radio" name="mResP" value="LLEGO"> Llegó (está en la bandeja de info@ o en la traza)</label><label class="chk"><input type="radio" name="mResP" value="NO_LLEGO"> No llegó (la traza de Exchange lo confirma)</label>'
      +'<label for="mEvTP">Evidencia</label><select id="mEvTP"><option value="TRAZA_EXCHANGE">Traza de mensajes de Exchange</option><option value="BUZON_INFO">Bandeja de info@ (solo sirve para "llegó")</option></select>'
      +'<label for="mEvRP">Id de la traza o del mensaje (obligatorio)</label><input id="mEvRP" maxlength="200" autocomplete="off">'
      +'<label for="mMotP">Qué viste (obligatorio, mínimo 10 caracteres)</label><textarea id="mMotP" maxlength="700"></textarea>',
      cb:function(){var r=document.querySelector('input[name="mResP"]:checked'), t=$('mEvTP').value, ref=$('mEvRP').value.trim(), v=$('mMotP').value.trim();
        if(!r){modal.error('Elige si llegó o no.');return false;}
        if(r.value==='NO_LLEGO'&&t!=='TRAZA_EXCHANGE'){modal.error('Para marcar "no llegó" se necesita la traza de mensajes de Exchange.');return false;}
        if(ref.length<6){modal.error(COD_DOC.EVIDENCIA_REF_OBLIGATORIA);return false;}
        if(v.length<10){modal.error(ERRORES.MOTIVO_OBLIGATORIO);return false;}
        ejecutar('facturacion_correo_prueba_resolver',{p_prueba:pi.id,p_resultado:r.value,p_evidencia_tipo:t,p_evidencia_ref:ref,p_motivo:v},I('escudo','ic-amb')+' Prueba resuelta.',true);return false;}});return true;}
  if(act==='resolver-correo'&&l){
    modal({t:'Resolver correo incierto',ic:'escudo',icc:'ic-amb',ok:'Guardar',b:'<p>Correo de la factura N° '+esc(l.of_folio)+' (encabezado X-Gestoor-Factura: F1a-'+l.id+'-folio-'+esc(l.of_folio)+').</p>'
      +'<p style="color:var(--amb)"><b>Ojo:</b> que no aparezca en Enviados NO prueba que no salió. Para marcar "no salió" se necesita la <b>traza de mensajes de Exchange</b>.</p>'
      +'<label class="chk"><input type="radio" name="mRes" value="ENVIADO"> Salió (está en Enviados o en la traza)</label><label class="chk"><input type="radio" name="mRes" value="NO_ENVIADO"> No salió (la traza de Exchange lo confirma)</label>'
      +'<label for="mEvT">Evidencia</label><select id="mEvT"><option value="TRAZA_EXCHANGE">Traza de mensajes de Exchange</option><option value="ENVIADOS_BUZON">Enviados de reportes@ (solo sirve para "salió")</option></select>'
      +'<label for="mEvR">Id de la traza o del mensaje (obligatorio)</label><input id="mEvR" maxlength="200" autocomplete="off">'
      +'<label for="mMotR">Qué viste (obligatorio, mínimo 10 caracteres)</label><textarea id="mMotR" maxlength="700" placeholder="Ej.: la traza muestra entregado el 03-11 10:02"></textarea>',
      cb:function(){var r=document.querySelector('input[name="mRes"]:checked'), t=$('mEvT').value, ref=$('mEvR').value.trim(), v=$('mMotR').value.trim();
        if(!r){modal.error('Elige si salió o no.');return false;}
        if(r.value==='NO_ENVIADO'&&t!=='TRAZA_EXCHANGE'){modal.error(COD_DOC.EVIDENCIA_INSUFICIENTE);return false;}
        if(ref.length<6){modal.error(COD_DOC.EVIDENCIA_REF_OBLIGATORIA);return false;}
        if(v.length<10){modal.error(ERRORES.MOTIVO_OBLIGATORIO);return false;}
        ejecutar('facturacion_correo_resolver',{p_linea:l.id,p_resultado:r.value,p_evidencia_tipo:t,p_evidencia_ref:ref,p_motivo:v},I('escudo','ic-amb')+' Correo resuelto.',true);return false;}});return true;}
  if(act==='tanda-correo'){
    // [FE-11/12] La lista, los destinatarios y la huella vienen del SERVIDOR; lo que se confirma es exactamente eso.
    API.rpc('facturacion_correo_previa',{p_lote:S.lote.id}).then(function(pv){
      var real=esProd(), el=(pv.lineas||[]).filter(function(x){return x.elegible;}), no=(pv.lineas||[]).filter(function(x){return !x.elegible&&x.motivo!=='YA_ENVIADO';});
      var motivos={};no.forEach(function(x){var k=txtDoc(x.motivo);motivos[k]=(motivos[k]||0)+1;});
      var filas=el.map(function(x){return '<tr><td>N° '+esc(x.folio)+'</td><td>'+esc(x.destino)+'</td><td class="num">'+clp(x.total)+'</td></tr>';}).join('');
      modal({t:real?'Enviar los correos REALES del grupo':'Enviar los correos del grupo (prueba)',ic:'correo',icc:real?'ic-roj':'ic-mor',ok:'Enviar '+el.length+' correo(s)',cls:real?'pri fa-btn-real':'pri',
        b:'<p><b>'+el.length+' factura(s)</b> por '+clp(el.reduce(function(a,x){return a+(+x.total||0);},0))+', con el PDF y el XML, a estos destinatarios <b>autorizados por el servidor</b>:</p>'
         +'<div class="tabla-box" style="max-height:220px;overflow:auto"><table><thead><tr><th>Factura</th><th>Destinatario</th><th class="num">Total</th></tr></thead><tbody>'+(filas||'<tr><td colspan="3" class="ninguna">Ninguna elegible.</td></tr>')+'</tbody></table></div>'
         +(no.length?'<p class="sub" style="margin-top:8px">No se envían ahora: '+Object.keys(motivos).map(function(k){return motivos[k]+' · '+esc(k);}).join('<br>')+'</p>':'')
         +'<p>Si algo cambia mientras se envía (otra persona, un estado SII), se detiene. Un correo incierto nunca se reenvía solo. Tandas de 10.</p>'
         +(real?'<label for="mConf">Escribe <b>ENVIAR</b> para confirmar</label><input id="mConf" autocomplete="off" spellcheck="false" placeholder="ENVIAR">':''),
        cb:function(){if(!el.length){modal.error('No hay facturas elegibles.');return false;}if(real&&$('mConf').value.trim().toUpperCase()!=='ENVIAR'){modal.error('Escribe ENVIAR para confirmar.');return false;}
          cerrarModal();tanda('correo_lote','Correos',{huella:pv.huella,ids:el.map(function(x){return +x.linea_id;})});return false;}});
    }).catch(function(e){toast(I('alerta','ic-amb')+' '+esc(mensajeError(e)));});
    return true;}
  if(act==='config-correo'){
    var par=S.par||{};
    modal({t:'Configurar el correo de facturas',ic:'escudo',icc:'ic-amb',ok:'Guardar',
      b:'<label class="chk"><input type="checkbox" id="mEnv"'+(par.correo_envio_habilitado?' checked':'')+'> Envío de correos de facturas <b>reales</b> encendido</label>'
       +'<label class="chk"><input type="checkbox" id="mAuto"'+(par.correo_auto_habilitado?' checked':'')+'> Enviar automáticamente cuando el SII acepte la factura y pase los controles</label>'
       +'<p class="sub" style="margin:8px 0">Firma corporativa: <b>Asesorías Contadoor Ltda.</b> · Responder a <b>info@contadoor.cl</b>.</p>'
       +'<p class="sub" style="margin:0 0 8px">Encender aquí NO basta para facturas reales: el servidor además exige la autorización formal (candado que se carga solo con el GO). Mientras no esté, ningún correo real sale.</p>'
       +'<label for="mRef">Referencia del GO o motivo (obligatorio)</label><input id="mRef" maxlength="300" placeholder="Ej.: GO ChatGPT F1a-DOC fase 5, 04-11">',
      cb:function(){var e1=$('mEnv').checked, a1=$('mAuto').checked, r=$('mRef').value.trim();if(a1&&!e1){modal.error('El automático exige el envío encendido.');return false;}if(r.length<5){modal.error('Indica la referencia del GO (mínimo 5 caracteres).');return false;}
        ejecutar('facturacion_correo_fijar',{p_envio:e1,p_auto:a1,p_referencia:r},I('escudo','ic-amb')+' Correo configurado.',true);return false;}});
    return true;}
  return false;
}

/* ── Eventos ── */
function pintarIconosEstaticos(root){(root||document).querySelectorAll('[data-ic]').forEach(function(el){el.innerHTML=ic(el.getAttribute('data-ic'));el.removeAttribute('data-ic');});}
function pintarQuien(){
  var m=esMaster(), f=esFact();
  $('nomRol').textContent=S.yo&&S.yo.nombre?S.yo.nombre:(m?'Master':(f?'Facturador':'Lectura'));
  $('subRol').textContent=m?'aprueba · devuelve · anula':(f?'prepara · edita · envía':'solo lectura');
}
document.addEventListener('click',function(e){
  var m=e.target.closest('#mFoot [data-m]');
  if(m){if(m.getAttribute('data-m')==='si'&&modal.cb){if(modal.cb()===false)return;}cerrarModal();return;}
  var b=e.target.closest('[data-act]');
  if(b&&!b.disabled&&!e.target.closest('#vistaAdic,#ed,#pdf')){e.stopPropagation();accion(b.getAttribute('data-act'),b.getAttribute('data-id'));return;}
  var tr=e.target.closest('#tbody tr[data-id]');
  if(tr&&!e.target.closest('.tipw'))abrirDrawer(tr.getAttribute('data-id'));
});
document.addEventListener('DOMContentLoaded',function(){
  $('tbody').addEventListener('keydown',function(e){var tr=e.target.closest('tr[data-id]');if(tr&&e.target===tr&&(e.key==='Enter'||e.key===' ')){e.preventDefault();abrirDrawer(tr.getAttribute('data-id'));}});
  $('velo').addEventListener('click',cerrarDrawer);
  $('drCerrar').addEventListener('click',cerrarDrawer);
  $('mvelo').addEventListener('click',cerrarModal);
  document.addEventListener('keydown',function(e){if(e.key!=='Escape')return;
    if($('modal').classList.contains('on'))cerrarModal();
    else if($('pdf')&&$('pdf').classList.contains('on'))$('pdf').classList.remove('on');
    else if($('ed')&&$('ed').classList.contains('on')){if(window.FX_ADICIONAL)window.FX_ADICIONAL.cerrar();}
    else cerrarDrawer();});
  document.querySelectorAll('[data-dtab]').forEach(function(t){t.addEventListener('click',function(){S.dtab=t.getAttribute('data-dtab');renderDrawer();});});
  document.querySelectorAll('[data-tab]').forEach(function(t){t.addEventListener('click',function(){S.tab=t.getAttribute('data-tab');
    document.querySelectorAll('[data-tab]').forEach(function(x){x.classList.toggle('on',x===t);x.setAttribute('aria-selected',x===t?'true':'false');});
    document.querySelectorAll('.fx-panel').forEach(function(p){p.classList.toggle('on',p.id==='p-'+S.tab);});});});
  document.querySelectorAll('[data-vista]').forEach(function(b){b.addEventListener('click',function(){if(S.ocupado)return;S.vista=b.getAttribute('data-vista');S.verModo=null;S.filtro=false;cargar();});});
  $('selPeriodo').addEventListener('change',function(e){S.periodo=e.target.value||null;S.verModo=null;cargar();});
  $('fxBuscar').addEventListener('input',function(e){S.q=e.target.value;renderTabla();});
  if(DEMO){
    document.querySelectorAll('[data-rol]').forEach(function(b){b.addEventListener('click',function(){
      window.FX_DEMO_API.rol=b.getAttribute('data-rol');
      document.querySelectorAll('[data-rol]').forEach(function(x){x.classList.toggle('on',x===b);x.setAttribute('aria-pressed',x===b?'true':'false');});
      API.rpc('facturacion_yo',{}).then(function(yo){S.yo=yo;pintarQuien();render();toast(esMaster()?I('escudo','ic-cel')+' Viendo como Master (demo)':I('factura','ic-ama')+' Viendo como Facturador (demo)');});
    });});
  }
  iniciar();
});
})();
