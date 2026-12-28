/* ============================================================
   prospectos/comercial-demo.js — MODO DEMOSTRACIÓN de Reuniones y Bitácora (datos 100 % ficticios)
   Candado 2 de 3: solo se define en localhost / 127.0.0.1 / [::1]. No se conecta a Supabase; nada se guarda
   (vive en memoria y en sessionStorage de esta pestaña). Personas y empresas inventadas; sin RUT; correos solo @ejemplo.test (dominio reservado, no existe). Teléfonos 100 % ficticios (12345678 y variantes) solo para probar el botón WhatsApp.
   Reproduce las reglas de las RPC com_* (visibilidad, versión, cierre) para probar la pantalla sin base de datos.
   ============================================================ */
(function(){
'use strict';
var h=location.hostname;if(!(h==='localhost'||h==='127.0.0.1'||h==='[::1]'))return;
var KEY='gestoor.com.demo.v6';   // v6 (CRM-V2 27-12): etapas finales, datos comerciales, cierre único de reunión
  //   // v5 (VENTAS-CONTROL 23-11): + tareas, contactos y mensajes automáticos ficticios
  //   // v4 (CRM 19-11): + 5 prospectos ficticios en las etapas que faltaban (hecha, seguimiento, no asistió, no calificado, otros)   // v3 (COM-SIMPLE-1): + correos ficticios, situación, plan y 3 prospectos cerrados
// Teléfonos ficticios por prospecto (formatos que debe aceptar o rechazar el botón WhatsApp).
var TEL={101:'+56 9 1234 5678',102:'912345678',103:'12345678',104:'',105:'abc',106:'(9) 1234-5678',107:'+56 9 8765 4321',108:'987654321',109:'+56 9 1111 2222',110:'922223333'};
function ahoraMin(m){var d=new Date();d.setSeconds(0,0);return new Date(d.getTime()+m*60000).toISOString();}
function diaHora(dias,hh,mm){var t=new Date(Date.now()+dias*864e5);var y=t.toLocaleDateString('en-CA',{timeZone:'America/Santiago'});return new Date(y+'T'+hh+':'+mm+':00-03:00').toISOString();}
var YO={id:1,nombre:'Usuario Demo',master:true,escribe:true};
var R={1:{id:1,nombre:'Usuario Demo'},2:{id:2,nombre:'Paula Demo'},3:{id:3,nombre:'Tomás Demo'}};
function semilla(){
  var L=[
    {id:101,nombre:'Camila Rojas',empresa:'Ferretería Los Aromos SpA',semaforo:'amarillo',etapa:'agendado',origen:'agenda',campana:'meta · iva-a-tiempo',resp:1,email:'camila@ejemplo.test',
     respuestas:{ventas:'5a20',trabajadores:'1a5',contabilidad:'externo',sociedades:'no',historicos:'si',rubro:'ferretería',dolor:'Mi contador me avisa el IVA el mismo día y nunca sé cuánto voy a pagar.'}},
    {id:102,nombre:'Jorge Castillo',empresa:'Transportes Cordillera Ltda.',semaforo:'rojo',etapa:'agendado',origen:'whatsapp',campana:null,resp:2,
     respuestas:{ventas:'20a50',trabajadores:'6a20',contabilidad:'interno',sociedades:'si',historicos:'no',rubro:'transporte de carga',dolor:'Tengo dos sociedades y no sé cuál conviene.'}},
    {id:103,nombre:'Valeria Muñoz',empresa:'Estudio de Yoga Prana',semaforo:'verde',etapa:'agendado',origen:'instagram',campana:'ig · historias',resp:null,
     respuestas:{ventas:'hasta5',trabajadores:'ninguno',contabilidad:'yo',sociedades:'no',historicos:'no',rubro:'bienestar',dolor:'Solo quiero cumplir y no tener problemas con el SII.'}},
    {id:104,nombre:'Andrés Soto',empresa:'Taller Mecánico Sur',semaforo:'amarillo',etapa:'descartado',motivo:'no_responde',   // COM-SIMPLE-1 R2: Perdido con reunión pasada sin cerrar (aviso visible)
     origen:'agenda',campana:'google · contador-pyme',resp:3,respuestas:{ventas:'5a20',trabajadores:'1a5',contabilidad:'externo',rubro:'taller'}},
    {id:105,nombre:'Fernanda Díaz',empresa:'Panadería La Espiga',semaforo:'verde',etapa:'agendado',origen:'agenda',campana:'meta · iva-a-tiempo',resp:2,respuestas:{ventas:'5a20',trabajadores:'1a5',contabilidad:'externo',rubro:'panadería'}},
    {id:106,nombre:'Rodrigo Pérez',empresa:'Importadora Austral SpA',semaforo:'rojo',etapa:'agendado',origen:'whatsapp',campana:null,resp:1,respuestas:{ventas:'mas50',trabajadores:'6a20',contabilidad:'externo',sociedades:'si',rubro:'importación'}},
    {id:107,nombre:'Daniela Vega',empresa:'Clínica Dental Sonrisa',semaforo:'amarillo',etapa:'agendado',origen:'agenda',campana:'meta · renta',resp:3,respuestas:{ventas:'20a50',trabajadores:'1a5',contabilidad:'externo',rubro:'salud'}},
    {id:108,nombre:'Ignacia Fuentes',empresa:'Estudio Pétalo',semaforo:'verde',etapa:'agendado',origen:'instagram',campana:'ig · reel',resp:1,respuestas:{ventas:'hasta5',trabajadores:'ninguno',contabilidad:'nadie',rubro:'diseño'}},
    {id:109,nombre:'Martín Reyes',empresa:'Café Origen Limitada',semaforo:'verde',etapa:'agendado',origen:'agenda',campana:null,resp:2,respuestas:{ventas:'5a20',trabajadores:'1a5',contabilidad:'externo',rubro:'cafetería'}},
    {id:110,nombre:'Sofía Herrera',empresa:'Diseño Norte',semaforo:'verde',etapa:'nuevo',origen:'whatsapp',campana:null,resp:null,respuestas:null},
    // COM-SIMPLE-1: prospectos ya avanzados (propuesta, ganado, perdido) para los filtros de Prospectos simple
    {id:111,nombre:'Andrea Soto',empresa:'Estudio Soto Diseño',semaforo:'verde',etapa:'propuesta',origen:'agenda',campana:'meta · renta',resp:1,email:'andrea@ejemplo.test',plan:'pro',
     obs:'Su contador no le responde. Tiene 2 F29 atrasados y quiere saber cuánto pagará de renta.',respuestas:{ventas:'5a20',rubro:'diseño',dolor:'No sé cuánto voy a pagar de renta.'}},
    {id:112,nombre:'Felipe Lagos',empresa:'Lagos Importaciones',semaforo:'verde',etapa:'cliente',origen:'agenda',campana:'google · contador-pyme',resp:2,email:'felipe@ejemplo.test',plan:'pro',obs:'Empresa nueva, necesita partir ordenado.',respuestas:{rubro:'importación'}},
    {id:113,nombre:'Marta Díaz',empresa:'Almacén Doña Marta',semaforo:'amarillo',etapa:'descartado',origen:'instagram',campana:'ig · reel',resp:1,motivo:'precio',obs:'Buscaba solo precio, se quedó con su contador.',respuestas:{rubro:'almacén'}},
    // CRM (19-11): una tarjeta por cada etapa restante del embudo (todo ficticio)
    {id:114,nombre:'Tomás Fuenzalida',empresa:'Fletes Ficticios Ltda.',semaforo:'rojo',etapa:'reunion_realizada',origen:'agenda',campana:'meta · renta',resp:1,plan:'pro',
     respuestas:{ventas:'20a50',trabajadores:'6a20',contabilidad:'nadie',sociedades:'si',historicos:'si',rubro:'transporte',dolor:'Ponerme al día con el SII.'}},
    {id:115,nombre:'Carolina Ibáñez',empresa:'Constructora Ejemplo SpA',semaforo:'amarillo',etapa:'seguimiento',origen:'agenda',campana:null,resp:2,plan:'estrategico',proxima_accion:'Llamar a su socio',proxima_fecha:'2026-11-10',
     respuestas:{ventas:'mas50',trabajadores:'mas20',contabilidad:'interno',sociedades:'si',historicos:'nose',rubro:'construcción',dolor:'Pagar lo justo de impuestos.'}},
    {id:116,nombre:'Nicolás Araya',empresa:'Lagos Diseño Demo',semaforo:'verde',etapa:'no_asistio',origen:'instagram',campana:'ig · reel',resp:null,
     respuestas:{ventas:'hasta5',trabajadores:'ninguno',contabilidad:'yo',sociedades:'no',historicos:'no',rubro:'diseño',dolor:'Ordenar mis impuestos.'}},
    {id:117,nombre:'Pía Contreras',empresa:'Kiosco Prueba',semaforo:'rojo',etapa:'descartado',motivo:'no_calza',origen:'whatsapp',campana:null,resp:null,respuestas:{ventas:'hasta5',rubro:'kiosco'}},
    {id:118,nombre:'Benjamín Rivas',empresa:'Emprende Demo E.I.R.L.',semaforo:'verde',etapa:'cumplimiento',origen:'agenda',campana:null,resp:null,respuestas:{ventas:'hasta5',rubro:'servicios'}}
  ];
  var RS=[
    {id:201,lead:101,inicio:ahoraMin(9),dur:30,estado:'confirmada'},
    {id:202,lead:102,inicio:diaHora(0,'16','30'),dur:30,estado:'confirmada'},
    {id:203,lead:103,inicio:ahoraMin(-100),dur:30,estado:'confirmada'},
    {id:204,lead:104,inicio:diaHora(-1,'16','30'),dur:30,estado:'confirmada'},
    {id:205,lead:105,inicio:diaHora(1,'11','00'),dur:30,estado:'confirmada'},
    {id:206,lead:106,inicio:diaHora(3,'15','00'),dur:30,estado:'confirmada'},
    {id:207,lead:107,inicio:diaHora(4,'10','30'),dur:30,estado:'confirmada'},
    {id:208,lead:108,inicio:diaHora(12,'12','00'),dur:30,estado:'confirmada'},
    {id:209,lead:109,inicio:diaHora(2,'09','30'),dur:30,estado:'cancelada'},
    {id:211,lead:111,inicio:diaHora(-6,'10','00'),dur:30,estado:'realizada'},
    {id:212,lead:112,inicio:diaHora(-8,'12','00'),dur:30,estado:'realizada'},
    {id:213,lead:113,inicio:diaHora(-10,'09','00'),dur:30,estado:'realizada'},
    {id:214,lead:114,inicio:diaHora(-1,'11','30'),dur:30,estado:'realizada'},
    {id:216,lead:116,inicio:diaHora(-1,'17','00'),dur:30,estado:'no_asistio'}
  ];
  return {L:L,RS:RS,B:[],E:[],seq:300};
}
var DB;try{DB=JSON.parse(sessionStorage.getItem(KEY)||'null');}catch(e){DB=null;}
if(!DB)DB=semilla();
function persistir(){try{sessionStorage.setItem(KEY,JSON.stringify(DB));}catch(e){}}
function clon(x){return JSON.parse(JSON.stringify(x));}
function ok(x){return new Promise(function(r){setTimeout(function(){r(clon(x));},160);});}
function err(c){return new Promise(function(_,j){setTimeout(function(){j(new Error(c));},160);});}
function lead(id){return DB.L.filter(function(l){return l.id===id;})[0];}
function res(id){return DB.RS.filter(function(r){return r.id===id;})[0];}
function bit(id){return DB.B.filter(function(b){return b.id===id;})[0];}
function fin(r){return new Date(new Date(r.inicio).getTime()+r.dur*60000).toISOString();}
function leadJ(l){return {id:l.id,nombre:l.nombre,empresa:l.empresa,semaforo:l.semaforo,etapa:l.etapa,temperatura:l.temperatura||null,origen:l.origen,campana:l.campana,
  respuestas:l.respuestas,proxima_accion:l.proxima_accion||null,proxima_fecha:l.proxima_fecha||null,responsable:l.resp?R[l.resp]:null};}
function payload(b){var l=lead(b.lead),r=b.reserva?res(b.reserva):null;
  return Object.assign({},b,{lead:leadJ(l),reserva:r?{id:r.id,inicio:r.inicio,fin:fin(r),estado:r.estado,teams:'https://teams.microsoft.com/l/meetup-join/demo'}:null,
    puede_editar:b.estado==='abierta'&&YO.escribe});}
function ev(l,tipo,det,b){DB.E.push({lead:l,tipo:tipo,detalle:det||{},b:b||null,t:new Date().toISOString(),actor:YO.nombre});}

var F={
  // AGENDA-WA (demo): estado de la confirmación por WhatsApp, rotando los estados para ver las etiquetas.
  agenda_wa_estado_reservas:function(a){
    var E=['sin_consentimiento','confirmo','esperando','reagendar','no_entregado','programado'],o={};
    (a.p_reservas||[]).forEach(function(id,i){o[String(id)]={estado:E[i%E.length],at:new Date().toISOString(),leido:i%2===1};});
    return ok(o);
  },
  com_listar_hoy:function(){
    return ok({yo:YO,hoy:new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'}),ahora:new Date().toISOString(),
      reuniones:DB.RS.map(function(r){var l=lead(r.lead),b=DB.B.filter(function(x){return x.reserva===r.id;})[0];
        return {reserva_id:r.id,inicio:r.inicio,fin:fin(r),estado:r.estado,teams:'https://teams.microsoft.com/l/meetup-join/demo',lead:leadJ(l),bitacora:b?{id:b.id,estado:b.estado,resultado:b.resultado||null}:null};}),
      sin_reserva:DB.B.filter(function(b){return b.manual;}).map(function(b){return {id:b.id,iniciada_at:b.iniciada_at,estado:b.estado,lead:leadJ(lead(b.lead))};}),
      prospectos:DB.L.map(function(l){return {id:l.id,nombre:l.nombre,empresa:l.empresa,etapa:l.etapa};})});
  },
  com_bitacora_abrir:function(a){
    var b;
    if(a.p_bitacora_id){b=bit(a.p_bitacora_id);return b?ok(payload(b)):err('NO_EXISTE');}
    if(a.p_reserva_id){var r=res(a.p_reserva_id);if(!r)return err('NO_EXISTE');b=DB.B.filter(function(x){return x.reserva===r.id;})[0];if(b)return ok(payload(b));
      if(r.estado==='cancelada')return err('RESERVA_NO_VIGENTE');
      b={id:++DB.seq,lead:r.lead,reserva:r.id,manual:false};}
    else if(a.p_lead_id){b=DB.B.filter(function(x){return x.lead===a.p_lead_id&&x.manual&&x.estado==='abierta';})[0];if(b)return ok(payload(b));b={id:++DB.seq,lead:a.p_lead_id,reserva:null,manual:true};}
    else{if(!a.p_nombre||a.p_nombre.trim().length<2)return err('NOMBRE_INVALIDO');var nl={id:++DB.seq,nombre:a.p_nombre.trim(),empresa:a.p_empresa||null,semaforo:null,etapa:'nuevo',origen:'manual',campana:null,resp:YO.id,respuestas:null};
      DB.L.push(nl);ev(nl.id,'lead_manual',{origen:'manual'});b={id:++DB.seq,lead:nl.id,reserva:null,manual:true};}
    var l=lead(b.lead);if(!l.resp){l.resp=YO.id;ev(l.id,'responsable_tomado',{responsable_id:YO.id});}
    Object.assign(b,{estado:'abierta',version:1,guion_version:a.p_guion_version,campos:{},notas:{},reloj_seg:0,iniciada_at:new Date().toISOString(),cerrada_at:null,
      resultado:null,desenlace:null,temperatura:null,proxima_accion:null,proxima_fecha:null,motivo_perdida:null,duracion_seg:null});
    DB.B.push(b);ev(l.id,'bitacora_abierta',{reserva_id:b.reserva},b.id);persistir();return ok(payload(b));
  },
  com_bitacora_guardar:function(a){
    var b=bit(a.p_id);if(!b)return err('NO_EXISTE');if(b.estado!=='abierta')return err('BITACORA_CERRADA');
    var txt=JSON.stringify(a.p_campos);if(/"[a-z0-9_]*(clave|password|contrasena|previred|api_?key|token)[a-z0-9_]*"\s*:/.test(txt)||/(clave|contrase(n|ñ)a|password|pwd|token)[^:=\n]{0,25}[:=]\s*(?=\S*\d)\S{6,}|eyJ[\w-]{8,}\.[\w-]{8,}/i.test(txt+JSON.stringify(a.p_notas)))return err('CLAVE_PROHIBIDA');
    if(JSON.stringify(b.campos)===txt&&JSON.stringify(b.notas)===JSON.stringify(a.p_notas)&&b.reloj_seg===a.p_reloj_seg)return ok({id:b.id,version:b.version,sin_cambios:true});
    if(a.p_version!==b.version)return err('VERSION_CONFLICTO');
    b.campos=clon(a.p_campos);b.notas=clon(a.p_notas);b.reloj_seg=a.p_reloj_seg;b.version++;persistir();return ok({id:b.id,version:b.version,sin_cambios:false});
  },
  com_bitacora_cerrar:function(a){
    var b=bit(a.p_id);if(!b)return err('NO_EXISTE');if(b.estado!=='abierta')return err('BITACORA_CERRADA');
    if(a.p_resultado==='realizada'&&!a.p_temperatura)return err('FALTA_TEMPERATURA');
    if(a.p_desenlace==='perdido'&&!a.p_motivo_perdida)return err('FALTA_MOTIVO_PERDIDA');
    if(a.p_desenlace!=='perdido'&&(!a.p_proxima_accion||!a.p_proxima_fecha))return err('FALTA_PROXIMO_PASO');
    var l=lead(b.lead),antes=l.etapa;
    Object.assign(b,{campos:clon(a.p_campos),notas:clon(a.p_notas),reloj_seg:a.p_reloj_seg,duracion_seg:a.p_reloj_seg,estado:'cerrada',resultado:a.p_resultado,desenlace:a.p_desenlace,
      temperatura:a.p_temperatura,proxima_accion:a.p_proxima_accion,proxima_fecha:a.p_proxima_fecha,motivo_perdida:a.p_motivo_perdida,cerrada_at:new Date().toISOString(),version:b.version+1});
    var rr=b.reserva?res(b.reserva):null;if(rr&&rr.estado==='confirmada'){rr.estado=a.p_resultado==='no_asistio'?'no_asistio':'realizada';ev(l.id,'reserva',{estado:rr.estado},b.id);}
    l.etapa=a.p_desenlace==='perdido'?'descartado':a.p_resultado==='no_asistio'?'no_asistio':'reunion_realizada';l.temperatura=a.p_temperatura||l.temperatura;
    l.proxima_accion=a.p_proxima_accion;l.proxima_fecha=a.p_proxima_fecha;
    ev(l.id,'bitacora_cerrada',{resultado:a.p_resultado,temperatura:a.p_temperatura,duracion_seg:a.p_reloj_seg},b.id);
    if(antes!==l.etapa)ev(l.id,'etapa',{de:antes,a:l.etapa},b.id);
    if(a.p_desenlace==='perdido')ev(l.id,'perdido',{motivo:a.p_motivo_perdida},b.id);
    persistir();return ok(Object.assign(payload(b),{ya_cerrada:false}));
  },
  detalle_prospecto:function(a){var l=lead(a.p_id);if(!l)return err('NO_EXISTE');return ok({id:l.id,nombre:l.nombre,empresa:l.empresa,tel:TEL[l.id]!==undefined?TEL[l.id]:null,
    etapa:l.etapa,semaforo:l.semaforo,respuestas:l.respuestas||null});},   // respuestas: la usa la ficha lateral del CRM (crm.js)
  com_linea_tiempo:function(a){
    var l=lead(a.p_lead_id);if(!l)return err('NO_EXISTE');
    var out=[{t:new Date(Date.now()-3*864e5).toISOString(),tipo:'origen',origen:l.origen,campana:l.campana,formulario:!!l.respuestas,consentimiento:true}];
    DB.RS.filter(function(r){return r.lead===l.id;}).forEach(function(r){out.push({t:new Date(Date.now()-3*864e5+60000).toISOString(),tipo:'reserva_agendada',inicio:r.inicio,estado:r.estado});
      out.push({t:new Date(Date.now()-3*864e5+120000).toISOString(),tipo:'correo_agenda',paso:'confirmacion'});out.push({t:new Date(Date.now()-864e5).toISOString(),tipo:'correo_agenda',paso:'rec24'});});
    DB.E.filter(function(e){return e.lead===l.id;}).forEach(function(e){out.push({t:e.t,tipo:e.tipo,detalle:e.detalle,actor:e.actor});});
    out.sort(function(x,y){return new Date(y.t)-new Date(x.t);});return ok(out);
  }
};

// ── COM-SIMPLE-1 · Prospectos simple (mismas reglas que com_simple_listar / com_cierre_rapido / com_ficha_guardar) ──
var MOT_OK=['precio','eligio_otro','no_responde','no_calza','lo_hara_solo','otro'], PLAN_OK=['cumplimiento','pro','estrategico'];
function creado(l){return l.creado||(l.creado=new Date(Date.now()-(l.id-100)*36e5*7).toISOString());}
function actualizado(l){return l.actualizado||(l.actualizado=creado(l));}
function itemS(l){
  var rs=DB.RS.filter(function(r){return r.lead===l.id;}).sort(function(a,b){return new Date(b.inicio)-new Date(a.inicio);})[0];
  var b=rs?DB.B.filter(function(x){return x.reserva===rs.id;})[0]:null, bm=DB.B.filter(function(x){return x.lead===l.id&&x.manual&&x.estado==='abierta';})[0];
  return {id:l.id,nombre:l.nombre,empresa:l.empresa,email:l.email||null,tel:TEL[l.id]!==undefined?TEL[l.id]:null,etapa:l.etapa,semaforo:l.semaforo,
    situacion:l.obs||null,dolor:l.respuestas&&l.respuestas.dolor||null,plan:l.plan||null,motivo_perdida:l.motivo||null,proxima_fecha:l.proxima_fecha||null,
    proxima_accion:l.proxima_accion||null,creado:creado(l),actualizado:actualizado(l),origen:l.origen,campana:l.campana,responsable:l.resp?R[l.resp]:null,
    reunion:rs?{id:rs.id,inicio:rs.inicio,fin:fin(rs),estado:rs.estado,teams:'https://teams.microsoft.com/l/meetup-join/demo',bitacora:b?{id:b.id,estado:b.estado}:null}:null,
    bitacora_manual:bm?bm.id:null};
}
function tocar(l){l.actualizado=new Date().toISOString();}
function cerrarReserva(rid,res){
  var r=res?null:null;r=DB.RS.filter(function(x){return x.id===rid;})[0];if(!r)return 'NO_EXISTE';
  if(['realizada','no_asistio'].indexOf(res)<0)return 'RESULTADO_INVALIDO';
  var l=lead(r.lead),b=DB.B.filter(function(x){return x.reserva===r.id&&x.estado==='abierta';})[0];
  if(new Date(r.inicio).getTime()>Date.now())return 'RESERVA_FUTURA';
  if(new Date(fin(r)).getTime()>=Date.now())return 'RESERVA_NO_TERMINADA';
  if(r.estado==='cancelada'||r.estado==='inconsistente')return 'RESERVA_NO_VIGENTE';
  if(r.estado!=='confirmada'&&r.estado!==res)return 'RESERVA_YA_CERRADA';
  var antes=l.etapa;
  if(r.estado===res&&!b)return {ya_cerrada:true,lead:l,antes:antes};
  if(!l.resp){l.resp=YO.id;ev(l.id,'responsable_tomado',{responsable_id:YO.id,origen:'simple'});}
  if(r.estado==='confirmada'){r.estado=res;ev(l.id,'reserva',{reserva_id:r.id,estado:res,origen:'simple'},b?b.id:null);}
  if(b){Object.assign(b,{estado:'cerrada',resultado:res,desenlace:'seguimiento',duracion_seg:b.reloj_seg,cerrada_at:new Date().toISOString(),version:b.version+1});
    ev(l.id,'bitacora_cerrada',{resultado:res,desenlace:'seguimiento',origen:'simple'},b.id);}
  var e=l.etapa||'nuevo',n=res==='realizada'?(['nuevo','agendado','no_asistio','no_calificado','emprendedor_solicitado','descartado'].indexOf(e)>=0?'reunion_realizada':e)
    :(['nuevo','agendado','no_calificado','descartado'].indexOf(e)>=0?'no_asistio':e);
  if(n!==l.etapa){if(l.etapa==='descartado')l.motivo=null;ev(l.id,'etapa',{de:l.etapa,a:n,origen:'simple'},b?b.id:null);l.etapa=n;}
  tocar(l);return {ya_cerrada:false,lead:l,bitacora:b,antes:antes};
}
F.com_simple_listar=function(){
  var ahora=Date.now();
  return ok({yo:{id:YO.id,nombre:YO.nombre,alcance_comercial_total:true,escribe:YO.escribe},ahora:new Date().toISOString(),
    pendientes:DB.RS.filter(function(r){var b=DB.B.filter(function(x){return x.reserva===r.id;})[0];
        return new Date(fin(r)).getTime()<ahora&&(r.estado==='confirmada'||((r.estado==='realizada'||r.estado==='no_asistio')&&b&&b.estado==='abierta'));})
      .sort(function(a,b){return new Date(b.inicio)-new Date(a.inicio);})
      .map(function(r){var l=lead(r.lead),b=DB.B.filter(function(x){return x.reserva===r.id;})[0];
        return {reserva_id:r.id,inicio:r.inicio,fin:fin(r),estado:r.estado,lead_id:l.id,nombre:l.nombre,empresa:l.empresa,responsable:l.resp?R[l.resp]:null,bitacora:b?{id:b.id,estado:b.estado}:null};}),
    prospectos:DB.L.slice().sort(function(a,b){return new Date(creado(b))-new Date(creado(a));}).map(itemS)});
};
F.com_cierre_rapido=function(a){
  var x=cerrarReserva(Number(a.p_reserva_id),a.p_resultado);if(typeof x==='string')return err(x);
  persistir();var r=DB.RS.filter(function(y){return y.id===Number(a.p_reserva_id);})[0];
  return ok({reserva_id:r.id,reserva_estado:r.estado,lead_id:x.lead.id,etapa:x.lead.etapa,etapa_antes:x.antes,bitacora_id:x.bitacora?x.bitacora.id:null,ya_cerrada:x.ya_cerrada,prospecto:itemS(x.lead)});
};
F.com_ficha_guardar=function(a){
  var l=lead(Number(a.p_id));if(!l)return err('NO_EXISTE');
  var et=a.p_etapa,sit=String(a.p_situacion||'').trim()||null,plan=a.p_plan||null,mot=et==='descartado'?(a.p_motivo_perdida||null):null;
  if(['nuevo','agendado','reunion_realizada','no_asistio','propuesta','seguimiento','cliente','emprendedor_solicitado','no_calificado','descartado'].indexOf(et)<0)return err('ETAPA_INVALIDA');
  if(plan&&PLAN_OK.indexOf(plan)<0)return err('PLAN_INVALIDO');if(mot&&MOT_OK.indexOf(mot)<0)return err('MOTIVO_INVALIDO');
  if(et==='descartado'&&!mot&&(l.etapa!=='descartado'||l.motivo))return err('FALTA_MOTIVO_PERDIDA');   // VENTAS-CONTROL: disparador trg_com_vc_perdido_motivo
  if(sit&&sit.length>4000)return err('SITUACION_MUY_LARGA');
  if(sit&&/(clave|contrase(n|ñ)a|password|pwd|token)[^:=\n]{0,25}[:=]\s*(?=\S*\d)\S{6,}/i.test(sit))return err('CLAVE_PROHIBIDA');
  if(!a.p_actualizado)return err('FALTA_VERSION');
  if(a.p_actualizado!==actualizado(l))return err('VERSION_CONFLICTO');
  var hoy=new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'});
  if(a.p_proxima_fecha&&a.p_proxima_fecha!==l.proxima_fecha&&a.p_proxima_fecha<hoy)return err('FECHA_INVALIDA');
  if((et==='reunion_realizada'||et==='no_asistio')&&et!==l.etapa){
    var r=DB.RS.filter(function(x){return x.lead===l.id&&x.estado==='confirmada'&&new Date(fin(x)).getTime()<Date.now();})[0];
    if(r)cerrarReserva(r.id,et==='no_asistio'?'no_asistio':'realizada');
  }
  if(!l.resp){l.resp=YO.id;ev(l.id,'responsable_tomado',{responsable_id:YO.id,origen:'simple'});}
  var antes=l.etapa,mAntes=l.motivo;
  Object.assign(l,{etapa:et,obs:sit,plan:plan,proxima_fecha:a.p_proxima_fecha||null,motivo:mot});
  if(et!==antes)ev(l.id,'etapa',{de:antes,a:et,origen:'simple'});
  if(et==='descartado'&&(antes!=='descartado'||mot!==mAntes))ev(l.id,'perdido',{motivo:mot,origen:'simple'});
  tocar(l);persistir();return ok(itemS(l));
};
// ── VENTAS-CONTROL (demo): tareas del camino fijo, contactos, línea de tiempo única y tablero (mismas reglas que las RPC com_vc_* / com_etapa_cambiar) ──
var HOY=function(){return new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'});};
function sumarD(y,n){var p=String(y).split('-');return new Date(Date.UTC(+p[0],+p[1]-1,+p[2]+n,12)).toISOString().slice(0,10);}
function habil(y){for(var i=0;i<7;i++){var w=new Date(y+'T12:00:00Z').getUTCDay();if(w!==0&&w!==6)return y;y=sumarD(y,1);}return y;}
// = com_vc_plantillas (Cierre Invertido 28-12): {problema}/{objetivo} = lo que dijo el cliente; [corchetes] = dato real que completa quien escribe. Nada se envía solo.
var PLANT=[['prop_d1_whatsapp',1,'whatsapp','Seguimiento 1 · WhatsApp (24 a 48 h)','Hola {nombre}, me quedé pensando en lo que me contaste sobre {problema}. En la propuesta dejé el camino para {objetivo}. ¿Eso es lo que más te urge ordenar o partirías por otro punto?'],
  ['prop_d3_llamada',3,'whatsapp','Seguimiento 2 · audio breve o mensaje personalizado (día 3)','{nombre}, te dejo este audio porque me acordé de lo que me contaste sobre {problema}. Revisando tu caso, el primer punto que conviene ordenar es [aporte útil y concreto]. ¿Quieres que lo revisemos con [socio o socia] el [día] o el [día]? (Usa horarios reales.)'],
  ['prop_d7_correo',7,'correo','Seguimiento 3 · un dato útil para su caso (día 7)','Asunto: {empresa}: un punto de tu caso\n\nHola {nombre}:\n\nEstuve revisando el punto de {problema}. Para una empresa como la tuya, conviene mirar [información útil relacionada con su situación]. ¿Cómo lo están resolviendo hoy?\n\n{yo} · Contadoor'],
  ['prop_d14_ultimo',14,'whatsapp','Seguimiento 4 · con una fecha real (día 14)','Hola {nombre}, me dijiste que querías {objetivo}. El [fecha real] ocurre [obligación o plazo real]. ¿Prefieres que partamos antes de esa fecha o que lo retomemos en [mes real]? (Si elige una fecha futura: «Reactivar en fecha». Si no responde, no repitas: cambia el canal o el motivo.)'],
  ['reagendar_24h',1,'whatsapp','Reagendar la reunión (día hábil siguiente)','Hola {nombre}, te escribe {yo} de Contadoor. Hoy no alcanzamos a conectarnos para la reunión. ¿Te acomoda reagendarla el [día] a las [hora] o el [día] a las [hora]? (Usa horarios reales de la agenda.)']];
var ABIERTAS=['nuevo','agendado','no_asistio','reunion_realizada','propuesta','seguimiento','cumplimiento','formalizacion','regularizacion','reactivar'];
if(!DB.T){DB.T=[];DB.K=[];DB.tseq=900;
  var h0=HOY(), base=sumarD(h0,-4);
  PLANT.slice(0,4).forEach(function(x){DB.T.push({id:++DB.tseq,lead:111,tipo:x[0],origen:'auto',canal:x[2],titulo:x[3],texto:x[4],vence:habil(sumarD(base,x[1])),estado:'pendiente',creada:new Date(Date.now()-4*864e5).toISOString()});});
  DB.T[0].estado='hecha';DB.T[0].cerrada=new Date(Date.now()-3*864e5).toISOString();DB.T[0].por='Usuario Demo';
  DB.K.push({id:1,lead:111,canal:'whatsapp',resultado:'enviado',resumen:'Le pregunté si pudo revisar la propuesta; quedó de verla con su socio.',t:DB.T[0].cerrada,por:'Usuario Demo'});
  var l111=lead(111);if(l111){l111.proxima_accion=DB.T[1].titulo;l111.proxima_fecha=DB.T[1].vence;}
  DB.AUTO=[{lead:101,t:new Date(Date.now()-40*60000).toISOString(),canal:'whatsapp',tipo:'agenda_wa_recordatorio',proactivo:true},
    {lead:101,t:new Date(Date.now()-2*864e5).toISOString(),canal:'correo',tipo:'agenda_confirmacion',proactivo:true},
    {lead:111,t:new Date(Date.now()-7*864e5).toISOString(),canal:'correo',tipo:'agenda_confirmacion',proactivo:true},
    {lead:111,t:new Date(Date.now()-6.2*864e5).toISOString(),canal:'whatsapp',tipo:'agenda_wa_recordatorio',proactivo:true}];
  persistir();}
function tareasDe(id){return DB.T.filter(function(t){return t.lead===id;});}
function pendDe(id){return tareasDe(id).filter(function(t){return t.estado==='pendiente';}).sort(function(a,b){return a.vence<b.vence?-1:a.vence>b.vence?1:a.id-b.id;});}
function sincr(l){var p=pendDe(l.id)[0];if(p){l.proxima_accion=p.titulo;l.proxima_fecha=p.vence;}
  else if(l.proxima_accion&&tareasDe(l.id).some(function(t){return t.estado!=='pendiente'&&t.titulo===l.proxima_accion&&t.vence===l.proxima_fecha;})){l.proxima_accion=null;l.proxima_fecha=null;}}
function reunFutura(id){return DB.RS.some(function(r){return r.lead===id&&r.estado==='confirmada'&&new Date(r.inicio).getTime()>Date.now();});}
function tieneProx(l){return pendDe(l.id).length>0||(l.proxima_accion&&l.proxima_fecha&&l.proxima_fecha>=HOY())||reunFutura(l.id);}
function sinProx(l){return !pendDe(l.id).length&&(!l.proxima_accion||!l.proxima_fecha)&&!reunFutura(l.id);}
function compromiso(l){var p=pendDe(l.id)[0],f=l.proxima_fecha||null;if(p&&(!f||p.vence<f))f=p.vence;return f;}
function omitirPend(id,motivo,filtro){tareasDe(id).forEach(function(t){if(t.estado==='pendiente'&&(!filtro||filtro(t))){t.estado='omitida';t.motivo=motivo;t.cerrada=new Date().toISOString();t.por=YO.nombre;}});}
function trasEtapa(l,antes){   // = disparador trg_com_vc_etapa
  var n=l.etapa||'nuevo',v=antes||'nuevo';if(n===v)return;
  if(ABIERTAS.indexOf(n)<0)omitirPend(l.id,'etapa_cerrada');
  else{
    if(n!=='propuesta'&&n!=='seguimiento')omitirPend(l.id,'cambio_etapa',function(t){return /^prop_/.test(t.tipo);});
    if(n!=='no_asistio')omitirPend(l.id,'cambio_etapa',function(t){return t.tipo==='reagendar_24h';});
    if((n==='propuesta'&&v!=='propuesta'&&v!=='seguimiento')||n==='no_asistio')PLANT.forEach(function(x){
      if((n==='propuesta'&&/^prop_/.test(x[0]))||(n==='no_asistio'&&x[0]==='reagendar_24h'))
        if(!pendDe(l.id).some(function(t){return t.tipo===x[0];}))DB.T.push({id:++DB.tseq,lead:l.id,tipo:x[0],origen:'auto',canal:x[2],titulo:x[3],texto:x[4],vence:habil(sumarD(HOY(),x[1])),estado:'pendiente',creada:new Date().toISOString()});});
  }
  sincr(l);
}
function proxManual(l,a,f){a=String(a||'').trim();if(!a||!f)return 'PROXIMA_INCOMPLETA';if(a.length<3||a.length>200)return 'PROXIMA_INVALIDA';if(f<HOY())return 'FECHA_INVALIDA';
  var m=pendDe(l.id).filter(function(t){return t.tipo==='manual';})[0];if(m){m.titulo=a;m.vence=f;}else DB.T.push({id:++DB.tseq,lead:l.id,tipo:'manual',origen:'manual',canal:null,titulo:a,texto:null,vence:f,estado:'pendiente',creada:new Date().toISOString()});return null;}
function iniHoy(){return new Date(HOY()+'T00:00:00-03:00').getTime();}
function fichaV(l){
  var hoy=HOY(),ini=iniHoy(),f=compromiso(l),abierta=ABIERTAS.indexOf(l.etapa||'nuevo')>=0;
  var man=DB.K.filter(function(k){return k.lead===l.id&&new Date(k.t).getTime()>=ini;}).map(function(k){return {t:k.t,canal:k.canal,resultado:k.resultado,por:k.por};});
  var aut=(DB.AUTO||[]).filter(function(a){return a.lead===l.id&&a.proactivo&&new Date(a.t).getTime()>=ini;});
  var d14=tareasDe(l.id).filter(function(t){return t.tipo==='prop_d14_ultimo'&&t.estado!=='pendiente';})[0];
  var sug=!!(d14&&(l.etapa==='propuesta'||l.etapa==='seguimiento')&&!pendDe(l.id).some(function(t){return /^prop_/.test(t.tipo);})&&!DB.K.some(function(k){return k.lead===l.id&&k.resultado==='respondio'&&k.t>=d14.creada;}));
  var hist=[];
  DB.K.filter(function(k){return k.lead===l.id;}).forEach(function(k){hist.push({t:k.t,fuente:'manual',tipo:'contacto',canal:k.canal,resultado:k.resultado,texto:k.resumen,actor:k.por});});
  (DB.AUTO||[]).filter(function(a){return a.lead===l.id;}).forEach(function(a){hist.push({t:a.t,fuente:'automatico',tipo:a.tipo,canal:a.canal,proactivo:a.proactivo});});
  DB.RS.filter(function(r){return r.lead===l.id;}).forEach(function(r){hist.push({t:new Date(new Date(r.inicio).getTime()-3*864e5).toISOString(),fuente:'automatico',tipo:'reserva_agendada',inicio:r.inicio,estado:r.estado});});
  DB.E.filter(function(e){return e.lead===l.id;}).forEach(function(e){hist.push({t:e.t,fuente:'sistema',tipo:e.tipo,detalle:e.detalle,actor:e.actor});});
  tareasDe(l.id).filter(function(t){return t.estado==='omitida';}).forEach(function(t){hist.push({t:t.cerrada,fuente:'manual',tipo:'tarea_omitida',texto:t.titulo,motivo:t.motivo,actor:t.por});});
  hist.push({t:creado(l),fuente:'sistema',tipo:'origen',origen:l.origen,campana:l.campana});
  hist.sort(function(a,b){return new Date(b.t)-new Date(a.t);});
  var ts=tareasDe(l.id).slice().sort(function(a,b){var pa=a.estado==='pendiente'?0:1,pb=b.estado==='pendiente'?0:1;if(pa!==pb)return pa-pb;return pa===0?(a.vence<b.vence?-1:1):(a.cerrada<b.cerrada?1:-1);});
  return {lead_id:l.id,etapa:l.etapa,abierta:abierta,actualizado:actualizado(l),hoy:hoy,escribe:YO.escribe,
    proxima:{accion:l.proxima_accion||null,fecha:l.proxima_fecha||null,compromiso:f,vencida:!!(f&&f<hoy),dias_atraso:f&&f<hoy?Math.round((new Date(hoy)-new Date(f))/864e5):0,falta:abierta&&sinProx(l)},
    contacto_hoy:{manual:man,automatico:aut,ya_contactado:man.length>0||aut.length>0},sugerir_perdido:sug,
    tareas:ts.map(function(t){return {id:t.id,tipo:t.tipo,origen:t.origen,canal:t.canal,titulo:t.titulo,texto:t.texto,vence_el:t.vence,estado:t.estado,vencida:t.estado==='pendiente'&&t.vence<hoy,motivo:t.motivo||null,cerrada_at:t.cerrada||null,cerrada_por:t.por||null};}),
    historial:hist};
}
function verOk(l,v){if(!v)return 'FALTA_VERSION';if(v!==actualizado(l))return 'VERSION_CONFLICTO';return null;}
function salida(l){persistir();return ok({prospecto:itemS(l),ficha:fichaV(l)});}
F.com_vc_ficha=function(a){var l=lead(Number(a.p_id));return l?ok(fichaV(l)):err('NO_EXISTE');};
F.com_etapa_cambiar=function(a){
  var l=lead(Number(a.p_id));if(!l)return err('NO_EXISTE');
  if(a.p_etapa==='descartado'&&!a.p_motivo_perdida)return err('FALTA_MOTIVO_PERDIDA');
  if(!!a.p_proxima_accion!==!!a.p_proxima_fecha)return err('PROXIMA_INCOMPLETA');
  var snap=JSON.stringify(DB), antes=l.etapa;
  return F.com_ficha_guardar({p_id:l.id,p_etapa:a.p_etapa,p_situacion:l.obs||'',p_plan:l.plan||null,p_motivo_perdida:a.p_motivo_perdida||null,p_proxima_fecha:l.proxima_fecha||null,p_actualizado:a.p_actualizado})
    .then(function(){
      var x=lead(l.id);trasEtapa(x,antes);
      if(a.p_proxima_fecha&&ABIERTAS.indexOf(x.etapa)>=0){var e=proxManual(x,a.p_proxima_accion,a.p_proxima_fecha);if(e){DB=JSON.parse(snap);return err(e);}sincr(x);}
      if(ABIERTAS.indexOf(x.etapa)>=0&&!tieneProx(x)){DB=JSON.parse(snap);persistir();return err('FALTA_PROXIMA_ACCION');}
      return salida(x).then(function(r){r.etapa_antes=antes;r.onboarding=x.etapa==='cliente'&&antes!=='cliente';return r;});
    });
};
F.com_proxima_guardar=function(a){
  var l=lead(Number(a.p_id));if(!l)return err('NO_EXISTE');var v=verOk(l,a.p_actualizado);if(v)return err(v);
  if(ABIERTAS.indexOf(l.etapa||'nuevo')<0)return err('ETAPA_CERRADA');
  var e=proxManual(l,a.p_accion,a.p_fecha);if(e)return err(e);if(!l.resp)l.resp=YO.id;sincr(l);tocar(l);return salida(l);
};
F.com_contacto_registrar=function(a){
  var l=lead(Number(a.p_id));if(!l)return err('NO_EXISTE');
  var resu=String(a.p_resumen||'').trim();if(resu.length<3)return err('FALTA_RESUMEN');
  if(/(clave|contrase(n|ñ)a|password|pwd|token)[^:=\n]{0,25}[:=]\s*(?=\S*\d)\S{6,}/i.test(resu))return err('CLAVE_PROHIBIDA');
  if(!!a.p_proxima_accion!==!!a.p_proxima_fecha)return err('PROXIMA_INCOMPLETA');
  var v=verOk(l,a.p_actualizado);if(v)return err(v);
  var t=a.p_tarea_id?DB.T.filter(function(x){return x.id===Number(a.p_tarea_id)&&x.lead===l.id;})[0]:null;if(a.p_tarea_id&&(!t||t.estado!=='pendiente'))return err('TAREA_NO_VALIDA');
  var resp=String(a.p_respuesta||'').trim()||null,txt=String(a.p_texto_enviado||'').trim()||null;
  if(a.p_resultado==='respondio'&&!resp)return err('FALTA_RESPUESTA');
  if((resp&&resp.length>1000)||(txt&&txt.length>2000))return err('TEXTO_MUY_LARGO');
  if(a.p_canal_proximo&&['whatsapp','llamada','correo','reunion','otro'].indexOf(a.p_canal_proximo)<0)return err('DATOS_INVALIDOS');
  var f=fichaV(l);if(f.contacto_hoy.ya_contactado&&!a.p_mismo_dia)return err('YA_CONTACTADO_HOY');
  var snap=JSON.stringify(DB);
  DB.K.push({id:DB.K.length+1,lead:l.id,canal:a.p_canal,resultado:a.p_resultado,resumen:resu,texto_enviado:txt,respuesta:resp,t:new Date().toISOString(),por:YO.nombre});
  if(a.p_canal_proximo)lead(l.id).canal_proximo=a.p_canal_proximo;
  if(t){t=DB.T.filter(function(x){return x.id===Number(a.p_tarea_id);})[0];t.estado='hecha';t.cerrada=new Date().toISOString();t.por=YO.nombre;}
  var x=lead(l.id);
  if(a.p_proxima_fecha&&ABIERTAS.indexOf(x.etapa)>=0){var e=proxManual(x,a.p_proxima_accion,a.p_proxima_fecha);if(e){DB=JSON.parse(snap);return err(e);}}
  sincr(x);if(ABIERTAS.indexOf(x.etapa)>=0&&!tieneProx(x)){DB=JSON.parse(snap);return err('FALTA_PROXIMA_ACCION');}
  if(!x.resp)x.resp=YO.id;tocar(x);return salida(x);
};
F.com_tarea_omitir=function(a){
  var t=DB.T.filter(function(x){return x.id===Number(a.p_tarea_id);})[0];if(!t)return err('TAREA_NO_VALIDA');
  var l=lead(t.lead),v=verOk(l,a.p_actualizado);if(v)return err(v);if(String(a.p_motivo||'').trim().length<3)return err('FALTA_MOTIVO');if(t.estado!=='pendiente')return err('TAREA_NO_VALIDA');
  var snap=JSON.stringify(DB);t.estado='omitida';t.motivo=String(a.p_motivo).trim();t.cerrada=new Date().toISOString();t.por=YO.nombre;
  if(a.p_proxima_fecha){var e=proxManual(l,a.p_proxima_accion,a.p_proxima_fecha);if(e){DB=JSON.parse(snap);return err(e);}}
  sincr(l);if(ABIERTAS.indexOf(l.etapa)>=0&&!tieneProx(l)){DB=JSON.parse(snap);return err('FALTA_PROXIMA_ACCION');}tocar(l);return salida(l);
};
F.com_tablero_ventas=function(a){
  var hoy=HOY(),d=a.p_lunes||hoy,w=new Date(d+'T12:00:00Z').getUTCDay(),lun=sumarD(d,w===0?-6:1-w);
  // Serie de 8 semanas con números FICTICIOS (la última se calcula con los datos demo de esta pestaña).
  var fijos=[[6,4,2,1],[9,6,3,1],[7,5,3,2],[11,8,4,1],[8,5,2,2],[10,7,5,2],[12,9,4,3]];
  var series=fijos.map(function(x,i){return {lunes:sumarD(lun,-7*(7-i)),agendados:x[0],reuniones:x[0],asistieron:x[1],no_asistieron:x[0]-x[1],por_cerrar:0,propuestas:x[2],aceptaron:x[3],perdidos:1,contactos:x[0]*2};});
  var sem={lunes:lun,agendados:DB.RS.length,reuniones:DB.RS.length,asistieron:DB.RS.filter(function(r){return r.estado==='realizada';}).length,no_asistieron:DB.RS.filter(function(r){return r.estado==='no_asistio';}).length,
    por_cerrar:DB.RS.filter(function(r){return r.estado==='confirmada'&&new Date(fin(r)).getTime()<Date.now();}).length,propuestas:DB.L.filter(function(l){return l.etapa==='propuesta'||l.etapa==='seguimiento';}).length,
    aceptaron:DB.L.filter(function(l){return l.etapa==='cliente';}).length,perdidos:DB.L.filter(function(l){return l.etapa==='descartado';}).length,contactos:DB.K.length};
  series.push(sem);
  var pend=DB.L.filter(function(l){var f=compromiso(l);return ABIERTAS.indexOf(l.etapa||'nuevo')>=0&&((f&&f<hoy)||sinProx(l));}).map(function(l){var f=compromiso(l);
    return {lead_id:l.id,nombre:l.nombre,empresa:l.empresa,etapa:l.etapa,accion:l.proxima_accion||null,fecha:f,dias_atraso:f?Math.round((new Date(hoy)-new Date(f))/864e5):null,sin_proxima:sinProx(l),responsable:l.resp?R[l.resp]:null};});
  var mot={};DB.L.filter(function(l){return l.etapa==='descartado';}).forEach(function(l){var k=l.motivo||'sin_motivo';mot[k]=(mot[k]||0)+1;});
  return ok({lunes:lun,domingo:sumarD(lun,6),hoy:hoy,alcance_total:true,semana:sem,series:series,
    tasas:{n_asistencia:sem.asistieron+sem.no_asistieron,n_cierre_propuesta:3,asistencia:sem.asistieron+sem.no_asistieron?Math.round(100*sem.asistieron/(sem.asistieron+sem.no_asistieron)):null,aceptacion_90d:25,propuestas_90d:16,dias_cierre_desde_llegada:18.5,dias_cierre_desde_propuesta:7.2,ganados_90d:4},
    pendientes:pend,tareas_semana:{hechas:DB.T.filter(function(t){return t.estado==='hecha';}).length,omitidas:DB.T.filter(function(t){return t.estado==='omitida'&&!/^(etapa_cerrada|cambio_etapa)$/.test(t.motivo||'');}).length,vencidas_hoy:DB.T.filter(function(t){return t.estado==='pendiente'&&t.vence<hoy;}).length},
    motivos:(function(){if(!mot.no_responde)mot.no_responde=0;return Object.keys(mot).map(function(k){return {motivo:k,semana:mot[k],d90:mot[k]+1};});})(),
    origenes:[{origen:'agenda',fuente:'meta',campana:'iva-a-tiempo',llegaron:14,semana:3,asistieron:9,propuestas:5,clientes:2,perdidos:1},{origen:'agenda',fuente:'google',campana:'contador-pyme',llegaron:8,semana:1,asistieron:5,propuestas:2,clientes:1,perdidos:1},
      {origen:'whatsapp',fuente:null,campana:null,llegaron:5,semana:2,asistieron:2,propuestas:1,clientes:0,perdidos:0}],
    calidad:{historial_desde:'2026-10-26',grupos:{
      sin_utm:{n:DB.L.filter(function(l){return !l.campana;}).length,items:DB.L.filter(function(l){return !l.campana;}).map(function(l){return {lead_id:l.id,nombre:l.nombre,empresa:l.empresa,detalle:'Llegó sin fuente ni campaña (UTM)'};})},
      reunion_sin_resultado:{n:sem.por_cerrar,items:DB.RS.filter(function(r){return r.estado==='confirmada'&&new Date(fin(r)).getTime()<Date.now();}).map(function(r){var l=lead(r.lead);return {lead_id:l.id,nombre:l.nombre,empresa:l.empresa,detalle:'Reunión pasada sin marcar realizada ni no asistió'};})},
      propuesta_sin_fecha:{n:1,items:[{lead_id:115,nombre:'Carolina Ibáñez',empresa:'Constructora Ejemplo SpA',detalle:'Está en seguimiento pero no hay registro de cuándo se envió la propuesta'}]},
      ganado_sin_fecha:{n:0,items:[]},
      perdido_incompleto:{n:DB.L.filter(function(l){return l.etapa==='descartado'&&!l.motivo;}).length,items:DB.L.filter(function(l){return l.etapa==='descartado'&&!l.motivo;}).map(function(l){return {lead_id:l.id,nombre:l.nombre,empresa:l.empresa,detalle:'Perdido sin motivo'};})}}},
    abiertos_por_etapa:{}});
};

// ── CRM-V2 (27-12) · mismas reglas que com_reunion_cerrar / com_crm_ficha / com_crm_editar / com_crm_control / com_crm_revision / com_crm_duplicados ──
var NOMBRES={nuevo:'Nuevo prospecto',agendado:'Reunión agendada',no_asistio:'No asistió',reunion_realizada:'Reunión realizada',propuesta:'Propuesta presentada',
  seguimiento:'Seguimiento',cliente:'Ganado',descartado:'Perdido',cumplimiento:'Cumplimiento',formalizacion:'Formalización',regularizacion:'Regularización',reactivar:'Reactivar en fecha'};
if(!DB.c2){DB.c2=true;   // datos comerciales ficticios para ver la ficha completa
  Object.assign(lead(111),{valor_presentado_uf:3,objecion:'Lo encuentra caro frente a su contador actual',decide_nombre:'Ella con su socio',propuesta_enviada_el:sumarD(HOY(),-6),propuesta_vigencia:sumarD(HOY(),-1),
    problema:'No sabe cuánto pagará de renta',frase:'Mi contador nunca me contesta',recibe_hoy:'solo_declara',comenzar:'este_mes',decide:'con_socio'});
  Object.assign(lead(112),{valor_vendido_uf:3,fecha_cierre:sumarD(HOY(),-7),renta_uf:4});
  lead(113).fecha_cierre=sumarD(HOY(),-9);
  DB.T.push({id:++DB.tseq,lead:115,tipo:'manual',origen:'manual',canal:null,titulo:'Llamar a su socio',texto:null,vence:sumarD(HOY(),-3),estado:'pendiente',creada:new Date(Date.now()-9*864e5).toISOString()});
  persistir();}
var CAMP={'meta · iva-a-tiempo':['c4','anuncio-iva'],'meta · renta':['c4','anuncio-renta'],'google · contador-pyme':['contador-pyme',null],'ig · historias':['ig-historias',null],'ig · reel':['ig-reel','reel-engranaje']};
function fichaC2(l){
  return {id:l.id,actualizado:actualizado(l),etapa:l.etapa,etapa_nombre:NOMBRES[l.etapa]||l.etapa,creado:creado(l),whatsapp:TEL[l.id]||null,
    trabajadores:l.respuestas&&l.respuestas.trabajadores||null,plan:l.plan||null,valor_presentado_uf:l.valor_presentado_uf==null?null:l.valor_presentado_uf,renta_uf:l.renta_uf==null?null:l.renta_uf,
    adicionales:l.adicionales||null,problema:l.problema||null,frase:l.frase||null,objecion:l.objecion||null,decide_nombre:l.decide_nombre||null,
    propuesta_enviada_el:l.propuesta_enviada_el||null,propuesta_vigencia:l.propuesta_vigencia||null,fecha_cierre:l.fecha_cierre||null,valor_vendido_uf:l.valor_vendido_uf==null?null:l.valor_vendido_uf,
    motivo_perdida:l.motivo||null,temperatura:l.temperatura||null,situacion:l.obs||null,consecuencia:l.consecuencia||null,objetivo:l.objetivo||null,espera_contador:l.espera_contador||null,
    motivo_recomendacion:l.motivo_recomendacion||null,prioridad:l.prioridad||null,fecha_inicio:l.fecha_inicio||null,semaforo:l.semaforo,recibe_hoy:l.recibe_hoy||null,comenzar:l.comenzar||null,decide:l.decide||null,
    proxima_accion:l.proxima_accion||null,proxima_fecha:l.proxima_fecha||null,
    diag_sin_respuesta:l.diag_sin_respuesta||null,espejo:l.espejo||null,espejo_obs:l.espejo_obs||null,esc_problema:l.esc_problema||null,esc_importante:l.esc_importante||null,deseo:l.deseo||null,
    resumen_ok:l.resumen_ok||null,respuesta_valor:l.respuesta_valor||null,forma_pago:l.forma_pago||null,objecion_tipo:l.objecion_tipo||null,falta_decidir:l.falta_decidir||null,
    senal_caliente:l.senal_caliente||null,prioridad_motivo:l.prioridad_motivo||null,canal_proximo:l.canal_proximo||null,reactivar_fecha:l.reactivar_fecha||null,reactivar_motivo:l.reactivar_motivo||null,
    respuestas:l.respuestas||null,seguimientos:(function(){var k=DB.K.filter(function(x){return x.lead===l.id;});return {n:k.length,ultimo:k.length?k[k.length-1].t:null};})(),
    onboarding:l.etapa==='cliente'?{id:null,estado:'por_iniciar'}:null,
    campana:(CAMP[l.campana]||[])[0]||null,anuncio:(CAMP[l.campana]||[])[1]||null,fuente:l.campana?String(l.campana).split(' · ')[0]:null,
    responsable:l.resp?R[l.resp]:null,
    ultimo_cierre:(function(){var e=DB.E.filter(function(x){return x.lead===l.id&&x.tipo==='reunion_cerrada';}).slice(-1)[0];return e?Object.assign({t:e.t},e.detalle):null;})(),
    reuniones_pasadas_sin_resultado:DB.RS.filter(function(r){return r.lead===l.id&&r.estado==='confirmada'&&new Date(fin(r)).getTime()<Date.now();}).map(function(r){return {id:r.id,inicio:r.inicio,fin:fin(r)};}),
    responsables_posibles:[R[1],R[2],R[3]]};
}
F.com_reactivar_programar=function(a){
  var l=lead(Number(a.p_id));if(!l)return err('NO_EXISTE');var hoy=HOY(),f=a.p_fecha,m=String(a.p_motivo||'').trim();
  if(!f||f<=hoy||f>sumarD(hoy,730))return err('FECHA_REACTIVAR_INVALIDA');if(m.length<3)return err('FALTA_MOTIVO_REACTIVAR');if(m.length>300)return err('TEXTO_MUY_LARGO');
  var e=verOk(l,a.p_actualizado);if(e)return err(e);if(l.etapa==='cliente')return err('ETAPA_NO_PERMITE');
  var antes=l.etapa;l.reactivar_fecha=f;l.reactivar_motivo=m;l.motivo=null;if(!l.resp)l.resp=YO.id;
  if(antes!=='reactivar'){ev(l.id,'etapa',{de:antes,a:'reactivar',origen:'reactivar',fecha:f,motivo:m});l.etapa='reactivar';trasEtapa(l,antes);}
  var pe=proxManual(l,('Retomar: '+m).slice(0,200),f);if(pe)return err(pe);sincr(l);tocar(l);persistir();return ok(fichaC2(l));
};
F.com_crm_ficha=function(a){var l=lead(Number(a.p_id));return l?ok(fichaC2(l)):err('NO_EXISTE');};
var TXT_CLAVE=/(clave|contrase(n|ñ)a|password|pwd|token)[^:=\n]{0,25}[:=]\s*(?=\S*\d)\S{6,}|eyJ[\w-]{8,}\.[\w-]{8,}/i;
function ufOk(v,cero){return v==null||v===''||(typeof v==='number'&&isFinite(v)&&(cero?v>=0:v>0)&&v<1000);}
F.com_crm_editar=function(a){
  var l=lead(Number(a.p_id));if(!l)return err('NO_EXISTE');var e=verOk(l,a.p_actualizado);if(e)return err(e);var d=a.p_datos||{},k;
  var OK=['responsable_id','plan','valor_presentado_uf','renta_uf','adicionales','problema','frase','objecion','decide_nombre','propuesta_enviada_el','propuesta_vigencia','fecha_cierre','valor_vendido_uf','temperatura','motivo','recibe_hoy','comenzar','decide','situacion','consecuencia','objetivo','espera_contador','motivo_recomendacion','prioridad','fecha_inicio',
    'diag_sin_respuesta','espejo','espejo_obs','esc_problema','esc_importante','deseo','resumen_ok','respuesta_valor','forma_pago','objecion_tipo','falta_decidir','senal_caliente','prioridad_motivo','canal_proximo'];
  for(k in d)if(OK.indexOf(k)<0)return err('CAMPO_NO_EDITABLE:'+k);
  if(TXT_CLAVE.test([d.adicionales,d.problema,d.frase,d.objecion,d.decide_nombre].join(' ')))return err('CLAVE_PROHIBIDA');
  if('prioridad' in d&&(d.prioridad||null)!==(l.prioridad||null)&&!String(d.prioridad_motivo||'').trim())return err('FALTA_MOTIVO_PRIORIDAD');
  if((d.temperatura==='caliente'&&l.temperatura!=='caliente'||('senal_caliente' in d&&(d.temperatura||l.temperatura)==='caliente'))&&!(d.senal_caliente||(!('senal_caliente' in d)&&l.senal_caliente)))return err('FALTA_SENAL_CALIENTE');
  if('temperatura' in d&&d.temperatura!=='caliente')d.senal_caliente=null;
  if(Array.isArray(d.diag_sin_respuesta))d.diag_sin_respuesta=d.diag_sin_respuesta.filter(function(x,i,y){return y.indexOf(x)===i;}).sort();
  if('responsable_id' in d&&!d.responsable_id)return err('FALTA_RESPONSABLE');
  if('responsable_id' in d&&!R[d.responsable_id])return err('RESPONSABLE_INVALIDO');
  if(d.plan&&PLAN_OK.indexOf(d.plan)<0)return err('PLAN_INVALIDO');
  if(!ufOk(d.valor_presentado_uf)||!ufOk(d.valor_vendido_uf)||!ufOk(d.renta_uf,true))return err('VALOR_INVALIDO');
  if((d.recibe_hoy&&['solo_declara','reportes_ocasionales','balances_reuniones','info_insuficiente','lo_llevo_yo','sin_contador'].indexOf(d.recibe_hoy)<0)
     ||(d.comenzar&&['este_mes','proximo_mes','tres_meses_mas','comparando'].indexOf(d.comenzar)<0)||(d.decide&&['yo','con_socio','otra_persona'].indexOf(d.decide)<0))return err('DATOS_INVALIDOS');
  // B-02: un dato obligatorio de la etapa que ya tiene valor no se borra (igual que el disparador de la base)
  var OBL={propuesta:['plan','valor_presentado_uf','objecion','decide_nombre','propuesta_enviada_el','propuesta_vigencia'],cliente:['plan','valor_vendido_uf','fecha_cierre'],descartado:['motivo','fecha_cierre']};
  OBL.seguimiento=OBL.propuesta;
  if((OBL[l.etapa]||[]).some(function(k){var cur=k==='plan'?l.plan:l[k];return (k in d)&&(d[k]===null||d[k]==='')&&cur!=null&&cur!=='';}))return err('DATO_OBLIGATORIO');
  var cambios=[];for(k in d){cambios.push(k);if(k==='responsable_id')l.resp=d[k];else if(k==='plan')l.plan=d[k];else if(k==='motivo')l.motivo=d[k];else if(k==='situacion')l.obs=d[k];else l[k]=d[k];}
  if(cambios.length){tocar(l);ev(l.id,'datos_editados',{campos:cambios,origen:'crm'});}persistir();return ok(fichaC2(l));
};
F.com_reunion_cerrar=function(a){
  var l=lead(Number(a.p_lead_id));if(!l)return err('NO_EXISTE');var e=verOk(l,a.p_actualizado);if(e)return err(e);
  var R8=['sin_propuesta','propuesta','seguimiento','puntual','ganado','perdido','no_asistio','cancelo','reprogramo'],X=a.p_resultado,d=a.p_datos||{},hoy=HOY();
  if(R8.indexOf(X)<0)return err('RESULTADO_INVALIDO');
  var AVZ=['propuesta','seguimiento','cliente','cumplimiento','formalizacion','regularizacion'],mant=(X==='sin_propuesta'||X==='no_asistio')&&AVZ.indexOf(l.etapa)>=0;
  var conRes=['no_asistio','cancelo','reprogramo'].indexOf(X)>=0,conProx=['sin_propuesta','propuesta','seguimiento','puntual','ganado','cancelo','reprogramo'].indexOf(X)>=0
      ||(X==='no_asistio'&&(l.etapa==='propuesta'||l.etapa==='seguimiento'));
  if(conRes&&!a.p_reserva_id)return err('FALTA_REUNION');
  var notas=String(d.notas||'').trim();if(X!=='no_asistio'&&notas.length<5)return err('FALTAN_NOTAS');
  if(TXT_CLAVE.test([notas,d.accion,d.objecion,d.decide_nombre,d.adicionales].join(' ')))return err('CLAVE_PROHIBIDA');
  if(d.plan&&PLAN_OK.indexOf(d.plan)<0)return err('PLAN_INVALIDO');
  // CI-01 (= base, revisión 28-12): se exige lo EFECTIVO = lo que trae el cierre o, si no viene, lo guardado en la ficha.
  d=Object.assign({},d);var ef=function(k,lk){if(d[k]==null||d[k]==='')d[k]=l[lk||k]!=null&&l[lk||k]!==''?l[lk||k]:d[k];};
  if(!d.plan&&PLAN_OK.indexOf(l.plan)>=0)d.plan=l.plan;
  ef('valor_presentado_uf');ef('objecion');ef('decide_nombre');ef('propuesta_enviada_el');ef('propuesta_vigencia');ef('valor_vendido_uf');ef('fecha_inicio');
  ef('renta_uf');ef('adicionales');ef('canal_proximo');ef('falta_decidir');ef('motivo_recomendacion');
  if(X==='propuesta'&&!(d.plan&&d.valor_presentado_uf&&d.objecion&&d.decide_nombre&&d.propuesta_enviada_el&&d.propuesta_vigencia))return err('FALTAN_DATOS_PROPUESTA');
  if(X==='propuesta'&&(d.propuesta_enviada_el>hoy||d.propuesta_vigencia<d.propuesta_enviada_el||d.propuesta_vigencia<hoy||d.propuesta_vigencia>sumarD(hoy,120)))return err('FECHAS_PROPUESTA_INVALIDAS');
  if(X==='ganado'&&!(d.plan&&d.valor_vendido_uf&&d.fecha_inicio))return err('FALTAN_DATOS_GANADO');
  if(X==='perdido'&&!d.motivo)return err('FALTA_MOTIVO_PERDIDA');if(d.motivo&&MOT_OK.indexOf(d.motivo)<0)return err('MOTIVO_INVALIDO');
  if(X==='puntual'&&['formalizacion','regularizacion','cumplimiento'].indexOf(d.servicio)<0)return err('FALTA_SERVICIO');
  if(!ufOk(d.valor_presentado_uf)||!ufOk(d.valor_vendido_uf)||!ufOk(d.renta_uf,true))return err('VALOR_INVALIDO');
  if(conProx&&(!String(d.accion||'').trim()||!d.fecha))return err('FALTA_PROXIMA_ACCION');
  if(conProx&&d.fecha<hoy)return err('FECHA_INVALIDA');
  if(d.fecha_cierre&&d.fecha_cierre>hoy)return err('FECHA_CIERRE_INVALIDA');
  if(d.responsable_id&&!R[d.responsable_id])return err('RESPONSABLE_INVALIDO');
  if(d.canal_proximo&&['whatsapp','llamada','correo','reunion','otro'].indexOf(d.canal_proximo)<0)return err('DATOS_INVALIDOS');
  if(d.reactivar_fecha&&(X!=='perdido'||d.reactivar_fecha<=hoy||d.reactivar_fecha>sumarD(hoy,730)))return err('FECHA_REACTIVAR_INVALIDA');
  if(d.reactivar_fecha&&String(d.reactivar_motivo||'').trim().length<3)return err('FALTA_MOTIVO_REACTIVAR');   // CI-03 (= base)
  // Cierre Invertido (= base): lee lo que ya está en la ficha; «no quiso responder» cuenta como respondida.
  var nr=l.diag_sin_respuesta||[],hay=function(k,v){return (v!=null&&String(v).trim()!=='')||(l[k]!=null&&String(l[k]).trim()!=='')||nr.indexOf(k)>=0;};
  if(['sin_propuesta','propuesta','seguimiento','puntual','ganado'].indexOf(X)>=0&&!hay('problema',d.problema))return err('FALTA_PROBLEMA');
  if(X==='propuesta'){if(!hay('consecuencia')||!hay('objetivo'))return err('FALTA_DIAGNOSTICO');if(!hay('motivo_recomendacion',d.motivo_recomendacion))return err('FALTA_MOTIVO_RECOMENDACION');if(!d.canal_proximo)return err('FALTA_CANAL');}
  if(X==='seguimiento'){if(!(d.plan||l.plan)||!(d.valor_presentado_uf||l.valor_presentado_uf))return err('FALTAN_DATOS_PROPUESTA');if(!hay('falta_decidir',d.falta_decidir))return err('FALTA_QUE_FALTA_DECIDIR');if(!d.canal_proximo)return err('FALTA_CANAL');}
  if(X==='ganado'&&((d.renta_uf==null&&l.renta_uf==null)||!String(d.adicionales||l.adicionales||'').trim()))return err('FALTAN_DATOS_GANADO');
  var snap=JSON.stringify(DB),antes=l.etapa,r=a.p_reserva_id?res(Number(a.p_reserva_id)):null;
  if(a.p_reserva_id&&!r)return err('NO_EXISTE');
  if(r){if(new Date(fin(r)).getTime()>=Date.now())return err('RESERVA_NO_TERMINADA');if(r.estado!=='confirmada')return err('RESERVA_YA_CERRADA');}
  if(r&&(X==='cancelo'||X==='reprogramo')){r.estado='cancelada';ev(l.id,'reserva',{reserva_id:r.id,estado:'cancelada',motivo:X,origen:'crm'});}
  else if(r){var c=cerrarReserva(r.id,X==='no_asistio'?'no_asistio':'realizada');if(typeof c==='string'){DB=JSON.parse(snap);return err(c);}l=lead(l.id);}
  var antesTras=l.etapa,n=l.etapa;
  if(mant)n=antes;   // no retroceder (igual que la base)
  else if(X==='sin_propuesta')n='reunion_realizada';
  else if(X==='propuesta')n='propuesta';else if(X==='seguimiento')n='seguimiento';else if(X==='puntual')n=d.servicio;else if(X==='ganado')n='cliente';else if(X==='perdido')n='descartado';
  else if(X==='no_asistio')n='no_asistio';else if(l.etapa==='agendado'&&!reunFutura(l.id))n='nuevo';
  ['plan','valor_presentado_uf','objecion','decide_nombre','propuesta_enviada_el','propuesta_vigencia','renta_uf','adicionales','valor_vendido_uf','fecha_inicio'].forEach(function(k){if(d[k]!=null&&d[k]!==''){if(k==='plan')l.plan=d[k];else l[k]=d[k];}});
  if(X==='perdido')l.motivo=d.motivo;
  ['problema','motivo_recomendacion','falta_decidir','canal_proximo','reactivar_fecha','reactivar_motivo'].forEach(function(k){if(d[k]!=null&&d[k]!=='')l[k]=d[k];});
  if(d.responsable_id)l.resp=d.responsable_id;else if(!l.resp)l.resp=YO.id;
  if(n!==l.etapa){ev(l.id,'etapa',{de:l.etapa,a:n,origen:'crm'});l.etapa=n;}
  if(n==='cliente'||n==='descartado')l.fecha_cierre=l.fecha_cierre&&antes===n?l.fecha_cierre:(d.fecha_cierre||hoy);
  if(X==='perdido')ev(l.id,'perdido',{motivo:d.motivo,origen:'crm'});
  trasEtapa(l,antes);   // = disparador: en la base, el cambio de etapa de com_simple_cerrar_reserva también lo dispara
  if(X==='cancelo'||X==='reprogramo'){omitirPend(l.id,'reemplazada',function(t){return t.tipo==='recuperar_cancelada';});
    DB.T.push({id:++DB.tseq,lead:l.id,tipo:'recuperar_cancelada',origen:'auto',canal:null,titulo:String(d.accion).trim(),texto:'Reunión cancelada: decide si recuperarlo o cerrarlo.',vence:d.fecha,estado:'pendiente',creada:new Date().toISOString()});sincr(l);}
  else if(X==='ganado'){l.proxima_accion=d.accion;l.proxima_fecha=d.fecha;}
  else if(conProx){var pe=proxManual(l,d.accion,d.fecha);if(pe){DB=JSON.parse(snap);return err(pe);}sincr(l);}
  ev(l.id,'reunion_cerrada',{resultado:X,reserva_id:r?r.id:null,notas:notas||null,accion:d.accion||null,fecha:d.fecha||null,plan:d.plan||null,motivo:d.motivo||null,servicio:d.servicio||null,
    canal_proximo:d.canal_proximo||null,falta_decidir:d.falta_decidir||null,reactivar_fecha:d.reactivar_fecha||null,origen:'crm'});
  if(ABIERTAS.indexOf(l.etapa)>=0&&!tieneProx(l)){DB=JSON.parse(snap);persistir();return err('FALTA_PROXIMA_ACCION');}
  tocar(l);return salida(l).then(function(o){o.etapa_antes=antes;o.etapa=l.etapa;o.onboarding=l.etapa==='cliente'&&antes!=='cliente';return o;});
};
// ── GUION = FICHA (28-12) · mismas reglas que com_guion_guardar / com_guion_cerrar ──
F.com_guion_guardar=function(a){
  var b=bit(a.p_id);if(!b)return err('NO_EXISTE');var l=lead(b.lead),d=a.p_ficha||{},snap=JSON.stringify(DB);
  return F.com_bitacora_guardar(a).then(function(r){if(!Object.keys(d).length)return r;
    return F.com_crm_editar({p_id:l.id,p_actualizado:actualizado(l),p_datos:d}).then(function(){DB.E=DB.E.filter(function(e,i){return !(i===DB.E.length-1&&e.tipo==='datos_editados');});if(r.sin_cambios)b.version++;persistir();return {id:b.id,version:b.version,sin_cambios:false};},
      function(e){DB=JSON.parse(snap);persistir();throw e;});});
};
F.com_guion_cerrar=function(a){
  var b=bit(a.p_id),R=a.p_resultado,d=Object.assign({},a.p_datos||{}),snap=JSON.stringify(DB);if(!b)return err('NO_EXISTE');
  function mal(e){DB=JSON.parse(snap);persistir();throw e;}
  return F.com_guion_guardar(a).then(function(g){var l=lead(b.lead),et=l.etapa,adv=et==='propuesta'||et==='seguimiento';
    if(R==='perdido'&&String(d.notas||'').trim().length<5)throw new Error('FALTAN_NOTAS');
    if(R==='no_asistio'&&!adv&&!d.accion){d.accion='Reagendar la reunión (día hábil siguiente)';d.fecha=sumarD(HOY(),1);}
    else if(R!=='perdido'&&(!d.accion||!d.fecha))throw new Error('FALTA_PROXIMA_ACCION');
    return F.com_bitacora_cerrar({p_id:b.id,p_version:g.version,p_campos:a.p_campos,p_notas:a.p_notas,p_reloj_seg:a.p_reloj_seg,p_resultado:R==='no_asistio'?'no_asistio':'realizada',p_temperatura:l.temperatura||null,
      p_desenlace:R==='perdido'?'perdido':'seguimiento',p_proxima_accion:R==='perdido'?null:d.accion,p_proxima_fecha:R==='perdido'?null:d.fecha,p_motivo_perdida:d.motivo||null});
  }).then(function(){var l=lead(b.lead);l.motivo=R==='perdido'?d.motivo:null;
    if(R==='perdido')l.fecha_cierre=HOY();
    if(R==='perdido'&&d.reactivar_fecha){if(d.reactivar_fecha<=HOY()||d.reactivar_fecha>sumarD(HOY(),730))return mal(new Error('FECHA_REACTIVAR_INVALIDA'));if(String(d.reactivar_motivo||'').trim().length<3)return mal(new Error('FALTA_MOTIVO_REACTIVAR'));if(l.etapa==='descartado'){l.reactivar_fecha=d.reactivar_fecha;l.reactivar_motivo=(d.reactivar_motivo||'').trim()||null;}}
    if(['sin_propuesta','propuesta','seguimiento','puntual','ganado'].indexOf(R)<0){trasEtapa(l,'agendado');ev(l.id,'reunion_cerrada',Object.assign({resultado:R,origen:'guion'},d),b.id);return null;}
    tocar(l);return F.com_reunion_cerrar({p_lead_id:l.id,p_reserva_id:null,p_actualizado:actualizado(l),p_resultado:R,p_datos:Object.assign({plan:l.plan,objecion:l.objecion,decide_nombre:l.decide_nombre,adicionales:l.adicionales,
      renta_uf:l.renta_uf,valor_presentado_uf:R==='propuesta'||R==='seguimiento'?l.valor_presentado_uf:null},d)});
  }).then(function(){var l=lead(b.lead);b=bit(a.p_id);var f=fichaC2(l),r={resultado:R,notas:d.notas,accion:d.accion,fecha:d.fecha,responsable:f.responsable&&f.responsable.nombre,motivo:R==='perdido'?d.motivo:null,servicio:R==='puntual'?l.etapa:null,incorporacion:R==='ganado'?'por_iniciar':null};
    ['situacion','problema','consecuencia','objetivo','frase','espera_contador','plan','motivo_recomendacion','valor_presentado_uf','renta_uf','adicionales','decide','decide_nombre','objecion','temperatura','prioridad',
     'diag_sin_respuesta','espejo','espejo_obs','esc_problema','esc_importante','deseo','resumen_ok','respuesta_valor','forma_pago','objecion_tipo','falta_decidir','senal_caliente','prioridad_motivo','canal_proximo','reactivar_fecha','reactivar_motivo'].forEach(function(k){r[k]=f[k];});
    if(R==='propuesta'){r.propuesta_enviada_el=f.propuesta_enviada_el;r.propuesta_vigencia=f.propuesta_vigencia;}if(R==='ganado'){r.valor_vendido_uf=f.valor_vendido_uf;r.fecha_inicio=f.fecha_inicio;}
    b.resumen=r;persistir();return clon(Object.assign(payload(b),{ya_cerrada:false,etapa:l.etapa,onboarding:R==='ganado'}));},mal);
};
function mesIni(){return HOY().slice(0,8)+'01';}
F.com_crm_control=function(){
  var hoy=HOY(),ab=DB.L.filter(function(l){return ABIERTAS.indexOf(l.etapa||'nuevo')>=0;}),pend=DB.T.filter(function(t){return t.estado==='pendiente';});
  var cierre=function(et){return DB.L.filter(function(l){return l.etapa===et&&l.fecha_cierre&&l.fecha_cierre>=mesIni();});};
  function grupo(fn){var g={};DB.L.forEach(function(l){var k=fn(l);(g[k]=g[k]||[]).push(l);});return g;}
  var gc=grupo(function(l){return (CAMP[l.campana]||[])[0]||'sin dato';}),ga=grupo(function(l){return ((CAMP[l.campana]||[])[1]||'sin dato')+'|'+((CAMP[l.campana]||[])[0]||'sin dato');});
  function conR(l){return DB.RS.some(function(r){return r.lead===l.id;});}
  return ok({hoy:hoy,
    reuniones_hoy:DB.RS.filter(function(r){return r.estado!=='cancelada'&&new Date(r.inicio).toLocaleDateString('en-CA',{timeZone:'America/Santiago'})===hoy;}).length,
    reuniones_sin_resultado:DB.RS.filter(function(r){return r.estado==='confirmada'&&new Date(fin(r)).getTime()<Date.now();}).length,
    sin_responsable:DB.L.filter(function(l){return !l.resp;}).length,sin_proximo_paso:ab.filter(sinProx).length,
    sin_tarea:ab.filter(function(l){return !pendDe(l.id).length;}).length,sin_fecha:ab.filter(function(l){return !l.proxima_fecha&&!reunFutura(l.id);}).length,
    tareas_vencidas:pend.filter(function(t){return t.vence<hoy;}).length,seguimientos_hoy:pend.filter(function(t){return t.vence===hoy;}).length,
    propuestas_abiertas:DB.L.filter(function(l){return l.etapa==='propuesta';}).length,
    propuestas_vencidas:DB.L.filter(function(l){return l.etapa==='propuesta'&&l.propuesta_vigencia&&l.propuesta_vigencia<hoy;}).length,
    propuestas_sin_vigencia:DB.L.filter(function(l){return l.etapa==='propuesta'&&!l.propuesta_vigencia;}).length,
    ganadas_mes:cierre('cliente').length,perdidas_mes:cierre('descartado').length,
    valor_vendido_mes_uf:cierre('cliente').reduce(function(s,l){return s+Number(l.valor_vendido_uf||0);},0),
    ganados_sin_valor:DB.L.filter(function(l){return l.etapa==='cliente'&&(!l.plan||l.valor_vendido_uf==null);}).length,
    por_campana:Object.keys(gc).map(function(k){var L=gc[k];return {campana:k,prospectos:L.length,con_reunion:L.filter(conR).length,
      reunion_realizada:L.filter(function(l){return DB.RS.some(function(r){return r.lead===l.id&&r.estado==='realizada';});}).length,
      propuesta:L.filter(function(l){return ['propuesta','seguimiento','cliente'].indexOf(l.etapa)>=0;}).length,ganados:L.filter(function(l){return l.etapa==='cliente';}).length,
      valor_vendido_uf:L.filter(function(l){return l.etapa==='cliente';}).reduce(function(s,l){return s+Number(l.valor_vendido_uf||0);},0)};}).sort(function(a,b){return b.prospectos-a.prospectos;}),
    por_anuncio:Object.keys(ga).map(function(k){var L=ga[k],p=k.split('|');return {anuncio:p[0],campana:p[1],prospectos:L.length,con_reunion:L.filter(conR).length,ganados:L.filter(function(l){return l.etapa==='cliente';}).length};}).sort(function(a,b){return b.prospectos-a.prospectos;})});
};
F.com_crm_revision=function(a){
  var L=a.p_lista,hoy=HOY();
  if(['reuniones_pasadas','sin_tarea','sin_responsable','propuestas','ganados_incompletos','duplicados','tareas_vencidas','diagnostico_incompleto','reactivar','cancelados_agendados','ganados_sin_onboarding'].indexOf(L)<0)return err('LISTA_INVALIDA');
  if(L==='duplicados'){var g={};DB.L.forEach(function(l){var k=l.email&&l.email.toLowerCase();if(k)(g[k]=g[k]||[]).push(l);});
    return ok(Object.keys(g).filter(function(k){return g[k].length>1;}).map(function(k){return {por:'correo',prospectos:g[k].map(function(l){return {id:l.id,nombre:l.nombre,empresa:l.empresa,email:l.email,tel:TEL[l.id]||null,etapa:l.etapa,etapa_nombre:NOMBRES[l.etapa],creado:creado(l),responsable:l.resp?R[l.resp].nombre:null};})};}));}
  var out=[];
  DB.L.forEach(function(l){
    var rp=DB.RS.filter(function(r){return r.lead===l.id&&r.estado==='confirmada'&&new Date(fin(r)).getTime()<Date.now();}).sort(function(x,y){return new Date(x.inicio)-new Date(y.inicio);})[0];
    var tv=pendDe(l.id).filter(function(t){return t.vence<hoy;})[0];
    var si=L==='reuniones_pasadas'?!!rp:L==='tareas_vencidas'?!!tv:L==='sin_tarea'?ABIERTAS.indexOf(l.etapa||'nuevo')>=0&&!pendDe(l.id).length:L==='sin_responsable'?!l.resp
      :L==='propuestas'?l.etapa==='propuesta'
      :L==='diagnostico_incompleto'?ABIERTAS.indexOf(l.etapa||'nuevo')>=0&&(l.diag_sin_respuesta||[]).length>0
      :L==='reactivar'?['descartado','reactivar'].indexOf(l.etapa)>=0&&!!l.reactivar_fecha&&l.reactivar_fecha<=sumarD(hoy,7)
      :L==='cancelados_agendados'?l.etapa==='agendado'&&!reunFutura(l.id)&&DB.RS.some(function(r){return r.lead===l.id&&r.estado==='cancelada';})
      :L==='ganados_sin_onboarding'?l.etapa==='cliente'
      :(l.etapa==='cliente'&&(!l.plan||l.valor_vendido_uf==null||!l.fecha_cierre));
    if(!si)return;
    out.push({id:l.id,actualizado:actualizado(l),nombre:l.nombre,empresa:l.empresa,etapa:l.etapa,etapa_nombre:NOMBRES[l.etapa]||l.etapa,responsable:l.resp?R[l.resp]:null,
      plan:l.plan||null,valor_presentado_uf:l.valor_presentado_uf==null?null:l.valor_presentado_uf,valor_vendido_uf:l.valor_vendido_uf==null?null:l.valor_vendido_uf,fecha_cierre:l.fecha_cierre||null,
      propuesta_vigencia:l.propuesta_vigencia||null,motivo_perdida:l.motivo||null,proxima_accion:l.proxima_accion||null,proxima_fecha:l.proxima_fecha||null,creado:creado(l),
      reunion:rp?{id:rp.id,inicio:rp.inicio,fin:fin(rp),gracias_si_realizada:Date.now()-new Date(fin(rp)).getTime()<=72*36e5}:null,
      tarea:tv?{id:tv.id,titulo:tv.titulo,vence_el:tv.vence,dias_atraso:Math.round((new Date(hoy)-new Date(tv.vence))/864e5)}:null,onboarding:l.etapa==='cliente'?'por_iniciar':null,
      problema:l.problema||null,diag_sin_respuesta:l.diag_sin_respuesta||null,reactivar_fecha:l.reactivar_fecha||null,reactivar_motivo:l.reactivar_motivo||null,ultima_actividad:actualizado(l)});
  });
  return ok(out);
};
F.com_crm_duplicados=function(a){
  var m=(a.p_email||'').trim().toLowerCase(),t=String(a.p_tel||'').replace(/\D/g,'').slice(-8),e=String(a.p_empresa||'').trim().toLowerCase().replace(/\s+(spa|ltda\.?|limitada|eirl|e\.i\.r\.l\.|s\.?a\.?)$/,'');
  return ok(DB.L.filter(function(l){var le=String(l.empresa||'').trim().toLowerCase().replace(/\s+(spa|ltda\.?|limitada|eirl|e\.i\.r\.l\.|s\.?a\.?)$/,'');
      return (m&&l.email&&l.email.toLowerCase()===m)||(t.length===8&&String(TEL[l.id]||'').replace(/\D/g,'').slice(-8)===t)||(e.length>=3&&le===e);})
    .map(function(l){var por=[];if(m&&l.email&&l.email.toLowerCase()===m)por.push('correo');if(t.length===8&&String(TEL[l.id]||'').replace(/\D/g,'').slice(-8)===t)por.push('telefono');
      if(e.length>=3&&String(l.empresa||'').trim().toLowerCase().replace(/\s+(spa|ltda\.?|limitada|eirl|e\.i\.r\.l\.|s\.?a\.?)$/,'')===e)por.push('empresa');
      return {id:l.id,nombre:l.nombre,empresa:l.empresa,etapa:l.etapa,etapa_nombre:NOMBRES[l.etapa]||l.etapa,creado:creado(l),por:por};}));
};
window.ComDemo={rpc:function(fn,a){return F[fn]?F[fn](a||{}):err('NO_EXISTE');},reiniciar:function(){sessionStorage.removeItem(KEY);location.reload();}};
})();
