/* ============================================================
   prospectos/comercial-guion.js — Guion de la reunión de diagnóstico + brújula por REGLAS (sin IA)
   Comercial C2 (19-nov-2026): guion COMPACTO de 15 preguntas aprobado por Luciano (hoja "Guion · Reunión de diagnóstico (30 min)").
   El guion vive en el código y se versiona con GUION_VERSION (queda guardado en cada bitácora).
   Si se cambia una pregunta, una opción o una regla: subir la versión.
   · Estructura por tiempos: 1 Apertura (0–3) · 2 Preguntas clave (3–15: Tu empresa 1–5 · Cómo está hoy 6–10 · Qué quiere lograr 11–15)
     · 3 Nuestro Motor (15–22) · 4 ¿Cuál es tu momento? (22–27) · 5 Cierre (27–30).
   · 🧩 (onb:1) = el dato alimenta después el onboarding si el prospecto acepta. Los 🧩 que no son una de las 15 preguntas quedan
     como datos OPCIONALES (opc:1) plegados dentro de la pregunta que corresponde: no se pierden, pero no alargan la reunión.
   · La clave SII NUNCA se anota: solo "¿tiene acceso? sí / no / lo tiene el contador" (la base rechaza cualquier campo de clave).
     Ojo: la base también rechaza claves de campo que contengan "previred" → las cotizaciones se guardan como "cotiz_dia".
   · Las claves de campo de c1 se reutilizan donde significan lo mismo (ventas, ntrab, quien, plan, traspaso…). Las de c1 que ya no
     se preguntan se siguen mostrando (solo lectura) en las bitácoras antiguas gracias a LEGADO.
   · Precios de referencia del catálogo de Gestoor / hoja aprobada (19-nov-2026); la brújula solo orienta.
   Sin dependencias: se usa en el navegador (window.ComGuion) y en las pruebas con Node (module.exports).
   ============================================================ */
(function(raiz){
'use strict';
var GUION_VERSION='ci-2026-12-28';
var SINO=[['si','Sí'],['no','No']];
var SINONS=[['si','Sí'],['no','No'],['no_sabe','No sabe']];

// CIERRE INVERTIDO (28-12-2026, matriz de Luciano · Fase 6): Preparación → Diagnóstico → Espejo → Escalera del Sí → Nuestro Motor (máx. 2 min)
// → Recomendación → Valor → Objeciones → Cierre único. Las preguntas abiertas van TEXTUALES de la matriz. Lo que el cliente dice se escribe
// con sus palabras: ningún campo del diagnóstico se redacta solo ni se copia del formulario de la agenda.
// ficha = clave del dato en la ficha del prospecto (leads) · auto = se redacta solo con lo marcado (solo datos de hecho) · q = n.º de pregunta
// qt = la pregunta tal como se dice · qa = ayuda corta · opc = dato opcional (plegado, no cuenta en el avance) · pl = título del plegado
// t:'nota' = texto de apoyo (no se guarda) · dep = [campo, valor] para mostrarlo · gate = el bloque se abre cuando se cumple su condición
var NO_RESP=[['situacion','1 · Contexto'],['problema','2 · Problema'],['consecuencia','3 · Consecuencia'],['objetivo','4 · Escenario deseado'],['espera_contador','5 · Qué espera del contador']];
var OBJECIONES=[['caro','Está caro'],['pensar','Lo voy a pensar'],['socio','Lo hablaré con mi socio o socia'],['ya_tiene','Ya tengo contador'],['comparar','Quiero comparar'],
  ['sin_tiempo','No tengo tiempo'],['no_momento','No es el momento'],['solo_tramite','Solo necesito un trámite'],['otra','Otra']];
// Guía por objeción (textos de la matriz). Nunca descuentos automáticos.
var GUIA_OBJ={
  caro:['“Entiendo. Para ubicarme, ¿caro en comparación con qué?”'],
  pensar:['“Perfecto. Solo para entenderte bien, ¿qué es exactamente lo que quieres pensar mejor?”','Después: “¿Es más por presupuesto o por seguridad en la decisión?”'],
  socio:['“Perfecto, una decisión importante se toma en conjunto. De tu parte, ¿te quedó alguna duda o para ti ya era un sí?”','Después: “¿Qué crees que te va a preguntar esa persona? Así te dejo la información lista para conversarlo.”']};
var SENALES=[['pidio_pagar','Pidió cómo pagar'],['eligio_plan','Eligió un plan'],['eligio_fecha','Eligió una fecha de inicio'],['pidio_reservar','Pidió reservar o agendar'],
  ['como_comenzar','Preguntó cómo comenzar'],['siguiente_paso','Aceptó un siguiente paso concreto']];
var BLOQUES=[
 {id:'pre',num:'A',n:'Preparación',t:'antes · 0–2 min',i:'📋',c:'#5CC8FF',
  f:'Usa las respuestas del formulario como punto de partida. No las repitas como si fueran respuestas de la reunión. Pide al cliente que te cuente con sus propias palabras.',
  guia:['Saludo y presentarnos. Acordar la agenda: “Primero quiero entender tu empresa; al final te digo qué te recomiendo.”','Escuchar más que hablar. No es un interrogatorio.'],
  campos:[
   {k:'agenda_ok',l:'Agenda de la reunión',t:'op',o:[['si','✓ Acordada']]},
   {k:'giro',l:'Giro / rubro',t:'text',onb:1,opc:1,q:'e',pl:'🏢 Datos de la empresa (opcional · si salen en la conversación)'},
   {k:'antiguedad',l:'Desde cuándo',t:'op',opc:1,q:'e',o:[['menos1','Menos de 1 año'],['1a3','1 a 3 años'],['3a10','3 a 10 años'],['mas10','Más de 10']]},
   {k:'razon_social',l:'Razón social',t:'text',onb:1,opc:1,q:'e'},
   {k:'rut_empresa',l:'RUT de la empresa',t:'text',onb:1,opc:1,q:'e',ph:'76.123.456-7'},
   {k:'inicio_act',l:'Inicio de actividades',t:'text',onb:1,opc:1,q:'e',ph:'mm-aaaa'},
   {k:'tipo_soc',l:'Tipo de sociedad',t:'op',onb:1,opc:1,q:'e',o:[['spa','SpA'],['ltda','Ltda.'],['eirl','EIRL'],['pn','Persona natural'],['otra','Otra']]},
   {k:'regimen',l:'Régimen',t:'op',onb:1,opc:1,q:'e',o:[['propyme_t','Pro Pyme transparente'],['propyme_g','Pro Pyme general'],['semi','General semi integrado'],['presunta','Renta presunta'],['no_sabe','No sabe']]},
   {k:'iva',l:'IVA',t:'op',onb:1,opc:1,q:'e',o:[['afecto','Afecto'],['exento','Exento'],['mixto','Mixto']]},
   {k:'ventas',l:'Ventas mensuales',t:'op',opc:1,q:'e',o:[['hasta5','Hasta $5M'],['5a20','$5M a $20M'],['20a50','$20M a $50M'],['mas50','Más de $50M']]},
   {k:'ntrab',l:'Trabajadores con contrato',t:'op',onb:1,opc:1,q:'e',o:[['0','0'],['1','1'],['2','2'],['3','3'],['4','4'],['5','5'],['6+','6 o más']]},
   {k:'boletas_hon',l:'¿Paga boletas de honorarios?',t:'op',opc:1,q:'e',o:SINO},
   {k:'socios',l:'N.º de socios',t:'op',onb:1,opc:1,q:'e',o:[['1','1'],['2','2'],['3+','3 o más']]},
   {k:'mas_sociedades',l:'¿Más de una sociedad?',t:'op',opc:1,q:'e',o:SINO},
   {k:'quien',l:'Quién lleva hoy la contabilidad',t:'op',opc:1,q:'c',pl:'📚 Cumplimiento hoy (opcional · marca lo que cuente)',o:[['externo','Contador externo'],['interno','Contador interno'],['propio','Él/ella mismo/a'],['nadie','Nadie']]},
   {k:'cont_ant',l:'Contador anterior (nombre o empresa)',t:'text',onb:1,opc:1,q:'c'},
   {k:'erp',l:'Sistema de facturación / ERP',t:'op',onb:1,opc:1,q:'c',o:[['sii','Facturador SII'],['defontana','Defontana'],['bsale','Bsale'],['nubox','Nubox'],['otro','Otro'],['no_sabe','No sabe']]},
   {k:'f29_dia',l:'F29 (IVA mensual) al día',t:'op',onb:1,opc:1,q:'c',o:SINONS},
   {k:'f22',l:'Último F22 (Renta)',t:'op',onb:1,opc:1,q:'c',o:[['presentado','Presentado'],['pendiente','Pendiente'],['observado','Observado'],['no_sabe','No sabe']]},
   {k:'cotiz_dia',l:'Cotizaciones (Previred) al día',t:'op',opc:1,q:'c',o:[['si','Sí'],['no','No'],['no_aplica','Sin trabajadores'],['no_sabe','No sabe']]},
   {k:'sii_acceso',l:'¿Tiene acceso a la clave SII? (NO anotar la clave)',t:'op',onb:1,opc:1,q:'c',o:[['si','Sí'],['no','No'],['contador','La tiene el contador']]},
   {k:'atrasos',l:'Atrasos o deudas',t:'op',opc:1,q:'c',o:SINONS},
   {k:'f29_atrasados',l:'¿Cuántos F29 atrasados?',t:'op',onb:1,opc:1,q:'c',o:[['1','1'],['2','2'],['3','3'],['4','4'],['5','5'],['6+','6 o más']],dep:['f29_dia','no']},
   {k:'urgencias',l:'¿Qué hay pendiente?',t:'chk',onb:1,opc:1,q:'c',o:[['multas','Multas o giros'],['deuda_tgr','Deuda con Tesorería'],['fiscalizacion','Notificación / fiscalización SII'],['cont_atrasada','Contabilidad atrasada'],['plazo','Plazo esta semana'],['ninguna','Ninguna']]},
   {k:'urg_det',l:'Detalle',t:'area',onb:1,opc:1,q:'c',ph:'Ej.: giro por el F29 de julio'},
   {k:'recibe_reportes',l:'¿Recibe reportes de cómo va su empresa?',t:'op',opc:1,q:'c',o:SINO},
   {k:'paga',l:'¿Cuánto paga hoy por el servicio?',t:'op',opc:1,q:'c',o:[['menos1','Menos de 1 UF'],['1a2','1 a 2 UF'],['2a4','2 a 4 UF'],['mas4','Más de 4 UF'],['no_dice','No dice']]}]},
 {id:'dia',num:'B',n:'Diagnóstico',t:'2–12 min · 5 preguntas',i:'🔎',c:'#E39BE5',
  f:'Una pregunta por vez. Anota con sus palabras: nada de suposiciones.',
  campos:[
   {k:'situacion',l:'Situación actual (sus palabras principales)',t:'area',q:1,ficha:'situacion',max:2000,qt:'“Cuéntame, ¿cómo están llevando hoy la contabilidad de tu empresa?”',qa:'contexto'},
   {k:'problema',l:'Problema principal (dolor expresado)',t:'area',q:2,ficha:'problema',max:500,qt:'“¿Qué es lo que más te preocupa o te incomoda de la forma en que la están llevando?”',qa:'problema'},
   {k:'dolores',l:'Marca rápida (orienta la brújula)',t:'chk',opc:1,q:2,pl:'➕ Marca rápida para la brújula (opcional)',
     o:[['caja','Caja'],['iva_tarde','Le avisan tarde el IVA'],['renta','No sabe cuánto pagará en renta'],['como_va','No sabe cómo va su empresa'],['multas','Multas / desorden'],
        ['trabajadores','Trabajadores'],['no_responde','Su contador no responde'],['solo_cumplir','Solo quiere cumplir'],['decisiones','Necesita analizar decisiones'],['precio','Busca el menor precio']]},
   {k:'motivo_cambio',l:'Lo que le molesta del servicio actual',t:'chk',opc:1,q:2,o:[['no_responde','No responde'],['avisa_tarde','Avisa tarde'],['sin_reportes','No entrega reportes'],['errores','Errores / multas'],['precio','Precio']]},
   {k:'consecuencia',l:'Consecuencia (costo de continuar igual)',t:'area',q:3,ficha:'consecuencia',max:500,qt:'“¿Qué consecuencias está generando eso en tu empresa?”',qa:'consecuencia'},
   {k:'objetivo',l:'Objetivo anual (resultado deseado)',t:'area',q:4,ficha:'objetivo',max:500,qt:'“Si llegaras a tu declaración anual con todo ordenado y sin sorpresas, ¿qué cambiaría para ti?”',qa:'escenario deseado'},
   {k:'decision',l:'Decisión importante del año',t:'chk',opc:1,q:4,pl:'➕ Marca rápida para la brújula (opcional)',o:[['crecer','Crecer'],['invertir','Invertir'],['contratar','Contratar'],['retirar','Retirar utilidades'],['ninguna','Ninguna por ahora']]},
   {k:'espera_contador',l:'Qué espera del contador (criterio de decisión)',t:'area',q:5,ficha:'espera_contador',max:500,qt:'“¿Qué tendría que entregarte tu contador para que sientas que realmente estás acompañado durante el año?”',qa:'criterio de decisión'},
   {k:'informar',l:'Cómo prefiere que le informemos',t:'chk',opc:1,q:5,pl:'➕ Marca rápida (opcional)',o:[['correo','Correo'],['whatsapp','WhatsApp'],['reuniones','Reuniones']]},
   {k:'reuniones',l:'Cada cuánto revisar',t:'op',opc:1,q:5,o:[['no','Solo cuando haga falta'],['trimestral','Cada 3 meses'],['mensual','Todos los meses']]},
   {k:'diag_sin_respuesta',l:'🙊 Cliente no quiso responder (marca la pregunta)',t:'chk',ficha:'diag_sin_respuesta',sinAvance:1,o:NO_RESP}]},
 {id:'esp',num:'C',n:'Espejo',t:'12–14 min',i:'🪞',c:'#7FA6FF',dyn:'espejo',
  f:'“Déjame confirmar que entendí: hoy [problema con sus palabras] y lo que quieres es [objetivo con sus palabras], ¿cierto?”',
  guia:['Usa las palabras del cliente. No copies la respuesta del formulario. No traduzcas todavía el problema a lenguaje técnico.'],
  campos:[
   {k:'frase',l:'Palabras exactas del cliente',t:'area',ficha:'frase',max:500,ph:'Escríbelas tal cual las dijo en la reunión'},
   {k:'espejo',l:'Devolución realizada · el cliente…',t:'op',ficha:'espejo',o:[['confirmo','Confirmó'],['corrigio','Corrigió'],['no_confirmo','No confirmó']]},
   {k:'espejo_obs',sinAvance:1,l:'Observación',t:'text',ficha:'espejo_obs',max:500,ph:'Qué corrigió o qué no confirmó'}]},
 {id:'esc',num:'D',n:'Escalera del Sí',t:'14–17 min · 4 escalones',i:'🪜',c:'#5FCF9C',
  f:'Una pregunta por vez. Registra lo que responde.',
  campos:[
   {k:'esc_problema',l:'Escalón 1 · problema',t:'op',q:1,ficha:'esc_problema',qt:'“¿Esto hoy es un problema para ti?”',o:[['si','Sí'],['no','No'],['no_responde','No quiso responder']]},
   {k:'nota_esc1',t:'nota',q:1,dep:['esc_problema','no'],l:'Explora antes de recomendar un plan. Pregunta sugerida: “¿Qué parte de la situación no te preocupa actualmente?”'},
   {k:'esc_importante',l:'Escalón 2 · prioridad',t:'op',q:2,ficha:'esc_importante',qt:'“¿Resolverlo durante el año es importante para ti?”',o:[['si','Sí'],['no','No'],['no_sabe','Todavía no lo sabe']]},
   {k:'nota_esc3',t:'nota',q:3,qt:'“¿Qué tendría que entregarte tu contador para que sientas que realmente estás acompañado durante el año?”',qa:'criterio de decisión',
     l:'Es la pregunta 5 del Diagnóstico: si no quedó clara, vuelve a hacerla y corrige la respuesta allá (es el mismo dato).'},
   {k:'deseo',l:'Escalón 4 · deseo (con sus palabras)',t:'area',q:4,ficha:'deseo',max:500,qt:'“¿Qué esperas conseguir al llegar a tu declaración anual con la información lista y las decisiones tomadas?”'}]},
 {id:'mot',num:'E',n:'Nuestro Motor',t:'máximo 2 minutos',i:'⚙️',c:'#FFC85A',gate:'esc',
  f:'“En dos minutos te cuento cómo trabajamos, conectado con lo que me contaste.” (resumen: no leer todo)',
  guia:['Conecta cada pieza con lo que dijo, sin discurso institucional.','Personas: equipo, no una persona · Tecnología: Gestoor + SII + MiContadoor · Control: F29 a tiempo y confirmado',
        'Información: reporte mensual en simple · Anticipación: Pre-IVA y Pre-Renta · Comunicación: correo, WhatsApp, reuniones'],
  campos:[
   {k:'motor_pidio',l:'El cliente pidió una explicación específica antes',t:'op',o:[['si','Sí, la pidió']],siempre:1,sinAvance:1},
   {k:'piezas',l:'Piezas que conectaste con lo que dijo',t:'chk',o:[['personas','Personas'],['tecnologia','Tecnología'],['control','Control'],['informacion','Información'],['anticipacion','Anticipación'],['comunicacion','Comunicación']]}]},
 {id:'rec',num:'F',n:'Recomendación',t:'19–22 min',i:'🧭',c:'#C77BC9',gate:'diag',
  f:'Recomendar lo correcto para su problema, no lo más caro. Un solo plan primero.',
  guia:['Cumplimiento: orden, declaraciones y cumplimiento básico, sin necesidad clara de seguimiento frecuente.',
        'PRO: seguimiento, información, reportes, anticipación y acompañamiento durante el año.',
        'Estratégico: análisis, reuniones frecuentes, decisiones importantes, varias empresas, mayor complejidad o conducción cercana.',
        'Formalización: inicio de actividades, creación o modificación de sociedades y otros trámites de entrada.',
        'Regularización: atrasos, rectificaciones y situaciones pendientes.'],
  campos:[
   {k:'regularizar',l:'¿Regularizar primero?',t:'op',o:SINO},
   {k:'plan',l:'Plan recomendado',t:'op',onb:1,ficha:'plan',o:[['cumplimiento','Cumplimiento'],['pro','PRO'],['estrategico','Estratégico'],['formalizacion','Formalización'],['regularizacion','Regularización'],['aun_no','Aún no']]},
   {k:'motivo_recomendacion',l:'Motivo de la recomendación (ligado a su problema)',t:'area',ficha:'motivo_recomendacion',max:500,
     ph:'Ej.: Recomiendo PRO porque no necesita solo presentar sus obligaciones: necesita saber cómo va su empresa y llegar a la declaración anual con la información preparada.'},
   {k:'laboral',l:'+ Gestión Laboral',t:'op',o:SINO},
   {k:'decide',l:'¿Quién decide?',t:'op',ficha:'decide',o:[['el','Él/ella'],['socio','Con socio/a'],['otra','Otra persona']]},
   {k:'decide_nombre',l:'Nombre de quien decide',t:'text',ficha:'decide_nombre',auto:1,max:120,ph:'Ej.: Ana y su socio Pedro'}]},
 {id:'val',num:'G',n:'Valor',t:'22–25 min',i:'💬',c:'#FF9F6B',gate:'valor',dyn:'valor',
  f:'“Por lo que me contaste, hoy quieres resolver [problema]. Si recibes acompañamiento durante el año, buscas [resultado]. Y si todo sigue igual, el riesgo es [consecuencia]. ¿Cierto?”',
  campos:[
   {k:'valor_antes',l:'El cliente pidió el precio antes de la Escalera',t:'op',o:[['si','Sí, lo pidió']],siempre:1,sinAvance:1},
   {k:'resumen_ok',l:'Resumen confirmado por el cliente',t:'op',ficha:'resumen_ok',o:[['si','Sí, confirmó'],['corrigio','Corrigió una parte'],['no','No confirmó'],['no_responde','No quiso responder']]},
   {k:'valor_presentado_uf',l:'Valor mensual presentado (UF)',t:'num',ficha:'valor_presentado_uf'},
   {k:'renta_uf',l:'Valor Operación Renta (UF)',t:'num',ficha:'renta_uf'},
   {k:'adicionales',l:'Servicios adicionales',t:'text',ficha:'adicionales',auto:1,max:500,ph:'Ej.: Gestión Laboral · 2 trabajadores · o «Ninguno»'},
   {k:'forma_pago',l:'Forma de pago presentada',t:'text',ficha:'forma_pago',max:120,ph:'Ej.: transferencia mensual'},
   {k:'respuesta_valor',l:'Respuesta al valor (qué dijo)',t:'text',ficha:'respuesta_valor',max:300,ph:'Lo que respondió, con sus palabras'}]},
 {id:'obj',num:'H',n:'Objeciones',t:'25–28 min',i:'🧱',c:'#E07A6E',dyn:'objecion',
  f:'Escucha la objeción completa. No ofrezcas descuentos.',
  campos:[
   {k:'objecion_tipo',l:'Objeción',t:'op',ficha:'objecion_tipo',o:OBJECIONES},
   {k:'objecion',l:'Objeción principal (con sus palabras)',t:'text',ficha:'objecion',max:300,ph:'Ej.: lo ve caro · quiere pensarlo con su socio · ninguna'},
   {k:'resp_vendedor',l:'Respuesta del vendedor',t:'area',max:1000,ph:'Qué le respondiste'},
   {k:'falta_decidir',l:'Qué falta para decidir',t:'text',ficha:'falta_decidir',max:300,ph:'Ej.: revisarlo con su socia el jueves'}]},
 {id:'cie',num:'I',n:'Cierre',t:'28–30 min',i:'🤝',c:'#5FCF9C',
  f:'Si eligió avanzar: “¿Prefiere comenzar este mes o el próximo?”',
  guia:['Si pide pagar: muestra la forma de pago y deja de explicar.','Si eligió horario, modelo o plan: el siguiente paso es confirmar, no otra explicación.',
        'Al cliente decir «nuestros servicios». Claves solo en la reunión, nunca por correo.','Al terminar: «Cerrar reunión» (abajo). Solo te pedirá lo que falte.'],
  campos:[
   {k:'traspaso',l:'¿Cuándo comienza?',t:'op',onb:1,o:[['este_mes','Este mes'],['prox_mes','El próximo mes'],['por_definir','Por definir']]},
   {k:'cierre_pasos',l:'Pasos del cierre',t:'chk',o:[['plan','Plan confirmado'],['propuesta','Propuesta por correo hoy'],['accesos','Accesos y conexión con el SII'],['fecha','Fecha concreta de respuesta']]},
   {k:'compromisos',l:'Compromisos acordados',t:'area',onb:1,ph:'Ej.: envía acceso al ERP; nosotros regularizamos los F29 atrasados'},
   {k:'temperatura',l:'Temperatura',t:'op',ficha:'temperatura',o:[['caliente','🔥 Caliente'],['tibio','🌤 Tibio'],['frio','❄️ Frío']]},
   {k:'senal_caliente',l:'¿Qué señal concreta dio? (obligatorio para Caliente; preguntar el precio no cuenta)',t:'op',ficha:'senal_caliente',dep:['temperatura','caliente'],o:SENALES},
   {k:'prioridad',l:'Prioridad',t:'op',ficha:'prioridad',o:[['alta','Alta'],['media','Media'],['baja','Baja']]},
   {k:'prioridad_motivo',l:'Motivo del cambio de prioridad (obligatorio si la cambias)',t:'text',ficha:'prioridad_motivo',opc:1,q:'p',pl:'✏️ Motivo del cambio de prioridad',max:300},
   {k:'responsable_id',l:'Responsable',t:'resp',ficha:'responsable_id'}]}
];
// Fases del reloj (30 min).
var FASES=['Preparación','Diagnóstico','Espejo','Escalera','Motor','Recomendación','Valor','Objeciones','Cierre'];
var FASE_MIN=[0,2,12,14,17,19,22,25,28];
var MOTIVOS=[['precio','Precio'],['eligio_otro','Eligió otro'],['no_responde','No responde'],['no_calza','No calza (no fit)'],['lo_hara_solo','Lo hará solo'],['otro','Otro']];
var PRECIOS={cumplimiento:1,pro:3,estrategico:7,laboral_trab:0.39,f29:19990};   // UF/mes · UF/mes · desde UF/mes · UF/trabajador · CLP por F29

// Guion anterior (c1-2026-10-26): campos y bloques que ya no se preguntan. Solo para MOSTRAR bitácoras antiguas (nunca se borran).
var LEGADO={version:'c1-2026-10-26',
 campos:{
  canal:['¿Cómo vende?',[['local','Local / tienda'],['online','En línea'],['b2b','A empresas'],['licitaciones','Licitaciones']]],
  liquida:['¿Quién liquida hoy?',[['contador','El contador'],['ellos','Ellos mismos'],['otra','Otra empresa'],['nadie','Nadie']]],
  contratos_dia:['¿Contratos al día?',[['si','Sí'],['no','No'],['parcial','Algunos']]],
  lab_temas:['Temas laborales en curso',[['contratos','Contratos sin firmar'],['licencias','Licencias'],['finiquito','Finiquito pendiente'],['ninguno','Ninguno']]],
  consecuencia:['¿Qué consecuencia le trae?',null],
  meta6:['Respuesta a la pregunta de los 6 meses',null],
  espera:['¿Qué espera pedirle a su contador en un mes normal?',[['normal','Lo normal (F29, dudas puntuales)'],['anticipacion','Reportes y anticipación'],['siempre','Disponible siempre / 24/7']]],
  ppm:['¿Paga PPM?',[['si','Sí'],['no','No'],['no_sabe','No sabe']]],
  // guion c2 (19-nov → 28-dic-2026)
  decisiones_txt:['Detalle de la decisión',null]},
 notas:{ape:'Apertura',emp:'Tu empresa',hoy:'Cómo está hoy',log:'Qué quiere lograr',mom:'¿Cuál es tu momento?',sit:'Situación actual',cont:'Contabilidad y contador',trab:'Trabajadores',dol:'Dolores',met:'Metas',trib:'Tributario',urg:'Urgencias',pres:'Presupuesto y cierre'}};

// ── utilidades ──
function campos(){var r=[];BLOQUES.forEach(function(b){b.campos.forEach(function(c){r.push(c);});});return r;}
function campo(k){var x=null;BLOQUES.forEach(function(b){b.campos.forEach(function(c){if(c.k===k)x=c;});});return x;}
function opcion(os,v){if(!os)return null;for(var i=0;i<os.length;i++)if(os[i][0]===v)return os[i][1];return null;}
function etiqueta(k,v){var c=campo(k),os=c?c.o:(LEGADO.campos[k]&&LEGADO.campos[k][1]);if(!os)return v;var e=opcion(os,v);return e==null?v:e;}
function lleno(S,c){if(c.t==='nota')return false;var v=S[c.k];return Array.isArray(v)?v.length>0:!!(v!=null&&String(v).trim());}
function visible(S,c){return !c.dep||S[c.dep[0]]===c.dep[1];}
// Avance: cuenta solo lo que se pregunta (los datos opcionales 🧩 no alargan la barra).
function avanceBloque(S,b){var cs=b.campos.filter(function(c){return visible(S,c)&&!c.opc&&c.t!=='nota'&&!c.sinAvance;});var n=cs.filter(function(c){return lleno(S,c);}).length;return {n:n,t:cs.length,ok:n>=Math.ceil(cs.length*0.6)};}
function onb(S){var cs=campos().filter(function(c){return c.onb&&visible(S,c);});return {n:cs.filter(function(c){return lleno(S,c);}).length,t:cs.length};}
// ── Compuertas del método (Fase 6): el plan y el valor no se muestran sin diagnóstico; el Motor va después de la Escalera ──
function respondio(S,k){return !!(S[k]&&String(S[k]).trim())||hay(S,'diag_sin_respuesta',k);}
function diagOk(S){return ['problema','consecuencia','objetivo'].every(function(k){return respondio(S||{},k);});}
function escOk(S){S=S||{};return !!(S.esc_problema&&S.esc_importante);}
// Texto del candado de un bloque, o '' si está abierto. Lo ya anotado no se borra: solo se oculta mientras falte el paso anterior.
function bloqueo(S,b){S=S||{};
  if(b.gate==='diag'&&!diagOk(S))return 'Antes de recomendar un plan: problema, consecuencia y objetivo del Diagnóstico (o marca que el cliente no quiso responder).';
  if(b.gate==='esc'&&!escOk(S)&&S.motor_pidio!=='si')return 'Nuestro Motor va después de la Escalera del Sí (escalones 1 y 2). Si el cliente pidió una explicación específica, márcalo aquí.';
  if(b.gate==='valor'){if(!diagOk(S))return 'Antes del valor: completa el Diagnóstico (problema, consecuencia y objetivo).';
    if(!escOk(S)&&S.valor_antes!=='si')return 'Antes del valor: Escalera del Sí (escalones 1 y 2). Si el cliente pidió el precio antes, márcalo aquí.';}
  return '';}
function fase(minuto){var i=0;for(var j=0;j<FASE_MIN.length;j++)if(minuto>=FASE_MIN[j])i=j;return i;}
function hay(S,k,o){return Array.isArray(S[k])&&S[k].indexOf(o)>=0;}
function nTrab(S){var v=S.ntrab;if(v==='6+')return 6;return v?Number(v)||0:0;}
function nF29(S){if(S.f29_dia!=='no')return 0;var v=S.f29_atrasados;if(v==='6+')return 6;return v?Number(v)||0:0;}
function uf(x){return x.toLocaleString('es-CL',{minimumFractionDigits:2,maximumFractionDigits:2})+' UF';}
function clp(x){return '$'+Math.round(x).toString().replace(/\B(?=(\d{3})+(?!\d))/g,'.');}
function txtValor(k,v){return Array.isArray(v)?v.map(function(x){return etiqueta(k,x);}).join(', '):etiqueta(k,v);}

// ── Lo anotado con un guion anterior que el guion vigente ya no pregunta (para mostrarlo, solo lectura) ──
function extras(S,N){
  S=S||{};N=N||{};var ids={general:1},r={campos:[],notas:[]};BLOQUES.forEach(function(b){ids[b.id]=1;});
  Object.keys(S).forEach(function(k){if(campo(k))return;var v=S[k];if(v==null||v===''||(Array.isArray(v)&&!v.length))return;
    r.campos.push({k:k,l:LEGADO.campos[k]?LEGADO.campos[k][0]:k,v:txtValor(k,v)});});
  Object.keys(N).forEach(function(id){if(ids[id]||N[id]==null||!String(N[id]).trim())return;r.notas.push({id:id,n:LEGADO.notas[id]||id,v:String(N[id])});});
  return r;
}

// ── Precarga desde el formulario de la agenda (leads.respuestas) ──
// Devuelve {campos, origen:{clave:true}, pistas:{clave:'texto'}}; solo rellena lo que está vacío (nunca pisa lo anotado).
// Valores de la agenda: ventas hasta5|5a20|20a50|mas50 · trabajadores ninguno|1a5|6a20|mas20 · contabilidad yo|externo|interno|nadie
//                       sociedades si|no · historicos si|no|nose · rubro · dolor (texto).
function precarga(resp,empresa,actuales){
  resp=resp||{};actuales=actuales||{};var S={},O={},H={};
  function pon(k,v){if(v==null||v==='')return;if(actuales[k]!=null&&actuales[k]!==''&&!(Array.isArray(actuales[k])&&!actuales[k].length))return;S[k]=v;O[k]=true;}
  var V={hasta5:'hasta5','5a20':'5a20','20a50':'20a50',mas50:'mas50',mas80:'mas50'};
  if(V[resp.ventas])pon('ventas',V[resp.ventas]); else if(resp.ventas)H.ventas='Agenda: '+resp.ventas;
  if(resp.trabajadores==='ninguno')pon('ntrab','0');
  else if(resp.trabajadores==='6a20'||resp.trabajadores==='mas20'){pon('ntrab','6+');H.ntrab='Agenda: '+(resp.trabajadores==='mas20'?'más de 20':'6 a 20');}
  else if(resp.trabajadores)H.ntrab='Agenda: '+({'1a5':'1 a 5'}[resp.trabajadores]||resp.trabajadores)+' · confirma el número';
  var Q={yo:'propio',externo:'externo',interno:'interno',nadie:'nadie'};if(Q[resp.contabilidad])pon('quien',Q[resp.contabilidad]);
  if(resp.sociedades==='si'||resp.sociedades==='no')pon('mas_sociedades',resp.sociedades);
  var A={si:'si',no:'no',nose:'no_sabe'};if(A[resp.historicos])pon('atrasos',A[resp.historicos]);
  if(resp.historicos==='nose')H.atrasos='Agenda: «no estoy seguro» · pregúntalo';
  if(resp.rubro)pon('giro',String(resp.rubro).slice(0,200));
  // «Lo que quiere resolver» de la agenda NO se copia a «Palabras exactas del cliente» (Espejo): se muestra aparte, como contexto.
  if(empresa)pon('razon_social',String(empresa).slice(0,200));
  return {campos:S,origen:O,pistas:H};
}
// ✓ "ya respondió en la agenda": el valor anotado coincide con lo que respondió (sirve también al recargar la bitácora).
function deLaAgenda(S,resp,empresa){
  var p=precarga(resp,empresa,{}),o={};S=S||{};
  Object.keys(p.campos).forEach(function(k){if(S[k]!=null&&JSON.stringify(S[k])===JSON.stringify(p.campos[k]))o[k]=true;});
  return o;
}

// ── Brújula (reglas fijas, explicables, sin conexión) ──
function brujula(S,minuto){
  S=S||{};minuto=minuto||0;
  var c=1,p=1,e=0,why={c:[],p:[],e:[]};
  if(S.ventas==='hasta5'){c+=2;why.c.push('ventas bajo $5M');}
  if(S.ventas==='5a20'||S.ventas==='20a50'){p+=2;why.p.push('ventas '+etiqueta('ventas',S.ventas));}
  if(S.ventas==='mas50'){e+=2;p+=1;why.e.push('ventas sobre $50M');}
  if(S.mas_sociedades==='si'){e+=3;why.e.push('más de una sociedad');}
  var nt=nTrab(S);if(S.ntrab==='0')c+=1;if(nt>0&&nt<6)p+=1;if(nt>=6){p+=1;e+=1;why.e.push('6 o más trabajadores');}
  if(hay(S,'dolores','iva_tarde')){p+=3;why.p.push('quiere el IVA anticipado (Pre-IVA)');}
  if(hay(S,'dolores','renta')){p+=3;why.p.push('quiere anticipar la renta (Pre-Renta)');}
  if(hay(S,'dolores','como_va')){p+=3;why.p.push('quiere reportes de su empresa');}
  if(hay(S,'dolores','caja')){p+=2;why.p.push('le preocupa la caja');}
  if(hay(S,'dolores','no_responde'))p+=1;
  if(S.recibe_reportes==='no'||hay(S,'motivo_cambio','sin_reportes')){p+=1;}
  if(hay(S,'dolores','solo_cumplir')){c+=4;why.c.push('solo quiere cumplir');}
  if(hay(S,'dolores','decisiones')){e+=4;why.e.push('quiere analizar decisiones');}
  if(hay(S,'decision','crecer')||hay(S,'decision','invertir')||hay(S,'decision','retirar')){e+=2;why.e.push('viene una decisión importante este año');}
  if(hay(S,'decision','contratar'))p+=1;
  if(S.reuniones==='mensual'){e+=2;why.e.push('quiere revisar todos los meses');}
  if(S.reuniones==='trimestral'){p+=1;why.p.push('revisar cada 3 meses');}
  if(S.regimen==='propyme_g'||S.regimen==='semi'){p+=1;c-=1;why.p.push('su régimen exige contabilidad completa');}
  c=Math.max(0,c);var tot=c+p+e||1;
  var planes=[{k:'cumplimiento',l:'✅ Cumplir',s:c,why:why.c,precio:PRECIOS.cumplimiento+' UF/mes'},
              {k:'pro',l:'📊 Controlar · PRO',s:p,why:why.p,precio:PRECIOS.pro+' UF/mes'},
              {k:'estrategico',l:'🧭 Decidir',s:e,why:why.e,precio:'desde '+PRECIOS.estrategico+' UF/mes'}];
  planes.forEach(function(x){x.pct=Math.round(x.s/tot*100);});
  var gana=planes.slice().sort(function(a,b){return b.s-a.s;})[0];
  var basta=gana.k==='pro'&&c>=p-1;   // §13: si con cumplir le basta, se recomienda el plan simple

  // Te falta preguntar (en el orden del método)
  var f=[];
  [['situacion','🔎 1 · ¿Cómo llevan hoy la contabilidad?'],['problema','🔎 2 · ¿Qué es lo que más le preocupa?'],['consecuencia','🔎 3 · ¿Qué consecuencias le genera?'],
   ['objetivo','🔎 4 · ¿Qué cambiaría si llega ordenado a la declaración anual?'],['espera_contador','🔎 5 · ¿Qué tendría que entregarle su contador?']]
    .forEach(function(x){if(!respondio(S,x[0]))f.push(['#E39BE5',x[1]]);});
  if(!S.espejo)f.push(['#7FA6FF','🪞 Espejo: confirmar con sus palabras']);
  if(!S.esc_problema)f.push(['#5FCF9C','🪜 1 · ¿Esto hoy es un problema para ti?']);
  if(!S.esc_importante)f.push(['#5FCF9C','🪜 2 · ¿Resolverlo durante el año es importante?']);
  if(!S.deseo)f.push(['#5FCF9C','🪜 4 · ¿Qué espera conseguir al llegar a la declaración anual?']);
  if(S.plan&&S.plan!=='aun_no'&&!String(S.motivo_recomendacion||'').trim())f.push(['#C77BC9','🧭 Motivo de la recomendación']);

  // Alertas
  var a=[];
  var nr=(Array.isArray(S.diag_sin_respuesta)?S.diag_sin_respuesta:[]).map(function(k){return etiqueta('diag_sin_respuesta',k);});
  if(nr.length)a.push(['#E07A6E','🙊 No quiso responder: '+nr.join(', ')+' → no completes con suposiciones. Queda en la lista «Diagnóstico incompleto».']);
  if(S.esc_problema==='no')a.push(['#FFC85A','🪜 Dijo que no es un problema → explora antes de recomendar un plan.']);
  if(S.temperatura==='caliente'&&!S.senal_caliente)a.push(['#FFC85A','🔥 «Caliente» necesita una señal concreta (eligió plan, fecha, pidió pagar…). Preguntar el precio no cuenta.']);
  if(S.espejo==='no_confirmo')a.push(['#FFC85A','🪞 No confirmó el espejo → vuelve a preguntar antes de recomendar.']);
  if(nt>0)a.push(['#FFC85A','👥 Tiene trabajadores → Gestión Laboral: '+String(PRECIOS.laboral_trab).replace('.',',')+' UF por trabajador al mes ('+uf(nt*PRECIOS.laboral_trab)+'). Confirma cotizaciones (Previred) al día.']);
  if(S.boletas_hon==='si')a.push(['#FFC85A','🧾 Paga boletas de honorarios → considerar la retención en el F29 y la declaración jurada anual.']);
  if(S.cotiz_dia==='no')a.push(['#E07A6E','🚨 Cotizaciones atrasadas → riesgo de multas e intereses; va en «Regularizar primero».']);
  var nf=nF29(S);
  if(nf>0)a.push(['#E07A6E','🚨 '+nf+(S.f29_atrasados==='6+'?' o más':'')+' F29 atrasado'+(nf>1?'s':'')+' → Regularización F29: '+nf+' × '+clp(PRECIOS.f29)+' = '+clp(nf*PRECIOS.f29)+'. Riesgo de multas e intereses.']);
  else if(S.f29_dia==='no')a.push(['#E07A6E','🚨 F29 atrasados → pregunta cuántos (Regularización F29: '+clp(PRECIOS.f29)+' c/u).']);
  if(S.atrasos==='si'||hay(S,'urgencias','cont_atrasada')||hay(S,'urgencias','deuda_tgr'))a.push(['#FFD24D','🛠 Hay atrasos o deudas → «Regularizar primero»: ponerlo al día antes del plan (se cotiza aparte).']);
  else if(S.atrasos==='no_sabe'||S.f29_dia==='no_sabe')a.push(['#FFD24D','🔎 No sabe si está al día → ofrecer revisarlo con acceso al SII antes de cotizar.']);
  if(hay(S,'urgencias','fiscalizacion'))a.push(['#E07A6E','📮 Notificación o fiscalización del SII → revisar el plazo hoy mismo.']);
  if(hay(S,'dolores','solo_cumplir')&&nt===0)a.push(['#5FCF9C','✅ Calza Cumplir: recomienda el plan simple si le basta.']);
  if(hay(S,'dolores','iva_tarde')||hay(S,'dolores','renta'))a.push(['#E39BE5','📊 Controlar + Pre-IVA / Pre-Renta: anticipación del IVA y de la renta.']);
  if(hay(S,'dolores','como_va')||S.recibe_reportes==='no')a.push(['#E39BE5','📊 Controlar + reporte mensual: “no sé cómo va mi empresa”.']);
  if(S.mas_sociedades==='si'||hay(S,'dolores','decisiones'))a.push(['#FFC85A','🧭 Evaluar Decidir (desde '+PRECIOS.estrategico+' UF).']);
  if(S.espera==='siempre')a.push(['#E07A6E','⚠️ Espera atención ilimitada / 24/7 → aclara el alcance antes de proponer (cliente no ideal).']);
  if(hay(S,'dolores','precio')||hay(S,'motivo_cambio','precio')||S.paga==='menos1')a.push(['#FFC85A','💬 Si dice “está caro”: “Entiendo. Para ubicarme, ¿caro en comparación con qué?”. Sin descuentos.']);
  if(S.sii_acceso==='no'||S.sii_acceso==='contador')a.push(['#E39BE5','🧩 Onboarding: la clave SII se carga después por el flujo seguro. Nunca en la bitácora.']);
  if(S.f22==='pendiente'||S.f22==='observado')a.push(['#7FA6FF','📅 Renta '+etiqueta('f22',S.f22).toLowerCase()+' → ofrecer Operación Renta (abril) según el plan.']);
  if(minuto>=12&&!diagOk(S))a.push(['#FFC85A','⏱ Van '+minuto+' min y faltan respuestas del Diagnóstico: problema, consecuencia y objetivo van antes del plan.']);
  else if(minuto>=19&&!S.plan)a.push(['#FFC85A','⏱ Van '+minuto+' min → pasa a la Recomendación.']);

  return {planes:planes,gana:gana,basta:basta,laboral_uf:nt*PRECIOS.laboral_trab,f29_clp:nf*PRECIOS.f29,falta:f,alertas:a,
          foto:{guion:GUION_VERSION,minuto:minuto,plan:gana.k,puntajes:{cumplimiento:c,pro:p,estrategico:e},basta:basta,
                alertas:a.length,falta:f.length,f29:nf,trabajadores:nt}};
}

// ── Ficha del prospecto = mismos datos (28-12) ──
var DECIDE_F={el:'yo',socio:'con_socio',otra:'otra_persona'}, PLANES_F=['cumplimiento','pro','estrategico'];
var DUALES=['frase','plan','decide'];   // también quedan en la bitácora (así se leen las reuniones antiguas); el resto vive SOLO en la ficha
function camposFicha(){return campos().filter(function(c){return c.ficha;});}
function aFicha(c,v){
  if(v==null||(typeof v==='string'&&!v.trim()))return null;
  if(c.k==='plan')return PLANES_F.indexOf(v)>=0?v:null;
  if(c.k==='decide')return DECIDE_F[v]||null;
  if(c.t==='num'){var n=Number(String(v).replace(',','.'));return isFinite(n)?n:null;}
  if(c.t==='resp')return Number(v)||null;
  if(c.t==='chk'){var a=(Array.isArray(v)?v:[]).filter(function(x,i,y){return y.indexOf(x)===i;}).sort();return a.length?a:null;}
  return typeof v==='string'?v.trim():v;
}
function deFicha(c,v){
  if(v==null||v==='')return null;
  if(c.k==='decide'){for(var k in DECIDE_F)if(DECIDE_F[k]===v)return k;return null;}
  if(c.t==='chk')return Array.isArray(v)&&v.length?v.slice():null;
  return c.t==='num'||c.t==='resp'?String(Number(v)):String(v);
}
function numeroMalo(c,v){if(v==null||String(v).trim()==='')return false;var n=Number(String(v).replace(',','.'));return !isFinite(n)||n>=1000||(c.k==='renta_uf'?n<0:n<=0);}
// Lo que la ficha ya tiene manda sobre lo guardado en la bitácora (la ficha es la única fuente).
function mezclarFicha(S,f){var r=JSON.parse(JSON.stringify(S||{}));camposFicha().forEach(function(c){var v=deFicha(c,f&&f[c.ficha]);if(v!=null)r[c.k]=v;});return r;}
// Solo lo que cambió respecto de la ficha: así nunca se pisa algo que otra persona editó en el CRM.
function cambiosFicha(S,f){var d={};camposFicha().forEach(function(c){
  if(c.t==='num'&&numeroMalo(c,S[c.k]))return;
  if(c.t==='chk'){var x=aFicha(c,S[c.k]),y=aFicha(c,f&&f[c.ficha]);if(JSON.stringify(x)!==JSON.stringify(y))d[c.ficha]=x;return;}
  var v=aFicha(c,S[c.k]),a=f&&f[c.ficha]!=null&&f[c.ficha]!==''?f[c.ficha]:null;if(c.t==='num'||c.t==='resp')a=a==null?null:Number(a);
  if(c.t==='resp'&&v==null)return;if(typeof a==='string'&&!a.trim())a=null;
  if(v!==(typeof a==='string'?a.trim():a))d[c.ficha]=v;});
  // Reglas de la base que no deben frenar el autoguardado: el cambio espera hasta tener su dato (se avisa en «Ficha comercial»).
  if('prioridad' in d&&!String(S.prioridad_motivo||'').trim()){delete d.prioridad;delete d.prioridad_motivo;}
  if(d.temperatura==='caliente'&&!S.senal_caliente)delete d.temperatura;
  // Formalización / Regularización son servicios puntuales (se cierran con «Servicio puntual»): no borran el plan mensual de la ficha.
  if('plan' in d&&d.plan===null&&(S.plan==='formalizacion'||S.plan==='regularizacion'))delete d.plan;
  if('senal_caliente' in d&&S.temperatura==='caliente'&&!(f&&f.temperatura==='caliente')&&!('temperatura' in d))delete d.senal_caliente;
  return d;}
// Lo que el guion todavía no puede guardar en la ficha y por qué (para avisar sin bloquear).
function pendientesFicha(S,f){S=S||{};var r=[],a=f&&f.prioridad?f.prioridad:null;
  if(S.prioridad&&S.prioridad!==a&&!String(S.prioridad_motivo||'').trim())r.push({k:'prioridad_motivo',l:'Motivo del cambio de prioridad'});
  if(S.temperatura==='caliente'&&!S.senal_caliente&&!(f&&f.temperatura==='caliente'))r.push({k:'senal_caliente',l:'Señal concreta de «Caliente»'});
  return r;}
function camposBitacora(S){var r={};Object.keys(S||{}).forEach(function(k){var c=campo(k);if(c&&c.ficha&&DUALES.indexOf(k)<0)return;r[k]=S[k];});return r;}
function avanceFicha(S){var cs=camposFicha().filter(function(c){return !c.opc&&!c.sinAvance&&visible(S,c);}),f=cs.filter(function(c){return !lleno(S,c);});return {n:cs.length-f.length,t:cs.length,faltan:f.filter(function(c){return !c.auto;}).concat(f.filter(function(c){return c.auto;})).map(function(c){return {k:c.k,l:c.l};})};}
// Agenda nueva (recibe_hoy · comenzar): llega puesta en su pregunta y el guion solo completa.
function precargaFicha(f,S){f=f||{};S=S||{};var r={};
  if(!S.traspaso&&{este_mes:1,proximo_mes:1}[f.comenzar])r.traspaso=f.comenzar==='este_mes'?'este_mes':'prox_mes';
  if(!S.traspaso&&{tres_meses_mas:1,comparando:1}[f.comenzar])r.traspaso='por_definir';
  if(!S.quien&&f.recibe_hoy==='lo_llevo_yo')r.quien='propio';if(!S.quien&&f.recibe_hoy==='sin_contador')r.quien='nadie';
  if(!S.recibe_reportes&&f.recibe_hoy==='solo_declara')r.recibe_reportes='no';
  if(!S.recibe_reportes&&(f.recibe_hoy==='balances_reuniones'||f.recibe_hoy==='reportes_ocasionales'))r.recibe_reportes='si';
  return r;}
function lista(S,k,sin){return (Array.isArray(S[k])?S[k]:[]).filter(function(x){return (sin||[]).indexOf(x)<0;}).map(function(x){return etiqueta(k,x);});}
function unir(a){return a.length<2?(a[0]||''):a.slice(0,-1).join(', ')+' y '+a[a.length-1];}
function cap(t){return t?t.charAt(0).toUpperCase()+t.slice(1):'';}
// Textos que se redactan solos con lo marcado (solo hechos anotados; nada inventado). Vacío si aún no hay datos.
// Textos que se redactan solos (solo datos de hecho; nada inventado). El Diagnóstico, el Espejo y el motivo de la recomendación
// NO se redactan solos (matriz Cierre Invertido): se escriben con las palabras del cliente.
function sugerir(S,lead){S=S||{};var r={};
  r.adicionales=S.laboral==='si'?'Gestión Laboral'+(S.ntrab&&S.ntrab!=='0'?' · '+etiqueta('ntrab',S.ntrab)+' trabajador'+(S.ntrab==='1'?'':'es'):''):'';
  r.decide_nombre=S.decide==='el'&&lead&&lead.nombre?String(lead.nombre).slice(0,120):'';
  return r;}
// Pista (no se escribe sola): por qué la brújula calza ese plan, para ayudarte a redactar el motivo.
function pistaMotivo(S){if(PLANES_F.indexOf(S&&S.plan)<0)return '';var b=brujula(S,0).planes.filter(function(x){return x.k===S.plan;})[0];return b&&b.why.length?cap(unir(b.why)):'';}
function falta(v,k){return v&&String(v).trim()?String(v).trim():'[falta: '+k+']';}
// Espejo: lo que marcó en la agenda y lo que dijo en la reunión, SIEMPRE por separado (nunca se copia uno en el otro).
function espejo(S,resp){S=S||{};resp=resp||{};var ag=[];
  if(resp.dolor)ag.push(['Lo que quiere resolver',String(resp.dolor)]);
  if(Array.isArray(resp.dolorop)&&resp.dolorop.length)ag.push(['Marcó',resp.dolorop.join(', ')]);
  return {agenda:ag,reunion:[['Problema',S.problema||''],['Consecuencia',S.consecuencia||''],['Objetivo',S.objetivo||'']].filter(function(x){return x[1];}),
    frase:'“Déjame confirmar que entendí: hoy '+falta(S.problema,'problema')+' y lo que quieres es '+falta(S.objetivo,'objetivo')+', ¿cierto?”'};}
var NOMBRE_PLAN={cumplimiento:'Cumplimiento',pro:'PRO',estrategico:'Estratégico',formalizacion:'Formalización',regularizacion:'Regularización'};
// Valor: resumen → recomendación → inversión → silencio. Solo el plan recomendado; las otras opciones van plegadas.
function guionValor(S){S=S||{};var v=S.valor_presentado_uf,pl=NOMBRE_PLAN[S.plan];
  var otras=PLANES_F.filter(function(k){return k!==S.plan;}).map(function(k){return NOMBRE_PLAN[k]+': '+(k==='estrategico'?'desde ':'')+String(PRECIOS[k]).replace('.',',')+' UF al mes';});
  return {resumen:'“Por lo que me contaste, hoy quieres resolver '+falta(S.problema,'problema')+'. Si recibes acompañamiento durante el año, buscas '+falta(S.deseo||S.objetivo,'resultado')
      +'. Y si todo sigue igual, el riesgo es '+falta(S.consecuencia,'consecuencia')+'. ¿Cierto?”',
    recomendacion:'“Por eso te recomiendo el plan '+falta(pl,'plan')+', porque '+falta(S.motivo_recomendacion,'motivo de la recomendación')+'.”',
    inversion:'“La inversión para acompañarte durante el año es de '+(v?String(v).replace('.',',')+' UF al mes':'[falta: valor]')+'.”',
    silencio:'Haz silencio. Registra la respuesta. No agregues explicaciones antes de que el cliente reaccione.',otras:otras};}
// Objeciones: guía según el tipo (textos de la matriz).
function guiaObjecion(S){S=S||{};var r=[];if(!S.objecion_tipo)return r;
  if(S.objecion_tipo==='caro'&&!respondio(S,'problema'))r.push('Antes de hablar del valor, vuelve a preguntar qué quiere resolver y qué consecuencias está viviendo.');
  (GUIA_OBJ[S.objecion_tipo]||[]).forEach(function(x){r.push(x);});
  r.push('No ofrezcas descuentos. Registra qué falta para decidir y la próxima fecha.');return r;}
// Valor de catálogo según lo marcado: se OFRECE con un toque, nunca se escribe solo.
function valorCatalogo(S){if(PLANES_F.indexOf(S.plan)<0)return null;return Math.round((PRECIOS[S.plan]+(S.laboral==='si'?nTrab(S)*PRECIOS.laboral_trab:0))*100)/100;}
var RESULTADOS={sin_propuesta:'Asistió · sin propuesta aún',propuesta:'Propuesta presentada',seguimiento:'Seguimiento',puntual:'Servicio puntual',ganado:'Ganado',perdido:'Perdido',no_asistio:'No asistió'};
function fechaCl(y){var p=String(y||'').slice(0,10).split('-');return p.length===3?p[2]+'-'+p[1]+'-'+p[0]:'';}
// Resumen comercial de la reunión: filas [etiqueta, texto] solo con lo registrado.
function resumen(r){r=r||{};var f=[],u=function(v){return v==null?null:String(v).replace('.',',')+' UF';},pon=function(l,v){if(v!=null&&String(v).trim()!=='')f.push([l,String(v)]);};
  pon('Resultado',RESULTADOS[r.resultado]||r.resultado);
  if(r.motivo)MOTIVOS.forEach(function(m){if(m[0]===r.motivo)pon('Motivo de pérdida',m[1]);});
  pon('Situación actual',r.situacion);pon('Problema principal',r.problema);pon('Consecuencia',r.consecuencia);pon('Objetivo',r.objetivo);pon('En sus palabras',r.frase?'«'+r.frase+'»':null);pon('Qué espera del contador',r.espera_contador);
  pon('No quiso responder',Array.isArray(r.diag_sin_respuesta)?r.diag_sin_respuesta.map(function(k){return etiqueta('diag_sin_respuesta',k);}).join(', '):null);
  pon('Espejo',{confirmo:'Confirmó',corrigio:'Corrigió',no_confirmo:'No confirmó'}[r.espejo]);
  pon('¿Es un problema?',{si:'Sí',no:'No',no_responde:'No quiso responder'}[r.esc_problema]);pon('¿Importante resolverlo este año?',{si:'Sí',no:'No',no_sabe:'Todavía no lo sabe'}[r.esc_importante]);
  pon('Lo que espera conseguir',r.deseo);
  pon('Plan recomendado',{cumplimiento:'Cumplimiento',pro:'PRO',estrategico:'Estratégico'}[r.plan]);pon('Por qué',r.motivo_recomendacion);
  pon('Resumen confirmado',{si:'Sí, confirmó',corrigio:'Corrigió una parte',no:'No confirmó',no_responde:'No quiso responder'}[r.resumen_ok]);
  pon('Valor mensual presentado',u(r.valor_presentado_uf));pon('Valor mensual contratado',u(r.valor_vendido_uf));pon('Operación Renta',u(r.renta_uf));pon('Servicios adicionales',r.adicionales);
  pon('Servicio puntual',{formalizacion:'Formalización',regularizacion:'Regularización',cumplimiento:'Cumplimiento'}[r.servicio]);
  pon('Forma de pago',r.forma_pago);pon('Respuesta al valor',r.respuesta_valor);
  pon('Quién decide',r.decide_nombre||({yo:'Él/ella',con_socio:'Con socio/a',otra_persona:'Otra persona'}[r.decide]));pon('Objeción',[opcion(OBJECIONES,r.objecion_tipo),r.objecion].filter(Boolean).join(' · '));
  pon('Qué falta para decidir',r.falta_decidir);pon('Canal del próximo contacto',{whatsapp:'WhatsApp',llamada:'Llamada',correo:'Correo',reunion:'Reunión',otro:'Otro'}[r.canal_proximo]);
  pon('Señal de «Caliente»',opcion(SENALES,r.senal_caliente));pon('Reactivar el',fechaCl(r.reactivar_fecha));
  pon('Propuesta enviada',fechaCl(r.propuesta_enviada_el));pon('Propuesta vigente hasta',fechaCl(r.propuesta_vigencia));pon('Fecha de inicio',fechaCl(r.fecha_inicio));pon('Incorporación',r.incorporacion?'Por iniciar (sigue en Onboarding)':null);
  pon('Temperatura',{caliente:'Caliente',tibio:'Tibio',frio:'Frío'}[r.temperatura]);pon('Prioridad',{alta:'Alta',media:'Media',baja:'Baja'}[r.prioridad]);pon('Responsable',r.responsable);pon('Notas',r.notas);
  pon('Próximo paso',r.accion?r.accion+(r.fecha?' · '+fechaCl(r.fecha):''):null);return f;}

var API={bloqueo:bloqueo,diagOk:diagOk,escOk:escOk,respondio:respondio,espejo:espejo,guionValor:guionValor,guiaObjecion:guiaObjecion,pistaMotivo:pistaMotivo,pendientesFicha:pendientesFicha,OBJECIONES:OBJECIONES,SENALES:SENALES,NO_RESP:NO_RESP,
  camposFicha:camposFicha,mezclarFicha:mezclarFicha,cambiosFicha:cambiosFicha,camposBitacora:camposBitacora,avanceFicha:avanceFicha,precargaFicha:precargaFicha,sugerir:sugerir,
  valorCatalogo:valorCatalogo,numeroMalo:numeroMalo,resumen:resumen,GUION_VERSION:GUION_VERSION,BLOQUES:BLOQUES,FASES:FASES,FASE_MIN:FASE_MIN,MOTIVOS:MOTIVOS,PRECIOS:PRECIOS,LEGADO:LEGADO,
  campos:campos,campo:campo,etiqueta:etiqueta,lleno:lleno,visible:visible,avanceBloque:avanceBloque,onb:onb,fase:fase,
  precarga:precarga,deLaAgenda:deLaAgenda,extras:extras,brujula:brujula};
if(typeof module!=='undefined'&&module.exports)module.exports=API;
raiz.ComGuion=API;
})(typeof window!=='undefined'?window:globalThis);
