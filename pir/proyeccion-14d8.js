/* ============================================================
   pir/proyeccion-14d8.js — MiRenta · Proyección Pro Pyme Transparente (14 D N°8) · T1-D
   Pantalla de resultado del motor T1_RLI_14D8 (t8-1@1.0.0), según la maqueta aprobada el 08-12-2026:
     La empresa (base 1630 y PPM por clases) → Los socios (composición y montos) → Cómo se calcula el impuesto de un socio
     + sus antecedentes personales → Pendientes y alertas → PDF interno.
   Solo usa las RPC del motor (cada una valida rol y cartera por dentro; nada de tablas directas):
     renta_yo · renta_t8_proyeccion_vigente · renta_t8_propietarios_vigente · renta_t8_antecedentes_vigentes ·
     renta_t8_propietarios_capturar · renta_t8_propietarios_acreditar · renta_t8_antecedentes_registrar · renta_t8_proyectar
   La pantalla nunca calcula impuestos: muestra los montos del motor (ver proyeccion-14d8-logica.js).
   Modo demostración: proyeccion-14d8-demo.js (solo ?demo=1 en localhost).
   ============================================================ */
(function(){
'use strict';
var L=window.Renta14D8Logica, PL=window.ProyectarLogica;
var HOST=location.hostname, LOCAL=(HOST==='localhost'||HOST==='127.0.0.1'||HOST==='[::1]');
var DEMO=window.MR_DEMO===true&&LOCAL&&!!window.MR_T8_DEMO_API;
var URLP=new URLSearchParams(location.search);

var PX={
  'flecha-izq':'<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',info:'<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  personas:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  edificio:'<rect width="16" height="20" x="4" y="2" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01"/><path d="M16 6h.01"/><path d="M12 6h.01"/><path d="M12 10h.01"/><path d="M12 14h.01"/><path d="M16 10h.01"/><path d="M16 14h.01"/><path d="M8 10h.01"/><path d="M8 14h.01"/>',
  refrescar:'<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  escudo:'<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  impresora:'<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect x="6" y="14" width="12" height="8" rx="1"/>',
  mas:'<path d="M5 12h14"/><path d="M12 5v14"/>',cerrar:'<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  calculadora:'<rect width="16" height="20" x="4" y="2" rx="2"/><line x1="8" x2="16" y1="6" y2="6"/><line x1="16" x2="16" y1="14" y2="18"/><path d="M16 10h.01"/><path d="M12 10h.01"/><path d="M8 10h.01"/><path d="M12 14h.01"/><path d="M8 14h.01"/><path d="M12 18h.01"/><path d="M8 18h.01"/>'
};
function ic(n){if(PX[n])return '<svg class="g-ic" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+PX[n]+'</svg>';return window.gIcon?window.gIcon(n):'';}
function I(n,c){return '<i class="ic '+(c||'')+'">'+ic(n)+'</i>';}
function pintarIconos(root){(root||document).querySelectorAll('[data-ic]').forEach(function(el){el.innerHTML=ic(el.getAttribute('data-ic'));el.removeAttribute('data-ic');});}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function clp(n,neg){if(n==null||n===''||isNaN(n))return '<span class="nd">No disponible</span>';n=Number(n);if(neg)n=-n;return (n<0?'−':'')+'$'+Math.round(Math.abs(n)).toLocaleString('es-CL');}
function pct(p){return p==null?'—':String(Math.round(p*1e6)/1e6).replace('.',',')+' %';}
function fecha(f){return PL?PL.fecha(f):String(f||'').slice(0,10);}
function $(id){return document.getElementById(id);}
function chip(par,txt){return '<span class="estado '+par[0]+'">'+esc(txt||par[1])+'</span>';}

/* ── Acceso a datos ── */
function errDe(status,texto){var j=null;try{j=JSON.parse(texto);}catch(e){}var e=new Error(((j&&j.code)?j.code+' ':'')+((j&&j.message)||texto||('HTTP '+status)));e.code=j&&j.code;return e;}
function leer(r){if(!r.ok)return r.text().then(function(t){throw errDe(r.status,t);});return r.status===204?null:r.json();}
var API=DEMO?window.MR_T8_DEMO_API:{
  get:function(path){return sbFetch(path).then(leer);},
  rpc:function(fn,args){return sbFetch('rpc/'+fn,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(args||{})}).then(leer);}
};
function rpc(fn,args){return API.rpc(fn,args);}
function msg(e){var m=String(e&&e.message||e);return PL?PL.mensajeError(m):m;}

/* ── Estado ── */
var S={yo:null,caso:null,cliente:null,pv:null,pr:null,an:null,m:null,sel:null,form:{},ocupado:null,aviso:null,cargando:true,error:null,noInstalado:false,modal:null};

function iniciar(){
  pintarIconos();
  if(DEMO){$('mrDemo').hidden=false;document.documentElement.classList.remove('auth-pending');}
  var id=+URLP.get('caso');
  if(!id){S.cargando=false;S.error=new Error('Falta el caso (abre esta pantalla desde Proyectar).');render();return;}
  rpc('renta_yo',{}).then(function(r){
    S.yo=Array.isArray(r)?r[0]:r;
    if(!S.yo||!(S.yo.es_master||S.yo.rol==='contable'))throw new Error('MiRenta es solo para el Master y los analistas contables con cartera asignada.');
    return API.get('renta_casos?select=id,cliente_id,anio_comercial,anio_tributario,regimen,estado,version&id=eq.'+id);
  }).then(function(ks){
    S.caso=(ks||[])[0]||null;
    if(!S.caso)throw new Error('No encuentro el caso #'+id+' (o no está en tu cartera).');
    return API.get('clientes?select=id,razon_social&id=eq.'+S.caso.cliente_id).then(function(c){S.cliente=(c||[])[0]||{id:S.caso.cliente_id};});
  }).then(cargar).catch(function(e){S.cargando=false;S.error=e;render();});
}
function cargar(){
  S.cargando=true;render();
  if(S.caso.regimen!=='14D8'){S.cargando=false;render();return Promise.resolve();}
  var id=S.caso.id;
  return Promise.all([
    rpc('renta_t8_proyeccion_vigente',{p_caso_id:id}),
    rpc('renta_t8_propietarios_vigente',{p_caso_id:id}),
    rpc('renta_t8_antecedentes_vigentes',{p_caso_id:id})
  ]).then(function(r){
    S.pv=r[0];S.pr=r[1];S.an=r[2]||{};S.m=L.modelo(S.pv,S.pr,S.an);S.noInstalado=false;
    if(!S.sel||!S.m.socios.some(function(x){return x.uid===S.sel;}))S.sel=S.m.socios.length?S.m.socios[0].uid:null;
    S.m.socios.forEach(function(x){if(!S.form[x.uid])S.form[x.uid]=formDe(x);});
    S.cargando=false;render();
  }).catch(function(e){
    S.cargando=false;
    if(/PGRST202|Could not find the function/.test(String(e&&e.message)))S.noInstalado=true;else S.error=e;
    render();
  });
}
function formDe(x){
  var a=x.antecedentes&&x.antecedentes.datos;
  return {filas:a&&a.items&&a.items.length?a.items.map(function(i){return {tipo:i.tipo,glosa:i.glosa,monto:Number(i.monto).toLocaleString('es-CL')};}):[{tipo:'RENTA_AFECTA',glosa:'',monto:''}],
          completo:!!(a&&a.completo),sinOtras:!!(a&&a.sin_otras_rentas),creditos:(a&&a.creditos_empresa)||'',doc:(x.antecedentes&&x.antecedentes.evidencia&&x.antecedentes.evidencia.documento)||'',sucio:false};
}

/* ── Render ── */
function app(h){$('mrApp').innerHTML=h;pintarIconos($('mrApp'));}
function avisoHtml(){if(!S.aviso)return '';var t=S.aviso.tipo;return '<div class="aviso '+t+'" role="'+(t==='rojo'?'alert':'status')+'">'+I(t==='verde'?'check':t==='rojo'?'alerta':'info',t==='verde'?'ic-ver':t==='rojo'?'ic-roj':'ic-cel')+'<span>'+S.aviso.texto+'</span></div>';}
function ocup(clave,txt){return S.ocupado===clave?'<span class="mrp-spin"></span>'+esc(txt||'Trabajando…'):null;}
function dis(){return S.ocupado?' disabled':'';}
function volverProyectar(){return 'proyectar.html?'+(DEMO?'demo=1&':'')+'caso='+(S.caso?S.caso.id:'');}

function render(){
  if(S.error){app('<div class="aviso rojo">'+I('alerta','ic-roj')+'<span>'+esc(msg(S.error))+'</span><button type="button" class="btn sec chico" data-act="recargar">Reintentar</button></div>');return;}
  if(S.cargando&&!S.m){app('<div class="aviso lila"><span class="mrp-spin"></span>Cargando la proyección…</div>');return;}
  if(S.caso&&S.caso.regimen!=='14D8'){app('<div class="aviso gris">'+I('info','ic-cel')+'<span>Este caso es '+esc(S.caso.regimen)+'. Esta pantalla es solo para Pro Pyme Transparente (14 D N°8).</span><a class="btn sec chico" href="proyeccion.html?'+(DEMO?'demo=1&':'')+'caso='+S.caso.id+'">Ir a su proyección</a></div>');return;}
  if(S.noInstalado){app(cabecera(null)+'<div class="aviso ambar">'+I('alerta','ic-amb')+'<span>El motor del 14 D N°8 todavía no está instalado en producción (espera la aprobación de ChatGPT). Cuando se instale, esta pantalla mostrará la proyección.</span></div>');return;}
  var m=S.m, h=cabecera(m)+avisoHtml();
  if(m.estado==='SIN_PROYECCION'){
    app(h+'<div class="aviso gris">'+I('info','ic-cel')+'<span>Este caso aún no tiene proyección. Carga la contabilidad del año y calcula en Proyectar.</span><a class="btn chico" href="'+volverProyectar()+'">Ir a Proyectar</a></div>'+seccionSocios(m));
    return;
  }
  h+=seccionEmpresa(m)+seccionSocios(m)+seccionSocio(m)+seccionAlertas(m);
  app(h);
}
function cabecera(m){
  var k=S.caso||{}, est=m?(L.ESTADO[m.estado]||['gris',m.estado]):null, c=m&&m.corrida;
  var h='<div class="card t8-cab"><div class="h"><h2>'+esc(S.cliente&&S.cliente.razon_social||'Cliente')+' <span>· AC '+esc(k.anio_comercial)+' · AT '+esc(k.anio_tributario)+'</span></h2>'
    +(c?'<span class="estado preliminar">Preliminar</span>':'')+'</div>'
    +'<div class="t8-chips"><span class="t8-chip lila">Pro Pyme Transparente · 14 D N°8</span>'
    +(est?'<span class="t8-chip '+est[0]+'">● '+esc(est[1])+'</span>':'')
    +(c?'<span class="t8-chip">datos al '+esc(fecha(c.corte))+' · calculada '+esc(fecha(c.calculada))+' · corrida #'+esc(c.id)+'</span>':'')+'</div>';
  if(m&&m.estado==='DESACTUALIZADA')h+='<div class="aviso ambar">'+I('alerta','ic-amb')+'<span><b>Hay cambios sin recalcular.</b> '+esc(L.textoCambios(m.cambios))+' Los montos de abajo son de la última corrida.</span>'
    +'<button type="button" class="btn chico" data-act="recalcular"'+dis()+'>'+(ocup('recalcular','Recalculando…')||I('refrescar')+'Recalcular')+'</button></div>';
  if(c)h+='<div class="aviso ambar t8-intro"><span><b>Proyección preliminar.</b> En el 14 D N°8 la empresa no paga impuesto de primera categoría: su resultado tributario se atribuye a los socios según su porcentaje, y cada socio lo declara en su impuesto personal (Global Complementario).</span></div>';
  return h+'</div>';
}
function seccionEmpresa(m){
  var e=m.empresa, p=e.ppm, c=m.corrida||{};
  var kpi='<div class="mrp-kpis">'
    +'<div class="kpi hero"><small>Base imponible proyectada a diciembre</small><b>'+clp(e.base)+'</b><p>Se atribuye a los socios (código 1630). Al '+esc(fecha(c.corte))+': '+clp(e.baseActual)+'.</p></div>'
    +'<div class="kpi acc-RLI"><small>Impuesto de la empresa</small><b>No aplica</b><p>Régimen transparente: tributan los socios.</p></div>'
    +'<div class="kpi acc-PPM"><small>PPM del año</small><b>'+clp(p.asignable)+'</b><p>Pagado y acreditado al corte '+clp(p.pagado)+' · se reparten a los socios</p></div>'
    +'<div class="kpi acc-REX"><small>Socios</small><b>'+m.socios.length+'</b><p>'+(m.composicion?(m.composicion.estado==='ACREDITADA_CIERRE'?'Composición al 31-12 acreditada por el analista':'Composición proyectada (falta acreditar el 31-12)'):'Sin socios: actualiza desde la ficha SII')+'</p></div></div>';
  var filas=e.partidas.map(function(x){
    return '<tr class="'+(x.codigo==='1630'?'total-rli':x.total?'tot':'')+(x.interno?' t8-interno':'')+'"><td class="cod">'+esc(x.interno?'—':x.codigo)+'</td><td>'+esc(x.glosa)+(x.interno?' <span class="estado gris">control interno</span>':'')+'</td><td class="num">'+clp(x.actual)+'</td><td class="num">'+clp(x.forecast)+'</td></tr>';
  }).join('');
  var base='<div class="card acc-RLI"><div class="h"><h2>Cómo se forma <span>la base</span></h2></div>'
    +'<div class="tabla-box"><table class="cmp"><thead><tr><th class="cod">Código</th><th>Concepto</th><th class="num">Al '+esc(fecha(c.corte))+'</th><th class="num">Proyectado</th></tr></thead><tbody>'+(filas||'<tr><td colspan="4">Sin partidas.</td></tr>')+'</tbody></table></div>'
    +(e.perdida?'<div class="aviso ambar">'+I('alerta','ic-amb')+'<span>La base proyectada es negativa: la pérdida de '+clp(e.perdida)+' queda en la empresa para el año siguiente y a los socios se les atribuye $0.</span></div>'
      :'<p class="t8-nota">Si la base fuera negativa, la pérdida queda en la empresa para el año siguiente y a los socios se les atribuye $0.</p>')+'</div>';
  var reaj=p.reajuste!=null?clp(p.reajuste):'— <span class="estado gris">'+(p.reajusteRazones.some(function(r){return /PARAM_NO_ACTIVA/.test(r);})?'regla por activar':'no disponible')+'</span>';
  var ppm='<div class="card acc-PPM"><div class="h"><h2>PPM <span>de la empresa</span></h2></div>'
    +'<div class="tabla-box"><table class="cmp"><tbody>'
    +'<tr><td>Pagados y acreditados</td><td class="num">'+clp(p.pagado)+'</td></tr>'
    +'<tr><td>Declarados sin pago <small class="t3">(no se reparten)</small></td><td class="num">'+clp(p.declaradoNoPagado)+'</td></tr>'
    +'<tr><td>Sin respaldo de pago <small class="t3">(no se reparten)</small></td><td class="num">'+clp(p.sinEvidencia)+'</td></tr>'
    +'<tr><td>Reajuste</td><td class="num">'+reaj+'</td></tr>'
    +'<tr><td>Proyectados hasta diciembre</td><td class="num">'+clp(p.proyectado)+'</td></tr>'
    +'<tr class="tot"><td>PPM a repartir entre los socios</td><td class="num">'+clp(p.asignable)+'</td></tr>'
    +'</tbody></table></div>'
    +'<p class="t8-nota">Los PPM del año anterior ('+clp(p.anterior)+') no se cuentan. Retiros de los socios en el año: '+clp(e.retiros)+' — solo informativo: en el 14 D N°8 no vuelven a tributar.</p></div>';
  return '<div class="t8-sec"><h2 class="t8-h">'+I('edificio','ic-mor')+'La <span>empresa</span></h2>'+kpi+'<div class="t8-g2">'+base+ppm+'</div></div>';
}
function textoComp(cp){
  if(!cp)return '';
  var ev=cp.evidencia&&cp.evidencia.documento;
  if(cp.estado==='ACREDITADA_CIERRE')return '<div class="aviso verde">'+I('escudo','ic-ver')+'<span><b>Composición acreditada al 31-12</b> el '+esc(fecha(cp.creado))+(ev?' · respaldo: «'+esc(ev)+'»':'')+'.</span></div>';
  if(cp.origen==='ACREDITADO')return '<div class="aviso ambar">'+I('alerta','ic-amb')+'<span><b>Composición revisada por el analista</b> el '+esc(fecha(cp.creado))+(ev?' («'+esc(ev)+'»)':'')+', aún no acreditada como cierre al 31-12: los montos de los socios son estimados.</span></div>';
  return '<div class="aviso ambar">'+I('alerta','ic-amb')+'<span><b>Composición tomada de la ficha SII</b> (Cartapra) el '+esc(fecha(cp.creado))+'. Falta que el analista confirme %, tipo y residencia de cada socio.</span></div>';
}
function seccionSocios(m){
  var h='<div class="t8-sec"><h2 class="t8-h">'+I('personas','ic-mor')+'Los <span>socios</span></h2><div class="card">';
  if(!m.composicion){
    h+='<div class="aviso gris">'+I('info','ic-cel')+'<span>Aún no se tomaron los socios de la ficha SII del cliente.</span></div>';
  } else {
    h+=textoComp(m.composicion);
    if(m.composicion.problemas.length)h+='<div class="aviso rojo">'+I('alerta','ic-roj')+'<span>La composición tiene problemas: '+esc(m.composicion.problemas.map(L.razon).join(', '))+'.</span></div>';
    var filas=m.socios.map(function(x){
      var res=L.RESIDENCIA[x.residencia]||['gris',x.residencia], cp=L.COMPLETITUD[x.completitud];
      var sal=x.saldo==null?'<span class="nd" title="'+esc(x.razones.map(L.razon).join(' · '))+'">No disponible</span>'
        :x.saldo>0?'<span class="t8-pagar">Pagar '+clp(x.saldo)+'</span>':x.saldo<0?'<span class="t8-dev">Devolución '+clp(-x.saldo)+'</span>':'$0';
      return '<tr class="'+(S.sel===x.uid?'t8-sel':'')+'" data-act="socio" data-uid="'+esc(x.uid)+'" tabindex="0"><td class="t8-nombre"><b>'+esc(x.nombre)+'</b><small>'+esc(x.rut||'')+' · '+esc(L.TIPO[x.tipo]||x.tipo||'')+'</small></td>'
        +'<td class="num">'+pct(x.pct)+'<br><small class="t3">'+esc(L.FUNDAMENTO[x.fundamento]||'sin fundamento')+'</small></td><td>'+chip(res)+'</td>'
        +'<td class="num">'+clp(x.baseAsignada)+'</td><td class="num">'+clp(x.ppm)+'</td><td class="num">'+clp(x.impuesto)+'</td><td class="num">'+sal+'</td><td>'+(x.enCorrida?chip(cp)+(x.pendienteRecalculo?' '+chip(['ambar','Recalcular']):''):chip(['gris','No está en la corrida']))+'</td></tr>';
    }).join('');
    h+='<div class="tabla-box"><table class="cmp t8-socios"><thead><tr><th>Socio</th><th class="num">%</th><th>Residencia</th><th class="num">Base atribuida</th><th class="num">PPM atribuido</th><th class="num">Impuesto personal</th><th class="num">Saldo en abril</th><th>Cálculo</th></tr></thead><tbody>'+(filas||'<tr><td colspan="8">La ficha no trae socios.</td></tr>')+'</tbody></table></div>'
      +'<p class="t8-nota">Toca un socio para ver su cálculo. «Solo esta empresa»: el impuesto considera únicamente lo que esta empresa le atribuye; faltan sus otras rentas. Un socio no residente o empresa no reparte su % a los demás: queda fuera del cálculo personal con su alerta.</p>';
    if(m.sociosFuera.length)h+='<div class="aviso ambar">'+I('alerta','ic-amb')+'<span>La última corrida incluye '+m.sociosFuera.length+' socio(s) que ya no están en la composición vigente: recalcula.</span></div>';
  }
  h+='<div class="mrp-acciones"><button type="button" class="btn sec chico" data-act="capturar"'+dis()+'>'+(ocup('capturar','Leyendo la ficha…')||I('refrescar')+'Actualizar desde ficha SII')+'</button>'
    +(m.composicion&&m.socios.length?'<button type="button" class="btn sec chico" data-act="acreditar"'+dis()+'>'+I('escudo')+'Acreditar %, tipo y residencia</button>':'')+'</div>';
  return h+'</div></div>';
}
function seccionSocio(m){
  var x=m.socios.filter(function(s){return s.uid===S.sel;})[0];
  if(!x)return '';
  var cp=L.COMPLETITUD[x.completitud], con=x.completitud!=='PARCIAL_SOLO_EMPRESA';
  var linea=function(signo,txt,val,cls){return '<tr class="'+(cls||'')+'"><td>'+signo+'</td><td>'+txt+'</td><td class="num">'+val+'</td></tr>';};
  var ra=L.itemsDe(x.antecedentesEnCalculo,'RENTA_AFECTA'), rb=L.itemsDe(x.antecedentesEnCalculo,'REBAJA');
  var t='<tbody>'+linea('','Base atribuida por esta empresa ('+pct(x.pct)+')',clp(x.baseAsignada));
  if(con){
    t+=(ra.length?ra:[{glosa:'—',monto:0}]).map(function(i){return linea('+','Otras rentas afectas · '+esc(i.glosa),clp(i.monto));}).join('');
    t+=rb.length?rb.map(function(i){return linea('−','Rebajas · '+esc(i.glosa),clp(i.monto,true));}).join(''):'';
  }
  t+=linea('=','Base personal',clp(x.basePersonal),'tot');
  t+=linea('×','Impuesto según la escala del Global Complementario AT 2027'+(x.impuesto&&x.basePersonal?' <small class="t3">(tasa efectiva '+String(Math.round(x.impuesto/x.basePersonal*1000)/10).replace('.',',')+' %)</small>':''),clp(x.impuesto));
  if(con){
    if(x.creditoSinDev)t+=linea('−','Créditos sin devolución (se usan hasta el impuesto'+(x.creditoSinDevUsado!=null&&x.creditoSinDevUsado<x.creditoSinDev?'; de '+clp(x.creditoSinDev)+' se usan '+clp(x.creditoSinDevUsado):'')+')',clp(x.creditoSinDevUsado,true));
    if(x.creditoConDev)t+=linea('−','Créditos con devolución',clp(x.creditoConDev,true));
  }
  t+=linea('−','PPM atribuido por esta empresa',clp(x.ppm,true));
  var sal=x.saldo==null?'<span class="nd">No disponible</span>':x.saldo>0?'<span class="t8-pagar">Pagar '+clp(x.saldo)+'</span>':x.saldo<0?'<span class="t8-dev">Devolución '+clp(-x.saldo)+'</span>':'$0';
  t+=linea('=','Saldo estimado en abril',sal,'total-rli')+'</tbody>';
  var calc='<div class="card acc-RLI"><div class="h"><h2>'+esc(x.nombre)+' · <span>cómo se calcula su impuesto</span></h2>'+chip(cp)+'</div>'
    +'<div class="tabla-box"><table class="cmp t8-paso">'+t+'</table></div>'
    +(x.pendienteRecalculo?'<div class="aviso ambar">'+I('alerta','ic-amb')+'<span>Sus antecedentes se registraron después de este cálculo: el impuesto de arriba considera solo esta empresa. <b>Recalcula</b> para incluirlos.</span><button type="button" class="btn chico" data-act="recalcular"'+dis()+'>'+(ocup('recalcular','Recalculando…')||I('refrescar')+'Recalcular')+'</button></div>':'')
    +(x.saldo==null&&x.razones.length?'<div class="aviso ambar">'+I('alerta','ic-amb')+'<span>No se puede calcular todavía: '+esc(x.razones.map(L.razon).join(' · '))+'.</span></div>':'')
    +'<p class="t8-nota">Los montos los calcula el motor (escala AT 2027 vigente en MiRenta). Las otras rentas las ingresa el analista ya reajustadas, con su respaldo.</p></div>';
  return '<div class="t8-sec t8-g2">'+calc+formAntecedentes(x)+'</div>';
}
function formAntecedentes(x){
  var f=S.form[x.uid]||formDe(x), est={COMPLETOS:['verde','Completos'],INCOMPLETOS:['ambar','Incompletos'],SIN_REGISTRAR:['gris','Sin registrar']}[x.estadoAntecedentes];
  var opts=function(sel){return L.TIPOS_ITEM.map(function(t){return '<option value="'+t[0]+'"'+(t[0]===sel?' selected':'')+' title="'+esc(t[2])+'">'+esc(t[1])+'</option>';}).join('');};
  var filas=f.filas.map(function(r,i){
    return '<select class="in" data-ant="tipo" data-i="'+i+'" aria-label="Tipo de la partida '+(i+1)+'"'+(f.sinOtras?' disabled':'')+'>'+opts(r.tipo)+'</select>'
      +'<input class="in" data-ant="glosa" data-i="'+i+'" value="'+esc(r.glosa)+'" maxlength="200" placeholder="Detalle (p. ej. Sueldos 2026 reajustados)" aria-label="Detalle de la partida '+(i+1)+'"'+(f.sinOtras?' disabled':'')+'>'
      +'<input class="in num" data-ant="monto" data-i="'+i+'" value="'+esc(r.monto)+'" inputmode="numeric" placeholder="$0" aria-label="Monto de la partida '+(i+1)+'"'+(f.sinOtras?' disabled':'')+'>'
      +'<button type="button" class="t8-x" data-act="ant-quitar" data-i="'+i+'" aria-label="Quitar la partida '+(i+1)+'"'+(f.sinOtras?' disabled':'')+'>'+ic('cerrar')+'</button>';
  }).join('');
  var a=x.antecedentes;
  return '<div class="card t8-ant"><div class="h"><h2>Antecedentes <span>personales</span></h2>'+chip(est)+'</div>'
    +'<div class="t8-form"><span class="cab">Tipo</span><span class="cab">Detalle</span><span class="cab der">Monto</span><span></span>'+filas+'</div>'
    +'<div class="mrp-acciones"><button type="button" class="btn sec chico" data-act="ant-agregar"'+(f.sinOtras?' disabled':'')+'>'+I('mas')+'Agregar partida</button></div>'
    +'<p class="t8-nota t8-checks"><label><input type="checkbox" data-ant="completo"'+(f.completo||f.sinOtras?' checked':'')+(f.sinOtras?' disabled':'')+'> Están todas sus rentas del año</label>'
    +'<label><input type="checkbox" data-ant="sinOtras"'+(f.sinOtras?' checked':'')+'> No tiene otras rentas</label></p>'
    +'<p class="t8-nota">No vuelvas a ingresar la renta ni los PPM de esta empresa: ya están incluidos automáticamente.</p>'
    +'<label class="t8-doc">¿La empresa recibió créditos de otras empresas (DJ 1947)?<select class="in" data-ant="creditos">'
    +[['','Sin confirmar'],['SIN_CREDITOS','No recibió créditos'],['CON_CREDITOS','Sí recibió (MiRenta no los reparte)']].map(function(o){return '<option value="'+o[0]+'"'+(o[0]===f.creditos?' selected':'')+'>'+o[1]+'</option>';}).join('')
    +'</select></label>'
    +'<label class="t8-doc">Respaldo (obligatorio)<input class="in" data-ant="doc" value="'+esc(f.doc)+'" maxlength="300" placeholder="Certificados de sueldo y retenciones 2026, F22 personal, declaración del socio…"></label>'
    +'<div class="mrp-acciones"><button type="button" class="btn" data-act="ant-guardar"'+dis()+'>'+(ocup('ant','Guardando…')||I('check')+'Guardar antecedentes')+'</button>'
    +(f.sucio?'<button type="button" class="btn sec chico" data-act="ant-descartar"'+dis()+'>Descartar cambios</button>':'')+'</div>'
    +'<p class="t8-nota">'+(a?'Última versión: '+esc(fecha(a.creado_at))+'. ':'')+'Cada cambio queda guardado como una versión nueva (quién y cuándo); la proyección queda «desactualizada» hasta recalcular.</p></div>';
}
function seccionAlertas(m){
  var al=m.alertas.map(function(a){return '<div class="aviso '+a.tono+'">'+I(a.tono==='gris'?'info':'alerta',a.tono==='rojo'?'ic-roj':a.tono==='ambar'?'ic-amb':'ic-cel')+'<span>'+esc(a.texto)+'</span></div>';}).join('');
  return '<div class="t8-sec"><h2 class="t8-h">'+I('alerta','ic-amb')+'Pendientes <span>y alertas</span></h2><div class="card">'+(al||'<div class="aviso verde">'+I('check','ic-ver')+'<span>Sin alertas.</span></div>')
    +'<div class="mrp-acciones t8-no-imp"><button type="button" class="btn sec chico" data-act="pdf">'+I('impresora')+'Descargar PDF interno</button>'
    +'<button type="button" class="btn sec chico" data-act="recalcular"'+dis()+'>'+(ocup('recalcular','Recalculando…')||I('refrescar')+'Recalcular proyección')+'</button>'
    +'<a class="btn sec chico" href="'+volverProyectar()+'">'+I('flecha-izq')+'Volver a Proyectar</a></div>'
    +'<p class="t8-nota t8-no-imp">El PDF es de uso interno, con la marca «Interno · Preliminar» y todos los socios. No hay reporte individual para el socio en esta versión.</p></div></div>';
}

/* ── Modal de acreditación ── */
function abrirAcreditar(){
  var m=S.m;S.modal={filas:m.socios.map(function(x){return {propietario_uid:x.uid,nombre:x.nombre,rut:x.rut,pct:x.pct==null?'':String(x.pct).replace('.',','),pct_fundamento:x.fundamento||'UTILIDADES_PACTO',tipo:x.tipo||'PN',residencia:x.residencia||'DESCONOCIDA'};}),
    cierre:m.composicion&&m.composicion.estado==='ACREDITADA_CIERRE',doc:(m.composicion&&m.composicion.evidencia&&m.composicion.evidencia.documento)||'',err:''};
  pintarModal();
}
function pintarModal(){
  var md=S.modal;if(!md){$('mrModal').hidden=true;$('mrMvelo').classList.remove('on');return;}
  var sel=function(campo,i,val,ops){return '<select class="in" data-acr="'+campo+'" data-i="'+i+'">'+ops.map(function(o){return '<option value="'+o[0]+'"'+(o[0]===val?' selected':'')+'>'+esc(o[1])+'</option>';}).join('')+'</select>';};
  var filas=md.filas.map(function(f,i){
    return '<tr><td><b>'+esc(f.nombre)+'</b><br><small class="t3">'+esc(f.rut||'')+'</small></td>'
      +'<td><input class="in num" data-acr="pct" data-i="'+i+'" value="'+esc(f.pct)+'" inputmode="decimal" aria-label="% de '+esc(f.nombre)+'"></td>'
      +'<td>'+sel('pct_fundamento',i,f.pct_fundamento,[['UTILIDADES_PACTO','Utilidades (pacto)'],['CAPITAL_ENTERADO','Capital enterado'],['CAPITAL_SUSCRITO','Capital suscrito']])+'</td>'
      +'<td>'+sel('tipo',i,f.tipo,[['PN','Persona natural'],['PJ','Empresa']])+'</td>'
      +'<td>'+sel('residencia',i,f.residencia,[['RESIDENTE','Residente'],['NO_RESIDENTE','No residente'],['DESCONOCIDA','Por confirmar']])+'</td></tr>';
  }).join('');
  var chk=L.armarAcreditacion(md.filas,md.cierre);
  $('mrModalCuerpo').innerHTML='<h3 id="mrModalTit">Acreditar la composición de socios</h3>'
    +'<p class="t2">Confirma, con su respaldo, el % de cada socio, su tipo y su residencia. Queda guardado como una versión nueva.</p>'
    +'<div class="tabla-box"><table class="cmp t8-acr"><thead><tr><th>Socio</th><th>%</th><th>Fundamento</th><th>Tipo</th><th>Residencia</th></tr></thead><tbody>'+filas+'</tbody>'
    +'<tfoot><tr><td>Suma</td><td class="num '+(chk.suma===100?'t8-dev':'t8-pagar')+'">'+pct(chk.suma)+'</td><td colspan="3"></td></tr></tfoot></table></div>'
    +'<label class="t8-doc">Respaldo (obligatorio)<input class="in" data-acr="doc" value="'+esc(md.doc)+'" maxlength="300" placeholder="Estatutos, ficha SII al 31-12, escritura de modificación…"></label>'
    +'<p class="t8-checks"><label><input type="checkbox" data-acr="cierre"'+(md.cierre?' checked':'')+'> Es la composición al 31-12 (cierre). Exige 100 % exacto y residencia confirmada de todos.</label></p>'
    +'<p class="mrp-merr" id="t8Merr" role="alert">'+esc(md.err||'')+'</p>'
    +'<div class="mrp-acciones fin"><button type="button" class="btn sec" data-m="no">Cancelar</button><button type="button" class="btn" data-m="si"'+dis()+'>'+(ocup('acreditar','Guardando…')||'Acreditar')+'</button></div>';
  $('mrModal').hidden=false;$('mrMvelo').classList.add('on');
}
function cerrarModal(){if(S.ocupado)return;S.modal=null;pintarModal();}

/* ── Acciones ── */
function hecho(tipo,texto){S.ocupado=null;S.aviso={tipo:tipo,texto:texto};return cargar();}
function fallo(e){S.ocupado=null;S.aviso={tipo:'rojo',texto:esc(msg(e))};render();if(S.modal)pintarModal();}
function accCapturar(){
  S.ocupado='capturar';S.aviso=null;render();
  rpc('renta_t8_propietarios_capturar',{p_caso_id:S.caso.id}).then(function(r){
    return hecho(r&&r.sin_cambios?'gris':'verde',r&&r.sin_cambios?'La ficha SII no cambió: la composición sigue igual.':'Socios tomados de la ficha SII ('+esc(r&&r.propietarios)+'). Revisa y acredita su %, tipo y residencia; luego recalcula.');
  }).catch(fallo);
}
function accAcreditar(){
  var md=S.modal, chk=L.armarAcreditacion(md.filas,md.cierre);
  md.doc=String(md.doc||'').trim();
  if(!md.doc)chk.errores.push('Escribe el respaldo (documento) de la acreditación.');
  if(chk.errores.length){md.err=chk.errores.join(' ');pintarModal();return;}
  S.ocupado='acreditar';pintarModal();
  rpc('renta_t8_propietarios_acreditar',{p_caso_id:S.caso.id,p_base_snapshot_id:S.m.composicion.snapshot,p_filas:chk.filas,p_cierre:!!md.cierre,p_evidencia:{documento:md.doc}}).then(function(){
    S.ocupado=null;S.modal=null;pintarModal();S.form={};
    return hecho('verde','Composición acreditada'+(md.cierre?' al 31-12':'')+'. La proyección queda desactualizada hasta recalcular.');
  }).catch(function(e){S.ocupado=null;md.err=msg(e);pintarModal();});
}
function accGuardarAnt(){
  var f=S.form[S.sel];if(!f)return;
  var r=L.armarAntecedentes(f.filas,f.completo,f.sinOtras,f.creditos), doc=String(f.doc||'').trim();
  if(!doc)r.errores.push('Escribe el respaldo de los antecedentes.');
  if(r.errores.length){S.aviso={tipo:'rojo',texto:esc(r.errores.join(' '))};render();return;}
  S.ocupado='ant';S.aviso=null;render();
  rpc('renta_t8_antecedentes_registrar',{p_caso_id:S.caso.id,p_propietario_uid:S.sel,p_datos:r.datos,p_evidencia:{documento:doc}}).then(function(x){
    delete S.form[S.sel];
    return hecho(x&&x.sin_cambios?'gris':'verde',x&&x.sin_cambios?'Sin cambios: los antecedentes ya estaban así.':'Antecedentes guardados. Recalcula para ver el impuesto con estos datos.');
  }).catch(fallo);
}
function accRecalcular(){
  var c=S.m&&S.m.corrida;
  if(!c){location.href=volverProyectar();return;}
  S.ocupado='recalcular';S.aviso=null;render();
  var avisoSocios='';
  rpc('renta_t8_propietarios_capturar',{p_caso_id:S.caso.id}).catch(function(e){var m=String(e&&e.message||e);if(/FICHA_/.test(m)){avisoSocios=' '+msg(m);return null;}throw e;})
    .then(function(){return rpc('renta_t8_proyectar',{p_caso_id:S.caso.id,p_corte:String(c.corte).slice(0,10),p_supuesto_id:null});})
    .then(function(r){
      if(r&&r.estado==='FALLIDA')throw new Error(r.mensaje||r.codigo||'La corrida falló');
      return hecho(avisoSocios?'ambar':'verde',(r&&r.reutilizada?'Sin cambios: la proyección ya corresponde a estos datos.':'Proyección recalculada (corrida #'+esc(r&&r.corrida_id)+') con los datos al '+esc(fecha(c.corte))+'.')+esc(avisoSocios));
    }).catch(function(e){S.ocupado=null;S.aviso={tipo:'rojo',texto:esc(msg(e))};return cargar();});
}
function accPdf(){
  // PDF interno: la vista de impresión del navegador («Guardar como PDF») con marca de agua; muestra todos los socios.
  var antes=S.sel;document.body.classList.add('t8-imprimiendo');
  var todos=S.m.socios.filter(function(x){return x.enCorrida;}).map(function(x){S.sel=x.uid;return seccionSocio(S.m);}).join('');
  S.sel=antes;
  var extra=document.createElement('div');extra.id='t8Imp';extra.innerHTML=todos;$('mrApp').appendChild(extra);pintarIconos(extra);
  setTimeout(function(){window.print();},50);
}
window.addEventListener('afterprint',function(){document.body.classList.remove('t8-imprimiendo');var x=$('t8Imp');if(x)x.remove();});

/* ── Eventos ── */
document.addEventListener('click',function(e){
  var mm=e.target.closest('#mrModal [data-m]');if(mm){if(mm.getAttribute('data-m')==='si'){if(!S.ocupado)accAcreditar();}else cerrarModal();return;}
  var a=e.target.closest('[data-act]');if(!a||a.disabled)return;
  var act=a.getAttribute('data-act'), f=S.form[S.sel];
  if(act==='recargar'){S.error=null;S.caso?cargar():iniciar();return;}
  if(act==='socio'){if(S.sel!==a.getAttribute('data-uid')){S.sel=a.getAttribute('data-uid');S.aviso=null;render();}return;}
  if(act==='pdf'){accPdf();return;}
  if(S.ocupado)return;
  if(act==='capturar')accCapturar();
  else if(act==='acreditar')abrirAcreditar();
  else if(act==='recalcular')accRecalcular();
  else if(act==='ant-agregar'&&f){f.filas.push({tipo:'RENTA_AFECTA',glosa:'',monto:''});f.sucio=true;render();}
  else if(act==='ant-quitar'&&f){f.filas.splice(+a.getAttribute('data-i'),1);if(!f.filas.length)f.filas.push({tipo:'RENTA_AFECTA',glosa:'',monto:''});f.sucio=true;render();}
  else if(act==='ant-descartar'){delete S.form[S.sel];var x=S.m.socios.filter(function(s){return s.uid===S.sel;})[0];if(x)S.form[S.sel]=formDe(x);render();}
  else if(act==='ant-guardar')accGuardarAnt();
});
document.addEventListener('keydown',function(e){
  if(e.key==='Escape'&&S.modal)cerrarModal();
  var t=e.target.closest&&e.target.closest('tr[data-act="socio"]');if(t&&(e.key==='Enter'||e.key===' ')){e.preventDefault();t.click();}
});
function campoForm(el){
  var f=S.form[S.sel];if(!f)return;
  var k=el.getAttribute('data-ant'), i=+el.getAttribute('data-i');
  if(k==='tipo'||k==='glosa'||k==='monto')f.filas[i][k]=el.value;
  else if(k==='doc')f.doc=el.value;
  else if(k==='creditos')f.creditos=el.value;
  else if(k==='completo')f.completo=el.checked;
  else if(k==='sinOtras'){f.sinOtras=el.checked;if(el.checked){f.completo=true;f.filas=[{tipo:'RENTA_AFECTA',glosa:'',monto:''}];}render();}
  f.sucio=true;
}
function campoModal(el){
  var md=S.modal;if(!md)return;var k=el.getAttribute('data-acr'), i=+el.getAttribute('data-i');
  if(k==='doc')md.doc=el.value;else if(k==='cierre'){md.cierre=el.checked;pintarModal();}else{md.filas[i][k]=el.value;if(k==='pct'){var chk=L.armarAcreditacion(md.filas,md.cierre),td=document.querySelector('#mrModal tfoot .num');if(td){td.textContent=pct(chk.suma);td.className='num '+(chk.suma===100?'t8-dev':'t8-pagar');}}}
}
document.addEventListener('input',function(e){if(e.target.hasAttribute('data-ant'))campoForm(e.target);else if(e.target.hasAttribute('data-acr'))campoModal(e.target);});
document.addEventListener('change',function(e){
  if(e.target.hasAttribute('data-ant')){campoForm(e.target);
    if(e.target.getAttribute('data-ant')==='monto'){var v=L.montoDeTexto(e.target.value);if(v!=null){e.target.value=v.toLocaleString('es-CL');S.form[S.sel].filas[+e.target.getAttribute('data-i')].monto=e.target.value;}}}
  else if(e.target.hasAttribute('data-acr'))campoModal(e.target);
});
window.addEventListener('beforeunload',function(e){var sucio=Object.keys(S.form).some(function(k){return S.form[k].sucio;});if(S.ocupado||sucio){e.preventDefault();e.returnValue='';}});
document.addEventListener('DOMContentLoaded',function(){$('mrMvelo').addEventListener('click',cerrarModal);iniciar();});
})();
