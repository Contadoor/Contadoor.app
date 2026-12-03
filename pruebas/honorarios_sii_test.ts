// HON-1 · prueba LOCAL del front «Honorarios» en jsdom con la RPC simulada (sin red real). Datos 100 % ficticios.
// Uso: deno run --allow-read --allow-env --allow-sys --allow-net=registry.npmjs.org pruebas/honorarios_sii_test.ts
import { JSDOM } from 'npm:jsdom@24.1.0';
const RAIZ = new URL('../', import.meta.url);
const leer = (p: string) => Deno.readTextFileSync(new URL(p, RAIZ));
let ok = 0, mal = 0;
const res = (n: string, b: boolean, d: unknown = '') => { if (b) { ok++; console.log('OK  ', n); } else { mal++; console.log('MAL ', n, JSON.stringify(d)); } };
const espera = (ms = 20) => new Promise((r) => setTimeout(r, ms));
const JS = leer('clientes/honorarios-sii.js'), HTML = leer('clientes/index.html');

res('0.1 se carga después de historia-sii.js', HTML.indexOf('<script src="honorarios-sii.js">') > HTML.indexOf('<script src="historia-sii.js">'));
res('0.2 la ficha monta «Honorarios»', /GestoorHonorariosSII\.montar\(g\('det-hon'\)/.test(HTML));
res('0.3 cerrar la ficha cierra el diálogo', /GestoorHonorariosSII\.cerrar\(\)/.test(HTML));
res('0.4 innerHTML solo con íconos y sin almacenamiento local', (JS.match(/innerHTML\s*=\s*[^;]+/g) || []).every((x) => /gIcon/.test(x)) && !/(localStorage|sessionStorage)\s*[.\[]/.test(JS));

const MALO = '<img src=x onerror=alert(1)>';
const datos = {
  ok: true, cliente_id: 9001, desde: '202601', hasta: '202603', conexion: 'conectada',
  totales: { boletas: 4, bruto: 1000000, retencion: 137500, declarado: 100000, por_enterar: 37500, meses_con_diferencia: 1, meses_sin_f29: 0 },
  meses: [
    { periodo: '202603', boletas: 2, anuladas: 1, bruto: 500000, retencion: 68750, f29: { folio: 1, montos: true, cod151: 31250 }, diferencia: 37500, estado: 'difiere' },
    { periodo: '202602', boletas: 2, anuladas: 0, bruto: 500000, retencion: 68750, f29: { folio: 2, montos: true, cod151: 68750 }, diferencia: 0, estado: 'calza' },
    { periodo: '202601', boletas: 0, anuladas: 0, bruto: 0, retencion: 0, f29: null, diferencia: null, estado: 'sin_boletas' }],
  boletas: [
    { periodo: '202603', fecha: '2026-03-05', rut_emisor: MALO, folio: 11, bruto: 250000, retencion: 34375, liquido: 215625, estado: 'vigente' },
    { periodo: '202603', fecha: '2026-03-09', rut_emisor: '=HYPERLINK("x")', folio: 12, bruto: 250000, retencion: 0, liquido: 250000, estado: 'vigente' }]
};
function pagina(st = 200, j: any = datos, rol = 'contable') {
  const dom = new JSDOM(`<!doctype html><head></head><body><div id="det-hon"></div></body>`, { runScripts: 'outside-only', url: 'https://gestoor.contadoor.cl/clientes/' });
  const w: any = dom.window; const rpcs: any[] = [];
  w.gIcon = (n: string) => `<svg data-i="${n}"></svg>`;
  w.sbFetch = (p: string, o: any) => { rpcs.push([p, JSON.parse(o.body)]); return Promise.resolve({ ok: st === 200, status: st, text: () => Promise.resolve(JSON.stringify(j)) }); };
  w.eval(JS);
  w.GestoorHonorariosSII.montar(w.document.getElementById('det-hon'), { id: 9001, razon: 'Empresa Ficticia', rut: '76.000.000-0' }, { rol });
  return { w, d: w.document as Document, rpcs };
}

{ const p = pagina(200, datos, 'comercial'); res('1.1 sin permiso (comercial) no hay botón', !p.d.getElementById('hon-abrir')); }
{
  const p = pagina();
  res('1.2 contable ve el botón', !!p.d.getElementById('hon-abrir'));
  (p.d.getElementById('hon-abrir') as any).click(); await espera();
  res('2.1 llama a la RPC con cliente_id y rango (sin RUT)', p.rpcs.length === 1 && p.rpcs[0][0] === 'rpc/sii_honorarios_cliente' && p.rpcs[0][1].p_cliente_id === 9001 && !('rut' in p.rpcs[0][1]), p.rpcs);
  const txt = p.d.body.textContent || '';
  res('2.2 muestra totales y retención por enterar', /\$137\.500/.test(txt) && /\$37\.500/.test(txt), txt.slice(0, 300));
  res('2.3 estados con texto claro', /Diferencia/.test(txt) && /Calza/.test(txt) && /Sin boletas/.test(txt));
  res('2.4 alerta de meses con diferencia', /1 mes\(es\) con diferencia/.test(txt));
  const fila = p.d.querySelector('tr.mes') as any; fila.click(); await espera();
  res('3.1 clic en el mes muestra sus boletas', !!p.d.querySelector('.hon-sub'));
  res('3.2 dato externo como texto (sin inyectar HTML)', !p.d.querySelector('.hon-sub img') && (p.d.querySelector('.hon-sub')!.textContent || '').includes('<img'));
  res('3.3 boleta sin retención: «retuvo el emisor»', /retuvo el emisor/.test(p.d.querySelector('.hon-sub')!.textContent || ''));
  fila.click(); res('3.4 segundo clic cierra el detalle', !p.d.querySelector('.hon-sub'));
  res('4.1 CSV protege fórmulas', p.w.GestoorHonorariosSII.csvCampo('=HYPERLINK("x")').startsWith(`"'=`));
  p.w.GestoorHonorariosSII.cerrar(); res('4.2 cerrar quita el diálogo', !p.d.querySelector('.hon-velo'));
}
{ const p = pagina(404, {}); (p.d.getElementById('hon-abrir') as any).click(); await espera();
  res('5.1 sin instalar: mensaje claro', /aún no está instalada/.test(p.d.body.textContent || '')); }
{ const p = pagina(400, { message: 'SIN_PERMISO' }); (p.d.getElementById('hon-abrir') as any).click(); await espera();
  res('5.2 sin permiso en la base: mensaje claro', /Solo el Master o el analista/.test(p.d.body.textContent || '')); }

console.log(`\n${ok} OK · ${mal} MAL`); if (mal) Deno.exit(1);
