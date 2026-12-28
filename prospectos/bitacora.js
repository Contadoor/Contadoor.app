/* ============================================================
   prospectos/bitacora.js — Bitácora de la reunión de diagnóstico (Modo reunión · Comercial C1)
   Se abre desde Reuniones o desde el aviso ⏰ de la campana:  bitacora.html?reserva=ID  ·  ?id=ID  ·  ?lead=ID
   · Guion COMPACTO de 15 preguntas por tiempos (comercial-guion.js c2, versión guardada en la bitácora), toques rápidos, notas por bloque,
     ✓ en lo que ya respondió en la agenda, datos 🧩 opcionales plegados, y lo anotado con el guion anterior (c1) visible en solo lectura,
     campos 🧩, reloj de 30 min, brújula por REGLAS (sin IA) y autoguardado con control de versión (nunca pisa otra pestaña).
   · 28-12: el guion ES la ficha del prospecto. Los campos con «ficha» se leen de com_crm_ficha y se guardan ahí (com_guion_guardar manda
     solo lo que cambió). Lo que respondió en la agenda llega puesto; situación, problema, objetivo, etc. se redactan solos y se pueden corregir.
   · Cierre único (crm-v2.js, el mismo del CRM): pide solo lo que falta y la base aplica todo en una transacción (com_guion_cerrar).
   · Copia local SOLO como caché de lo no guardado (se recupera si se cayó la conexión o se cerró la pestaña).
   ============================================================ */
(function(){
'use strict';
var D=window.ComDatos, G=window.ComGuion, esc=D.esc;
var app=document.getElementById('cmApp');
var B=null, S={}, N={}, ORIG={}, PISTAS={}, VER=1, EDIT=false, BLOQ=false;
var ABIERTOS={ape:true,emp:true}, DET={};
var F={}, AUTO={}, LIBRE={};   // F = ficha guardada (base para calcular cambios) · AUTO = último texto redactado solo · LIBRE = lo escribió la persona
var WA=null; // {nombre,empresa,tel} del prospecto para el botón WhatsApp (el teléfono se lee aparte con detalle_prospecto)
var reloj={seg:0,corre:false,t0:0,base:0,int:null}, sucio=false, guardando=false, tGuardar=null, reintento=0, ultimoOk=null;
var ETAPAS={nuevo:'Nuevo',agendado:'Reunión agendada',reunion_realizada:'Reunión realizada',no_asistio:'No asistió',propuesta:'Propuesta presentada',
  seguimiento:'Seguimiento',cliente:'Ganado',emprendedor_solicitado:'Cumplimiento',no_calificado:'Perdido · No califica',descartado:'Perdido',
  cumplimiento:'Cumplimiento',formalizacion:'Formalización',regularizacion:'Regularización',reactivar:'Reactivar en fecha'};
var PASOS={confirmacion:'Confirmación',nutricion1:'Presentación',nutricion2:'Caso / ahorro',rec24:'Recordatorio 24 h',rec1h:'Recordatorio 1 h',post:'Agradecimiento'};
var VENTAS={hasta5:'Ventas hasta $5M','5a20':'Ventas $5M a $20M','20a50':'Ventas $20M a $50M',mas50:'Ventas sobre $50M',mas80:'Ventas sobre $80M'};
var TRAB={ninguno:'Sin trabajadores','1a5':'1 a 5 trabajadores','6a20':'6 a 20 trabajadores',mas20:'Más de 20 trabajadores'};
var CONTAB={yo:'Lleva su contabilidad',externo:'Contador externo',interno:'Contador interno',nadie:'Sin contador'};
window.ComGuionVersion=G.GUION_VERSION;

if(D.DEMO){document.documentElement.classList.remove('auth-pending');var dm=document.getElementById('cmDemo');if(dm)dm.hidden=false;
  var vv=document.getElementById('cmVolver');if(vv)vv.href='reuniones.html?demo=1';}

// ── Abrir ──
function abrir(){
  var p=new URLSearchParams(location.search), args={p_guion_version:G.GUION_VERSION};
  if(p.get('reserva'))args.p_reserva_id=Number(p.get('reserva'));
  else if(p.get('id'))args.p_bitacora_id=Number(p.get('id'));
  else if(p.get('lead'))args.p_lead_id=Number(p.get('lead'));
  else{app.innerHTML='<div class="aviso rojo">Falta indicar la reunión. Ábrela desde <a class="link" href="reuniones.html">Reuniones</a>.</div>';return;}
  D.rpc('com_bitacora_abrir',args).then(function(b){
    // Fail-closed: sin la ficha no se abre el guion (si no, parecería vacía y se escribiría encima).
    return D.rpc('com_crm_ficha',{p_id:Number(b.lead.id)}).then(function(f){if(!f||!f.id)throw new Error('NO_EXISTE');F=f;F.responsable_id=f.responsable?Number(f.responsable.id):null;return b;});
  }).then(function(b){cargarBitacora(b);
    // Dejar la URL estable (?id=) para que recargar no dependa de la reserva.
    try{history.replaceState(null,'',location.pathname+'?id='+Number(b.id)+(D.DEMO?'&demo=1':''));}catch(e){}
  }).catch(function(e){app.innerHTML='<div class="aviso rojo">'+esc(D.mensaje(e))+' <a class="link" href="reuniones.html'+(D.DEMO?'?demo=1':'')+'">Volver a Reuniones</a></div>';});
}
function cargarBitacora(b){
  B=b;VER=b.version;S=JSON.parse(JSON.stringify(b.campos||{}));
  // 23-11: volver lleva a la FICHA del prospecto en el CRM (no al listado de reuniones).
  var vf=document.getElementById('cmVolver');if(vf&&b.lead&&b.lead.id){vf.href='crm.html?lead='+Number(b.lead.id)+(D.DEMO?'&demo=1':'');vf.textContent='← Ficha del prospecto';}N=JSON.parse(JSON.stringify(b.notas||{}));
  EDIT=!!b.puede_editar;reloj.base=b.reloj_seg||0;reloj.seg=reloj.base;
  if(b.guion_version&&b.guion_version!==G.GUION_VERSION&&EDIT)D.toast('Esta bitácora usa el guion '+b.guion_version+': se muestra con el guion vigente y lo que ya no se pregunta queda en «Del guion anterior».');
  // Precarga desde el formulario de la agenda (solo campos vacíos; queda marcada "de la agenda").
  var resp=b.lead&&b.lead.respuestas, emp=b.lead&&b.lead.empresa;
  if(EDIT)S=G.mezclarFicha(S,F);else if(b.resumen)S=G.mezclarFicha(S,b.resumen);
  if(EDIT){var pf=G.precargaFicha(F,S);Object.keys(pf).forEach(function(k){S[k]=pf[k];sucio=true;});
    var pc=G.precarga(resp,emp,S);Object.keys(pc.campos).forEach(function(k){S[k]=pc.campos[k];});PISTAS=pc.pistas;
    if(Object.keys(pc.campos).length)sucio=true;}
  else{var pc2=G.precarga(resp,null,{});PISTAS=pc2.pistas;}
  // ✓ "ya respondió en la agenda": todo valor que coincide con lo que respondió (también tras recargar). Al tocarlo, se quita la marca.
  ORIG=G.deLaAgenda(S,resp,emp);
  // Recuperar cambios que no alcanzaron a guardarse (caché local de ESTA bitácora y de ESTA versión).
  if(EDIT){var c=leerCache();if(c&&c.v===VER&&(JSON.stringify(c.campos)!==JSON.stringify(S)||JSON.stringify(c.notas)!==JSON.stringify(N))){S=c.campos;N=c.notas;sucio=true;ORIG=G.deLaAgenda(S,resp,emp);D.toast('Recuperamos cambios que no alcanzaron a guardarse.');}
    else if(c&&c.v!==VER)borrarCache();}
  if(EDIT){var su=G.sugerir(S,b.lead);Object.keys(su).forEach(function(k){if(S[k]&&S[k]===su[k])AUTO[k]=su[k];});redactar();if(Object.keys(G.cambiosFicha(S,F)).length)sucio=true;}
  pintar();
  if(sucio&&EDIT)programar(400);
  cargarWA();
}
// Redacta solo los textos «auto» que la persona no ha escrito ni borrado. Nunca pisa lo escrito.
function redactar(){
  var su=G.sugerir(S,B&&B.lead);
  Object.keys(su).forEach(function(k){
    if(LIBRE[k])return;if(S[k]&&S[k]!==AUTO[k])return;
    if((S[k]||'')===su[k]){AUTO[k]=su[k];return;}
    if(su[k])S[k]=su[k];else delete S[k];AUTO[k]=su[k];
    var el=document.getElementById('f_'+k);if(el&&el!==document.activeElement){el.value=S[k]||'';actualizarCab(el.closest('.bq'));}
  });
}
function pintarFichaAv(){
  var el=document.getElementById('fichaAv');if(!el)return;var a=G.avanceFicha(S),pe=G.pendientesFicha(S,F);
  el.innerHTML='<b>📇 Ficha comercial '+a.n+'/'+a.t+'</b> '+(a.faltan.length?'<span class="fa-t">Falta:</span> '+a.faltan.slice(0,4).map(function(x){return '<button type="button" class="fa-f" data-ir="'+x.k+'">'+esc(x.l)+'</button>';}).join('')+(a.faltan.length>4?'<span class="fa-t">y '+(a.faltan.length-4)+' más</span>':''):'<span class="fa-ok">✓ completa</span>')
    +(pe.length?' <span class="fa-t">⏸ Sin guardar en la ficha hasta tener:</span> '+pe.map(function(x){return '<button type="button" class="fa-f" data-ir="'+x.k+'">'+esc(x.l)+'</button>';}).join(''):'');
}
function irA(k){var b=null;G.BLOQUES.forEach(function(x){x.campos.forEach(function(c){if(c.k===k)b=x;});});if(!b)return;ABIERTOS[b.id]=true;refrescarBloque(b.id);actualizarBtnTodos();
  var el=app.querySelector('[data-campo="'+k+'"]');if(!el)return;var dt=el.closest('details');if(dt)dt.open=true;el.scrollIntoView({behavior:'smooth',block:'center'});var i=el.querySelector('input,textarea,select,button');if(i)i.focus({preventScroll:true});}
// ── WhatsApp: la bitácora no trae el teléfono; se lee con detalle_prospecto (solo lectura). Si falla, el botón queda deshabilitado. ──
function waHtml(){
  if(!window.ProsWA)return '';
  if(!WA)return '<button type="button" class="wa-btn" disabled aria-disabled="true" title="Buscando el teléfono…">'+ProsWA.icono()+'<span class="wa-lbl">WhatsApp</span></button>';
  return ProsWA.boton(WA)+(window.ProsTel&&B&&B.lead?' '+ProsTel.boton({id:B.lead.id,nombre:WA.nombre,tel:WA.tel},{mini:true}):'');
}
// ✏️ Corregir teléfono (prospectos/telefono.js): tras guardar, WhatsApp usa el número nuevo y se recarga la línea de tiempo si está a la vista.
if(window.ProsTel)ProsTel.configurar({rpc:D.rpc,alGuardar:function(x){
  if(!B||!B.lead||Number(B.lead.id)!==Number(x.id)||!WA)return;
  WA.tel=x.tel;B.lead.tel=x.tel;
  var s=document.getElementById('waSlot');if(s)s.innerHTML=waHtml();
  D.toast('Teléfono corregido. WhatsApp ya usa el número nuevo.');
  if(document.getElementById('tl'))cargarTl();
}});
function cargarWA(){
  var l=B&&B.lead;if(!l||!l.id||!window.ProsWA)return;
  var poner=function(x){WA={nombre:l.nombre,empresa:l.empresa,tel:x};var s=document.getElementById('waSlot');if(s)s.innerHTML=waHtml();};
  if(l.tel!==undefined){poner(l.tel);return;}
  D.rpc('detalle_prospecto',{p_id:Number(l.id)}).then(function(p){poner(p&&p.tel);}).catch(function(){poner('');});
}
// ── Caché local (solo lo no guardado) ──
function kCache(){return 'gestoor.com.bitacora.'+(B&&B.id);}
function leerCache(){try{var x=JSON.parse(localStorage.getItem(kCache())||'null');return x&&typeof x==='object'?x:null;}catch(e){return null;}}
function escribirCache(){try{localStorage.setItem(kCache(),JSON.stringify({v:VER,campos:S,notas:N,ts:Date.now()}));}catch(e){}}
function borrarCache(){try{localStorage.removeItem(kCache());}catch(e){}}

// ── Pintar ──
function pintar(){
  var l=B.lead||{}, r=B.reserva, o=D.origen(l), cerrada=B.estado!=='abierta';
  var h='';
  if(BLOQ)h+='<div class="aviso rojo" id="avConf">⚠️ Esta bitácora se guardó desde otra pestaña o equipo. Para no pisar nada, dejamos de guardar aquí. <button type="button" class="btn sm" onclick="location.reload()">Recargar</button></div>';
  if(cerrada)h+='<div class="aviso lila">🏁 Reunión cerrada el '+esc(D.fechaHora(B.cerrada_at))+' · '+esc(B.resultado==='no_asistio'?'No asistió':'Realizada')+(B.desenlace==='perdido'?' · Perdido':'')+'. La bitácora queda de solo lectura.</div>';
  else if(!EDIT)h+='<div class="aviso cel">👀 Solo lectura: abrir y editar bitácoras es para el responsable, el Master o el equipo Comercial.</div>';
  // Barra fija
  h+='<div class="mr-bar"><span class="av-p" aria-hidden="true">'+esc(D.iniciales(l.nombre))+'</span>'
    +'<div class="quien"><b>'+esc(l.nombre||'Prospecto')+(l.empresa?' · '+esc(l.empresa):'')+'</b><small>'+esc(o.txt)+(o.campana?' · '+esc(o.campana):'')
    +(r?' · '+esc(D.fechaHora(r.inicio)):' · sin reserva')+' · <span class="guardado" id="guardado"></span></small></div>'
    +'<div class="reloj"><div class="t" id="reloj" aria-live="off" title="Reloj de la reunión (30 min)">30:00</div>'
    +(EDIT?'<button class="rbtn" id="btnPlay" type="button" aria-label="Iniciar o pausar el reloj">▶</button><button class="rbtn" id="btnRst" type="button" aria-label="Reiniciar el reloj" title="Reiniciar">↺</button>':'')
    +(r&&r.teams&&!cerrada?'<a class="btn sm" href="'+esc(r.teams)+'" target="_blank" rel="noopener">🎥 Unirme</a>':'')
    +'<span id="waSlot">'+waHtml()+'</span></div>'
    +'<div class="fase" id="fase"></div></div>';
  h+='<div class="mr"><div class="mr-col">';
  if(cerrada&&B.resumen)h+=resumenCierre();   // al cerrar, el resumen va primero
  // Lo que ya nos contó
  var rs=l.respuestas||{}, ch=[];
  if(VENTAS[rs.ventas])ch.push(VENTAS[rs.ventas]);if(TRAB[rs.trabajadores])ch.push(TRAB[rs.trabajadores]);if(CONTAB[rs.contabilidad])ch.push(CONTAB[rs.contabilidad]);
  if(rs.sociedades==='si')ch.push('Más de una sociedad');if(rs.sociedades==='no')ch.push('Una sociedad');if(rs.historicos==='si')ch.push('Atrasos: sí');if(rs.historicos==='nose')ch.push('Atrasos: no sabe');if(rs.rubro)ch.push('Rubro: '+rs.rubro);
  var REC={solo_declara:'Solo declara impuestos',reportes_ocasionales:'Reportes de vez en cuando',balances_reuniones:'Balances y reuniones',info_insuficiente:'Recibe información, pero no le alcanza',lo_llevo_yo:'Lo lleva él/ella',sin_contador:'Sin contador'},
      COM={este_mes:'Comenzar este mes',proximo_mes:'Comenzar el próximo mes',tres_meses_mas:'Comenzar en 3 meses o más',comparando:'Está comparando opciones'},
      DEC={yo:'Decide él/ella',con_socio:'Decide con su socio/a',otra_persona:'Decide otra persona'};
  if(REC[F.recibe_hoy])ch.push('Hoy recibe: '+REC[F.recibe_hoy]);if(COM[F.comenzar])ch.push(COM[F.comenzar]);if(DEC[F.decide])ch.push(DEC[F.decide]);
  var ctx=[o.txt,F.campana,F.anuncio,F.prioridad?'Prioridad '+F.prioridad:null,F.temperatura?(D.TEMP[F.temperatura]||F.temperatura):null].filter(Boolean);
  h+='<div class="card acc c-cel"><div class="h"><span class="ic">📋</span><h2>A · Preparación: lo que marcó en la agenda</h2><small>'+(ch.length?'contexto · no son respuestas de la reunión':'sin formulario de la agenda')+'</small></div>'
    +'<div class="aviso cel" style="margin:0 0 10px">Usa las respuestas del formulario como punto de partida. No las repitas como si fueran respuestas de la reunión. Pide al cliente que te cuente con sus propias palabras.</div>'
    +(ctx.length?'<p class="nd" style="margin:0 0 8px">Origen: '+esc(ctx.join(' · '))+'</p>':'')
    +(ch.length?'<div class="ya">'+ch.map(function(x){return '<span>'+esc(x)+'</span>';}).join('')+'</div>':'<p class="nd" style="margin:0">Este prospecto no llenó el formulario de la agenda: parte por la situación actual.</p>')
    +(rs.dolor?'<p class="dolor"><b>Lo que quiere resolver:</b> “'+esc(rs.dolor)+'”</p>':'')
    +'<div class="meta" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;align-items:center"><span class="estado lila">'+esc(ETAPAS[l.etapa]||l.etapa||'—')+'</span>'
    +(l.semaforo?'<span class="estado gris"><span class="sem '+esc(l.semaforo)+'"></span> Semáforo '+esc(l.semaforo)+'</span>':'')
    +'<span class="resp" style="display:inline-flex;gap:6px;align-items:center;font-size:12px;color:var(--t2)">'+D.avatarResp(l.responsable)+(l.responsable?esc(l.responsable.nombre):'<span class="nd">Sin asignar</span>')+'</span></div></div>';
  // Guion
  var on=G.onb(S);
  h+='<div class="card" id="guion"><div class="gu-cab"><span class="ic c-lil">🗺️</span><h2 style="font:800 16px var(--tit);margin:0;color:var(--t1)">Guion de la reunión</h2>'
    +'<span class="estado gris" id="onbCount" title="Datos que alimentan el onboarding">🧩 '+on.n+'/'+on.t+'</span><span class="cm-esp"></span>'
    +'<button type="button" class="link" id="btnTodos">'+(Object.keys(ABIERTOS).length>=G.BLOQUES.length?'Contraer todo':'Abrir todo')+'</button></div>'
    +'<p class="nd" style="margin:0 0 4px">Método Cierre Invertido · 30 min: Diagnóstico → Espejo → Escalera del Sí → Valor y cierre. Primero escuchar; el plan y el valor se abren cuando el diagnóstico está completo. 🧩 = alimenta el onboarding si acepta.</p>'
    +(EDIT?'<div class="ficha-av" id="fichaAv" role="status"></div>':'')
    +G.BLOQUES.map(function(b,i){return bloqueHTML(b,i);}).join('')
    +extrasHTML()
    +'<div class="campo"><label for="nota_general">🗒️ Nota libre (lo que no calza en el guion) <span class="sin-claves">🔐 No registres claves aquí</span></label><textarea class="inp" id="nota_general" data-nota="general" maxlength="4000" placeholder="Ej.: decide con su socia; le preocupa la fiscalización del año pasado…"'+(EDIT?'':' disabled')+'>'+esc(N.general||'')+'</textarea></div></div>';
  // Cierre
  h+=cerrada?(B.resumen?'':resumenCierre()):(EDIT?cierreHTML():'');
  // Línea de tiempo
  h+='<div class="card acc c-azu"><div class="h"><span class="ic">🕒</span><h2>Línea de tiempo</h2><small>origen · agenda · reuniones · cambios</small></div><div id="tl"><button type="button" class="btn sm" id="btnTl">Ver línea de tiempo</button></div></div>';
  h+='</div>';
  // Brújula
  h+='<aside class="card acc c-lil bru" id="bru" aria-label="Brújula"><div class="h"><span class="ic">🧭</span><h2>Brújula</h2><small>reglas fijas · sin IA</small><button type="button" class="link bru-x" id="bruX">Cerrar ✕</button></div><div id="bruCont"></div></aside>';
  h+='</div><button class="fab" id="fab" type="button" aria-controls="bru">🧭 Brújula <b id="fabN">0</b></button>';
  app.innerHTML=h;
  enlazar();brujula();pintarReloj();pintarGuardado();pintarFichaAv();
  if(cerrada)cargarTl();
}
function bloqueHTML(b,i){
  var av=G.avanceBloque(S,b), ab=!!ABIERTOS[b.id];
  return '<div class="bq'+(ab?' abierto':'')+'" style="--c:'+b.c+'" data-bq="'+b.id+'">'
    +'<button type="button" class="bq-h" aria-expanded="'+ab+'" aria-controls="bqb-'+b.id+'"><span class="ic" style="--c:'+b.c+'">'+b.i+'</span><span class="n">'+esc(b.num||String(i+1))+' · '+(b.grupo?'<span class="gr">'+esc(b.grupo)+':</span> ':'')+esc(b.n)+'<small class="tt">'+esc(b.t||'')+'</small></span>'
    +'<span class="av'+(av.ok?' ok':'')+'">'+(av.ok?'✓ ':'')+av.n+'/'+av.t+'</span><span class="fl" aria-hidden="true">▾</span></button>'
    +'<div class="bq-b" id="bqb-'+b.id+'"'+(ab?'':' hidden')+'>'+cuerpoBloque(b)+'</div></div>';
}
// Compuertas del método: un bloque cerrado muestra por qué y solo su excepción (lo anotado no se borra).
var CANDADO={};
function cuerpoBloque(b){
  var cand=G.bloqueo(S,b);CANDADO[b.id]=cand;
  if(cand)return '<div class="aviso ambar gu-cand">🔒 '+esc(cand)+'</div>'+b.campos.filter(function(c){return c.siempre;}).map(function(c){return campoHTML(c,b.c);}).join('');
  return '<div class="frase" style="--c:'+b.c+'">'+esc(b.f)+'</div>'
    +(b.dyn?'<div class="gu-dyn" id="dyn_'+b.id+'">'+dinamico(b)+'</div>':'')
    +(b.guia?'<ul class="gu-guia">'+b.guia.map(function(g){return '<li>'+esc(g)+'</li>';}).join('')+'</ul>':'')
    +grupos(b).map(function(g){return preguntaHTML(b,g);}).join('')
    +'<div class="campo"><label for="nota_'+b.id+'">Nota del bloque <span class="sin-claves">🔐 No registres claves aquí</span></label><textarea class="inp" id="nota_'+b.id+'" data-nota="'+b.id+'" maxlength="4000" placeholder="Apunte rápido…"'+(EDIT?'':' disabled')+'>'+esc(N[b.id]||'')+'</textarea></div>';
}
// Parte que se arma con lo anotado (Espejo, Valor, Objeciones). Solo muestra: nunca escribe en los campos.
function dinamico(b){
  if(b.dyn==='espejo'){var e=G.espejo(S,B&&B.lead&&B.lead.respuestas);
    var col=function(t,xs,v){return '<div class="esp-col"><h4>'+esc(t)+'</h4>'+(xs.length?'<dl class="resumen-c">'+xs.map(function(x){return '<dt>'+esc(x[0])+'</dt><dd>'+esc(x[1])+'</dd>';}).join('')+'</dl>':'<p class="nd" style="margin:0">'+esc(v)+'</p>')+'</div>';};
    return '<div class="esp-2">'+col('Lo que marcó en la agenda',e.agenda,'No llenó el formulario.')+col('Lo que dijo durante la reunión',e.reunion,'Aún nada: vuelve al Diagnóstico.')+'</div>'
      +'<div class="frase dyn">'+esc(e.frase)+'</div>';}
  if(b.dyn==='valor'){var v=G.guionValor(S);
    return '<div class="frase dyn">'+esc(v.resumen)+'</div><div class="frase dyn">'+esc(v.recomendacion)+'</div><div class="frase dyn">'+esc(v.inversion)+'</div>'
      +'<div class="aviso ambar">🤫 '+esc(v.silencio)+'</div>'
      +'<details class="opc"><summary>Otras opciones (solo si el cliente pregunta o decides presentar una alternativa)</summary><ul class="gu-guia">'+v.otras.map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ul></details>';}
  if(b.dyn==='objecion'){var g=G.guiaObjecion(S);return g.length?'<ul class="gu-guia obj">'+g.map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ul>':'';}
  return '';
}
// Al cambiar un dato: se abren/cierran los bloques con candado y se rehacen las partes dinámicas (sin tocar el campo donde se escribe).
function refrescarMetodo(){
  G.BLOQUES.forEach(function(b){
    var el=app.querySelector('.bq[data-bq="'+b.id+'"]');if(!el)return;
    if(b.gate&&G.bloqueo(S,b)!==CANDADO[b.id]){if(!(document.activeElement&&el.contains(document.activeElement)&&document.activeElement.tagName!=='BUTTON'))refrescarBloque(b.id);return;}
    var d=document.getElementById('dyn_'+b.id);if(d){var h=dinamico(b);if(d.innerHTML!==h)d.innerHTML=h;}
  });
}
// Agrupa los campos por pregunta (q). Los opcionales (opc) van plegados al final de su pregunta.
function grupos(b){var r=[],act=null;b.campos.forEach(function(c){var q=c.q||('_'+c.k);if(!act||act.q!==q){act={q:q,cs:[]};r.push(act);}act.cs.push(c);});return r;}
function preguntaHTML(b,g){
  var cab=null;g.cs.forEach(function(c){if(c.qt&&!cab)cab=c;});
  var base=g.cs.filter(function(c){return !c.opc;}), opc=g.cs.filter(function(c){return c.opc&&G.visible(S,c);});
  var h='';
  if(cab)h+='<div class="preg" style="--c:'+b.c+'"><span class="qn">'+esc(String(cab.q))+'</span><span class="qt">'+esc(cab.qt)+(cab.qa?'<small>'+esc(cab.qa)+'</small>':'')+'</span></div>';
  h+=base.map(function(c){return campoHTML(c,b.c);}).join('');
  if(opc.length){var did=b.id+'_'+g.q, n=opc.filter(function(c){return G.lleno(S,c);}).length, todosOnb=opc.every(function(c){return c.onb;});
    var pl=null;g.cs.forEach(function(c){if(c.pl&&!pl)pl=c.pl;});
    h+='<details class="opc" data-det="'+esc(did)+'"'+(DET[did]?' open':'')+'><summary>'+esc(pl||(todosOnb?'🧩 Datos para el onboarding (opcional)':'➕ Dato (opcional)'))+' · '+n+'/'+opc.length+'</summary>'
      +opc.map(function(c){return campoHTML(c,b.c);}).join('')+'</details>';}
  return '<div class="pq">'+h+'</div>';
}
function extrasHTML(){
  var x=G.extras(S,N);if(!x.campos.length&&!x.notas.length)return '';
  return '<div class="bq abierto legado" style="--c:#8F6F94"><div class="bq-h" style="cursor:default"><span class="ic" style="--c:#8F6F94">📜</span><span class="n">Del guion anterior'+(B&&B.guion_version&&B.guion_version!==G.GUION_VERSION?' ('+esc(B.guion_version)+')':'')+'<small class="tt">solo lectura · se conserva tal cual</small></span></div>'
    +'<div class="bq-b"><dl class="resumen-c">'+x.campos.map(function(c){return '<dt>'+esc(c.l)+'</dt><dd>'+esc(c.v)+'</dd>';}).join('')
    +x.notas.map(function(n){return '<dt>Nota · '+esc(n.n)+'</dt><dd style="white-space:pre-wrap">'+esc(n.v)+'</dd>';}).join('')+'</dl></div></div>';
}
function campoHTML(c,color){
  if(!G.visible(S,c))return '';
  if(c.t==='nota')return '<div class="campo gu-nota" style="--c:'+color+'" data-campo="'+c.k+'">💡 '+esc(c.l)+'</div>';
  var dis=EDIT?'':' disabled', id='f_'+c.k, mx=c.max;
  var lab=(c.onb?'<span class="onb" title="Alimenta el onboarding">🧩</span>':'')+esc(c.l)+(ORIG[c.k]?'<span class="pre" title="Lo respondió en el formulario de la agenda. Puedes corregirlo.">✓ ya respondió en la agenda</span>':'')+(c.auto&&EDIT?'<span class="auto" title="Se redacta sola con lo que marcas. Puedes corregirla.">✨ automático</span>':'')+(PISTAS[c.k]?'<span class="pista">'+esc(PISTAS[c.k])+'</span>':'')+(c.k==='motivo_recomendacion'&&EDIT&&G.pistaMotivo(S)?'<span class="pista" title="Pista de la brújula: escríbelo con su problema, no se copia solo">🧭 '+esc(G.pistaMotivo(S))+'</span>':'');
  var h='<div class="campo" style="--c:'+color+'" data-campo="'+c.k+'">';
  if(c.t==='op'||c.t==='chk'){
    h+='<div class="l" id="l_'+c.k+'">'+lab+'</div><div class="opts" role="group" aria-labelledby="l_'+c.k+'">'+c.o.map(function(o){
      var on=c.t==='chk'?(Array.isArray(S[c.k])&&S[c.k].indexOf(o[0])>=0):S[c.k]===o[0];
      return '<button type="button" class="op'+(on?' on':'')+'" data-k="'+c.k+'" data-t="'+c.t+'" data-o="'+esc(o[0])+'" aria-pressed="'+on+'"'+dis+'>'+(c.t==='chk'?(on?'☑ ':'☐ '):'')+esc(o[1])+'</button>';}).join('')+'</div>';
  }else if(c.t==='area'){
    h+='<label for="'+id+'">'+lab+' <span class="sin-claves">🔐 No registres claves aquí</span></label><textarea class="inp" id="'+id+'" data-k="'+c.k+'" maxlength="'+(mx||2000)+'" placeholder="'+esc(c.ph||'')+'"'+dis+'>'+esc(S[c.k]||'')+'</textarea>';
  }else if(c.t==='num'){
    var cat=c.k==='valor_presentado_uf'?G.valorCatalogo(S):null;
    h+='<label for="'+id+'">'+lab+'</label><div class="num-f"><input class="inp" id="'+id+'" data-k="'+c.k+'" type="number" inputmode="decimal" step="0.01" min="0" max="999.99" value="'+esc(S[c.k]==null?'':S[c.k])+'"'+dis+'>'
      +(cat&&EDIT?'<button type="button" class="btn sm" data-cat="'+cat+'">Usar '+esc(String(cat).replace('.',','))+' UF'+(S.plan==='estrategico'?' (desde)':'')+'</button>':'')+'</div>';
  }else if(c.t==='resp'){
    var us=(F.responsables_posibles||[]).slice();if(F.responsable&&!us.some(function(u){return Number(u.id)===Number(F.responsable.id);}))us.unshift(F.responsable);
    if(!EDIT)return '';
    h+='<label for="'+id+'">'+lab+'</label><select class="inp" id="'+id+'" data-k="'+c.k+'">'+(S[c.k]?'':'<option value="">— elegir —</option>')+us.map(function(u){return '<option value="'+Number(u.id)+'"'+(String(S[c.k])===String(u.id)?' selected':'')+'>'+esc(u.nombre)+'</option>';}).join('')+'</select>';
  }else{
    h+='<label for="'+id+'">'+lab+'</label><input class="inp" id="'+id+'" data-k="'+c.k+'" maxlength="'+(mx||200)+'" autocomplete="off" placeholder="'+esc(c.ph||'')+'" value="'+esc(S[c.k]||'')+'"'+dis+'>';
  }
  return h+'</div>';
}
function cierreHTML(){
  return '<div class="card acc c-ver" id="cierre"><div class="h"><span class="ic">🏁</span><h2>Cerrar reunión</h2><small>un solo cierre: guion, reunión y ficha del prospecto</small></div>'
    +'<p class="nd" style="margin:0 0 10px">Eliges qué pasó y te pedimos solo lo que falte. Los seguimientos se activan solos.</p>'
    +'<div class="msg err" id="cMsg" role="status"></div><div class="cerrar-r"><button class="btn v xl" type="button" id="btnCerrar">🏁 Cerrar reunión</button></div></div>';
}
function resumenCierre(){
  if(B.resumen){var fs=G.resumen(B.resumen),u=fs.length&&fs[fs.length-1][0]==='Próximo paso'?fs.pop():null;
    return '<div class="card acc c-ver"><div class="h"><span class="ic">🏁</span><h2>Resumen comercial</h2><small>'+esc(D.fechaHora(B.cerrada_at))+' · '+Math.round((B.duracion_seg||0)/60)+' min</small></div>'
      +(u?'<div class="aviso lila" style="margin-bottom:12px"><b>➜ Próximo paso:</b> '+esc(u[1])+'</div>':'')
      +(ComCRM2.activa(B.resumen.resultado)?'<p class="nd" style="margin:0 0 12px">⏭️ '+esc(ComCRM2.activa(B.resumen.resultado))+'</p>':'')
      +'<dl class="resumen-c">'+fs.map(function(x){return '<dt>'+esc(x[0])+'</dt><dd>'+esc(x[1])+'</dd>';}).join('')+'</dl>'
      +'<div class="cerrar-r"><button type="button" class="btn sm" id="btnCopiar">📋 Copiar resumen</button><a class="btn sm" href="crm.html?lead='+Number(B.lead.id)+(D.DEMO?'&demo=1':'')+'">Ver ficha y tareas</a></div></div>';}
  var mot=null;G.MOTIVOS.forEach(function(m){if(m[0]===B.motivo_perdida)mot=m[1];});
  return '<div class="card acc c-ver"><div class="h"><span class="ic">🏁</span><h2>Cierre</h2><small>'+esc(D.fechaHora(B.cerrada_at))+'</small></div><dl class="resumen-c">'
    +'<dt>Resultado</dt><dd>'+(B.resultado==='no_asistio'?'🚫 No asistió':'✅ Se realizó')+'</dd>'
    +'<dt>Temperatura</dt><dd>'+esc(D.TEMP[B.temperatura]||'No disponible')+'</dd>'
    +(B.desenlace==='perdido'?'<dt>Desenlace</dt><dd>❌ Perdido · '+esc(mot||B.motivo_perdida)+'</dd>':'<dt>Próximo paso</dt><dd>'+esc(B.proxima_accion||'—')+(B.proxima_fecha?' · '+esc(D.diaLargo(B.proxima_fecha)):'')+'</dd>')
    +'<dt>Duración</dt><dd>'+Math.round((B.duracion_seg||0)/60)+' min</dd></dl></div>';
}

// ── Eventos ──
function enlazar(){
  app.querySelectorAll('.bq[data-bq] > .bq-h').forEach(function(bt){bt.onclick=function(){var id=bt.parentNode.getAttribute('data-bq');if(ABIERTOS[id])delete ABIERTOS[id];else ABIERTOS[id]=true;refrescarBloque(id);actualizarBtnTodos();};});
  var bt=document.getElementById('btnTodos');if(bt)bt.onclick=function(){var todos=Object.keys(ABIERTOS).length>=G.BLOQUES.length;ABIERTOS={};if(!todos)G.BLOQUES.forEach(function(b){ABIERTOS[b.id]=true;});G.BLOQUES.forEach(function(b){refrescarBloque(b.id);});actualizarBtnTodos();};
  if(app._deleg)return enlazarResto();
  app._deleg=true;
  app.addEventListener('click',function(e){
    var b=e.target.closest('.op[data-k]');
    if(b&&EDIT&&!BLOQ){var k=b.getAttribute('data-k'),o=b.getAttribute('data-o');
      if(b.getAttribute('data-t')==='chk'){var a=Array.isArray(S[k])?S[k].slice():[];var i=a.indexOf(o);
        if(i>=0)a.splice(i,1);else{a.push(o);if(o==='ninguno'||o==='ninguna')a=[o];else a=a.filter(function(x){return x!=='ninguno'&&x!=='ninguna';});}
        if(a.length)S[k]=a;else delete S[k];}
      else{if(S[k]===o)delete S[k];else S[k]=o;}
      delete ORIG[k];redactar();
      var bq=b.closest('.bq');refrescarBloque(bq.getAttribute('data-bq'));cambio();return;}
    var ct=e.target.closest('[data-cat]');if(ct&&EDIT&&!BLOQ){S.valor_presentado_uf=ct.getAttribute('data-cat');refrescarBloque('val');cambio();return;}
    var ir=e.target.closest('[data-ir]');if(ir)irA(ir.getAttribute('data-ir'));
  });
  app.addEventListener('toggle',function(e){var d=e.target;if(d&&d.matches&&d.matches('details[data-det]')){var id=d.getAttribute('data-det');if(d.open)DET[id]=true;else delete DET[id];}},true);
  app.addEventListener('input',function(e){
    var t=e.target;if(!EDIT||BLOQ)return;
    if(t.hasAttribute('data-k')){var k=t.getAttribute('data-k');if(t.value.trim())S[k]=t.value;else delete S[k];delete ORIG[k];if(k in G.sugerir({}))LIBRE[k]=true;actualizarCab(t.closest('.bq'));cambio();}
    else if(t.hasAttribute('data-nota')){var n=t.getAttribute('data-nota');if(t.value.trim())N[n]=t.value;else delete N[n];cambio();}
  });
  enlazarResto();
}
function enlazarResto(){
  var bp=document.getElementById('btnPlay');if(bp)bp.onclick=function(){if(reloj.corre)pausar();else iniciar();};
  if(bp&&reloj.corre){bp.textContent='⏸';bp.setAttribute('aria-label','Pausar el reloj');}
  var br=document.getElementById('btnRst');if(br)br.onclick=function(){if(!confirm('¿Reiniciar el reloj a 30:00?'))return;pausar();reloj.base=0;reloj.seg=0;pintarReloj();cambio();};
  var fab=document.getElementById('fab'),bru=document.getElementById('bru');
  fab.onclick=function(){bru.classList.add('on');};document.getElementById('bruX').onclick=function(){bru.classList.remove('on');};
  var btl=document.getElementById('btnTl');if(btl)btl.onclick=cargarTl;
  var bc=document.getElementById('btnCerrar');if(bc)bc.onclick=cerrar;
  var cp=document.getElementById('btnCopiar');if(cp)cp.onclick=function(){
    var t=[(B.lead.nombre||'')+(B.lead.empresa?' · '+B.lead.empresa:'')].concat(G.resumen(B.resumen).map(function(x){return x[0]+': '+x[1];})).join('\n');
    navigator.clipboard.writeText(t).then(function(){D.toast('Resumen copiado.');},function(){D.toast('No se pudo copiar. Selecciona el texto y cópialo.');});};
}
function refrescarBloque(id){
  var b=null,i=0;G.BLOQUES.forEach(function(x,j){if(x.id===id){b=x;i=j;}});if(!b)return;
  var el=app.querySelector('.bq[data-bq="'+id+'"]');if(!el)return;
  var foco=document.activeElement&&el.contains(document.activeElement)?document.activeElement.getAttribute('data-o'):null;
  var tmp=document.createElement('div');tmp.innerHTML=bloqueHTML(b,i);el.replaceWith(tmp.firstChild);
  if(foco){var nb=app.querySelector('.bq[data-bq="'+id+'"] .op[data-o="'+foco.replace(/"/g,'')+'"]');if(nb)nb.focus();}
  var nh=app.querySelector('.bq[data-bq="'+id+'"] .bq-h');nh.onclick=function(){if(ABIERTOS[id])delete ABIERTOS[id];else ABIERTOS[id]=true;refrescarBloque(id);actualizarBtnTodos();};
}
function actualizarCab(bqEl){if(!bqEl)return;var id=bqEl.getAttribute('data-bq'),b=null;G.BLOQUES.forEach(function(x){if(x.id===id)b=x;});var av=G.avanceBloque(S,b),s=bqEl.querySelector('.bq-h .av');s.className='av'+(av.ok?' ok':'');s.textContent=(av.ok?'✓ ':'')+av.n+'/'+av.t;}
function actualizarBtnTodos(){var bt=document.getElementById('btnTodos');if(bt)bt.textContent=Object.keys(ABIERTOS).length>=G.BLOQUES.length?'Contraer todo':'Abrir todo';}
function cambio(){var on=G.onb(S),oc=document.getElementById('onbCount');if(oc)oc.textContent='🧩 '+on.n+'/'+on.t;brujula();redactar();refrescarMetodo();pintarFichaAv();marcarSucio();}

// ── Brújula ──
function minuto(){return Math.floor(reloj.seg/60);}
function brujula(){
  var x=G.brujula(S,minuto()), el=document.getElementById('bruCont');if(!el)return;
  var col={cumplimiento:'linear-gradient(90deg,#3FAF7E,#5FCF9C)',pro:'linear-gradient(90deg,#9E5CA0,#E39BE5)',estrategico:'linear-gradient(90deg,#C99A35,#FFC85A)'};
  var h=x.planes.map(function(p){return '<div class="plan"><span>'+esc(p.l)+'</span><div class="b"><i style="width:'+p.pct+'%;background:'+col[p.k]+'"></i></div><b>'+p.pct+'%</b></div>';}).join('');
  h+='<div class="gana">Calza mejor: <strong>'+esc(x.gana.l)+'</strong> · '+esc(x.gana.precio)+(x.laboral_uf>0?' + Gestión Laboral '+esc(x.laboral_uf.toLocaleString('es-CL',{minimumFractionDigits:2,maximumFractionDigits:2}))+' UF':'')
    +'<br><span class="t2" style="font-size:12px">Porque: '+(x.gana.why.length?esc(x.gana.why.join(', ')):'aún faltan datos')+'.</span></div>';
  if(x.basta)h+='<div class="basta">💚 Si con cumplir le basta, recomienda Cumplimiento: genera confianza.</div>';
  h+='<h4>❓ Te falta preguntar</h4><ul>'+(x.falta.length?x.falta.slice(0,6).map(function(f){return '<li style="--c:'+f[0]+'">'+esc(f[1])+'</li>';}).join('')+(x.falta.length>6?'<li style="--c:#8F6F94">… y '+(x.falta.length-6)+' más</li>':''):'<li class="vacio">✓ Tienes lo esencial para prescribir.</li>')+'</ul>';
  h+='<h4>⚠️ Alertas</h4><ul>'+(x.alertas.length?x.alertas.map(function(a){return '<li style="--c:'+a[0]+'">'+esc(a[1])+'</li>';}).join(''):'<li class="vacio">Sin alertas por ahora.</li>')+'</ul>';
  h+='<p class="nd" style="margin:10px 0 0;font-size:11.5px">Precios de referencia del catálogo de Gestoor. La brújula orienta; la propuesta se arma después.</p>';
  el.innerHTML=h;var fn=document.getElementById('fabN');if(fn)fn.textContent=x.alertas.length+x.falta.length;
}

// ── Reloj (30 min: verde → ámbar a los 22 → rojo a los 28) ──
function iniciar(){reloj.corre=true;reloj.t0=Date.now();reloj.int=setInterval(tic,1000);var b=document.getElementById('btnPlay');if(b){b.textContent='⏸';b.setAttribute('aria-label','Pausar el reloj');}}
function pausar(){if(reloj.corre){reloj.base=reloj.seg;}reloj.corre=false;clearInterval(reloj.int);var b=document.getElementById('btnPlay');if(b){b.textContent='▶';b.setAttribute('aria-label','Iniciar el reloj');}}
function tic(){var antes=minuto();reloj.seg=Math.min(14400,reloj.base+Math.floor((Date.now()-reloj.t0)/1000));pintarReloj();if(minuto()!==antes){brujula();if(EDIT&&!BLOQ)marcarSucio(true);}}
function pintarReloj(){
  var el=document.getElementById('reloj');if(!el)return;var rest=1800-reloj.seg,neg=rest<0,a=Math.abs(rest);
  el.textContent=(neg?'+':'')+String(Math.floor(a/60)).padStart(2,'0')+':'+String(a%60).padStart(2,'0');
  var m=reloj.seg/60;el.className='t'+(m>=28?' roj':m>=22?' amb':'');
  var f=document.getElementById('fase');if(f){var i=G.fase(Math.floor(m));f.innerHTML=G.FASES.map(function(n,j){return '<span class="'+(j===i?'on':j<i?'ok':'')+'">'+(j<i?'✓ ':'')+esc(n)+'</span>';}).join('');}
}

// ── Autoguardado ──
function marcarSucio(soloReloj){sucio=true;if(!soloReloj)escribirCache();pintarGuardado();programar(soloReloj?200:1200);}
function programar(ms){clearTimeout(tGuardar);tGuardar=setTimeout(guardar,ms);}
function guardar(){
  if(!EDIT||BLOQ||cerrando||!sucio)return;
  if(guardando){programar(800);return;}
  guardando=true;var foto=JSON.stringify([S,N,reloj.seg]),df=G.cambiosFicha(S,F);pintarGuardado();
  D.rpc('com_guion_guardar',{p_id:B.id,p_version:VER,p_campos:G.camposBitacora(S),p_notas:N,p_reloj_seg:reloj.seg,p_ficha:df}).then(function(r){
    Object.keys(df).forEach(function(k){F[k]=df[k];});
    guardando=false;reintento=0;VER=r.version;ultimoOk=new Date();
    if(JSON.stringify([S,N,reloj.seg])===foto){sucio=false;borrarCache();}else{escribirCache();programar(600);}
    pintarGuardado();
  }).catch(function(e){
    guardando=false;
    if(/VERSION_CONFLICTO/.test(e.message)){BLOQ=true;escribirCache();pintarGuardado();pintar();return;}
    if(/BITACORA_CERRADA|SIN_PERMISO|NO_EXISTE|NO_SESSION/.test(e.message)){BLOQ=true;pintarGuardado(D.mensaje(e));return;}
    if(/CLAVE_PROHIBIDA|SII_SOLO|CAMPO|NOTA/.test(e.message)){pintarGuardado(D.mensaje(e));D.toast('🔐 '+D.mensaje(e));return;}
    // Un dato de la ficha que la base no acepta: se avisa y se vuelve a lo guardado (lo demás se sigue guardando).
    if(/DATO_OBLIGATORIO|SIN_PERMISO_REASIGNAR|RESPONSABLE|VALOR_INVALIDO|DATOS_INVALIDOS|TEXTO_MUY_LARGO|PLAN_INVALIDO|TEMPERATURA_INVALIDA/.test(e.message)){
      var men=ComCRM2.mensaje(e);G.camposFicha().forEach(function(c){if(!(c.ficha in df))return;if(/DATO_OBLIGATORIO/.test(e.message)&&df[c.ficha]!==null)return;
        var m=G.mezclarFicha({},F);if(m[c.k]!=null)S[c.k]=m[c.k];else delete S[c.k];LIBRE[c.k]=true;});
      G.BLOQUES.forEach(function(x){refrescarBloque(x.id);});pintarFichaAv();pintarGuardado(men);D.toast('⚠️ '+men);programar(1500);return;}
    reintento=Math.min(reintento+1,6);pintarGuardado('Sin conexión · reintentando');programar(2000*reintento);
  });
}
function pintarGuardado(err){
  var g=document.getElementById('guardado');if(!g)return;
  if(B&&B.estado!=='abierta'){g.className='guardado ok';g.textContent='✓ cerrada';return;}
  if(!EDIT){g.className='guardado';g.textContent='solo lectura';return;}
  if(BLOQ){g.className='guardado err';g.textContent=err||'⚠ no se guarda (otra pestaña)';return;}
  if(err){g.className='guardado err';g.textContent='⚠ '+err;return;}
  if(guardando||sucio){g.className='guardado pend';g.textContent='guardando…';return;}
  g.className='guardado ok';g.textContent='✓ guardado'+(ultimoOk?' '+D.hora(ultimoOk.toISOString()):'');
}
window.addEventListener('beforeunload',function(e){if(EDIT&&sucio&&!BLOQ){escribirCache();e.preventDefault();e.returnValue='';}});
document.addEventListener('visibilitychange',function(){if(document.hidden&&sucio)guardar();});
window.addEventListener('online',function(){if(sucio)programar(300);});

// ── Cerrar ──
var cerrando=false;
function cerrar(){
  if(!EDIT||BLOQ||!window.ComCRM2)return;
  var malo=G.camposFicha().filter(function(c){return c.t==='num'&&G.numeroMalo(c,S[c.k]);})[0];
  if(malo){document.getElementById('cMsg').textContent='Revisa «'+malo.l+'»: debe ser un número en UF.';irA(malo.k);return;}
  // Mismos datos de la ficha, con lo anotado hasta este segundo.
  var f=JSON.parse(JSON.stringify(F)),d=G.cambiosFicha(S,F);Object.keys(d).forEach(function(k){f[k]=d[k];});
  ComCRM2.cerrarGuion({guion:true,p:{id:B.lead.id,nombre:B.lead.nombre,empresa:B.lead.empresa,etapa:F.etapa},notas:N.general||'',guardar:enviarCierre,
    alGuardar:function(b){B=b;VER=b.version;EDIT=false;sucio=false;borrarCache();cargarBitacora(b);window.scrollTo({top:0,behavior:'smooth'});}},f);
}
function enviarCierre(R,d){
  clearTimeout(tGuardar);
  if(guardando)return new Promise(function(ok){setTimeout(ok,300);}).then(function(){return enviarCierre(R,d);});
  cerrando=true;pausar();
  // Lo que se completó en el cierre también queda en el guion (y por lo tanto en la ficha).
  ['plan','valor_presentado_uf','objecion','decide_nombre','temperatura','problema','motivo_recomendacion','falta_decidir','renta_uf','adicionales','senal_caliente'].forEach(function(k){if(d[k]!=null&&d[k]!=='')S[k]=String(d[k]);});
  var datos={};['notas','accion','fecha','servicio','motivo','propuesta_enviada_el','propuesta_vigencia','valor_vendido_uf','fecha_inicio','fecha_cierre','canal_proximo','falta_decidir','reactivar_fecha','reactivar_motivo'].forEach(function(k){if(d[k]!=null&&d[k]!=='')datos[k]=d[k];});
  return D.rpc('com_guion_cerrar',{p_id:B.id,p_version:VER,p_campos:G.camposBitacora(S),p_notas:N,p_reloj_seg:reloj.seg,p_ficha:G.cambiosFicha(S,F),p_resultado:R,p_datos:datos,p_brujula:G.brujula(S,minuto()).foto})
    .then(function(x){cerrando=false;return x;},function(e){cerrando=false;if(/VERSION_CONFLICTO/.test(e.message)){BLOQ=true;pintar();}else marcarSucio();throw e;});
}

// ── Línea de tiempo ──
function cargarTl(){
  var el=document.getElementById('tl');if(!el)return;el.innerHTML='<span class="cm-spin"></span>';
  D.rpc('com_linea_tiempo',{p_lead_id:B.lead.id}).then(function(evs){el.innerHTML=tlHTML(evs||[]);}).catch(function(e){el.innerHTML='<div class="aviso rojo">'+esc(D.mensaje(e))+'</div>';});
}
function tlHTML(evs){
  if(!evs.length)return '<p class="nd">Sin movimientos todavía.</p>';
  var mot={};G.MOTIVOS.forEach(function(m){mot[m[0]]=m[1];});
  return '<div class="tl">'+evs.map(function(e){
    var d=e.detalle||{},c='#C77BC9',t='';
    if(e.tipo==='origen'){c='#7FA6FF';t='<b>📣 Llegó</b> · '+esc(D.origen(e).txt)+(e.campana?' · '+esc(e.campana):'')+(e.formulario?' · respondió el formulario':'')+(e.consentimiento?' · consentimiento registrado':'');}
    else if(e.tipo==='reserva_agendada'){c='#5CC8FF';t='<b>📅 Agendó</b> la reunión del '+esc(D.fechaHora(e.inicio))+' · '+esc((D.ESTADO_RES[e.estado]||[e.estado])[0]);}
    else if(e.tipo==='correo_agenda'){c='#FFC85A';t='<b>📧 '+esc(PASOS[e.paso]||e.paso)+'</b> enviado por la agenda';}
    else if(e.tipo==='lead_manual'){c='#E39BE5';t='<b>📞 Prospecto creado</b> sin reserva (llamada o WhatsApp)';}
    else if(e.tipo==='responsable_tomado'){c='#E39BE5';t='<b>🙋 '+esc(e.actor||'Alguien')+'</b> tomó el prospecto';}
    else if(e.tipo==='bitacora_abierta'){c='#5FCF9C';t='<b>📝 Bitácora abierta</b>'+(e.actor?' por '+esc(e.actor):'');}
    else if(e.tipo==='bitacora_cerrada'){c='#5FCF9C';t='<b>🏁 Reunión cerrada</b> · '+(d.resultado==='no_asistio'?'no asistió':'realizada')+(d.temperatura?' · '+esc(D.TEMP[d.temperatura]||d.temperatura):'')+(d.duracion_seg?' · '+Math.round(d.duracion_seg/60)+' min':'');}
    else if(e.tipo==='reserva'){c='#5CC8FF';t='<b>📅 Reserva</b> marcada “'+esc((D.ESTADO_RES[d.estado]||[d.estado])[0])+'”';}
    else if(e.tipo==='etapa'){c='#C77BC9';t='<b>➡️ Etapa</b> '+esc(ETAPAS[d.de]||d.de||'—')+' → '+esc(ETAPAS[d.a]||d.a);}
    else if(e.tipo==='tel_corregido'){c='#FFC85A';t='<b>✏️ Teléfono corregido</b>'+(e.actor?' por '+esc(e.actor):'')+(d.tel_fin?' · termina en '+esc(d.tel_fin):'')
      +' · '+esc(d.origen_declarado_prospecto?'origen declarado: lo informó el prospecto':'solo formato')+(d.motivo?' · '+esc(d.motivo):'');}
    else if(e.tipo==='perdido'){c='#E07A6E';t='<b>❌ Perdido</b> · '+esc(mot[d.motivo]||d.motivo);}
    else t='<b>'+esc(e.tipo)+'</b>';
    return '<div class="ev" style="--c:'+c+'"><small>'+esc(D.fechaHora(e.t))+'</small><p>'+t+'</p></div>';}).join('')+'</div>';
}

D.alListo(abrir);
})();
