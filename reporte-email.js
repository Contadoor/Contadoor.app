// ============================================================
// reporte-email.js — Reporte mensual al cliente (correo HTML)
// Diseño aprobado por Luciano (23-sep-2026): estilo de los reels de Contadoor.
// Fuente de la maqueta: gestoor-backend/docs/maquetas/maqueta-reporte-mensual-v3.html
// Uso: GestoorReporte.render(datos) → HTML del correo según datos.plan (Cumplimiento = correo simple) · GestoorReporte.persona(nombre)
// ============================================================
(function(){
// Imágenes del correo: URL pública de Gestoor. En desarrollo local se usan las del servidor local.
var BASE=(typeof location!=='undefined'&&/^(localhost|127\.0\.0\.1)$/.test(location.hostname))?location.origin+'/':'https://gestoor.contadoor.cl/';

// ════════════════════════════════════════════════════════════════════
// renderReporteEmail(d) → HTML de correo (tablas + estilos en línea).
// Este mismo generador se usará en el Panel para el envío real.
// ════════════════════════════════════════════════════════════════════
// Paleta de los reels (mi-video/src/brand/tokens.ts): fondo oscuro + degradado de marca.
var C={morado:'#924893',moradoOsc:'#803889',moradoClaro:'#A4599C',acento:'#C77BC9',cifra:'#E39BE5',
  fondo:'#17091A',carbon:'#0C070E',panel:'#221027',borde:'#4A2B50',
  suave:'rgba(146,72,147,.22)',crema:'rgba(255,255,255,.05)',
  tinta:'#F3E9F4',tinta2:'#C9A8CC',verde:'#5FCF9C',verdeSuave:'#12301F',
  rojo:'#E07A6E',rojoSuave:'rgba(224,122,110,.14)',ambar:'#E8B34B',ambarSuave:'rgba(232,179,75,.14)'};
// Colores de entidad: Previred siempre en amarillo, SII siempre en naranjo (pedido de Luciano).
C.previred='#FFD24D'; C.sii='#FF9F43';
// Refresh 19-12 (tema oscuro de Gestoor): estados como .g-est (verde ok · ámbar pendiente · morado enviado),
// tarjetas con degradado suave (.g-card) e íconos con matiz propio sobre fondo del mismo tono (regla de íconos).
C.ambarG='#FFC85A'; C.ambarGSuave='rgba(255,200,90,.14)'; C.verdeG='rgba(95,207,156,.14)'; C.moradoEst='rgba(146,72,147,.26)';
C.panel2='#1A0E1F'; C.bordeVivo='#6A3A73';
// Vidrio (sin backdrop-filter, que no existe en correo): color sólido de respaldo + brillo blanco arriba que se desvanece,
// borde claro fino, brillo de 1 px en el canto superior y sombra suave (Gmail/Outlook ignoran lo que no soportan).
var VIDRIO_BRILLO='linear-gradient(180deg,rgba(255,255,255,.08) 0%,rgba(255,255,255,.025) 38%,rgba(255,255,255,0) 100%)';
C.bordeVidrio='rgba(255,255,255,.13)';
var CARD='background-color:'+C.panel+';background-image:'+VIDRIO_BRILLO+',linear-gradient(180deg,'+C.panel+' 0%,'+C.panel2+' 100%);border:1px solid '+C.bordeVidrio+';box-shadow:0 10px 28px rgba(0,0,0,.38),inset 0 1px 0 rgba(255,255,255,.10)';
var GRAD_BTN='linear-gradient(180deg,rgba(255,255,255,.14),rgba(255,255,255,0) 60%),linear-gradient(135deg,'+C.moradoOsc+','+C.moradoClaro+')';
function ent(t){
  return esc(t).replace(/\bPrevired\b/g,'<b style="color:'+C.previred+'">Previred</b>')
               .replace(/\b(sii\.cl|SII)\b/gi,function(m){return '<b style="color:'+C.sii+'">'+m+'</b>';});
}
var FONDO_REELS='radial-gradient(120% 70% at 24% 6%, #241030 0%, #17091A 55%, #0C070E 100%)';
// 21-12 (R5 · envío real): las franjas diagonales decorativas (position:absolute + transform + flex) se QUITARON: Outlook web y
// escritorio ignoran position/transform/flex y las pintaban en el flujo (hueco de ~350 px arriba del logo). El fondo de marca queda igual.
var GRADB='linear-gradient(160deg,#A4599C 0%,#803889 100%)';
var LOGO_BLANCO=BASE+'assets/logo-blanco.png';
function kw(t){return String(t).replace(/\*([^*]+)\*/g,'<span style="color:'+C.cifra+'">$1</span>');}
// Título de sección: barrita con el degradado de marca + texto (la barrita cae a morado plano si no hay degradado).
function tituloSec(t,mb){return '<div style="font:900 18px/1.3 '+F_T+';color:#fff;margin-bottom:'+(mb||10)+'px"><span style="display:inline-block;width:4px;height:16px;border-radius:2px;background:'+C.morado+';background-image:'+GRADB+';vertical-align:-1px;margin-right:9px"></span>'+kw(t)+'</div>';}
// Ícono con matiz: emoji sobre un cuadrito del mismo tono que su concepto.
function icono(t,tam){tam=tam||40;return '<div style="width:'+tam+'px;height:'+tam+'px;border-radius:12px;background:'+t.suave+';background-image:linear-gradient(180deg,rgba(255,255,255,.10),rgba(255,255,255,0) 70%);border:1px solid '+t.borde+';text-align:center;font-size:'+Math.round(tam/2)+'px;line-height:'+(tam-2)+'px">'+t.icono+'</div>';}
// Titulares: si el cliente de correo no carga Montserrat (Outlook web/escritorio, Gmail), cae a Arial Black (peso parecido), no a una sans delgada.
var F_T="Montserrat,'Arial Black',Arial,Helvetica,sans-serif", F_B="Inter,Arial,Helvetica,sans-serif";
var TIPOS={
  cot:{icono:'👥',color:'#FFD24D',nombre:'Cotizaciones',suave:'rgba(255,210,77,.14)',borde:'rgba(255,210,77,.38)'},
  imp:{icono:'🧾',color:'#FF9F43',nombre:'Impuestos',suave:'rgba(255,159,67,.14)',borde:'rgba(255,159,67,.38)'},
  conv:{icono:'🤝',color:C.verde,nombre:'Convenio',suave:'rgba(95,207,156,.14)',borde:'rgba(95,207,156,.38)'},
  serv:{icono:'💼',color:C.acento,nombre:'Nuestros servicios',suave:'rgba(199,123,201,.16)',borde:'rgba(199,123,201,.42)'},
  deuda:{icono:'⚠️',color:C.rojo,nombre:'Atrasado',suave:C.rojoSuave,borde:'rgba(224,122,110,.45)'}   // PEND-ANT-1: meses anteriores
};
var COLOR_ICONO={'👥':'#FFD24D','🧾':'#FF9F43','🤝':C.verde,'💼':C.acento};
function $(n){return '$'+Math.round(n).toLocaleString('es-CL');}
function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
function pill(txt,fg,bg){return '<span style="display:inline-block;font:700 11px '+F_B+';color:'+fg+';background:'+bg+';border-radius:999px;padding:4px 10px;white-space:nowrap">'+txt+'</span>';}
function quienPagaPill(p){return p==='cliente'?pill('🏦 Pagas tú',C.ambarG,C.ambarGSuave):pill('💳 Lo pagamos por ti',C.cifra,C.moradoEst);}
function delta(d){ if(d==null)return ''; var up=d>0; return '<span style="font:600 11px '+F_B+';color:'+(up?C.rojo:C.verde)+'">'+(up?'▲':'▼')+' '+Math.abs(Math.round(d*100))+'% vs mes anterior</span>'; }
function boton(txt,prim,href){if(href===null)return '';return '<a href="'+(href||'#')+'" style="display:inline-block;min-height:44px;padding:0 22px;border-radius:999px;margin:4px;font:700 14px '+F_B+';line-height:44px;text-decoration:none;'+(prim?'background:'+C.morado+';background-image:'+GRAD_BTN+';color:#fff;border:1px solid '+C.morado+';line-height:42px':'background:rgba(199,123,201,.10);color:'+C.tinta+';border:1px solid '+C.acento+';line-height:42px')+'">'+txt+'</a>';}

// Acciones del cliente → correo al analista asignado (sin WhatsApp).
// Sin asesor o sin email válido: no se construye el enlace (null) y los botones no se muestran;
// nunca 'mailto:' vacío ni un email genérico inventado.
function emailAsesorValido(d){var e=String((d&&d.analista&&d.analista.email)||'').trim();return /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(e)?e:'';}
// Vencimiento principal: sin fecha conocida (fechaVence vacío) no se muestra ninguna (no se inventa un día).
function pillVencimiento(d){
  if(!d.fechaVence||d.diasVence==null)return '';
  return d.diasVence<0?pill('⚠️ Venció el '+esc(d.fechaVence),C.rojo,C.rojoSuave)
     :'<span style="display:inline-block;font:700 11px '+F_B+';color:#fff;background:'+C.morado+';background-image:'+GRAD_BTN+';border-radius:999px;padding:5px 12px;white-space:nowrap">⏰ '+(d.diasVence===0?'Vence hoy':d.diasVence===1?'Vence mañana':'Vence en '+d.diasVence+' días')+' · '+esc(d.fechaVence)+'</span>';
}
function mailAnalista(d,asunto,cuerpo){
  var e=emailAsesorValido(d);if(!e)return null;
  return 'mailto:'+e+'?subject='+encodeURIComponent(asunto+' · '+d.empresa+' · '+d.periodo)
    +'&body='+encodeURIComponent('Hola '+String(d.analista.nombre||'').split(' ')[0]+',\n\n'+cuerpo+'\n\n'+d.empresa);
}
function sinContacto(d){return emailAsesorValido(d)?'':'<p style="margin:6px 0 0;font:400 13px/1.5 '+F_B+';color:'+C.tinta2+'">Para consultas o comprobantes, contacta a tu asesor(a) de Contadoor.</p>';}
// «Al día» solo si nada de lo informado está vencido (tampoco el IVA postergado, sin evidencia de pago) ni pendiente de meses anteriores.
function conVencidos(d){return (d.items||[]).some(function(i){return i.monto>0&&!i.cubierto&&(i.vencida||i.atrasado);})||!!d.deuda||totalPendientes(d.pendientes)>0||!!(d.iva&&d.iva.ivaPostergadoVencido);}
function linkPostergar(d,que){return mailAnalista(d,'Solicitud de postergación','Quiero postergar '+que+' de '+d.periodo+'. ¿Me confirmas cómo seguimos?');}
// «Tus últimos meses» (19-12; 21-12: la usan los DOS correos, completo y simple): tabla por concepto + Estado.
function tablaHistorial(d,pad){
  if(!(d.historial&&d.historial.length))return '';
  var h='';
  // 19-12 (Luciano): tabla por concepto en vez de franjas (más útil para comparar mes a mes).
  var conConv=d.historial.some(function(m){return (m.otros||0)>0;});
  var colsH=[['cot','Cotizaciones'],['imp','Impuestos'],['serv','Servicios']].concat(conConv?[['otros','Convenios']]:[]);
  var conEst=d.historial.some(function(m){return m.estado&&m.estado.t;});
  var nH=colsH.length+2+(conEst?1:0);
  var EST={ver:[C.verde,'rgba(95,207,156,.14)','✓ '],roj:[C.rojo,C.rojoSuave,'! '],amb:[C.ambar,C.ambarSuave,''],gris:[C.tinta2,'rgba(255,255,255,.06)',''],mor:[C.cifra,'rgba(227,155,229,.14)','']};
  function chipEst(e){if(!e||!e.t)return '<span style="color:'+C.tinta2+'">—</span>';var k=EST[e.c]||EST.gris;return '<span style="display:inline-block;padding:2px 8px;border-radius:999px;background:'+k[1]+';color:'+k[0]+';font:700 10.5px '+F_B+';white-space:nowrap">'+k[2]+esc(e.t)+'</span>'+(e.d?'<div style="font:600 10px '+F_B+';color:'+k[0]+';margin-top:3px;white-space:nowrap">'+esc(e.d)+'</div>':'');}
  h+='<tr><td style="padding:'+pad+'"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="'+C.panel+'" style="'+CARD+';border-radius:14px">';
  h+='<tr><td colspan="'+nH+'" style="padding:12px 16px 8px;font:700 13px '+F_B+';color:'+C.cifra+'">📈 Tus últimos meses</td></tr>';
  h+='<tr><td style="padding:4px 0 4px 16px;font:600 11px '+F_B+';color:'+C.tinta2+'">Mes</td>';
  colsH.forEach(function(c){var col=c[0]==='otros'?TIPOS.conv.color:TIPOS[c[0]].color;h+='<td align="right" style="padding:4px 6px;font:600 11px '+F_B+';color:'+col+';white-space:nowrap">'+c[1]+'</td>';});
  h+='<td align="right" style="padding:4px '+(conEst?'6':'16')+'px 4px 6px;font:600 11px '+F_B+';color:'+C.tinta2+'">Total</td>'+(conEst?'<td align="right" style="padding:4px 16px 4px 6px;font:600 11px '+F_B+';color:'+C.tinta2+'">Estado</td>':'')+'</tr>';
  d.historial.forEach(function(m){
    var f=m.actual?'800':'600', col=m.actual?'#fff':C.tinta, bt='border-top:1px solid '+C.borde, fondo=m.actual?' style="background:rgba(255,255,255,.05)"':'';
    h+='<tr'+fondo+'><td style="padding:7px 0 7px 16px;font:'+(m.actual?'700':'600')+' 12px '+F_B+';color:'+(m.actual?'#fff':C.tinta2)+';white-space:nowrap;'+bt+'">'+esc(m.mes)+'</td>';
    if(!(m.total>0)&&!m.conDatos){h+='<td colspan="'+(colsH.length)+'" align="right" style="padding:7px 6px;font:400 11px '+F_B+';color:'+C.tinta2+';'+bt+'">Sin información</td>';}
    else colsH.forEach(function(c){if(m.sin&&m.sin.indexOf(c[0])>=0){h+='<td align="right" style="padding:7px 6px;font:400 10.5px/1.3 '+F_B+';color:'+C.tinta2+';'+bt+'">Sin información</td>';return;}
      var v=m[c[0]]||0, cero=m.conDatos&&c[0]==='imp';h+='<td align="right" style="padding:7px 6px;font:'+f+' 12px '+F_B+';color:'+(v>0?col:C.tinta2)+';white-space:nowrap;font-variant-numeric:tabular-nums;'+bt+'">'+(v>0?(c[0]==='serv'&&m.servRef?'≈ ':'')+$(v):(cero?$(0):'—'))+'</td>';});
    h+='<td align="right" style="padding:7px '+(conEst?'6':'16')+'px 7px 6px;font:'+(m.actual?'800':'700')+' 12px '+F_B+';color:'+(m.actual?C.cifra:C.tinta)+';white-space:nowrap;font-variant-numeric:tabular-nums;'+bt+'">'+(m.total>0?$(m.total)+(m.sin?'*':''):(m.conDatos&&!m.sin?$(0):'—'))+'</td>';
    if(conEst)h+='<td align="right" style="padding:7px 16px 7px 6px;'+bt+'">'+chipEst(m.estado)+'</td>';
    h+='</tr>';
  });
  if(conEst)h+='<tr><td colspan="'+nH+'" style="padding:8px 16px 0;font:400 10.5px/1.5 '+F_B+';color:'+C.tinta2+'">«Declarado»: el formulario está presentado en el SII; el pago se confirma cuando queda registrado.'+(d.historial.some(function(m){return m.estado&&m.estado.t==='Recibido';})?' «Recibido»: ya tenemos tu dinero y el pago está en gestión.':'')+'</td></tr>';
  if(d.historial.some(function(m){return m.sin&&m.total>0;}))h+='<tr><td colspan="'+nH+'" style="padding:4px 16px 0;font:400 10.5px/1.5 '+F_B+';color:'+C.tinta2+'">* Suma solo lo que tenemos registrado de ese mes.</td></tr>';
  if(d.historial.some(function(m){return m.servRef;}))h+='<tr><td colspan="'+nH+'" style="padding:4px 16px 0;font:400 10.5px/1.5 '+F_B+';color:'+C.tinta2+'">≈ Valor referencial según tu plan actual: ese mes no tiene factura registrada en el sistema.</td></tr>';
  h+='<tr><td colspan="'+nH+'" style="height:8px;font-size:0;line-height:0">&nbsp;</td></tr></table></td></tr>';
  return h;
}

// R6 (REPORTE-ENVIO-1): «Pendiente de meses anteriores», CONGELADO en el cierre (reportes_cierres.datos.pendientes): obligaciones
// atrasadas CONFIRMADAS por la analista (IVA con reajuste e intereses; «girado» si el SII emitió el giro) y facturas de Nuestros
// servicios impagas según Cobranza (conteo + monto; el detalle está en Mi cuenta). Compacto: máx. 3 líneas + «y N más · ver Mi cuenta».
// Nunca tiñe el total: el total solo avisa «incluye $X atrasados». Misma función en el Panel y en la Edge (copia versionada).
var MC_P=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
function _vencioP(iso){var m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso||''));return m?'Venció '+(+m[3])+' '+MC_P[+m[2]-1]+' '+m[1]:'';}
// R6.1 · validación ESTRICTA del bloque (misma regla en la base al cerrar y en la Edge al enviar). Devuelve '' si es válido o el motivo.
// Nunca convierte lo inválido en cero: importes enteros seguros ≥ 0 (atraso: monto > 0), total = suma de componentes, fechas reales.
function _entP(v){return typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;}
function _fechaP(v){var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(typeof v==='string'?v:'');if(!m)return false;var y=+m[1],mo=+m[2],d=+m[3];   // sin Date: fecha de calendario real
  var dm=[31,(y%4===0&&y%100!==0)||y%400===0?29:28,31,30,31,30,31,31,30,31,30,31];return mo>=1&&mo<=12&&d>=1&&d<=dm[mo-1];}
function _txtP(v){return typeof v==='string'&&v.trim()!=='';}
function validarPendientes(p){
  if(!p||typeof p!=='object'||Array.isArray(p))return 'bloque';
  if(p.estado!=='ok')return 'estado';
  if(!Array.isArray(p.atrasos))return 'atrasos';
  if(!_fechaP(p.corte))return 'corte';
  var suma=0,i,a,s=p.servicios;
  for(i=0;i<p.atrasos.length;i++){a=p.atrasos[i];
    if(!a||typeof a!=='object'||Array.isArray(a))return 'atraso '+(i+1);
    if(!_txtP(a.concepto))return 'atraso '+(i+1)+' concepto';
    if(typeof a.periodo!=='string'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(a.periodo))return 'atraso '+(i+1)+' periodo';
    if(!_fechaP(a.vence))return 'atraso '+(i+1)+' vence';
    if(!_entP(a.monto)||a.monto===0)return 'atraso '+(i+1)+' monto';
    if(!_entP(a.reajuste))return 'atraso '+(i+1)+' reajuste';
    if(!_entP(a.intereses))return 'atraso '+(i+1)+' intereses';
    if(!_entP(a.total)||a.total!==a.monto+a.reajuste+a.intereses)return 'atraso '+(i+1)+' total';
    if(typeof a.girado!=='boolean')return 'atraso '+(i+1)+' girado';
    if(!(a.folio_giro===null||_txtP(a.folio_giro)))return 'atraso '+(i+1)+' folio_giro';
    suma+=a.total;}
  if(s!==null){
    if(!s||typeof s!=='object'||Array.isArray(s))return 'servicios';
    if(!_entP(s.n)||s.n<1||!_entP(s.monto)||s.monto<1||!_fechaP(s.vence_desde))return 'servicios';
    suma+=s.monto;}
  if(!_entP(p.total)||p.total!==suma||!Number.isSafeInteger(suma))return 'total';
  return '';
}
function _perP(per){var m=/^(\d{4})-(\d{2})$/.exec(per);return m?MC_P[+m[2]-1]+' '+m[1]:per;}
function lineasPendientes(p){
  // null/undefined = sin bloque (cierres anteriores a R6). Un bloque presente e inválido NUNCA se dibuja ni suma: lanza.
  if(p==null)return [];
  var e=validarPendientes(p);if(e)throw new Error('PENDIENTES_INVALIDOS: '+e);
  var L=[];
  p.atrasos.forEach(function(a){var rj=a.reajuste+a.intereses;
    L.push({t:a.concepto+' '+_perP(a.periodo)+(a.girado?' · girado por el SII':''),v:_vencioP(a.vence),m:a.total,x:rj>0?'incluye reajuste e intereses':''});});
  var s=p.servicios;if(s)L.push({t:'Nuestros servicios · '+s.n+(s.n===1?' factura impaga':' facturas impagas'),v:_vencioP(s.vence_desde),m:s.monto,x:''});
  return L;
}
// R6.1 · cuota de convenio desde la FOTO del cierre (no desde la tabla viva): misma tarjeta en el Panel y en la Edge.
// Valida cada ítem; si algo no cuadra lanza (fail-closed). Devuelve [{titulo, detalle, monto, vencimiento, tipo, pagadas, total_cuotas}].
function validarConvenios(c){
  if(!c||typeof c!=='object'||Array.isArray(c)||c.estado!=='ok'||!Array.isArray(c.items))return 'bloque';
  var suma=0,i,x;
  for(i=0;i<c.items.length;i++){x=c.items[i];
    if(!x||typeof x!=='object'||Array.isArray(x))return 'convenio '+(i+1);
    if(!_txtP(x.tipo))return 'convenio '+(i+1)+' tipo';
    if(typeof x.concepto!=='string')return 'convenio '+(i+1)+' concepto';
    if(!(x.periodo_deuda===null||typeof x.periodo_deuda==='string'))return 'convenio '+(i+1)+' periodo_deuda';
    if(!_entP(x.total_cuotas)||x.total_cuotas<1||!_entP(x.numero)||x.numero<1||x.numero>x.total_cuotas)return 'convenio '+(i+1)+' cuota';
    if(!_entP(x.pagadas)||x.pagadas>=x.total_cuotas)return 'convenio '+(i+1)+' pagadas';
    if(!_entP(x.monto))return 'convenio '+(i+1)+' monto';
    if(!_fechaP(x.vencimiento))return 'convenio '+(i+1)+' vencimiento';
    suma+=x.monto;}
  if(!_entP(c.total)||c.total!==suma)return 'total';
  return '';
}
function conveniosFoto(c){
  var e=validarConvenios(c);if(e)throw new Error('FOTO_CONVENIOS: '+e);
  return c.items.map(function(x){return {k:'conv:'+x.id+':'+x.numero,tipo:x.tipo,titulo:'Convenio '+x.tipo+' · cuota '+x.numero+' de '+x.total_cuotas,
    detalle:'Deuda de origen: '+x.concepto+(x.periodo_deuda?' · '+x.periodo_deuda:''),monto:x.monto,vencimiento:x.vencimiento,
    progreso:{pagadas:x.pagadas,total:x.total_cuotas}};});
}
function totalPendientes(p){return lineasPendientes(p).reduce(function(s,l){return s+l.m;},0);}
function notaAtrasados(d){var a=totalPendientes(d.pendientes);return a>0?'<div style="font:600 12px '+F_B+';color:'+C.tinta2+';margin:-4px 0 10px">incluye '+$(a)+' atrasados</div>':'';}
function bloquePendientes(d){
  var L=lineasPendientes(d.pendientes);if(!L.length)return '';
  var h='<tr><td style="padding:16px 28px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#2A1216" style="background-color:#2A1216;border:1px solid rgba(224,122,110,.45);border-left:4px solid '+C.rojo+';border-radius:14px"><tr><td style="padding:12px 14px">';
  h+='<div style="font:800 13px '+F_T+';color:'+C.rojo+';margin-bottom:6px">⚠️ Pendiente de meses anteriores</div>';
  h+='<table role="presentation" width="100%" cellpadding="0" cellspacing="0">';
  L.slice(0,3).forEach(function(l){h+='<tr><td style="padding:3px 0;font:600 12px/1.4 '+F_B+';color:'+C.tinta+'">'+esc(l.t)+(l.v?' <span style="color:'+C.tinta2+';font-weight:400">· '+esc(l.v)+'</span>':'')+(l.x?' <span style="color:'+C.tinta2+';font-weight:400">· '+esc(l.x)+'</span>':'')+'</td><td align="right" style="padding:3px 0 3px 8px;font:700 12px '+F_B+';color:#fff;white-space:nowrap;font-variant-numeric:tabular-nums">'+$(l.m)+'</td></tr>';});
  h+='</table>';
  if(L.length>3)h+='<div style="font:600 12px '+F_B+';color:'+C.tinta2+';margin-top:4px">y '+(L.length-3)+' más · ver Mi cuenta</div>';
  h+='<div style="font:400 12px/1.5 '+F_B+';color:'+C.tinta2+';margin-top:6px">Si ya pagaste algo, respóndenos este correo y lo actualizamos.</div>';
  h+='</td></tr></table></td></tr>';
  return h;
}
// PAGOS-VINC-1 (27-12): lo YA PAGADO del reporte, leído en vivo de public.reporte_pagos. Estas funciones las usan el Panel y el servidor.
// pagosInvalidos: '' si la respuesta tiene la forma esperada. aplicarPagos: marca cada tarjeta y devuelve las que no hay que volver a pedir.
// Dos hechos DISTINTOS: recibido = el cliente ya transfirió (no se le pide otra vez) · ejecutado = además se pagó en Previred / SII / TGR.
function _recP(x){return !!x&&typeof x==='object'&&_entP(x.recibido)&&_entP(x.ejecutado)&&x.ejecutado<=x.recibido;}
function pagosInvalidos(p){
  if(!p||typeof p!=='object'||Array.isArray(p)||!_recP(p.cot)||!_recP(p.imp)||!_entP(p.sin_vincular)||!Array.isArray(p.por_aclarar)||!Array.isArray(p.conv)||!p.meses||typeof p.meses!=='object')return 'forma';
  if(p.serv!==null&&!(p.serv&&_entP(p.serv.pagado)&&Array.isArray(p.serv.folios)))return 'servicios';
  if(p.conv.some(function(c){return !c||!_entP(c.id)||!_entP(c.numero)||!_recP(c);}))return 'convenios';
  return Object.keys(p.meses).some(function(k){var m=p.meses[k];return !m||(m.cot!==null&&!(m.cot&&_entP(m.cot.total)&&(m.cot.estado==='pagada'||m.cot.estado==='sin_pago')))
    ||(m.conv!==null&&!(m.conv&&_entP(m.conv.total)&&typeof m.conv.pagado==='boolean'));})?'meses':'';
}
// abonado = lo recibido (tope: el monto) · cubierto = no falta transferir nada · ejecutado = consta el pago. Nuestros servicios: recibir ES pagar.
function aplicarPagos(items,p){
  var sv=p.serv?p.serv.pagado:0, pag={cot:p.cot,imp:p.imp,serv:{recibido:sv,ejecutado:sv}}, listo={};
  p.conv.forEach(function(c){pag['conv:'+c.id+':'+c.numero]=c;});
  items.forEach(function(i){var k=i.tipo==='conv'?i._k:i.tipo, g=k&&pag[k], a=g?Math.min(i.monto,g.recibido):0;
    if(!(a>0))return;
    i.abonado=a;if(a===i.monto){i.cubierto=true;if(g.ejecutado>=i.monto)i.ejecutado=true;delete i.vence;listo[k]=1;}});
  return listo;
}
function porPagar(i){return i.monto-(i.abonado||0);}
// Una fila de «Tus últimos meses». Lo que no consta va en `sin` («Sin información»), nunca como $0. Cotizaciones: lo pagado en Previred manda.
function mesHistorial(x){
  var m=x.m||{}, s=x.sii||{}, sin=[], falta=[], e=null, prev=m.cot&&m.cot.estado==='pagada';
  function v(k,ok,n){if(ok)return n;sin.push(k);return 0;}
  var cot=v('cot',prev||x.cotOk,prev?m.cot.total:x.cot), imp=v('imp',x.impOk||s.total!=null,x.impOk?x.imp:s.total), serv=v('serv',x.servOk,x.serv), otros=m.conv?m.conv.total:0;
  // Estado: solo afirma lo que consta. «Pagado» exige todo confirmado (también cotizaciones, servicios y convenios).
  if(s.pago==='pendiente')falta.push('IVA');
  if(x.servEst==='pendiente')falta.push('Servicios');
  if(falta.length)e={t:'Pendiente',c:'roj',d:falta.join(' · ')};
  else if(s.pago==='postergado')e={t:'Postergado',c:'amb',d:'IVA'};
  else if(s.pago==='nada_que_pagar'&&!sin.length&&!(cot>0||serv>0||imp>0||otros>0))e={t:'Sin monto',c:'gris'};
  else if((s.pago==='pagado'||s.pago==='nada_que_pagar')&&!sin.length&&(prev||!(cot>0))&&(x.servEst==='pagado'||(!(serv>0)&&x.servEst==null))&&(!m.conv||m.conv.pagado))e={t:'Pagado',c:'ver'};
  else if(s.f29==='declarado'||s.total!=null)e={t:'Declarado',c:'gris'};
  var f={conDatos:sin.length<3||otros>0,estado:e,mes:x.mes,cot:cot,imp:imp,serv:serv,otros:otros,total:cot+imp+serv+otros};
  if(x.ref&&serv>0)f.servRef=true;
  if(sin.length&&f.conDatos)f.sin=sin;
  return f;
}
function _todos(items,k){return items.length>0&&items.every(function(i){return i[k];});}
function estadoActual(items){return _todos(items,'ejecutado')?{t:'Pagado',c:'ver'}:_todos(items,'cubierto')?{t:'Recibido',c:'mor'}:{t:'Por pagar',c:'mor'};}
function lineaPago(i){return i.ejecutado?pill('✓ Pagado',C.verde,'rgba(95,207,156,.14)'):i.cubierto?pill('Fondos recibidos · pago en gestión',C.cifra,'rgba(227,155,229,.14)')
  :i.abonado?'<div style="font:600 12px/1.5 '+F_B+';color:'+C.verde+';margin-top:6px">Abonaste '+$(i.abonado)+' · te falta '+$(porPagar(i))+'</div>':'';}
// «No tienes que transferir nada más» exige que NADA de lo que muestra el correo esté pendiente: ni el mes ni los meses anteriores.
function nadaPendiente(d){return totalPendientes(d.pendientes)===0&&!d.deuda&&!(d.iva&&d.iva.ivaPostergadoVencido);}
function pillMes(d,items){return _todos(items,'ejecutado')?pill('✓ '+(nadaPendiente(d)?'Mes pagado':'Este mes está pagado'),C.verde,'rgba(95,207,156,.14)'):pill('Fondos de este mes recibidos',C.cifra,'rgba(227,155,229,.14)');}
function cajaMes(d,items){
  var eje=_todos(items,'ejecutado'), col=eje?C.verde:C.acento, ant=totalPendientes(d.pendientes);
  return '<table role="presentation" width="100%" bgcolor="'+C.panel+'" style="'+CARD+';border-left:4px solid '+col+';border-radius:14px;margin-bottom:8px"><tr><td style="padding:14px 16px;font:400 13px/1.7 '+F_B+';color:'+C.tinta+'">'
    +(eje?'<b style="color:'+C.verde+'">✓ Las obligaciones de este mes ya están pagadas.</b>'
         :'<b style="color:'+C.cifra+'">Ya recibimos los fondos de este mes.</b><br>Está en gestión el pago de: '+items.filter(function(i){return !i.ejecutado;}).map(function(i){return esc(i.titulo);}).join(', ')+'.')
    +'<br>'+(nadaPendiente(d)?'No tienes que transferir nada más por este mes. 🙌':ant>0?'De este mes no falta transferir nada, pero aún quedan <b>'+$(ant)+'</b> de meses anteriores.':'De este mes no falta transferir nada.')+'</td></tr></table>';
}
// Lo de meses anteriores está en el total del correo: también debe decir CÓMO pagarlo. Facturas → Contadoor; obligaciones → según la modalidad.
function pendienteAContadoor(d){var p=d.pendientes;return totalPendientes(p)===0?0:d.modalidad==='contadoor'?totalPendientes(p):(p.servicios?p.servicios.monto:0);}
function cajaPendientes(d){
  var ant=totalPendientes(d.pendientes), c=pendienteAContadoor(d), t=ant-c;if(!(ant>0))return '';
  return '<table role="presentation" width="100%" bgcolor="'+C.panel+'" style="'+CARD+';border-left:4px solid '+C.rojo+';border-radius:14px;margin:8px 0"><tr><td style="padding:14px 16px;font:400 13px/1.7 '+F_B+';color:'+C.tinta+'"><b style="color:'+C.rojo+'">⚠️ Pendiente de meses anteriores: '+$(ant)+'</b>'
    +(c>0?'<br>• Transfiere <b>'+$(c)+'</b> a Asesorías Contadoor Ltda. · RUT 77.166.269-2 · Banco Itaú · Cuenta corriente 0220729517':'')
    +(t>0?'<br>• <b>'+$(t)+'</b> los pagas tú directamente (ver el detalle más arriba).':'')+'</td></tr></table>';
}
function renderReporteEmail(d){
  var items=d.items.filter(function(i){return i.monto>0;});
  var total=items.reduce(function(s,i){return s+porPagar(i);},0);   // solo lo que falta pagar
  var aContadoor=items.filter(function(i){return i.paga==='contadoor';}).reduce(function(s,i){return s+porPagar(i);},0);
  var directo=total-aContadoor, mesCompleto=items.reduce(function(s,i){return s+i.monto;},0), todo=items.length>0&&total===0;
  var h='';
  h+='<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="'+C.carbon+'" style="background:'+C.carbon+'"><tr><td align="center" style="padding:8px 0 24px">';
  h+='<table role="presentation" width="600" cellpadding="0" cellspacing="0" bgcolor="'+C.fondo+'" style="width:100%;max-width:600px;background-color:'+C.fondo+';background-image:'+FONDO_REELS+';border-radius:18px;overflow:hidden;overflow:clip;border:1px solid '+C.borde+';color:'+C.tinta+'">';

  // ── HERO (bloque de énfasis con degradado de marca) ──
  h+='<tr><td style="padding:26px 28px 26px">';
  h+='<table role="presentation" width="100%"><tr><td><img src="'+LOGO_BLANCO+'" alt="Contadoor" height="28" style="height:28px;display:block"></td>';
  h+='<td align="right">'+pill('📅 '+esc(d.periodo),C.tinta,'rgba(199,123,201,.16)')+'</td></tr></table>';
  h+='<p style="margin:24px 0 4px;font:700 15px '+F_B+';color:'+C.tinta2+'">Hola, '+esc(d.contacto)+' 👋</p>';
  h+='<p style="margin:0 0 20px;font:900 26px/1.2 '+F_T+';color:#fff">'+kw('Tu *mes* en un vistazo 📊')+'<br><span style="font:700 14px '+F_B+';color:'+C.tinta2+'">'+esc(d.empresa)+'</span></p>';
  var etiqueta=d.modalidad==='contadoor'?'Total a transferir a Contadoor':'Total de tus obligaciones del mes';
  h+='<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="'+C.panel+'" style="background-color:'+C.panel+';background-image:'+VIDRIO_BRILLO+',linear-gradient(135deg,rgba(164,89,156,.42) 0%,rgba(128,56,137,.18) 45%,'+C.panel2+' 100%);border:1px solid rgba(255,255,255,.16);border-radius:16px;overflow:hidden;box-shadow:0 14px 34px rgba(0,0,0,.42),inset 0 1px 0 rgba(255,255,255,.14)"><tr><td height="4" bgcolor="'+C.morado+'" style="height:4px;font-size:0;line-height:0;background:'+C.morado+';background-image:'+GRAD_BTN+'">&nbsp;</td></tr><tr><td style="padding:16px 20px 18px">';
  h+='<div style="font:700 11px '+F_B+';color:'+C.cifra+';text-transform:uppercase;letter-spacing:1.4px">'+etiqueta+'</div>';
  h+='<div style="font:900 42px '+F_T+';color:'+C.cifra+';margin:2px 0 10px;font-variant-numeric:tabular-nums">'+$(total+totalPendientes(d.pendientes))+'</div>'+notaAtrasados(d);
  h+=todo?pillMes(d,items):pillVencimiento(d);
  h+='</td></tr></table>';
  if(d.modalidad!=='contadoor'){
    h+='<table role="presentation" width="100%" style="margin-top:16px"><tr>';
    h+='<td width="50%" style="padding-right:6px"><div style="'+CARD+';border-left:3px solid '+C.ambarG+';border-radius:12px;padding:12px 14px"><div style="font:700 11px '+F_B+';color:'+C.ambarG+';letter-spacing:.8px">🏦 PAGAS TÚ</div><div style="font:800 20px '+F_T+';color:#fff;font-variant-numeric:tabular-nums">'+$(directo)+'</div></div></td>';
    h+='<td width="50%" style="padding-left:6px"><div style="'+CARD+';border-left:3px solid '+C.acento+';border-radius:12px;padding:12px 14px"><div style="font:700 11px '+F_B+';color:'+C.cifra+';letter-spacing:.8px">💳 A CONTADOOR</div><div style="font:800 20px '+F_T+';color:#fff;font-variant-numeric:tabular-nums">'+$(aContadoor)+'</div></div></td>';
    h+='</tr></table>';
  }
  h+='</td></tr>';
  h+=bloquePendientes(d);

  // ── TU MES EN UN VISTAZO: barra de composición ──
  h+='<tr><td style="padding:24px 28px 6px">'+tituloSec('¿En qué se va tu *mes*? 💸',10)+'';
  h+='<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-radius:999px;overflow:hidden"><tr>';
  items.forEach(function(i){var pct=Math.max(3,Math.round(i.monto/mesCompleto*100));h+='<td width="'+pct+'%" height="14" bgcolor="'+TIPOS[i.tipo].color+'" style="background:'+TIPOS[i.tipo].color+';height:14px;font-size:0;line-height:0;border-right:2px solid '+C.fondo+'">&nbsp;</td>';});
  h+='</tr></table><div style="margin-top:10px">';
  items.forEach(function(i){h+='<span style="display:inline-block;font:600 12px '+F_B+';color:'+C.tinta2+';background:'+TIPOS[i.tipo].suave+';border:1px solid '+TIPOS[i.tipo].borde+';border-radius:999px;padding:3px 10px;margin:0 6px 6px 0;white-space:nowrap"><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:'+TIPOS[i.tipo].color+';margin-right:5px"></span>'+TIPOS[i.tipo].icono+' '+TIPOS[i.tipo].nombre+' <b style="color:'+C.tinta+'">'+Math.round(i.monto/mesCompleto*100)+'%</b></span>';});
  h+='</div></td></tr>';

  // ── FECHAS CLAVE ──
  if(d.fechas.length){h+='<tr><td style="padding:18px 28px 4px">'+tituloSec('Tus *fechas* clave 🗓️',10)+'<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>';
  d.fechas.forEach(function(f,k){
    h+='<td width="'+Math.floor(100/d.fechas.length)+'%" style="padding:0 '+(k<d.fechas.length-1?'6px':'0')+' 0 0;vertical-align:top"><div style="border:1px solid '+(k===0?'rgba(227,155,229,.55)':C.bordeVidrio)+';border-radius:14px;padding:12px 10px;text-align:center;background-color:'+(k===0?'#3A1A40':C.panel)+';background-image:'+VIDRIO_BRILLO+','+(k===0?'linear-gradient(160deg,rgba(164,89,156,.48),rgba(128,56,137,.16))':'linear-gradient(180deg,'+C.panel+','+C.panel2+')')+';box-shadow:0 8px 22px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,'+(k===0?'.16':'.10')+')">';
    h+='<div style="font:900 26px '+F_T+';color:'+(k===0?C.cifra:'#fff')+';line-height:1">'+f.dia+'</div><div style="font:700 11px '+F_B+';color:'+(k===0?C.cifra:C.tinta2)+';text-transform:uppercase;letter-spacing:1px">'+f.mes+'</div>';
    h+='<div style="font:600 12px/1.35 '+F_B+';color:'+C.tinta+';margin-top:6px">'+ent(f.que)+'</div></div></td>';
  });
  h+='</tr></table></td></tr>';}

  // ── DETALLE: tarjetas ──
  h+='<tr><td style="padding:18px 28px 0">'+tituloSec('El *detalle* 🔍',4)+'</td></tr>';
  items.forEach(function(i){
    var t=TIPOS[i.tipo];
    h+='<tr><td style="padding:8px 28px 0"><table role="presentation" width="100%" bgcolor="'+C.panel+'" style="'+CARD+';border-radius:14px;border-left:4px solid '+t.color+'"><tr>';
    h+='<td width="44" style="padding:14px 0 14px 14px;vertical-align:top">'+icono(t)+'</td>';
    h+='<td style="padding:14px 12px;vertical-align:top"><div style="font:800 14px '+F_T+';color:#fff">'+ent(i.titulo)+'</div>';
    h+='<div style="font:400 12px/1.5 '+F_B+';color:'+C.tinta2+';margin:2px 0 6px">'+ent(i.detalle)+'</div>';
    if(i.tipo!=='serv'&&!(i.cubierto&&i.paga==='cliente'))h+=quienPagaPill(i.paga)+' ';
    if(i.vence)h+=pill('⏰ '+esc(i.vence),C.tinta2,'rgba(255,255,255,.07)');
    h+=lineaPago(i);
    if(i.postergable&&emailAsesorValido(d))h+='<div style="margin-top:10px"><a href="'+linkPostergar(d,i.tipo==='imp'?'el IVA':i.titulo)+'" style="display:inline-block;min-height:44px;padding:0 16px;border-radius:999px;border:1px solid '+C.borde+';font:600 12px '+F_B+';line-height:42px;color:'+C.tinta+';text-decoration:none;background:rgba(199,123,201,.10)">⏸ '+(i.tipo==='imp'?'Quiero postergar el IVA':'Quiero postergar')+'</a></div>';
    if(i.progreso){var pg=i.progreso.pagadas+(i.ejecutado?1:0), p=Math.round(pg/i.progreso.total*100);   // la foto del cierre no cuenta esta cuota
      h+='<table role="presentation" width="100%" style="margin-top:10px"><tr><td style="background:'+C.borde+';border-radius:999px;height:8px;font-size:0;line-height:0"><div style="width:'+p+'%;height:8px;background:'+C.verde+';background-image:linear-gradient(90deg,#3FAF7E,'+C.verde+');border-radius:999px"></div></td></tr></table>';
      h+='<div style="font:600 11px '+F_B+';color:'+C.verde+';margin-top:4px">✅ '+pg+' de '+i.progreso.total+' cuotas pagadas · te quedan '+(i.progreso.total-pg)+'</div>';}
    h+='</td><td align="right" style="padding:14px 14px 14px 0;vertical-align:top;white-space:nowrap"><div style="font:800 16px '+F_T+';color:'+C.cifra+';font-variant-numeric:tabular-nums">'+$(i.monto)+'</div>'+(i.delta!=null?'<div style="margin-top:4px">'+delta(i.delta)+'</div>':'')+'</td>';
    h+='</tr></table></td></tr>';
  });

  // ── REMUNERACIONES: socios (sueldo empresarial) aparte de los trabajadores (17-12). Sin socios → '' (igual que antes) ──
  h+=bloqueRemuneraciones(d);

  // ── DESGLOSE DEL IMPUESTO ──
  h+=bloqueIva(d);

  // ── DEUDA PENDIENTE ──
  if(d.deuda){
    h+='<tr><td style="padding:12px 28px 0"><table role="presentation" width="100%" style="background:'+C.rojoSuave+';border:1px solid rgba(224,122,110,.45);border-left:4px solid '+C.rojo+';border-radius:14px"><tr><td style="padding:14px 16px;font:400 13px/1.5 '+F_B+';color:'+C.tinta+'">';
    h+=pill('⚠️ Deuda pendiente',C.rojo,'rgba(224,122,110,.20)')+'<div style="margin-top:8px">'+ent(d.deuda.detalle)+' · <b style="font-variant-numeric:tabular-nums">'+$(d.deuda.monto)+'</b></div>';
    h+='<div style="color:'+C.tinta2+';font-size:12px;margin-top:2px">Te recomendamos regularizarla. Podemos gestionarte un convenio.</div></td></tr></table></td></tr>';
  }

  // ── CÓMO PAGAR ──
  h+='<tr><td style="padding:20px 28px 0">'+tituloSec('Cómo *pagar* 💳',8)+(todo?cajaMes(d,items):'');
  if(directo>0){
    h+='<table role="presentation" width="100%" bgcolor="'+C.panel+'" style="'+CARD+';border-left:4px solid '+C.ambarG+';border-radius:14px;margin-bottom:8px"><tr><td style="padding:14px 16px;font:400 13px/1.7 '+F_B+';color:'+C.tinta+'"><b style="color:'+C.ambarG+'">🏦 Lo pagas tú directamente</b><br>';
    items.filter(function(i){return i.paga==='cliente'&&!i.cubierto;}).forEach(function(i){h+='• '+esc(i.titulo)+' en <b>'+esc(i.donde)+'</b>'+(i.vence?' antes del '+esc(i.vence.replace('Vence ','')):i.atrasado?' lo antes posible':'')+'<br>';});
    h+='<span style="color:'+C.tinta2+';font-size:12px">Envíanos los comprobantes con el botón de abajo o respondiendo este correo.</span></td></tr></table>';
  }
  if(aContadoor>0){
    h+='<table role="presentation" width="100%" bgcolor="#2E1534" style="background-color:#2E1534;background-image:'+VIDRIO_BRILLO+',linear-gradient(135deg,rgba(164,89,156,.40),rgba(128,56,137,.14));box-shadow:0 10px 28px rgba(0,0,0,.38),inset 0 1px 0 rgba(255,255,255,.12);border:1px solid rgba(227,155,229,.45);border-left:4px solid '+C.acento+';border-radius:14px"><tr><td style="padding:14px 16px;font:400 13px/1.7 '+F_B+';color:'+C.tinta+'"><b style="color:#fff">💳 Transfiere <span style="color:'+C.cifra+'">'+$(aContadoor)+'</span> a</b><br>Asesorías Contadoor Ltda. · RUT 77.166.269-2<br>Banco Itaú · Cuenta corriente 0220729517';
    if(d.modalidad==='contadoor')h+='<br><span style="color:'+C.tinta2+';font-size:12px">'+(items.some(function(i){return i.abonado;})?'Con eso queda pagado lo que falta de este mes. 🙌':'Con eso pagamos por ti tus cotizaciones, impuestos y convenio. 🙌')+'</span>';
    h+='</td></tr></table>';
  }
  h+=cajaPendientes(d)+'</td></tr>';

  // ── POSTERGAR ──
  if(items.some(function(i){return i.postergable;})){
    h+='<tr><td style="padding:16px 28px 0"><table role="presentation" width="100%" bgcolor="'+C.panel+'" style="'+CARD+';border-radius:14px"><tr><td style="padding:14px 16px;font:400 13px/1.55 '+F_B+';color:'+C.tinta+'">';
    h+='<b>⏸ ¿Necesitas postergar algo?</b><br><span style="color:'+C.tinta2+'">Este mes puedes pedir postergar '+items.filter(function(i){return i.postergable;}).map(function(i){return i.tipo==='imp'?'el <b>IVA</b> (el resto del F29 se paga igual)':'las <b>cotizaciones</b>';}).join(' y ')+'. Revisamos contigo si cumples los requisitos antes del vencimiento.</span>';
    if(emailAsesorValido(d))h+='<div style="margin-top:10px"><a href="'+linkPostergar(d,items.filter(function(i){return i.postergable;}).map(function(i){return i.tipo==='imp'?'el IVA':'las cotizaciones';}).join(' y '))+'" style="display:inline-block;min-height:44px;padding:0 18px;border-radius:999px;border:1px solid '+C.acento+';font:700 13px '+F_B+';line-height:42px;color:'+C.tinta+';text-decoration:none;background:rgba(199,123,201,.10)">Solicitar postergación</a></div>';
    h+='</td></tr></table></td></tr>';
  }

  // ── BOTONES ──
  h+='<tr><td align="center" style="padding:20px 28px 4px">'
    +(todo&&nadaPendiente(d)?'':d.modalidad==='contadoor'?boton('✅ Ya transferí',true,mailAnalista(d,'Transferencia realizada',todo?'Ya transferí lo pendiente de meses anteriores. Adjunto el comprobante.':'Ya transferí '+$(aContadoor)+' para las obligaciones de '+d.periodo+'. Adjunto el comprobante.'))
                               :boton('📎 Enviar comprobantes',true,mailAnalista(d,'Comprobantes de pago','Adjunto los comprobantes de pago de '+d.periodo+'.')))
    +boton('✉️ Escribir a mi asesor',false,mailAnalista(d,'Consulta','Tengo una consulta sobre mi reporte de '+d.periodo+':'))+sinContacto(d)+'</td></tr>';

  // ── TIP DEL MES ──
  if(d.tip){
    h+='<tr><td style="padding:18px 28px 0"><table role="presentation" width="100%" style="background:'+C.ambarGSuave+';border:1px solid rgba(255,200,90,.38);border-left:4px solid '+C.ambarG+';border-radius:14px"><tr><td style="padding:14px 16px;font:400 13px/1.55 '+F_B+';color:'+C.tinta+'"><b style="color:'+C.ambarG+'">💡 Tip del mes</b><br>'+esc(d.tip)+'</td></tr></table></td></tr>';
  }

  // ── PLAZOS Y RESPONSABILIDAD (texto definido por Luciano, 23-sep-2026) ──
  var av=d.aviso||{};
  h+='<tr><td style="padding:18px 28px 0"><table role="presentation" width="100%" style="border:1px solid rgba(224,122,110,.45);border-left:4px solid '+C.rojo+';border-radius:14px;background:'+C.rojoSuave+'"><tr><td style="padding:14px 16px;font:400 12px/1.6 '+F_B+';color:'+C.tinta+'">';
  h+='<b style="font-size:13px;color:#fff">📌 Importante: plazos y responsabilidad</b><br>';
  h+='Este reporte es nuestro <b>canal formal de entrega de información</b>. Para evitar multas, reajustes e intereses, realiza tus pagos —o tus transferencias a Contadoor— <b>en horario hábil y al menos un día hábil antes de cada vencimiento</b>:<br>';
  h+='• '+ent('Cotizaciones (Previred)')+': puedes postergarlas hasta el <b>día '+(av.diaPostergar||10)+'</b>; el plazo máximo de pago es el <b>día '+(av.diaCot||13)+' a las '+(av.horaCot||'12:30')+' h</b>.<br>';
  h+='• '+ent('IVA (F29 del SII)')+': '+(av.fechaIva?'vence el <b>'+esc(av.fechaIva)+'</b>.':'vence según el calendario del SII del período; tu asesor(a) te confirma la fecha.')+'<br>';
  h+='<span style="color:'+C.tinta2+'">Contadoor no se hace responsable de multas, reajustes o intereses por pagos o transferencias realizados fuera de estos plazos.</span>';
  h+='</td></tr></table></td></tr>';

  // ── SEGUNDA PARTE: detalle del mes (tablas compactas) ──
  if((d.anexo&&d.anexo.length)||(d.historial&&d.historial.length)){
    h+='<tr><td style="padding:26px 28px 0"><div style="border-top:1px solid '+C.borde+';padding-top:20px">'+tituloSec('Segunda parte: el *detalle* del mes 📑',0)+'</div>';
    h+='<div style="font:400 12px '+F_B+';color:'+C.tinta2+';margin-top:4px">Para quien quiera revisar cada cifra.</div></td></tr>';
    // Historial: últimos meses (el actual destacado)
    if(d.historial&&d.historial.length){
      h+=tablaHistorial(d,'12px 28px 0');
    }
    (d.anexo||[]).forEach(function(sec){
      h+='<tr><td style="padding:12px 28px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="'+C.panel+'" style="'+CARD+';border-radius:14px">';
      h+='<tr><td colspan="2" style="padding:12px 16px 6px;font:700 13px '+F_B+';color:'+(sec.color||COLOR_ICONO[sec.icono]||C.cifra)+'">'+(sec.icono||'')+' '+ent(sec.titulo)+'</td></tr>';
      sec.filas.forEach(function(f){
        var fuerte=f.total;
        h+='<tr'+(fuerte?' style="background:rgba(255,255,255,.04)"':'')+'><td style="padding:6px 16px;font:'+(fuerte?'700':'400')+' 12px '+F_B+';color:'+(fuerte?'#fff':C.tinta2)+';border-top:1px solid '+(fuerte?C.borde:'transparent')+'">'+ent(f.c)+'</td>';
        h+='<td align="right" style="padding:6px 16px;font:'+(fuerte?'800':'600')+' 12px '+F_B+';color:'+(fuerte?C.cifra:C.tinta)+';white-space:nowrap;font-variant-numeric:tabular-nums;border-top:1px solid '+(fuerte?C.borde:'transparent')+'">'+(typeof f.v==='number'?$(f.v):esc(f.v))+'</td></tr>';
      });
      h+='<tr><td colspan="2" style="height:8px;font-size:0;line-height:0">&nbsp;</td></tr></table></td></tr>';
    });
  }

  h+=bloqueFirma(d);

  h+='</table></td></tr></table>';
  return h;
}

// ═══════════════════════════════════════════════════════════
// renderCumplimiento(d) → correo simple del plan Cumplimiento (decisión de Luciano, 29-sep-2026).
// Mismo estilo profesional que el reporte completo, pero solo: valores a pagar, nuestros servicios,
// historial de pagos de los últimos meses y un apartado sutil de lo que incluye Contadoor PRO.
// No promete funciones que aún no están operativas (p. ej. MiContadoor).
// ═══════════════════════════════════════════════════════════
function renderCumplimiento(d){
  var items=d.items.filter(function(i){return i.monto>0;});
  var total=items.reduce(function(s,i){return s+porPagar(i);},0);   // solo lo que falta pagar
  var aContadoor=items.filter(function(i){return i.paga==='contadoor';}).reduce(function(s,i){return s+porPagar(i);},0);
  var directo=total-aContadoor, mesCompleto=items.reduce(function(s,i){return s+i.monto;},0), todo=items.length>0&&total===0;
  var h='';
  h+='<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="'+C.carbon+'" style="background:'+C.carbon+'"><tr><td align="center" style="padding:8px 0 24px">';
  h+='<table role="presentation" width="600" cellpadding="0" cellspacing="0" bgcolor="'+C.fondo+'" style="width:100%;max-width:600px;background-color:'+C.fondo+';background-image:'+FONDO_REELS+';border-radius:18px;overflow:hidden;overflow:clip;border:1px solid '+C.borde+';color:'+C.tinta+'">';

  // ── HERO ──
  h+='<tr><td style="padding:26px 28px 26px">';
  h+='<table role="presentation" width="100%"><tr><td><img src="'+LOGO_BLANCO+'" alt="Contadoor" height="28" style="height:28px;display:block"></td>';
  h+='<td align="right">'+pill('📅 '+esc(d.periodo),C.tinta,'rgba(199,123,201,.16)')+'</td></tr></table>';
  h+='<p style="margin:24px 0 4px;font:700 15px '+F_B+';color:'+C.tinta2+'">Hola, '+esc(d.contacto)+' 👋</p>';
  h+='<p style="margin:0 0 20px;font:900 26px/1.2 '+F_T+';color:#fff">'+kw('Tus *pagos* del mes 🧾')+'<br><span style="font:700 14px '+F_B+';color:'+C.tinta2+'">'+esc(d.empresa)+'</span></p>';
  h+='<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="'+C.panel+'" style="background-color:'+C.panel+';background-image:'+VIDRIO_BRILLO+',linear-gradient(135deg,rgba(164,89,156,.42) 0%,rgba(128,56,137,.18) 45%,'+C.panel2+' 100%);border:1px solid rgba(255,255,255,.16);border-radius:16px;overflow:hidden;box-shadow:0 14px 34px rgba(0,0,0,.42),inset 0 1px 0 rgba(255,255,255,.14)"><tr><td height="4" bgcolor="'+C.morado+'" style="height:4px;font-size:0;line-height:0;background:'+C.morado+';background-image:'+GRAD_BTN+'">&nbsp;</td></tr><tr><td style="padding:16px 20px 18px">';
  h+='<div style="font:700 11px '+F_B+';color:'+C.cifra+';text-transform:uppercase;letter-spacing:1.4px">Total a pagar este mes</div>';
  h+='<div style="font:900 42px '+F_T+';color:'+C.cifra+';margin:2px 0 10px;font-variant-numeric:tabular-nums">'+$(total+totalPendientes(d.pendientes))+'</div>'+notaAtrasados(d);
  h+=todo?pillMes(d,items):pillVencimiento(d);
  if(d.f29Presentado)h+=' '+pill('✔ F29 presentado',C.verde,C.verdeG);
  h+='</td></tr></table></td></tr>';
  h+=bloquePendientes(d);

  // ── VALORES A PAGAR ──
  h+='<tr><td style="padding:18px 28px 0">'+tituloSec('Lo que *pagas* este mes 🔍',4)+'</td></tr>';
  items.forEach(function(i){
    var t=TIPOS[i.tipo]||TIPOS.serv;
    h+='<tr><td style="padding:8px 28px 0"><table role="presentation" width="100%" bgcolor="'+C.panel+'" style="'+CARD+';border-radius:14px;border-left:4px solid '+t.color+'"><tr>';
    h+='<td width="44" style="padding:14px 0 14px 14px;vertical-align:top">'+icono(t)+'</td>';
    h+='<td style="padding:14px 12px;vertical-align:top"><div style="font:800 14px '+F_T+';color:#fff">'+ent(i.titulo)+'</div>';
    h+='<div style="font:400 12px/1.5 '+F_B+';color:'+C.tinta2+';margin:2px 0 6px">'+ent(i.detalle)+'</div>';
    if(i.tipo!=='serv'&&!(i.cubierto&&i.paga==='cliente'))h+=quienPagaPill(i.paga)+' ';
    if(i.vence)h+=pill('⏰ '+esc(i.vence),C.tinta2,'rgba(255,255,255,.07)');
    h+=lineaPago(i);
    h+='</td><td align="right" style="padding:14px 14px 14px 0;vertical-align:top;white-space:nowrap"><div style="font:800 16px '+F_T+';color:'+C.cifra+';font-variant-numeric:tabular-nums">'+$(i.monto)+'</div></td>';
    h+='</tr></table></td></tr>';
  });

  h+=bloqueRemuneraciones(d);
  h+=bloqueIva(d);

  // ── CÓMO PAGAR ──
  h+='<tr><td style="padding:20px 28px 0">'+tituloSec('Cómo *pagar* 💳',8)+(todo?cajaMes(d,items):'');
  if(directo>0){
    h+='<table role="presentation" width="100%" bgcolor="'+C.panel+'" style="'+CARD+';border-left:4px solid '+C.ambarG+';border-radius:14px;margin-bottom:8px"><tr><td style="padding:14px 16px;font:400 13px/1.7 '+F_B+';color:'+C.tinta+'"><b style="color:'+C.ambarG+'">🏦 Lo pagas tú directamente</b><br>';
    items.filter(function(i){return i.paga==='cliente'&&!i.cubierto;}).forEach(function(i){h+='• '+esc(i.titulo)+' en <b>'+ent(i.donde||'')+'</b>'+(i.vence?' antes del '+esc(i.vence.replace('Vence ','')):i.atrasado?' lo antes posible':'')+'<br>';});
    h+='</td></tr></table>';
  }
  if(aContadoor>0){
    h+='<table role="presentation" width="100%" bgcolor="#2E1534" style="background-color:#2E1534;background-image:'+VIDRIO_BRILLO+',linear-gradient(135deg,rgba(164,89,156,.40),rgba(128,56,137,.14));box-shadow:0 10px 28px rgba(0,0,0,.38),inset 0 1px 0 rgba(255,255,255,.12);border:1px solid rgba(227,155,229,.45);border-left:4px solid '+C.acento+';border-radius:14px"><tr><td style="padding:14px 16px;font:400 13px/1.7 '+F_B+';color:'+C.tinta+'"><b style="color:#fff">💳 Transfiere <span style="color:'+C.cifra+'">'+$(aContadoor)+'</span> a</b><br>Asesorías Contadoor Ltda. · RUT 77.166.269-2<br>Banco Itaú · Cuenta corriente 0220729517</td></tr></table>';
  }
  h+=cajaPendientes(d)+'</td></tr>';

  // ── HISTORIAL DE PAGOS (siempre, aunque sea un plan básico) · 21-12: misma tabla que el completo (Cotizaciones + Estado) ──
  h+=tablaHistorial(d,'20px 28px 0');

  // ── BOTONES ──
  h+='<tr><td align="center" style="padding:20px 28px 4px">'
    +boton('📎 Enviar comprobante',true,todo&&nadaPendiente(d)?null:mailAnalista(d,'Comprobante de pago','Adjunto el comprobante de pago de '+d.periodo+'.'))
    +boton('✉️ Escribir a mi asesor',false,mailAnalista(d,'Consulta','Tengo una consulta sobre mis pagos de '+d.periodo+':'))+sinContacto(d)+'</td></tr>';

  // ── CONTADOOR PRO: lo que podrías recibir (venta sutil; solo prestaciones del plan PRO) ──
  h+='<tr><td style="padding:22px 28px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#2E1534" style="background-color:#2E1534;background-image:'+VIDRIO_BRILLO+',linear-gradient(135deg,rgba(164,89,156,.42) 0%,rgba(34,16,39,.9) 70%);border:1px solid rgba(255,255,255,.16);box-shadow:0 12px 30px rgba(0,0,0,.4),inset 0 1px 0 rgba(255,255,255,.12);border-radius:16px;overflow:hidden"><tr><td height="4" bgcolor="'+C.morado+'" style="height:4px;font-size:0;line-height:0;background:'+C.morado+';background-image:'+GRAD_BTN+'">&nbsp;</td></tr><tr><td style="padding:16px 18px;font:400 13px/1.6 '+F_B+';color:'+C.tinta+'">';
  h+='<div style="font:900 16px/1.3 '+F_T+';color:#fff;margin-bottom:6px">'+kw('Con *Contadoor PRO* también tendrías ✨')+'</div>';
  h+='🧾 <b>Pre-IVA:</b> tu IVA anticipado antes del vencimiento, para que separes el dinero a tiempo.<br>';
  h+='📊 <b>Contabilidad mensual</b> y un reporte completo de cómo va tu empresa.<br>';
  h+='📅 <b>Pre-Renta:</b> una proyección de lo que podrías pagar en abril.<br>';
  h+='🤝 <b>Una reunión trimestral</b> con tu equipo de Contadoor.';
  h+='<div style="margin-top:12px"><a href="mailto:comercial@contadoor.cl?subject='+encodeURIComponent('Quiero conocer Contadoor PRO · '+d.empresa)+'" style="display:inline-block;min-height:40px;padding:0 18px;border-radius:999px;border:1px solid '+C.morado+';font:700 13px '+F_B+';line-height:38px;color:#fff;text-decoration:none;background:'+C.morado+';background-image:'+GRAD_BTN+'">Quiero saber más</a></div>';
  h+='</td></tr></table></td></tr>';

  // ── PLAZOS Y RESPONSABILIDAD (versión Cumplimiento: F29) ──
  var av=d.aviso||{};
  h+='<tr><td style="padding:18px 28px 0"><table role="presentation" width="100%" style="border:1px solid rgba(224,122,110,.45);border-left:4px solid '+C.rojo+';border-radius:14px;background:'+C.rojoSuave+'"><tr><td style="padding:14px 16px;font:400 12px/1.6 '+F_B+';color:'+C.tinta+'">';
  h+='<b style="font-size:13px;color:#fff">📌 Importante: plazos y responsabilidad</b><br>';
  h+='Este correo es nuestro <b>canal formal de entrega de información</b>. Realiza tus pagos <b>en horario hábil y al menos un día hábil antes del vencimiento</b>: el '+ent('IVA (F29 del SII)')+' '+(av.fechaIva?'vence el <b>'+esc(av.fechaIva)+'</b>.':'vence según el calendario del SII del período; tu asesor(a) te confirma la fecha.')+'<br>';
  h+='<span style="color:'+C.tinta2+'">Contadoor no se hace responsable de multas, reajustes o intereses por pagos realizados fuera de plazo.</span>';
  h+='</td></tr></table></td></tr>';

  h+=bloqueFirma(d);
  h+='</table></td></tr></table>';
  return h;
}
// Plantilla según el plan de la ficha: Cumplimiento → correo simple; PRO/Estratégico (o sin plan) → reporte completo.
// Plantilla por plan, explícita y fail-closed. 'asesoria' es el valor guardado de Contadoor PRO
// (el rótulo se renombra aparte); 'pro' se acepta para ese renombre. Plan vacío o desconocido → null.
// remuneraciones (plan solo laboral, 27-oct): correo simple de pagos (cotizaciones, impuesto único y nuestros servicios).
var PLANTILLA_POR_PLAN={cumplimiento:'cumplimiento',remuneraciones:'cumplimiento',asesoria:'completa',pro:'completa',estrategico:'completa'};
function plantilla(plan){var k=String(plan||'').trim().toLowerCase();return Object.prototype.hasOwnProperty.call(PLANTILLA_POR_PLAN,k)?PLANTILLA_POR_PLAN[k]:null;}
function esCumplimiento(plan){return plantilla(plan)==='cumplimiento';}
function render(d){
  var t=plantilla(d.plan);
  if(t==='cumplimiento')return renderCumplimiento(d);
  if(t==='completa')return renderReporteEmail(d);
  throw new Error('Plantilla no definida para el plan "'+String(d.plan||'')+'". Revisa el plan en la ficha del cliente.');
}

// ── DESGLOSE DEL IMPUESTO (F29): cómo llegamos al monto + PPM acumulado del año (pedido de Luciano, 29-sep-2026) ──
// d.iva = {ventasNeto, ventasExento, debito, comprasNeto, credito, remAnterior, ivaPagar, remSiguiente,
//          ppm, ppmTasa, ppmBase, retHon, iu, otros, total, conLibros}; d.ppmAcumulado = {anio, desde, hasta, monto}
function fechaLarga(iso){var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso||''));
  if(!_fechaP(iso))throw new Error('Fecha del IVA postergado no válida.');
  return (+m[3])+' de '+['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'][+m[2]-1]+' de '+m[1];}
function bloqueIva(d){
  var v=d.iva; if(!v||!(v.total>0||v.debito>0||v.credito>0))return '';
  var h='<tr><td style="padding:14px 28px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="'+C.panel+'" style="'+CARD+';border-radius:14px;border-left:4px solid '+C.sii+'">';
  h+='<tr><td colspan="2" style="padding:12px 16px 4px;font:900 15px/1.3 '+F_T+';color:#fff">'+kw('¿Cómo llegamos a tu *impuesto*? 🧮')+'</td></tr>';
  h+='<tr><td colspan="2" style="padding:0 16px 6px;font:400 11px/1.5 '+F_B+';color:'+C.tinta2+'">'+ent('Formulario 29 del SII')+' · '+(v.conLibros?'según tus libros de ventas y compras del mes':'según la declaración del mes')+'</td></tr>';
  function fila(txt,val,o){o=o||{};
    var col=o.total?C.cifra:(o.resta?C.verde:C.tinta);
    h+='<tr><td style="padding:5px 16px;font:'+(o.fuerte?'700':'400')+' 12px/1.4 '+F_B+';color:'+(o.fuerte?'#fff':C.tinta2)+(o.sep?';border-top:1px solid '+C.borde:'')+'">'+txt+(o.nota?'<br><span style="font-size:11px;opacity:.8">'+o.nota+'</span>':'')+'</td>';
    h+='<td align="right" style="padding:5px 16px;font:'+(o.fuerte?'800':'600')+' 12px '+F_B+';color:'+col+';white-space:nowrap;font-variant-numeric:tabular-nums'+(o.sep?';border-top:1px solid '+C.borde:'')+'">'+(o.resta?'− ':'')+$(val)+'</td></tr>';
  }
  if(v.conLibros&&(v.ventasNeto||v.ventasExento))fila('🛒 Tus ventas del mes',(v.ventasNeto||0)+(v.ventasExento||0),{nota:'Neto '+$(v.ventasNeto||0)+(v.ventasExento?' · exento '+$(v.ventasExento):'')});
  if(v.debito)fila('IVA de tus ventas (débito fiscal)',v.debito);
  if(v.conLibros&&v.comprasNeto)fila('🧾 Tus compras del mes (neto)',v.comprasNeto);
  if(v.credito)fila('IVA de tus compras (crédito fiscal)',v.credito,{resta:true});
  if(v.remAnterior)fila('Remanente de crédito del mes anterior',v.remAnterior,{resta:true});
  // 27-12: el IVA postergado SIEMPRE se muestra: cuánto era, que no se paga ahora y cuándo vence.
  if(v.ivaPostergado>0){
    fila('IVA del mes',v.ivaPagar+v.ivaPostergado,{fuerte:true,sep:true});
    fila('⏸ IVA postergado (no lo pagas ahora)',v.ivaPostergado,{resta:true,nota:v.ivaPostergadoVencido?'Venció el '+fechaLarga(v.ivaPostergadoVence)+': confirma si se pagó':'Lo pagas a más tardar el '+fechaLarga(v.ivaPostergadoVence)});
  }
  if(v.ivaPagar>0)fila('IVA a pagar',v.ivaPagar,{fuerte:true,sep:true});
  else if(v.ivaPostergado>0)fila('IVA a pagar ahora',0,{fuerte:true,sep:true});
  else if(v.remSiguiente>0)fila('IVA a pagar',0,{fuerte:true,sep:true,nota:'Te queda un remanente de '+$(v.remSiguiente)+' a favor para el próximo mes'});
  if(v.ppm)fila('PPM (pago provisional mensual)',v.ppm,{nota:(v.ppmTasa?String(v.ppmTasa).replace('.',',')+'% ':'')+(v.ppmBase?'sobre '+$(v.ppmBase):'')});
  if(v.retHon)fila('Retención de boletas de honorarios',v.retHon);
  if(v.iu)fila('Impuesto único de trabajadores',v.iu);
  if(v.otros)fila('Otros impuestos',v.otros);
  fila('Total a pagar en el '+ent('SII'),v.total,{fuerte:true,total:true,sep:true});
  var a=d.ppmAcumulado;
  if(a&&a.monto>0){
    h+='<tr><td colspan="2" style="padding:8px 12px 12px"><table role="presentation" width="100%" style="background:'+C.moradoEst+';border:1px solid rgba(199,123,201,.35);border-radius:10px"><tr><td style="padding:10px 12px;font:400 12px/1.5 '+F_B+';color:'+C.tinta+'">';
    h+='📈 <b>PPM acumulado '+esc(a.anio)+'</b> ('+esc(a.desde)+' a '+esc(a.hasta)+'): <b style="color:'+C.cifra+';font-variant-numeric:tabular-nums">'+$(a.monto)+'</b><br><span style="color:'+C.tinta2+';font-size:11px">Antecedente para tu Operación Renta: son pagos provisionales a cuenta del impuesto anual. El resultado final depende de la declaración de renta; esto no es una proyección de impuesto.</span>';
    h+='</td></tr></table></td></tr>';
  } else h+='<tr><td colspan="2" style="height:8px;font-size:0;line-height:0">&nbsp;</td></tr>';
  h+='</table></td></tr>';
  return h;
}

// ── REMUNERACIONES · SOCIOS APARTE (pedido de Luciano 17-12) ──
// separarSocios(filas, nEsperado) → null | {socios:[{nombre,imponible,cotiz,liquido}], totSocios, trabajadores:{n,imponible,cotiz,liquido}}
// filas: reporte_rrhh_trabajadores (snake_case) de la revisión vigente del reporte. Socio = contrato «EMPRESARIAL» (sueldo empresarial).
// «Cotizaciones» por persona = AFP + APV + salud + cesantía trabajador + aportes del empleador (sin IU), igual que el Aviso de Cotizaciones.
// Fail-closed: sin filas, sin socios, contrato NULL (cargas antes del 17-12) o cantidad distinta a la del reporte → null (el reporte queda como hoy).
function _sinTilde(t){return String(t==null?'':t).normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase();}
function _nombrePropio(t){return String(t||'').toLowerCase().replace(/\s+/g,' ').trim().replace(/(^|[\s'-])([a-záéíóúñü])/g,function(m,a,b){return a+b.toUpperCase();});}
function separarSocios(filas,nEsperado){
  if(!Array.isArray(filas)||!filas.length)return null;
  if(nEsperado!=null&&Number(nEsperado)!==filas.length)return null;
  function n(t,k){var x=Number(t[k]);return isFinite(x)?x:0;}
  function persona(t){
    return {nombre:_nombrePropio([t.nombres,t.apellido_paterno,t.apellido_materno].filter(Boolean).join(' '))||'Dueño',
      imponible:n(t,'total_imponible'),liquido:n(t,'liquido'),
      cotiz:n(t,'dcto_afp')+n(t,'apv1')+n(t,'apv2')+n(t,'dcto_salud')+n(t,'ces_trab')
           +n(t,'sis')+n(t,'mutual')+n(t,'ces_emp')+n(t,'cap_ind')+n(t,'exp_vida')+n(t,'rent_prot')-n(t,'c_familiar')};   // R7: neto de asignación familiar, igual que lo que se paga
  }
  var socios=[],resto=[];
  filas.forEach(function(t){(_sinTilde(t.contrato).indexOf('EMPRESARIAL')>=0?socios:resto).push(persona(t));});
  if(!socios.length)return null;
  function tot(a){return a.reduce(function(s,f){s.imponible+=f.imponible;s.cotiz+=f.cotiz;s.liquido+=f.liquido;return s;},{n:a.length,imponible:0,cotiz:0,liquido:0});}
  return {socios:socios,totSocios:tot(socios),trabajadores:tot(resto)};
}
// ── R7 (26-12, Luciano): cuántas personas se cobran en Previred y cuánto es de los dueños y de los trabajadores ──
// cotizacionesDe(filas, nEsperado, total) → null | {n, asignacion, separable, duenos:{n,monto}, trabajadores:{n,monto}}
// Monto por persona = sus cotizaciones − su asignación familiar. Solo si la suma del libro es EXACTAMENTE el total a pagar del reporte;
// si no cuadra, falta gente o hay montos inválidos → null (el reporte queda como antes, nunca se inventa un reparto).
// separable = TODAS las filas traen tipo de contrato (sin él no se puede afirmar quién es dueño).
function cotizacionesDe(filas,nEsperado,total){
  if(!Array.isArray(filas)||!filas.length||Number(nEsperado)!==filas.length||!(Number(total)>0))return null;
  var K=['dcto_afp','apv1','apv2','dcto_salud','ces_trab','sis','mutual','ces_emp','cap_ind','exp_vida','rent_prot'];
  var AG={dcto_afp:'afp',apv1:'apv',apv2:'apv',dcto_salud:'salud'}, comp={};   // R7-01: el detalle sale de ESTE libro, no de los totales guardados
  var r={n:filas.length,asignacion:0,separable:true,duenos:{n:0,monto:0},trabajadores:{n:0,monto:0}}, malo=false;
  function v(t,k){if(t[k]===undefined){malo=true;return 0;}var x=t[k]===null?0:Number(t[k]);if(!Number.isSafeInteger(x)||x<0)malo=true;return x;}
  filas.forEach(function(t){
    var fam=v(t,'c_familiar'), c=K.reduce(function(s,k){var x=v(t,k),g=AG[k]||k;comp[g]=(comp[g]||0)+x;return s+x;},0)-fam;
    var con=_sinTilde(t.contrato).trim(); if(!con)r.separable=false;
    var g=con.indexOf('EMPRESARIAL')>=0?r.duenos:r.trabajadores; g.n++;g.monto+=c;r.asignacion+=fam;
  });
  if(malo||r.duenos.monto<0||r.trabajadores.monto<0||r.duenos.monto+r.trabajadores.monto!==Number(total))return null;
  r.componentes=comp;
  return r;
}
function _cuantos(n,uno,varios){return n+' '+(n===1?uno:varios);}
// Texto de la tarjeta «Cotizaciones previsionales». n = trabajadores del reporte (respaldo si el libro no cuadra).
function detalleCotizaciones(k,n){
  var fin=' · se pagan en Previred (AFP, salud, cesantía y mutual)';
  if(!k||!k.separable||!k.duenos.n)return _cuantos(Number(n)||0,'trabajador','trabajadores')+fin;
  return _cuantos(k.duenos.n,'dueño','dueños')+' '+$(k.duenos.monto)+(k.trabajadores.n?' · '+_cuantos(k.trabajadores.n,'trabajador','trabajadores')+' '+$(k.trabajadores.monto):'')+fin;
}
// R7-01 · Filas del detalle de Previred. agregados = totales guardados del reporte {afp,salud,ces_trab,ces_emp,sis,mutual,apv,cap_ind,exp_vida,rent_prot}.
//   · con libro validado (k): líneas del MISMO libro + (−) asignación familiar + total + reparto;
//   · sin libro validado: los totales guardados, SOLO si suman exactamente el total;
//   · si nada cuadra: solo el total (y aviso interno: avisoCotizaciones). Nunca se muestra un detalle que no suma ni se inventa la diferencia.
var LIN_COT=[['afp','AFP'],['salud','Salud'],['ces_trab','Seguro de cesantía (trabajador)'],['ces_emp','Seguro de cesantía (empleador)'],['sis','SIS'],['mutual','Mutual'],['apv','APV'],
  ['cap_ind','Cuenta individual (empleador)'],['exp_vida','Expectativa de vida'],['rent_prot','Rentabilidad protegida']];
function _sumaAgregados(a){var s=0;for(var i=0;i<LIN_COT.length;i++){var x=a?a[LIN_COT[i][0]]:null;x=x==null?0:Number(x);if(!Number.isSafeInteger(x)||x<0)return null;s+=x;}return s;}
function avisoCotizaciones(agregados,total,k){
  var s=_sumaAgregados(agregados);
  if(k)return LIN_COT.every(function(l){return (Number(agregados&&agregados[l[0]])||0)===(k.componentes[l[0]]||0);})?'':'los totales de Previred guardados no coinciden con el libro: el detalle del correo sale del libro';
  return s===Number(total)?'':'el detalle de Previred no suma el total: el correo muestra solo el total (RR. HH. debe volver a cargar el libro)';
}
// 27-12: la tabla parte con la cantidad de personas informadas en Previred (n = trabajadores del reporte, respaldo si no hay libro validado).
function filasCotizaciones(agregados,total,k,n){
  var de=k?k.componentes:(_sumaAgregados(agregados)===Number(total)?agregados:{});
  var f=LIN_COT.map(function(l){return {c:l[1],v:Number(de[l[0]])||0};}).filter(function(x){return x.v>0;});
  var np=k?k.n:Number(n), sep=!!(k&&k.separable&&k.duenos.n);
  if(Number.isSafeInteger(np)&&np>0)f.unshift({c:sep?'Personas informadas':'Trabajadores informados',
    v:sep?_cuantos(k.duenos.n,'dueño','dueños')+(k.trabajadores.n?' y '+_cuantos(k.trabajadores.n,'trabajador','trabajadores'):''):String(np)});
  if(k&&k.asignacion>0)f.push({c:'Asignación familiar (se descuenta del pago)',v:'-'+$(k.asignacion)});
  f.push({c:'Total a pagar en Previred',v:total,total:true});
  if(k&&k.separable&&k.duenos.n){
    f.push({c:'De ese total, '+_cuantos(k.duenos.n,'dueño','dueños'),v:k.duenos.monto});
    if(k.trabajadores.n)f.push({c:'De ese total, '+_cuantos(k.trabajadores.n,'trabajador','trabajadores'),v:k.trabajadores.monto});
  }
  return f;
}
// ── R7: si la factura del período YA está emitida, «Nuestros servicios» es la FACTURA (monto y folio), nunca un recálculo ──
// serviciosFactura(foto.servicios) → null (sin factura emitida) | {error} | {monto, detalle, filas}
function serviciosFactura(s){
  if(!s||s.estado!=='emitida')return null;
  var ent=function(v){return typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;};
  if(!ent(s.monto)||s.monto===0)return {error:'monto'};
  if(!Array.isArray(s.folios)||!s.folios.length||!s.folios.every(function(x){return typeof x==='string'&&/^[0-9]{1,12}$/.test(x);}))return {error:'folios'};
  var n=s.folios.length, doc=(n===1?'Factura exenta N° ':'Facturas exentas N° ')+s.folios.join(', '), d=s.detalle, filas=[], txt='';
  if(d!=null){
    if(typeof d!=='object'||!ent(d.plan)||!ent(d.trabajadores)||!ent(d.n_trabajadores)||!ent(d.adicionales)||!ent(d.descuento)||d.plan+d.trabajadores+d.adicionales-d.descuento!==s.monto)return {error:'detalle'};
    filas.push({c:'Plan base',v:d.plan});
    txt='Plan base '+$(d.plan);
    if(d.trabajadores>0){filas.push({c:'Trabajadores cobrados: '+d.n_trabajadores,v:d.trabajadores});txt+=' + '+_cuantos(d.n_trabajadores,'trabajador','trabajadores')+' '+$(d.trabajadores);}
    if(d.adicionales>0){filas.push({c:'Servicios adicionales',v:d.adicionales});txt+=' + adicionales '+$(d.adicionales);}
    if(d.descuento>0){filas.push({c:'Descuento',v:'-'+$(d.descuento)});txt+=' - descuento '+$(d.descuento);}
  }
  filas.push({c:doc,v:s.monto,total:true});
  return {monto:s.monto,detalle:(txt?txt+' · ':'')+doc,filas:filas};
}
// ── R7-02: Nuestros servicios de un MES ANTERIOR. x = reporte_servicios_historial[periodo]: {fuente:'cierre'|'factura', folios, monto} ──
// 1) factura congelada en el cierre de ese mes; 2) factura emitida de ese mes (documento: no cambia con la ficha); 3) monto guardado;
// 4) ficha actual → ref:true: la tabla lo marca «≈» (valor referencial). ficha() solo se llama en el caso 4.
function serviciosMes(x,guardado,ficha){
  if(x!=null){
    if(typeof x!=='object'||(x.fuente!=='cierre'&&x.fuente!=='factura'))return {error:'fuente'};
    var s=serviciosFactura({estado:'emitida',folios:x.folios,monto:x.monto});
    return s.error?{error:s.error}:{monto:s.monto,ref:false};
  }
  if(guardado>0)return {monto:guardado,ref:false};
  var m=Number(ficha())||0; return {monto:m,ref:m>0};
}
// d.remuneraciones = resultado de separarSocios. Bloque sobrio: socios uno a uno (y su total si son 2 o más), luego trabajadores en una línea.
function bloqueRemuneraciones(d){
  var r=d&&d.remuneraciones; if(!r||!r.socios||!r.socios.length)return '';
  var TH='padding:4px 8px 6px;font:600 10px '+F_B+';color:'+C.tinta2+';text-transform:uppercase;letter-spacing:.8px;white-space:nowrap';
  function num(v,o){o=o||{};return '<td align="right" style="padding:9px '+(o.ult?'16px':'8px')+' 9px 8px;font:'+(o.fuerte?'800':'600')+' 13px '+F_B+';color:'+(o.color||C.tinta)+';white-space:nowrap;font-variant-numeric:tabular-nums'+(o.sep?';border-top:1px solid '+C.borde:'')+'">'+$(v)+'</td>';}
  function fila(etq,sub,f,o){o=o||{};
    return '<tr><td style="padding:9px 8px 9px 16px;font:'+(o.fuerte?'800':'700')+' 13px/1.35 '+F_B+';color:#fff'+(o.sep?';border-top:1px solid '+C.borde:'')+'">'+etq
      +(sub?'<br><span style="font:400 11px '+F_B+';color:'+C.tinta2+'">'+sub+'</span>':'')+'</td>'
      +num(f.imponible,o)+num(f.cotiz,o)+num(f.liquido,{fuerte:o.fuerte,sep:o.sep,color:C.cifra,ult:true})+'</tr>';}
  function seccion(t){return '<tr><td colspan="4" style="padding:14px 16px 2px;font:700 11px '+F_B+';color:'+C.cifra+';text-transform:uppercase;letter-spacing:1.2px">'+t+'</td></tr>';}
  var cab='<tr><td style="'+TH+';padding-left:16px"></td><td align="right" style="'+TH+'">Imponible</td><td align="right" style="'+TH+'">Cotizaciones</td><td align="right" style="'+TH+';padding-right:16px">Líquido</td></tr>';
  var h='<tr><td style="padding:14px 28px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="'+C.panel+'" style="'+CARD+';border-radius:14px;border-left:4px solid '+C.acento+'">';
  h+='<tr><td colspan="4" style="padding:12px 16px 2px;font:900 15px/1.3 '+F_T+';color:#fff">'+kw('Tus *remuneraciones* del mes')+'</td></tr>';
  h+='<tr><td colspan="4" style="padding:0 16px 2px;font:400 11px/1.5 '+F_B+';color:'+C.tinta2+'">El sueldo empresarial '+(r.socios.length>1?'de los dueños':'del dueño')+' se informa aparte del de tus trabajadores.</td></tr>';
  h+=seccion(r.socios.length>1?'Dueños · sueldo empresarial':'Dueño · sueldo empresarial')+cab;
  r.socios.forEach(function(s,k){h+=fila(esc(s.nombre),'',s,{sep:k>0});});
  if(r.socios.length>1)h+=fila('Total dueños','',r.totSocios,{fuerte:true,sep:true});
  var t=r.trabajadores;
  if(t&&t.n>0){
    h+=seccion('Trabajadores');
    h+=fila(t.n+' trabajador'+(t.n===1?'':'es'),'Totales del mes',t,{});
  }
  h+='<tr><td colspan="4" style="padding:8px 16px 12px;font:400 11px/1.5 '+F_B+';color:'+C.tinta2+'">Cotizaciones por persona: AFP, salud, seguro de cesantía y aportes del empleador.</td></tr>';
  h+='</table></td></tr>';
  return h;
}

// ── FIRMA común: equipo a cargo + respaldo del CEO/contador (la usan ambos correos) ──
function bloqueFirma(d){
  var h='';
  function avatar(p,tam,borde){
    return p.foto
      ? '<img src="'+p.foto+'" width="'+tam+'" height="'+tam+'" alt="'+esc(p.nombre)+'" style="display:block;width:'+tam+'px;height:'+tam+'px;border-radius:50%;border:2px solid '+borde+';object-fit:cover">'
      : '<div style="width:'+tam+'px;height:'+tam+'px;border-radius:50%;background:'+C.morado+';background-image:linear-gradient(160deg,'+C.moradoClaro+','+C.moradoOsc+');color:#fff;text-align:center;font:800 '+Math.round(tam*0.3)+'px '+F_T+';line-height:'+tam+'px">'+esc(p.iniciales)+'</div>';
  }
  // Equipo a cargo: 1 o 2 asesores (contable / remuneraciones) en una fila compacta
  var eq=d.asesores||[d.analista];
  h+='<tr><td style="padding:22px 28px 24px"><div style="border-top:1px solid '+C.borde+';padding-top:16px;font:700 11px '+F_B+';color:'+C.cifra+';text-transform:uppercase;letter-spacing:1.2px">'+(eq.length>1?'Tu equipo a cargo':(/^Asesora/.test(eq[0].cargo)?'Tu asesora a cargo':'Tu asesor a cargo'))+'</div>';
  h+='<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:10px"><tr>';
  eq.forEach(function(p,k){
    h+='<td width="'+Math.floor(100/eq.length)+'%" style="vertical-align:top;padding-right:'+(k<eq.length-1?'8px':'0')+'"><table role="presentation" width="100%" bgcolor="'+C.panel+'" style="'+CARD+';border-radius:14px"><tr>';
    h+='<td width="52" style="vertical-align:middle;padding:10px 0 10px 10px">'+avatar(p,44,C.acento)+'</td>';
    h+='<td style="vertical-align:middle;padding:10px 10px 10px 4px;font:400 12px/1.4 '+F_B+';color:'+C.tinta2+'"><b style="color:#fff;font-size:13px">'+esc(p.nombre)+'</b><br>'+esc(p.cargo)+'</td></tr></table></td>';
  });
  h+='</tr></table>';
  h+='<div style="margin-top:10px;font:400 12px '+F_B+';color:'+C.tinta2+'">¿Dudas? Responde este correo y te contestamos directamente.</div>';
  if(d.revisor){
    h+='<table role="presentation" width="100%" bgcolor="'+C.panel+'" style="margin-top:14px;'+CARD+';border-left:4px solid '+C.verde+';border-radius:14px"><tr>';
    h+='<td width="48" style="padding:8px 0 8px 12px;vertical-align:middle">'+avatar(d.revisor,36,C.verde)+'</td>';
    h+='<td style="padding:8px 12px;vertical-align:middle;font:400 12px/1.6 '+F_B+';color:'+C.tinta2+'">'+pill('✔ Revisado y respaldado',C.verde,C.verdeG)+' <b style="color:#fff;font-size:13px">'+esc(d.revisor.nombre)+'</b> · '+esc(d.revisor.cargo)+'</td>';
    h+='</tr></table>';
  }
  h+='<p style="margin:14px 0 0;font:400 11px/1.5 '+F_B+';color:'+C.tinta2+';opacity:.75">Montos calculados con la información disponible al cierre del período contable. '+(conVencidos(d)?'':'<span style="color:'+C.verde+'">● Al día</span> · ')+'@contadoor.cl</p></td></tr>';

  return h;
}

// ── Equipo: retratos publicados en assets/equipo/ y cargo visible ──
var EQUIPO={
  'luciano duarte':   {slug:'luciano-duarte',   cargo:'Contador · CEO de Contadoor'},
  'catalina armingol':{slug:'catalina-armingol',cargo:'Asesora Contable'},
  'mauro pizarro':    {slug:'mauro-pizarro',    cargo:'Asesor Contable'},
  'javiera seguel':   {slug:'javiera-seguel',   cargo:'Pagos y Cobranza'},
  'leticia romero':   {slug:'leticia-romero',   cargo:'Asesora Contable'},
  'priscila vargas':  {slug:'priscila-vargas',  cargo:'Asesora Contable'},
  'gabriel chacana':  {slug:'gabriel-chacana',  cargo:'Asesor Contable'},
  'leandro sanchez':  {slug:'leandro-sanchez',  cargo:'Asesor Contable'},
  'diego moya':       {slug:'diego-moya',       cargo:'Asesor Contable'},
  'gabriela moreno':  {slug:'gabriela-moreno',  cargo:'Asesora de Remuneraciones'},
  'daniela caceres':  {slug:'daniela-caceres',  cargo:'Asesora de Remuneraciones'},
  'viviana garcia':   {slug:'viviana-garcia',   cargo:'Asesora de Remuneraciones'},
  'fernanda montero': {slug:'fernanda-montero', cargo:'Asesora Comercial y de Pagos'}
};
function normNombre(n){return String(n||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim();}
function persona(nombre,cargoRespaldo,email){
  if(!nombre)return null;
  var e=EQUIPO[normNombre(nombre)]||{};
  var ini=String(nombre).trim().split(/\s+/).map(function(p){return p.charAt(0);}).join('').slice(0,2).toUpperCase();
  return {nombre:nombre,cargo:e.cargo||cargoRespaldo||'Asesor(a) Contadoor',iniciales:ini,email:email||'',foto:e.slug?BASE+'assets/equipo/'+e.slug+'.jpg':''};
}

window.GestoorReporte={pagosInvalidos:pagosInvalidos,aplicarPagos:aplicarPagos,mesHistorial:mesHistorial,estadoActual:estadoActual,fechaExiste:_fechaP,separarSocios:separarSocios,cotizacionesDe:cotizacionesDe,detalleCotizaciones:detalleCotizaciones,filasCotizaciones:filasCotizaciones,avisoCotizaciones:avisoCotizaciones,serviciosMes:serviciosMes,serviciosFactura:serviciosFactura,validarPendientes:validarPendientes,validarConvenios:validarConvenios,conveniosFoto:conveniosFoto,render:render,renderCompleto:renderReporteEmail,renderCumplimiento:renderCumplimiento,esCumplimiento:esCumplimiento,plantilla:plantilla,persona:persona,lineasPendientes:lineasPendientes,totalPendientes:totalPendientes};
})();
