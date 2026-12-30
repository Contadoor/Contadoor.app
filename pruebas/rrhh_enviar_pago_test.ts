// COTIZ-APROB-1 (29-12) · Remuneraciones: la casilla «Previred» se abre sola y envía el pago a aprobar en un clic · datos ficticios.
// Uso: deno run -A pruebas/rrhh_enviar_pago_test.ts
const html = Deno.readTextFileSync(new URL('../reportes-rrhh/index.html', import.meta.url));
let mal = 0; const res = (n: string, ok: boolean, d: unknown = '') => { console.log((ok ? 'OK   ' : 'MAL  ') + n + (ok ? '' : ' · ' + JSON.stringify(d))); if (!ok) mal++; };
const corte = (a: string, b: string) => { const i = html.indexOf(a), f = html.indexOf(b, i); if (i < 0 || f < 0) throw new Error('corte ' + a); return html.slice(i, f); };
const codigo = corte('// ── COTIZ-APROB-1 (29-12)', 'function cargarPeriodo(){') + corte('function getEstadoRrhh(r){', 'function getCumplimiento(r){') + corte('function renderPipeline(r){', '// ── ENVÍO MASIVO');
const ob = (estado: string, x = {}) => ({ id: 7, ref_reporte_id: 501, estado, monto_exigible: 1250000, vencimiento: '2027-01-13', motivo_rechazo: null, ...x });
const rep = (x = {}) => ({ id: 501, rut: '76111111-1', periodo: '2026-12', estado: 'aviso_enviado', nTrab: 3, ...x });
function entorno(filas: any, rpc: any = { status: 200, body: { ok: true } }, inc = true) {
  const ll: any[] = [], toasts: string[] = []; let n = 0; const st = { filas };
  const f = (s: number, b: any) => Promise.resolve({ ok: s < 400, status: s, json: () => Promise.resolve(b) });
  const P = { simples: () => Promise.resolve(inc ? 1 : 0), simple: (r: string) => inc && r === '76111111-1', de: () => null, caja: () => '' };
  const ctx: any = { sbFetch: (p: string, o: any) => { ll.push([p, o && JSON.parse(o.body)]); return p.startsWith('rpc/') ? f(rpc.status, rpc.body) : st.filas === 500 ? f(500, {}) : f(200, st.filas); },
    rrhhLeerError: () => Promise.reject(new Error('MONTO_CAMBIO: el monto cambió')), renderTabla: () => { n++; }, toast: (m: string) => toasts.push(m), gIcon: () => '', ff: (x: number) => '$' + x.toLocaleString('es-CL'),
    hesc: (s: any) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'), window: { PagosSeg: P }, PagosSeg: P, document: { getElementById: () => null }, console: { error() {} } };
  const k = Object.keys(ctx);
  const api = new Function(...k, codigo + '\nreturn {cargarPagosCotiz,casillaPrevired,enviarPagoCotiz,getEstadoRrhh,renderPipeline,err:function(){return _cotErr}};')(...k.map((x) => ctx[x]));
  return { api, ll, toasts, st, pintadas: () => n };
}
for (const [e, etapa] of [['conciliada', 'transferido'], ['en_ejecucion', 'en_previred'], ['pendiente_aprobacion', 'pendiente_aprobacion'], ['rechazada', 'rechazado'], ['finalizada', 'finalizado'], ['pendiente_fondos', 'aviso_enviado']]) {
  const t = entorno([ob(e)]); await t.api.cargarPagosCotiz('2026-12'); res('pago ' + e + ' → ' + etapa, t.api.getEstadoRrhh(rep()) === etapa, t.api.getEstadoRrhh(rep()));
}
let t = entorno([ob('conciliada')]); await t.api.cargarPagosCotiz('2026-12');
let h = t.api.casillaPrevired(rep(), 'transferido', 9);
res('Transferido: la casilla se abre sola, con monto y vencimiento', /\$1\.250\.000/.test(h) && /13-01-2027/.test(h) && /Enviar a aprobar/.test(h), h);
res('no pide comprobante ni escribir nada', !/<input|type="file"|omprobante/.test(h), h);
res('otras etapas no muestran casilla', ['aviso_enviado', 'pendiente_aprobacion', 'finalizado'].every((e) => t.api.casillaPrevired(rep(), e, 9) === ''));
res('un reporte de otro mes no toma este pago', t.api.getEstadoRrhh(rep({ periodo: '2026-11' })) === 'aviso_enviado');
res('etapas: Transferido listo y Previred activo', /done"[^]*?Transferido/.test(t.api.renderPipeline(rep())) && /active"><div class="ps-dot">5<\/div><div class="pipe-lbl">Previred/.test(t.api.renderPipeline(rep())), t.api.renderPipeline(rep()));
const p1 = t.api.enviarPagoCotiz(7, 501), p2 = t.api.enviarPagoCotiz(7, 501); t.st.filas = [ob('pendiente_aprobacion')]; await p1; await p2;
const rp = t.ll.filter((x) => x[0].startsWith('rpc/'));
res('un clic envía una sola vez, con el monto del pago', rp.length === 1 && rp[0][0] === 'rpc/cotizaciones_enviar_aprobacion' && JSON.stringify(rp[0][1]) === '{"p_obligacion_id":7,"p_reporte_id":501,"p_monto":1250000}', rp);
res('después queda «En aprobación» leído de la base', t.api.getEstadoRrhh(rep()) === 'pendiente_aprobacion' && t.toasts.length === 1);
t = entorno([ob('conciliada')], { status: 400, body: {} }); await t.api.cargarPagosCotiz('2026-12'); await t.api.enviarPagoCotiz(7, 501); h = t.api.casillaPrevired(rep(), 'transferido', 9);
res('si falla, sigue abierta y muestra el motivo', /MONTO_CAMBIO/.test(h) && !/disabled/.test(h) && !t.toasts.length, h);
t = entorno([ob('rechazada', { motivo_rechazo: '<b>no calza</b>' })]); await t.api.cargarPagosCotiz('2026-12'); h = t.api.casillaPrevired(rep(), 'rechazado', 9);
res('rechazado: muestra el motivo (escapado) y permite reenviar', /&lt;b>no calza/.test(h) && /Volver a enviar/.test(h), h);
t = entorno(500); await t.api.cargarPagosCotiz('2026-12'); res('si no se pueden leer los pagos, se marca el error', t.api.err() === true && t.api.casillaPrevired(rep(), 'transferido', 9) === '');
t = entorno([]); await t.api.cargarPagosCotiz('2026-12'); res('sin pago registrado no se inventa la casilla', t.api.casillaPrevired(rep({ estado: 'transferido' }), 'transferido', 9) === '');
// ALCANCE (R3): empresa fuera de la lista, o seguimiento apagado → flujo anterior completo.
t = entorno([ob('conciliada')], undefined, false); await t.api.cargarPagosCotiz('2026-12');
res('AL fuera de la lista: ni casilla ni botón nuevo', t.api.casillaPrevired(rep({ estado: 'transferido' }), 'transferido', 9) === '' && t.api.err() === false);
res('AL fuera de la lista: la etapa sale del reporte, como antes', ['transferido', 'en_previred', 'pendiente_aprobacion', 'aprobado', 'finalizado'].every((e) => t.api.getEstadoRrhh(rep({ estado: e })) === e));
res('AL fuera de la lista: no se consultan los pagos', !t.ll.some((x) => /^obligaciones_pago/.test(x[0]))); await t.api.enviarPagoCotiz(7, 501); res('AL fuera de la lista: no se puede enviar desde la pantalla', !t.ll.some((x) => x[0].startsWith('rpc/')));
res('AL los botones anteriores siguen, solo para esas empresas', ["!_nuevo&&est==='transferido'", "!_nuevo&&est==='en_previred'", "!_nuevo&&est==='aprobado'"].every((x) => html.includes(x)) && ['marcarEnPreviredRrhh', 'enviarAprobacionRrhh', 'marcarFinalizadoRrhh'].every((x) => html.includes('onclick="' + x + '(') && html.includes('function ' + x + '(')));
console.log(mal ? 'FALLAS ' + mal : 'TODO OK'); Deno.exit(mal ? 1 : 0);
