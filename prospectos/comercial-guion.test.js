// Pruebas de prospectos/comercial-guion.js · ejecutar: node --test prospectos/comercial-guion.test.js  (datos 100% sintéticos)
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const G = require('./comercial-guion.js');

// Mismas reglas que la base (public.com_validar_campos / com_validar_notas / com_bitacoras_guion_version_check).
const CLAVE_PROHIBIDA = /(clave|password|passwd|contrasena|token|secret|previred|api_?key|credencial|certificado|pfx|passphrase|^pin$|^pin_|_pin$)/;

test('versión del guion Cierre Invertido con el formato que acepta la base', () => {
  assert.match(G.GUION_VERSION, /^[a-z0-9._-]{1,30}$/);
  assert.match(G.GUION_VERSION, /^ci-/);
  assert.notEqual(G.GUION_VERSION, G.LEGADO.version);
});

test('las pantallas que abren bitácoras sin cargar el guion usan la misma versión por defecto', () => {
  for (const f of ['reuniones.js', 'simple.js']) {
    const src = fs.readFileSync(path.join(__dirname, f), 'utf8');
    const m = src.match(/ComGuionVersion\|\|'([^']+)'/);
    assert.ok(m, f);
    assert.equal(m[1], G.GUION_VERSION, f);
  }
});

test('método Cierre Invertido: 9 secciones en orden (Preparación → Cierre)', () => {
  assert.deepEqual(G.BLOQUES.map((b) => b.num + ' ' + b.n), ['A Preparación', 'B Diagnóstico', 'C Espejo', 'D Escalera del Sí', 'E Nuestro Motor', 'F Recomendación', 'G Valor', 'H Objeciones', 'I Cierre']);
  assert.equal(G.FASES.length, G.FASE_MIN.length);
  assert.deepEqual(G.FASE_MIN, [0, 2, 12, 14, 17, 19, 22, 25, 28]);
});

test('Diagnóstico: 5 preguntas abiertas TEXTUALES de la matriz, cada una a su campo de la ficha', () => {
  const qs = G.BLOQUES.find((b) => b.id === 'dia').campos.filter((c) => c.qt);
  assert.deepEqual(qs.map((c) => [c.q, c.ficha]), [[1, 'situacion'], [2, 'problema'], [3, 'consecuencia'], [4, 'objetivo'], [5, 'espera_contador']]);
  assert.equal(qs[0].qt, '“Cuéntame, ¿cómo están llevando hoy la contabilidad de tu empresa?”');
  assert.equal(qs[1].qt, '“¿Qué es lo que más te preocupa o te incomoda de la forma en que la están llevando?”');
  assert.equal(qs[2].qt, '“¿Qué consecuencias está generando eso en tu empresa?”');
  assert.equal(qs[3].qt, '“Si llegaras a tu declaración anual con todo ordenado y sin sorpresas, ¿qué cambiaría para ti?”');
  assert.equal(qs[4].qt, '“¿Qué tendría que entregarte tu contador para que sientas que realmente estás acompañado durante el año?”');
  for (const c of qs) assert.ok(!c.auto, c.k + ' no se redacta solo');
  assert.deepEqual(G.campo('diag_sin_respuesta').o.map((o) => o[0]), ['situacion', 'problema', 'consecuencia', 'objetivo', 'espera_contador']);
});

test('Escalera del Sí: 4 escalones con las preguntas y opciones de la matriz', () => {
  assert.equal(G.campo('esc_problema').qt, '“¿Esto hoy es un problema para ti?”');
  assert.deepEqual(G.campo('esc_problema').o.map((o) => o[0]), ['si', 'no', 'no_responde']);
  assert.equal(G.campo('esc_importante').qt, '“¿Resolverlo durante el año es importante para ti?”');
  assert.deepEqual(G.campo('esc_importante').o.map((o) => o[0]), ['si', 'no', 'no_sabe']);
  assert.equal(G.campo('deseo').qt, '“¿Qué esperas conseguir al llegar a tu declaración anual con la información lista y las decisiones tomadas?”');
  // «Explora antes…» solo si respondió que no
  assert.equal(G.visible({}, G.campo('nota_esc1')), false);
  assert.equal(G.visible({ esc_problema: 'no' }, G.campo('nota_esc1')), true);
});

test('compuertas: sin diagnóstico no hay plan ni valor; el Motor va después de la Escalera (salvo que lo pida)', () => {
  const b = (id) => G.BLOQUES.find((x) => x.id === id);
  assert.match(G.bloqueo({}, b('rec')), /problema, consecuencia y objetivo/);
  assert.match(G.bloqueo({ problema: 'x', consecuencia: 'y' }, b('rec')), /objetivo/);
  assert.equal(G.bloqueo({ problema: 'x', consecuencia: 'y', diag_sin_respuesta: ['objetivo'] }, b('rec')), '', '«no quiso responder» cuenta como respondida');
  const diag = { problema: 'x', consecuencia: 'y', objetivo: 'z' };
  assert.match(G.bloqueo(diag, b('val')), /Escalera/);
  assert.equal(G.bloqueo({ ...diag, esc_problema: 'si', esc_importante: 'si' }, b('val')), '');
  assert.equal(G.bloqueo({ ...diag, valor_antes: 'si' }, b('val')), '', 'excepción registrada: pidió el precio antes');
  assert.match(G.bloqueo({}, b('mot')), /después de la Escalera/);
  assert.equal(G.bloqueo({ motor_pidio: 'si' }, b('mot')), '');
  assert.equal(G.bloqueo({}, b('dia')), '');
});

test('Espejo: lo de la agenda y lo de la reunión van por separado; la agenda nunca se copia a las palabras del cliente', () => {
  const e = G.espejo({ problema: 'me avisan el IVA el mismo día', objetivo: 'dormir tranquilo' }, { dolor: 'ordenar mis impuestos', dolorop: ['Ordenar impuestos'] });
  assert.deepEqual(e.agenda.map((x) => x[0]), ['Lo que quiere resolver', 'Marcó']);
  assert.ok(e.reunion.some((x) => x[1] === 'me avisan el IVA el mismo día'));
  assert.match(e.frase, /hoy me avisan el IVA el mismo día y lo que quieres es dormir tranquilo/);
  assert.match(G.espejo({}, {}).frase, /\[falta: problema\]/);
  assert.equal(G.precarga({ dolor: 'ordenar mis impuestos' }).campos.frase, undefined);
});

test('Valor: resumen → recomendación → inversión → silencio; solo el plan recomendado (otras opciones aparte)', () => {
  const v = G.guionValor({ problema: 'el desorden', consecuencia: 'multas', deseo: 'llegar tranquilo a abril', plan: 'pro', motivo_recomendacion: 'necesita seguimiento', valor_presentado_uf: '3' });
  assert.match(v.resumen, /hoy quieres resolver el desorden\. Si recibes acompañamiento durante el año, buscas llegar tranquilo a abril\. Y si todo sigue igual, el riesgo es multas/);
  assert.match(v.recomendacion, /plan PRO, porque necesita seguimiento/);
  assert.match(v.inversion, /3 UF al mes/);
  assert.match(v.silencio, /Haz silencio/);
  assert.equal(v.otras.length, 2);
  assert.ok(!v.otras.some((x) => /PRO/.test(x)));
  assert.deepEqual(G.campo('resumen_ok').o.map((o) => o[0]), ['si', 'corrigio', 'no', 'no_responde']);
});

test('Objeciones: 9 tipos y guía textual; «caro» sin problema explicado pide volver al diagnóstico; nunca descuentos', () => {
  assert.equal(G.OBJECIONES.length, 9);
  assert.match(G.guiaObjecion({ objecion_tipo: 'caro', problema: 'x' }).join(' '), /¿caro en comparación con qué\?/);
  assert.match(G.guiaObjecion({ objecion_tipo: 'caro' })[0], /vuelve a preguntar qué quiere resolver/);
  assert.match(G.guiaObjecion({ objecion_tipo: 'pensar', problema: 'x' }).join(' '), /presupuesto o por seguridad/);
  assert.match(G.guiaObjecion({ objecion_tipo: 'socio', problema: 'x' }).join(' '), /ya era un sí/);
  for (const t of G.OBJECIONES) assert.match(G.guiaObjecion({ objecion_tipo: t[0], problema: 'x' }).join(' '), /No ofrezcas descuentos/);
  assert.deepEqual(G.guiaObjecion({}), []);
});

test('Caliente necesita señal y la prioridad manual su motivo: el autoguardado no los manda incompletos', () => {
  const f = { temperatura: 'tibio', prioridad: 'media' };
  let d = G.cambiosFicha({ temperatura: 'caliente', prioridad: 'alta' }, f);
  assert.ok(!('temperatura' in d) && !('prioridad' in d));
  assert.deepEqual(G.pendientesFicha({ temperatura: 'caliente', prioridad: 'alta' }, f).map((x) => x.k), ['prioridad_motivo', 'senal_caliente']);
  d = G.cambiosFicha({ temperatura: 'caliente', senal_caliente: 'eligio_fecha', prioridad: 'alta', prioridad_motivo: 'multas SII' }, f);
  assert.equal(d.temperatura, 'caliente'); assert.equal(d.senal_caliente, 'eligio_fecha'); assert.equal(d.prioridad, 'alta'); assert.equal(d.prioridad_motivo, 'multas SII');
});

test('Formalización / Regularización no borran el plan mensual de la ficha (la base solo acepta Cumplimiento, PRO o Estratégico)', () => {
  assert.equal('plan' in G.cambiosFicha({ plan: 'formalizacion' }, { plan: 'pro' }), false);
  assert.equal(G.cambiosFicha({ plan: 'pro' }, { plan: 'cumplimiento' }).plan, 'pro');
  assert.equal(G.cambiosFicha({ plan: 'aun_no' }, { plan: 'pro' }).plan, null);
});

test('«no quiso responder» viaja a la ficha como lista y solo cuando cambia', () => {
  assert.deepEqual(G.cambiosFicha({ diag_sin_respuesta: ['objetivo', 'consecuencia'] }, {}).diag_sin_respuesta, ['consecuencia', 'objetivo']);
  assert.equal('diag_sin_respuesta' in G.cambiosFicha({ diag_sin_respuesta: ['objetivo', 'consecuencia'] }, { diag_sin_respuesta: ['consecuencia', 'objetivo'] }), false);
  assert.equal(G.cambiosFicha({}, { diag_sin_respuesta: ['objetivo'] }).diag_sin_respuesta, null);
  assert.deepEqual(G.mezclarFicha({}, { diag_sin_respuesta: ['objetivo'] }).diag_sin_respuesta, ['objetivo']);
  assert.match(G.brujula({ diag_sin_respuesta: ['problema'] }, 0).alertas.map((x) => x[1]).join(' '), /No quiso responder: 2 · Problema/);
});

test('claves de campos únicas y válidas para la base (sin palabras de clave/contraseña ni "previred")', () => {
  const ks = G.campos().map((c) => c.k);
  assert.equal(new Set(ks).size, ks.length);
  for (const k of ks) {
    assert.match(k, /^[a-z0-9_]{1,40}$/);
    if (k !== 'sii_acceso') assert.doesNotMatch(k, CLAVE_PROHIBIDA, k);
  }
  assert.ok(ks.length <= 150);
  // Notas: bloques vigentes + general + notas de una bitácora c1 (8) o c2 (5) que se continúe → bajo el límite de 20 de la base.
  assert.ok(G.BLOQUES.length + 1 + 8 <= 20);
  const ids = G.BLOQUES.map((b) => b.id);
  for (const id of Object.keys(G.LEGADO.notas)) assert.ok(!ids.includes(id), 'un bloque nuevo no reutiliza el id de uno antiguo: ' + id);
});

test('SII: solo ¿tiene acceso? con opciones si/no/contador, nunca un campo de texto', () => {
  const c = G.campo('sii_acceso');
  assert.equal(c.t, 'op');
  assert.deepEqual(c.o.map((o) => o[0]), ['si', 'no', 'contador']);
  assert.equal(c.onb, 1);
});

test('los 🧩 del onboarding de c1 siguen en el guion (con la misma clave), aunque algunos queden opcionales', () => {
  const onb = G.campos().filter((c) => c.onb).map((c) => c.k);
  for (const k of ['razon_social', 'rut_empresa', 'giro', 'inicio_act', 'tipo_soc', 'socios', 'cont_ant', 'traspaso', 'erp', 'sii_acceso', 'ntrab',
                   'regimen', 'iva', 'f29_dia', 'f29_atrasados', 'f22', 'urgencias', 'urg_det', 'plan', 'compromisos']) assert.ok(onb.includes(k), k);
  // Datos de la empresa: opcionales y plegados en la Preparación (no reemplazan las preguntas abiertas).
  for (const k of ['razon_social', 'rut_empresa', 'giro', 'tipo_soc', 'socios']) { assert.equal(G.campo(k).opc, 1, k); assert.equal(G.campo(k).q, 'e', k); }
});

test('las claves reutilizadas de c1 conservan sus valores (las bitácoras antiguas se leen igual)', () => {
  const mismas = { ventas: ['hasta5', '5a20', '20a50', 'mas50'], ntrab: ['0', '1', '2', '3', '4', '5', '6+'], quien: ['externo', 'interno', 'propio', 'nadie'],
    plan: ['cumplimiento', 'pro', 'estrategico', 'formalizacion', 'regularizacion', 'aun_no'], traspaso: ['este_mes', 'prox_mes', 'por_definir'], reuniones: ['no', 'trimestral', 'mensual'],
    tipo_soc: ['spa', 'ltda', 'eirl', 'pn', 'otra'], regimen: ['propyme_t', 'propyme_g', 'semi', 'presunta', 'no_sabe'] };
  for (const [k, vs] of Object.entries(mismas)) assert.deepEqual(G.campo(k).o.map((o) => o[0]), vs, k);
  // Las opciones de c1 de dolores y urgencias siguen existiendo (se agregaron, no se quitaron).
  for (const v of ['iva_tarde', 'renta', 'como_va', 'no_responde', 'solo_cumplir', 'multas', 'decisiones', 'precio']) assert.ok(G.campo('dolores').o.some((o) => o[0] === v), v);
  for (const v of ['multas', 'fiscalizacion', 'cont_atrasada', 'plazo', 'ninguna']) assert.ok(G.campo('urgencias').o.some((o) => o[0] === v), v);
});

test('bitácora c1: lo que ya no se pregunta se muestra (solo lectura) con su etiqueta, también las notas por bloque', () => {
  const S = { ventas: '5a20', canal: ['local', 'online'], meta6: 'tener la caja ordenada', espera: 'siempre', ppm: 'si', campo_raro: 'x' };
  const N = { sit: 'decide con su socia', general: 'nota general', dia: 'nota nueva' };
  const x = G.extras(S, N);
  const mapa = Object.fromEntries(x.campos.map((c) => [c.k, c]));
  assert.equal(mapa.ventas, undefined, 'lo vigente no se duplica');
  assert.equal(mapa.canal.l, '¿Cómo vende?');
  assert.equal(mapa.canal.v, 'Local / tienda, En línea');
  assert.equal(mapa.meta6.v, 'tener la caja ordenada');
  assert.equal(mapa.espera.v, 'Disponible siempre / 24/7');
  assert.equal(mapa.campo_raro.l, 'campo_raro', 'una clave desconocida igual se muestra');
  assert.deepEqual(x.notas, [{ id: 'sit', n: 'Situación actual', v: 'decide con su socia' }]);
  assert.deepEqual(G.extras({}, {}), { campos: [], notas: [] });
});

test('precarga desde la agenda: rellena solo lo vacío, deja pistas y marca ✓', () => {
  const resp = { ventas: '5a20', trabajadores: '1a5', contabilidad: 'yo', sociedades: 'no', historicos: 'si', rubro: 'ferretería', dolor: 'me avisan tarde' };
  const r = G.precarga(resp, 'Empresa Demo SpA', { giro: 'ya anotado' });
  assert.equal(r.campos.ventas, '5a20');
  assert.equal(r.campos.quien, 'propio');
  assert.equal(r.campos.mas_sociedades, 'no');
  assert.equal(r.campos.atrasos, 'si');
  assert.equal(r.campos.frase, undefined, 'lo de la agenda no se copia a las palabras del cliente');
  assert.equal(r.campos.razon_social, 'Empresa Demo SpA');
  assert.equal(r.campos.giro, undefined, 'no pisa lo ya anotado');
  assert.equal(r.campos.ntrab, undefined, 'un tramo 1 a 5 no es un número exacto');
  assert.match(r.pistas.ntrab, /1 a 5/);
  assert.equal(r.origen.ventas, true);
  assert.equal(G.precarga({ trabajadores: 'ninguno' }).campos.ntrab, '0');
  assert.equal(G.precarga({ trabajadores: '6a20' }).campos.ntrab, '6+');
  assert.equal(G.precarga({ historicos: 'nose' }).campos.atrasos, 'no_sabe');
  assert.equal(G.precarga({ historicos: 'no' }).campos.atrasos, 'no');
  assert.deepEqual(G.precarga(null).campos, {});
  // Cada campo precargado existe en el guion vigente y su valor es una opción válida.
  const todo = G.precarga({ ventas: 'mas80', trabajadores: 'mas20', contabilidad: 'nadie', sociedades: 'si', historicos: 'nose', rubro: 'r', dolor: 'd' }, 'E');
  for (const [k, v] of Object.entries(todo.campos)) {
    const c = G.campo(k);
    assert.ok(c, k);
    if (c.o) assert.ok(c.o.some((o) => o[0] === v), k + '=' + v);
  }
});

test('✓ de la agenda: coincide → marcado; si lo corrigieron → sin marca', () => {
  const resp = { ventas: '5a20', contabilidad: 'externo', sociedades: 'no' };
  const o = G.deLaAgenda({ ventas: '5a20', quien: 'interno', mas_sociedades: 'no' }, resp, null);
  assert.equal(o.ventas, true);
  assert.equal(o.mas_sociedades, true);
  assert.equal(o.quien, undefined, 'lo corrigió en la reunión');
  assert.deepEqual(G.deLaAgenda({}, null, null), {});
});

test('brújula: trabajadores → Gestión Laboral 0,39 UF por trabajador', () => {
  const a = G.brujula({ ntrab: '3' }, 0).alertas.map((x) => x[1]).join(' | ');
  assert.match(a, /Gestión Laboral/);
  assert.match(a, /0,39 UF por trabajador/);
  assert.match(a, /1,17 UF/);
});

test('brújula: F29 atrasados → N × $19.990 (hoja aprobada)', () => {
  assert.equal(G.PRECIOS.f29, 19990);
  const a = G.brujula({ f29_dia: 'no', f29_atrasados: '3' }, 0).alertas.map((x) => x[1]).join(' | ');
  assert.match(a, /3 × \$19\.990 = \$59\.970/);
  const sinN = G.brujula({ f29_dia: 'no' }, 0).alertas.map((x) => x[1]).join(' | ');
  assert.match(sinN, /pregunta cuántos/);
  assert.equal(G.brujula({ f29_dia: 'si', f29_atrasados: '3' }, 0).f29_clp, 0, 'si está al día no cuenta los atrasados');
});

test('brújula: atrasos / no sabe / boletas / cotizaciones', () => {
  const t = (S) => G.brujula(S, 0).alertas.map((x) => x[1]).join(' | ');
  assert.match(t({ atrasos: 'si' }), /Regularizar primero/);
  assert.match(t({ atrasos: 'no_sabe' }), /No sabe si está al día/);
  assert.match(t({ boletas_hon: 'si' }), /boletas de honorarios/);
  assert.match(t({ cotiz_dia: 'no' }), /Cotizaciones atrasadas/);
});

test('brújula: "solo quiero cumplir" sin trabajadores → Cumplir (el plan simple)', () => {
  const b = G.brujula({ dolores: ['solo_cumplir'], ntrab: '0', ventas: 'hasta5' }, 0);
  assert.equal(b.gana.k, 'cumplimiento');
  assert.ok(b.alertas.some((x) => /Calza Cumplir/.test(x[1])));
});

test('brújula: IVA tarde / no sé cómo va → Controlar (PRO); sociedades + decisiones + mensual → Decidir desde 7 UF', () => {
  assert.equal(G.brujula({ dolores: ['iva_tarde', 'como_va'], ventas: '5a20' }, 0).gana.k, 'pro');
  const d = G.brujula({ mas_sociedades: 'si', decision: ['invertir'], reuniones: 'mensual' }, 0);
  assert.equal(d.gana.k, 'estrategico');
  assert.equal(d.gana.precio, 'desde 7 UF/mes');
});

test('brújula: menor precio, sin acceso SII, renta pendiente y avisos de tiempo', () => {
  const a = G.brujula({ motivo_cambio: ['precio'], sii_acceso: 'no', f22: 'pendiente' }, 23).alertas.map((x) => x[1]).join(' | ');
  assert.match(a, /caro en comparación con qué/);
  assert.match(a, /flujo seguro/);
  assert.match(a, /Operación Renta/);
  assert.match(a, /Van 23 min/);
  assert.match(G.brujula({ problema: 'x', consecuencia: 'y', objetivo: 'z' }, 20).alertas.map((x) => x[1]).join(' | '), /Recomendación/);
  // compat c1: expectativa 24/7 sigue alertando en bitácoras antiguas
  assert.match(G.brujula({ espera: 'siempre' }, 0).alertas.map((x) => x[1]).join(' | '), /ilimitada/);
});

test('brújula: "te falta preguntar" sigue el método y se vacía al completar', () => {
  const f = G.brujula({}, 0).falta.map((x) => x[1]);
  assert.match(f[0], /^🔎 1 ·/);
  assert.ok(f.some((x) => /Espejo/.test(x)) && f.some((x) => /🪜 1/.test(x)));
  const lleno = { situacion: 'a', problema: 'b', consecuencia: 'c', diag_sin_respuesta: ['objetivo'], espera_contador: 'e', espejo: 'confirmo', esc_problema: 'si', esc_importante: 'si', deseo: 'd' };
  assert.equal(G.brujula(lleno, 0).falta.length, 0);
  assert.equal(G.brujula({ ...lleno, plan: 'pro' }, 0).falta.length, 1, 'plan sin motivo');
});

test('foto de la brújula para el cierre: chica y con la versión del guion', () => {
  const f = G.brujula({ ntrab: '2', f29_dia: 'no', f29_atrasados: '2' }, 12).foto;
  assert.equal(f.guion, G.GUION_VERSION);
  assert.equal(f.trabajadores, 2);
  assert.equal(f.f29, 2);
  assert.ok(JSON.stringify(f).length < 20000);
});

test('fases del reloj según el minuto', () => {
  assert.equal(G.FASES[G.fase(0)], 'Preparación');
  assert.equal(G.FASES[G.fase(5)], 'Diagnóstico');
  assert.equal(G.FASES[G.fase(18)], 'Motor');
  assert.equal(G.FASES[G.fase(23)], 'Valor');
  assert.equal(G.FASES[G.fase(40)], 'Cierre');
});

test('avance por bloque: no cuenta los opcionales, las notas ni las excepciones, y respeta los dependientes', () => {
  const pre = G.BLOQUES.find((b) => b.id === 'pre');
  assert.equal(G.avanceBloque({ razon_social: 'X' }, pre).n, 0, 'un opcional no suma al avance');
  assert.equal(G.onb({ razon_social: 'X', sii_acceso: 'si' }).n, 2, 'pero sí al conteo 🧩');
  const esc = G.BLOQUES.find((b) => b.id === 'esc');
  assert.equal(G.avanceBloque({}, esc).t, 3, 'la nota no cuenta');
  const cie = G.BLOQUES.find((b) => b.id === 'cie');
  assert.equal(G.avanceBloque({ temperatura: 'caliente' }, cie).t, G.avanceBloque({}, cie).t + 1, 'la señal aparece solo con Caliente');
  const dia = G.BLOQUES.find((b) => b.id === 'dia');
  assert.equal(G.avanceBloque({}, dia).t, 5, '«no quiso responder» no cuenta como pregunta');
});

test('nunca se le dice "honorarios" a nuestros servicios: solo aparece en la pregunta de boletas que paga el cliente', () => {
  const textos = [];
  for (const b of G.BLOQUES) { textos.push(b.f, ...(b.guia || [])); for (const c of b.campos) textos.push(c.l, c.qt || '', c.qa || '', ...(c.o || []).map((o) => o[1])); }
  const con = textos.filter((t) => /honorario/i.test(t));
  assert.ok(con.length >= 1);
  for (const t of con) assert.match(t, /boletas de honorarios/i, t);
});

test('motivos de pérdida = catálogo de la base', () => {
  assert.deepEqual(G.MOTIVOS.map((m) => m[0]), ['precio', 'eligio_otro', 'no_responde', 'no_calza', 'lo_hara_solo', 'otro']);
});

// ── Guion = ficha (28-12) ──
test('ficha: los datos comerciales tienen una sola clave y ninguna repetida', () => {
  const cs = G.camposFicha(), f = cs.map((c) => c.ficha);
  assert.equal(new Set(f).size, f.length);
  for (const k of ['situacion', 'problema', 'consecuencia', 'objetivo', 'frase', 'espera_contador', 'plan', 'motivo_recomendacion', 'valor_presentado_uf', 'renta_uf', 'adicionales', 'decide', 'decide_nombre', 'objecion', 'temperatura', 'prioridad', 'responsable_id']) assert.ok(f.includes(k), k);
});
test('ficha: solo se manda lo que cambió y la ida y vuelta conserva el valor', () => {
  const ficha = { problema: 'Le avisan tarde', plan: 'pro', decide: 'con_socio', valor_presentado_uf: 3, responsable_id: 4 };
  const S = G.mezclarFicha({}, ficha);
  assert.equal(S.decide, 'socio');
  assert.deepEqual(G.cambiosFicha(S, ficha), {});
  S.valor_presentado_uf = '3,5'; S.problema = '';
  assert.deepEqual(G.cambiosFicha(S, ficha), { problema: null, valor_presentado_uf: 3.5 });
  S.valor_presentado_uf = 'abc'; delete S.responsable_id;
  assert.deepEqual(G.cambiosFicha(S, ficha), { problema: null }, 'un número inválido o un responsable vacío no se mandan');
  assert.deepEqual(G.cambiosFicha({ plan: 'aun_no' }, {}), {}, '«aún no» no es un plan de la ficha');
});
test('ficha: la bitácora no guarda copia de los datos que viven en la ficha', () => {
  assert.deepEqual(G.camposBitacora({ ntrab: '2', problema: 'x', objecion: 'y', plan: 'pro', frase: 'z' }), { ntrab: '2', plan: 'pro', frase: 'z' });
});
test('textos automáticos: solo datos de hecho; el diagnóstico y el motivo NUNCA se redactan solos', () => {
  for (const v of Object.values(G.sugerir({}))) assert.equal(v, '');
  const s = G.sugerir({ quien: 'externo', f29_dia: 'no', dolores: ['caja'], decision: ['crecer'], plan: 'pro', decide: 'el', laboral: 'si', ntrab: '2' }, { nombre: 'Ana Demo' });
  assert.deepEqual(Object.keys(s).sort(), ['adicionales', 'decide_nombre']);
  assert.equal(s.decide_nombre, 'Ana Demo');
  assert.match(s.adicionales, /Gestión Laboral · 2 trabajadores/);
  assert.match(G.pistaMotivo({ plan: 'pro', dolores: ['iva_tarde'] }), /IVA anticipado/);
});
test('valor de catálogo: se ofrece según plan y trabajadores', () => {
  assert.equal(G.valorCatalogo({}), null);
  assert.equal(G.valorCatalogo({ plan: 'pro', laboral: 'si', ntrab: '2' }), Math.round((G.PRECIOS.pro + 2 * G.PRECIOS.laboral_trab) * 100) / 100);
});
test('agenda nueva: recibe_hoy y comenzar llegan puestos y no pisan lo anotado', () => {
  assert.deepEqual(G.precargaFicha({ comenzar: 'proximo_mes', recibe_hoy: 'sin_contador' }, {}), { traspaso: 'prox_mes', quien: 'nadie' });
  assert.deepEqual(G.precargaFicha({ comenzar: 'este_mes' }, { traspaso: 'prox_mes' }), {});
});
test('resumen comercial: solo lo registrado y termina en el próximo paso', () => {
  const r = G.resumen({ resultado: 'propuesta', plan: 'pro', valor_presentado_uf: 3.5, accion: 'Llamar', fecha: '2026-12-29' });
  assert.deepEqual(r, [['Resultado', 'Propuesta presentada'], ['Plan recomendado', 'PRO'], ['Valor mensual presentado', '3,5 UF'], ['Próximo paso', 'Llamar · 29-12-2026']]);
});
