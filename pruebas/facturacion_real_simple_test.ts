// FACT-REAL-SIMPLE (02-12-2026) · la pantalla Facturación trabaja SOLO con grupos reales (PRODUCCION):
// borrador → en espera de aprobación → aprobado (Master) → el facturador emite al SII, línea por línea, con la Edge.
// Prueba LOCAL con mocks (jsdom, supabase.js simulado; no toca Supabase ni producción; datos ficticios).
// Reemplaza a facturacion_ver_real_test.ts (el selector Real / Prueba ya no existe).
// Uso: deno run --allow-read --allow-env --allow-sys --allow-net=registry.npmjs.org pruebas/facturacion_real_simple_test.ts
import { JSDOM } from 'npm:jsdom@24.1.0';

const RAIZ = new URL('../', import.meta.url);
const leer = (p: string) => Deno.readTextFileSync(new URL(p, RAIZ));
let ok = 0, mal = 0;
const res = (n: string, b: boolean, d: unknown = '') => { if (b) { ok++; console.log('OK  ', n); } else { mal++; console.log('MAL ', n, JSON.stringify(d)); } };

const tot = (n: number, m: number) => ({ n_lineas: n, n_listas: n, monto_listas: m, diferencia: 0, anterior: {} });
const base = { fecha_emision: '2026-12-01', fecha_vencimiento: '2026-12-21', uf_fecha: '2026-12-01', uf_valor: 39700, bloqueos: [], comparativo: {}, huella_revision: 'h' + 'a'.repeat(63) };
const LOTES = [
  { ...base, id: 2, periodo: '2026-10', tipo: 'FIJO', modo: 'PRUEBA', estado: 'EMITIDO', totales: tot(1, 30000) },
  { ...base, id: 3, periodo: '2026-10', tipo: 'FIJO', modo: 'PRODUCCION', estado: 'EMITIDO', totales: tot(2, 45000) },
  { ...base, id: 7, periodo: '2026-11', tipo: 'FIJO', modo: 'PRODUCCION', estado: 'APROBADO', totales: tot(3, 60000) },
  { ...base, id: 8, periodo: '2026-11', tipo: 'VARIABLE', modo: 'PRODUCCION', estado: 'EN_REVISION', totales: tot(1, 20000) },
  { ...base, id: 9, periodo: '2026-11', tipo: 'VARIABLE', modo: 'PRUEBA', estado: 'BORRADOR', totales: tot(1, 0) },
];
const lin = (id: number, lote: number, tipo: string, estado: string, folio: number | null, total: number, nom: string, aprob: boolean) => ({
  id, lote_id: lote, cliente_id: id, cliente_rut: '1111111' + id + '-1', razon_social: nom, plan: 'base', moneda: 'CLP', monto_base: total, valor_por_trab: 0,
  moneda_variable: 'CLP', trab_incluidos: 0, n_trabajadores: null, origen_trabajadores: null, adicionales_total: 0, descuento: 0, total_clp: total,
  estado, motivos: [], alertas: [], calculo: { L1_plan: total, total }, detalle: { items: [] }, snapshot: null, of_folio: folio, doc_estado: 'PENDIENTE', correo_estado: 'PENDIENTE',
  error: null, tipo_lote: tipo, modo: 'PRODUCCION', aprobada_at: aprob ? '2026-12-01T12:00:00Z' : null });
const LINEAS = [
  lin(21, 2, 'FIJO', 'EMITIDA', 201407, 30000, 'Prueba Antigua SpA', true),
  lin(31, 3, 'FIJO', 'EMITIDA', 16500, 20000, 'Real Uno SpA', true), lin(32, 3, 'FIJO', 'EMITIDA', 16501, 25000, 'Real Dos SpA', true),
  lin(71, 7, 'FIJO', 'LISTA', null, 20000, 'Nov Uno SpA', true), lin(72, 7, 'FIJO', 'LISTA', null, 20000, 'Nov Dos SpA', true), lin(73, 7, 'FIJO', 'LISTA', null, 20000, 'Nov Tres SpA', true),
  lin(81, 8, 'VARIABLE', 'LISTA', null, 20000, 'Nov Variable SpA', false),
  lin(91, 9, 'VARIABLE', 'BORRADOR', null, 5000, 'Prueba Variable SpA', false),
];
const MOCK = (rol: string) => `var SB_URL='http://mock';var _gestoorAccessToken='x';window.__llamadas=[];window.__gets=[];
document.documentElement.classList.remove('auth-pending');
var LOTES=${JSON.stringify(LOTES)},LINEAS=${JSON.stringify(LINEAS)};
function sbH(){return {'Content-Type':'application/json',Authorization:'Bearer x'};}
function resp(o,st){return Promise.resolve(new Response(JSON.stringify(o),{status:st||200,headers:{'Content-Type':'application/json'}}));}
function sbFetch(path,opts){
  if(path.indexOf('rpc/facturacion_yo')===0)return resp(${rol === 'master'
    ? "{usuario_id:1,es_master:true,puede_preparar:false,puede_aprobar:true,puede_leer:true,nombre:'Master'}"
    : "{usuario_id:4,es_master:false,puede_preparar:true,puede_aprobar:false,puede_leer:true,nombre:'Facturador'}"});
  if(path.indexOf('rpc/')===0){window.__llamadas.push({fn:path.slice(4),body:JSON.parse(opts&&opts.body||'{}')});return resp({});}
  return resp([]);
}
function prm(path){var p={};(path.split('?')[1]||'').split('&').forEach(function(kv){var i=kv.indexOf('=');if(i>0)p[kv.slice(0,i)]=decodeURIComponent(kv.slice(i+1));});return p;}
function sbGet(path){
  window.__gets.push(path);var p=prm(path),t=path.split('?')[0];
  function eq(k){return p[k]&&p[k].indexOf('eq.')===0?p[k].slice(3):null;}
  if(t==='periodos')return Promise.resolve([{periodo:'2026-11',uf:39700},{periodo:'2026-10',uf:39643.59}]);
  if(t==='facturacion_lotes'){var mods=p.modo&&p.modo.indexOf('in.(')===0?p.modo.slice(4,-1).split(','):(eq('modo')?[eq('modo')]:null);
    return Promise.resolve(LOTES.filter(function(l){return (!eq('periodo')||l.periodo===eq('periodo'))&&(!eq('tipo')||l.tipo===eq('tipo'))&&(!mods||mods.indexOf(l.modo)>=0);}).sort(function(a,b){return b.id-a.id;}));}
  if(t==='facturacion'){
    if(eq('lote_id'))return Promise.resolve(LINEAS.filter(function(f){return f.lote_id===+eq('lote_id');}));
    var per=eq('periodo');return Promise.resolve(LINEAS.filter(function(f){var l=LOTES.filter(function(x){return x.id===f.lote_id;})[0];return l&&l.periodo===per&&f.modo===(eq('modo')||f.modo)&&(!eq('estado')||f.estado===eq('estado'))&&l.modo==='PRODUCCION';}));}
  if(t==='facturacion_parametros')return Promise.resolve([{id:1,produccion_habilitada:true,correo_envio_habilitado:false,correo_auto_habilitado:false}]);
  return Promise.resolve([]);
}`;
function pagina(rol: string) {
  let html = leer('facturacion/index.html');
  html = html.replace(/<script>if\(!window\.FX_DEMO\)document\.write\([\s\S]*?auth\.js[\s\S]*?<\/script>/, '');
  html = html.replace(/<script>if\(window\.FX_DEMO\)document\.write\([\s\S]*?<\/script>/, '');
  html = html.replace(/<script src="\.\.\/assets\/gestoor-menu\.js"><\/script>/, '');
  html = html.replace('<script src="../supabase.js"></script>', () => `<script>${MOCK(rol)}</script>`);
  for (const f of ['facturacion.js', 'adicional.js', 'adicional-real.js']) html = html.replace(`<script src="${f}"></script>`, () => `<script>${leer('facturacion/' + f)}</script>`);
  return html;
}
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));
// deno-lint-ignore no-explicit-any
async function abrir(rol: string, edge: (b: any) => any = () => ({ estado: 'EMITIDA' })) {
  // deno-lint-ignore no-explicit-any
  const llamadasEdge: any[] = [];
  const dom = new JSDOM(pagina(rol), { runScripts: 'dangerously', url: 'https://gestoor.contadoor.cl/facturacion/', pretendToBeVisual: true,
    // deno-lint-ignore no-explicit-any
    beforeParse(w: any) {
      w.Response = Response; w.HTMLElement.prototype.scrollIntoView = () => {};
      // deno-lint-ignore no-explicit-any
      w.fetch = (url: string, o: any) => {
        if (!String(url).includes('/functions/v1/facturacion-emitir')) return Promise.reject(new Error('sin red'));
        const b = JSON.parse(o.body); llamadasEdge.push(b);
        return Promise.resolve(new Response(JSON.stringify(edge(b)), { status: 200, headers: { 'Content-Type': 'application/json' } }));
      };
    } });
  await espera(250);
  // deno-lint-ignore no-explicit-any
  return { dom: dom as any, w: (dom as any).window, edge: llamadasEdge };
}
// deno-lint-ignore no-explicit-any
const botones = (w: any) => [...w.document.querySelectorAll('#acciones button')].map((b: any) => b.getAttribute('data-act') + (b.disabled ? ':off' : ':on'));
// deno-lint-ignore no-explicit-any
const estadoLote = (w: any) => w.document.querySelector('#hero .estado-lote')?.textContent.trim();

// 1. Carga: solo grupos reales; sin selector Real / Prueba; sin "MODO PRUEBA"
{
  const { w, dom } = await abrir('facturador');
  const lotesGets = w.__gets.filter((g: string) => g.startsWith('facturacion_lotes?select=*'));
  res('la carga pide SOLO modo=eq.PRODUCCION (nunca los grupos de prueba)', lotesGets.length > 0 && lotesGets.every((g: string) => g.includes('modo=eq.PRODUCCION') && !g.includes('PRUEBA')), lotesGets);
  res('sin selector Real / Prueba', !w.document.querySelector('.fx-modo'));
  res('sin la palabra "MODO PRUEBA" visible', !/MODO PRUEBA/.test(w.document.getElementById('hero').textContent) && w.document.getElementById('fxBadgePrueba').hidden === true);
  res('el pie ya no dice "Modo prueba"', !/Modo prueba/i.test(w.document.getElementById('pie').textContent));
  // 2. FIJO noviembre APROBADO → facturador: Emitir al SII (3) habilitado; enviar/recalcular apagados
  res('FIJO nov: estado "Aprobado · listo para emitir"', estadoLote(w) === 'Aprobado · listo para emitir', estadoLote(w));
  const b = botones(w);
  res('facturador · aprobado: "Emitir al SII" habilitado y enviar/recalcular apagados', b.includes('emitir:on') && b.includes('enviar:off') && b.includes('preparar:off'), b);
  res('el botón muestra cuántas emite', /Emitir al SII \(3\)/.test(w.document.getElementById('acciones').textContent));
  // 3. Comparativo vs mes anterior arriba (octubre real emitido: 2 facturas por $45.000; la de prueba no cuenta)
  const resu = w.document.getElementById('fxResumen').textContent;
  res('comparativo arriba: "Vs octubre 2026" con $45.000 en 2 facturas (sin contar la de prueba)', /Vs octubre 2026/.test(resu) && resu.includes('$45.000') && /2 facturas/.test(resu), resu);
  res('comparativo con lo pendiente: +$35.000 (80.000 − 45.000, FIJO + VARIABLE)', resu.includes('Con lo pendiente: +$35.000'), resu);
  dom.window.close();
}
// 4. Emitir: exige escribir EMITIR; emite secuencialmente las 3 líneas aprobadas con la Edge (emitir_linea), nunca otras
{
  const { w, dom, edge } = await abrir('facturador');
  w.document.querySelector('#acciones [data-act="emitir"]').click(); await espera(80);
  res('abre la confirmación con 3 facturas por $60.000', /3 factura\(s\) reales/.test(w.document.getElementById('modal').textContent) && w.document.getElementById('modal').textContent.includes('$60.000'));
  w.document.querySelector('#mFoot [data-m="si"]').click(); await espera(80);
  res('sin escribir EMITIR no emite nada', edge.length === 0 && /Escribe EMITIR/.test(w.document.getElementById('modal').textContent));
  w.document.getElementById('mConfE').value = 'emitir'; w.document.querySelector('#mFoot [data-m="si"]').click(); await espera(400);
  res('emite las 3 líneas, una por una, con emitir_linea', JSON.stringify(edge.map((x) => [x.accion, x.linea_id])) === JSON.stringify([['emitir_linea', 71], ['emitir_linea', 72], ['emitir_linea', 73]]), edge);
  res('no llama a ninguna RPC de escritura desde el navegador', w.__llamadas.filter((c: any) => !/correo_previa/.test(c.fn)).length === 0, w.__llamadas);
  res('avisa que terminó', /3 factura\(s\) emitidas al SII/.test(w.document.getElementById('toast').textContent), w.document.getElementById('toast').textContent);
  dom.window.close();
}
// 5. Resultado incierto → se DETIENE (no sigue con las demás)
{
  const { w, dom, edge } = await abrir('facturador', (b) => (b.linea_id === 72 ? { estado: 'INCIERTO', codigo: 'TIMEOUT' } : { estado: 'EMITIDA' }));
  w.document.querySelector('#acciones [data-act="emitir"]').click(); await espera(80);
  w.document.getElementById('mConfE').value = 'EMITIR'; w.document.querySelector('#mFoot [data-m="si"]').click(); await espera(400);
  res('ante un incierto se detiene: 71 y 72, nunca 73', JSON.stringify(edge.map((x) => x.linea_id)) === '[71,72]', edge);
  res('el aviso dice "Emisión detenida: 1 de 3"', /Emisión detenida: 1 de 3/.test(w.document.getElementById('toast').textContent), w.document.getElementById('toast').textContent);
  dom.window.close();
}
// 6. Master: aprueba (no emite). VARIABLE nov en "En espera de aprobación"
{
  const { w, dom } = await abrir('master');
  res('master · FIJO aprobado: no ve "Emitir al SII"', !w.document.querySelector('#acciones [data-act="emitir"]'), botones(w));
  w.document.querySelector('[data-vista="VARIABLE"]').click(); await espera(250);
  res('VARIABLE nov: "En espera de aprobación"', estadoLote(w) === 'En espera de aprobación', estadoLote(w));
  res('master · en espera: Aprobar y Devolver habilitados', botones(w).includes('aprobar:on') && botones(w).includes('devolver:on'), botones(w));
  res('VARIABLE: muestra el grupo real (no el de prueba del mismo período)', /Nov Variable SpA/.test(w.document.getElementById('tbody').textContent) && !/Prueba Variable SpA/.test(w.document.getElementById('tbody').textContent));
  dom.window.close();
}
// 7. Facturador con el grupo en espera: no puede emitir (falta aprobación)
{
  const { w, dom } = await abrir('facturador');
  w.document.querySelector('[data-vista="VARIABLE"]').click(); await espera(250);
  res('facturador · en espera: Emitir apagado', botones(w).includes('emitir:off'), botones(w));
  // fail-closed: aunque se fuerce el clic, sin líneas aprobadas no se llama a la Edge
  const b = w.document.createElement('button'); b.setAttribute('data-act', 'emitir'); w.document.getElementById('acciones').appendChild(b); b.click(); await espera(60);
  res('botón inyectado sin líneas aprobadas: no abre confirmación', !w.document.getElementById('modal').classList.contains('on'));
  dom.window.close();
}
// 8. Octubre emitido (real): correo de facturas bloqueado mientras el envío real esté APAGADO
{
  const { w, dom } = await abrir('facturador');
  const sel = w.document.getElementById('selPeriodo'); sel.value = '2026-10'; sel.dispatchEvent(new w.Event('change')); await espera(250);
  const docs = w.document.getElementById('fxDocs');
  res('octubre emitido: muestra los documentos y "Envío real APAGADO"', !!docs && !docs.hidden && /Envío real APAGADO/.test(docs.textContent), docs && docs.textContent.slice(0, 200));
  res('con el envío apagado, "Enviar correos del grupo" queda deshabilitado', !!w.document.querySelector('#fxDocs [data-act="tanda-correo"][disabled]'));
  res('octubre: KPIs de emitidas (2 de 2 · $45.000)', /Facturas emitidas \(reales\)2 de 2/.test(w.document.getElementById('hero').textContent) && w.document.getElementById('hero').textContent.includes('$45.000'));
  dom.window.close();
}
console.log(`\nFACT-REAL-SIMPLE · facturación real simple: ${ok}/${ok + mal}`);
Deno.exit(mal ? 1 : 0);
