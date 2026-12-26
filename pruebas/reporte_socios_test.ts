// 17-12 · Reporte mensual al cliente: socios (sueldo empresarial) aparte de los trabajadores. Datos 100 % ficticios; no toca Supabase.
// 1) separarSocios: fail-closed (sin filas, contrato NULL, sin socios, cantidad distinta) y sumas por persona.
// 2) render: sin socios el HTML es idéntico al de hoy; con socios aparece el bloque en ambas plantillas y los totales no cambian.
// 3) Panel (_rpCargarSocios): revisión vigente, error de lectura y descuadre → sin sección y con aviso en la vista previa.
// Uso: deno run --allow-read --allow-env --allow-sys --allow-net=registry.npmjs.org pruebas/reporte_socios_test.ts
import { JSDOM } from 'npm:jsdom@24.1.0';
const RAIZ = new URL('../', import.meta.url);
const leer = (p: string) => Deno.readTextFileSync(new URL(p, RAIZ));
const repJs = leer('reporte-email.js'), panel = leer('panel-de-control/index.html');
const fn = (src: string, n: string) => { const i = src.indexOf('function ' + n + '('); let d = 0, j = src.indexOf('{', i); for (; j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) break; } return src.slice(i, j + 1); };
let total = 0, fallas = 0;
const res = (n: string, ok: boolean, det = '') => { total++; console.log((ok ? 'OK   ' : 'MAL  ') + n + (ok || !det ? '' : ' · ' + det)); if (!ok) fallas++; };
const w: any = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only', url: 'https://gestoor.ejemplo.test/' }).window;
w.eval(repJs); const R = w.GestoorReporte;

// Persona ficticia: imponible, líquido y desglose previsional.
const p = (nombres: string, ap: string, contrato: string | null, imp: number, liq: number, extra: any = {}) => ({ nombres, apellido_paterno: ap, apellido_materno: 'FICTICIO', contrato,
  total_imponible: imp, liquido: liq, dcto_afp: Math.round(imp * 0.1127), apv1: 0, apv2: 0, dcto_salud: Math.round(imp * 0.07), ces_trab: contrato === 'EMPRESARIAL' ? 0 : Math.round(imp * 0.006),
  sis: Math.round(imp * 0.0178), mutual: Math.round(imp * 0.0093), ces_emp: contrato === 'EMPRESARIAL' ? 0 : Math.round(imp * 0.024), cap_ind: Math.round(imp * 0.001), exp_vida: Math.round(imp * 0.009), rent_prot: 0, c_familiar: 0, ...extra });
const cot = (t: any) => t.dcto_afp + t.apv1 + t.apv2 + t.dcto_salud + t.ces_trab + t.sis + t.mutual + t.ces_emp + t.cap_ind + t.exp_vida + t.rent_prot;
const SOCIO = p('ANDRÉS', 'SOCIO', 'EMPRESARIAL', 2500000, 1985000, { apv1: 50000 });
const TRAB = [p('ANA', 'UNO', 'INDEFINIDO', 900000, 720000), p('BEATRIZ', 'DOS', 'INDEFINIDO', 850000, 690000), p('CARLOS', 'TRES', 'PLAZO FIJO', 700000, 575000),
  p('DIEGO', 'CUATRO', 'INDEFINIDO', 1200000, 950000), p('ELENA', 'CINCO', 'INDEFINIDO', 650000, 540000), p('FELIPE', 'SEIS', 'POR OBRA', 600000, 505000)];
const FILAS = [SOCIO, ...TRAB];

// ── 1) separarSocios ──
res('sin filas → null', R.separarSocios([], 0) === null);
res('contrato NULL (cargas antes del 17-12) → null', R.separarSocios(FILAS.map((f) => ({ ...f, contrato: null })), 7) === null);
res('sin ningún EMPRESARIAL → null', R.separarSocios(TRAB, 6) === null);
res('cantidad distinta a la del reporte → null', R.separarSocios(FILAS, 8) === null);
const S = R.separarSocios(FILAS, 7);
res('1 socio + 6 trabajadores', !!S && S.socios.length === 1 && S.trabajadores.n === 6);
res('nombre del socio en nombre propio', S.socios[0].nombre === 'Andrés Socio Ficticio', S.socios[0].nombre);
res('cotizaciones del socio = AFP+APV+salud+cesantía+aportes', S.socios[0].cotiz === cot(SOCIO), S.socios[0].cotiz + ' vs ' + cot(SOCIO));
const sum = (a: any[], k: string) => a.reduce((s, t) => s + t[k], 0);
res('trabajadores: imponible, cotizaciones y líquido sumados', S.trabajadores.imponible === sum(TRAB, 'total_imponible') && S.trabajadores.liquido === sum(TRAB, 'liquido') && S.trabajadores.cotiz === TRAB.reduce((s, t) => s + cot(t), 0));
res('acepta «Empresarial» con minúsculas/tilde', R.separarSocios([{ ...SOCIO, contrato: 'Sueldo empresarial' }], 1)?.socios.length === 1);
const S2 = R.separarSocios([SOCIO, { ...SOCIO, nombres: 'BRUNO' }, ...TRAB], 8);
res('2 socios → total de socios', S2.socios.length === 2 && S2.totSocios.imponible === 5000000);
res('solo socios (0 trabajadores) → sin línea de trabajadores', R.separarSocios([SOCIO], 1).trabajadores.n === 0);

// ── 2) render ──
const analista = R.persona('Persona Ficticia', 'Asesora Contable', 'asesora@ejemplo.test');
const base = (plan: string) => ({ periodo: 'Noviembre 2026', contacto: 'Camila', empresa: 'Empresa Ficticia SpA', modalidad: 'contadoor', plan, diasVence: 5, fechaVence: '12 de diciembre',
  fechas: [{ dia: 12, mes: 'dic', que: 'Transfiere a Contadoor' }], aviso: {}, f29Ok: true,
  items: [{ tipo: 'cot', titulo: 'Cotizaciones previsionales', detalle: '7 trabajadores', monto: 1456810, paga: 'contadoor', vence: 'Vence 13 dic', donde: 'Previred', postergable: true },
          { tipo: 'serv', titulo: 'Nuestros servicios', detalle: 'Plan', monto: 120000, paga: 'contadoor' }],
  historial: [], anexo: [], analista, asesores: [analista] });
for (const plan of ['asesoria', 'cumplimiento']) {
  const sin = R.render(base(plan)), conNull = R.render({ ...base(plan), remuneraciones: null });
  res(plan + ': sin socios → sin bloque e idéntico', sin === conNull && !/remuneraciones/i.test(sin.replace(/Remuneraciones<\/?/g, '')) && !/sueldo empresarial/.test(sin));
  const con = R.render({ ...base(plan), remuneraciones: S });
  res(plan + ': con socio → bloque «Dueño · sueldo empresarial» y «Trabajadores»', /Dueño · sueldo empresarial/.test(con) && />Trabajadores</.test(con) && /6 trabajadores/.test(con) && /Andrés Socio Ficticio/.test(con));
  res(plan + ': total del mes sin cambio', con.includes('$1.576.810') && sin.includes('$1.576.810'));
  res(plan + ': un solo socio → sin fila «Total dueños»', !/Total dueños/.test(con));
  res(plan + ': 2 socios → «Socios · …» con total', /Dueños · sueldo empresarial/.test(R.render({ ...base(plan), remuneraciones: S2 })) && /Total dueños/.test(R.render({ ...base(plan), remuneraciones: S2 })));
  res(plan + ': nombre escapado', R.render({ ...base(plan), remuneraciones: { ...S, socios: [{ ...S.socios[0], nombre: '<b>x</b>' }] } }).includes('&lt;b&gt;x&lt;/b&gt;'));
  res(plan + ': sin morado prohibido #a855f7', !/a855f7/i.test(con));
}

// ── 3) Panel: _rpCargarSocios ──
async function carga(r: any, cotiz: number, resp: () => Response | Promise<never>) {
  const urls: string[] = [];
  w.sbFetch = (u: string) => { urls.push(u); return Promise.resolve().then(resp); };
  w.eval(fn(panel, '_rrhhListo') + '\n' + fn(panel, '_rpAgregadosCot') + '\n' + fn(panel, '_rpCargarSocios'));
  return { out: await w._rpCargarSocios(r, cotiz), urls };
}
// Totales guardados del reporte = suma del libro (como al cargarlo en RR. HH.).
const agr = (fs: any[]) => { const x = (k: string) => fs.reduce((a, t) => a + t[k], 0); return { afp: x('dcto_afp'), apv: x('apv1') + x('apv2'), salud: x('dcto_salud'), cesTrab: x('ces_trab'), cesEmp: x('ces_emp'), sis: x('sis'), mutual: x('mutual'), capInd: x('cap_ind'), expVida: x('exp_vida'), rentProt: x('rent_prot') }; };
const REP = { ...agr(FILAS), id: 9001, revision: 2, nTrab: 7, tieneRrhh: true, secciones: { rrhh: { ok: true } } };
const ok = (b: any) => () => new Response(JSON.stringify(b), { status: 200 });
const SUMA = FILAS.reduce((s, t) => s + cot(t), 0), T7 = TRAB.concat([TRAB[0]]), SUMA7 = T7.reduce((s, t) => s + cot(t), 0);
let c = await carga(REP, SUMA, ok(FILAS));
res('panel: lee la revisión vigente del reporte', c.urls.length === 1 && /reporte_id=eq\.9001&revision=eq\.2&/.test(c.urls[0]), c.urls[0]);
res('panel: con socio → sep y sin aviso', c.out.sep?.socios.length === 1 && !c.out.aviso && c.out.cot?.duenos.n === 1 && c.out.cot.trabajadores.n === 6 && c.out.cot.duenos.monto + c.out.cot.trabajadores.monto === SUMA);
res('panel: pide c_familiar', /c_familiar/.test(c.urls[0]));
c = await carga({ ...REP, nTrab: 9 }, 1456810, ok(FILAS));
res('panel: libro no cuadra → sin sección + aviso', c.out.sep === null && /no cuadra/.test(c.out.aviso || ''));
c = await carga(REP, 1456810, () => new Response('x', { status: 500 }));
res('panel: error de lectura → sin sección + aviso', c.out.sep === null && /no se pudo leer/.test(c.out.aviso || ''));
c = await carga({ ...REP, ...agr(T7) }, SUMA7, ok(T7));
res('panel: sin socios → sin sección y sin aviso', c.out.sep === null && !c.out.aviso);
// R7 (26-12): asignación familiar, descuadre y libro sin tipo de contrato.
c = await carga({ ...REP, afp: REP.afp + 1 }, SUMA, ok(FILAS));
res('R7-01 panel: AFP guardado +$1 → el detalle sale del libro + aviso interno', !!c.out.cot && /sale del libro/.test(c.out.aviso || ''));
c = await carga(REP, SUMA + 1, ok(FILAS));
res('R7-01 panel: el libro no suma el total → sin reparto ni bloque por persona + aviso', c.out.cot === null && c.out.sep === null && /no suma el total/.test(c.out.aviso || ''));
c = await carga(REP, SUMA, ok(FILAS.map((f, i) => i === 2 ? { ...f, contrato: null } : f)));
res('R7 panel: 1 persona sin tipo de contrato → aviso y sin separar en la tarjeta', c.out.cot?.separable === false && /1 de 7 personas vienen sin tipo de contrato/.test(c.out.aviso || ''));
const FAM = FILAS.map((f, i) => ({ ...f, c_familiar: i === 2 ? 13870 : 0 }));
c = await carga(REP, SUMA - 13870, ok(FAM));
res('R7: con asignación familiar, tarjeta y bloque por persona dan el MISMO monto', c.out.cot?.asignacion === 13870 && c.out.cot.trabajadores.monto === c.out.sep.trabajadores.cotiz && c.out.cot.duenos.monto === c.out.sep.totSocios.cotiz);
c = await carga({ ...REP, secciones: {} }, 1456810, ok(FILAS));
res('panel: RR. HH. sin OK → no consulta', c.urls.length === 0 && c.out.sep === null);
c = await carga(REP, 0, ok(FILAS));
res('panel: sin cotizaciones → no consulta', c.urls.length === 0 && c.out.sep === null);

console.log(`\n${total - fallas}/${total} OK`); if (fallas) Deno.exit(1);
