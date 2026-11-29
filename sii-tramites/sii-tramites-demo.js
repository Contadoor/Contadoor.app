/* ============================================================
   sii-tramites/sii-tramites-demo.js — MODO DEMOSTRACIÓN de Trámites SII (datos 100 % ficticios)
   Candado 2 de 3: solo se define en localhost / 127.0.0.1 / [::1]. No se conecta a Supabase; nada se guarda
   (todo vive en memoria y se pierde al recargar). Empresas, personas, números y textos INVENTADOS.
   Imita las reglas de la migración 202611291500_sii_peticiones (vigencia, semáforo, atender/reabrir, permisos por cartera).
   ============================================================ */
(function(){
'use strict';
var h=location.hostname;if(!(h==='localhost'||h==='127.0.0.1'||h==='[::1]'))return;
var G=window.GC, HOY=G.hoyCL();
function ok(x){return new Promise(function(r){setTimeout(function(){r(JSON.parse(JSON.stringify(x)));},160);});}
function no(cod){return ok({ok:false,codigo:cod});}
function exc(cod){var e=new Error(cod);e.srv={code:'42501',message:cod,status:403};return new Promise(function(_,rj){setTimeout(function(){rj(e);},160);});}
function dia(n){var d=new Date(HOY+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
function dma(iso){return iso.slice(8,10)+'/'+iso.slice(5,7)+'/'+iso.slice(0,4);}

var EQ={1:'Master Demo',2:'Asesora Contable Demo',3:'Asesor RR. HH. Demo',5:'Otro Analista Demo'};
var YO=1;
var CLI=[{id:201,razon_social:'Cafetería Brisa Andina SpA',rut:'76.111.111-1',contable:2,rrhh:3},{id:202,razon_social:'Taller Ruedas del Sur Ltda.',rut:'76.222.222-2',contable:2,rrhh:null},
  {id:203,razon_social:'Estudio Creativo Nube Lila SpA',rut:'76.333.333-3',contable:2,rrhh:3},{id:204,razon_social:'Ferretería El Martillo Feliz EIRL',rut:'76.444.444-4',contable:5,rrhh:null}];
function cli(id){return CLI.find(function(c){return c.id===Number(id);});}
function txtRec(n,f,t){return 'Sr(a). contribuyente:\n\nHemos recibido su solicitud Folio '+n+' de fecha '+dma(f)+' para el trámite de '+t+' .\n\nRevisaremos los antecedentes y le informaremos el resultado al correo electrónico registrado.\n\nSaluda atentamente,\nServicio de Impuestos Internos';}
function txtAdm(n,f,p){return 'Sr(a). contribuyente:\n\nLe informamos que su petición administrativa '+n+' , recibida el '+dma(f)+' , cumple con los requisitos formales, por lo que se encuentra admitida para su resolución.\n\nEl SII cuenta con un plazo máximo de '+p+' para dar respuesta a su petición.\n\nEste trámite está siendo revisado por FUNCIONARIO DE EJEMPLO .\n\nSaluda atentamente,\nServicio de Impuestos Internos';}
function txtCer(n,f,r){return 'Sr(a). contribuyente:\n\nHemos efectuado revisión a su petición administrativa '+n+' , presentada el '+dma(f)+' .\n\nEn respuesta a su solicitud, se informa que se ha realizado la siguiente acción: '+r+' .\n\nCon esta acción se da por concluida su petición administrativa.\n\nSaluda atentamente,\nServicio de Impuestos Internos';}
function txtAnt(n,f,t,l){return 'Sr(a). contribuyente:\n\nLe informamos que su solicitud N° '+n+' , para el trámite de '+t+' , recibida el '+dma(f).replace(/\//g,'-')+' , necesita que corrija su formulario , antes del '+dma(l).replace(/\//g,'-')+' , por las razones que explicamos a continuación:\n\n*Presentar contrato de arriendo para acreditar domicilio.\n*Presentar facturas de compra que acrediten el giro.\n\nSaluda atentamente,\nServicio de Impuestos Internos';}

/* Cartas ficticias (id, cliente, paso, fecha, título, texto, datos) agrupadas en ítems igual que sii._tramites_items. */
var CARTAS=[], SEG=[];
function c(cid,id,paso,f,tit,tx,x){CARTAS.push(Object.assign({cliente_id:cid,id:id,paso:paso,fecha:f,titulo:tit,texto:tx,medio:'Correo Electrónico',vista:new Date(f+'T15:00:00Z').toISOString()},x||{}));}
(function(){
  var p1='10000000001',p2='10000000002',p3='10000000003',p4='10000000004';
  c(201,'5001','antecedentes',dia(-1),'SOLICITUD DE CORRECCIÓN O NUEVO REQUERIMIENTO PARA RESOLVER EL TRÁMITE',txtAnt('20000001',dia(-2),'Verificación de Actividades',dia(2)),{clase:'solicitud',numero:'20000001',tramite:'Verificación de Actividades',fecha_ingreso:dia(-2),fecha_limite:dia(2)});
  c(203,'5002','antecedentes',dia(-9),'SOLICITUD DE CORRECCIÓN O NUEVO REQUERIMIENTO PARA RESOLVER EL TRÁMITE',txtAnt('20000002',dia(-10),'Modificaciones DAS',dia(-2)),{clase:'solicitud',numero:'20000002',tramite:'Modificaciones DAS',fecha_ingreso:dia(-10),fecha_limite:dia(-2)});
  c(202,'5003','antecedentes',dia(-3),'SOLICITUD DE CORRECCIÓN O NUEVO REQUERIMIENTO PARA RESOLVER EL TRÁMITE',txtAnt('20000003',dia(-4),'Modificaciones',dia(12)),{clase:'solicitud',numero:'20000003',tramite:'Modificaciones',fecha_ingreso:dia(-4),fecha_limite:dia(12)});
  c(201,'5010','recibida',dia(-20),'Petición administrativa recibida',txtRec(p1,dia(-20),'F22 - Formulario fuera de plazo'),{clase:'peticion',numero:p1,tramite:'F22 - Formulario fuera de plazo',fecha_ingreso:dia(-20)});
  c(201,'5011','admitida',dia(-18),'Petición administrativa admitida',txtAdm(p1,dia(-20),'2 Meses'),{clase:'peticion',numero:p1,fecha_ingreso:dia(-20),plazo_sii:'2 meses',plazo_sii_fecha:dia(41),funcionario:'FUNCIONARIO DE EJEMPLO'});
  c(204,'5020','recibida',dia(-2),'Petición administrativa recibida',txtRec(p2,dia(-2),'Devoluciones de IVA'),{clase:'peticion',numero:p2,tramite:'Devoluciones de IVA',fecha_ingreso:dia(-2)});
  c(202,'5030','recibida',dia(-12),'Petición administrativa recibida',txtRec(p3,dia(-12),'Solicitud de folios electrónicos y Timbraje Dctos'),{clase:'peticion',numero:p3,tramite:'Solicitud de folios electrónicos y Timbraje Dctos',fecha_ingreso:dia(-12)});
  c(202,'5031','admitida',dia(-11),'Petición administrativa admitida',txtAdm(p3,dia(-12),'5 Días'),{clase:'peticion',numero:p3,fecha_ingreso:dia(-12),plazo_sii:'5 días hábiles',plazo_sii_fecha:dia(-5),funcionario:'FUNCIONARIO DE EJEMPLO'});
  c(202,'5032','cerrada',dia(-6),'Petición administrativa Cerrada Accion',txtCer(p3,dia(-12),'Se autorizan los folios solicitados'),{clase:'peticion',numero:p3,fecha_ingreso:dia(-12),resultado:'Se autorizan los folios solicitados.'});
  c(203,'5040','recibida',dia(-90),'Petición administrativa recibida',txtRec(p4,dia(-90),'Condonaciones'),{clase:'peticion',numero:p4,tramite:'Condonaciones',fecha_ingreso:dia(-90)});
  c(203,'5041','cerrada',dia(-70),'Petición administrativa Cerrada Accion',txtCer(p4,dia(-90),'Se rechaza por no aportar los antecedentes solicitados'),{clase:'peticion',numero:p4,resultado:'Se rechaza por no aportar los antecedentes solicitados.'});
  c(201,'5050',null,dia(-15),'Respuesta al contribuyente','Estimado(a) Contribuyente:\n\nSu consulta fue respondida. Puede revisar el detalle en el sitio web del SII, menú Mi SII.\n\nServicio de Impuestos Internos');
  c(204,'5051',null,dia(-40),'Notificación de Giro por Fuera de Plazo de Formulario Mensual','Se notifica el giro por la declaración fuera de plazo del Formulario 29 (texto de ejemplo).',{categoria:'notificacion',plazo:'Pagar dentro de 30 días'});
  c(203,'5052',null,dia(-400),'Diferencias en su Declaración de Impuesto a la Renta (ejemplo)',null);
  SEG.push({cliente_id:201,objeto:'carta',clave:'5099',estado:'atendida',nota:'Se respondió por teléfono.',por:1,en:new Date(Date.now()-5*864e5).toISOString()});
  c(201,'5099',null,dia(-30),'Modificación del registro de contribuyentes (ejemplo)','Texto de ejemplo de una modificación del registro de contribuyentes.',{vista:new Date(Date.now()-30*864e5).toISOString()});
})();

function ultSeg(cid,obj,clave){var L=SEG.filter(function(s){return s.cliente_id===cid&&s.objeto===obj&&s.clave===clave;});return L[L.length-1]||null;}
function items(){
  var g={}, out=[];
  CARTAS.forEach(function(k){
    var key=k.numero?k.cliente_id+'|'+k.clase+'|'+k.numero:k.cliente_id+'|s|'+k.id;
    if(!g[key])g[key]={cliente_id:k.cliente_id,tipo:k.numero?k.clase:(k.categoria==='notificacion'?'notificacion':'carta'),clave:k.numero||k.id,numero:k.numero||null,cartas:[]};
    g[key].cartas.push(k);
  });
  Object.keys(g).forEach(function(key){
    var i=g[key], cs=i.cartas.sort(function(a,b){return a.fecha<b.fecha?-1:1;}), pasos=cs.map(function(x){return x.paso;});
    var pick=function(f){var v=null;cs.forEach(function(x){if(x[f]!=null)v=x[f];});return v;};
    var grupo=i.tipo==='peticion'||i.tipo==='solicitud';
    i.estado=!grupo?'abierta':pasos.indexOf('cerrada')>=0?'cerrada':i.tipo==='solicitud'?'requiere_antecedentes':pasos.indexOf('admitida')>=0?'admitida':'recibida';
    i.titulo=grupo?(i.tipo==='solicitud'?'Solicitud N° ':'Petición administrativa N° ')+i.numero:cs[0].titulo;
    i.tramite=grupo?(cs.find(function(x){return x.tramite;})||{}).tramite||null:null;
    i.fecha=cs[cs.length-1].fecha;i.fecha_ingreso=pick('fecha_ingreso');i.plazo_sii=pick('plazo_sii');i.plazo_sii_fecha=pick('plazo_sii_fecha');
    i.fecha_limite=pick('fecha_limite');i.funcionario=pick('funcionario');i.resultado=pick('resultado');i.plazo=pick('plazo');i.medio='Correo Electrónico';
    i.fecha_cierre=(cs.filter(function(x){return x.paso==='cerrada';}).pop()||{}).fecha||null;
    var vista=cs.map(function(x){return x.vista;}).sort().pop();
    var s=ultSeg(i.cliente_id,grupo?i.tipo:'carta',i.clave);
    i.atendida=!!(s&&s.estado==='atendida'&&vista<=s.en);
    i.vigente=i.atendida?false:grupo&&i.estado==='cerrada'?G.dias(i.fecha_cierre,HOY)<=30:i.tipo==='peticion'?G.dias(i.fecha,HOY)<=365
      :i.tipo==='solicitud'?G.dias(i.fecha_limite||i.fecha,HOY)<=30:G.dias(i.fecha,HOY)<=365;
    i.motivo=i.vigente?null:i.atendida?'atendida':i.estado==='cerrada'?'cerrada_sii':'antigua';
    i.semaforo=grupo&&i.estado==='cerrada'?'verde':i.estado==='requiere_antecedentes'?(!i.fecha_limite||G.dias(HOY,i.fecha_limite)<=5?'rojo':'ambar'):i.estado==='recibida'||i.estado==='admitida'?'ambar':'gris';
    i.orden=i.semaforo==='rojo'?1:i.semaforo==='ambar'?2:i.semaforo==='verde'?4:3;
    i.nueva=(Date.now()-new Date(vista).getTime())<3*864e5;
    i.seguimiento=s?{estado:s.estado,en:s.en,por:EQ[s.por],nota:s.nota}:null;
    var cl=cli(i.cliente_id);
    i.cliente={id:cl.id,razon_social:cl.razon_social,rut:cl.rut};i.analista={id:cl.contable,nombre:EQ[cl.contable]};
    i.puede_marcar=YO===1||cl.contable===YO||cl.rrhh===YO;
    i.cartas=cs.map(function(x){return {id:x.id,paso:x.paso,fecha:x.fecha,titulo:x.titulo};});
    out.push(i);
  });
  return out.filter(function(i){var cl=cli(i.cliente_id);return YO===1||cl.contable===YO||cl.rrhh===YO;})
    .sort(function(a,b){return a.orden-b.orden||String(a.fecha_limite||'9').localeCompare(String(b.fecha_limite||'9'))||String(b.fecha).localeCompare(String(a.fecha));});
}

window.SIT_DEMO_API={
  lista:function(vista,cliente){
    if(vista!=='vigentes'&&vista!=='historial')return no('SII_DATOS');
    var L=items().filter(function(i){return (vista==='vigentes')===i.vigente&&(!cliente||i.cliente_id===Number(cliente))&&(vista==='vigentes'||G.dias(i.fecha,HOY)<=365);});
    var t={rojo:0,ambar:0,verde:0,gris:0};L.forEach(function(i){t[i.semaforo]++;});
    var hist=cliente?items().filter(function(i){return !i.vigente&&i.cliente_id===Number(cliente);}).length:null;
    return ok({ok:true,vista:vista,hoy:HOY,yo:{id:YO,nombre:EQ[YO],master:YO===1},items:L,totales:t,historial_n:hist});
  },
  detalle:function(cid,tipo,clave){
    var c0=cli(cid);if(!c0||!(YO===1||c0.contable===YO||c0.rrhh===YO))return exc('SIN_PERMISO');
    var i=items().find(function(x){return x.cliente_id===Number(cid)&&x.tipo===tipo&&String(x.clave)===String(clave);});if(!i)return no('SII_NO_EXISTE');
    var obj=tipo==='peticion'||tipo==='solicitud'?tipo:'carta';
    return ok({ok:true,item:i,cartas:i.cartas.map(function(x){var k=CARTAS.find(function(y){return y.id===x.id;});return {id:k.id,paso:k.paso,fecha:k.fecha,titulo:k.titulo,medio:k.medio,texto:k.texto,fecha_limite:k.fecha_limite||null};}),
      bitacora:SEG.filter(function(s){return s.cliente_id===Number(cid)&&s.objeto===obj&&s.clave===String(clave);}).slice().reverse().map(function(s){return {estado:s.estado,nota:s.nota,en:s.en,por:EQ[s.por]};})});
  },
  marcar:function(cid,tipo,clave,accion,nota){
    var c0=cli(cid);if(!c0)return exc('SIN_PERMISO');
    if(!(YO===1||c0.contable===YO||c0.rrhh===YO))return exc('SIN_PERMISO');
    if(nota&&nota.length>500)return no('SII_NOTA_LARGA');
    var obj=tipo==='peticion'||tipo==='solicitud'?tipo:'carta', u=ultSeg(Number(cid),obj,String(clave));
    if(accion==='reabierta'&&!(u&&u.estado==='atendida'))return no('SII_NO_ATENDIDA');
    SEG.push({cliente_id:Number(cid),objeto:obj,clave:String(clave),estado:accion,nota:nota||null,por:YO,en:new Date().toISOString()});
    return ok({ok:true,estado:accion});
  }
};

/* Selector «Ver como» (solo demo). */
window.SIT_DEMO_UI=function(alCambiar){
  var top=document.querySelector('.topbar');if(!top)return;
  var w=document.createElement('div');w.className='gc-vercomo';
  w.innerHTML='<span>Ver como</span><div class="gc-seg" role="group" aria-label="Ver como (demo)">'+[[1,'Master'],[2,'Asesora contable']].map(function(r){
    return '<button type="button" class="fb'+(r[0]===YO?' on':'')+'" data-yo="'+r[0]+'" aria-pressed="'+(r[0]===YO)+'">'+r[1]+'</button>';}).join('')+'</div>';
  top.appendChild(w);
  w.addEventListener('click',function(e){var b=e.target.closest('[data-yo]');if(!b)return;YO=Number(b.getAttribute('data-yo'));
    w.querySelectorAll('[data-yo]').forEach(function(x){var on=x===b;x.classList.toggle('on',on);x.setAttribute('aria-pressed',on);});alCambiar();});
};
})();
