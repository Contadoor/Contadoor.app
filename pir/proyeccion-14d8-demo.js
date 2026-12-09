/* ============================================================
   pir/proyeccion-14d8-demo.js — MiRenta 14 D N°8 · DEMO LOCAL (datos 100 % ficticios, nada se guarda)
   Candado 2 de 3: solo se activa en localhost / 127.0.0.1 / [::1] con ?demo=1.
   Imita las respuestas de las RPC renta_t8_* para revisar la pantalla sin Supabase. El «motor» de esta demo es una
   imitación mínima para que los botones respondan: NO es el cálculo real (el real vive en la base, motor t8-1).
   ============================================================ */
(function(){
'use strict';
var h=location.hostname;if(!(h==='localhost'||h==='127.0.0.1'||h==='[::1]'))return;
if(!/(?:^|[?&])demo=1(?:&|$)/.test(location.search.slice(1)))return;

var UTA=873624, TRAMOS=[[0,13.5,0,0],[13.5,30,.04,.54],[30,50,.08,1.74],[50,70,.135,4.49],[70,90,.23,11.14],[90,120,.304,17.8],[120,310,.35,23.32],[310,1e9,.4,38.82]];
function igc(b){var u=b/UTA;for(var i=0;i<TRAMOS.length;i++){var t=TRAMOS[i];if(u<=t[1])return Math.max(Math.round(b*t[2]-t[3]*UTA),0);}return 0;}
function rnd(){return Math.random().toString(16).slice(2,10);}
var hoy=new Date().toISOString();

var D={
  caso:{id:801,cliente_id:9801,anio_comercial:2026,anio_tributario:2027,regimen:'14D8',estado:'IN_PROGRESS',version:1},
  cliente:{id:9801,razon_social:'Estudio Demo Las Palmas SpA'},
  snap:1,
  comp:{origen:'ACREDITADO',composicion_estado:'ACREDITADA_CIERRE',creado_at:'2026-12-05T14:10:00Z',evidencia:{documento:'Estatutos y ficha SII al 31-12'}},
  filas:[
    {propietario_uid:'d3m0a1',rut:'11111122-7',nombre:'Socia Demo Uno',tipo:'PN',residencia:'RESIDENTE',pct_utilidades_sii:99,pct_capital_sii:99,pct_usado:99,pct_fundamento:'UTILIDADES_PACTO',validado_at:'2026-12-05T14:10:00Z'},
    {propietario_uid:'d3m0b2',rut:'12345670-K',nombre:'Socio Demo Dos',tipo:'PN',residencia:'RESIDENTE',pct_utilidades_sii:1,pct_capital_sii:1,pct_usado:1,pct_fundamento:'UTILIDADES_PACTO',validado_at:'2026-12-05T14:10:00Z'}
  ],
  ants:{d3m0a1:{antecedentes_id:1,creado_at:'2026-12-06T12:00:00Z',huella:'x',evidencia:{documento:'Certificados de sueldo y retenciones 2026 (enviados por la socia)'},
    datos:{completo:true,sin_otras_rentas:false,creditos_empresa:'SIN_CREDITOS',items:[{tipo:'RENTA_AFECTA',glosa:'Sueldos 2026 reajustados',monto:24000000},{tipo:'REBAJA',glosa:'Intereses dividendo hipotecario',monto:1500000},
      {tipo:'CREDITO_SIN_DEVOLUCION',glosa:'Crédito según certificado',monto:1200000},{tipo:'CREDITO_CON_DEVOLUCION',glosa:'Retenciones según certificado',monto:300000}]}}},
  corrida:null, sello:null, siguiente:4410
};
function sello(){return JSON.stringify([D.snap,D.filas,D.ants]);}

function asignar(m){   // resto mayor (imitación)
  var tot=0,out={},rest=[];D.filas.forEach(function(f){var x=m*f.pct_usado/100,b=Math.floor(x);out[f.propietario_uid]=b;tot+=b;rest.push([x-b,f.propietario_uid]);});
  rest.sort(function(a,b){return b[0]-a[0];});for(var i=0;i<Math.round(m-tot)&&i<rest.length;i++)out[rest[i][1]]++;return out;
}
function o(k,m,est,raz,expl){return {output_key:k,origen:/^actual/.test(k)?'ACTUAL':'FORECAST',monto:m,estado_dato:m==null?'PENDING':(est||'REVIEW'),evidence_level:'L2_RECONSTRUCTED',unknown_reasons:raz||[],dim:{},explicacion:expl||null};}
function proyectar(corte){
  var out=[], F=[['1600','Ingresos del giro percibidos',96000000,128000000],['1610','Total de ingresos anuales',96000000,128000000],['1616','Remuneraciones pagadas',-30000000,-40000000],
    ['1620','Arriendos pagados',-12000000,-16000000],['1625','Otros gastos deducibles de los ingresos',-18000000,-24000000],['1629','Total de egresos anuales',-60000000,-80000000],
    ['1630','Base imponible a asignar a propietarios',36000000,48000000]];
  F.forEach(function(x){out.push(o('actual.f22.'+x[0],x[2],0,0,x[1]));out.push(o('forecast.f22.'+x[0],x[3],0,0,x[1]));});
  out.push(o('actual.ppm.pagado_acreditado',2700000),o('actual.ppm.declarado_no_pagado',0),o('actual.ppm.sin_evidencia_pago',0),o('actual.ppm.ejercicio_anterior_excluido',410000),
    o('actual.ppm.reajuste',null,'PARAM_UNAVAILABLE',['PARAM_NO_ACTIVA:ppm.reajuste_factores']),o('actual.ppm.asignable',2700000),o('forecast.ppm.proyectado',900000),o('forecast.ppm.asignable',3600000),
    o('actual.retiros',8500000),o('forecast.perdida_empresa',0));
  var ba=asignar(36000000), bf=asignar(48000000), pa=asignar(2700000), pf=asignar(3600000), pro=D.comp.composicion_estado!=='ACREDITADA_CIERRE';
  D.filas.forEach(function(f){
    var u=f.propietario_uid, k=function(s){return 'prop.'+u+'.'+s;}, ok=f.tipo==='PN'&&f.residencia==='RESIDENTE', ep=f.tipo==='PJ'?'ALERTA_PJ':f.residencia==='NO_RESIDENTE'?'OUT_OF_SCOPE_NO_RESIDENTE':'BLOQUEADO_RESIDENCIA';
    var rz=pro?['COMPOSICION_PROYECTADA']:[];
    out.push(o(k('base_asignada_actual'),ba[u],0,rz),o(k('base_asignada_forecast'),bf[u],0,rz),o(k('ppm_asignado_actual'),pa[u],0,rz),o(k('ppm_asignado_forecast'),pf[u],0,rz));
    var i1=ok?igc(bf[u]):null;
    out.push(o(k('igc_solo_empresa'),i1,0,ok?rz.concat(['PARCIAL_SOLO_EMPRESA']):[ep]),o(k('saldo_solo_empresa'),i1==null?null:i1-pf[u],0,ok?rz.concat(['PARCIAL_SOLO_EMPRESA']):[ep]));
    var a=D.ants[u], s=function(t){return a?a.datos.items.filter(function(i){return i.tipo===t;}).reduce(function(x,i){return x+i.monto;},0):0;};
    var bp=ok&&a?Math.max(bf[u]+s('RENTA_AFECTA')-s('REBAJA'),0):null, i2=bp==null?null:igc(bp);
    var r2=!ok?[ep]:!a?['MISSING_DATA:antecedentes_personales']:rz.concat(a.datos.completo&&a.datos.creditos_empresa==='SIN_CREDITOS'?[]:['CONSOLIDADA_INCOMPLETA']);
    out.push(o(k('base_personal'),bp,0,r2),o(k('igc_consolidado'),i2,0,r2),o(k('saldo_consolidado'),i2==null?null:i2-Math.min(s('CREDITO_SIN_DEVOLUCION'),i2)-s('CREDITO_CON_DEVOLUCION')-pf[u],0,r2));
  });
  var bl=[{codigo:'RESULTADO_PRELIMINAR'},{codigo:'CPTS_NO_CALCULADO'},{codigo:'ART21_NO_CALCULADO'},{codigo:'RELACIONADAS_14A_NO_REVISADAS'},{codigo:'LAYOUT_NO_CERTIFICADO'},
    {codigo:'PPM_SIN_REAJUSTE'},{codigo:'REGLA_NO_ACTIVA',clave:'ppm.reajuste_factores'}];
  if(pro)bl.push({codigo:'COMPOSICION_PROYECTADA'});
  D.filas.forEach(function(f){if(f.tipo==='PJ')bl.push({codigo:'PROPIETARIO_ALERTA_PJ'});else if(f.residencia==='NO_RESIDENTE')bl.push({codigo:'PROPIETARIO_OUT_OF_SCOPE_NO_RESIDENTE'});else if(f.residencia!=='RESIDENTE')bl.push({codigo:'PROPIETARIO_BLOQUEADO_RESIDENCIA'});});
  D.corrida={id:D.siguiente++,motor:'T1_RLI_14D8',engine_version:'t8-1@1.0.0',cutoff_date:corte,resultado_estado:'PRELIMINARY',final_bloqueos:bl,finalizado_at:new Date().toISOString()};
  D.outputs=out;D.sello=sello();
}
proyectar('2026-09-30');D.corrida.finalizado_at='2026-12-08T13:05:00Z';

function rpc(fn,a){
  switch(fn){
    case 'renta_yo':return {id:1,rol:'master',es_master:true,nombre:'Master Demo'};
    case 'renta_t8_proyeccion_vigente':
      if(!D.corrida)return {estado:'SIN_PROYECCION'};
      var dif=[];if(D.sello!==sello()){var v=JSON.parse(D.sello);if(JSON.stringify([v[0],v[1]])!==JSON.stringify([D.snap,D.filas]))dif.push('propietarios');if(JSON.stringify(v[2])!==JSON.stringify(D.ants))dif.push('antecedentes');}
      return {estado:dif.length?'DESACTUALIZADA':'VIGENTE',motivo:null,cambios:dif,corrida:D.corrida,outputs:D.outputs};
    case 'renta_t8_propietarios_vigente':
      return {estado:'OK',snapshot_id:D.snap,origen:D.comp.origen,composicion_estado:D.comp.composicion_estado,creado_at:D.comp.creado_at,evidencia:D.comp.evidencia,huella:'demo',problemas:[],filas:JSON.parse(JSON.stringify(D.filas))};
    case 'renta_t8_antecedentes_vigentes':return JSON.parse(JSON.stringify(D.ants));
    case 'renta_t8_propietarios_capturar':return {snapshot_id:D.snap,sin_cambios:true,origen:D.comp.origen,composicion_estado:D.comp.composicion_estado};
    case 'renta_t8_propietarios_acreditar':
      if(a.p_base_snapshot_id!==D.snap)throw new Error('SNAPSHOT_DESACTUALIZADO: la composición cambió; recargue antes de acreditar');
      if(!a.p_evidencia||!a.p_evidencia.documento)throw new Error('EVIDENCIA_REQUERIDA: indique el documento de respaldo');
      a.p_filas.forEach(function(x){var f=D.filas.filter(function(y){return y.propietario_uid===x.propietario_uid;})[0];f.pct_usado=x.pct_usado;f.pct_fundamento=x.pct_fundamento;f.tipo=x.tipo;f.residencia=x.residencia;f.validado_at=hoy;});
      D.snap++;D.comp={origen:'ACREDITADO',composicion_estado:a.p_cierre?'ACREDITADA_CIERRE':'PROYECTADA',creado_at:hoy,evidencia:a.p_evidencia};
      return {snapshot_id:D.snap,composicion_estado:D.comp.composicion_estado,problemas:[]};
    case 'renta_t8_antecedentes_registrar':
      if(!a.p_evidencia||!a.p_evidencia.documento)throw new Error('EVIDENCIA_REQUERIDA: indique el respaldo');
      var prev=D.ants[a.p_propietario_uid];
      if(prev&&JSON.stringify(prev.datos)===JSON.stringify(a.p_datos))return {sin_cambios:true};
      D.ants[a.p_propietario_uid]={antecedentes_id:Date.now(),datos:a.p_datos,evidencia:a.p_evidencia,creado_at:hoy,huella:rnd()};
      return {antecedentes_id:1,sin_cambios:false};
    case 'renta_t8_proyectar':
      if(D.sello===sello())return {corrida_id:D.corrida.id,estado:'OK',reutilizada:true};
      proyectar(a.p_corte);return {corrida_id:D.corrida.id,estado:'OK',reutilizada:false,resultado:'PRELIMINARY'};
  }
  throw new Error('PGRST202 demo: función '+fn+' no simulada');
}
function get(path){
  if(/^renta_casos/.test(path))return [D.caso];
  if(/^clientes/.test(path))return [D.cliente];
  return [];
}
function demora(v){return new Promise(function(ok,ko){setTimeout(function(){try{ok(typeof v==='function'?v():v);}catch(e){ko(e);}},250);});}
window.MR_T8_DEMO_API={rpc:function(fn,a){return demora(function(){return rpc(fn,a||{});});},get:function(p){return demora(function(){return get(p);});}};
})();
