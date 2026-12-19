// node --test clientes/previred-asientos.test.js — datos INVENTADOS (repo público).
const test = require('node:test'), assert = require('node:assert');
const PA = require('./previred-asientos.js');
const HT = ['Período', 'Nómina', 'RUT', 'Nombre', 'Renta imponible', 'Días', 'AFP', 'SIS', 'Expectativa de vida', 'Rentabilidad protegida', 'Salud', 'Institución de salud', 'Adicional Isapre', 'Mutual', 'Cesantía trabajador', 'Cesantía empleador', 'APV', 'CCAF', 'Movimiento', 'Total'];
const HP = ['Período', 'Nómina', 'Estado', 'Tipo', 'Institución', 'Folio', 'Monto'];
const t1 = ['209901', 'N1', '1-9', 'A', 1000000, null, 110000, 15000, 9000, 1000, 70000, 'fonasa', 0, 9300, 6000, 24000, 0, 0, null, 0];
const t2 = ['209901', 'N1', '2-7', 'B', 500000, null, 55000, 7500, 4500, 500, 35000, 'isapre', 0, 4650, 3000, 12000, 0, 0, null, 0];
const suma = a => a.reduce((s, l) => s + l.monto, 0);
const cuenta = (a, c) => (a.find(l => l.cuenta === c) || {}).monto || 0;

test('centralización cuadra y el líquido es imponible menos descuentos del trabajador', () => {
  const r = PA.armar([HT, t1, t2], [HP], null);
  const m = r.meses[0], c = m.centralizacion;
  assert.strictEqual(suma(c.debe), suma(c.haber));
  assert.strictEqual(cuenta(c.debe, PA.cuentas.REM), 1500000);
  assert.strictEqual(cuenta(c.haber, PA.cuentas.LIQ), 1500000 - 165000 - 105000 - 9000);
  assert.strictEqual(cuenta(c.haber, PA.cuentas.SS), 15000);
  assert.strictEqual(m.pago, null);
  assert.ok(m.avisos.some(a => /Sin pago/.test(a)));
});

test('pago contra lo pagado: la diferencia de salud se muestra y el asiento cuadra', () => {
  const cot = 165000 + 22500 + 15000 + 105000 + 13950 + 9000 + 36000;
  const plan = [HP, ['209901', 'N1', 'Pagada', 'AFP', 'X', '1', 165000 + 22500 + 9000 + 36000], ['209901', 'N1', 'Pagada', 'SEGURO SOCIAL', 'SS', '2', 15000],
    ['209901', 'N1', 'Pagada', 'ISAPRE', 'I', '3', 35000 + 40000], ['209901', 'N1', 'Pagada', 'IPS / FONASA', 'F', '4', 70000], ['209901', 'N1', 'Pagada', 'MUTUAL', 'M', '5', 13950]];
  const m = PA.armar([HT, t1, t2], plan, null).meses[0];
  assert.strictEqual(m.diferencia, 40000);
  assert.strictEqual(m.desglose.salud, 40000);
  assert.strictEqual(suma(m.pago.debe), suma(m.pago.haber));
  assert.strictEqual(cuenta(m.pago.haber, PA.cuentas.BCO), cot + 40000);
  assert.strictEqual(cuenta(m.pago.debe, PA.cuentas.DIF), 40000);
});

test('planilla no pagada: sin asiento de pago y con aviso', () => {
  const m = PA.armar([HT, t1], [HP, ['209901', 'N1', 'Declarada sin pagar', 'AFP', 'X', '1', 100]], null).meses[0];
  assert.strictEqual(m.pago, null);
  assert.ok(m.avisos.some(a => /no pagadas/.test(a)));
});

test('fail-closed: falta columna obligatoria o hoja', () => {
  assert.throws(() => PA.armar([HT.filter(c => c !== 'SIS'), t1], [HP], null), /SIS/);
  assert.throws(() => PA.armar(null, [HP], null), /Previred trabajadores/);
  const sinRenta = t1.slice(); sinRenta[4] = null;
  assert.throws(() => PA.armar([HT, sinRenta], [HP], null), /renta imponible/);
});

test('consolidado suma por cuenta y cuadra', () => {
  const t3 = t1.slice(); t3[0] = '209902';
  const r = PA.armar([HT, t1, t3], [HP], null);
  const c = r.consolidado.centralizacion;
  assert.strictEqual(c.find(f => f.cuenta === PA.cuentas.REM).debe, 2000000);
  assert.strictEqual(c.reduce((a, f) => a + f.debe, 0), c.reduce((a, f) => a + f.haber, 0));
});
