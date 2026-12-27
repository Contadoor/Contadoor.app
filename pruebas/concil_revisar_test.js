// PAGOS-VINC-1 (27-12-2026) · «Pagos por revisar» sin servidor: node --test pruebas/concil_revisar_test.js (datos ficticios)
const test = require('node:test'); const assert = require('node:assert/strict'); const fs = require('fs'); const path = require('path'); const vm = require('vm');
const JS = fs.readFileSync(path.join(__dirname, '..', 'assets/concil-revisar.js'), 'utf8'), HTML = fs.readFileSync(path.join(__dirname, '..', 'conciliacion/index.html'), 'utf8');
const F = { destino: 'factura', id: 7, tipo: 'factura', periodo: '2026-11', cuota: null, folio: '9001', saldo: 50000 }, C = { destino: 'obligacion', id: 3, tipo: 'cotizaciones', periodo: '2026-11', cuota: null, folio: null, saldo: 100000 };
const T = (id, concepto, monto, sug, opciones = [C, F]) => ({ id, concepto, monto, movimiento_id: id, fecha: '2026-12-11', cliente_rut: '11111111-1', cliente: 'Ficticia <b>', opciones, sugerida: sug && { destino: sug.destino, id: sug.id } });
async function montar(lista, { falla = null, acepta = true, motivo = 'Trabajo aparte ya facturado' } = {}) {
  const ll = [], av = [], conf = []; const cont = { innerHTML: '' }; let n = 0;
  const g = { console, Promise, confirm: (t) => { conf.push(t); return acepta; }, prompt: () => motivo, alert: (t) => av.push(t) }; g.window = g; vm.createContext(g); vm.runInContext(JS, g);
  const c = { hesc: (s) => String(s).replace(/</g, '&lt;'), ff: (x) => '$' + x, nuevaClave: () => 'k' + (++n), meta() {}, recargar() { c.recargas++; }, recargas: 0, render: () => g.ConcilRevisar.pintar(cont, '', c),
    rpc: (f, a) => { ll.push([f, a]); if (f === 'concil_manual_pendientes') return Promise.resolve(lista); if (falla) { const e = falla; falla = null; return Promise.reject(e); } return Promise.resolve({}); } };
  c.render(); await new Promise((r) => setTimeout(r, 5)); return { R: g.ConcilRevisar, ll, av, conf, cont, c };
}
test('agrupa por sugerencia, escapa y no aplica nada solo', async () => {
  const x = await montar([T(1, 'PREVIRED_11.2026', 60000, C), T(2, 'PREVIRED_11.2026', 40000, C), T(3, 'Certificado', 900, null)]);
  assert.equal(x.ll.length, 1); assert.equal((x.cont.innerHTML.match(/>Vincular<\/button>/g) || []).length, 2); assert.ok(!x.cont.innerHTML.includes('Ficticia <b>'));
  assert.match(x.cont.innerHTML, /vincular\(1\)" disabled/, 'sin sugerencia hay que elegir');
  await x.R.vincular(1); assert.equal(x.ll.length, 1, 'sin elegir no hace nada');
  await x.R.vincular(0); assert.match(x.conf[0], /Queda pagado completo/);
  assert.deepEqual(JSON.parse(JSON.stringify(x.ll[1])), ['concil_manual_vincular', { p_imputaciones: [1, 2], p_destino: 'obligacion', p_destino_id: 3, p_clave_idem: 'k1', p_acepta_sobrante: false }]); assert.equal(x.c.recargas, 1);
});
test('sobrante y abono se avisan; cancelar no hace nada', async () => {
  const x = await montar([T(1, 'Servicios 11.2026', 50600, F)]); await x.R.vincular(0); assert.match(x.conf[0], /Sobran \$600/); assert.equal(x.ll[1][1].p_acepta_sobrante, true);
  const y = await montar([T(1, 'Servicios 11.2026', 20000, F)], { acepta: false }); await y.R.vincular(0); assert.match(y.conf[0], /aún faltan \$30000/); assert.equal(y.ll.length, 1);
});
test('sin respuesta: reintenta con la MISMA clave; error claro: clave nueva y mensaje simple', async () => {
  const x = await montar([T(1, 'a', 50000, F)], { falla: new Error('red') }); await x.R.vincular(0); assert.match(x.av[0], /no se duplica/); await x.R.vincular(0);
  assert.equal(x.ll[1][1].p_clave_idem, x.ll[2][1].p_clave_idem); assert.equal(x.conf.length, 1);
  const y = await montar([T(1, 'a', 50000, F)], { falla: Object.assign(new Error('DESTINO_SIN_SALDO'), { claro: true }) }); await y.R.vincular(0); assert.match(y.av[0], /ya está pagado/); await y.R.vincular(0); assert.notEqual(y.ll[1][1].p_clave_idem, y.ll[2][1].p_clave_idem);
});
test('«No corresponde» exige motivo; aviso al anotar como texto', async () => {
  const x = await montar([T(1, 'Certificado', 900, null)]); await x.R.noCorresponde(0); assert.equal(x.ll[1][0], 'concil_manual_revisar');
  const y = await montar([T(1, 'Certificado', 900, null)], { motivo: 'corto' }); await y.R.noCorresponde(0); assert.equal(y.ll.length, 1);
  for (const t of ['PREVIRED_11.2026', 'pago_IVA Agosto', 'Plan mensual', 'convenio_cuota3']) assert.ok(x.R.pareceDeLista(t), t);
  for (const t of ['Certificado digital', 'Planilla', 'calzado']) assert.ok(!x.R.pareceDeLista(t), t);
  assert.ok(HTML.includes("data-v=\"rev\"") && HTML.includes('ConcilRevisar.pareceDeLista(x.concepto)') && HTML.indexOf('concil-revisar.js') < HTML.indexOf('PAG-3a · Conciliación'));
});
