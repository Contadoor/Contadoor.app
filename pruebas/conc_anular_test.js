// CONC-ANULAR-1 (28-12-2026) · node --test pruebas/conc_anular_test.js — script real de la pantalla, servidor simulado, datos inventados.
const test = require('node:test'); const assert = require('node:assert/strict');
const fs = require('fs'); const path = require('path'); const vm = require('vm');
const R = path.join(__dirname, '..'); const HTML = fs.readFileSync(path.join(R, 'conciliacion/index.html'), 'utf8');
const SCRIPT = [...HTML.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n');
const leer = (p) => fs.readFileSync(path.join(R, p), 'utf8');
const espera = () => new Promise((r) => setTimeout(r, 60));

function montar({ rol = 'pagos', rpcFalla = null, sinRed = false, descuadre = false, estadoTras = 'por_conciliar' } = {}) {
  const els = {}; const el = (id) => els[id] || (els[id] = { id, value: '', textContent: '', innerHTML: '', disabled: false, options: [], style: {}, appendChild() {}, setAttribute() {}, removeAttribute() {}, classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, contains(c) { return this._s.has(c); }, toggle() {} }, addEventListener() {}, getAttribute() { return null; } });
  const llamadas = []; const RUT = '99000003-3';
  const mv = (id, monto, extra) => ({ id, codigo: '9' + id, fecha_hora: '2026-12-03T10:40:00', rut_origen: '99000001-1', nombre_origen: 'Persona Demo', banco_origen: 'BCI', monto, saldo: 0, monto_aplicado: monto, estado: 'conciliado', cliente_rut: RUT, ...extra });
  const db = {
    movs: [mv(301, 40000), mv(302, 50000), mv(303, 7000, { cliente_rut: null }), mv(304, 9000)],
    man: [{ id: 11, movimiento_id: 301, concepto: 'Nuestros servicios_11.2026 <b>X</b>', monto: 40000, creada_por_usuario_id: 4, created_at: '2026-12-15T10:00:00Z' },
      { id: 12, movimiento_id: 302, concepto: 'F29_11.2026', monto: 20000, creada_por_usuario_id: 4, created_at: '2026-12-15T10:00:00Z' },
      { id: 13, movimiento_id: 303, concepto: 'Servicio externo', monto: 7000, creada_por_usuario_id: 4, created_at: '2026-12-15T10:00:00Z', externo: true, externo_nombre: 'Persona Demo', externo_rut: '99000001-1' }],
    cob: [{ id: 21, cliente_id: 1, movimiento_id: 302, monto: 30000, aplicaciones_norm: [{ documento_id: 71, monto: 10000 }, { documento_id: 72, monto: 20000 }], estado: 'VIGENTE', registrado_at: '2026-12-15T11:00:00Z' }],
    ops: [{ id: 31, movimiento_id: 304, aplicaciones: [{ obligacion_id: 81, monto: 9000 }], total: 9000, criterio: 'manual', anulada: false, created_at: '2026-12-15T11:00:00Z' }] };
  if (descuadre) db.man = db.man.filter((x) => x.id !== 11);
  const resp = (b, s = 200) => Promise.resolve({ ok: s < 300, status: s, json: () => Promise.resolve(JSON.parse(JSON.stringify(b))), text: () => Promise.resolve(JSON.stringify(b)) });
  const filtro = (url, L) => { const m = /movimiento_id=(?:in\.\(|eq\.)([\d,]+)/.exec(url); return m ? L.filter((x) => m[1].split(',').map(Number).includes(x.movimiento_id)) : L; };
  const ctx = { console, setTimeout, clearTimeout, setInterval() {}, URLSearchParams, Promise, JSON, Math, Number, String, Array, Object, Date, isNaN, Uint8Array, Error,
    alert() {}, confirm: () => { throw new Error('no debe usar confirm'); }, prompt: () => { throw new Error('no debe usar prompt'); }, ConcilRevisar: { olvidar() {}, pintar() {}, pareceDeLista: () => false },
    location: { search: '?vista=conc' }, crypto: require('crypto').webcrypto,
    document: { getElementById: el, querySelectorAll: () => [], querySelector: () => null, addEventListener() {}, createElement: () => el('x' + Math.random()), head: { appendChild() {} } },
    getUsuario: () => ({ rol, esMaster: false }), sbGetClientes(cb) { cb([{ id: 1, rut: RUT, razon: 'CLIENTE DEMO' }]); },
    sbFetch(url, opt) {
      const body = opt && opt.body ? JSON.parse(opt.body) : null; llamadas.push({ url, body });
      if (url === 'rpc/equipo_nombres') return resp([{ id: 4, nombre: 'Tesorera Demo' }]);
      if (url.startsWith('rpc/')) {
        if (sinRed) return Promise.reject(new Error('red'));
        if (rpcFalla) return resp({ message: rpcFalla }, 400);
        const id = body.p_id || body.p_pago_id || body.p_operacion_id; let mid, monto;
        for (const k of ['man', 'cob', 'ops']) { const x = db[k].find((y) => y.id === id); if (x) { mid = x.movimiento_id; monto = x.monto || x.total; db[k] = db[k].filter((y) => y !== x); } }
        const m = db.movs.find((x) => x.id === mid); m.monto_aplicado -= monto; m.saldo += monto; m.estado = m.monto_aplicado ? 'parcial' : estadoTras; return resp([{}]);
      }
      if (url.startsWith('concil_movimientos')) return resp(db.movs);
      if (url.startsWith('concil_operaciones')) return resp(filtro(url, db.ops));
      if (url.startsWith('cobranza_pagos')) return resp(filtro(url, db.cob));
      if (url.startsWith('concil_imputaciones_manuales')) return resp(/externo=(is|eq)\.true/.test(url) ? db.man.filter((x) => x.externo) : filtro(url, db.man));
      return resp([]);
    } };
  ctx.window = ctx; ctx._contadoorSesion = { rol, nombre: 'Prueba' }; vm.createContext(ctx);
  vm.runInContext(leer('assets/concil-detalle.js'), ctx); vm.runInContext(leer('assets/concil-anular.js'), ctx); vm.runInContext(SCRIPT, ctx);
  const escrituras = () => llamadas.filter((x) => x.url.startsWith('rpc/') && x.url !== 'rpc/equipo_nombres');
  return { ctx, el, llamadas, escrituras, db };
}
async function listo(o) { const x = montar(o); await espera(); await espera(); return x; }

test('un pago con texto tiene botón Anular en la fila y en el detalle', async () => {
  const { ctx, el } = await listo(); assert.match(el('tablaBody').innerHTML, /anularConc\(301\)/);
  ctx.toggleDet(301); await espera(); assert.match(el('tablaBody').innerHTML, /anularConc\(301,'man',11\)/);
});
test('sin Tesorería no hay botón ni se abre la ventana', async () => {
  const { ctx, el } = await listo({ rol: 'analista' }); ctx.toggleDet(301); await espera();
  assert.doesNotMatch(el('tablaBody').innerHTML, /anularConc/); ctx.anularConc(301, 'man', 11); await espera(); assert.ok(!el('mAnu').classList.contains('on'));
});
test('texto: exige motivo, anula UNA vez y ofrece cambiar de empresa', async () => {
  const { ctx, el, escrituras } = await listo(); ctx.anularConc(301, 'man', 11); await espera();
  assert.match(el('anBody').innerHTML, /&lt;b&gt;X/, 'texto escapado'); assert.match(el('anQue').textContent, /No cambia ninguna factura/);
  el('anMot').value = 'corto'; ctx.ConcilAnular.confirmar(); assert.match(el('anErr').textContent, /mínimo 10/); assert.equal(escrituras().length, 0);
  el('anMot').value = 'Era de otra empresa'; ctx.ConcilAnular.confirmar(); ctx.ConcilAnular.confirmar(); ctx.ConcilAnular.cerrar(); await espera();
  assert.deepEqual(escrituras().map((x) => [x.url, x.body]), [['rpc/concil_imputacion_manual_anular', { p_id: 11, p_motivo: 'Era de otra empresa' }]]);
  assert.match(el('anBody').innerHTML, /\$40\.000 volvieron/); assert.match(el('anPie').innerHTML, /cambiarEmpresa/); assert.match(el('anPie').innerHTML, /conciliar/);
  ctx.ConcilAnular.seguir('cambiarEmpresa'); assert.ok(el('mAsig').classList.contains('on')); assert.ok(!el('mAnu').classList.contains('on')); assert.equal(el('aTit').textContent, 'Cambiar cliente del ingreso');
});
test('varias partes: obliga a elegir, agrupa lo que se anula junto y usa la RPC de cada tipo', async () => {
  const { ctx, el, escrituras } = await listo(); ctx.anularConc(302); await espera();
  assert.equal((el('anBody').innerHTML.match(/type="radio"/g) || []).length, 2); assert.equal(el('anBtn').disabled, true);
  el('anMot').value = 'Factura equivocada'; ctx.ConcilAnular.confirmar(); assert.equal(escrituras().length, 0, 'sin elegir no escribe');
  ctx.ConcilAnular.elegir('cob:21'); assert.match(el('anQue').textContent, /30\.000/); assert.match(el('anQue').textContent, /pendiente/);
  ctx.ConcilAnular.confirmar(); await espera(); assert.deepEqual(escrituras()[0], { url: 'rpc/cobranza_pago_anular', body: { p_pago_id: 21, p_motivo: 'Factura equivocada' } });
  assert.doesNotMatch(el('anPie').innerHTML, /cambiarEmpresa/, 'queda otra parte: no se cambia la empresa'); assert.match(el('anPie').innerHTML, /conciliar/);
});
test('obligación: usa anular_conciliacion y muestra el rechazo del servidor sin cerrar', async () => {
  const { ctx, el, escrituras } = await listo({ rpcFalla: 'La obligación 81 ya avanzó (aprobada); no se puede anular la conciliación' });
  ctx.anularConc(304, 'op', 31); await espera(); el('anMot').value = 'Motivo suficiente'; ctx.ConcilAnular.confirmar(); await espera();
  assert.deepEqual(escrituras()[0], { url: 'rpc/anular_conciliacion', body: { p_operacion_id: 31, p_motivo: 'Motivo suficiente' } });
  assert.match(el('anErr').textContent, /ya avanzó/); assert.equal(el('anBtn').disabled, false); assert.ok(el('mAnu').classList.contains('on'));
});
test('sin respuesta: no reintenta ni ofrece reintentar', async () => {
  const { ctx, el, escrituras } = await listo({ sinRed: true }); ctx.anularConc(301, 'man', 11); await espera();
  el('anMot').value = 'Motivo suficiente'; ctx.ConcilAnular.confirmar(); await espera(); assert.equal(escrituras().length, 1);
  assert.match(el('anBody').innerHTML, /No sabemos si se anuló/); assert.doesNotMatch(el('anPie').innerHTML, /confirmar/);
});
test('si el detalle no cuadra con lo aplicado, no deja anular', async () => {
  const { ctx, el, escrituras } = await listo({ descuadre: true }); ctx.anularConc(301, 'man', 11); await espera();
  assert.match(el('anBody').innerHTML, /cambió o no se pudo leer/); assert.doesNotMatch(el('anPie').innerHTML, /confirmar/); assert.equal(escrituras().length, 0);
});
test('cliente externo: se anula y luego pide asignar cliente', async () => {
  const { ctx, el, escrituras } = await listo(); ctx.anularConc(303, 'man', 13); await espera(); el('anMot').value = 'Motivo suficiente'; ctx.ConcilAnular.confirmar(); await espera();
  assert.equal(escrituras()[0].body.p_id, 13); assert.match(el('anPie').innerHTML, /asignar/); assert.doesNotMatch(el('anPie').innerHTML, /cambiarEmpresa/);
});
test('la ficha del cliente sigue siendo solo lectura', () => {
  assert.doesNotMatch(leer('clientes/pagos-recibidos.js'), /accion:/); assert.doesNotMatch(leer('clientes/index.html'), /concil-anular\.js/);
});
