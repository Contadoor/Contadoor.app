// Pruebas del formulario "Renta de los socios" (pir/proyeccion.js) · node --test pir/socios.test.js · datos ficticios
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, 'proyeccion.js'), 'utf8');
const armar = new Function('clpT', src.slice(src.indexOf('var SOC_CAMPOS='), src.indexOf('function accSocios()')) + ';return socArmar;')((n) => '$' + n);
const A = { rut: '11111111-1', nombre: 'Uno', retiros: 60, origen: 'CUENTA' }, B = { rut: '12345678-5', nombre: 'Dos', retiros: 40, origen: 'CUENTA' };
const OK = { estado: 'OK', retiros: 100, socios: [A, B] }, FALTA = { estado: 'FALTA_REPARTO', retiros: 100, socios: [{ rut: A.rut }, { rut: B.rut }] };

test('sin tocar los retiros no se guardan como reparto manual', () => {
  assert.deepEqual(armar(OK, [{ retiros: '60', reajuste: '0' }, { retiros: '40', reajuste: '1' }], true).socios, [{ rut: A.rut, reajuste: 0 }, { rut: B.rut, reajuste: 1 }]);
});
test('cambiar un retiro exige que la suma sea exacta', () => {
  assert.match(armar(OK, [{ retiros: '61' }, { retiros: '40' }], false).error, /deben sumar/);
  assert.deepEqual(armar(OK, [{ retiros: '61' }, { retiros: '39' }], false).socios.map((x) => x.retiros), [61, 39]);
});
test('falta el reparto: siempre se envían los retiros y deben sumar el total', () => {
  assert.match(armar(FALTA, [{ retiros: '' }, { retiros: '' }], false).error, /deben sumar/);
  assert.deepEqual(armar(FALTA, [{ retiros: '100', reajuste: '0' }, { retiros: '' }], true).socios, [{ rut: A.rut, retiros: 100, reajuste: 0 }, { rut: B.rut, retiros: 0 }]);
});
test('confirmar exige indicar el reajuste (0 es válido); sin confirmar no', () => {
  assert.match(armar(OK, [{ retiros: '60' }, { retiros: '40', reajuste: '0' }], true).error, /Indica el reajuste/);
  assert.ok(armar(OK, [{ retiros: '60' }, { retiros: '40' }], false).socios);
});
test('un solo socio: no se muestran los retiros, pero el reajuste se exige igual', () => {
  const U = { estado: 'OK', retiros: 60, socios: [A] };
  assert.match(armar(U, [{}], true).error, /Indica el reajuste/);
  assert.deepEqual(armar(U, [{ reajuste: '0', otras_rentas: '$ 1.500', completo: true }], true).socios, [{ rut: A.rut, reajuste: 0, otras_rentas: 1500, completo: true }]);
});
test('montos con signo o decimales → error', () => {
  assert.match(armar(OK, [{ rebajas: '-1' }, {}], false).error, /en pesos/);
  assert.match(armar(OK, [{ rebajas: '1,5' }, {}], false).error, /en pesos/);
});
