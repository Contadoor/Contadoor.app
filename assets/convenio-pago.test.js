// Pruebas de assets/convenio-pago.js (CONV-PAGO-1) · node --test assets/convenio-pago.test.js · datos ficticios.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const CP = require('./convenio-pago.js');

// Base simulada con las mismas transiciones que avanzar_estado_obligacion.
function base(estado, extra, fallos) {
  const o = Object.assign({ id: 9, tipo_obligacion: 'convenio', convenio_id: 5, convenio_cuota: 2, monto_exigible: 100000, estado, comprobante_path: null }, extra || {});
  const T = { iniciar_ejecucion: ['conciliada', 'en_ejecucion'], corregir: ['rechazada', 'en_ejecucion'], enviar_aprobacion: ['en_ejecucion', 'pendiente_aprobacion'], finalizar: ['aprobada', 'finalizada'] };
  const log = []; fallos = fallos || {};
  return { o, log, d: {
    leer: async () => { log.push('leer'); if (fallos.leer && fallos.leer(log)) throw new Error('sin red'); return Object.assign({}, o); },
    avanzar: async (id, a) => { log.push(a);
      if (fallos[a] === 'antes') throw new Error('sin red');
      if (T[a][0] !== o.estado) throw new Error('estado inválido');
      if (a === 'enviar_aprobacion' && !o.comprobante_path) throw new Error('falta comprobante');
      o.estado = T[a][1];
      if (fallos[a] === 'despues') throw new Error('sin respuesta'); },
    subir: async () => { log.push('subir'); if (fallos.subir === true) throw new Error('pesa mucho'); o.comprobante_path = '9/x.pdf'; if (typeof fallos.subir === 'function') fallos.subir(o); return '9/x.pdf'; }
  } };
}
const X = (e) => Object.assign({ id: 9, convenioId: 5, cuota: 2, monto: 100000, archivo: { name: 'c.pdf' } }, e || {});
const escrituras = (b) => b.log.filter((l) => l !== 'leer');

test('transferida → registra, sube comprobante y envía a aprobación', async () => {
  const b = base('conciliada'); const r = await CP.enviar(b.d, X());
  assert.equal(r.estado, 'pendiente_aprobacion');
  assert.deepEqual(escrituras(b), ['iniciar_ejecucion', 'subir', 'enviar_aprobacion']);
});
test('sin comprobante no escribe nada', async () => {
  const b = base('conciliada'); await assert.rejects(CP.enviar(b.d, X({ archivo: null })), /Adjunta el comprobante/);
  assert.deepEqual(escrituras(b), []);
});
test('rechazada: exige comprobante nuevo y reenvía', async () => {
  const s = base('rechazada', { comprobante_path: '9/viejo.pdf' });
  await assert.rejects(CP.enviar(s.d, X({ archivo: null })), /Adjunta/); assert.deepEqual(escrituras(s), []);
  const b = base('rechazada'); await CP.enviar(b.d, X()); assert.deepEqual(escrituras(b), ['corregir', 'subir', 'enviar_aprobacion']);
});
test('retoma a medias: con comprobante ya subido solo envía', async () => {
  const b = base('en_ejecucion', { comprobante_path: '9/a.pdf' }); await CP.enviar(b.d, X({ archivo: null }));
  assert.deepEqual(escrituras(b), ['enviar_aprobacion']);
});
test('falla la subida: se detiene, no envía y dice dónde quedó', async () => {
  const b = base('conciliada', null, { subir: true });
  await assert.rejects(CP.enviar(b.d, X()), /comprobante.*aún NO se envió/); assert.equal(b.o.estado, 'en_ejecucion');
  assert.deepEqual(escrituras(b), ['iniciar_ejecucion', 'subir']);
});
test('respuesta perdida pero el cambio sí se hizo: continúa sin repetir', async () => {
  const b = base('conciliada', null, { iniciar_ejecucion: 'despues' }); const r = await CP.enviar(b.d, X());
  assert.equal(r.estado, 'pendiente_aprobacion'); assert.equal(b.log.filter((l) => l === 'iniciar_ejecucion').length, 1);
});
test('error real: no reintenta ni sube el comprobante', async () => {
  const b = base('conciliada', null, { iniciar_ejecucion: 'antes' });
  await assert.rejects(CP.enviar(b.d, X()), /sin red.*no se registró nada/); assert.deepEqual(escrituras(b), ['iniciar_ejecucion']);
});
test('no se pudo confirmar tras escribir: se detiene y pide recargar', async () => {
  const b = base('conciliada', null, { iniciar_ejecucion: 'despues', leer: (l) => l.includes('iniciar_ejecucion') });
  await assert.rejects(CP.enviar(b.d, X()), /recarga la página antes de repetir/); assert.deepEqual(escrituras(b), ['iniciar_ejecucion']);
});
test('cuota, convenio, tipo o monto distintos: no escribe', async () => {
  for (const e of [{ convenio_cuota: 3 }, { convenio_id: 6 }, { tipo_obligacion: 'otro' }, { monto_exigible: 1 }]) {
    const b = base('conciliada', e); await assert.rejects(CP.enviar(b.d, X())); assert.deepEqual(escrituras(b), []);
  }
});
test('estados que no son del analista: no escribe', async () => {
  for (const e of ['pendiente_fondos', 'parcialmente_conciliada', 'requiere_revision', 'pendiente_aprobacion', 'aprobada', 'finalizada', 'anulada']) {
    const b = base(e); await assert.rejects(CP.enviar(b.d, X())); assert.deepEqual(escrituras(b), [], e);
  }
});
test('registrar: solo desde aprobada; si ya está finalizada no escribe', async () => {
  const a = base('aprobada'); assert.equal((await CP.registrar(a.d, X())).estado, 'finalizada'); assert.deepEqual(escrituras(a), ['finalizar']);
  const f = base('finalizada'); await CP.registrar(f.d, X()); assert.deepEqual(escrituras(f), []);
  for (const e of ['conciliada', 'en_ejecucion', 'pendiente_aprobacion', 'rechazada']) { const b = base(e); await assert.rejects(CP.registrar(b.d, X()), /Todavía no/); assert.deepEqual(escrituras(b), []); }
});
test('el pie es la cuota 0', async () => {
  const b = base('conciliada', { convenio_cuota: 0 }); assert.equal((await CP.enviar(b.d, X({ cuota: 0 }))).estado, 'pendiente_aprobacion');
});

test('CP-03: justo antes de cada escritura (y de la subida) hay una lectura', async () => {
  const casos = [[base('conciliada'), CP.enviar], [base('rechazada'), CP.enviar], [base('en_ejecucion'), CP.enviar], [base('aprobada'), CP.registrar]];
  for (const [b, f] of casos) { await f(b.d, X()); b.log.forEach((l, i) => { if (l !== 'leer') assert.equal(b.log[i - 1], 'leer', b.log.join()); }); }
});
test('CP-03: si algo cambia mientras sube el comprobante, se detiene antes de enviar', async () => {
  const cambios = { estado: (o) => { o.estado = 'anulada'; }, monto: (o) => { o.monto_exigible = 1; }, cuota: (o) => { o.convenio_cuota = 7; },
    aprobada: (o) => { o.estado = 'aprobada'; }, otroComprobante: (o) => { o.comprobante_path = '9/otro.pdf'; } };
  for (const k of Object.keys(cambios)) { const b = base('conciliada', null, { subir: cambios[k] }); await assert.rejects(CP.enviar(b.d, X()), Error, k);
    assert.deepEqual(escrituras(b), ['iniciar_ejecucion', 'subir'], k); }
});
test('CP-03: si cambia antes de subir, no sube', async () => {
  const b = base('conciliada'); let n = 0; const leer = b.d.leer; b.d.leer = async () => { if (++n === 4) b.o.estado = 'anulada'; return leer(); };
  await assert.rejects(CP.enviar(b.d, X()), /cambió de estado/); assert.deepEqual(escrituras(b), ['iniciar_ejecucion']);
});
