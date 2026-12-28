/* ============================================================
   prospectos/crm-v2.js — CRM-V2 (encargo 27-12 «Implementación prioritaria del proceso comercial»)
   · Cierre ÚNICO de reunión: 8 resultados con sus datos obligatorios (RPC com_reunion_cerrar). Ninguna reunión se cierra sin
     resultado y, si el prospecto sigue abierto, sin próximo paso con fecha. «No asistió» crea sola la tarea «Reagendar la reunión (día hábil siguiente)».
   · Datos comerciales de la ficha (com_crm_ficha) y su edición (com_crm_editar: solo los campos permitidos, nunca la etapa).
   · Contadores de la barra (com_crm_control) y aviso de posibles duplicados al crear (com_crm_duplicados: solo busca, nunca une ni borra).
   Nada de aquí envía mensajes al prospecto. La base valida todo de nuevo (fail-closed): esta pantalla solo ayuda a no equivocarse.
   Todo texto de la base pasa por esc().
   ============================================================ */
(function(root){
'use strict';
// Lista ÚNICA de etapas (Fase 3) = com_etapa_nombre() de la base.
var ETAPAS=[
  ['nuevo','Nuevo prospecto','#5CC8FF'],['agendado','Reunión agendada','#C77BC9'],['no_asistio','No asistió','#E07A6E'],
  ['reunion_realizada','Reunión realizada','#E39BE5'],['propuesta','Propuesta presentada','#FFD24D'],['seguimiento','Seguimiento','#FF9F43'],
  ['cliente','Ganado','#5FCF9C'],['descartado','Perdido','#8A7490'],['cumplimiento','Cumplimiento','#7FB7FF'],
  ['formalizacion','Formalización','#7FB7FF'],['regularizacion','Regularización','#7FB7FF'],['reactivar','Reactivar en fecha','#B9A3C0']];
var ANTIGUAS={no_calificado:'Perdido · No califica',emprendedor_solicitado:'Cumplimiento'};   // hasta el paso «d» (migración de etapas)
// Motivo de pérdida: UNA sola lista (valores de ck_leads_motivo_perdida).
var MOTIVOS=[['precio','Precio'],['eligio_otro','Ya tiene contador / eligió otro'],['no_responde','No responde'],['no_calza','No califica'],['lo_hara_solo','Lo hará solo'],['otro','Otro']];
var PLANES=[['cumplimiento','Cumplimiento'],['pro','PRO'],['estrategico','Estratégico']];
// Códigos de la agenda (GESTOOR, CHECK en la base). Se muestran con su etiqueta y se editan con lista.
var RECIBE=[['solo_declara','Solo declara impuestos'],['reportes_ocasionales','Reportes de vez en cuando'],['balances_reuniones','Balances y reuniones'],
  ['info_insuficiente','Recibe información, pero no le alcanza'],['lo_llevo_yo','Lo lleva él/ella mismo/a'],['sin_contador','No tiene contador']];
var COMENZAR=[['este_mes','Este mes'],['proximo_mes','El próximo mes'],['tres_meses_mas','En 3 meses o más'],['comparando','Está comparando opciones']];
var DECIDE=[['yo','Decide él/ella'],['con_socio','Decide con su socio/a'],['otra_persona','Decide otra persona']];
var SERVICIOS=[['formalizacion','Formalización (constituir o modificar empresa)'],['regularizacion','Regularización (ponerse al día)'],['cumplimiento','Cumplimiento (solo declarar)']];
var RES=[
  ['sin_propuesta','🗣️ Asistió · sin propuesta aún',false],['propuesta','📄 Asistió · propuesta presentada',false],['seguimiento','⏳ Seguimiento (le falta decidir)',false],['puntual','🧩 Asistió · servicio puntual',false],
  ['ganado','🎉 Ganado',false],['perdido','✖️ Perdido',false],
  ['no_asistio','🚫 No asistió',true],['cancelo','↩️ Canceló',true],['reprogramo','🔁 Reprogramó',true]];   // [código, texto, necesita reunión]
var CON_PROXIMO=['sin_propuesta','propuesta','seguimiento','puntual','ganado','cancelo','reprogramo'];
var ASISTIO=['sin_propuesta','propuesta','seguimiento','puntual','ganado'];
var CANALES=[['whatsapp','WhatsApp'],['llamada','Llamada'],['correo','Correo'],['reunion','Reunión'],['otro','Otro']];
var TEMPS=[['caliente','🔥 Caliente'],['tibio','🌤 Tibio'],['frio','❄️ Frío']], PRIOS=[['alta','Alta'],['media','Media'],['baja','Baja']];
// Cierre Invertido (28-12): mismas opciones que la base (CHECK de leads).
var SENALES=[['pidio_pagar','Pidió datos para pagar'],['eligio_plan','Eligió un plan'],['eligio_fecha','Eligió fecha de inicio'],['pidio_reservar','Pidió reservar su lugar'],['como_comenzar','Preguntó cómo comenzar'],['siguiente_paso','Aceptó un siguiente paso concreto']];
var NO_RESP_T={situacion:'Situación',problema:'Problema',consecuencia:'Consecuencia',objetivo:'Objetivo',espera_contador:'Qué espera del contador'};
var ESPEJO_T={confirmo:'Confirmó',corrigio:'Corrigió',no_confirmo:'No confirmó'},SINO_T={si:'Sí',no:'No',no_responde:'No respondió',no_sabe:'No sabe'};
var OBJ_T={caro:'Es caro',pensar:'Lo voy a pensar',socio:'Lo hablo con mi socio/a',ya_tiene:'Ya tengo contador',comparar:'Estoy comparando',sin_tiempo:'No tengo tiempo',no_momento:'No es el momento',solo_tramite:'Solo quiero un trámite',otra:'Otra'};
// Qué se activa solo al guardar (lo crea la base; son tareas del equipo, no mensajes al prospecto).
var ACTIVA={sin_propuesta:'Se crea la tarea con tu próximo paso.',propuesta:'Se activan solas: día 1 WhatsApp · día 3 llamada · día 7 correo · día 14 último contacto, más tu próximo paso.',
  seguimiento:'Se crea la tarea con tu próximo paso (sin la cadena de la propuesta).',puntual:'Se crea la tarea con tu próximo paso.',ganado:'Se detiene el seguimiento de venta y se abre su caso en Onboarding («por iniciar»).',perdido:'Se cancelan sus tareas pendientes.'};
var AVANZADAS=['propuesta','seguimiento','cliente','cumplimiento','formalizacion','regularizacion'];
var SUGERIDO={seguimiento:'Resolver lo que le falta para decidir',sin_propuesta:'Enviar la propuesta',propuesta:'Llamar para resolver dudas de la propuesta',puntual:'Enviar la cotización del servicio',ganado:'Iniciar la incorporación: datos y accesos',
  cancelo:'Escribirle para ofrecer otra hora',reprogramo:'Enviarle el enlace para elegir la nueva hora'};
var MSJ={
  FALTAN_NOTAS:'Escribe las notas de la reunión (mínimo 5 letras).',FALTA_PROXIMA_ACCION:'Falta el próximo paso con su fecha.',
  FALTAN_DATOS_PROPUESTA:'Para «Propuesta presentada» faltan datos: plan, valor, objeción, quién decide y las fechas de envío y vigencia.',
  FALTA_DATOS_PROPUESTA:'Para pasar a «Propuesta presentada» usa «Cerrar reunión»: hay que registrar plan y valor presentado.',
  FALTAN_DATOS_GANADO:'Para «Ganado» faltan datos: plan, valor mensual contratado, Operación Renta (0 si no la contrata), servicios adicionales («Ninguno» si no hay) y fecha de inicio.',
  FALTA_PROBLEMA:'Si asistió, anota el problema principal con sus palabras (o marca en el guion que no quiso responder).',
  FALTA_DIAGNOSTICO:'Antes de la propuesta: problema, consecuencia y objetivo del Diagnóstico (o «no quiso responder»).',
  FALTA_MOTIVO_RECOMENDACION:'Escribe el motivo de la recomendación, ligado a su problema.',FALTA_CANAL:'Elige el canal del próximo contacto.',
  FALTA_QUE_FALTA_DECIDIR:'Escribe qué le falta para decidir.',FECHA_REACTIVAR_INVALIDA:'La fecha para reactivar debe ser futura (máximo 2 años).',
  FALTA_MOTIVO_REACTIVAR:'Escribe por qué y cuándo retomarlo.',FALTA_SENAL_CALIENTE:'«Caliente» necesita una señal concreta (eligió plan o fecha, pidió pagar…).',
  FALTA_MOTIVO_PRIORIDAD:'Si cambias la prioridad a mano, escribe el motivo.',FALTA_RESPUESTA:'Si respondió, anota qué dijo.',ETAPA_NO_PERMITE:'Esa acción no corresponde a la etapa actual.',FECHA_INICIO_INVALIDA:'Revisa la fecha de inicio (hasta 90 días atrás o un año adelante).',FALTA_TEMPERATURA:'Elige la temperatura.',FALTA_DATOS_GANADO:'Para pasar a «Ganado» registra el plan y el valor mensual vendido.',
  FALTA_MOTIVO_PERDIDA:'Elige el motivo de pérdida.',FALTA_SERVICIO:'Elige qué servicio puntual quiere.',FALTA_REUNION:'Ese resultado necesita una reunión agendada.',
  RESERVA_NO_TERMINADA:'Esa reunión todavía no termina: ciérrala cuando acabe.',RESERVA_YA_CERRADA:'Esa reunión ya tenía resultado. Recarga la página.',
  FECHAS_PROPUESTA_INVALIDAS:'Revisa las fechas: el envío no puede ser futuro y la vigencia va desde el envío (máximo 120 días).',
  FECHA_CIERRE_INVALIDA:'La fecha de cierre no puede ser futura.',FECHA_INVALIDA:'La fecha del próximo paso no puede ser pasada.',
  VALOR_INVALIDO:'Revisa los valores en UF (mayor que 0 y menor que 1.000).',PLAN_INVALIDO:'Elige un plan de la lista.',MOTIVO_INVALIDO:'Elige un motivo de la lista.',
  RESPONSABLE_INVALIDO:'Ese responsable no está activo.',SIN_PERMISO_REASIGNAR:'Solo el Master o el equipo Comercial pueden asignar a otra persona.',
  FALTA_RESPONSABLE:'Todo prospecto debe tener responsable.',CLAVE_PROHIBIDA:'Las notas parecen tener una clave o contraseña: no se guardan claves aquí.',
  TEXTO_MUY_LARGO:'El texto es demasiado largo: resúmelo.',DATO_OBLIGATORIO:'Ese dato es obligatorio en su etapa: puedes corregirlo, pero no dejarlo vacío.',DATOS_INVALIDOS:'Algún dato no tiene el formato correcto. Revisa fechas, valores y listas.',CAMPO_NO_EDITABLE:'Ese dato no se cambia desde aquí.',
  VERSION_CONFLICTO:'Otra persona cambió este prospecto recién. Recarga y vuelve a intentar.',TEMPERATURA_INVALIDA:'Elige la temperatura de la lista.',
  SIN_PERMISO_ESCRITURA:'Solo el Master y el equipo Comercial pueden guardar.'};

var D=root.ComDatos;
function esc(s){return D?D.esc(s):String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function nombre(et){if(!et)return 'Nuevo prospecto';for(var i=0;i<ETAPAS.length;i++)if(ETAPAS[i][0]===et)return ETAPAS[i][1];return ANTIGUAS[et]||String(et);}
function mensaje(e){var m=String(e&&e.message||e||'');for(var k in MSJ)if(m.indexOf(k)>=0)return MSJ[k];return D?D.mensaje(e):m;}
function de(lista,v){var x=(lista||[]).filter(function(y){return y[0]===v;})[0];return x?x[1]:null;}
function hoy(){return D.hoy();}
function mas(n){return D.sumarDias(hoy(),n);}
function fecha(y){if(!y)return '—';var s=String(y).slice(0,10).split('-');return s[2]+'-'+s[1]+'-'+s[0];}
function uf(n){return n==null||n===''?'—':String(n).replace('.',',')+' UF';}
function fechaReu(r){if(!r)return '';var d=new Date(r.inicio);return d.toLocaleDateString('es-CL',{timeZone:'America/Santiago',weekday:'short',day:'numeric',month:'short'})+' · '+d.toLocaleTimeString('es-CL',{timeZone:'America/Santiago',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});}

function modal(html,alAbrir){
  var velo=document.createElement('div');velo.className='cm-velo';
  var m=document.createElement('div');m.className='cm-modal c2-modal';m.setAttribute('role','dialog');m.setAttribute('aria-modal','true');m.setAttribute('aria-labelledby','c2Tit');
  m.innerHTML=html;var previo=document.activeElement;
  function cerrar(){velo.remove();m.remove();document.removeEventListener('keydown',tecla,true);try{if(previo)previo.focus();}catch(e){}}
  function tecla(e){if(e.key==='Escape'){e.preventDefault();cerrar();}}
  document.body.appendChild(velo);document.body.appendChild(m);velo.onclick=cerrar;document.addEventListener('keydown',tecla,true);
  alAbrir(m,cerrar);return m;
}
function opciones(lista,sel,vacio){return (vacio?'<option value="">— elegir —</option>':'')+lista.map(function(x){return '<option value="'+esc(x[0])+'"'+(String(sel)===String(x[0])?' selected':'')+'>'+esc(x[1])+'</option>';}).join('');}
function campo(id,etq,html,ayuda){return '<div class="c2-campo"><label class="lbl" for="'+id+'">'+esc(etq)+'</label>'+html+(ayuda?'<small class="c2-ayuda">'+esc(ayuda)+'</small>':'')+'</div>';}
function inp(id,v,attrs){return '<input class="inp" id="'+id+'" value="'+esc(v==null?'':v)+'" '+(attrs||'')+'>';}
function num(id,v){return inp(id,v,'type="number" inputmode="decimal" step="0.01" min="0.01" max="999.99" placeholder="Ej.: 3"');}
function dia(id,v,min,max){return inp(id,v,'type="date"'+(min?' min="'+min+'"':'')+(max?' max="'+max+'"':''));}

// ═════ Cierre único de reunión ═════
// o = {p (prospecto de com_simple_item), reserva ({id,inicio,fin}|null), resultado (preseleccionado|null), alGuardar(respuesta)}
function cerrar(o){
  var p=o.p;if(!p)return;
  if(!p.actualizado){D.toast(mensaje('VERSION_CONFLICTO'));return;}
  D.rpc('com_crm_ficha',{p_id:Number(p.id)}).then(function(f){abrirCierre(o,f||{});}).catch(function(e){D.toast(mensaje(e));});
}
function abrirCierre(o,f){
  // o.guion: se abre desde el guion → lo ya anotado NO se vuelve a pedir y guarda o.guardar(resultado, datos) (com_guion_cerrar).
  var p=o.p, r=o.reserva||null, st={resultado:o.resultado||null}, GU=!!o.guion;
  // No retroceder (igual que la base): en Propuesta, Seguimiento o una etapa ganada, «sin propuesta» y «no asistió» no cambian la etapa.
  var et=f.etapa||p.etapa||'nuevo', mantiene=function(R){return (R==='sin_propuesta'||R==='no_asistio')&&AVANZADAS.indexOf(et)!==-1;},
      conProx=function(R){return CON_PROXIMO.indexOf(R)!==-1||(R==='no_asistio'&&(et==='propuesta'||et==='seguimiento'));};
  ['plan','valor_presentado_uf','objecion','decide_nombre','renta_uf','adicionales','valor_vendido_uf','propuesta_enviada_el','propuesta_vigencia','fecha_inicio','temperatura',
   'problema','motivo_recomendacion','falta_decidir','canal_proximo'].forEach(function(k){if(f[k]!=null)st[k]=f[k];});
  var nr=Array.isArray(f.diag_sin_respuesta)?f.diag_sin_respuesta:[], tiene=function(k){return (st[k]!=null&&String(st[k]).trim()!=='')||nr.indexOf(k)>=0;};
  if(GU){st.propuesta_enviada_el=null;st.propuesta_vigencia=null;}   // reunión nueva → fechas nuevas
  var ya={};['plan','valor_presentado_uf','objecion','decide_nombre','temperatura'].forEach(function(k){if(GU&&st[k]!=null&&String(st[k]).trim()!=='')ya[k]=true;});if(o.notas)st.notas=String(o.notas).slice(0,1500);
  st.responsable_id=(f.responsable&&f.responsable.id)||(p.responsable&&p.responsable.id)||'';
  var resps=(f.responsables_posibles||[]).map(function(u){return [u.id,u.nombre];});
  var gracias=r&&r.fin&&(Date.now()-new Date(r.fin).getTime())<=72*36e5;
  var tit=GU?'🏁 Cerrar reunión':r?'✅ Cerrar reunión':'📝 Registrar resultado';
  var h='<h2 id="c2Tit">'+tit+'</h2><p>'+esc(p.nombre||'Prospecto')+' · '+esc(p.empresa||'Empresa no informada')+(r?' · reunión del '+esc(fechaReu(r)):'')+'</p>'
    +'<fieldset class="c2-res"><legend class="lbl">¿Qué pasó? (obligatorio)</legend><div class="c2-grid">'
    +RES.filter(function(x){return GU?x[0]!=='cancelo'&&x[0]!=='reprogramo':(!x[2]||r);}).map(function(x){return '<label class="c2-op"><input type="radio" name="c2Res" value="'+x[0]+'"'+(st.resultado===x[0]?' checked':'')+'><span>'+esc(x[1])+'</span></label>';}).join('')
    +'</div></fieldset><div id="c2Campos"></div><div class="msg err" id="c2Msg" role="status"></div>'
    +'<div class="crm-macc"><button type="button" class="btn" id="c2No">Cancelar</button><button type="button" class="btn p" id="c2Si">Guardar</button></div>';
  modal(h,function(m,cerrarM){
    var cont=m.querySelector('#c2Campos'), msg=m.querySelector('#c2Msg'), si=m.querySelector('#c2Si');
    function leer(){m.querySelectorAll('[data-k]').forEach(function(x){st[x.getAttribute('data-k')]=x.value;})}
    function pintarCampos(){
      var R=st.resultado;if(!R){cont.innerHTML='<p class="c2-nota">Elige el resultado y te pediremos solo los datos que corresponden.</p>';return;}
      var c='';
      if(GU&&(R==='propuesta'||R==='ganado')){var dg=[ya.plan?de(PLANES,st.plan):null,ya.valor_presentado_uf?uf(st.valor_presentado_uf):null,ya.objecion?'objeción: '+st.objecion:null,ya.decide_nombre?'decide: '+st.decide_nombre:null].filter(Boolean);
        if(dg.length)c+='<div class="aviso cel">✓ Del guion: '+esc(dg.join(' · '))+'</div>';}
      var fl='';
      if((R==='propuesta'||R==='ganado'||(R==='seguimiento'&&!st.plan))&&!ya.plan)fl+=campo('c2Plan','Plan (obligatorio)','<select class="inp" id="c2Plan" data-k="plan">'+opciones(PLANES,st.plan,true)+'</select>');
      if((R==='propuesta'||(R==='seguimiento'&&!f.valor_presentado_uf))&&!ya.valor_presentado_uf)fl+=campo('c2VP','Valor presentado UF/mes (obligatorio)',num('c2VP',st.valor_presentado_uf).replace('<input','<input data-k="valor_presentado_uf"'));
      if(R==='ganado')fl+=campo('c2VV','Valor mensual contratado UF (obligatorio)',num('c2VV',st.valor_vendido_uf||st.valor_presentado_uf).replace('<input','<input data-k="valor_vendido_uf"'))
        +campo('c2Ini','Fecha de inicio (obligatorio)',dia('c2Ini',st.fecha_inicio,mas(-90),mas(365)).replace('<input','<input data-k="fecha_inicio"'));
      if(fl)c+='<div class="c2-fila">'+fl+'</div>';
      // Cierre Invertido: si asistió, el problema principal; en Propuesta el motivo de la recomendación; en Seguimiento qué falta para decidir.
      if(ASISTIO.indexOf(R)>=0&&!tiene('problema'))c+=campo('c2Prob','Problema principal, con sus palabras (obligatorio)',inp('c2Prob',st.problema,'data-k="problema" maxlength="500"'));
      if(R==='propuesta'&&!String(f.motivo_recomendacion||'').trim())c+=campo('c2MotR','Motivo de la recomendación (obligatorio)','<textarea class="inp" id="c2MotR" data-k="motivo_recomendacion" maxlength="500" placeholder="Ligado a su problema: «Recomiendo PRO porque…»">'+esc(st.motivo_recomendacion||'')+'</textarea>');
      if(R==='seguimiento')c+=campo('c2Falta','Qué le falta para decidir (obligatorio)',inp('c2Falta',st.falta_decidir,'data-k="falta_decidir" maxlength="300" placeholder="Ej.: revisarlo con su socia el jueves"'));
      if(R==='propuesta'){if(!ya.objecion)c+=campo('c2Obj','Objeción principal (obligatorio)',inp('c2Obj',st.objecion,'data-k="objecion" maxlength="300" placeholder="Ej.: lo ve caro; quiere pensarlo con su socio"'));
        if(!ya.decide_nombre)c+=campo('c2Dec','Quién decide (obligatorio)',inp('c2Dec',st.decide_nombre,'data-k="decide_nombre" maxlength="120" placeholder="Ej.: él mismo · su socia Carla"'));
        c+='<div class="c2-fila">'+campo('c2Env','Propuesta enviada el (obligatorio)',dia('c2Env',st.propuesta_enviada_el||hoy(),null,hoy()).replace('<input','<input data-k="propuesta_enviada_el"'))
        +campo('c2Vig','Vigente hasta (obligatorio)',dia('c2Vig',st.propuesta_vigencia||mas(15),null,mas(120)).replace('<input','<input data-k="propuesta_vigencia"'))+'</div>';}
      if(R==='ganado'&&(!GU||st.renta_uf==null||st.renta_uf===''||!String(st.adicionales||'').trim()))c+='<div class="c2-fila">'+campo('c2Renta','Operación Renta UF (obligatorio · 0 si no la contrata)',num('c2Renta',st.renta_uf).replace('<input','<input data-k="renta_uf"').replace('min="0.01"','min="0"'))
        +campo('c2Adic','Servicios adicionales (obligatorio · «Ninguno» si no hay)',inp('c2Adic',st.adicionales,'data-k="adicionales" maxlength="500" placeholder="Ej.: Gestión laboral 2 trabajadores · Ninguno"'))+'</div>';
      else if(!GU&&R==='propuesta')c+='<div class="c2-fila">'+campo('c2Renta','Operación Renta UF (si aplica)',num('c2Renta',st.renta_uf).replace('<input','<input data-k="renta_uf"').replace('min="0.01"','min="0"'))
        +campo('c2Adic','Servicios adicionales (si aplica)',inp('c2Adic',st.adicionales,'data-k="adicionales" maxlength="500" placeholder="Ej.: Gestión laboral 2 trabajadores"'))+'</div>';
      if(GU&&R!=='no_asistio'&&!ya.temperatura)c+=campo('c2Temp','Temperatura (obligatorio)','<select class="inp" id="c2Temp" data-k="temperatura">'+opciones(TEMPS,st.temperatura,true)+'</select>');
      if(R==='ganado')c+=campo('c2Cie','Fecha de cierre',dia('c2Cie',st.fecha_cierre||hoy(),null,hoy()).replace('<input','<input data-k="fecha_cierre"'),'Pasa a Onboarding y se avisa al equipo.');
      if(R==='perdido')c+='<div class="c2-fila">'+campo('c2Mot','Motivo (obligatorio)','<select class="inp" id="c2Mot" data-k="motivo">'+opciones(MOTIVOS,st.motivo,true)+'</select>')
        +campo('c2Cie','Fecha de cierre',dia('c2Cie',st.fecha_cierre||hoy(),null,hoy()).replace('<input','<input data-k="fecha_cierre"'))+'</div>'
        +'<div class="c2-fila">'+campo('c2Reac','Posible fecha para reactivar (si la dio)',dia('c2Reac',st.reactivar_fecha||'',mas(1),mas(730)).replace('<input','<input data-k="reactivar_fecha"'))
        +campo('c2ReacM','Por qué retomarlo',inp('c2ReacM',st.reactivar_motivo,'data-k="reactivar_motivo" maxlength="300" placeholder="Ej.: dijo que en marzo cierra su año"'))+'</div>';
      if(R==='puntual')c+=campo('c2Serv','Servicio puntual (obligatorio)','<select class="inp" id="c2Serv" data-k="servicio">'+opciones(SERVICIOS,st.servicio,true)+'</select>','El prospecto pasa a esa etapa.');
      if(mantiene(R))c+='<div class="aviso cel">Sigue en «'+esc(nombre(et))+'»: no retrocede ni pierde sus tareas.'+(R==='no_asistio'&&conProx(R)?' No se crea tarea automática: escribe el próximo paso.':'')+' No se le envía nada al prospecto.</div>';
      else if(R==='no_asistio')c+='<div class="aviso cel">🗓️ Se crea sola la tarea «Reagendar la reunión (día hábil siguiente)» para el responsable. No se le envía nada al prospecto.</div>';
      if(R==='cancelo'||R==='reprogramo')c+='<div class="aviso cel">La reunión queda cancelada en el historial (no se borra). '
        +(R==='reprogramo'?'La nueva hora la toma con el enlace de la agenda (así no queda duplicada).':(et==='agendado'?'Vuelve a «Nuevo prospecto» con la tarea «¿Recuperar o cerrar?».':'Sigue en «'+esc(nombre(et))+'».'))+' No se le envía nada desde aquí.</div>';
      c+=campo('c2Notas',(R==='sin_propuesta'?'Motivo y notas':'Notas')+(R==='no_asistio'?' (opcional)':' (obligatorio)'),'<textarea class="inp" id="c2Notas" data-k="notas" maxlength="1500" placeholder="Qué conversamos, qué le preocupa, qué acordamos">'+esc(st.notas||'')+'</textarea>');
      if(R==='propuesta'||R==='seguimiento')c+=campo('c2Canal','Canal del próximo contacto (obligatorio)','<select class="inp" id="c2Canal" data-k="canal_proximo">'+opciones(CANALES,st.canal_proximo,true)+'</select>');
      if(conProx(R))c+='<div class="c2-fila">'+campo('c2Acc','Próximo paso (obligatorio)',inp('c2Acc',st['accion_'+R]!=null?st['accion_'+R]:(SUGERIDO[R]||''),'data-k="accion_'+R+'" maxlength="200"'))
        +campo('c2Fecha','Fecha (obligatorio)',dia('c2Fecha',st.fecha||(R==='cancelo'||R==='reprogramo'?hoy():D.habilSiguiente?D.habilSiguiente(mas(1)):mas(1)),hoy()).replace('<input','<input data-k="fecha"'))+'</div>';
      if(ACTIVA[R]&&!mantiene(R))c+='<div class="aviso lila">⏭️ '+esc(ACTIVA[R])+'</div>';
      if(!GU)c+=campo('c2Resp','Responsable','<select class="inp" id="c2Resp" data-k="responsable_id">'+(st.responsable_id?'':'<option value="">Yo (quien guarda)</option>')+opciones(resps,st.responsable_id)+'</select>');
      // B-01: al cerrar no se envía ningún correo al prospecto (la base marca la reunión para que la agenda no mande «Gracias»).
      if(gracias&&['sin_propuesta','propuesta','puntual','ganado','perdido'].indexOf(R)>=0)c+='<div class="aviso cel">Al guardar no se le envía ningún correo al prospecto.</div>';
      cont.innerHTML=c;
    }
    m.querySelectorAll('input[name="c2Res"]').forEach(function(x){x.onchange=function(){leer();st.resultado=x.value;msg.textContent='';pintarCampos();};});
    m.querySelector('#c2No').onclick=cerrarM;
    si.onclick=function(){
      leer();var R=st.resultado;if(!R){msg.textContent='Elige qué pasó en la reunión.';return;}
      var d={notas:st.notas||null};
      if(!GU&&st.responsable_id)d.responsable_id=Number(st.responsable_id);if(GU&&st.temperatura)d.temperatura=st.temperatura;
      if(conProx(R)){d.accion=(st['accion_'+R]||'').trim()||null;d.fecha=st.fecha||null;}
      if(R==='propuesta'){['plan','objecion','decide_nombre','propuesta_enviada_el','propuesta_vigencia','adicionales'].forEach(function(k){if(st[k])d[k]=String(st[k]).trim();});
        if(st.valor_presentado_uf)d.valor_presentado_uf=Number(st.valor_presentado_uf);if(st.renta_uf!==''&&st.renta_uf!=null)d.renta_uf=Number(st.renta_uf);}
      if(R==='ganado'){['plan','adicionales','fecha_cierre','fecha_inicio'].forEach(function(k){if(st[k])d[k]=String(st[k]).trim();});
        if(st.valor_vendido_uf)d.valor_vendido_uf=Number(st.valor_vendido_uf);if(st.renta_uf!==''&&st.renta_uf!=null)d.renta_uf=Number(st.renta_uf);}
      if(R==='perdido'){d.motivo=st.motivo||null;d.fecha_cierre=st.fecha_cierre||null;if(st.reactivar_fecha){d.reactivar_fecha=st.reactivar_fecha;d.reactivar_motivo=(st.reactivar_motivo||'').trim()||null;}}
      if(R==='puntual')d.servicio=st.servicio||null;
      if(R==='seguimiento'){if(st.plan)d.plan=String(st.plan);if(st.valor_presentado_uf)d.valor_presentado_uf=Number(st.valor_presentado_uf);d.falta_decidir=(st.falta_decidir||'').trim()||null;}
      if(ASISTIO.indexOf(R)>=0&&st.problema&&String(st.problema).trim())d.problema=String(st.problema).trim();
      if(R==='propuesta'&&st.motivo_recomendacion&&String(st.motivo_recomendacion).trim())d.motivo_recomendacion=String(st.motivo_recomendacion).trim();
      if((R==='propuesta'||R==='seguimiento')&&st.canal_proximo)d.canal_proximo=st.canal_proximo;
      if(GU&&R==='ganado'){if(st.renta_uf!==''&&st.renta_uf!=null)d.renta_uf=Number(st.renta_uf);if(st.adicionales)d.adicionales=String(st.adicionales).trim();}
      // mismas reglas que la base, para avisar antes de enviar
      var falta=null;
      if(R!=='no_asistio'&&String(d.notas||'').trim().length<5)falta='FALTAN_NOTAS';
      else if(R==='propuesta'&&!(d.plan&&d.valor_presentado_uf&&d.objecion&&d.decide_nombre&&d.propuesta_enviada_el&&d.propuesta_vigencia))falta='FALTAN_DATOS_PROPUESTA';
      else if(R==='ganado'&&!(d.plan&&d.valor_vendido_uf&&d.fecha_inicio&&(d.renta_uf!=null&&!isNaN(d.renta_uf))&&String(d.adicionales||st.adicionales||'').trim()))falta='FALTAN_DATOS_GANADO';
      else if(ASISTIO.indexOf(R)>=0&&!d.problema&&!tiene('problema'))falta='FALTA_PROBLEMA';
      else if(R==='propuesta'&&!d.motivo_recomendacion&&!String(f.motivo_recomendacion||'').trim())falta='FALTA_MOTIVO_RECOMENDACION';
      else if(R==='seguimiento'&&!d.falta_decidir)falta='FALTA_QUE_FALTA_DECIDIR';
      else if((R==='propuesta'||R==='seguimiento')&&!d.canal_proximo)falta='FALTA_CANAL';
      else if(R==='perdido'&&d.reactivar_fecha&&!d.reactivar_motivo)falta='FALTA_MOTIVO_REACTIVAR';
      else if(R==='perdido'&&!d.motivo)falta='FALTA_MOTIVO_PERDIDA';
      else if(R==='puntual'&&!d.servicio)falta='FALTA_SERVICIO';
      else if(conProx(R)&&(!d.accion||!d.fecha))falta='FALTA_PROXIMA_ACCION';
      if(!falta&&GU&&R!=='no_asistio'&&!d.temperatura)falta='FALTA_TEMPERATURA';
      if(falta){msg.className='msg err';msg.textContent=MSJ[falta];return;}
      si.disabled=true;msg.className='msg';msg.textContent='Guardando…';
      (GU?o.guardar(R,d):D.rpc('com_reunion_cerrar',{p_lead_id:Number(p.id),p_reserva_id:r?Number(r.id):null,p_actualizado:p.actualizado,p_resultado:R,p_datos:d})).then(function(x){
        cerrarM();
        D.toast(x&&x.onboarding?'🎉 '+(p.nombre||'')+' ganado · pasa a Onboarding':(p.nombre||'')+' → '+nombre(x&&x.etapa)+' (queda en su historial)');
        if(o.alGuardar)o.alGuardar(x);
      }).catch(function(e){si.disabled=false;msg.className='msg err';msg.textContent=mensaje(e);});
    };
    pintarCampos();
    var pri=m.querySelector('input[name="c2Res"]:checked')||m.querySelector('input[name="c2Res"]');if(pri)pri.focus();
  });
}

// ═════ Datos comerciales de la ficha (Fase 2) ═════
var FICHAS={};
function olvidar(id){delete FICHAS[id];}
function fila(k,v,vacio){return '<div class="crm-fila"><span>'+esc(k)+'</span><span>'+(v==null||v===''?'<span class="nd">'+(vacio||'Sin dato')+'</span>':v)+'</span></div>';}
// o = {p, cont (id del contenedor), escribe, alGuardar(fichaNueva)}
function bloque(o){
  var c=document.getElementById(o.cont);if(!c||!o.p)return;var id=Number(o.p.id);
  function pinta(f){
    if(!document.getElementById(o.cont))return;
    if(f===null){c.innerHTML='<h4>📇 Datos comerciales</h4><div class="nd">No se pudieron cargar.</div>';return;}
    if(!f){c.innerHTML='<h4>📇 Datos comerciales</h4><div class="nd">Cargando…</div>';return;}
    var camp=[f.campana,f.anuncio].filter(Boolean).join(' · ');
    var h='<h4>📇 Datos comerciales'+(o.escribe?' <button type="button" class="btn sm c2-edit" id="c2Edit">✏️ Editar</button>'
      +(f.etapa!=='cliente'?' <button type="button" class="btn sm c2-edit" id="c2Reac" title="El cliente dio una fecha futura: se detienen los seguimientos y queda una sola tarea para ese día">🔁 Reactivar en fecha</button>':''):'')+'</h4>'
      +fila('Problema principal',esc(f.problema))+fila('Frase textual',f.frase?'«'+esc(f.frase)+'»':null)
      +fila('Qué recibe hoy',esc(de(RECIBE,f.recibe_hoy)||f.recibe_hoy))+fila('Cuándo quiere comenzar',esc(de(COMENZAR,f.comenzar)||f.comenzar))
      +fila('Quién decide',esc([de(DECIDE,f.decide)||f.decide,f.decide_nombre].filter(Boolean).join(' · ')))
      +fila('Plan',esc(de(PLANES,f.plan)||f.plan))+fila('Valor presentado',f.valor_presentado_uf!=null?esc(uf(f.valor_presentado_uf)):null)
      +fila('Objeción',esc(f.objecion));
    // Datos del guion: se muestran solo si existen (la ficha no se llena de vacíos).
    [['Consecuencia',f.consecuencia],['Objetivo',f.objetivo],['Qué espera del contador',f.espera_contador],['Por qué se recomendó',f.motivo_recomendacion],['Temperatura',de(TEMPS,f.temperatura)],['Prioridad',de(PRIOS,f.prioridad)],
      ['Fecha de inicio',f.fecha_inicio?fecha(f.fecha_inicio):null],
      ['No quiso responder',(f.diag_sin_respuesta||[]).map(function(k){return NO_RESP_T[k]||k;}).join(', ')],['Espejo',[ESPEJO_T[f.espejo],f.espejo_obs].filter(Boolean).join(' · ')],
      ['¿Es un problema hoy?',SINO_T[f.esc_problema]],['¿Es importante resolverlo?',SINO_T[f.esc_importante]],['Qué espera conseguir',f.deseo],
      ['Respuesta al valor',f.respuesta_valor],['Forma de pago',f.forma_pago],['Tipo de objeción',OBJ_T[f.objecion_tipo]],['Qué falta para decidir',f.falta_decidir],
      ['Señal de «caliente»',de(SENALES,f.senal_caliente)],['Motivo de la prioridad',f.prioridad_motivo],['Canal del próximo contacto',de(CANALES,f.canal_proximo)],
      ['Reactivar el',f.reactivar_fecha?fecha(f.reactivar_fecha)+(f.reactivar_motivo?' · '+f.reactivar_motivo:''):null],
      ['Seguimientos registrados',f.seguimientos&&f.seguimientos.n?f.seguimientos.n+(f.seguimientos.ultimo?' · último '+fecha(D.ymd(f.seguimientos.ultimo)):''):null],
      ['Onboarding',f.onboarding?(f.onboarding.estado||'').replace(/_/g,' '):null]].forEach(function(x){if(x[1])h+=fila(x[0],esc(x[1]));});
    if(f.etapa==='propuesta'||f.propuesta_enviada_el)h+=fila('Propuesta enviada',f.propuesta_enviada_el?esc(fecha(f.propuesta_enviada_el)):null)
      +fila('Vigente hasta',f.propuesta_vigencia?(f.propuesta_vigencia<hoy()?'<span class="crm-chip atr">Vencida '+esc(fecha(f.propuesta_vigencia))+'</span>':esc(fecha(f.propuesta_vigencia))):null);
    if(f.etapa==='cliente'||f.valor_vendido_uf!=null)h+=fila('Valor mensual vendido',f.valor_vendido_uf!=null?esc(uf(f.valor_vendido_uf)):null,'Falta (obligatorio en Ganado)')
      +fila('Renta',f.renta_uf!=null?esc(uf(f.renta_uf)):null)+fila('Adicionales',esc(f.adicionales));
    if(f.etapa==='cliente'||f.etapa==='descartado')h+=fila('Fecha de cierre',f.fecha_cierre?esc(fecha(f.fecha_cierre)):null);
    if(f.etapa==='descartado')h+=fila('Motivo de pérdida',esc(de(MOTIVOS,f.motivo_perdida)||f.motivo_perdida));
    h+=fila('WhatsApp',esc(f.whatsapp))+fila('Trabajadores',esc(f.trabajadores))+fila('Campaña / anuncio',esc(camp),'Sin dato de campaña')
      +fila('Llegó el',f.creado?esc(fecha(String(f.creado).slice(0,10))):null);
    if(f.ultimo_cierre){var u=f.ultimo_cierre;h+='<div class="c2-ult"><b>Último cierre:</b> '+esc(de(RES,u.resultado)||u.resultado)+(u.t?' · '+esc(fecha(D.ymd(u.t))):'')+(u.notas?'<br>'+esc(u.notas):'')+'</div>';}
    c.innerHTML=h;
    var b=document.getElementById('c2Edit');if(b)b.onclick=function(){editar(o,f);};
    var br=document.getElementById('c2Reac');if(br)br.onclick=function(){reactivar(o,f);};
  }
  if(FICHAS[id]!==undefined){pinta(FICHAS[id]);return;}
  pinta(undefined);
  D.rpc('com_crm_ficha',{p_id:id}).then(function(f){FICHAS[id]=f||null;}).catch(function(){FICHAS[id]=null;}).then(function(){pinta(FICHAS[id]);});
}
var EDITABLES=[['situacion','Situación actual','t',2000],['problema','Problema principal','t',500],['consecuencia','Consecuencia','t',500],['objetivo','Objetivo del cliente','t',500],['espera_contador','Qué espera del contador','t',500],['frase','Frase textual del prospecto','t',500],['recibe_hoy','Qué recibe hoy','lista',RECIBE],['comenzar','Cuándo quiere comenzar','lista',COMENZAR],
  ['decide','Quién decide (tipo)','lista',DECIDE],['decide_nombre','Quién decide (nombre)','t',120],['plan','Plan','plan'],['motivo_recomendacion','Por qué se recomendó','t',500],['valor_presentado_uf','Valor presentado (UF/mes)','n'],['temperatura','Temperatura','lista',TEMPS],['prioridad','Prioridad','lista',PRIOS],['objecion','Objeción','t',300],
  ['propuesta_enviada_el','Propuesta enviada el','d'],['propuesta_vigencia','Vigente hasta','d'],['valor_vendido_uf','Valor mensual vendido (UF)','n'],
  ['renta_uf','Renta anual (UF)','n'],['adicionales','Adicionales','t',500],
  ['prioridad_motivo','Motivo de la prioridad (obligatorio si la cambias)','t',300],['senal_caliente','Señal de «caliente» (obligatoria si es Caliente)','lista',SENALES],
  ['falta_decidir','Qué le falta para decidir','t',300],['canal_proximo','Canal del próximo contacto','lista',CANALES],['fecha_inicio','Fecha de inicio','d'],['fecha_cierre','Fecha de cierre','d'],['responsable_id','Responsable','resp']];
function editar(o,f){
  var resps=(f.responsables_posibles||[]).map(function(u){return [u.id,u.nombre];}), cur=(f.responsable&&f.responsable.id)||'';
  var visibles=EDITABLES.filter(function(e){
    if(e[0]==='fecha_inicio')return f.etapa==='cliente';
    if(e[0]==='fecha_cierre')return f.etapa==='cliente'||f.etapa==='descartado';
    if(e[0]==='valor_vendido_uf'||e[0]==='renta_uf'||e[0]==='adicionales')return f.etapa==='cliente'||f.etapa==='propuesta'||f.etapa==='seguimiento'||f[e[0]]!=null;
    return true;});
  var h='<h2 id="c2Tit">✏️ Editar datos comerciales</h2><p>'+esc(o.p.nombre||'')+' · '+esc(o.p.empresa||'Empresa no informada')+'. La etapa no se cambia aquí: se usa «Cerrar reunión» o «Mover a…». Cada cambio queda en el historial.</p>'
    +visibles.map(function(e){var k=e[0],v=k==='responsable_id'?cur:f[k],id='c2E_'+k,x;
      if(e[2]==='lista')x='<select class="inp" id="'+id+'" data-k="'+k+'"><option value="">— sin dato —</option>'+opciones(e[3],v)+'</select>';
      else if(e[2]==='plan')x='<select class="inp" id="'+id+'" data-k="'+k+'">'+opciones(PLANES,v,true)+'</select>';
      else if(e[2]==='resp')x='<select class="inp" id="'+id+'" data-k="'+k+'">'+(cur?'':'<option value="">— elegir —</option>')+opciones(resps,v)+'</select>';
      else if(e[2]==='n')x=num(id,v).replace('<input','<input data-k="'+k+'"').replace(k==='renta_uf'?'min="0.01"':'@@','min="0"');
      else if(e[2]==='d')x=dia(id,v?String(v).slice(0,10):'',null,k==='propuesta_vigencia'||k==='fecha_inicio'?null:hoy()).replace('<input','<input data-k="'+k+'"');
      else x=inp(id,v,'data-k="'+k+'" maxlength="'+e[3]+'"');
      return campo(id,e[1],x);}).join('')
    +'<div class="msg err" id="c2EMsg" role="status"></div><div class="crm-macc"><button type="button" class="btn" id="c2ENo">Cancelar</button><button type="button" class="btn p" id="c2ESi">Guardar cambios</button></div>';
  modal(h,function(m,cerrarM){
    m.querySelector('#c2ENo').onclick=cerrarM;
    var si=m.querySelector('#c2ESi'),msg=m.querySelector('#c2EMsg');
    si.onclick=function(){
      var d={},n=0;
      m.querySelectorAll('[data-k]').forEach(function(x){var k=x.getAttribute('data-k'),v=x.value.trim(),antes=k==='responsable_id'?cur:f[k];
        antes=antes==null?'':String(antes).slice(0,k.indexOf('_el')>0||/vigencia|fecha/.test(k)?10:undefined);
        if(v===antes)return;
        if(k==='responsable_id'){if(!v){msg.textContent=MSJ.FALTA_RESPONSABLE;n=-999;return;}d[k]=Number(v);}
        else if(/_uf$/.test(k))d[k]=v===''?null:Number(v);else d[k]=v===''?null:v;n++;});
      if(n<0)return;if(!n){cerrarM();return;}
      // La base exige el motivo con la prioridad y la señal con «caliente»: se mandan juntos aunque no hayan cambiado.
      var vk=function(k){var x=m.querySelector('[data-k="'+k+'"]');return x?x.value.trim():'';};
      if('prioridad' in d&&!('prioridad_motivo' in d)&&vk('prioridad_motivo'))d.prioridad_motivo=vk('prioridad_motivo');
      if(d.temperatura==='caliente'&&!('senal_caliente' in d)&&vk('senal_caliente'))d.senal_caliente=vk('senal_caliente');
      si.disabled=true;msg.className='msg';msg.textContent='Guardando…';
      D.rpc('com_crm_editar',{p_id:Number(o.p.id),p_actualizado:f.actualizado,p_datos:d}).then(function(nf){
        FICHAS[Number(o.p.id)]=nf||null;cerrarM();D.toast('Datos guardados (quedan en el historial).');if(o.alGuardar)o.alGuardar(nf);else bloque(o);
      }).catch(function(e){si.disabled=false;msg.className='msg err';msg.textContent=mensaje(e);});
    };
    var pri=m.querySelector('[data-k]');if(pri)pri.focus();
  });
}

// ═════ Contadores de la barra (Fase 1.2) ═════
var CTL=null, CTL_T=0;
function control(forzar){
  if(!forzar&&CTL&&Date.now()-CTL_T<60000)return Promise.resolve(CTL);
  return D.rpc('com_crm_control',{}).then(function(x){CTL=x||{};CTL_T=Date.now();return CTL;});
}
function barraHtml(k,href){
  if(!k)return '<div class="c2-barra" id="c2Barra"><span class="nd">Cargando contadores…</span></div>';
  var dm=D&&D.DEMO?'&demo=1':'';
  function it(n,t,lista,mal){return '<a class="c2-k'+(n&&mal?' mal':'')+'" href="'+esc(href+'?lista='+lista+dm)+'"><b>'+Number(n||0)+'</b>'+esc(t)+'</a>';}
  return '<div class="c2-barra" id="c2Barra" aria-label="Pendientes del proceso comercial">'
    +it(k.tareas_vencidas,'⏰ Tareas vencidas','tareas_vencidas',true)+it(k.reuniones_sin_resultado,'📅 Reuniones pasadas sin resultado','reuniones_pasadas',true)
    +it(k.sin_tarea,'📭 Abiertos sin tarea','sin_tarea',true)+it(k.sin_fecha,'🗓️ Sin fecha de seguimiento','sin_tarea',true)
    +it(k.sin_responsable,'👤 Sin responsable','sin_responsable',true)+'<a class="c2-k ver" href="'+esc(href+(dm?'?demo=1':''))+'"><b>📊</b>Vista de control</a></div>';
}

// ═════ Duplicados al crear (Fase 5) ═════
// Devuelve una promesa con la lista de coincidencias (vacía si no hay). Nunca une ni borra.
function duplicados(email,tel,empresa){return D.rpc('com_crm_duplicados',{p_email:email||null,p_tel:tel||null,p_empresa:empresa||null,p_excluir:null}).then(function(x){return Array.isArray(x)?x:[];});}
function avisoDuplicados(lista,abrir,crear){
  var POR={correo:'mismo correo',telefono:'mismo teléfono',empresa:'misma empresa'};
  modal('<h2 id="c2Tit">⚠️ Posible duplicado</h2><p>Ya existe un prospecto con estos datos. ¿Quieres abrir el registro existente o crear uno nuevo?</p>'
    +'<ul class="c2-dup">'+lista.slice(0,6).map(function(x,i){return '<li><label><input type="radio" name="c2Dup" value="'+Number(x.id)+'"'+(i===0?' checked':'')+'> <b>'+esc(x.nombre||'Prospecto')+'</b> · '+esc(x.empresa||'Empresa no informada')
      +' <span class="nd">('+esc(x.etapa_nombre||nombre(x.etapa))+' · '+esc((x.por||[]).map(function(k){return POR[k]||k;}).join(', '))+')</span></label></li>';}).join('')+'</ul>'
    +'<div class="crm-macc"><button type="button" class="btn" id="c2DNuevo">Crear uno nuevo igual</button><button type="button" class="btn p" id="c2DAbrir">Abrir el existente</button></div>',
  function(m,cerrarM){
    m.querySelector('#c2DAbrir').onclick=function(){var s=m.querySelector('input[name="c2Dup"]:checked');cerrarM();abrir(Number(s?s.value:lista[0].id));};
    m.querySelector('#c2DNuevo').onclick=function(){cerrarM();crear();};
    m.querySelector('#c2DAbrir').focus();   // por defecto: abrir el existente
  });
}

// «Reactivar en fecha» (= com_reactivar_programar): el cliente dio una fecha real. Detiene los seguimientos de la propuesta y deja UNA tarea ese día. No envía nada.
function reactivar(o,f){
  var h='<h2 id="c2Tit">🔁 Reactivar en fecha</h2><p>'+esc(o.p.nombre||'')+' · '+esc(o.p.empresa||'Empresa no informada')+'. Úsalo cuando el cliente te dio una fecha («en marzo», «después de la renta»). '
    +'Se detienen los seguimientos de la propuesta y queda una sola tarea para ese día.</p>'
    +campo('c2RF','Fecha para retomar (obligatoria)',dia('c2RF','',mas(1),mas(730)))
    +campo('c2RM','Por qué y qué retomar (obligatorio)',inp('c2RM','','maxlength="300" placeholder="Ej.: cierra su año en marzo y quiere partir en abril"'))
    +'<div class="msg err" id="c2RMsg" role="status"></div><div class="crm-macc"><button type="button" class="btn" id="c2RNo">Cancelar</button><button type="button" class="btn p" id="c2RSi">Programar</button></div>';
  modal(h,function(m,cerrarM){
    m.querySelector('#c2RNo').onclick=cerrarM;
    var si=m.querySelector('#c2RSi'),msg=m.querySelector('#c2RMsg');
    si.onclick=function(){var fe=m.querySelector('#c2RF').value,mo=m.querySelector('#c2RM').value.trim();
      if(!fe){msg.textContent=MSJ.FECHA_REACTIVAR_INVALIDA;return;}if(mo.length<3){msg.textContent=MSJ.FALTA_MOTIVO_REACTIVAR;return;}
      si.disabled=true;msg.className='msg';msg.textContent='Guardando…';
      D.rpc('com_reactivar_programar',{p_id:Number(o.p.id),p_actualizado:f.actualizado,p_fecha:fe,p_motivo:mo}).then(function(nf){
        FICHAS[Number(o.p.id)]=nf||null;cerrarM();D.toast('Queda para retomar el '+fecha(fe)+' (sin seguimientos entre medio).');if(o.alGuardar)o.alGuardar(nf);else bloque(o);
      }).catch(function(e){si.disabled=false;msg.className='msg err';msg.textContent=mensaje(e);});};
    m.querySelector('#c2RF').focus();
  });
}
// Abre «Editar datos» desde otra pantalla (listas de revisión): trae la ficha fresca y edita sobre su versión.
function editarPorId(p,alGuardar){D.rpc('com_crm_ficha',{p_id:Number(p.id)}).then(function(f){editar({p:p,alGuardar:alGuardar},f||{});}).catch(function(e){D.toast(mensaje(e));});}
root.ComCRM2={editarPorId:editarPorId,ETAPAS:ETAPAS,ANTIGUAS:ANTIGUAS,MOTIVOS:MOTIVOS,PLANES:PLANES,RES:RES,MSJ:MSJ,nombre:nombre,mensaje:mensaje,
  ficha:function(id){return FICHAS[Number(id)]||null;},reactivar:reactivar,SENALES:SENALES,
  cerrar:cerrar,cerrarGuion:abrirCierre,activa:function(R){return ACTIVA[R]||'';},bloque:bloque,olvidar:olvidar,control:control,barraHtml:barraHtml,duplicados:duplicados,avisoDuplicados:avisoDuplicados,fecha:fecha,uf:uf};
})(typeof window!=='undefined'?window:globalThis);
