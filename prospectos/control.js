/* ============================================================
   prospectos/control.js — CRM-V2 · Vista de control (Fase 6) y listas de revisión (Fase 7). Encargo 27-12.
   Datos: com_crm_control (contadores, conversión por campaña y anuncio) y com_crm_revision (listas). Solo lectura,
   salvo las correcciones que el usuario hace fila por fila con el cierre único (com_reunion_cerrar) o «Editar datos»
   (com_crm_editar). Nada se borra, se une ni se cierra solo; no se envía nada a prospectos. Todo texto de la base pasa por esc().
   ============================================================ */
(function(root){
'use strict';
var D=root.ComDatos, C=root.ComCRM2, app=document.getElementById('c2App');
if(!D||!C||!app)return;
var esc=D.esc, dm=D.DEMO?'&demo=1':'', K=null, LISTA=null, FILAS=null, RESP=null;
if(D.DEMO){document.documentElement.classList.remove('auth-pending');var dmo=document.getElementById('cmDemo');if(dmo)dmo.hidden=false;var v=document.getElementById('c2Volver');if(v)v.href='crm.html?demo=1';}
var LISTAS=[['reuniones_pasadas','📅 Reuniones pasadas sin resultado'],['tareas_vencidas','⏰ Tareas vencidas'],['sin_tarea','📭 Abiertos sin tarea'],
  ['sin_responsable','👤 Sin responsable'],['propuestas','📄 Propuestas'],['ganados_incompletos','🎉 Ganados incompletos'],['duplicados','👥 Posibles duplicados'],
  ['diagnostico_incompleto','🔎 No quiso responder (revisar)'],['reactivar','🔁 Reactivar (fecha cercana)'],['cancelados_agendados','🚫 Cancelaron y siguen «agendado»'],['ganados_sin_onboarding','🧩 Ganados: revisar Onboarding']];
try{var q=new URLSearchParams(location.search).get('lista');if(LISTAS.some(function(x){return x[0]===q;}))LISTA=q;}catch(e){}

function n(x){return Number(x||0);}
function t(num,txt,lista,clase){return '<a class="c2-t'+(clase?' '+clase:'')+'" href="#" data-lista="'+(lista||'')+'"><b>'+num+'</b>'+esc(txt)+'</a>';}
function tablero(){
  var k=K||{}, mal=function(x){return n(x)?'mal':'';};
  var h='<div class="c2-h">Hoy</div><div class="c2-tablero">'
    +t(n(k.reuniones_hoy),'Reuniones de hoy','',  '')
    +t(n(k.seguimientos_hoy),'Seguimientos de hoy','','')
    +t(n(k.tareas_vencidas),'Tareas vencidas','tareas_vencidas',mal(k.tareas_vencidas))
    +t(n(k.reuniones_sin_resultado),'Reuniones sin resultado','reuniones_pasadas',mal(k.reuniones_sin_resultado))+'</div>'
    +'<div class="c2-h">Datos que faltan</div><div class="c2-tablero">'
    +t(n(k.sin_responsable),'Sin responsable','sin_responsable',mal(k.sin_responsable))
    +t(n(k.sin_proximo_paso),'Sin próximo paso','sin_tarea',mal(k.sin_proximo_paso))
    +t(n(k.sin_tarea),'Abiertos sin tarea','sin_tarea',mal(k.sin_tarea))
    +t(n(k.sin_fecha),'Sin fecha de seguimiento','sin_tarea',mal(k.sin_fecha))
    +t(n(k.ganados_sin_valor),'Ganados sin plan o valor','ganados_incompletos',mal(k.ganados_sin_valor))+'</div>'
    +'<div class="c2-h">Propuestas</div><div class="c2-tablero">'
    +t(n(k.propuestas_abiertas),'Propuestas abiertas','propuestas','')
    +t(n(k.propuestas_vencidas),'Propuestas vencidas','propuestas',mal(k.propuestas_vencidas))
    +t(n(k.propuestas_sin_vigencia),'Propuestas sin vigencia','propuestas',mal(k.propuestas_sin_vigencia))+'</div>'
    +'<div class="c2-h">Este mes</div><div class="c2-tablero">'
    +t(n(k.ganadas_mes),'Ganadas','', 'bien')+t(n(k.perdidas_mes),'Perdidas','','')
    +t(esc(C.uf(Number(k.valor_vendido_mes_uf||0))),'Valor mensual vendido','','bien')+'</div>';
  function tabla(lista,cols){if(!lista||!lista.length)return '<p class="nd">Sin datos todavía.</p>';
    return '<div class="c2-scroll"><table class="c2-tabla"><thead><tr>'+cols.map(function(c){return '<th>'+esc(c[1])+'</th>';}).join('')+'</tr></thead><tbody>'
      +lista.map(function(r){return '<tr>'+cols.map(function(c){var v=r[c[0]];return '<td'+(c[2]?' class="n"':'')+'>'+esc(c[3]?c[3](v):v==null?'—':v)+'</td>';}).join('')+'</tr>';}).join('')+'</tbody></table></div>';}
  h+='<div class="c2-h">Conversión por campaña</div>'+tabla(k.por_campana,[['campana','Campaña'],['prospectos','Llegaron',1],['con_reunion','Agendaron',1],['reunion_realizada','Asistieron',1],
      ['propuesta','Con propuesta',1],['ganados','Ganados',1],['valor_vendido_uf','Vendido',1,function(v){return C.uf(Number(v||0));}]])
    +'<div class="c2-h">Conversión por anuncio</div>'+tabla(k.por_anuncio,[['anuncio','Anuncio'],['campana','Campaña'],['prospectos','Llegaron',1],['con_reunion','Agendaron',1],['ganados','Ganados',1]])
    +'<p class="crm-nota">«sin dato» = el prospecto llegó sin la marca de campaña o de anuncio en el enlace (no se inventa).</p>';
  return h;
}
function revision(){
  var h='<div class="c2-listas" role="tablist">'+LISTAS.map(function(x){return '<button type="button" role="tab" aria-selected="'+(LISTA===x[0])+'" class="'+(LISTA===x[0]?'on':'')+'" data-l="'+x[0]+'">'+esc(x[1])+'</button>';}).join('')+'</div>';
  if(!LISTA)return h+'<p class="crm-nota">Elige una lista para revisarla y corregirla fila por fila.</p>';
  if(FILAS===null)return h+'<div class="aviso lila"><span class="cm-spin"></span>Cargando…</div>';
  if(!FILAS.length)return h+'<div class="aviso verde">✅ Nada pendiente en esta lista.</div>';
  if(LISTA==='duplicados')return h+'<p class="crm-nota">Solo se listan: nadie se une ni se borra solo. Abre cada uno y decide (por ejemplo, marcar el repetido como Perdido · Otro con una nota).</p>'
    +FILAS.map(function(g){return '<div class="crm-bloq"><h4>Mismo '+esc(g.por==='correo'?'correo':g.por==='telefono'?'teléfono':'nombre de empresa')+'</h4><div class="c2-scroll"><table class="c2-tabla"><tbody>'
      +(g.prospectos||[]).map(function(p){return '<tr><td><b>'+esc(p.nombre||'Prospecto')+'</b><br><span class="nd">'+esc(p.empresa||'Empresa no informada')+'</span></td><td>'+esc(p.etapa_nombre||C.nombre(p.etapa))+'</td><td>'+esc(p.email||'')+'<br>'+esc(p.tel||'')
        +'</td><td>'+esc(C.fecha(String(p.creado||'').slice(0,10)))+'</td><td>'+esc(p.responsable||'Sin responsable')+'</td><td><a class="btn sm" href="crm.html?lead='+Number(p.id)+dm+'">Abrir</a></td></tr>';}).join('')
      +'</tbody></table></div></div>';}).join('');
  var cols='<th>Prospecto</th><th>Etapa</th><th>Responsable</th><th>Detalle</th><th></th>';
  return h+'<p class="crm-nota">'+FILAS.length+(FILAS.length>=500?'+ (se muestran los primeros 500)':'')+' en esta lista.</p><div class="c2-scroll"><table class="c2-tabla"><thead><tr>'+cols+'</tr></thead><tbody>'
    +FILAS.map(function(r,i){return '<tr><td><b>'+esc(r.nombre||'Prospecto')+'</b><br><span class="nd">'+esc(r.empresa||'Empresa no informada')+'</span></td><td>'+esc(r.etapa_nombre||C.nombre(r.etapa))+'</td>'
      +'<td>'+(r.responsable?esc(r.responsable.nombre):'<span class="nd">Sin asignar</span>')+'</td><td>'+detalle(r)+'</td><td>'+accion(r,i)+'</td></tr>';}).join('')+'</tbody></table></div>';
}
function detalle(r){
  if(LISTA==='reuniones_pasadas'&&r.reunion)return 'Reunión del '+esc(C.fecha(D.ymd?D.ymd(r.reunion.inicio):String(r.reunion.inicio).slice(0,10)))
    ;
  if(LISTA==='tareas_vencidas'&&r.tarea)return esc(r.tarea.titulo)+'<br><span class="crm-chip atr">Era para el '+esc(C.fecha(r.tarea.vence_el))+' · '+Number(r.tarea.dias_atraso)+' días de atraso</span>';
  if(LISTA==='propuestas')return 'Plan: '+esc(r.plan||'—')+' · '+esc(C.uf(r.valor_presentado_uf))+'<br>Vigencia: '+(r.propuesta_vigencia?esc(C.fecha(r.propuesta_vigencia)):'<span class="crm-chip atr">sin vigencia</span>');
  if(LISTA==='ganados_incompletos')return ['Plan: '+(r.plan||'falta'),'Valor: '+(r.valor_vendido_uf!=null?C.uf(r.valor_vendido_uf):'falta'),'Cierre: '+(r.fecha_cierre?C.fecha(r.fecha_cierre):'falta')].map(esc).join('<br>')
    +(r.onboarding?'<br><span class="nd">Onboarding: '+esc(r.onboarding)+'</span>':'');
  if(LISTA==='diagnostico_incompleto'){var NR={situacion:'Situación',problema:'Problema',consecuencia:'Consecuencia',objetivo:'Objetivo',espera_contador:'Qué espera del contador'};
    return 'No quiso responder: <b>'+esc((r.diag_sin_respuesta||[]).map(function(k){return NR[k]||k;}).join(', '))+'</b>'+(r.problema?'<br>Problema: '+esc(r.problema):'')
      +'<br><span class="nd">Retómalo en el próximo contacto y anótalo en «Editar datos».</span>';}
  if(LISTA==='reactivar')return 'Retomar el '+(r.reactivar_fecha?esc(C.fecha(r.reactivar_fecha)):'—')+(r.reactivar_motivo?'<br>'+esc(r.reactivar_motivo):'');
  if(LISTA==='cancelados_agendados')return '<span class="nd">Canceló y no tiene otra reunión. Decide si recuperarlo (con dos horarios reales) o «Reactivar en fecha».</span>';
  if(LISTA==='ganados_sin_onboarding')return 'Plan: '+esc(r.plan||'falta')+' · '+(r.valor_vendido_uf!=null?esc(C.uf(r.valor_vendido_uf)):'valor falta')+'<br><span class="nd">Onboarding: '+esc(r.onboarding||'sin registro')+'</span>';
  if(r.proxima_accion||r.proxima_fecha)return esc((r.proxima_accion||'Próxima acción')+(r.proxima_fecha?' · '+C.fecha(r.proxima_fecha):''));
  return '<span class="nd">Sin próximo paso</span>';
}
function accion(r,i){
  var abrir='<a class="btn sm" href="crm.html?lead='+Number(r.id)+dm+'">Abrir</a>';
  if(LISTA==='reuniones_pasadas')return '<button type="button" class="btn p sm" data-cerrar="'+i+'">✅ Cerrar reunión</button> '+abrir;
  if(LISTA==='propuestas'||LISTA==='ganados_incompletos'||LISTA==='diagnostico_incompleto')return '<button type="button" class="btn p sm" data-editar="'+i+'">✏️ Completar</button> '+abrir;
  if(LISTA==='sin_responsable')return (RESP&&RESP.length?'<select class="inp" data-resp="'+i+'" aria-label="Responsable"><option value="">— asignar —</option>'+RESP.map(function(u){return '<option value="'+Number(u.id)+'">'+esc(u.nombre)+'</option>';}).join('')+'</select> ':'')+abrir;
  return '<a class="btn p sm" href="crm.html?lead='+Number(r.id)+dm+'">Poner próximo paso</a>';
}
function pintar(){
  app.innerHTML='<div class="crm-tabs" role="tablist" style="margin-bottom:14px"><button type="button" class="'+(LISTA?'':'on')+'" data-l="">📊 Control</button><button type="button" class="'+(LISTA?'on':'')+'" data-l="'+(LISTA||'reuniones_pasadas')+'">🧹 Listas de revisión</button></div>'
    +(LISTA?revision():(K?tablero():'<div class="aviso lila"><span class="cm-spin"></span>Cargando…</div>'));
  app.querySelectorAll('[data-l]').forEach(function(b){b.onclick=function(){abrirLista(b.getAttribute('data-l')||null);};});
  app.querySelectorAll('[data-lista]').forEach(function(a){a.onclick=function(e){e.preventDefault();var l=a.getAttribute('data-lista');if(l)abrirLista(l);};});
  app.querySelectorAll('[data-cerrar]').forEach(function(b){b.onclick=function(){var r=FILAS[Number(b.getAttribute('data-cerrar'))];
    C.cerrar({p:r,reserva:r.reunion,resultado:null,alGuardar:function(){cargarLista();}});};});
  app.querySelectorAll('[data-editar]').forEach(function(b){b.onclick=function(){var r=FILAS[Number(b.getAttribute('data-editar'))];C.editarPorId(r,function(){cargarLista();});};});
  app.querySelectorAll('[data-resp]').forEach(function(s){s.onchange=function(){var r=FILAS[Number(s.getAttribute('data-resp'))];if(!s.value)return;s.disabled=true;
    D.rpc('com_crm_editar',{p_id:Number(r.id),p_actualizado:r.actualizado,p_datos:{responsable_id:Number(s.value)}}).then(function(){D.toast('Responsable asignado (queda en el historial).');cargarLista();})
      .catch(function(e){s.disabled=false;D.toast(C.mensaje(e));});};});
}
function url(){try{var p=new URLSearchParams(location.search);if(LISTA)p.set('lista',LISTA);else p.delete('lista');var s=p.toString();history.replaceState(null,'',location.pathname+(s?'?'+s:''));}catch(e){}}
function abrirLista(l){LISTA=l;url();if(l)cargarLista();else cargarControl();}
function cargarControl(){K=null;pintar();C.control(true).then(function(k){K=k;pintar();}).catch(function(e){app.innerHTML='<div class="aviso rojo">'+esc(C.mensaje(e))+'</div>';});}
function cargarLista(){
  FILAS=null;pintar();var l=LISTA;
  D.rpc('com_crm_revision',{p_lista:l}).then(function(x){if(l!==LISTA)return;FILAS=Array.isArray(x)?x:[];
    if(l==='sin_responsable'&&FILAS.length&&RESP===null)return D.rpc('com_crm_ficha',{p_id:Number(FILAS[0].id)}).then(function(f){RESP=(f&&f.responsables_posibles)||[];}).catch(function(){RESP=[];}).then(pintar);
    pintar();}).catch(function(e){if(l!==LISTA)return;app.innerHTML='<div class="aviso rojo">'+esc(C.mensaje(e))+'</div>';});
}
D.alListo(function(){if(LISTA)cargarLista();else cargarControl();});
})(typeof window!=='undefined'?window:globalThis);
