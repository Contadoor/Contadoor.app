// Pruebas de assets/concil-detalle.js (CONC-VER-1) · ejecutar: node --test assets/concil-detalle.test.js
// Datos ficticios (repo público): ningún cliente real.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

// sbFetch simulado: responde según la tabla pedida y registra las URLs.
const pedidas = [];
const tablas = {
  concil_operaciones: [{ id: 1, movimiento_id: 10, aplicaciones: [{ monto: 100000, obligacion_id: 5 }, { monto: 20000, obligacion_id: 6 }], total: 120000, criterio: 'exacto', creada_por_usuario_id: 7, created_at: '2026-12-01T15:00:00Z' }],
  cobranza_pagos: [{ id: 2, cliente_id: 99, movimiento_id: 10, monto: 39990, aplicaciones_norm: [{ documento_id: 50, monto: 39990 }], registrado_por: 8, registrado_at: '2026-12-01T16:00:00Z' }],
  concil_imputaciones_manuales: [{ id: 3, movimiento_id: 11, concepto: 'PREVIRED_11.2026', monto: 5000, creada_por_usuario_id: 7, created_at: '2026-12-02T10:00:00Z', externo: false }],
  obligaciones_pago: [{ id: 5, concepto: 'IVA', periodo: '2026-11', tipo_obligacion: 'f29' }, { id: 6, concepto: 'Pie inicial convenio · folio X', periodo: '2026-12', tipo_obligacion: 'otro' }],
  cobranza_documentos: [{ id: 50, cliente_id: 99, folio: 123, periodo: '2026-11', concepto: 'Servicios', origen: 'MENSUALIDAD' }]
};
globalThis.sbFetch = function (path) {
  pedidas.push(path);
  const ok = (j) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(j) });
  if (path.indexOf('rpc/equipo_nombres') === 0) return ok([{ id: 7, nombre: 'Ana Prueba', activo: true }]);
  const t = path.split('?')[0];
  return ok(tablas[t] || []);
};
const CD = require('./concil-detalle.js');

test('categoría de imputaciones manuales por texto', () => {
  assert.equal(CD.categoriaManual('F29_10.2026'), 'impuestos');
  assert.equal(CD.categoriaManual('PREVIRED_11.2026'), 'cotizaciones');
  assert.equal(CD.categoriaManual('Plan Mensual_10.2026'), 'servicios');
  assert.equal(CD.categoriaManual('Nuestros servicios_11.2026'), 'servicios');
  assert.equal(CD.categoriaManual('Pie_Inicial_10.2026 (Devolución)'), 'convenios');
  assert.equal(CD.categoriaManual('Abono servicio X F29_11.2026'), 'impuestos');
  assert.equal(CD.categoriaManual('Certificado digital'), 'extras');
});

test('concepto legible', () => {
  assert.equal(CD.humanizar('F29_10.2026'), 'IVA (F29) · octubre 2026');
  assert.equal(CD.humanizar('PREVIRED_11.2026'), 'Cotizaciones (Previred) · noviembre 2026');
  assert.equal(CD.humanizar('Texto libre'), 'Texto libre');
  assert.equal(CD.mesTxt('2026-11'), 'noviembre 2026');
});

test('calza / sobra / falta', () => {
  assert.equal(CD.balance(1000, 1000).k, 'ok');
  assert.equal(CD.balance(1000, 800).k, 'sobra');
  assert.match(CD.balance(1000, 800).txt, /\$200/);
  assert.equal(CD.balance(1000, 1200).k, 'falta');
});

test('cargar junta las 3 fuentes, nombres y otra empresa', async () => {
  const movs = [{ id: 10, monto: 160000, cliente_rut: '1-9' }, { id: 11, monto: 5000, cliente_rut: '1-9' }];
  const r = await CD.cargar(movs, { nombreClientePorId: (cid) => (cid === 99 ? 'Empresa Relacionada' : '') });
  assert.equal(r[10].partes.length, 3);
  assert.equal(r[10].total, 159990);
  const cats = r[10].partes.map((p) => p.categoria).sort();
  assert.deepEqual(cats, ['convenios', 'impuestos', 'servicios']);
  const iva = r[10].partes.find((p) => p.categoria === 'impuestos');
  assert.equal(iva.concepto, 'IVA (F29) · noviembre 2026');
  assert.equal(iva.usuario, 'Ana Prueba');
  assert.equal(iva.criterio, 'Sugerencia exacta');
  const fac = r[10].partes.find((p) => p.categoria === 'servicios');
  assert.equal(fac.concepto, 'Factura de nuestros servicios N° 123 · noviembre 2026');
  assert.equal(fac.usuario, 'Usuario #8');            // sin nombre → id, nunca vacío
  assert.equal(fac.otraEmpresa, 'Empresa Relacionada');
  assert.equal(r[11].partes[0].categoria, 'cotizaciones');
  assert.equal(r[11].total, 5000);
  const t = CD.totalesPorCategoria([r[10], r[11]]);
  assert.equal(t.impuestos, 100000); assert.equal(t.convenios, 20000); assert.equal(t.servicios, 39990); assert.equal(t.cotizaciones, 5000);
  // Solo lectura: ninguna llamada distinta de GET de tablas + la RPC de nombres.
  assert.ok(pedidas.every((u) => u.indexOf('rpc/') !== 0 || u.indexOf('rpc/equipo_nombres') === 0));
  assert.ok(pedidas.some((u) => /concil_operaciones\?.*anulada=eq\.false.*movimiento_id=in\.\(10,11\)/.test(u)));
});

test('html escapa los datos', () => {
  const m = { id: 1, codigo: '<b>x</b>', monto: 10, nombre_origen: '<script>', rut_origen: '1-9', fecha_hora: '2026-12-01T10:00:00' };
  const h = CD.html(m, { partes: [{ categoria: 'extras', concepto: '<img src=x onerror=1>', monto: 10, usuario: 'A', cuando: null, criterio: 'Manual' }], total: 10 }, { cliente: '<i>C</i>' });
  assert.ok(h.indexOf('<script>') < 0 && h.indexOf('<img') < 0 && h.indexOf('<i>C</i>') < 0);
  assert.match(h, /Calza/);
  assert.match(CD.html(m, null), /Cargando/);
});

test('CONV-CUOTAS-1: la cuota de convenio (tipo convenio) va a «Convenios (TGR)» aunque el concepto no lo diga', () => {
  assert.equal(CD.categoriaOb({ tipo_obligacion: 'convenio', concepto: 'Cuota 3 de 4 · Convenio TGR N° T-1' }), 'convenios');
  assert.equal(CD.categoriaOb({ tipo_obligacion: 'convenio', concepto: 'Pago X' }), 'convenios');
  assert.equal(CD.categoriaOb({ tipo_obligacion: 'otro', concepto: 'Finiquito · prueba' }), 'extras');
});
