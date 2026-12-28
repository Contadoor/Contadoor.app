// Pruebas de assets/convenio-pasos.js (CONV-CUOTAS-1) · ejecutar: node --test assets/convenio-pasos.test.js
// Datos ficticios (repo público): ningún cliente real.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const CP = require('./convenio-pasos.js');

const HOY = '2026-12-22';
const cuota = (extra) => Object.assign({ numero: 2, vencimiento: '2026-12-28', monto: 100000, estado: 'pendiente', pago: null }, extra || {});
const ob = (estado, extra) => Object.assign({ id: 9, estado, monto_exigible: 100000, monto_conciliado: 0 }, extra || {});
const estados = (r) => r.pasos.map((p) => p.est).join(',');

test('sin obligación y vence este mes: paso 1 en curso', () => {
  const r = CP.calcular(cuota(), null, HOY);
  assert.equal(estados(r), 'actual,pend,pend,pend,pend,pend');
  assert.equal(r.modo, 'espera');
  assert.match(r.nota, /Se crea sola en Pagos/);
  assert.equal(r.chip, null);
});

test('sin obligación y vence en un mes futuro: todo gris y fecha en que se crea', () => {
  const r = CP.calcular(cuota({ vencimiento: '2027-02-10' }), null, HOY);
  assert.equal(estados(r), 'pend,pend,pend,pend,pend,pend');
  assert.equal(r.nota, 'Se crea sola el 1 de febrero 2027');
});

test('atrasada de un mes anterior sin obligación: lo dice (no se creó sola)', () => {
  const r = CP.calcular(cuota({ vencimiento: '2026-11-28' }), null, HOY);
  assert.match(r.nota, /Atrasada/);
});

test('pagada a mano (fuera de Pagos): sin paso en curso', () => {
  const r = CP.calcular(cuota({ estado: 'pagada', pago: { fecha: '2026-12-01', monto: 100000, quien: 'Ana Prueba' } }), null, HOY);
  assert.equal(r.actual, -1);
  assert.equal(r.modo, 'manual');
});

test('cada estado de la obligación marca el paso correcto', () => {
  const casos = {
    pendiente_fondos: ['ok,actual,pend,pend,pend,pend', 'Esperando la transferencia del cliente'],
    parcialmente_conciliada: ['ok,actual,pend,pend,pend,pend', 'Transferencia parcial'],
    conciliada: ['ok,ok,actual,pend,pend,pend', 'Transferido · falta gestionar'],
    en_ejecucion: ['ok,ok,ok,actual,pend,pend', 'En gestión · falta enviar a aprobación'],
    pendiente_aprobacion: ['ok,ok,ok,ok,actual,pend', 'Por aprobar · Luciano'],
    aprobada: ['ok,ok,ok,ok,ok,actual', 'Aprobado · listo para registrar'],
    rechazada: ['ok,ok,ok,actual,pend,pend', 'Rechazado · corregir y reenviar'],
    finalizada: ['ok,ok,ok,ok,ok,ok', 'Pagada y registrada']
  };
  for (const [e, [esp, chip]] of Object.entries(casos)) {
    const r = CP.calcular(cuota(e === 'finalizada' ? { estado: 'pagada', pago: { origen: 'pagos', obligacion_id: 9 } } : null), ob(e), HOY);
    assert.equal(estados(r), esp, e);
    assert.equal(r.chip.t, chip, e);
  }
});

test('pago parcial: nota con lo que falta', () => {
  const r = CP.calcular(cuota(), ob('parcialmente_conciliada', { monto_conciliado: 40000 }), HOY);
  assert.equal(r.nota, 'Transferencia parcial: faltan $' + (60000).toLocaleString('es-CL'));
});

test('abierta solo mientras no está finalizada', () => {
  assert.equal(CP.esAbierta(ob('conciliada')), true);
  assert.equal(CP.esAbierta(ob('finalizada')), false);
  assert.equal(CP.esAbierta(null), false);
  assert.equal(CP.pagadaPorPagos(cuota({ estado: 'pagada', pago: { origen: 'pagos' } })), true);
  assert.equal(CP.pagadaPorPagos(cuota({ estado: 'pagada', pago: { quien: 'Ana Prueba' } })), false);
});

test('etiquetas y responsables de los 6 pasos (diseño aprobado)', () => {
  assert.deepEqual(CP.PASOS.map((p) => p.l), ['Cuota del mes', 'Transferido', 'Gestión', 'Por aprobar', 'Aprobado', 'Registrado']);
  assert.deepEqual(CP.PASOS.map((p) => p.q), ['Se crea sola', 'Conciliación', 'Analista', 'Envía analista', 'Luciano', 'Pago y asiento']);
});

test('el HTML escapa y marca cada paso', () => {
  const h = CP.html(CP.calcular(cuota(), ob('conciliada'), HOY));
  assert.equal((h.match(/class="cvp-p ok"/g) || []).length, 2);
  assert.equal((h.match(/class="cvp-p actual"/g) || []).length, 1);
  const m = CP.mini(CP.calcular(cuota(), ob('conciliada'), HOY));
  assert.match(m, /Cuota convenio/);
  assert.match(m, /Transferido · falta gestionar/);
});

test('R1: fecha que no existe o número repetido → «Revisar» (no se crea sola en Pagos)', () => {
  assert.equal(CP.fechaValida('2026-02-30'), false);
  assert.equal(CP.fechaValida('2028-02-29'), true);
  assert.equal(CP.fechaValida('2027-02-29'), false);
  assert.equal(CP.fechaValida('2026-13-01'), false);
  const r = CP.calcular(cuota({ vencimiento: '2026-02-30' }), null, HOY);
  assert.match(r.nota, /no existe/);
  assert.equal(r.actual, -1);
  const d = CP.calcular(cuota(), null, HOY, { duplicada: true });
  assert.match(d.nota, /mismo número/);
});

test('28-12 · siguiente(): qué hacer y a qué pantalla ir en cada estado', () => {
  const s = (e, m) => CP.siguiente({ id: 94, estado: e }, m);
  assert.match(s('pendiente_fondos').u, /conciliacion/);
  assert.equal(s('conciliada').b, 'Pagar');
  for (const e of ['conciliada', 'en_ejecucion', 'rechazada']) { assert.equal(s(e).a, 'pagar'); assert.equal(s(e).u, undefined); }
  assert.equal(s('aprobada').a, 'registrar');
  assert.match(s('pendiente_aprobacion', true).u, /\/pagos\//);
  assert.equal(s('pendiente_aprobacion', false).b, '');
  for (const e of ['finalizada', 'anulada']) assert.equal(s(e), null);
  assert.equal(CP.siguiente(null), null);
});
test('28-12 · mientras falta la transferencia, la tarjeta no dice «Transferido»', () => {
  const c = { estado: 'pendiente', vencimiento: '2026-12-30' };
  const h = (e) => CP.html(CP.calcular(c, { id: 1, estado: e }, '2026-12-28'));
  assert.match(h('pendiente_fondos'), /Falta transferencia/); assert.doesNotMatch(h('pendiente_fondos'), /<b>Transferido/);
  assert.match(h('conciliada'), /<b>Transferido/); assert.doesNotMatch(h('conciliada'), /Falta transferencia/);
});
