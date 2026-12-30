// PAGOS-SEG-1 (30-12) · Casilla de seguimiento del pago en Remuneraciones, Contable y Aprobaciones · datos ficticios.
// Uso: deno run -A pruebas/pagos_seg_test.ts
const js = Deno.readTextFileSync(new URL('../assets/pagos-seg.js', import.meta.url)), rrhh = Deno.readTextFileSync(new URL('../reportes-rrhh/index.html', import.meta.url));
let mal = 0, tot = 0; const res = (n: string, ok: boolean, d: unknown = '') => { tot++; console.log((ok ? 'OK   ' : 'MAL  ') + n + (ok ? '' : ' · ' + JSON.stringify(d))); if (!ok) mal++; };
const R = { id: 501, periodo: '2026-12', rut: '76222222-2' };
const S = (x = {}) => ({ id: 9, cliente_rut: '76222222-2', reporte_id: 501, concepto: 'cotizaciones', quien_paga: 'cliente', periodo: '2026-12', monto_original: 1000000, intereses: null, vence: '2099-01-13', postergado_hasta: null, estado: 'pendiente', motivo_revision: null,
  previred_estado: 'sin_pago', previred_monto: 0, previred_leido_at: '2027-01-12T13:00:00Z', previred_error: null, revisar_ya: false, pagado_monto: null, pagado_fuente: null, comprobante_el: null, comprobante_path: null, ...x });
// deno-lint-ignore no-explicit-any
async function con(filas: any, rpc: any = { s: 200, b: { ok: true } }, lista: any = ['76222222-2']): Promise<any> {
  const ll: any[] = [], toasts: string[] = [], subidas: any[] = []; const w: any = {}; const f = (s: number, b: any) => Promise.resolve({ ok: s < 400, status: s, json: () => Promise.resolve(b) }); let n = 0;
  const doc = { createElement: () => ({}), head: { appendChild() {} } };
  new Function('window', 'document', 'sbFetch', 'toast', 'gIcon', 'gComprobanteSubir', 'console', js)(w, doc, (p: string, o: any) => { ll.push([p, o && JSON.parse(o.body)]); if (p === 'rpc/cotizaciones_flujo_simple') { ll.pop(); return typeof lista === 'number' ? f(lista, { message: 'x' }) : f(200, lista); } return p.startsWith('rpc/') ? f(rpc.s, rpc.b) : typeof filas === 'number' ? f(filas, { message: 'x' }) : f(200, filas); },
    (m: string) => toasts.push(m), () => '', (o: number, a: any, r: any) => { subidas.push([o, r.rpc, r.cuerpo('7/a.pdf')]); return Promise.resolve(); }, { error() {} });
  await w.PagosSeg.cargar('2026-12', () => n++); return { P: w.PagosSeg, ll, toasts, subidas, h: (c = 'cotizaciones', ob: any = null, r: any = R) => w.PagosSeg.caja(r, c, ob), rpc: () => ll.filter((x) => x[0].startsWith('rpc/')), n: () => n };
}
let t = await con([S()]); let h = t.h();
res('paga directo: se ve sola, con monto, fecha, lectura y sus tres acciones', /Paga directo en Previred/.test(h) && /\$1\.000\.000/.test(h) && /13-01-2099/.test(h) && /todavía sin pago/.test(h) && /revisar\(9\)/.test(h) && /abrirPostergar\(9\)/.test(h) && /abrirValidar\(9\)/.test(h), h);
res('un reporte de otro mes no toma la ficha', t.h('cotizaciones', null, { ...R, periodo: '2026-11' }) === '');
res('sin instalar (404) o apagado: no se ve nada ni marca error', (await con(404)).h() === '' && !(await con(404)).P.error() && (await con([])).h() === '');
res('si la lectura falla, se dice', (await con(500)).P.error());
t.P.abrirPostergar(9); h = t.h(); res('postergar: fecha, total y declaración; solo días 25 al 30 hábiles', /<select/.test(h) && !/value="2099-01-(2[0-4]|31)"/.test(h) && !/value="2099-01-25"/.test(h) && /value="2099-01-30"/.test(h), h);
await t.P.postergar(9); res('sin declarar no se envía', t.rpc().length === 0 && /declara/.test(t.h()));
t.P.borrador(9, 'declarado', true); t.P.borrador(9, 'total', '1.012a'); await t.P.postergar(9); res('total con letras: no se envía', t.rpc().length === 0);
t.P.borrador(9, 'total', '$1.012.500'); await Promise.all([t.P.postergar(9), t.P.postergar(9)]); res('postergar: un solo envío aunque haya doble clic', t.rpc().length === 1 && JSON.stringify(t.rpc()[0]) === JSON.stringify(['rpc/cotizaciones_postergar', { p_seg: 9, p_fecha: '2099-01-30', p_declarado: true, p_total: 1012500 }]), t.rpc());
t = await con([S({ postergado_hasta: '2099-01-30', intereses: 12500 })]); h = t.h(); res('postergado: nuevo total e intereses', /30-01-2099/.test(h) && /\$1\.012\.500/.test(h) && /\$12\.500 de intereses/.test(h), h);
t = await con([S({ postergado_hasta: '2099-01-30' })]); res('postergado sin total: lo pide', /Falta ingresar el total/.test(t.h()) && /ps-caja mal/.test(t.h()));
t = await con([S({ estado: 'revisar', motivo_revision: 'MONTO_DISTINTO', previred_estado: 'pagada', previred_monto: 990000 })]); h = t.h(); res('monto distinto: muestra la diferencia y el formulario', /\$10\.000 de menos/.test(h) && /value="990000"/.test(h) && !/abrirPostergar/.test(h), h);
await t.P.validar(9); res('monto distinto sin nota: no se envía', t.rpc().length === 0 && /explica la diferencia/.test(t.h())); t.P.borrador(9, 'nota', 'Descontó licencia'); await t.P.validar(9); res('con nota se valida', t.rpc()[0]?.[1].p_monto === 990000 && t.rpc()[0][1].p_nota === 'Descontó licencia', t.rpc());
t = await con([S({ estado: 'revisar', motivo_revision: 'MONTO_VENCIDO', postergado_hasta: '2099-01-28', intereses: 5 })]); res('postergación vencida: pide otra fecha', /elige otra fecha/.test(t.h()));
t = await con([S({ previred_error: 'CLAVE_RECHAZADA' })]); res('clave rechazada: no ofrece insistir', !/PagosSeg\.revisar\(/.test(t.h()) && /rechazó la clave/.test(t.h()));
t = await con([S({ quien_paga: 'contadoor' })]); h = t.h(); res('nos transfiere: solo postergar', /Esperando la transferencia/.test(h) && !/abrirValidar|PagosSeg\.revisar\(/.test(h), h);
t = await con([S({ quien_paga: 'contadoor', estado: 'fondos' })]); res('ya transfirió: manda la casilla de pago en Previred', t.h() === '');
const pag = S({ quien_paga: 'contadoor', estado: 'pagado', pagado_monto: 1000000, comprobante_el: '2099-01-14' }); t = await con([pag]);
res('pagado por nosotros: pide el comprobante una sola vez', /Subir comprobante/.test(t.h('cotizaciones', { id: 7, estado: 'finalizada', comprobante_path: null })) && t.h('cotizaciones', { id: 7, estado: 'finalizada', comprobante_path: '7/x.pdf' }) === '' && t.h() === '');
await t.P.comprobante(9, 7, { size: 3e6 }); res('comprobante muy pesado: no se sube', t.subidas.length === 0); await t.P.comprobante(9, 7, { size: 1000 }); res('comprobante: usa su propio registro', JSON.stringify(t.subidas) === JSON.stringify([[7, 'pago_comprobante_registrar', { p_seg: 9, p_path: '7/a.pdf' }]]), t.subidas);
t = await con([S({ estado: 'pagado' })]); res('paga directo y ya pagó: nada que hacer', t.h() === '');
t = await con([S({ concepto: 'f29' })]); h = t.h('f29'); res('IVA directo: solo validar; el SII no informa el pago', /SII no informa el pago/.test(h) && /abrirValidar/.test(h) && !/abrirPostergar|PagosSeg\.revisar\(/.test(h), h); res('IVA que nos transfieren: sin casilla', (await con([S({ concepto: 'f29', quien_paga: 'contadoor' })])).h('f29') === '');
t = await con([S()], { s: 403, b: { message: 'SIN_PERMISO' } }); await t.P.revisar(9); res('sin permiso: lo explica', /analista asignada o el Master/.test(t.h()), t.h());
t = await con([S()], { s: 200, b: { ok: true, reciente: true } }); await t.P.revisar(9); res('revisada hace poco: lo dice', /menos de 10 minutos/.test(t.toasts[0]));
t = await con([S({ previred_error: '<img src=x onerror=1>', estado: 'revisar', motivo_revision: 'MONTO_DISTINTO', previred_monto: 5 })], { s: 400, b: { message: '<b>x</b>' } }); t.P.borrador(9, 'nota', '"><script>'); await t.P.revisar(9); res('los textos se escapan', !/<script>|<b>x<\/b>|<img/.test(t.h()), t.h());
t = await con([]); await t.P.cargarReportes([501, 501, null], () => {}); res('Aprobaciones consulta cada reporte una vez', /reporte_id=in\.\(501\)/.test(t.ll.at(-1)[0]));
const sel = async (m: number) => { const x = await con([S({ previred_estado: 'pagada', previred_monto: m })]); return x.P.sello({ tipo_obligacion: 'cotizaciones', ref_reporte_id: 501, monto_exigible: 1000000 }); };
res('Aprobaciones: confirma solo si el monto es exacto', /confirma el pago/.test(await sel(1000000)) && /muestra \$999\.999/.test(await sel(999999)));
// ALCANCE (R3)
t = await con([S()], undefined, []); res('AL lista vacía o apagado: no lee ni muestra nada', t.h() === '' && !t.ll.length && !t.P.simple(R.rut) && !t.P.error());
t = await con([S()], undefined, ['76999999-9']); res('AL otra empresa incluida: esta no muestra casilla aunque tenga ficha', t.h() === '' && !t.P.simple(R.rut) && t.P.simple('76.999.999-9'));
t = await con([S()], undefined, 404); res('AL base sin instalar: flujo anterior, sin error', t.h() === '' && !t.P.error()); t = await con([S()], undefined, 500); res('AL si no se puede leer la lista: flujo anterior y aviso', t.h() === '' && t.P.error() && !t.P.simple(R.rut));
// Etapas en Remuneraciones
const corte = (a: string, b: string) => { const i = rrhh.indexOf(a), f = rrhh.indexOf(b, i); if (i < 0 || f < 0) throw new Error('corte ' + a); return rrhh.slice(i, f); };
const cod = corte('// ── COTIZ-APROB-1 (29-12)', 'function cargarPeriodo(){') + corte('function getEstadoRrhh(r){', 'function getCumplimiento(r){') + corte('function renderPipeline(r){', '// ── ENVÍO MASIVO');
const etapas = async (s: unknown[], est: string, modalidad = 'directo') => { const x = await con(s); const w = { PagosSeg: x.P }; const a = new Function('window', 'PagosSeg', 'getClientes', 'gIcon', 'hesc', 'ff', cod + '\nreturn {e:getEstadoRrhh,p:renderPipeline}')(w, x.P, () => [{ rut: R.rut, modalidad }], () => '', String, String); const r = { ...R, estado: est, nTrab: 3 }; return [a.e(r), (a.p(r).match(/pipe-lbl">[^<]+/g) || []).map((z: string) => z.slice(10)).join('›')]; };
let e = await etapas([S()], 'aviso_enviado'); res('directo: Libro › Aviso › Previred › Finalizado', e[0] === 'aviso_enviado' && e[1] === 'Libro›Aviso›Previred›Finalizado', e);
e = await etapas([S({ estado: 'pagado' })], 'aviso_enviado'); res('directo y pagado: Finalizado', e[0] === 'finalizado', e); e = await etapas([S()], 'completado'); res('directo reprocesado: vuelve a pedir el aviso', e[0] !== 'aviso_enviado', e);
e = await etapas([], 'aviso_enviado'); res('PA-01 empresa fuera de la lista: su flujo no cambia aunque pague directo', e[1].split('›').length === 7, e);
e = await etapas([S({ quien_paga: 'contadoor' })], 'aviso_enviado', 'contadoor'); res('si pagamos nosotros, el flujo no cambia', e[1].split('›').length === 7, e);
console.log(`\n${tot - mal} de ${tot} correctas`); Deno.exit(mal ? 1 : 0);
