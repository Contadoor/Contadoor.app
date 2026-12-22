// PEND-ANT-1 · lógica pura de pendientes de meses anteriores. Datos inventados. node --test panel-de-control/pendientes-anteriores.test.js
'use strict';
const test = require('node:test'); const assert = require('node:assert/strict');
const PA = require('./pendientes-anteriores.js');
const RESP = (items, extra) => Object.assign({ version: 'PEND-ANT-1', periodo: '2026-11', al: '2026-12-21', previred: 'sin_datos', en_revision: 0, items }, extra || {});
const F29_SEP = { obligacion_id: 1, tipo: 'f29', periodo: '2026-09', monto: 60000, vencimiento: '2026-10-20', estado: 'pendiente_fondos' };
const F29_OCT = { obligacion_id: 3, tipo: 'f29', periodo: '2026-10', monto: 60000.0, vencimiento: '2026-11-20', estado: 'parcialmente_conciliada' };
const COT_OCT = { obligacion_id: 2, tipo: 'cotizaciones', periodo: '2026-10', monto: 150000, vencimiento: '2026-11-13', estado: 'pendiente_fondos' };

test('normaliza la respuesta válida', () => {
  const p = PA.normalizar(RESP([F29_SEP, COT_OCT], { en_revision: 1 }));
  assert.equal(p.items.length, 2); assert.equal(p.items[0].concepto, 'F29'); assert.equal(p.items[1].vence, '2026-11-13'); assert.equal(p.enRevision, 1);
});
test('fail-closed: versión, monto, tipo, período o duplicado inválidos lanzan', () => {
  assert.throws(() => PA.normalizar({ items: [] }));
  assert.throws(() => PA.normalizar(RESP([Object.assign({}, F29_SEP, { monto: '60000' })])));   // texto: no se acepta
  assert.throws(() => PA.normalizar(RESP([Object.assign({}, F29_SEP, { monto: 0 })])));
  assert.throws(() => PA.normalizar(RESP([Object.assign({}, F29_SEP, { monto: 10.5 })])));
  assert.throws(() => PA.normalizar(RESP([Object.assign({}, F29_SEP, { tipo: 'servicio_contadoor' })])));
  assert.throws(() => PA.normalizar(RESP([Object.assign({}, F29_SEP, { periodo: '2026-11' })])));     // no anterior
  assert.throws(() => PA.normalizar(RESP([F29_SEP, F29_SEP])));
  assert.throws(() => PA.normalizar(RESP([Object.assign({}, F29_SEP, { vencimiento: null })])));
});
test('conciliar: propuesto+guardado, solo propuesto, guardado que ya no figura, manual antiguo', () => {
  const prop = PA.normalizar(RESP([F29_SEP, COT_OCT])).items;
  const guard = [{ obligacion_id: 1, tipo: 'f29', periodo: '2026-09', monto: 60000 }, { obligacion_id: 9, tipo: 'f29', periodo: '2026-08', monto: 5000 }, { concepto: 'Multa', monto: 1000 }];
  const f = PA.conciliar(guard, prop);
  assert.deepEqual(f.map((x) => [x.propuesto, x.guardado, x.marcado]), [[true, true, true], [true, false, true], [false, true, false], [false, true, true]]);
  const a = PA.aAtrasos(f);
  assert.deepEqual(a.map((x) => x.obligacion_id ?? x.concepto), [1, 2, 'Multa']);
  assert.equal(PA.total(a), 211000);
});
test('clave: igual si no cambia la selección', () => {
  const a = [{ obligacion_id: 1, monto: 5 }, { obligacion_id: 2, monto: 7 }];
  assert.equal(PA.clave(a), PA.clave([a[1], a[0]])); assert.notEqual(PA.clave(a), PA.clave([a[0]]));
});
test('itemsReporte: una tarjeta por concepto, compacta y específica', () => {
  const at = PA.aAtrasos(PA.conciliar([], PA.normalizar(RESP([F29_SEP, F29_OCT, COT_OCT])).items));
  const it = PA.itemsReporte(at, 'cliente');
  assert.equal(it.length, 2);
  const f = it.find((x) => /F29/.test(x.titulo)), c = it.find((x) => /Cotiz/.test(x.titulo));
  assert.equal(f.titulo, 'F29 atrasados · sep y oct 2026'); assert.equal(f.monto, 120000); assert.equal(f.donde, 'sii.cl');
  assert.match(f.detalle, /^sep \$60\.000 · oct \$60\.000 · aún sin pago registrado$/);
  assert.equal(c.titulo, 'Cotizaciones atrasadas · oct 2026'); assert.equal(c.detalle, 'Venció el 13 nov · aún sin pago registrado'); assert.equal(c.donde, 'Previred');
  assert.ok(it.every((x) => x.tipo === 'deuda' && x.atrasado === true && x.paga === 'cliente' && !x.vence));
});
test('itemsReporte: meses de años distintos y montos inválidos se ignoran', () => {
  const it = PA.itemsReporte([{ obligacion_id: 1, tipo: 'f29', periodo: '2025-12', monto: 10, vence: '2026-01-20' }, { obligacion_id: 2, tipo: 'f29', periodo: '2026-01', monto: 20, vence: '2026-02-20' }, { obligacion_id: 3, tipo: 'f29', periodo: '2026-02', monto: '30' }], 'contadoor');
  assert.equal(it.length, 1); assert.equal(it[0].titulo, 'F29 atrasados · dic 2025 y ene 2026'); assert.equal(it[0].monto, 30);
  assert.equal(PA.total([{ monto: '30' }, { monto: 5 }]), 5);
});
test('itemsReporte: atraso antiguo sin tipo se mantiene como antes', () => {
  const it = PA.itemsReporte([{ concepto: 'Cotizaciones AFP', periodo: '2026-05', monto: 1000 }], 'cliente');
  assert.equal(it[0].titulo, 'Cotizaciones AFP 2026-05 (atrasado)'); assert.equal(it[0].donde, 'Previred');
});
test('nunca nuestros servicios: un tipo no reconocido no entra agrupado', () => {
  assert.throws(() => PA.normalizar(RESP([{ obligacion_id: 5, tipo: 'servicio_contadoor', periodo: '2026-10', monto: 1, vencimiento: '2026-11-01' }])));
});

test('R6.1: forma completa del bloque del cierre (reajuste/intereses 0, girado false, folio null) y total = monto + reajuste + intereses', () => {
  const a = PA.aAtrasos(PA.conciliar([], PA.normalizar(RESP([F29_SEP])).items))[0];
  assert.deepEqual([a.reajuste, a.intereses, a.girado, a.folio_giro, a.fuente], [0, 0, false, null, 'PEND-ANT-1']);
  const conRI = [{ obligacion_id: 1, tipo: 'f29', concepto: 'F29', periodo: '2026-09', monto: 100000, reajuste: 2100, intereses: 4500, vence: '2026-10-20' }];
  assert.equal(PA.total(conRI), 106600); assert.equal(PA.itemsReporte(conRI, 'cliente')[0].monto, 106600);
  // inválido NUNCA se convierte en cero ni se resta: queda fuera (y el cierre lo bloquea con PENDIENTES_INVALIDOS)
  for (const m of [{ reajuste: -120000 }, { intereses: '4500' }, { reajuste: 1.5 }]) {
    const x = [Object.assign({}, conRI[0], m)];
    assert.equal(PA.totalDe(x[0]), null); assert.equal(PA.total(x), 0); assert.equal(PA.itemsReporte(x, 'cliente').length, 0);
  }
});
