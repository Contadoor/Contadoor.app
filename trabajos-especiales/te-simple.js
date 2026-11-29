/* ============================================================
   trabajos-especiales/te-simple.js — Trabajos especiales SIMPLE (decisión de Luciano 29-11-2026)
   «Abrir un trabajo especial en un minuto»: cliente de la cartera o externo → tipo de trabajo (etapas y plazos se cargan solos;
   se editan, agregan, quitan y reordenan) → responsable → listo. Nace EN EJECUCIÓN; la cotización formal queda opcional (formal.html).
   Conectada SOLO a las RPC de la migración 202611291100_te_simple (cada una valida el rol en el servidor):
     te_simple_yo · te_simple_opciones · te_simple_crear · te_simple_tablero · te_simple_ficha · te_simple_paso_estado ·
     te_simple_comentar · te_simple_paso_agregar · te_simple_paso_quitar · te_simple_terminar · te_simple_reabrir · te_simple_cerrar ·
     te_simple_reasignar · te_simple_tipo_guardar · te_simple_tipo_activar · te_simple_cobro_ver · te_simple_cobro_definir · te_simple_pago_vincular
   Montos: SOLO en la pestaña «Cobro», que solo ve el Master (el servidor filtra: las RPC de Operación nunca traen montos ni bono).
   Sin estilos en línea (CSP): los anchos de las barras se fijan por JS (style.width) y lo demás va en te-simple.css.
   Modo demostración: te-simple-demo.js (solo ?demo=1 en localhost).
   ============================================================ */
(function(){
'use strict';
var G=window.GC, esc=G.esc, I=G.I, $=G.$, clp=G.clp, clpT=G.clpT;
var DEMO=window.GC_DEMO===true&&G.LOCAL&&!!window.TES_DEMO_API;

var ERR={
  SIN_SESION:'No hay una sesión activa.',SIN_PERMISO:'No tienes permiso para esta acción.',SOLO_MASTER:'Solo el Master puede hacer esta acción.',
  SOLO_RESPONSABLE:'Solo el responsable del trabajo (o el Master) puede hacer esta acción.',CAMPO_NO_PERMITIDO:'Hay un campo no permitido.',
  CLIENTE_O_EXTERNO:'Elige un cliente de la cartera o escribe los datos del cliente externo.',CLIENTE_NO_EXISTE:'El cliente no existe.',CLIENTE_NO_ACTIVO:'El cliente no está activo.',
  RUT_INVALIDO:'El RUT no es válido.',CLIENTE_YA_EXISTE:'Ese RUT ya es cliente de la cartera: elígelo en «Cliente de la cartera».',RAZON_SOCIAL_INVALIDA:'Escribe la razón social (3 a 200 caracteres).',
  CORREO_INVALIDO:'El correo no es válido.',TELEFONO_INVALIDO:'El teléfono es demasiado largo.',RESPONSABLE_INVALIDO:'Elige un responsable activo.',TIPO_NO_EXISTE:'El tipo de trabajo no existe o está inactivo.',
  ETAPAS_INVALIDAS:'Revisa las etapas.',GUARDAR_TIPO_INVALIDO:'Opción de guardar tipo no válida.',TIPO_OBLIGATORIO:'Elige el tipo que quieres actualizar.',TIPO_NOMBRE:'El nombre del tipo va de 3 a 120 caracteres.',
  TIPO_YA_EXISTE:'Ya hay un tipo con ese nombre: usa «Actualizar el tipo».',TITULO_OBLIGATORIO:'Escribe qué trabajo es (o elige un tipo).',NOTA_LARGA:'La nota es demasiado larga.',
  PASO_NO_EXISTE:'La etapa no existe.',PASO_NO_PENDIENTE:'La etapa ya no está pendiente.',NO_EN_EJECUCION:'El trabajo ya no está en ejecución.',MOTIVO_OBLIGATORIO:'Escribe el motivo.',
  ESTADO_INVALIDO:'Estado no válido.',COMENTARIO_OBLIGATORIO:'Escribe el comentario (2 a 1.000 caracteres).',ULTIMA_ETAPA:'El trabajo necesita al menos una etapa.',
  ETAPAS_PENDIENTES:'Aún hay etapas pendientes.',NO_TERMINADO:'Primero marca el trabajo como terminado.',TIPO_CIERRE_INVALIDO:'Tipo de cierre no válido.',
  TRABAJO_CERRADO:'El trabajo está cerrado (solo lectura).',TRABAJO_NO_EXISTE:'El trabajo no existe o no tienes acceso.',NO_ES_SIMPLE:'Este trabajo es del flujo formal.',
  VALOR_INVALIDO:'El valor debe ser un entero mayor que 0.',FORMA_PAGO_INVALIDA:'Elige la forma de pago.',ANTICIPO_INVALIDO:'El anticipo va entre 1 y 99 %.',CUOTAS_INVALIDAS:'Las cuotas van de 2 a 12.',
  FECHA_INVALIDA:'La fecha no es válida.',DIAS_ENTRE_CUOTAS_INVALIDO:'Los días entre cuotas van de 7 a 92.',COSTO_INVALIDO:'Indica el costo adicional y de qué es.',
  BONO_INVALIDO:'El bono: % menor que 100 o monto entero no mayor que el valor.',BONIFICACION_PROPIA:'Nadie autoriza su propio bono.',
  COBRO_CON_FACTURAS:'Hay pagos vinculados a facturas: desvincúlalos antes de cambiar el plan.',PAGO_NO_EXISTE:'El pago no existe.',
  CLIENTE_EXTERNO:'Un cliente externo no tiene facturas en Cobranza.',FACTURA_INVALIDA:'La factura no es de este cliente o está anulada.',FACTURA_YA_VINCULADA:'Esa factura ya está vinculada a otro pago.'
};
function mErr(e){return G.msgError(e,ERR);}

/* ── Datos ── */
var A=G.API;
var REAL={
  yo:function(){return A.rpc('te_simple_yo');},
  tablero:function(cerrados){return A.rpc('te_simple_tablero',{p_cerrados:!!cerrados});},
  opciones:function(){return A.rpc('te_simple_opciones');},
  ficha:function(id){return A.rpc('te_simple_ficha',{p_trabajo:Number(id)});},
  rpc:function(fn,args){return A.rpc(fn,args);}
};
var D=DEMO?window.TES_DEMO_API:REAL;

/* ── Catálogos ── */
var SEM={atrasado:['Atrasado','rojo','sem-rojo'],vence_hoy:['Vence hoy','ambar','sem-ambar'],a_tiempo:['A tiempo','verde','sem-verde'],terminado:['Terminado','lila','sem-lila'],
  atrasada:['Atrasada','rojo','sem-rojo'],hecha:['Hecha','verde','sem-verde']};
var COLS=[['atrasado','Atrasados','Alguna etapa venció sin hacerse','alarma'],['vence_hoy','Vencen hoy','Una etapa vence hoy','reloj'],
  ['a_tiempo','A tiempo','Todo dentro del plazo','check'],['terminado','Terminados','Por cerrar (Master)','trofeo']];
var EV={TRABAJO_SIMPLE_CREADO:'Trabajo abierto',PASO_HECHO:'Etapa hecha',PASO_EN_CURSO:'Etapa en curso',PASO_BLOQUEADO:'Etapa bloqueada',PASO_PENDIENTE:'Etapa desbloqueada',
  PASO_DESMARCADO:'Etapa deshecha',PASO_EXTRA_AGREGADO:'Etapa agregada',PASO_QUITADO:'Etapa quitada',COMENTARIO:'Comentario',SIMPLE_TERMINADO:'Trabajo terminado',
  SIMPLE_REABIERTO:'Trabajo reabierto',TRABAJO_CERRADO:'Trabajo cerrado',REASIGNADO:'Responsable cambiado',COBRO_DEFINIDO:'Cobro definido por el Master'};
var FORMA={CONTADO:'Contado',ANTICIPO:'Anticipo + saldo',CUOTAS:'Cuotas'};
var PEST={sin_factura:['Sin factura vinculada','gris'],vencido_sin_factura:['Vencido · sin factura','naranja'],pendiente:['Factura por pagar','ambar'],vencido:['Factura vencida','rojo'],
  parcial:['Abono parcial','cel'],conciliado:['Conciliado','verde'],factura_anulada:['Factura anulada','rojo']};

var S={yo:null,lista:[],cerrados:false,vista:'tablero',f:{buscar:'',resp:'',tipo:'',sem:'',mios:false},opc:null,hoy:G.hoyCL(),err:null};

/* ── Utilidades ── */
function addD(iso,n){var d=new Date(String(iso).slice(0,10)+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+Number(n||0));return d.toISOString().slice(0,10);}
function anchos(root){(root||document).querySelectorAll('[data-w]').forEach(function(el){var w=Math.max(0,Math.min(100,Number(el.getAttribute('data-w'))||0));el.style.width=w+'%';});}
function pintarIc(root){(root||document).querySelectorAll('[data-gc-ic]').forEach(function(el){el.innerHTML=G.svg(el.getAttribute('data-gc-ic'));el.removeAttribute('data-gc-ic');});}
function barra(p){return '<div class="gc-avance" title="Avance '+(G.esNum(p)?p+' %':'—')+'"><i data-w="'+(Number(p)||0)+'"></i></div>';}
function chip(t,c){return '<span class="estado '+c+'">'+esc(t)+'</span>';}
function semChip(s){var x=SEM[s]||['—','gris','sem-gris'];return '<span class="tes-sem"><span class="gc-semaforo '+x[2]+'"></span>'+esc(x[0])+'</span>';}
function diasA(f){var d=G.dias(S.hoy,f);return d==null?'':d===0?'hoy':d>0?'en '+d+' d':'hace '+(-d)+' d';}
function btn(act,txt,cls,ic,extra){return '<button type="button" class="btn chico '+(cls||'')+'" data-act="'+act+'"'+(extra||'')+'>'+(ic?I(ic.split(' ')[0],ic.split(' ')[1]):'')+esc(txt)+'</button>';}

/* ── Carga ── */
function cargar(){
  return D.yo().then(function(yo){S.yo=yo;return D.tablero(S.cerrados);}).then(function(l){S.lista=l||[];S.err=null;render();abrirDesdeEnlace();})
    .catch(function(e){S.err=mErr(e);render();});
}
function recargar(msg,abrirId){return D.tablero(S.cerrados).then(function(l){S.lista=l||[];render();if(msg)G.toast(msg);if(abrirId)abrirFicha(abrirId);}).catch(function(e){G.toast(mErr(e),true);});}
var ENLACE_USADO=false;
function abrirDesdeEnlace(){
  if(ENLACE_USADO)return;ENLACE_USADO=true;
  var m=/(?:^|[?&])trabajo=(\d{1,18})(?:&|$)/.exec(location.search.slice(1));if(!m)return;
  var t=S.lista.find(function(x){return String(x.id)===m[1];});
  if(t&&t.modalidad==='FORMAL'){location.href='formal.html?trabajo='+encodeURIComponent(m[1]);return;}
  abrirFicha(m[1]);
}

/* ── Tablero ── */
function filtra(t){
  var f=S.f;
  if(f.mios&&!t.es_mio)return false;
  if(f.resp&&String(t.responsable_id)!==f.resp)return false;
  if(f.tipo&&String(t.tipo_id||'')!==f.tipo)return false;
  if(f.sem==='bloqueado'){if(!(t.bloqueadas>0))return false;}else if(f.sem&&t.semaforo!==f.sem)return false;
  if(f.buscar){var b=f.buscar.toLowerCase();if([t.cliente,t.codigo,t.titulo,t.tipo,t.responsable,t.etapa_actual].join(' ').toLowerCase().indexOf(b)<0)return false;}
  return true;
}
function render(){
  var app=$('gcApp');
  if(S.err){app.innerHTML='<div class="aviso rojo">'+I('alerta','ic-roj')+'<span>No se pudo cargar: '+esc(S.err)+'</span><button type="button" class="btn chico sec" data-act="recargar">Reintentar</button></div>';return;}
  if(!S.yo)return;
  var ab=S.lista.filter(function(t){return !t.cerrado_at;}), l=S.lista.filter(filtra);
  var h=heroHtml(ab)+barraHtml();
  if(S.cerrados)h+=tablaHtml(l,true);
  else if(S.vista==='tablero')h+=tableroHtml(l);
  else h+=tablaHtml(l,false);
  app.innerHTML=h;anchos(app);pintarIc(app);
}
function heroHtml(ab){
  function n(f){return ab.filter(f).length;}
  var curso=n(function(t){return t.etapa==='EN_EJECUCION';}),atr=n(function(t){return t.semaforo==='atrasado';}),hoy=n(function(t){return t.semaforo==='vence_hoy';}),
      bloq=n(function(t){return t.bloqueadas>0;}),term=n(function(t){return t.etapa==='TERMINADO';});
  var yo=S.yo;
  return '<section class="card hero"><div class="gc-kicker">Abrir → avanzar por etapas → terminar → cerrar · la cotización formal es opcional</div>'
    +'<h2 class="gc-titulo">Trabajos <span>especiales</span></h2>'
    +'<p class="nota">'+(yo.es_master?'Ves todos los trabajos y su cobro (pestaña «Cobro», solo tú).':yo.comercial?'Como Comercial ves todos los trabajos; el cobro lo ve solo el Master.':'Ves los trabajos donde eres responsable. Marca cada etapa a medida que avanzas: el cliente ve su avance en MiContadoor.')+'</p>'
    +'<div class="gc-kpis">'
    +'<div class="kpi acc-lila"><small>'+I('maletin','ic-mor')+' En curso</small><b>'+curso+'</b><p>trabajos en ejecución</p></div>'
    +'<div class="kpi acc-rojo"><small>'+I('alerta','ic-roj')+' Atrasados</small><b>'+atr+'</b><p>con alguna etapa vencida</p></div>'
    +'<div class="kpi acc-ambar"><small>'+I('reloj','ic-amb')+' Vencen hoy</small><b>'+hoy+'</b><p>etapa con plazo hoy</p></div>'
    +'<div class="kpi acc-naranja"><small>'+I('pausa','ic-amb')+' Bloqueados</small><b>'+bloq+'</b><p>esperando algo del cliente u otro</p></div>'
    +'<div class="kpi acc-verde"><small>'+I('check','ic-ver')+' Terminados</small><b>'+term+'</b><p>por cerrar (Master)</p></div>'
    +'</div></section>';
}
function barraHtml(){
  var resp={},tipos={};S.lista.forEach(function(t){if(t.responsable_id)resp[t.responsable_id]=t.responsable||('N.º '+t.responsable_id);if(t.tipo_id)tipos[t.tipo_id]=t.tipo;});
  var nAb=S.lista.filter(function(t){return !t.cerrado_at;}).length, yo=S.yo;
  return '<div class="tes-acciones">'
    +(yo.puede_crear?'<button type="button" class="btn" data-act="nuevo">'+I('mas')+'Abrir trabajo especial</button><button type="button" class="btn sec" data-act="tipos">'+I('lista','ic-cel')+'Tipos de trabajo</button>':'')
    +(yo.formal?'<a class="btn sec" href="formal.html" title="Cotización → aprobación → aceptación → factura (opcional)">'+I('portapapeles','ic-amb')+'Flujo formal (cotización)</a>':'')
    +'</div>'
    +'<div class="gc-nav" role="group" aria-label="Vista">'
    +'<button type="button" class="sn'+(!S.cerrados&&S.vista==='tablero'?' on':'')+'" data-act="vista" data-v="tablero">'+I('columnas')+'Tablero</button>'
    +'<button type="button" class="sn'+(!S.cerrados&&S.vista==='tabla'?' on':'')+'" data-act="vista" data-v="tabla">'+I('tabla')+'Lista <span class="cnt">'+nAb+'</span></button>'
    +'<button type="button" class="sn'+(S.cerrados?' on':'')+'" data-act="vista" data-v="cerrados">'+I('historial')+'Cerrados</button>'
    +'<input type="search" class="gc-buscar" id="tesBuscar" placeholder="Buscar cliente, código, trabajo o etapa…" value="'+esc(S.f.buscar)+'" aria-label="Buscar">'
    +'</div>'
    +'<div class="tes-filtros">'
    +'<div class="gc-seg" role="group" aria-label="Plazo">'+[['','Todos'],['atrasado','Atrasados'],['vence_hoy','Vencen hoy'],['a_tiempo','A tiempo'],['bloqueado','Bloqueados']].map(function(x){
        return '<button type="button" class="fb'+(S.f.sem===x[0]?' on':'')+'" data-act="fsem" data-v="'+x[0]+'" aria-pressed="'+(S.f.sem===x[0])+'">'+x[1]+'</button>';}).join('')+'</div>'
    +'<label class="campo tes-mini"><span>Responsable</span><select id="tesResp"><option value="">Todos</option>'+Object.keys(resp).map(function(k){return '<option value="'+esc(k)+'"'+(S.f.resp===k?' selected':'')+'>'+esc(resp[k])+'</option>';}).join('')+'</select></label>'
    +'<label class="campo tes-mini"><span>Tipo</span><select id="tesTipo"><option value="">Todos</option>'+Object.keys(tipos).map(function(k){return '<option value="'+esc(k)+'"'+(S.f.tipo===k?' selected':'')+'>'+esc(tipos[k])+'</option>';}).join('')+'</select></label>'
    +'<label class="chk"><input type="checkbox" id="tesMios"'+(S.f.mios?' checked':'')+'> Solo los míos</label>'
    +'</div>';
}
function tarjeta(t){
  var cls=t.semaforo==='atrasado'?' alerta':t.bloqueadas>0||t.semaforo==='vence_hoy'?' aviso-a':'';
  return '<button type="button" class="te-card tes-card'+cls+'" data-act="ficha" data-id="'+esc(t.id)+'">'
    +'<div class="c1"><span class="cod">'+esc(t.codigo)+'</span>'+(t.modalidad==='FORMAL'?chip('Formal','cel'):'')+(t.bloqueadas>0?chip('Bloqueado','naranja'):'')+(t.externo?chip('Externo','gris'):'')+'</div>'
    +'<span class="nom">'+esc(t.cliente)+'</span>'
    +'<span class="srv">'+esc(t.titulo||t.tipo||'Trabajo especial')+'</span>'
    +(t.etapa_actual?'<span class="tes-etapa">'+I('objetivo','ic-cel')+'<span><b>'+esc(t.etapa_actual)+'</b>'+(t.etapa_actual_vence?' · vence '+G.fFecha(t.etapa_actual_vence)+' ('+esc(diasA(t.etapa_actual_vence))+')':'')+'</span></span>':'')
    +barra(t.avance)
    +'<div class="c3"><span>'+I('persona','ic-mor')+esc(t.es_mio?'Tú':(t.responsable||'—'))+'</span><span>'+(t.atrasadas>0?'<b class="t-rojo">'+t.atrasadas+' atrasada'+(t.atrasadas>1?'s':'')+'</b>':esc((t.hechas||0)+' de '+(t.total||0)+' etapas'))+'</span></div>'
    +'</button>';
}
function tableroHtml(l){
  return '<div class="te-tablero tes-tablero">'+COLS.map(function(c){
    var x=l.filter(function(t){return t.semaforo===c[0];});
    return '<div class="te-col"><div class="te-col-h"><span class="gc-semaforo '+SEM[c[0]][2]+'"></span><div><b>'+esc(c[1])+'</b><small>'+esc(c[2])+'</small></div><span class="cnt">'+x.length+'</span></div>'
      +(x.length?x.map(tarjeta).join(''):'<div class="gc-vacio tes-vacio">—</div>')+'</div>';
  }).join('')+'</div>'+(S.lista.length?'':vacioHtml());
}
function vacioHtml(){return '<section class="card"><div class="gc-vacio">Aún no hay trabajos especiales. '+(S.yo.puede_crear?'Usa «Abrir trabajo especial»: eliges el cliente, el tipo y el responsable, y listo.':'Cuando te asignen uno aparecerá aquí.')+'</div></section>';}
function tablaHtml(l,hist){
  if(!l.length)return '<section class="card"><div class="gc-vacio">'+(hist?'No hay trabajos cerrados.':'No hay trabajos'+(S.f.buscar||S.f.sem||S.f.resp||S.f.tipo?' con estos filtros':'')+'.')+'</div></section>';
  var h='<section class="card"><div class="tabla-box gc-tabla-d"><table class="gt"><thead><tr><th>Código</th><th>Cliente</th><th>Trabajo</th><th>Etapa actual</th><th>Plazo</th><th>Avance</th><th>Responsable</th><th>Entrega estimada</th></tr></thead><tbody>';
  l.forEach(function(t){
    h+='<tr class="clic" data-act="ficha" data-id="'+esc(t.id)+'" tabindex="0"><td><b class="lila">'+esc(t.codigo)+'</b>'+(t.modalidad==='FORMAL'?' '+chip('Formal','cel'):'')+'</td>'
      +'<td class="cli"><b>'+esc(t.cliente)+'</b>'+(t.externo?'<span class="sub">externo</span>':'')+'</td><td>'+esc(t.titulo||'—')+'<span class="sub">'+esc(t.tipo||'')+'</span></td>'
      +'<td>'+(hist?chip(t.cierre_tipo==='COMPLETO'?'Cerrado completo':'Cancelado',t.cierre_tipo==='COMPLETO'?'verde':'gris')+'<span class="sub">'+G.fFecha(t.cerrado_at)+'</span>':esc(t.etapa_actual||(t.etapa==='TERMINADO'?'Terminado':'—'))+(t.etapa_actual_vence?'<span class="sub">vence '+G.fFecha(t.etapa_actual_vence)+'</span>':''))+'</td>'
      +'<td>'+semChip(t.semaforo)+(t.bloqueadas>0?' '+chip('Bloqueado','naranja'):'')+'</td><td class="tes-td-av">'+barra(t.avance)+'<span class="sub">'+(G.esNum(t.avance)?t.avance+' %':'—')+'</span></td>'
      +'<td>'+esc(t.es_mio?'Tú':(t.responsable||'—'))+'</td><td>'+G.fFecha(t.entrega_estimada)+'</td></tr>';
  });
  return h+'</tbody></table></div><div class="gc-lista-m">'+l.map(tarjeta).join('')+'</div></section>';
}

/* ── Editor de etapas (abrir trabajo y tipos) ── */
function etapaVacia(){return {nombre:'',plazo_dias:3,visible_cliente:true,texto_cliente:'',plantilla_paso_id:null};}
function copiaEtapas(l){return (l||[]).map(function(e){return {nombre:e.nombre,plazo_dias:Number(e.plazo_dias)||0,visible_cliente:!!e.visible_cliente,
  texto_cliente:e.visible_cliente&&e.texto_cliente&&e.texto_cliente!==e.nombre?e.texto_cliente:'',plantilla_paso_id:e.plantilla_paso_id||null};});}
function firmaEtapas(l){return JSON.stringify((l||[]).map(function(e){return [String(e.nombre).trim(),Number(e.plazo_dias),!!e.visible_cliente,e.visible_cliente?String(e.texto_cliente||'').trim()||String(e.nombre).trim():''];}));}
function totalDias(l){return l.reduce(function(s,e){return s+(Number(e.plazo_dias)||0);},0);}
function editorHtml(ed){
  return '<div class="tes-ed" id="tesEd">'+ed.etapas.map(function(e,i){
    return '<div class="tes-ed-fila" data-i="'+i+'"><span class="n">'+(i+1)+'</span>'
      +'<div class="tes-ed-campos"><label class="campo"><span>Etapa</span><input type="text" maxlength="120" data-k="nombre" value="'+esc(e.nombre)+'" placeholder="Ej.: Declarar en el SII"></label>'
      +'<label class="campo tes-plazo"><span>Plazo (días)</span><input type="number" min="0" max="365" step="1" data-k="plazo_dias" value="'+esc(e.plazo_dias)+'"></label>'
      +'<label class="chk tes-vis"><input type="checkbox" data-k="visible_cliente"'+(e.visible_cliente?' checked':'')+'> El cliente la ve</label>'
      +'<label class="campo tes-txt"'+(e.visible_cliente?'':' hidden')+'><span>Cómo la ve el cliente (opcional)</span><input type="text" maxlength="500" data-k="texto_cliente" value="'+esc(e.texto_cliente)+'" placeholder="'+esc(e.nombre||'Igual que el nombre')+'"></label></div>'
      +'<div class="tes-ed-btn"><button type="button" class="tes-ico" data-ed="sube" aria-label="Subir etapa"'+(i===0?' disabled':'')+'>↑</button>'
      +'<button type="button" class="tes-ico" data-ed="baja" aria-label="Bajar etapa"'+(i===ed.etapas.length-1?' disabled':'')+'>↓</button>'
      +'<button type="button" class="tes-ico x" data-ed="quita" aria-label="Quitar etapa"'+(ed.etapas.length===1?' disabled':'')+'>✕</button></div></div>';
  }).join('')+'</div><div class="acciones"><button type="button" class="btn chico sec" data-ed="agrega">'+I('mas')+'Agregar etapa</button>'
    +'<span class="tes-total" id="tesTotal"></span></div>';
}
function totalTxt(ed,desde){var d=totalDias(ed.etapas);return d+' día'+(d===1?'':'s')+' en total'+(desde?' · entrega estimada '+G.fFecha(addD(desde,d)):'');}
/* Enlaza el editor dentro de root; onCambio() se llama cuando cambian las etapas. */
function enlazarEditor(root,ed,desde,onCambio){
  // Los escuchadores se enlazan UNA vez por contenedor; si se vuelve a llamar (cambio de tipo) solo se cambian las etapas.
  var cont=root.querySelector('#tesEdCont');cont._ed=ed;cont._desde=desde;cont._cb=onCambio;
  function E(){return cont._ed;}
  function total(){root.querySelector('#tesTotal').textContent=totalTxt(E(),cont._desde);if(cont._cb)cont._cb();}
  function repintar(){cont.innerHTML=editorHtml(E());total();}
  if(!cont._ligado){cont._ligado=true;
    cont.addEventListener('input',function(e){var f=e.target.closest('.tes-ed-fila'),k=e.target.getAttribute('data-k');if(!f||!k)return;var x=E().etapas[Number(f.getAttribute('data-i'))];
      if(k==='visible_cliente'){x.visible_cliente=e.target.checked;f.querySelector('.tes-txt').hidden=!x.visible_cliente;}
      else if(k==='plazo_dias')x.plazo_dias=Number(e.target.value);
      else x[k]=e.target.value;
      if(k==='nombre'){var t=f.querySelector('[data-k="texto_cliente"]');if(t)t.placeholder=x.nombre||'Igual que el nombre';}
      total();});
    cont.addEventListener('change',function(e){if(e.target.getAttribute('data-k')==='visible_cliente')e.target.dispatchEvent(new Event('input',{bubbles:true}));});
    cont.addEventListener('click',function(e){var b=e.target.closest('[data-ed]');if(!b||b.disabled)return;var a=b.getAttribute('data-ed'),l=E().etapas;
      if(a==='agrega'){if(l.length>=40){G.toast('Máximo 40 etapas.',true);return;}l.push(etapaVacia());repintar();var ins=cont.querySelectorAll('[data-k="nombre"]');if(ins.length)ins[ins.length-1].focus();return;}
      var i=Number(b.closest('.tes-ed-fila').getAttribute('data-i'));
      if(a==='quita'&&l.length>1)l.splice(i,1);
      else if(a==='sube'&&i>0){var t=l[i-1];l[i-1]=l[i];l[i]=t;}
      else if(a==='baja'&&i<l.length-1){var u=l[i+1];l[i+1]=l[i];l[i]=u;}
      repintar();});
  }
  repintar();
  return repintar;
}
function validarEtapas(l){
  if(!l.length)throw new Error('Agrega al menos una etapa.');
  l.forEach(function(e,i){var n=String(e.nombre||'').trim();
    if(n.length<3)throw new Error('La etapa '+(i+1)+' necesita un nombre (mínimo 3 caracteres).');
    if(!(Number.isInteger(e.plazo_dias)&&e.plazo_dias>=0&&e.plazo_dias<=365))throw new Error('El plazo de la etapa '+(i+1)+' va de 0 a 365 días.');
    if(/\$/.test(e.texto_cliente||'')||/\$/.test(e.visible_cliente?n:''))throw new Error('La etapa '+(i+1)+' la ve el cliente: no pongas montos en su texto.');});
  return l.map(function(e){var o={nombre:String(e.nombre).trim(),plazo_dias:e.plazo_dias,visible_cliente:!!e.visible_cliente};
    if(e.visible_cliente&&String(e.texto_cliente||'').trim())o.texto_cliente=String(e.texto_cliente).trim();if(e.plantilla_paso_id)o.plantilla_paso_id=Number(e.plantilla_paso_id);return o;});
}

/* ── Abrir trabajo especial (una pantalla) ── */
function conOpciones(){return S.opc?Promise.resolve(S.opc):D.opciones().then(function(o){S.opc=o;return o;});}
function abrirNuevo(){
  G.abrirDet('<div class="aviso lila"><span class="gc-spin"></span>Preparando el formulario…</div>');
  conOpciones().then(function(o){
    var ed={etapas:[etapaVacia()],tipo:null,base:null}, para='cli', guardar='';
    var h='<div class="det-cab"><small>Nuevo · nace en ejecución</small><h3>'+I('maletin','ic-mor')+'Abrir trabajo especial</h3></div>'
      +'<section><h4>'+I('persona','ic-mor')+'1 · Cliente</h4><div class="gc-seg" role="radiogroup" aria-label="Cliente"><button type="button" class="fb on" data-para="cli" role="radio" aria-checked="true">Cliente de la cartera</button><button type="button" class="fb" data-para="ext" role="radio" aria-checked="false">Cliente externo</button></div>'
      +'<div id="tesCli"><label class="campo"><span>Cliente activo (escribe parte del nombre o del RUT)</span><select id="tesCliSel" data-buscador><option value="">Elige…</option>'
      +(o.clientes||[]).map(function(c){return '<option value="'+esc(c.id)+'">'+esc(c.razon_social)+(c.rut?' · '+esc(c.rut):'')+'</option>';}).join('')+'</select></label></div>'
      +'<div id="tesExt" hidden><div class="campos2"><label class="campo"><span>RUT</span><input type="text" id="tesExtRut" maxlength="12" placeholder="12.345.678-9" autocomplete="off"></label>'
      +'<label class="campo"><span>Razón social o nombre</span><input type="text" id="tesExtRs" maxlength="200"></label></div>'
      +'<div class="campos2"><label class="campo"><span>Correo (opcional)</span><input type="email" id="tesExtMail" maxlength="200"></label><label class="campo"><span>Teléfono (opcional)</span><input type="tel" id="tesExtTel" maxlength="40"></label></div>'
      +'<p class="nota">Datos básicos para el trabajo: no se crea la ficha en la cartera.</p></div></section>'
      +'<section><h4>'+I('lista','ic-cel')+'2 · Tipo de trabajo y etapas</h4><div class="campos2"><label class="campo"><span>Tipo de trabajo</span><select id="tesTipoSel"><option value="">Sin tipo · armo las etapas</option>'
      +(o.tipos||[]).map(function(t){return '<option value="'+esc(t.id)+'">'+esc(t.nombre)+'</option>';}).join('')+'</select></label>'
      +'<label class="campo"><span>Nombre del trabajo</span><input type="text" id="tesTitulo" maxlength="300" placeholder="Ej.: Regularización F29 2024–2025"></label></div>'
      +'<p class="nota" id="tesTipoNota">Las etapas y sus plazos se cargan solas al elegir el tipo. Puedes cambiarlas, agregar, quitar u ordenar.</p>'
      +'<div id="tesEdCont"></div>'
      +'<div class="tes-guardar" id="tesGuardar"></div></section>'
      +'<section><h4>'+I('personal','ic-ver')+'3 · Responsable</h4><div class="campos2"><label class="campo"><span>Analista responsable</span><select id="tesResp2"><option value="">Elige…</option>'
      +(o.responsables||[]).map(function(u){return '<option value="'+esc(u.id)+'"'+(String(u.id)===String(S.yo.usuario_id)?' data-yo="1"':'')+'>'+esc(u.nombre)+(String(u.id)===String(S.yo.usuario_id)?' (tú)':'')+'</option>';}).join('')+'</select></label>'
      +'<label class="campo"><span>Nota interna (opcional, no la ve el cliente)</span><input type="text" id="tesNota" maxlength="2000"></label></div>'
      +'<p class="nota">Al abrirlo, el responsable recibe el aviso en la campana. El cobro lo defines después en la pestaña «Cobro» (solo Master).</p></section>'
      +'<p class="merr" id="tesErr" role="alert"></p><div class="acciones fin"><button type="button" class="btn sec" data-act="cerrar-det">Cancelar</button><button type="button" class="btn verde" id="tesCrear">'+I('check')+'Abrir trabajo</button></div>';
    $('gcDetCuerpo').innerHTML=h;var root=$('gcDetCuerpo');pintarIc(root);
    if(window.GestoorBuscador)window.GestoorBuscador.todos(root);
    function pintarGuardar(){
      var cambio=ed.base!==null&&firmaEtapas(ed.etapas)!==ed.base, w=root.querySelector('#tesGuardar'), t=ed.tipo;
      if(!cambio&&t){if(guardar==='ACTUALIZAR')guardar='';}
      w.innerHTML='<div class="tes-guardar-op"><span>¿Reutilizar estas etapas?</span><div class="gc-seg" role="radiogroup" aria-label="Guardar tipo">'
        +'<button type="button" class="fb'+(guardar===''?' on':'')+'" data-g="">No guardar</button>'
        +(t&&cambio?'<button type="button" class="fb'+(guardar==='ACTUALIZAR'?' on':'')+'" data-g="ACTUALIZAR">Actualizar el tipo «'+esc(t.nombre)+'»</button>':'')
        +'<button type="button" class="fb'+(guardar==='NUEVO'?' on':'')+'" data-g="NUEVO">Guardar como tipo nuevo</button></div></div>'
        +(guardar==='NUEVO'?'<label class="campo"><span>Nombre del tipo nuevo</span><input type="text" id="tesTipoNuevo" maxlength="120" placeholder="Ej.: Regularización F29 con convenio"></label>':'')
        +(guardar==='ACTUALIZAR'?'<p class="nota">Se publica una versión nueva del tipo; los trabajos ya abiertos no cambian.</p>':'');
    }
    enlazarEditor(root,ed,S.hoy,function(){var w=root.querySelector('#tesGuardar');var foco=document.activeElement&&w.contains(document.activeElement);if(!foco)pintarGuardar();});
    pintarGuardar();
    root.querySelector('#tesGuardar').addEventListener('click',function(e){var b=e.target.closest('[data-g]');if(!b)return;guardar=b.getAttribute('data-g');pintarGuardar();var i=root.querySelector('#tesTipoNuevo');if(i)i.focus();});
    root.querySelectorAll('[data-para]').forEach(function(b){b.addEventListener('click',function(){para=b.getAttribute('data-para');
      root.querySelectorAll('[data-para]').forEach(function(x){var on=x===b;x.classList.toggle('on',on);x.setAttribute('aria-checked',on);});
      root.querySelector('#tesCli').hidden=para!=='cli';root.querySelector('#tesExt').hidden=para!=='ext';});});
    root.querySelector('#tesTipoSel').addEventListener('change',function(e){
      var t=(o.tipos||[]).find(function(x){return String(x.id)===e.target.value;})||null, tit=root.querySelector('#tesTitulo');
      if(ed.tipo&&tit.value===ed.tipo.nombre)tit.value='';
      ed.tipo=t;ed.etapas=t?copiaEtapas(t.etapas):[etapaVacia()];ed.base=t?firmaEtapas(ed.etapas):null;guardar='';
      if(t&&!tit.value)tit.value=t.nombre;
      root.querySelector('#tesTipoNota').textContent=t?(t.descripcion||'')+' · versión '+t.version+' · '+totalDias(ed.etapas)+' días':'Arma las etapas a mano (y si quieres, guárdalas como tipo nuevo).';
      enlazarEditor(root,ed,S.hoy,function(){var w=root.querySelector('#tesGuardar');if(!(document.activeElement&&w.contains(document.activeElement)))pintarGuardar();});pintarGuardar();
    });
    var rs=root.querySelector('#tesResp2');if(!S.yo.es_master){var yoOp=rs.querySelector('[data-yo]');if(yoOp)rs.value=yoOp.value;}
    root.querySelector('#tesCrear').addEventListener('click',function(){
      var bt=this,err=root.querySelector('#tesErr');err.textContent='';
      try{
        var p={};
        if(para==='cli'){var c=root.querySelector('#tesCliSel').value;if(!c)throw new Error('Elige el cliente de la cartera.');p.cliente_id=Number(c);}
        else{var rut=root.querySelector('#tesExtRut').value.trim(),rsx=root.querySelector('#tesExtRs').value.trim(),em=root.querySelector('#tesExtMail').value.trim(),tel=root.querySelector('#tesExtTel').value.trim();
          if(!rutValido(rut))throw new Error('El RUT del cliente externo no es válido.');if(rsx.length<3)throw new Error('Escribe la razón social del cliente externo.');
          if(em&&!/^[^@\s,;]+@[^@\s,;]+\.[^@\s,;]+$/.test(em))throw new Error('El correo no es válido.');
          p.externo={rut:rut,razon_social:rsx};if(em)p.externo.email=em;if(tel)p.externo.telefono=tel;}
        if(ed.tipo)p.tipo_id=Number(ed.tipo.id);
        var tit=root.querySelector('#tesTitulo').value.trim();if(tit)p.titulo=tit;else if(!ed.tipo)throw new Error('Escribe el nombre del trabajo.');
        p.etapas=validarEtapas(ed.etapas);
        var r=root.querySelector('#tesResp2').value;if(!r)throw new Error('Elige el responsable.');p.responsable_id=Number(r);
        var nt=root.querySelector('#tesNota').value.trim();if(nt)p.nota=nt;
        if(guardar){p.guardar_tipo=guardar;if(guardar==='NUEVO'){var tn=(root.querySelector('#tesTipoNuevo')||{}).value||'';if(tn.trim().length<3)throw new Error('Escribe el nombre del tipo nuevo.');p.tipo_nombre=tn.trim();}}
      }catch(ex){err.textContent=ex.message;return;}
      bt.disabled=true;bt.innerHTML='<span class="gc-spin"></span>Abriendo…';
      D.rpc('te_simple_crear',{p:p}).then(function(x){if(guardar)S.opc=null;G.cerrarDet();recargar('Trabajo '+(x&&x.codigo||'')+' abierto · entrega estimada '+G.fFecha(x&&x.entrega_estimada)+'.',x&&x.trabajo_id);})
        .catch(function(e){bt.disabled=false;bt.innerHTML=I('check')+'Abrir trabajo';err.textContent=mErr(e);});
    });
  }).catch(function(e){$('gcDetCuerpo').innerHTML='<div class="aviso rojo">'+I('alerta','ic-roj')+'<span>'+esc(mErr(e))+'</span></div>';});
}
function rutValido(r){
  var s=String(r||'').toUpperCase().replace(/[^0-9K]/g,'');if(s.length<8||s.length>9)return false;
  var cu=s.slice(0,-1),dv=s.slice(-1),sum=0,m=2;if(!/^\d+$/.test(cu))return false;
  for(var i=cu.length-1;i>=0;i--){sum+=Number(cu[i])*m;m=m===7?2:m+1;}
  var x=11-(sum%11);return (x===11?'0':x===10?'K':String(x))===dv;
}

/* ── Ficha ── */
var FICHA=null;
function abrirFicha(id){
  var t=S.lista.find(function(x){return String(x.id)===String(id);});
  if(t&&t.modalidad==='FORMAL'){location.href='formal.html?trabajo='+encodeURIComponent(id);return;}
  G.abrirDet('<div class="aviso lila"><span class="gc-spin"></span>Cargando el trabajo…</div>');
  D.ficha(id).then(function(f){FICHA=f;FICHA.tab=FICHA.tab||'op';pintarFicha();}).catch(function(e){$('gcDetCuerpo').innerHTML='<div class="aviso ambar">'+I('candado','ic-amb')+'<span>'+esc(mErr(e))+'</span></div>';});
}
function refrescarFicha(msg){var id=FICHA&&FICHA.trabajo.id,tab=FICHA&&FICHA.tab;return D.ficha(id).then(function(f){FICHA=f;FICHA.tab=tab||'op';pintarFicha();if(msg)G.toast(msg);recargar();});}
function pintarFicha(){
  var f=FICHA,t=f.trabajo,p=f.permisos,cerr=!!t.cerrado_at;
  var h='<div class="det-cab"><small>'+esc(t.codigo)+(t.tipo?' · '+esc(t.tipo)+(t.tipo_version?' v'+t.tipo_version:''):'')+'</small>'
    +'<h3>'+esc(t.cliente)+(t.externo?' <span class="tag-pros">externo</span>':'')+'</h3><p class="tes-tit">'+esc(t.titulo)+'</p>'
    +semChip(t.semaforo)+' '+(t.estatus==='BLOQUEADO'?chip('Bloqueado','naranja'):'')+(t.etapa==='TERMINADO'?chip('Terminado','lila'):'')+(cerr?chip(t.cierre_tipo==='COMPLETO'?'Cerrado · solo lectura':'Cancelado · solo lectura','gris'):'')+'</div>';
  h+='<div class="gc-tri"><div><small>'+I('tendencia','ic-ver')+' Avance</small><b>'+(G.esNum(t.avance)?t.avance+' %':'—')+'</b>'+barra(t.avance)+'</div>'
    +'<div><small>'+I('calendario','ic-cel')+' Entrega estimada</small><b>'+G.fFecha(t.entrega_estimada)+'</b><span class="t3">'+esc(t.entrega_estimada?diasA(t.entrega_estimada):'')+'</span></div>'
    +'<div><small>'+I('persona','ic-mor')+' Responsable</small><b>'+esc(t.responsable||'—')+'</b>'+(p.master&&!cerr?'<button type="button" class="link" data-act="reasignar">Cambiar</button>':'')+'</div></div>';
  if(t.estatus==='BLOQUEADO'&&t.estatus_motivo)h+='<div class="aviso ambar">'+I('pausa','ic-amb')+'<span>'+esc(t.estatus_motivo)+'</span></div>';
  if(p.cobro)h+='<div class="gc-seg tes-tabs" role="tablist" aria-label="Secciones"><button type="button" class="fb'+(f.tab==='op'?' on':'')+'" role="tab" aria-selected="'+(f.tab==='op')+'" data-act="tab" data-v="op">'+I('lista')+'Operación</button>'
    +'<button type="button" class="fb'+(f.tab==='cobro'?' on':'')+'" role="tab" aria-selected="'+(f.tab==='cobro')+'" data-act="tab" data-v="cobro">'+I('moneda')+'Cobro · solo Master</button></div>';
  h+='<div id="tesPanel">'+(f.tab==='cobro'&&p.cobro?'<div class="aviso lila"><span class="gc-spin"></span>Cargando el cobro…</div>':operacionHtml(f))+'</div>';
  var c=$('gcDetCuerpo');c.innerHTML=h;anchos(c);pintarIc(c);
  if(f.tab==='cobro'&&p.cobro)cargarCobro();
}
function operacionHtml(f){
  var t=f.trabajo,p=f.permisos,ed=p.editar&&t.etapa==='EN_EJECUCION';
  var h='<section><h4>'+I('lista','ic-cel')+'Etapas · '+esc((t.hechas||0)+' de '+(t.total||0))+' hechas</h4><ul class="tes-etapas">';
  f.etapas.forEach(function(e){
    var hecha=e.estado!=='PENDIENTE',sem=SEM[e.semaforo]||SEM.a_tiempo, ac='';
    if(ed){
      if(!hecha){ac+=btn('e-hecho','Hecha','verde','check')+(e.situacion!=='EN_CURSO'&&e.situacion!=='BLOQUEADA'?btn('e-curso','En curso','sec'):'')
        +(e.situacion==='BLOQUEADA'?btn('e-desbloq','Desbloquear','sec'):btn('e-bloq','Bloquear','sec','pausa'))+btn('e-quitar','Quitar','peligro');}
      else if(e.estado==='HECHO')ac+=btn('e-deshacer','Deshacer','sec');
    }
    if(p.comentar)ac+=btn('e-coment','Comentar','sec','chat');
    h+='<li class="'+(hecha?'hecha':e.situacion==='EN_CURSO'?'curso':e.situacion==='BLOQUEADA'?'bloq':'')+'" data-paso="'+esc(e.id)+'">'
      +'<span class="mk">'+(e.estado==='HECHO'?G.svg('check'):'<span class="gc-semaforo '+sem[2]+'"></span>')+'</span>'
      +'<div class="tx"><b>'+esc(e.nombre)+'</b>'
      +'<small>'+(e.estado==='HECHO'?'Hecha el '+G.fHora(e.hecho_at)+(e.hecho_por?' · '+esc(e.hecho_por):''):e.estado==='SALTADO'?'Quitada: '+esc(e.saltado_motivo||''):
        (e.situacion==='EN_CURSO'?'<b class="t-cel">En curso</b> · ':e.situacion==='BLOQUEADA'?'<b class="t-ambar">Bloqueada</b>: '+esc(e.motivo||'')+' · ':'')+'vence '+G.fFecha(e.vence_el)+' ('+esc(diasA(e.vence_el))+') · '+esc(e.plazo_dias)+' d')
      +(e.visible_cliente?' · '+I('ver','ic-cel')+'cliente: «'+esc(e.texto_cliente||e.nombre)+'»':' · solo interna')+(e.comentarios>0?' · '+I('chat','ic-mor')+e.comentarios:'')+'</small></div>'
      +(e.estado==='PENDIENTE'&&e.semaforo!=='a_tiempo'?'<span class="tes-semtxt">'+semChip(e.semaforo)+'</span>':'')
      +'<div class="ac">'+ac+'</div></li>';
  });
  h+='</ul>';
  if(ed)h+='<div class="acciones">'+btn('agregar','Agregar etapa','sec','mas')+'</div>';
  h+='</section>';
  var a='';
  if(p.editar&&t.etapa==='EN_EJECUCION'&&t.total>0&&t.hechas>=t.total)a+=btn('terminar','Marcar terminado','verde','trofeo');
  if(p.editar&&t.etapa==='TERMINADO'&&!t.cerrado_at)a+=btn('reabrir','Reabrir','sec','repetir');
  if(p.master&&!t.cerrado_at){if(t.etapa==='TERMINADO')a+=btn('cerrar','Cerrar trabajo','verde','check');a+=btn('cancelar','Cancelar trabajo','peligro');}
  if(a)h+='<div class="acciones">'+a+'</div>';
  if(p.editar&&t.etapa==='EN_EJECUCION'&&t.hechas<t.total)h+='<p class="nota">Cuando todas las etapas estén hechas aparece «Marcar terminado». El cierre lo hace el Master.</p>';
  h+='<section><h4>'+I('chat','ic-mor')+'Comentario general</h4>'+(p.comentar?'<div class="tes-coment"><input type="text" id="tesComGen" maxlength="1000" placeholder="Escribe un comentario para la bitácora…"><button type="button" class="btn chico" data-act="coment-gen">Agregar</button></div>':'')+'</section>';
  h+='<section><h4>'+I('historial','ic-cel')+'Bitácora</h4><ul class="gc-tl">'+f.bitacora.map(function(b){var d=b.detalle||{};
    return '<li><b>'+esc(EV[b.tipo]||b.tipo)+(d.nombre?' · '+esc(d.nombre):'')+'</b>'+(d.texto?'<span class="tes-bit">«'+esc(d.texto)+'»</span>':'')+(d.motivo?'<span class="tes-bit">Motivo: '+esc(d.motivo)+'</span>':'')
      +'<small>'+G.fHora(b.at)+' · '+esc(b.autor||(b.actor==='servicio'?'Sistema':'—'))+'</small></li>';}).join('')+'</ul></section>';
  var t2=f.trabajo;
  h+='<section><h4>'+I('info','ic-cel')+'Datos</h4><div class="cl"><span>Abierto por</span><b>'+esc(t2.creado_por||'—')+' · '+G.fFecha(t2.creado_at)+'</b></div>'
    +(t2.externo?'<div class="cl"><span>Cliente externo</span><b>'+esc(t2.externo_rut||'')+(t2.externo_email?' · '+esc(t2.externo_email):'')+(t2.externo_telefono?' · '+esc(t2.externo_telefono):'')+'</b></div>':'')
    +(t2.nota?'<div class="cl"><span>Nota interna</span><b>'+esc(t2.nota)+'</b></div>':'')
    +'<p class="nota">El cliente ve en MiContadoor solo las etapas marcadas con '+I('ver','ic-cel')+' y recibe un aviso cuando se marcan hechas.</p></section>';
  return h;
}
function pasoDe(el){var li=el.closest('[data-paso]');return li&&FICHA.etapas.find(function(e){return String(e.id)===li.getAttribute('data-paso');});}
function ejecutar(fn,args,msg){return D.rpc(fn,args).then(function(){return refrescarFicha(msg).then(function(){return true;});}).catch(function(e){throw new Error(mErr(e));});}
function pedirTexto(titulo,texto,etq,minimo,fn,armar,msg,okClase,ok){
  G.modal({titulo:titulo,ok:ok||'Confirmar',okClase:okClase,html:(texto?'<p>'+texto+'</p>':'')+'<label class="campo"><span>'+esc(etq)+(minimo?' (mínimo '+minimo+' caracteres)':'')+'</span><textarea id="tesTx" maxlength="1000"></textarea></label>',
    alAceptar:function(m){var v=m.querySelector('#tesTx').value.trim();if(v.length<minimo)throw new Error('Escribe al menos '+minimo+' caracteres.');return ejecutar(fn,armar(v),msg);}});
}
function accionFicha(a,el){
  var f=FICHA,t=f&&f.trabajo;if(!t)return;var e=pasoDe(el);
  if(a==='tab'){f.tab=el.getAttribute('data-v');pintarFicha();}
  else if(a==='e-hecho')G.modal({titulo:'Etapa hecha',ok:'Marcar hecha',okClase:'verde',html:'<p>«'+esc(e.nombre)+'»'+(e.visible_cliente?'<br><span class="t3">El cliente verá el avance en MiContadoor y recibirá el aviso.</span>':'')+'</p>',
    alAceptar:function(){return ejecutar('te_simple_paso_estado',{p_paso:Number(e.id),p_estado:'HECHO',p_motivo:null},'Etapa marcada hecha.');}});
  else if(a==='e-curso')ejecutar('te_simple_paso_estado',{p_paso:Number(e.id),p_estado:'EN_CURSO',p_motivo:null},'Etapa en curso.').catch(function(x){G.toast(x.message,true);});
  else if(a==='e-desbloq')ejecutar('te_simple_paso_estado',{p_paso:Number(e.id),p_estado:'PENDIENTE',p_motivo:null},'Etapa desbloqueada.').catch(function(x){G.toast(x.message,true);});
  else if(a==='e-bloq')pedirTexto('Bloquear etapa','«'+esc(e.nombre)+'» · el trabajo queda «bloqueado» con este motivo.','¿Qué falta o qué la bloquea?',3,'te_simple_paso_estado',function(v){return {p_paso:Number(e.id),p_estado:'BLOQUEADA',p_motivo:v};},'Etapa bloqueada.','','Bloquear');
  else if(a==='e-deshacer')pedirTexto('Deshacer etapa hecha','«'+esc(e.nombre)+'» vuelve a pendiente.','Motivo',3,'te_simple_paso_estado',function(v){return {p_paso:Number(e.id),p_estado:'PENDIENTE',p_motivo:v};},'Etapa vuelve a pendiente.','peligro','Deshacer');
  else if(a==='e-quitar')pedirTexto('Quitar etapa','«'+esc(e.nombre)+'» sale del trabajo (queda en la bitácora).','Motivo',10,'te_simple_paso_quitar',function(v){return {p_paso:Number(e.id),p_motivo:v};},'Etapa quitada.','peligro','Quitar');
  else if(a==='e-coment')pedirTexto('Comentario en la etapa','«'+esc(e.nombre)+'»','Comentario',2,'te_simple_comentar',function(v){return {p_trabajo:Number(t.id),p_paso:Number(e.id),p_texto:v};},'Comentario agregado.','','Agregar');
  else if(a==='coment-gen'){var i=$('tesComGen'),v=i&&i.value.trim();if(!v||v.length<2){G.toast('Escribe el comentario.',true);return;}
    ejecutar('te_simple_comentar',{p_trabajo:Number(t.id),p_paso:null,p_texto:v},'Comentario agregado.').catch(function(x){G.toast(x.message,true);});}
  else if(a==='agregar'){
    var pend=f.etapas.filter(function(x){return x.estado!=='SALTADO';});
    G.modal({titulo:'Agregar etapa',ok:'Agregar',html:'<label class="campo"><span>Etapa</span><input type="text" id="tesAN" maxlength="120"></label>'
      +'<div class="campos2"><label class="campo"><span>Plazo (días)</span><input type="number" id="tesAP" min="0" max="365" step="1" value="3"></label>'
      +'<label class="campo"><span>Ubicación</span><select id="tesAD"><option value="">Al final</option>'+pend.map(function(x){return '<option value="'+esc(x.id)+'">Después de «'+esc(x.nombre)+'»</option>';}).join('')+'</select></label></div>'
      +'<label class="chk"><input type="checkbox" id="tesAV" checked> El cliente la ve</label><label class="campo"><span>Cómo la ve el cliente (opcional)</span><input type="text" id="tesAT" maxlength="500"></label>'
      +'<p class="nota">Las fechas de las etapas siguientes y la entrega estimada se corren con este plazo.</p>',
      alAceptar:function(m){var n=m.querySelector('#tesAN').value.trim(),pl=Number(m.querySelector('#tesAP').value),vis=m.querySelector('#tesAV').checked,tx=m.querySelector('#tesAT').value.trim(),d=m.querySelector('#tesAD').value;
        var x=validarEtapas([{nombre:n,plazo_dias:pl,visible_cliente:vis,texto_cliente:tx}])[0];if(d)x.despues_de=Number(d);
        return ejecutar('te_simple_paso_agregar',{p_trabajo:Number(t.id),p:x},'Etapa agregada.');}});
  }
  else if(a==='terminar')G.modal({titulo:'Marcar terminado',ok:'Terminar',okClase:'verde',html:'<p>Todas las etapas de <b>'+esc(t.codigo)+'</b> están hechas. El Master recibe el aviso para revisar el cobro y cerrarlo.</p>',
    alAceptar:function(){return ejecutar('te_simple_terminar',{p_trabajo:Number(t.id)},'Trabajo terminado.');}});
  else if(a==='reabrir')pedirTexto('Reabrir trabajo','Vuelve a «en ejecución» (por ejemplo, si el SII pidió algo más).','Motivo',10,'te_simple_reabrir',function(v){return {p_trabajo:Number(t.id),p_motivo:v};},'Trabajo reabierto.','','Reabrir');
  else if(a==='cerrar')G.modal({titulo:'Cerrar trabajo',ok:'Cerrar',okClase:'verde',html:'<p>Cerrado, <b>'+esc(t.codigo)+'</b> pasa a «Cerrados» en solo lectura.</p><label class="campo"><span>Comentario de cierre (opcional)</span><textarea id="tesTx" maxlength="1000"></textarea></label>',
    alAceptar:function(m){return D.rpc('te_simple_cerrar',{p_trabajo:Number(t.id),p_tipo:'COMPLETO',p_detalle:m.querySelector('#tesTx').value.trim()||null}).then(function(){G.cerrarDet();recargar('Trabajo cerrado.');return true;}).catch(function(x){throw new Error(mErr(x));});}});
  else if(a==='cancelar')G.modal({titulo:'Cancelar trabajo',ok:'Cancelar trabajo',okClase:'peligro',cancelar:'Volver',html:'<p>El trabajo queda cerrado como <b>cancelado</b>; los pagos del plan sin factura se anulan.</p><label class="campo"><span>Motivo (mínimo 10 caracteres)</span><textarea id="tesTx" maxlength="1000"></textarea></label>',
    alAceptar:function(m){var v=m.querySelector('#tesTx').value.trim();if(v.length<10)throw new Error('Escribe el motivo (mínimo 10 caracteres).');
      return D.rpc('te_simple_cerrar',{p_trabajo:Number(t.id),p_tipo:'CANCELADO',p_detalle:v}).then(function(){G.cerrarDet();recargar('Trabajo cancelado.');return true;}).catch(function(x){throw new Error(mErr(x));});}});
  else if(a==='reasignar')conOpciones().then(function(o){
    G.modal({titulo:'Cambiar responsable',ok:'Cambiar',html:'<label class="campo"><span>Nuevo responsable</span><select id="tesRR">'+(o.responsables||[]).map(function(u){return '<option value="'+esc(u.id)+'"'+(String(u.id)===String(t.responsable_id)?' selected':'')+'>'+esc(u.nombre)+'</option>';}).join('')+'</select></label><p class="nota">Recibe el aviso en la campana y los atrasos pendientes.</p>',
      alAceptar:function(m){return ejecutar('te_simple_reasignar',{p_trabajo:Number(t.id),p_usuario:Number(m.querySelector('#tesRR').value)},'Responsable cambiado.');}});
  }).catch(function(x){G.toast(mErr(x),true);});
  else if(a==='cobro-editar')abrirCobroForm();
  else if(a==='vincular'){var pid=el.getAttribute('data-pago'),sel=$('tesVin'+pid);var doc=sel&&sel.value;if(!doc){G.toast('Elige la factura.',true);return;}
    D.rpc('te_simple_pago_vincular',{p_pago:Number(pid),p_documento:Number(doc)}).then(function(c){COBRO=c;pintarCobro();G.toast('Pago vinculado con la factura.');}).catch(function(x){G.toast(mErr(x),true);});}
  else if(a==='desvincular'){var pd=el.getAttribute('data-pago');
    G.modal({titulo:'Desvincular factura',ok:'Desvincular',okClase:'peligro',html:'<p>El pago queda sin factura (su estado vuelve a «sin factura vinculada»).</p>',
      alAceptar:function(){return D.rpc('te_simple_pago_vincular',{p_pago:Number(pd),p_documento:null}).then(function(c){COBRO=c;pintarCobro();return true;}).catch(function(x){throw new Error(mErr(x));});}});}
}

/* ── Cobro (solo Master) ── */
var COBRO=null;
function cargarCobro(){D.rpc('te_simple_cobro_ver',{p_trabajo:Number(FICHA.trabajo.id)}).then(function(c){COBRO=c;pintarCobro();})
  .catch(function(e){var p=$('tesPanel');if(p)p.innerHTML='<div class="aviso ambar">'+I('candado','ic-amb')+'<span>'+esc(mErr(e))+'</span></div>';});}
function pintarCobro(){
  var p=$('tesPanel');if(!p||!COBRO)return;var c=COBRO.cobro,cerr=!!FICHA.trabajo.cerrado_at,h='';
  h+='<div class="gc-prueba" role="note">'+I('candado','ic-amb')+'<div><b>Solo tú ves esta pestaña.</b> El responsable y Comercial no ven el valor, el plan ni el bono (el servidor no se los entrega).</div></div>';
  if(!COBRO.definido){h+='<section><div class="gc-vacio">Aún no defines el cobro de este trabajo.</div>'+(cerr?'':'<div class="acciones">'+btn('cobro-editar','Definir cobro','','moneda')+'</div>')+'</section>';p.innerHTML=h;pintarIc(p);return;}
  var total=COBRO.pagos.reduce(function(s,x){return s+Number(x.monto||0);},0);
  h+='<div class="gc-tri"><div><small>'+I('moneda','ic-ver')+' Valor</small><b>'+clp(c.valor)+'</b><span class="t3">exento · '+esc(FORMA[c.forma_pago]||c.forma_pago)+(c.forma_pago==='ANTICIPO'?' '+esc(String(c.anticipo_pct).replace('.',','))+' %':c.forma_pago==='CUOTAS'?' · '+c.n_cuotas:'')+'</span></div>'
    +'<div><small>'+I('check','ic-ver')+' Conciliado</small><b>'+clp(COBRO.conciliado)+'</b><span class="t3">de '+clpT(total)+'</span></div>'
    +'<div><small>'+I('trofeo','ic-amb')+' Bono del analista</small><b>'+(c.bono_tipo?clp(c.bono_monto):'<span class="nd">Sin bono</span>')+'</b><span class="t3">'+(c.bono_tipo==='PORCENTAJE'?esc(String(c.bono_valor).replace('.',','))+' % del valor':c.bono_tipo?'monto fijo':'')+(c.bono_beneficiario?' · '+esc(c.bono_beneficiario):'')+'</span></div></div>';
  if(c.costo_adicional>0)h+='<div class="cl"><span>Costo adicional · '+esc(c.costo_detalle||'')+'</span><b>'+clp(c.costo_adicional)+'</b></div>';
  if(c.nota)h+='<div class="cl"><span>Nota</span><b>'+esc(c.nota)+'</b></div>';
  h+='<section><h4>'+I('factura','ic-cel')+'Pagos · el estado viene de Cobranza / Conciliación</h4><div class="tabla-box"><table class="gt"><thead><tr><th>Pago</th><th class="num">Monto</th><th>Vence</th><th>Factura</th><th>Estado</th></tr></thead><tbody>';
  COBRO.pagos.forEach(function(x){var e=PEST[x.estado]||[x.estado,'gris'];
    var fac=x.documento_id?'Folio '+esc(x.folio||'—')+(cerr?'':' <button type="button" class="link" data-act="desvincular" data-pago="'+esc(x.id)+'">desvincular</button>')
      :(COBRO.cliente_id==null?'<span class="t3">Cliente externo</span>':cerr?'—':(COBRO.facturas.length?'<div class="tes-vin"><select id="tesVin'+esc(x.id)+'" aria-label="Factura"><option value="">Elige la factura…</option>'+COBRO.facturas.map(function(d){return '<option value="'+esc(d.id)+'">Folio '+esc(d.folio||'—')+' · '+esc(clpT(d.monto))+' · '+esc(d.concepto||'')+'</option>';}).join('')+'</select>'
        +'<button type="button" class="btn chico sec" data-act="vincular" data-pago="'+esc(x.id)+'">Vincular</button></div>':'<span class="t3">Sin facturas del cliente en Cobranza</span>'));
    h+='<tr><td>'+esc(x.concepto)+'</td><td class="num">'+clp(x.monto)+'</td><td>'+(x.vence_el?G.fFecha(x.vence_el):'Al terminar')+'</td><td>'+fac+'</td><td>'+chip(e[0],e[1])+(x.pagado_el?'<span class="sub">'+G.fFecha(x.pagado_el)+'</span>':'')+'</td></tr>';});
  h+='</tbody></table></div><p class="nota">Cada pago se vincula con la factura del cliente en Cobranza. Cuando Conciliación concilia esa factura, el pago queda «Conciliado» solo; aquí no se registran pagos a mano.</p></section>';
  if(!cerr)h+='<div class="acciones">'+btn('cobro-editar','Editar cobro','sec','lapiz')+'</div>';
  p.innerHTML=h;pintarIc(p);
}
function abrirCobroForm(){
  var c=(COBRO&&COBRO.cobro)||{forma_pago:'CONTADO',n_cuotas:3,anticipo_pct:50,dias_entre_cuotas:30,primer_vencimiento:S.hoy,costo_adicional:0};
  var forma=c.forma_pago, bono=c.bono_tipo||'';
  var html='<label class="campo"><span>Valor del trabajo ($, exento)</span><input type="number" id="tcV" min="1" step="1" value="'+esc(c.valor||'')+'"></label>'
    +'<div class="campo"><span>Forma de pago</span><div class="gc-seg" role="radiogroup" id="tcF">'+['CONTADO','ANTICIPO','CUOTAS'].map(function(k){return '<button type="button" class="fb'+(forma===k?' on':'')+'" data-f="'+k+'">'+FORMA[k]+'</button>';}).join('')+'</div></div>'
    +'<div class="campos2"><label class="campo" id="tcAW"><span>Anticipo (%)</span><input type="number" id="tcA" min="1" max="99" step="1" value="'+esc(c.anticipo_pct||50)+'"></label>'
    +'<label class="campo" id="tcNW"><span>N.º de cuotas (2 a 12)</span><input type="number" id="tcN" min="2" max="12" step="1" value="'+esc(c.forma_pago==='CUOTAS'?c.n_cuotas:3)+'"></label>'
    +'<label class="campo"><span id="tcPL">Vence el (primer pago)</span><input type="date" id="tcP" value="'+esc(c.primer_vencimiento||S.hoy)+'"></label>'
    +'<label class="campo" id="tcDW"><span>Días entre cuotas</span><input type="number" id="tcD" min="7" max="92" step="1" value="'+esc(c.dias_entre_cuotas||30)+'"></label></div>'
    +'<p class="nota" id="tcPrev"></p>'
    +'<div class="campos2"><label class="campo"><span>Costo adicional ($, opcional)</span><input type="number" id="tcC" min="0" step="1" value="'+esc(c.costo_adicional||'')+'"></label>'
    +'<label class="campo"><span>¿De qué es el costo?</span><input type="text" id="tcCD" maxlength="300" value="'+esc(c.costo_detalle||'')+'" placeholder="Ej.: notaría, Diario Oficial"></label></div>'
    +'<div class="campo"><span>Bono del analista</span><div class="gc-seg" role="radiogroup" id="tcB">'+[['','Sin bono'],['PORCENTAJE','% del valor'],['MONTO','Monto fijo']].map(function(k){return '<button type="button" class="fb'+(bono===k[0]?' on':'')+'" data-b="'+k[0]+'">'+k[1]+'</button>';}).join('')+'</div></div>'
    +'<label class="campo" id="tcBW"><span id="tcBL">Bono</span><input type="number" id="tcBV" min="0" step="1" value="'+esc(c.bono_valor||'')+'"></label>'
    +'<label class="campo"><span>Nota (opcional)</span><input type="text" id="tcNo" maxlength="1000" value="'+esc(c.nota||'')+'"></label>'
    +(COBRO&&COBRO.pagos.some(function(x){return x.documento_id;})?'<div class="aviso ambar">'+I('alerta','ic-amb')+'<span>Hay pagos vinculados a facturas: el valor, la forma y las fechas no cambian hasta desvincularlos.</span></div>':'');
  G.modal({titulo:'Cobro del trabajo · solo Master',ok:'Guardar cobro',okClase:'verde',html:html,alAbrir:function(m){
    function v(id){return m.querySelector(id).value;}
    function prev(){
      m.querySelector('#tcAW').hidden=forma!=='ANTICIPO';m.querySelector('#tcNW').hidden=forma!=='CUOTAS';m.querySelector('#tcDW').hidden=forma!=='CUOTAS';
      m.querySelector('#tcPL').textContent=forma==='CUOTAS'?'Vence la 1.ª cuota':forma==='ANTICIPO'?'Vence el anticipo':'Vence el pago';
      m.querySelector('#tcBW').hidden=!bono;m.querySelector('#tcBL').textContent=bono==='PORCENTAJE'?'Bono (% del valor)':'Bono ($)';
      var val=Number(v('#tcV'))||0,t='';
      if(val>0){if(forma==='CONTADO')t='Un pago de '+clpT(val)+' el '+G.fFecha(v('#tcP'))+'.';
        else if(forma==='ANTICIPO'){var an=Math.round(val*(Number(v('#tcA'))||0)/100);t='Anticipo '+clpT(an)+' el '+G.fFecha(v('#tcP'))+' · saldo '+clpT(val-an)+' al terminar.';}
        else{var n=Number(v('#tcN'))||0;if(n>=2){var b=Math.floor(val/n);t=n+' cuotas de '+clpT(b)+(val-b*n?' (la última '+clpT(val-b*(n-1))+')':'')+' cada '+(Number(v('#tcD'))||30)+' días desde el '+G.fFecha(v('#tcP'))+'.';}}
        if(bono){var bv=Number(v('#tcBV'))||0;t+=' Bono del analista: '+clpT(bono==='PORCENTAJE'?Math.round(val*bv/100):bv)+'.';}}
      m.querySelector('#tcPrev').textContent=t;
    }
    m.querySelector('#tcF').addEventListener('click',function(e){var b=e.target.closest('[data-f]');if(!b)return;forma=b.getAttribute('data-f');m.querySelectorAll('#tcF .fb').forEach(function(x){x.classList.toggle('on',x===b);});prev();});
    m.querySelector('#tcB').addEventListener('click',function(e){var b=e.target.closest('[data-b]');if(!b)return;bono=b.getAttribute('data-b');m.querySelectorAll('#tcB .fb').forEach(function(x){x.classList.toggle('on',x===b);});prev();});
    m.addEventListener('input',prev);prev();
  },alAceptar:function(m){
    function v(id){return m.querySelector(id).value.trim();}
    var p={valor:Number(v('#tcV')),forma_pago:forma,primer_vencimiento:v('#tcP')||S.hoy};
    if(!(p.valor>0&&Number.isInteger(p.valor)))throw new Error('El valor debe ser un entero mayor que 0.');
    if(forma==='ANTICIPO'){p.anticipo_pct=Number(v('#tcA'));if(!(p.anticipo_pct>=1&&p.anticipo_pct<=99))throw new Error('El anticipo va entre 1 y 99 %.');}
    if(forma==='CUOTAS'){p.n_cuotas=Number(v('#tcN'));p.dias_entre_cuotas=Number(v('#tcD'));if(!(Number.isInteger(p.n_cuotas)&&p.n_cuotas>=2&&p.n_cuotas<=12))throw new Error('Las cuotas van de 2 a 12.');}
    var cc=Number(v('#tcC')||0);if(cc>0){p.costo_adicional=cc;p.costo_detalle=v('#tcCD');if(p.costo_detalle.length<3)throw new Error('Indica de qué es el costo adicional.');}
    if(bono){p.bono_tipo=bono;p.bono_valor=Number(v('#tcBV'));if(!(p.bono_valor>0))throw new Error('Indica el valor del bono.');}
    if(v('#tcNo'))p.nota=v('#tcNo');
    return D.rpc('te_simple_cobro_definir',{p_trabajo:Number(FICHA.trabajo.id),p:p}).then(function(c){COBRO=c;FICHA.tab='cobro';refrescarFicha('Cobro guardado.');return true;}).catch(function(e){throw new Error(mErr(e));});
  }});
}

/* ── Tipos de trabajo ── */
function abrirTipos(){
  G.abrirDet('<div class="aviso lila"><span class="gc-spin"></span>Cargando los tipos…</div>');
  S.opc=null;conOpciones().then(function(o){
    var h='<div class="det-cab"><small>Plantillas reutilizables</small><h3>'+I('lista','ic-cel')+'Tipos de trabajo</h3></div>'
      +'<p class="nota">Cada tipo trae sus etapas y plazos. Al cambiarlo se publica una versión nueva: los trabajos ya abiertos no cambian.</p>'
      +'<div class="acciones">'+btn('tipo-nuevo','Nuevo tipo','','mas')+'</div><div class="tes-tipos">'
      +(o.tipos||[]).map(function(t){return '<div class="tes-tipo"><div><b>'+esc(t.nombre)+'</b><small>'+esc(t.etapas.length+' etapas · '+totalDias(t.etapas)+' días · versión '+t.version)+'</small>'
        +'<ol>'+t.etapas.map(function(e){return '<li>'+esc(e.nombre)+' <span class="t3">· '+esc(e.plazo_dias)+' d'+(e.visible_cliente?' · '+'cliente':'')+'</span></li>';}).join('')+'</ol></div>'
        +'<div class="acciones">'+btn('tipo-editar','Editar etapas','sec','lapiz',' data-tipo="'+esc(t.id)+'"')+(S.yo.es_master?btn('tipo-off','Desactivar','peligro','',' data-tipo="'+esc(t.id)+'"'):'')+'</div></div>';}).join('')
      +((o.tipos||[]).length?'':'<div class="gc-vacio">No hay tipos activos.</div>')+'</div>';
    $('gcDetCuerpo').innerHTML=h;pintarIc($('gcDetCuerpo'));
  }).catch(function(e){$('gcDetCuerpo').innerHTML='<div class="aviso rojo">'+I('alerta','ic-roj')+'<span>'+esc(mErr(e))+'</span></div>';});
}
function editarTipo(id){
  var t=id?(S.opc.tipos||[]).find(function(x){return String(x.id)===String(id);}):null, ed={etapas:t?copiaEtapas(t.etapas):[etapaVacia()]};
  var h='<div class="det-cab"><small>'+(t?'Versión '+t.version+' → '+(t.version+1):'Nuevo tipo')+'</small><h3>'+I('lapiz','ic-cel')+(t?esc(t.nombre):'Nuevo tipo de trabajo')+'</h3></div>'
    +'<div class="campos2"><label class="campo"><span>Nombre del tipo</span><input type="text" id="ttN" maxlength="120" value="'+esc(t?t.nombre:'')+'"></label>'
    +'<label class="campo"><span>Descripción (opcional)</span><input type="text" id="ttD" maxlength="500" value="'+esc(t&&t.descripcion||'')+'"></label></div>'
    +'<div id="tesEdCont"></div><label class="campo"><span>¿Qué cambió? (para la bitácora)</span><input type="text" id="ttC" maxlength="300" placeholder="Ej.: agrego la etapa de convenio"></label>'
    +'<p class="merr" id="tesErr" role="alert"></p><div class="acciones fin"><button type="button" class="btn sec" data-act="tipos">Volver</button><button type="button" class="btn verde" id="ttG">'+I('check')+'Guardar tipo</button></div>';
  $('gcDetCuerpo').innerHTML=h;var root=$('gcDetCuerpo');pintarIc(root);enlazarEditor(root,ed,null,null);
  root.querySelector('#ttG').addEventListener('click',function(){
    var err=root.querySelector('#tesErr'),bt=this;err.textContent='';var n=root.querySelector('#ttN').value.trim(),et;
    try{if(n.length<3)throw new Error('Escribe el nombre del tipo.');et=validarEtapas(ed.etapas).map(function(x){delete x.plantilla_paso_id;return x;});}catch(ex){err.textContent=ex.message;return;}
    bt.disabled=true;
    D.rpc('te_simple_tipo_guardar',{p_tipo:t?Number(t.id):null,p_nombre:n,p_descripcion:root.querySelector('#ttD').value.trim()||null,p_etapas:et,p_cambio:root.querySelector('#ttC').value.trim()||null})
      .then(function(r){S.opc=null;G.toast('Tipo guardado · versión '+(r&&r.version)+'.');abrirTipos();}).catch(function(e){bt.disabled=false;err.textContent=mErr(e);});
  });
}

/* ── Eventos ── */
document.addEventListener('click',function(ev){
  var b=ev.target.closest('[data-act]');if(!b||b.disabled)return;var a=b.getAttribute('data-act');
  if(a==='vista'){var v=b.getAttribute('data-v');if(v==='cerrados'){if(!S.cerrados){S.cerrados=true;recargar();}return;}if(S.cerrados){S.cerrados=false;S.vista=v;recargar();return;}S.vista=v;render();}
  else if(a==='fsem'){S.f.sem=b.getAttribute('data-v');render();}
  else if(a==='ficha')abrirFicha(b.getAttribute('data-id'));
  else if(a==='nuevo')abrirNuevo();
  else if(a==='tipos')abrirTipos();
  else if(a==='tipo-nuevo')editarTipo(null);
  else if(a==='tipo-editar')editarTipo(b.getAttribute('data-tipo'));
  else if(a==='tipo-off'){var tid=b.getAttribute('data-tipo');G.modal({titulo:'Desactivar tipo',ok:'Desactivar',okClase:'peligro',html:'<p>El tipo deja de aparecer al abrir trabajos. Los trabajos abiertos con él no cambian.</p>',
    alAceptar:function(){return D.rpc('te_simple_tipo_activar',{p_tipo:Number(tid),p_activo:false}).then(function(){S.opc=null;abrirTipos();return true;}).catch(function(e){throw new Error(mErr(e));});}});}
  else if(a==='cerrar-det')G.cerrarDet();
  else if(a==='recargar'){S.err=null;cargar();}
  else if(FICHA)accionFicha(a,b);
});
document.addEventListener('keydown',function(ev){if((ev.key==='Enter'||ev.key===' ')&&ev.target.tagName==='TR'&&ev.target.getAttribute('data-act')==='ficha'){ev.preventDefault();abrirFicha(ev.target.getAttribute('data-id'));}});
document.addEventListener('input',function(ev){if(ev.target.id==='tesBuscar'){S.f.buscar=ev.target.value.trim();var pos=ev.target.selectionStart;render();var i=$('tesBuscar');if(i){i.focus();try{i.setSelectionRange(pos,pos);}catch(e){}}}});
document.addEventListener('change',function(ev){var id=ev.target.id;if(id==='tesMios'){S.f.mios=ev.target.checked;render();}else if(id==='tesResp'){S.f.resp=ev.target.value;render();}else if(id==='tesTipo'){S.f.tipo=ev.target.value;render();}});

function iniciar(){
  pintarIc();
  $('gcDetCerrar').addEventListener('click',G.cerrarDet);$('gcVelo').addEventListener('click',G.cerrarDet);
  if(DEMO){$('gcDemo').hidden=false;document.documentElement.classList.remove('auth-pending');if(window.TES_DEMO_UI)window.TES_DEMO_UI(function(){G.cerrarDet();S.opc=null;FICHA=null;cargar();});}
  cargar();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',iniciar);else iniciar();
})();
