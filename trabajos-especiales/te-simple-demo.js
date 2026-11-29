/* ============================================================
   trabajos-especiales/te-simple-demo.js — MODO DEMOSTRACIÓN de Trabajos especiales SIMPLE (datos 100 % ficticios)
   Candado 2 de 3: solo se define en localhost / 127.0.0.1 / [::1]. No se conecta a Supabase; nada se guarda (todo en memoria).
   Empresas y personas inventadas; RUT ficticios. Imita las reglas de la migración 202611291100_te_simple:
   quién ve / quién edita, plazos encadenados, semáforo, bitácora, cobro SOLO Master y estado del pago leído de Cobranza.
   ============================================================ */
(function(){
'use strict';
var h=location.hostname;if(!(h==='localhost'||h==='127.0.0.1'||h==='[::1]'))return;
var G=window.GC, HOY=G.hoyCL();
function addD(iso,n){var d=new Date(String(iso).slice(0,10)+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+Number(n||0));return d.toISOString().slice(0,10);}
function ts(dias){return addD(HOY,dias)+'T13:00:00Z';}
function ok(x){return new Promise(function(r){setTimeout(function(){r(x===undefined?null:JSON.parse(JSON.stringify(x)));},140);});}
function err(cod){var e=new Error(cod);e.srv={code:'P0001',message:cod,status:400};return new Promise(function(_,rj){setTimeout(function(){rj(e);},140);});}
function dv(n){var s=0,m=2;String(n).split('').reverse().forEach(function(c){s+=Number(c)*m;m=m===7?2:m+1;});var r=11-(s%11);return r===11?'0':r===10?'K':String(r);}

/* ── Personas y clientes ficticios ── */
var EQ=[{id:1,nombre:'Master (demo)',rol:'master'},{id:2,nombre:'Analista Contable (demo)',rol:'contable'},{id:3,nombre:'Analista RR. HH. (demo)',rol:'rrhh'},{id:4,nombre:'Comercial (demo)',rol:'comercial'}];
var ROLES={master:{id:1,es_master:true,comercial:false,crear:true},analista:{id:2,es_master:false,comercial:false,crear:false},comercial:{id:4,es_master:false,comercial:true,crear:true}};
var ROL='master';
function yo(){return ROLES[ROL];}
function nom(id){var u=EQ.find(function(x){return x.id===Number(id);});return u?u.nombre:null;}
var CLI=[[101,'Panadería Trigo Dorado SpA'],[102,'Taller Mecánico Piñón Ltda.'],[103,'Estudio Gráfico Tinta Azul SpA'],[104,'Minimarket Las Palmas EIRL'],[105,'Transportes Ruta Norte SpA']]
  .map(function(c){var n=76100000+c[0]*913;return {id:c[0],razon_social:c[1],rut:n+'-'+dv(n)};});

/* ── Tipos (mismas etapas que la semilla) ── */
var ppid=1000, plid=500, TIPOS=[];
function tipo(id,nombre,desc,etapas){var pl=++plid;TIPOS.push({id:id,nombre:nombre,descripcion:desc,activo:true,versiones:[{version:1,plantilla_id:pl,etapas:etapas.map(function(e){return {plantilla_paso_id:++ppid,nombre:e[0],plazo_dias:e[1],visible_cliente:true,texto_cliente:e[2]};})}]});}
tipo(1,'Regularización F29','Declaraciones de IVA pendientes: multas, intereses, declaración, pago o convenio y certificado.',[['Revisar F29 pendientes y antecedentes',3,'Revisión de tus declaraciones de IVA pendientes'],['Calcular multas, reajustes e intereses',2,'Cálculo de multas e intereses'],
  ['Declarar los F29 en el SII',3,'Declaración de los F29 en el SII'],['Pago o convenio en la TGR',5,'Pago o convenio en la Tesorería'],['Entregar certificado y comprobantes',2,'Entrega de certificados y comprobantes']]);
tipo(2,'Regularización de renta','F22 con observaciones o sin declarar: revisión, rectificatoria o declaración, pago o convenio y entrega.',[['Revisar F22 y observaciones del SII',3,'Revisión de tu declaración de renta y observaciones del SII'],
  ['Rectificar o declarar el F22 en el SII',5,'Rectificación o declaración de renta en el SII'],['Pago o convenio en la TGR',5,'Pago o convenio en la Tesorería'],['Entregar comprobantes',2,'Entrega de comprobantes']]);
tipo(3,'Inicio / término de giro','Inicio de actividades o término de giro ante el SII.',[['Reunir antecedentes',3,'Revisión de antecedentes'],['Trámite en el SII',2,'Trámite presentado en el SII'],['Seguimiento y respuesta del SII',10,'Seguimiento de la respuesta del SII'],['Entregar resolución y documentos',2,'Entrega de la resolución y documentos']]);
tipo(4,'Constitución / modificación de sociedad','Escritura o modificación, firma, notaría y registro, trámites en el SII y entrega de la carpeta.',[['Borrador de estatutos o de la modificación',5,'Redacción del borrador'],['Revisión y firma de los socios',5,'Revisión y firma de los socios'],
  ['Notaría y registro (Conservador, Diario Oficial o RES)',10,'Notaría e inscripción en el registro'],['Trámites en el SII (inicio de actividades o aviso de modificación)',5,'Trámites en el SII'],['Entregar la carpeta legal',2,'Entrega de la carpeta legal de tu empresa']]);
function ultima(t){return t.versiones[t.versiones.length-1];}

/* ── Trabajos ── */
var T=[], tid=40, pid=7000, evid=1, cor=40, COBROS={}, PAGOS=[], pgid=300;
var DOCS=[{id:9001,cliente_id:101,folio:'16.501',concepto:'Trabajo especial · anticipo',monto:120000,saldo:120000,pagado:0,estado:'PENDIENTE',fecha_emision:addD(HOY,-6),fecha_vencimiento:addD(HOY,4),pagado_fecha:null},
  {id:9002,cliente_id:101,folio:'16.388',concepto:'Servicio contable noviembre',monto:89000,saldo:0,pagado:89000,estado:'PAGADO',fecha_emision:addD(HOY,-25),fecha_vencimiento:addD(HOY,-15),pagado_fecha:addD(HOY,-14)},
  {id:9003,cliente_id:104,folio:'16.420',concepto:'Trabajo especial',monto:180000,saldo:0,pagado:180000,estado:'PAGADO',fecha_emision:addD(HOY,-20),fecha_vencimiento:addD(HOY,-10),pagado_fecha:addD(HOY,-11)}];
function ev(t,tipo,actor,det){t.ev.unshift({id:evid++,tipo:tipo,at:new Date().toISOString(),actor:actor?'usuario':'servicio',autor:actor?nom(actor):null,detalle:det||{}});}
function recalc(t){var acc=t.inicio;t.pasos.filter(function(p){return p.estado==='PENDIENTE'||p.estado==='HECHO';}).sort(function(a,b){return a.orden-b.orden;}).forEach(function(p){acc=addD(acc,p.plazo_dias);p.vence_el=acc;});t.entrega_estimada=acc;}
function ordenar(t){
  var pend=t.pasos.filter(function(p){return p.estado==='PENDIENTE';}).sort(function(a,b){return a.orden-b.orden;});
  if(!pend.some(function(p){return p.situacion==='EN_CURSO';})){var f=pend.find(function(p){return p.situacion==='PENDIENTE';});if(f)f.situacion='EN_CURSO';}
  var b=pend.find(function(p){return p.situacion==='BLOQUEADA';});t.estatus=b?'BLOQUEADO':'EN_CURSO';t.estatus_motivo=b?b.nombre+': '+b.motivo:null;
}
function crear(o){
  var t={id:++tid,codigo:'TE-2026-'+String(++cor).padStart(3,'0'),modalidad:'SIMPLE',cliente_id:o.cliente_id||null,externo:o.externo||null,tipo_id:o.tipo_id||null,tipo_version:o.version||null,
    titulo:o.titulo,nota:o.nota||null,responsable_id:o.responsable_id,creado_por:o.creado_por,creado_at:ts(o.dias||0),inicio:addD(HOY,o.dias||0),etapa:'EN_EJECUCION',estatus:'EN_CURSO',estatus_motivo:null,
    terminado_at:null,cerrado_at:null,cierre_tipo:null,pasos:[],ev:[]};
  o.etapas.forEach(function(e,i){t.pasos.push({id:++pid,orden:(i+1)*10,nombre:e.nombre,plazo_dias:e.plazo_dias,visible_cliente:!!e.visible_cliente,texto_cliente:e.visible_cliente?(e.texto_cliente||e.nombre):null,
    origen:e.plantilla_paso_id?'PLANTILLA':'EXTRA',estado:'PENDIENTE',situacion:'PENDIENTE',motivo:null,hecho_at:null,hecho_por:null,saltado_motivo:null,comentarios:0});});
  recalc(t);ordenar(t);T.push(t);ev(t,'TRABAJO_SIMPLE_CREADO',o.creado_por,{codigo:t.codigo,etapas:t.pasos.length});return t;
}
function hecho(t,i,dias){var p=t.pasos[i];p.estado='HECHO';p.hecho_at=ts(dias);p.hecho_por=nom(t.responsable_id);p.situacion='PENDIENTE';ev(t,'PASO_HECHO',t.responsable_id,{paso_id:p.id,nombre:p.nombre});ordenar(t);}
(function(){
  var a=crear({cliente_id:101,tipo_id:1,version:1,titulo:'Regularización F29 de 2024 y 2025',etapas:ultima(TIPOS[0]).etapas,responsable_id:2,creado_por:1,dias:-9});hecho(a,0,-7);hecho(a,1,-5);
  var b=crear({cliente_id:102,tipo_id:2,version:1,titulo:'Rectificatoria de renta AT2025',etapas:ultima(TIPOS[1]).etapas,responsable_id:2,creado_por:4,dias:-3});
  b.pasos[0].situacion='BLOQUEADA';b.pasos[0].motivo='Falta que el cliente envíe sus cartolas';ev(b,'PASO_BLOQUEADO',2,{paso_id:b.pasos[0].id,nombre:b.pasos[0].nombre,motivo:b.pasos[0].motivo});ordenar(b);
  var c=crear({externo:{rut:'15.111.222-'+dv(15111222),razon_social:'Emprendimiento Mar Azul (por constituir)',email:'contacto@ejemplo.test',telefono:'+56 9 0000 0000'},tipo_id:4,version:1,
    titulo:'Constitución de SpA',etapas:ultima(TIPOS[3]).etapas,responsable_id:3,creado_por:4,dias:-1});
  var d=crear({cliente_id:104,tipo_id:3,version:1,titulo:'Término de giro',etapas:ultima(TIPOS[2]).etapas,responsable_id:2,creado_por:1,dias:-20});
  d.pasos.forEach(function(_,i){hecho(d,i,-20+i*4);});d.etapa='TERMINADO';d.terminado_at=ts(-1);ev(d,'SIMPLE_TERMINADO',2,{});
  // Vence hoy: ajusta el inicio del trabajo b para que su 1.ª etapa venza hoy
  b.inicio=addD(HOY,-3);recalc(b);
  COBROS[a.id]={valor:420000,forma_pago:'ANTICIPO',anticipo_pct:30,n_cuotas:2,primer_vencimiento:addD(HOY,-6),dias_entre_cuotas:30,costo_adicional:0,costo_detalle:null,bono_tipo:'PORCENTAJE',bono_valor:10,bono_beneficiario:2,nota:null,definido_por:1,definido_at:ts(-9)};
  PAGOS.push({id:++pgid,trabajo_id:a.id,n:1,concepto:'Anticipo (30 %)',monto:126000,vence_el:addD(HOY,-6),estado:'VIGENTE',doc:null},{id:++pgid,trabajo_id:a.id,n:2,concepto:'Saldo al terminar',monto:294000,vence_el:null,estado:'VIGENTE',doc:null});
  COBROS[d.id]={valor:180000,forma_pago:'CONTADO',anticipo_pct:null,n_cuotas:1,primer_vencimiento:addD(HOY,-20),dias_entre_cuotas:30,costo_adicional:12000,costo_detalle:'Notaría',bono_tipo:null,bono_valor:null,bono_beneficiario:null,nota:null,definido_por:1,definido_at:ts(-20)};
  PAGOS.push({id:++pgid,trabajo_id:d.id,n:1,concepto:'Pago único',monto:180000,vence_el:addD(HOY,-20),estado:'VIGENTE',doc:9003});
})();

/* ── Reglas ── */
function comercial(){return yo().comercial;}
function puedeVer(t){var y=yo();return y.es_master||t.responsable_id===y.id||t.creado_por===y.id||comercial();}
function editor(t){var y=yo();return y.es_master||t.responsable_id===y.id;}
function trab(id){return T.find(function(x){return x.id===Number(id);});}
function cliNom(t){var c=CLI.find(function(x){return x.id===t.cliente_id;});return c?c.razon_social:(t.externo&&t.externo.razon_social)||'Cliente';}
function activos(t){return t.pasos.filter(function(p){return p.estado!=='QUITADO';}).sort(function(a,b){return a.orden-b.orden;});}
function resumen(t){
  var p=activos(t),pend=p.filter(function(x){return x.estado==='PENDIENTE';}),act=pend.slice().sort(function(a,b){return (b.situacion==='EN_CURSO')-(a.situacion==='EN_CURSO')||a.orden-b.orden;})[0];
  var hechas=p.filter(function(x){return x.estado!=='PENDIENTE';}).length;
  return {avance:p.length?Math.round(100*hechas/p.length):null,total:p.length,hechas:hechas,atrasadas:pend.filter(function(x){return x.vence_el<HOY;}).length,bloqueadas:pend.filter(function(x){return x.situacion==='BLOQUEADA';}).length,
    etapa_actual:act?act.nombre:null,etapa_actual_vence:act?act.vence_el:null,
    semaforo:t.etapa==='TERMINADO'||t.cerrado_at?'terminado':pend.some(function(x){return x.vence_el<HOY;})?'atrasado':pend.some(function(x){return x.vence_el===HOY;})?'vence_hoy':'a_tiempo'};
}
function fila(t){var r=resumen(t),y=yo();var ty=TIPOS.find(function(x){return x.id===t.tipo_id;});
  return Object.assign({id:t.id,codigo:t.codigo,modalidad:'SIMPLE',cliente:cliNom(t),externo:!t.cliente_id,titulo:t.titulo,tipo:ty?ty.nombre:null,tipo_id:t.tipo_id,responsable_id:t.responsable_id,
    responsable:nom(t.responsable_id),es_mio:t.responsable_id===y.id,etapa:t.etapa,estatus:t.estatus,entrega_estimada:t.entrega_estimada,creado_at:t.creado_at,terminado_at:t.terminado_at,cerrado_at:t.cerrado_at,cierre_tipo:t.cierre_tipo},r);}
function abierto(t){if(!t)return 'TRABAJO_NO_EXISTE';if(t.cerrado_at)return 'TRABAJO_CERRADO';return null;}
function validarEtapas(l){if(!Array.isArray(l)||!l.length||l.length>40)return null;for(var i=0;i<l.length;i++){var e=l[i];if(!e||String(e.nombre||'').trim().length<3||!(e.plazo_dias>=0&&e.plazo_dias<=365))return null;}return l;}
function ficha(t){
  var y=yo(),ty=TIPOS.find(function(x){return x.id===t.tipo_id;});
  return {trabajo:Object.assign({id:t.id,codigo:t.codigo,cliente:cliNom(t),cliente_id:t.cliente_id,externo:!t.cliente_id,externo_rut:t.externo&&t.externo.rut,externo_email:t.externo&&t.externo.email,externo_telefono:t.externo&&t.externo.telefono,
      titulo:t.titulo,nota:t.nota,tipo:ty?ty.nombre:null,tipo_id:t.tipo_id,tipo_version:t.tipo_version,responsable_id:t.responsable_id,responsable:nom(t.responsable_id),creado_por:nom(t.creado_por),creado_at:t.creado_at,
      iniciado_el:t.inicio,entrega_estimada:t.entrega_estimada,etapa:t.etapa,estatus:t.estatus,estatus_motivo:t.estatus_motivo,terminado_at:t.terminado_at,cerrado_at:t.cerrado_at,cierre_tipo:t.cierre_tipo},resumen(t)),
    etapas:t.pasos.filter(function(p){return p.estado!=='QUITADO';}).sort(function(a,b){return a.orden-b.orden;}).map(function(p){return {id:p.id,orden:p.orden,nombre:p.nombre,plazo_dias:p.plazo_dias,vence_el:p.vence_el,estado:p.estado,
      situacion:p.situacion,motivo:p.motivo,visible_cliente:p.visible_cliente,texto_cliente:p.texto_cliente,origen:p.origen,hecho_at:p.hecho_at,hecho_por:p.hecho_por,saltado_motivo:p.saltado_motivo,comentarios:p.comentarios,
      semaforo:p.estado!=='PENDIENTE'?'hecha':p.vence_el<HOY?'atrasada':p.vence_el===HOY?'vence_hoy':'a_tiempo'};}),
    bitacora:t.ev,permisos:{editar:!t.cerrado_at&&editor(t),comentar:!t.cerrado_at,master:y.es_master,cobro:y.es_master}};
}
function cobroVer(t){
  var c=COBROS[t.id],pg=PAGOS.filter(function(p){return p.trabajo_id===t.id&&p.estado==='VIGENTE';}).sort(function(a,b){return a.n-b.n;});
  var pagos=pg.map(function(p){var d=DOCS.find(function(x){return x.id===p.doc;});
    return {id:p.id,n:p.n,concepto:p.concepto,monto:p.monto,vence_el:p.vence_el,documento_id:p.doc,folio:d&&d.folio,doc_estado:d&&d.estado,pagado_el:d&&d.pagado_fecha,
      estado:!d?(p.vence_el&&p.vence_el<HOY?'vencido_sin_factura':'sin_factura'):d.estado==='PAGADO'?'conciliado':d.pagado>0?'parcial':d.fecha_vencimiento<HOY?'vencido':'pendiente'};});
  return {trabajo_id:t.id,codigo:t.codigo,cliente_id:t.cliente_id,definido:!!c,
    cobro:c?Object.assign({},c,{bono_beneficiario:nom(c.bono_beneficiario),definido_por:nom(c.definido_por),bono_monto:c.bono_tipo==='MONTO'?c.bono_valor:c.bono_tipo==='PORCENTAJE'?Math.round(c.valor*c.bono_valor/100):null}):null,
    pagos:pagos,conciliado:pagos.filter(function(p){return p.estado==='conciliado';}).reduce(function(s,p){return s+p.monto;},0),
    facturas:t.cliente_id?DOCS.filter(function(d){return d.cliente_id===t.cliente_id&&!PAGOS.some(function(p){return p.doc===d.id&&p.estado==='VIGENTE';});}).map(function(d){return {id:d.id,folio:d.folio,concepto:d.concepto,monto:d.monto,saldo:d.saldo,estado:d.estado,emitida_el:d.fecha_emision,vence_el:d.fecha_vencimiento};}):[]};
}

window.TES_DEMO_API={
  yo:function(){var y=yo();return ok({usuario_id:y.id,nombre:nom(y.id),es_master:y.es_master,puede_crear:y.crear,comercial:y.comercial,formal:y.es_master});},
  tablero:function(cerrados){return ok(T.filter(function(t){return puedeVer(t)&&(cerrados||!t.cerrado_at);}).sort(function(a,b){return b.id-a.id;}).map(fila));},
  opciones:function(){if(!yo().crear)return err('SIN_PERMISO');
    return ok({tipos:TIPOS.filter(function(t){return t.activo;}).map(function(t){var v=ultima(t);return {id:t.id,nombre:t.nombre,descripcion:t.descripcion,version:v.version,plantilla_id:v.plantilla_id,etapas:v.etapas};}),
      responsables:EQ.map(function(u){return {id:u.id,nombre:u.nombre,rol:u.rol};}),clientes:CLI});},
  ficha:function(id){var t=trab(id);if(!t||!puedeVer(t))return err('TRABAJO_NO_EXISTE');return ok(ficha(t));},
  rpc:function(fn,a){
    var y=yo(),t,p,e;
    switch(fn){
      case 'te_simple_crear':{
        if(!y.crear)return err('SIN_PERMISO');var q=a.p;if(!validarEtapas(q.etapas))return err('ETAPAS_INVALIDAS');if(!q.responsable_id)return err('RESPONSABLE_INVALIDO');
        var ty=q.tipo_id?TIPOS.find(function(x){return x.id===q.tipo_id;}):null, ver=ty?ultima(ty).version:null;
        if(q.guardar_tipo==='NUEVO'){if(TIPOS.some(function(x){return x.nombre.toLowerCase()===String(q.tipo_nombre).toLowerCase();}))return err('TIPO_YA_EXISTE');
          tipo(TIPOS.length+1,q.tipo_nombre,null,q.etapas.map(function(x){return [x.nombre,x.plazo_dias,x.texto_cliente||x.nombre];}));ty=TIPOS[TIPOS.length-1];ver=1;}
        else if(q.guardar_tipo==='ACTUALIZAR'&&ty){ty.versiones.push({version:ultima(ty).version+1,plantilla_id:++plid,etapas:q.etapas.map(function(x){return {plantilla_paso_id:++ppid,nombre:x.nombre,plazo_dias:x.plazo_dias,visible_cliente:x.visible_cliente,texto_cliente:x.visible_cliente?(x.texto_cliente||x.nombre):null};})});ver=ultima(ty).version;}
        var ext=q.externo?{rut:q.externo.rut,razon_social:q.externo.razon_social,email:q.externo.email,telefono:q.externo.telefono}:null;
        if(ext&&CLI.some(function(c){return c.rut.replace(/\./g,'')===String(ext.rut).replace(/\./g,'');}))return err('CLIENTE_YA_EXISTE');
        t=crear({cliente_id:q.cliente_id,externo:ext,tipo_id:ty?ty.id:null,version:ver,titulo:q.titulo||(ty&&ty.nombre),nota:q.nota,etapas:q.etapas,responsable_id:q.responsable_id,creado_por:y.id,dias:0});
        return ok({trabajo_id:t.id,codigo:t.codigo,entrega_estimada:t.entrega_estimada});}
      case 'te_simple_paso_estado':{
        t=T.find(function(x){return x.pasos.some(function(z){return z.id===a.p_paso;});});var ab=abierto(t);if(ab)return err(ab);if(!editor(t))return err('SOLO_RESPONSABLE');if(t.etapa!=='EN_EJECUCION')return err('NO_EN_EJECUCION');
        p=t.pasos.find(function(z){return z.id===a.p_paso;});
        if(a.p_estado==='HECHO'){if(p.estado!=='PENDIENTE')return err('PASO_NO_PENDIENTE');p.estado='HECHO';p.hecho_at=new Date().toISOString();p.hecho_por=nom(y.id);p.situacion='PENDIENTE';p.motivo=null;ev(t,'PASO_HECHO',y.id,{paso_id:p.id,nombre:p.nombre});}
        else if(a.p_estado==='EN_CURSO'){t.pasos.forEach(function(z){if(z.situacion==='EN_CURSO'&&z.estado==='PENDIENTE')z.situacion='PENDIENTE';});p.situacion='EN_CURSO';p.motivo=null;ev(t,'PASO_EN_CURSO',y.id,{paso_id:p.id,nombre:p.nombre});}
        else if(a.p_estado==='BLOQUEADA'){if(!a.p_motivo||a.p_motivo.length<3)return err('MOTIVO_OBLIGATORIO');p.situacion='BLOQUEADA';p.motivo=a.p_motivo;ev(t,'PASO_BLOQUEADO',y.id,{paso_id:p.id,nombre:p.nombre,motivo:a.p_motivo});}
        else if(a.p_estado==='PENDIENTE'){if(p.estado==='HECHO'){if(!a.p_motivo||a.p_motivo.length<3)return err('MOTIVO_OBLIGATORIO');p.estado='PENDIENTE';p.hecho_at=null;p.hecho_por=null;ev(t,'PASO_DESMARCADO',y.id,{paso_id:p.id,nombre:p.nombre,motivo:a.p_motivo});}
          else{p.situacion='PENDIENTE';p.motivo=null;ev(t,'PASO_PENDIENTE',y.id,{paso_id:p.id,nombre:p.nombre});}}
        ordenar(t);return ok({paso_id:p.id});}
      case 'te_simple_comentar':{t=trab(a.p_trabajo);var ab2=abierto(t);if(ab2)return err(ab2);if(!puedeVer(t))return err('SIN_PERMISO');if(!a.p_texto||a.p_texto.length<2)return err('COMENTARIO_OBLIGATORIO');
        p=a.p_paso?t.pasos.find(function(z){return z.id===a.p_paso;}):null;if(p)p.comentarios++;ev(t,'COMENTARIO',y.id,{paso_id:a.p_paso,nombre:p&&p.nombre,texto:a.p_texto});return ok({ok:true});}
      case 'te_simple_paso_agregar':{t=trab(a.p_trabajo);var ab3=abierto(t);if(ab3)return err(ab3);if(!editor(t))return err('SOLO_RESPONSABLE');e=a.p;
        var ord;if(e.despues_de){var ref=t.pasos.find(function(z){return z.id===e.despues_de;});var sig=t.pasos.filter(function(z){return z.orden>ref.orden;}).map(function(z){return z.orden;}).sort(function(x,z){return x-z;})[0];ord=sig?(ref.orden+sig)/2:ref.orden+10;}
        else ord=Math.max.apply(null,t.pasos.map(function(z){return z.orden;}))+10;
        t.pasos.push({id:++pid,orden:ord,nombre:e.nombre,plazo_dias:e.plazo_dias,visible_cliente:e.visible_cliente,texto_cliente:e.visible_cliente?(e.texto_cliente||e.nombre):null,origen:'EXTRA',estado:'PENDIENTE',situacion:'PENDIENTE',motivo:null,comentarios:0});
        recalc(t);ordenar(t);ev(t,'PASO_EXTRA_AGREGADO',y.id,{nombre:e.nombre,plazo_dias:e.plazo_dias});return ok({});}
      case 'te_simple_paso_quitar':{t=T.find(function(x){return x.pasos.some(function(z){return z.id===a.p_paso;});});if(!editor(t))return err('SOLO_RESPONSABLE');if(!a.p_motivo||a.p_motivo.length<10)return err('MOTIVO_OBLIGATORIO');
        p=t.pasos.find(function(z){return z.id===a.p_paso;});if(activos(t).filter(function(z){return z.estado!=='SALTADO';}).length<=1)return err('ULTIMA_ETAPA');
        if(p.origen==='EXTRA')p.estado='QUITADO';else{p.estado='SALTADO';p.saltado_motivo=a.p_motivo;}p.situacion='PENDIENTE';recalc(t);ordenar(t);ev(t,'PASO_QUITADO',y.id,{nombre:p.nombre,motivo:a.p_motivo});return ok({});}
      case 'te_simple_terminar':{t=trab(a.p_trabajo);if(!editor(t))return err('SOLO_RESPONSABLE');if(t.pasos.some(function(z){return z.estado==='PENDIENTE';}))return err('ETAPAS_PENDIENTES');
        t.etapa='TERMINADO';t.terminado_at=new Date().toISOString();t.estatus='EN_CURSO';ev(t,'SIMPLE_TERMINADO',y.id,{});return ok({});}
      case 'te_simple_reabrir':{t=trab(a.p_trabajo);if(!editor(t))return err('SOLO_RESPONSABLE');t.etapa='EN_EJECUCION';t.terminado_at=null;ev(t,'SIMPLE_REABIERTO',y.id,{motivo:a.p_motivo});return ok({});}
      case 'te_simple_cerrar':{if(!y.es_master)return err('SOLO_MASTER');t=trab(a.p_trabajo);if(a.p_tipo==='COMPLETO'&&t.etapa!=='TERMINADO')return err('NO_TERMINADO');
        if(a.p_tipo==='CANCELADO')PAGOS.forEach(function(x){if(x.trabajo_id===t.id&&!x.doc)x.estado='ANULADO';});
        t.cerrado_at=new Date().toISOString();t.cierre_tipo=a.p_tipo==='COMPLETO'?'COMPLETO':'SIN_COMPLETAR';ev(t,'TRABAJO_CERRADO',y.id,{tipo:a.p_tipo,motivo:a.p_detalle});return ok({});}
      case 'te_simple_reasignar':{if(!y.es_master)return err('SOLO_MASTER');t=trab(a.p_trabajo);ev(t,'REASIGNADO',y.id,{desde:t.responsable_id,hacia:a.p_usuario});t.responsable_id=a.p_usuario;return ok({});}
      case 'te_simple_tipo_guardar':{if(!y.crear)return err('SIN_PERMISO');var tt=a.p_tipo?TIPOS.find(function(x){return x.id===a.p_tipo;}):null;
        if(!tt){if(TIPOS.some(function(x){return x.nombre.toLowerCase()===String(a.p_nombre).toLowerCase();}))return err('TIPO_YA_EXISTE');tipo(TIPOS.length+1,a.p_nombre,a.p_descripcion,a.p_etapas.map(function(x){return [x.nombre,x.plazo_dias,x.texto_cliente||x.nombre];}));tt=TIPOS[TIPOS.length-1];if(!a.p_etapas.every(function(x){return x.visible_cliente;}))ultima(tt).etapas.forEach(function(x,i){x.visible_cliente=a.p_etapas[i].visible_cliente;});return ok({tipo_id:tt.id,version:1});}
        tt.nombre=a.p_nombre;tt.descripcion=a.p_descripcion;tt.versiones.push({version:ultima(tt).version+1,plantilla_id:++plid,etapas:a.p_etapas.map(function(x){return {plantilla_paso_id:++ppid,nombre:x.nombre,plazo_dias:x.plazo_dias,visible_cliente:x.visible_cliente,texto_cliente:x.visible_cliente?(x.texto_cliente||x.nombre):null};})});
        return ok({tipo_id:tt.id,version:ultima(tt).version});}
      case 'te_simple_tipo_activar':{if(!y.es_master)return err('SOLO_MASTER');var t2=TIPOS.find(function(x){return x.id===a.p_tipo;});t2.activo=!!a.p_activo;return ok({});}
      case 'te_simple_cobro_ver':{if(!y.es_master)return err('SOLO_MASTER');return ok(cobroVer(trab(a.p_trabajo)));}
      case 'te_simple_cobro_definir':{if(!y.es_master)return err('SOLO_MASTER');t=trab(a.p_trabajo);var q2=a.p,old=COBROS[t.id];
        if(t.responsable_id===y.id&&q2.bono_tipo)return err('BONIFICACION_PROPIA');
        if(q2.bono_tipo==='MONTO'&&q2.bono_valor>q2.valor)return err('BONO_INVALIDO');
        var n=q2.forma_pago==='CONTADO'?1:q2.forma_pago==='ANTICIPO'?2:q2.n_cuotas, dias=q2.dias_entre_cuotas||30, pv=q2.primer_vencimiento||HOY;
        var cambia=!old||old.valor!==q2.valor||old.forma_pago!==q2.forma_pago||old.n_cuotas!==n||String(old.anticipo_pct||'')!==String(q2.anticipo_pct||'')||old.primer_vencimiento!==pv||old.dias_entre_cuotas!==dias;
        if(cambia&&PAGOS.some(function(x){return x.trabajo_id===t.id&&x.estado==='VIGENTE'&&x.doc;}))return err('COBRO_CON_FACTURAS');
        COBROS[t.id]={valor:q2.valor,forma_pago:q2.forma_pago,anticipo_pct:q2.anticipo_pct||null,n_cuotas:n,primer_vencimiento:pv,dias_entre_cuotas:dias,costo_adicional:q2.costo_adicional||0,costo_detalle:q2.costo_detalle||null,
          bono_tipo:q2.bono_tipo||null,bono_valor:q2.bono_valor||null,bono_beneficiario:q2.bono_tipo?t.responsable_id:null,nota:q2.nota||null,definido_por:y.id,definido_at:new Date().toISOString()};
        if(cambia){PAGOS.forEach(function(x){if(x.trabajo_id===t.id)x.estado='ANULADO';});
          if(q2.forma_pago==='CONTADO')PAGOS.push({id:++pgid,trabajo_id:t.id,n:1,concepto:'Pago único',monto:q2.valor,vence_el:pv,estado:'VIGENTE',doc:null});
          else if(q2.forma_pago==='ANTICIPO'){var an=Math.round(q2.valor*q2.anticipo_pct/100);PAGOS.push({id:++pgid,trabajo_id:t.id,n:1,concepto:'Anticipo ('+q2.anticipo_pct+' %)',monto:an,vence_el:pv,estado:'VIGENTE',doc:null},{id:++pgid,trabajo_id:t.id,n:2,concepto:'Saldo al terminar',monto:q2.valor-an,vence_el:null,estado:'VIGENTE',doc:null});}
          else{var b=Math.floor(q2.valor/n);for(var i=1;i<=n;i++)PAGOS.push({id:++pgid,trabajo_id:t.id,n:i,concepto:'Cuota '+i+' de '+n,monto:i===n?q2.valor-b*(n-1):b,vence_el:addD(pv,(i-1)*dias),estado:'VIGENTE',doc:null});}}
        ev(t,'COBRO_DEFINIDO',y.id,{});return ok(cobroVer(t));}
      case 'te_simple_pago_vincular':{if(!y.es_master)return err('SOLO_MASTER');var pg=PAGOS.find(function(x){return x.id===a.p_pago;});t=trab(pg.trabajo_id);
        if(a.p_documento){var d=DOCS.find(function(x){return x.id===a.p_documento;});if(!d||d.cliente_id!==t.cliente_id)return err('FACTURA_INVALIDA');pg.doc=d.id;}else pg.doc=null;return ok(cobroVer(t));}
    }
    return err('NO_DISPONIBLE_EN_DEMO');
  }
};
window.TES_DEMO_UI=function(alCambiar){
  var top=document.querySelector('.topbar');if(!top)return;var w=document.createElement('div');w.className='gc-vercomo';
  w.innerHTML='<span>Ver como</span><div class="gc-seg" role="group" aria-label="Ver como (demo)">'+[['master','Master'],['analista','Analista responsable'],['comercial','Comercial']].map(function(r){
    return '<button type="button" class="fb'+(r[0]===ROL?' on':'')+'" data-rol="'+r[0]+'" aria-pressed="'+(r[0]===ROL)+'">'+r[1]+'</button>';}).join('')+'</div>';
  top.appendChild(w);
  w.addEventListener('click',function(e){var b=e.target.closest('[data-rol]');if(!b)return;ROL=b.getAttribute('data-rol');w.querySelectorAll('[data-rol]').forEach(function(x){var on=x===b;x.classList.toggle('on',on);x.setAttribute('aria-pressed',on);});alCambiar();});
};
})();
