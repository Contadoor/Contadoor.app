// Pruebas de pir/proyeccion-14d8-logica.js · ejecutar: node --test pir/proyeccion-14d8-logica.test.js  (datos 100 % ficticios)
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('./proyeccion-14d8-logica.js');

const o = (k, m, extra = {}) => ({ output_key: k, monto: m, estado_dato: m == null ? 'PENDING' : 'REVIEW', unknown_reasons: [], ...extra });
const PV = {
  estado: 'VIGENTE', cambios: [],
  corrida: { id: 9, cutoff_date: '2026-09-30', finalizado_at: '2026-12-08T10:00:00Z', resultado_estado: 'PRELIMINARY',
             final_bloqueos: [{ codigo: 'RESULTADO_PRELIMINAR' }, { codigo: 'CPTS_NO_CALCULADO' }, { codigo: 'ASIGNACION_BLOQUEADA', razones: ['OUT_OF_SCOPE:TR8-03'] }, { codigo: 'XYZ_NUEVO' }] },
  outputs: [
    o('actual.f22.1630', 36000000, { explicacion: 'Base imponible' }), o('forecast.f22.1630', 48000000, { explicacion: 'Base imponible' }),
    o('actual.f22.1610', 96000000, { explicacion: 'Total ingresos' }), o('forecast.f22.1610', 128000000),
    o('actual.f22.1600', 96000000, { explicacion: 'Ingresos del giro' }), o('forecast.f22.1600', 128000000),
    o('actual.f22.1629', -60000000), o('forecast.f22.1629', -80000000), o('actual.f22.1616', -60000000), o('forecast.f22.1616', -80000000),
    o('actual.f22.1601', 0), o('forecast.f22.1601', 0), o('actual.f22.GR_14D8', 5000), o('forecast.f22.GR_14D8', 5000),
    o('forecast.ppm.asignable', 3600000), o('actual.ppm.pagado_acreditado', 2700000),
    o('prop.a.base_asignada_forecast', 47520000), o('prop.a.ppm_asignado_forecast', 3564000),
    o('prop.a.igc_solo_empresa', 3000000), o('prop.a.saldo_solo_empresa', -564000),
    o('prop.a.base_personal', 70020000), o('prop.a.igc_consolidado', 6372429), o('prop.a.saldo_consolidado', 1308429),
    o('prop.b.base_asignada_forecast', 480000), o('prop.b.ppm_asignado_forecast', 36000),
    o('prop.b.igc_solo_empresa', 0), o('prop.b.saldo_solo_empresa', -36000),
    o('prop.b.base_personal', null, { unknown_reasons: ['MISSING_DATA:antecedentes_personales'] }), o('prop.b.igc_consolidado', null), o('prop.b.saldo_consolidado', null),
    o('prop.zz.base_asignada_forecast', 1)
  ]
};
const PR = { estado: 'OK', snapshot_id: 3, composicion_estado: 'ACREDITADA_CIERRE', origen: 'ACREDITADO', problemas: [],
  filas: [{ propietario_uid: 'a', nombre: 'Socia Uno', pct_usado: 99, tipo: 'PN', residencia: 'RESIDENTE', validado_at: 'x' },
          { propietario_uid: 'b', nombre: 'Socio Dos', pct_usado: 1, tipo: 'PN', residencia: 'RESIDENTE' }] };
const AN = { a: { datos: { completo: true, sin_otras_rentas: false, items: [
  { tipo: 'RENTA_AFECTA', glosa: 'Sueldos', monto: 24000000 }, { tipo: 'REBAJA', glosa: 'Dividendo', monto: 1500000 },
  { tipo: 'CREDITO_SIN_DEVOLUCION', glosa: 'C', monto: 9000000 }, { tipo: 'CREDITO_CON_DEVOLUCION', glosa: 'R', monto: 300000 }] } } };

test('empresa: base 1630 del motor y partidas del F22 en el orden del recuadro (sin ceros, control interno al final)', () => {
  const m = L.modelo(PV, PR, AN);
  assert.equal(m.empresa.base, 48000000);
  assert.equal(m.empresa.baseActual, 36000000);
  assert.deepEqual(m.empresa.partidas.map((p) => p.codigo), ['1600', '1610', '1616', '1629', '1630', 'GR_14D8']);
  assert.equal(m.empresa.partidas.at(-1).interno, true);
});

test('socio con antecedentes: usa IGC y saldo CONSOLIDADOS del motor; crédito sin devolución topado al impuesto solo para mostrar', () => {
  const a = L.modelo(PV, PR, AN).socios[0];
  assert.equal(a.completitud, 'CONSOLIDADA_COMPLETA');
  assert.equal(a.impuesto, 6372429);
  assert.equal(a.saldo, 1308429);
  assert.equal(a.basePersonal, 70020000);
  assert.equal(a.rentasAfectas, 24000000);
  assert.equal(a.creditoSinDevUsado, 6372429);   // 9.000.000 > impuesto → se muestran usados hasta el impuesto
});

test('socio sin antecedentes: muestra el cálculo «solo esta empresa» (no el consolidado pendiente)', () => {
  const b = L.modelo(PV, PR, AN).socios[1];
  assert.equal(b.completitud, 'PARCIAL_SOLO_EMPRESA');
  assert.equal(b.pendienteRecalculo, false);
  assert.equal(b.impuesto, 0);
  assert.equal(b.saldo, -36000);
  assert.equal(b.basePersonal, 480000);
});

test('socios de la corrida que ya no están en la composición se avisan', () => {
  assert.deepEqual(L.modelo(PV, PR, AN).sociosFuera, ['zz']);
});

test('alertas: omite las de cabecera, traduce razones, conserva códigos nuevos y ordena por gravedad', () => {
  const al = L.modelo(PV, PR, AN).alertas;
  assert.ok(!al.some((a) => a.codigo === 'RESULTADO_PRELIMINAR'));
  assert.equal(al[0].tono, 'rojo');
  assert.match(al[0].texto, /ingreso diferido pendiente/);
  assert.ok(al.some((a) => a.codigo === 'XYZ_NUEVO' && a.texto === 'XYZ_NUEVO'));
});

test('sin proyección y sin socios', () => {
  const m = L.modelo({ estado: 'SIN_PROYECCION' }, { estado: 'SIN_PROPIETARIOS' }, {});
  assert.equal(m.estado, 'SIN_PROYECCION');
  assert.equal(m.composicion, null);
  assert.equal(m.socios.length, 0);
});

test('antecedentes: forma canónica, montos en pesos y reglas de «no tiene otras rentas»', () => {
  let r = L.armarAntecedentes([{ tipo: 'RENTA_AFECTA', glosa: ' Sueldos ', monto: '$24.000.000' }, { tipo: 'REBAJA', glosa: '', monto: '' }], true, false);
  assert.deepEqual(r.errores, []);
  assert.deepEqual(r.datos, { completo: true, sin_otras_rentas: false, items: [{ tipo: 'RENTA_AFECTA', glosa: 'Sueldos', monto: 24000000 }] });
  r = L.armarAntecedentes([], false, true);
  assert.deepEqual(r.datos, { completo: true, sin_otras_rentas: true, items: [] });
  r = L.armarAntecedentes([{ tipo: 'RENTA_AFECTA', glosa: 'X', monto: '1,5' }], false, true);
  assert.equal(r.errores.length, 2);   // monto no entero + partidas con «sin otras rentas»
  assert.equal(L.montoDeTexto('12.345'), 12345);
  assert.equal(L.montoDeTexto('-5'), null);
  assert.equal(L.montoDeTexto('$1.000,00'), 1000);
});

test('acreditación: suma 100 exacta y residencia confirmada solo para el cierre', () => {
  const f = [{ propietario_uid: 'a', pct: '99,5', pct_fundamento: 'UTILIDADES_PACTO', tipo: 'PN', residencia: 'RESIDENTE' },
             { propietario_uid: 'b', pct: '0,5', pct_fundamento: 'UTILIDADES_PACTO', tipo: 'PN', residencia: 'DESCONOCIDA' }];
  assert.equal(L.armarAcreditacion(f, false).errores.length, 0);
  assert.equal(L.armarAcreditacion(f, false).filas[0].pct_usado, 99.5);
  assert.equal(L.armarAcreditacion(f, true).errores.length, 1);   // residencia por confirmar
  f[1].pct = '1';
  assert.equal(L.armarAcreditacion(f, true).errores.length, 2);   // + suma 100,5
});

test('antecedentes registrados DESPUÉS de la corrida: se sigue mostrando «solo esta empresa» y se pide recalcular', () => {
  const b = L.modelo(PV, PR, { ...AN, b: { datos: { completo: true, sin_otras_rentas: false, creditos_empresa: 'SIN_CREDITOS', items: [{ tipo: 'RENTA_AFECTA', glosa: 'H', monto: 18000000 }] } } }).socios[1];
  assert.equal(b.completitud, 'PARCIAL_SOLO_EMPRESA');
  assert.equal(b.impuesto, 0);
  assert.equal(b.saldo, -36000);
  assert.equal(b.rentasAfectas, 0);              // no se muestran partidas que el motor no usó
  assert.equal(b.pendienteRecalculo, true);
  assert.equal(b.estadoAntecedentes, 'COMPLETOS');
});

test('revisión V2: «completos» sin partidas exige «no tiene otras rentas»; % 0 no se acepta', () => {
  assert.ok(L.armarAntecedentes([], true, false).errores.some((e) => /sin partidas/.test(e)));
  assert.equal(L.armarAntecedentes([], true, true).errores.length, 0);
  assert.ok(L.armarAcreditacion([{ nombre: 'A', pct: '0', propietario_uid: 'a' }, { nombre: 'B', pct: '100', propietario_uid: 'b' }], false).errores.some((e) => /mayor que 0/.test(e)));
});

test('revisión V3: créditos recibidos por la empresa (TR8-02) — solo «No recibió» + completo da COMPLETOS', () => {
  assert.equal(L.armarAntecedentes([], true, true, 'SIN_CREDITOS').datos.creditos_empresa, 'SIN_CREDITOS');
  assert.equal('creditos_empresa' in L.armarAntecedentes([], true, true, '').datos, false);
});
