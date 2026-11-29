/* ============================================================
   sii-tramites/sii-tramites.js — Trámites SII (SII-PET, 29-11): peticiones administrativas, cartas y notificaciones del SII
   que trae Cartapra, con seguimiento y cierre («Marcar atendida» / «Reabrir»).
   Conectada SOLO a las RPC de la migración 202611291500_sii_peticiones (gestoor-backend), todas con el JWT del usuario:
     sii_tramites_lista · sii_tramite_detalle · sii_seguimiento_marcar
   Quién ve qué lo decide el servidor (lo mismo que la ficha del cliente: Master todo; el analista, su cartera).
   Marcar: Master o el analista contable / RR. HH. del cliente (el servidor responde puede_marcar por ítem).
   Fail-closed: si una lectura falla se muestra el error; nunca listas vacías inventadas.
   Todo texto del servidor pasa por GC.esc(). Sin estilos en línea (CSP).
   Modo demostración: sii-tramites-demo.js (solo ?demo=1 en localhost).
   ============================================================ */
(function(){
'use strict';
var G=window.GC, esc=G.esc, I=G.I, $=G.$;
var DEMO=window.SIT_DEMO===true&&G.LOCAL&&!!window.SIT_DEMO_API;

var ERR={
  SII_DATOS:'Datos no válidos (recarga la página).',
  SII_NO_EXISTE:'Ese trámite o carta ya no está en Gestoor (recarga la página).',
  SII_SIN_PERMISO:'Solo el Master o el analista asignado al cliente pueden marcarlo.',
  SII_NO_ATENDIDA:'Ese trámite no estaba marcado como atendido.',
  SII_NOTA_LARGA:'La nota puede tener hasta 500 caracteres.',
  SIN_PERMISO:'No tienes acceso a este cliente.',
  SIN_SESION:'No hay una sesión activa en Gestoor.',
  SII_RESPUESTA:'El servidor respondió algo inesperado.'
};
function mErr(e){
  if(e&&e.srv&&e.srv.code==='PGRST202')return 'Trámites SII todavía no está instalado en el servidor (PGRST202).';
  return G.msgError(e,ERR);
}
function codigoErr(cod){var e=new Error(cod);e.srv={code:'NEGOCIO',message:cod,status:200};return e;}
function exigirOk(r){if(!r||r.ok!==true)throw codigoErr((r&&r.codigo)||'SII_RESPUESTA');return r;}

/* ── Datos (real con JWT del usuario, o demostración local) ── */
var A=G.API;
var REAL={
  lista:function(vista,cliente){return A.rpc('sii_tramites_lista',{p_vista:vista,p_cliente:cliente||null});},
  detalle:function(cid,tipo,clave){return A.rpc('sii_tramite_detalle',{p_cliente:Number(cid),p_tipo:tipo,p_clave:String(clave)});},
  marcar:function(cid,tipo,clave,accion,nota){return A.rpc('sii_seguimiento_marcar',{p_cliente:Number(cid),p_tipo:tipo,p_clave:String(clave),p_accion:accion,p_nota:nota||null});}
};
var D=DEMO?window.SIT_DEMO_API:REAL;

/* ── Catálogos ── */
var TIPO={peticion:'Petición administrativa',solicitud:'Solicitud de antecedentes',carta:'Carta del SII',notificacion:'Notificación del SII'};
var ESTADO={recibida:['Recibida por el SII','ambar'],admitida:['Admitida · esperando respuesta','ambar'],requiere_antecedentes:['Requiere antecedentes','rojo'],
  cerrada:['Cerrada por el SII','verde'],abierta:['Por revisar','gris']};
var MOTIVO={atendida:'Atendida por el equipo',cerrada_sii:'Cerrada por el SII',antigua:'Antigua o sin movimiento',sin_fecha:'Sin fecha'};
var FILTROS=[['todos','Todo'],['rojo','Urgente'],['ambar','En trámite'],['verde','Cerradas por el SII'],['gris','Cartas y notificaciones']];
var PASO={recibida:'Recibida',admitida:'Admitida',antecedentes:'Requiere antecedentes',cerrada:'Cerrada'};

function fecha(iso){return iso?G.fFecha(iso):'—';}
function venceTxt(iso){
  var n=G.dias(G.hoyCL(),iso);if(n===null)return '';
  if(n<0)return 'vencida hace '+(-n)+(n===-1?' día':' días');
  if(n===0)return 'vence HOY';
  return 'vence en '+n+(n===1?' día':' días');
}
function estadoChip(i){
  if(!i.vigente&&i.motivo==='atendida')return '<span class="estado lila">'+esc(MOTIVO.atendida)+'</span>';
  var x=ESTADO[i.estado]||[i.estado,'gris'];
  if(i.estado==='requiere_antecedentes'&&i.semaforo==='ambar')x=[x[0],'ambar'];
  return '<span class="estado '+x[1]+'">'+esc(x[0])+'</span>';
}

/* ── Estado de la página ── */
var S={vista:'vigentes',datos:{},err:{},filtro:'todos',analista:'',q:'',cliente:null,limite:60,det:null,ocupado:false};
(function(){try{var v=new URL(location.href).searchParams.get('cliente');if(/^\d{1,18}$/.test(v||''))S.cliente=Number(v);}catch(e){}})();

function cargar(vista){
  vista=vista||S.vista;S.err[vista]=null;
  return D.lista(vista,null).then(function(r){
    exigirOk(r);if(!Array.isArray(r.items))throw codigoErr('SII_RESPUESTA');
    S.datos[vista]=r;render();
  }).catch(function(e){S.err[vista]=mErr(e);S.datos[vista]=null;render();});
}

function filtrados(L){
  var q=S.q.trim().toLowerCase();
  return L.filter(function(i){
    if(S.cliente&&Number(i.cliente&&i.cliente.id)!==S.cliente)return false;
    if(S.filtro!=='todos'&&i.semaforo!==S.filtro)return false;
    if(S.analista&&String(i.analista&&i.analista.id||'sin')!==S.analista)return false;
    if(q){var t=[i.cliente&&i.cliente.razon_social,i.cliente&&i.cliente.rut,i.titulo,i.tramite,i.numero].join(' ').toLowerCase();if(t.indexOf(q)<0)return false;}
    return true;
  });
}

/* ── Pantalla ── */
function kpi(acc,tit,n,sub,f){return '<div class="kpi clic '+acc+'" role="button" tabindex="0" data-act="filtro" data-f="'+f+'"><small>'+esc(tit)+'</small><b>'+esc(n)+'</b><p>'+esc(sub)+'</p></div>';}
function render(){
  var app=$('gcApp');if(!app)return;
  var vig=S.datos.vigentes, d=S.datos[S.vista], err=S.err[S.vista];
  var t=vig&&vig.totales||{};
  var h='<div class="card hero"><span class="gc-kicker">Lo que el SII le envió a tus clientes (vía Cartapra)</span>'
    +'<div class="gc-kpis">'
    +kpi('acc-rojo','Urgente',vig?t.rojo:'·','El SII pide antecedentes: plazo en 5 días o menos','rojo')
    +kpi('acc-ambar','En trámite',vig?t.ambar:'·','Peticiones recibidas o admitidas, esperando al SII','ambar')
    +kpi('acc-verde','Cerradas por el SII',vig?t.verde:'·','Últimos 30 días: revisa el resultado y márcalas','verde')
    +kpi('acc-lila','Cartas por revisar',vig?t.gris:'·','Cartas y notificaciones de los últimos 12 meses','gris')
    +'</div>'
    +'<details class="st-reglas"><summary>'+I('info','ic-cel')+'¿Qué se ve aquí y cuándo sale de la lista?</summary><ul>'
    +'<li>Cada <b>petición administrativa</b> se muestra una sola vez, con su línea de tiempo (Recibida → Admitida → Cerrada), aunque el SII mande una carta por cada paso.</li>'
    +'<li><b>Rojo</b>: el SII pide corregir o agregar antecedentes y la fecha límite es en 5 días o menos (o ya pasó). <b>Ámbar</b>: en trámite. <b>Verde</b>: cerrada por el SII.</li>'
    +'<li><b>Marcar atendida</b> la saca de la lista (queda en el Historial, con quién y cuándo). Si llega un paso nuevo de esa petición, vuelve sola.</li>'
    +'<li>Sale sola: la petición cerrada por el SII a los 30 días; la solicitud de antecedentes 30 días después de su fecha límite; las cartas de más de 12 meses.</li>'
    +'<li>Al analista le llega un aviso en la campana cuando el SII pide antecedentes o cierra una petición; el resto de las cartas avisa como siempre.</li></ul></details></div>';
  var tabs=[['vigentes','Vigentes',vig?vig.items.length:'·','alerta'],['historial','Historial',S.datos.historial?S.datos.historial.items.length:'·','historial']];
  h+='<nav class="gc-nav" role="tablist" aria-label="Secciones">'+tabs.map(function(x){var on=S.vista===x[0];
    return '<button type="button" class="sn'+(on?' on':'')+'" role="tab" aria-selected="'+on+'" data-act="vista" data-v="'+x[0]+'">'+I(x[3])+esc(x[1])+'<span class="cnt">'+esc(x[2])+'</span></button>';}).join('')+'</nav>';
  h+='<div role="tabpanel">';
  if(err)h+='<div class="aviso rojo">'+I('alerta','ic-roj')+'<span>No se pudieron cargar los trámites: '+esc(err)+'</span><button type="button" class="btn chico sec" data-act="recargar">Reintentar</button></div>';
  else if(!d)h+='<div class="aviso lila"><span class="gc-spin"></span>Cargando…</div>';
  else h+=barra(d.items)+lista(filtrados(d.items));
  h+='</div>';
  app.innerHTML=h;
}
function barra(L){
  var an={};L.forEach(function(i){var k=i.analista?String(i.analista.id):'sin';if(!an[k])an[k]=i.analista?i.analista.nombre:'Sin analista asignado';});
  var n={todos:0,rojo:0,ambar:0,verde:0,gris:0};L.forEach(function(i){if(S.cliente&&Number(i.cliente&&i.cliente.id)!==S.cliente)return;n.todos++;if(n[i.semaforo]!=null)n[i.semaforo]++;});
  var cli=S.cliente?(L.find(function(i){return Number(i.cliente&&i.cliente.id)===S.cliente;})||null):null;
  var h=(S.cliente?'<div class="aviso cel">'+I('persona','ic-cel')+'<span>Mostrando solo <b>'+esc(cli?cli.cliente.razon_social:'el cliente #'+S.cliente)+'</b>.</span><button type="button" class="btn chico sec" data-act="quitar-cliente">Ver todos los clientes</button></div>':'')
    +'<div class="gc-filtros" role="group" aria-label="Estado">'+(S.vista==='vigentes'?FILTROS:[['todos','Todo']]).map(function(f){
      return '<button type="button" class="f'+(S.filtro===f[0]?' on':'')+'" data-act="filtro" data-f="'+f[0]+'" aria-pressed="'+(S.filtro===f[0])+'">'+esc(f[1])+' <span class="cnt">'+n[f[0]]+'</span></button>';}).join('')+'</div>'
    +'<div class="st-barra"><input type="search" class="gc-buscar" id="stQ" placeholder="Buscar empresa, RUT, trámite o N°" aria-label="Buscar" value="'+esc(S.q)+'">'
    +'<select id="stAnalista" aria-label="Analista"><option value="">Todos los analistas</option>'
    +Object.keys(an).sort(function(a,b){return an[a].localeCompare(an[b]);}).map(function(k){return '<option value="'+esc(k)+'"'+(S.analista===k?' selected':'')+'>'+esc(an[k])+'</option>';}).join('')
    +'</select></div>';
  return h;
}
function lista(L){
  if(!L.length)return '<div class="gc-vacio">'+(S.vista==='vigentes'?'No hay trámites ni cartas vigentes en este filtro. ¡Al día!':'No hay nada en el historial con este filtro.')+'</div>';
  var h='<div class="st-lista">'+L.slice(0,S.limite).map(item).join('')+'</div>';
  if(L.length>S.limite)h+='<div class="st-mas"><button type="button" class="btn sec" data-act="mas">Ver más ('+(L.length-S.limite)+')</button></div>';
  return h;
}
function linea(i){
  if(i.tipo!=='peticion'&&i.tipo!=='solicitud')return '';
  var pasos=(i.cartas||[]).map(function(c){return c.paso;});
  var orden=i.tipo==='solicitud'?['antecedentes','cerrada']:['recibida','admitida','cerrada'];
  var act=i.estado==='cerrada'?'cerrada':i.estado==='requiere_antecedentes'?'antecedentes':i.estado;
  return '<ol class="st-linea" aria-label="Línea de tiempo">'+orden.map(function(p,k){
    var hecho=pasos.indexOf(p)>=0, on=p===act;
    var c=on?(p==='cerrada'?' act verde':p==='antecedentes'?' act rojo':' act'):hecho?' hecho':'';
    return (k?'<span class="fl" aria-hidden="true">→</span>':'')+'<li class="'+c.trim()+'">'+(hecho||on?I('check'):'')+esc(PASO[p])+'</li>';}).join('')+'</ol>';
}
function item(i){
  var k=' data-cli="'+esc(i.cliente&&i.cliente.id)+'" data-tipo="'+esc(i.tipo)+'" data-clave="'+esc(i.clave)+'"';
  var meta=[];
  if(i.tipo==='peticion'||i.tipo==='solicitud'){
    if(i.fecha_ingreso)meta.push('Ingreso: <b>'+fecha(i.fecha_ingreso)+'</b>');
    if(i.estado==='admitida'&&i.plazo_sii)meta.push('Plazo del SII: <b>'+esc(i.plazo_sii)+'</b>'+(i.plazo_sii_fecha?' (≈ '+fecha(i.plazo_sii_fecha)+(G.dias(G.hoyCL(),i.plazo_sii_fecha)<0?' · <span class="urg">plazo del SII vencido</span>':'')+')':''));
    if(i.estado==='requiere_antecedentes')meta.push(i.fecha_limite?'Responder antes del <b>'+fecha(i.fecha_limite)+'</b> · <span class="'+(i.semaforo==='rojo'?'urg':'')+'">'+esc(venceTxt(i.fecha_limite))+'</span>':'<span class="urg">Revisa la fecha límite en la carta</span>');
    if(i.estado==='cerrada'&&i.fecha_cierre)meta.push('Cerrada el <b>'+fecha(i.fecha_cierre)+'</b>');
  }else{
    meta.push(esc(TIPO[i.tipo]||'Carta')+' del <b>'+fecha(i.fecha)+'</b>');
    if(i.plazo)meta.push('Plazo: <b>'+esc(i.plazo)+'</b>');
  }
  meta.push(I('persona','ic-mor')+esc(i.analista?i.analista.nombre:'Sin analista asignado'));
  var seg=i.seguimiento&&i.seguimiento.estado==='atendida'?'<div class="seg">'+I('check','ic-ver')+'Atendida por '+esc(i.seguimiento.por||'—')+' · '+esc(G.fHora(i.seguimiento.en))+(i.seguimiento.nota?' · «'+esc(i.seguimiento.nota)+'»':'')
    +(i.vigente?' · <b>llegó un paso nuevo después</b>':'')+'</div>':'';
  var acc='<button type="button" class="btn chico sec" data-act="ver"'+k+'>'+I('ver')+'Ver '+(i.cartas&&i.cartas.length>1?'cartas ('+i.cartas.length+')':'carta')+'</button>';
  if(i.puede_marcar){
    if(S.vista==='vigentes')acc+='<button type="button" class="btn chico verde" data-act="marcar"'+k+'>'+I('check')+'Marcar atendida</button>';
    else if(i.motivo==='atendida')acc+='<button type="button" class="btn chico sec" data-act="reabrir"'+k+'>Reabrir</button>';
  }
  return '<article class="st-item '+esc(i.semaforo||'gris')+'">'
    +'<div><div class="c1"><a class="emp" href="../clientes/index.html?abrir='+esc(i.cliente&&i.cliente.id)+'">'+esc(i.cliente&&i.cliente.razon_social||'Cliente')+'</a>'
    +estadoChip(i)+(i.nueva?'<span class="st-nueva">Nueva</span>':'')+(!i.vigente&&i.motivo&&i.motivo!=='atendida'&&i.motivo!=='cerrada_sii'?'<span class="estado gris">'+esc(MOTIVO[i.motivo]||i.motivo)+'</span>':'')+'</div>'
    +'<p class="tit">'+esc(i.tramite||i.titulo)+'<small>'+esc(i.tramite?i.titulo:(TIPO[i.tipo]||''))+'</small></p>'
    +linea(i)
    +'<div class="meta">'+meta.map(function(m){return '<span>'+m+'</span>';}).join('')+'</div>'
    +(i.resultado?'<p class="res"><b>Resultado:</b> '+esc(i.resultado)+'</p>':'')
    +seg+'</div>'
    +'<div class="acc">'+acc+'</div></article>';
}

/* ── Detalle (texto de cada carta + bitácora) ── */
function buscar(cid,tipo,clave){
  var L=[].concat(S.datos.vigentes?S.datos.vigentes.items:[],S.datos.historial?S.datos.historial.items:[]);
  return L.find(function(i){return String(i.cliente&&i.cliente.id)===String(cid)&&i.tipo===tipo&&String(i.clave)===String(clave);})||null;
}
function abrirDetalle(cid,tipo,clave){
  G.abrirDet('<div class="aviso lila"><span class="gc-spin"></span>Abriendo…</div>');
  D.detalle(cid,tipo,clave).then(exigirOk).then(function(r){
    var i=r.item||{}, h='<div class="det-cab"><small>'+I('correo')+' '+esc(TIPO[i.tipo]||'Trámite')+'</small>'
      +'<h3>'+esc(i.tramite||i.titulo)+'</h3>'
      +'<div class="st-cab">'+estadoChip(i)+' <a class="link" href="../clientes/index.html?abrir='+esc(i.cliente&&i.cliente.id)+'">'+esc(i.cliente&&i.cliente.razon_social)+' · '+esc(i.cliente&&i.cliente.rut)+'</a></div></div>'
      +linea(i)
      +'<div class="st-datos">'
      +(i.numero?'<div>N°<b>'+esc(i.numero)+'</b></div>':'')
      +(i.fecha_ingreso?'<div>Ingreso<b>'+fecha(i.fecha_ingreso)+'</b></div>':'')
      +(i.plazo_sii?'<div>Plazo del SII<b>'+esc(i.plazo_sii)+(i.plazo_sii_fecha?' · ≈ '+fecha(i.plazo_sii_fecha):'')+'</b></div>':'')
      +(i.fecha_limite?'<div>Fecha límite<b>'+fecha(i.fecha_limite)+' · '+esc(venceTxt(i.fecha_limite))+'</b></div>':'')
      +(i.funcionario?'<div>Funcionario del SII<b>'+esc(i.funcionario)+'</b></div>':'')
      +'<div>Analista<b>'+esc(i.analista?i.analista.nombre:'Sin analista asignado')+'</b></div></div>'
      +(i.resultado?'<p class="aviso verde">'+I('check','ic-ver')+'<span><b>Resultado:</b> '+esc(i.resultado)+'</span></p>':'')
      +'<section><h4>Cartas del SII</h4>'
      +(r.cartas||[]).map(function(c,k,arr){
        return '<details class="st-carta"'+(k===arr.length-1?' open':'')+'><summary><span>'+esc(c.paso?PASO[c.paso]||c.titulo:c.titulo)+'</span><small>'+fecha(c.fecha)+(c.medio?' · '+esc(c.medio):'')+'</small></summary>'
          +(c.texto?'<p class="st-texto">'+esc(c.texto)+'</p>':'<p class="st-texto">Cartapra no trajo el texto de esta carta (solo el título). Revísala en el sitio del SII.</p>')+'</details>';}).join('')
      +'</section><section><h4>Seguimiento del equipo</h4>'
      +((r.bitacora||[]).length?'<ul class="st-bit">'+r.bitacora.map(function(b){return '<li><b>'+esc(b.estado==='atendida'?'Atendida':'Reabierta')+'</b> por '+esc(b.por||'—')+' · '+esc(G.fHora(b.en))+(b.nota?'<br>«'+esc(b.nota)+'»':'')+'</li>';}).join('')+'</ul>'
        :'<p class="nota">Aún nadie la marcó como atendida.</p>')
      +'</section><div class="acciones">'
      +(i.puede_marcar&&i.vigente?'<button type="button" class="btn verde" data-act="marcar" data-cli="'+esc(i.cliente.id)+'" data-tipo="'+esc(i.tipo)+'" data-clave="'+esc(i.clave)+'">'+I('check')+'Marcar atendida</button>':'')
      +(i.puede_marcar&&!i.vigente&&i.motivo==='atendida'?'<button type="button" class="btn sec" data-act="reabrir" data-cli="'+esc(i.cliente.id)+'" data-tipo="'+esc(i.tipo)+'" data-clave="'+esc(i.clave)+'">Reabrir</button>':'')
      +'</div>';
    $('gcDetCuerpo').innerHTML=h;
  }).catch(function(e){$('gcDetCuerpo').innerHTML='<div class="aviso rojo">'+I('alerta','ic-roj')+'<span>No se pudo abrir: '+esc(mErr(e))+'</span></div>';});
}

/* ── Marcar atendida / reabrir ── */
function marcar(cid,tipo,clave,accion){
  var i=buscar(cid,tipo,clave), nom=i?(i.cliente.razon_social+' · '+(i.tramite||i.titulo)):'este trámite';
  G.modal({titulo:accion==='atendida'?'Marcar como atendida':'Reabrir',ok:accion==='atendida'?'Marcar atendida':'Reabrir',okClase:accion==='atendida'?'verde':'',
    html:'<p class="nota">'+esc(nom)+'</p>'
      +(accion==='atendida'?'<p class="nota">Sale de lo vigente (en Gestoor y en MiContadoor del cliente) y queda en el Historial con tu nombre.</p>'
        :'<p class="nota">Vuelve a lo vigente.</p>')
      +'<label class="campo"><span>Nota (opcional)</span><textarea id="stNota" maxlength="500" placeholder="Ej.: se subieron los antecedentes el 28-11"></textarea></label>',
    alAceptar:function(m){
      var nota=(m.querySelector('#stNota').value||'').trim();
      if(nota.length>500)throw new Error(ERR.SII_NOTA_LARGA);
      return D.marcar(cid,tipo,clave,accion,nota).then(exigirOk).then(function(r){
        G.toast(r.sin_cambio?'Ya estaba marcada como atendida.':accion==='atendida'?'Listo: marcada como atendida.':'Reabierta: vuelve a lo vigente.');
        G.cerrarDet();S.datos={};render();cargar('vigentes');cargar('historial');return true;
      }).catch(function(e){throw new Error(mErr(e));});
    }});
}

/* ── Eventos ── */
function claveDe(b){return [b.getAttribute('data-cli'),b.getAttribute('data-tipo'),b.getAttribute('data-clave')];}
document.addEventListener('click',function(ev){
  var b=ev.target.closest('[data-act]');if(!b)return;var a=b.getAttribute('data-act');
  if(a==='vista'){S.vista=b.getAttribute('data-v');S.limite=60;if(S.vista==='historial')S.filtro='todos';if(!S.datos[S.vista])cargar(S.vista);render();}
  else if(a==='filtro'){S.filtro=b.getAttribute('data-f');S.vista='vigentes';S.limite=60;render();}
  else if(a==='recargar'){S.datos[S.vista]=null;render();cargar(S.vista);}
  else if(a==='quitar-cliente'){S.cliente=null;try{var u=new URL(location.href);u.searchParams.delete('cliente');history.replaceState(null,'',u.pathname+u.search);}catch(e){}render();}
  else if(a==='mas'){S.limite+=60;render();}
  else if(a==='ver'){var k=claveDe(b);abrirDetalle(k[0],k[1],k[2]);}
  else if(a==='marcar'){var m=claveDe(b);marcar(m[0],m[1],m[2],'atendida');}
  else if(a==='reabrir'){var r=claveDe(b);marcar(r[0],r[1],r[2],'reabierta');}
});
document.addEventListener('keydown',function(ev){
  if(ev.key!=='Enter'&&ev.key!==' ')return;var t=ev.target;
  if(t&&t.classList&&t.classList.contains('kpi')&&t.getAttribute('data-act')==='filtro'){ev.preventDefault();S.filtro=t.getAttribute('data-f');S.vista='vigentes';render();}
});
document.addEventListener('input',function(ev){
  if(ev.target&&ev.target.id==='stQ'){S.q=ev.target.value;S.limite=60;var pos=ev.target.selectionStart;render();var q=$('stQ');if(q){q.focus();try{q.setSelectionRange(pos,pos);}catch(e){}}}
});
document.addEventListener('change',function(ev){if(ev.target&&ev.target.id==='stAnalista'){S.analista=ev.target.value;S.limite=60;render();}});

function iniciar(){
  var c=$('gcDetCerrar');if(c){c.innerHTML=I('cerrar');c.addEventListener('click',G.cerrarDet);}
  var v=$('gcVelo');if(v)v.addEventListener('click',G.cerrarDet);
  if(DEMO){$('gcDemo').hidden=false;document.documentElement.classList.remove('auth-pending');if(window.SIT_DEMO_UI)window.SIT_DEMO_UI(function(){G.cerrarDet();S.datos={};render();cargar('vigentes');});}
  cargar('vigentes');
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',iniciar);else iniciar();
})();
