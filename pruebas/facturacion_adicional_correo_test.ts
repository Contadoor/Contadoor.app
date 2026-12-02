// FA-CORREO · correo al cliente de la factura ADICIONAL · prueba LOCAL con mocks (no toca Supabase, la Edge ni producción).
// 1) Función pura botonesCorreo (extraída del archivo real entre @correo-botones-inicio/fin): quién ve qué botón y cuándo queda deshabilitado.
// 2) De punta a punta en jsdom: carga facturacion/index.html con supabase.js y fetch simulados, abre el detalle de una factura FICTICIA
//    EMITIDA con PDF/XML y verifica: el Master ve «Probar correo (info@)» y «Enviar correo al cliente»; el facturador ve «Enviar» pero no
//    «Probar»; el cuerpo enviado a la Edge lleva accion + factura_id; los errores de la Edge salen en español simple.
// Uso: deno run --allow-read --allow-env --allow-sys --allow-net=registry.npmjs.org pruebas/facturacion_adicional_correo_test.ts
import { JSDOM } from 'npm:jsdom@24.1.0';

const RAIZ = new URL('../', import.meta.url);
const leer = (p: string) => Deno.readTextFileSync(new URL(p, RAIZ));
let ok = 0, mal = 0;
const res = (n: string, b: boolean, d: unknown = '') => { if (b) { ok++; console.log('OK  ', n); } else { mal++; console.log('MAL ', n, JSON.stringify(d)); } };

// ── 1. Función pura ──
const js = leer('facturacion/adicional-real.js');
const src = js.slice(js.indexOf('/* @correo-botones-inicio'), js.indexOf('/* @correo-botones-fin */'));
type Bot = { act: string; ok: boolean; tip: string };
const botones = new Function(src + '; return botonesCorreo;')() as (x: unknown, rol: string, par: unknown) => Bot[];
const AHORA = Date.parse('2026-12-02T15:00:00Z');
const base = { id: 9, modo: 'PRODUCCION', estado: 'EMITIDA', doc_estado: 'OBTENIDOS', correo_estado: 'PENDIENTE', correo_intentos: 0, correo_error: null, correo_reclamo_at: null };
const par = (o: Record<string, unknown> = {}) => ({ envio: true, noInstalado: false, pruebaIncierta: false, ahora: AHORA, ...o });
const acts = (b: Bot[]) => b.map((x) => x.act).join(',');
const de = (b: Bot[], a: string) => b.find((x) => x.act === a);

let b = botones(base, 'master', par());
res('1 Master, real, interruptor encendido → SII + Probar + Enviar (habilitados)', acts(b) === 'sii-fa,prueba-fa,correo-fa' && b.every((x) => x.ok), b);
b = botones(base, 'facturador', par());
res('1 Facturador → SII + Enviar, SIN «Probar»', acts(b) === 'sii-fa,correo-fa', b);
b = botones(base, 'lectura', par());
res('1 Lectura → ningún botón', b.length === 0, b);
b = botones(base, 'facturador', par({ envio: false }));
res('1 Real con el interruptor APAGADO → «Enviar» deshabilitado con su motivo', de(b, 'correo-fa')?.ok === false && de(b, 'correo-fa')?.tip === 'CORREO_NO_HABILITADO', b);
b = botones({ ...base, modo: 'PRUEBA' }, 'facturador', par({ envio: false }));
res('1 Factura de PRUEBA → «Enviar» habilitado aunque el interruptor esté apagado (va solo a info@) y sin «Consultar SII»', acts(b) === 'correo-fa' && de(b, 'correo-fa')?.ok === true, b);
b = botones({ ...base, doc_estado: 'PENDIENTE' }, 'master', par());
res('1 Sin PDF/XML → ningún botón de correo', b.length === 0, b);
b = botones({ ...base, estado: 'APROBADA' }, 'master', par());
res('1 No emitida → ningún botón de correo', b.length === 0, b);
b = botones({ ...base, correo_estado: 'ENVIADO' }, 'master', par());
res('1 Correo ya ENVIADO → no hay «Enviar» (nunca dos veces)', !de(b, 'correo-fa'), b);
b = botones({ ...base, correo_estado: 'FALLIDO', correo_error: 'INCIERTO: timeout' }, 'master', par());
res('1 Correo INCIERTO → sin «Enviar»; el Master ve «Resolver correo incierto»', !de(b, 'correo-fa') && !!de(b, 'resolver-correo-fa'), b);
b = botones({ ...base, correo_estado: 'FALLIDO', correo_error: 'INCIERTO: timeout' }, 'facturador', par());
res('1 Correo INCIERTO visto por el facturador → sin «Enviar» ni «Resolver»', !de(b, 'correo-fa') && !de(b, 'resolver-correo-fa'), b);
b = botones({ ...base, correo_estado: 'ENVIANDO', correo_reclamo_at: new Date(AHORA - 11 * 60000).toISOString() }, 'master', par());
res('1 ENVIANDO hace más de 10 min → se trata como incierto', !de(b, 'correo-fa') && !!de(b, 'resolver-correo-fa'), b);
b = botones({ ...base, correo_estado: 'FALLIDO', correo_error: 'GRAPH_400', correo_intentos: 1 }, 'facturador', par());
res('1 Rechazo de Microsoft (1 intento) → «Reintentar correo al cliente» habilitado', de(b, 'correo-fa')?.ok === true && /Reintentar/.test(JSON.stringify(b)), b);
b = botones({ ...base, correo_estado: 'FALLIDO', correo_error: 'GRAPH_400', correo_intentos: 3 }, 'facturador', par());
res('1 3 intentos → «Reintentar» deshabilitado (CORREO_MAX_INTENTOS)', de(b, 'correo-fa')?.ok === false && de(b, 'correo-fa')?.tip === 'CORREO_MAX_INTENTOS', b);
b = botones(base, 'master', par({ pruebaIncierta: true }));
res('1 Prueba incierta → «Probar» deshabilitado y aparece «Resolver prueba incierta»', de(b, 'prueba-fa')?.ok === false && !!de(b, 'resolver-prueba-fa'), b);
b = botones(base, 'master', par({ noInstalado: true }));
res('1 Migración sin instalar → todos los botones deshabilitados con su motivo', b.length === 3 && b.every((x) => !x.ok && x.tip === 'CORREO_NO_INSTALADO'), b);

// ── 2. De punta a punta en jsdom ──
const FACT = { id: 9, codigo: 'FA-2026-0009', modo: 'PRODUCCION', estado: 'EMITIDA', doc_estado: 'OBTENIDOS', correo_estado: 'PENDIENTE', correo_intentos: 0,
  creado_por: 1, cliente_id: 1, motivo: 'Trabajo adicional excepcional (ficticio)', of_folio: 123, total: 10000, total_dte: 10000,
  lineas: [{ glosa: 'Trabajo especial', cantidad: 1, precio: 10000 }], fecha_emision: '2026-12-01', fecha_vencimiento: '2026-12-01', forma_pago: 1, alertas: [],
  snapshot_hash: 'a'.repeat(64), snapshot: { codigo: 'FA-2026-0009', modo: 'PRODUCCION', fecha_emision: '2026-12-01', termino_pago: 'Contado', correo_destino: 'cliente@ejemplo.cl',
    emisor: { RznSoc: 'EMISOR DEMO', RUTEmisor: '11111111-1', DirOrigen: 'DEMO' }, receptor_ficha: { rut: '22222222-2', razon_social: 'Cliente Ficticio SpA' },
    detalle: [{ NmbItem: 'Trabajo especial', QtyItem: 1, PrcItem: 10000, MontoItem: 10000 }], montos: { total: 10000 } } };

function armarHtml(rol: 'master' | 'facturador', envio: boolean, sinTablas: boolean) {
  const yo = rol === 'master' ? '{usuario_id:1,es_master:true,puede_preparar:false,puede_aprobar:true,puede_leer:true}'
    : '{usuario_id:2,es_master:false,puede_preparar:true,puede_aprobar:false,puede_leer:true}';
  const MOCK = `var SB_URL='http://mock';var _gestoorAccessToken='x';window.__llamadas=[];window.__edge=[];
document.documentElement.classList.remove('auth-pending');
function sbH(){return {'Content-Type':'application/json',Authorization:'Bearer x'};}
function resp(o,st){return Promise.resolve(new Response(JSON.stringify(o),{status:st||200,headers:{'Content-Type':'application/json'}}));}
function sbFetch(path,opts){
  if(path.indexOf('rpc/facturacion_yo')===0)return resp(${yo});
  if(path.indexOf('rpc/fact_clientes_lista')===0)return resp([{id:1,rut:'22222222-2',razon_social:'Cliente Ficticio SpA',estado:'activo'}]);
  if(path.indexOf('rpc/')===0){window.__llamadas.push({fn:path.slice(4),body:JSON.parse(opts&&opts.body||'{}')});return resp({ok:true});}
  return resp([]);
}
function sbGet(path){
  if(path.indexOf('facturas_adicionales?')===0)return Promise.resolve([${JSON.stringify(FACT)}]);
  if(path.indexOf('facturacion_parametros')===0)return Promise.resolve([{produccion_habilitada:true,correo_envio_habilitado:${envio}}]);
  if(path.indexOf('facturas_adicionales_consultas')===0||path.indexOf('facturas_adicionales_correo_pruebas')===0)
    return ${sinTablas} ? Promise.reject(new Error('{"code":"42P01","message":"relation does not exist"}')) : Promise.resolve([]);
  if(path.indexOf('periodos')===0)return Promise.resolve([{periodo:'2026-12',uf:40000}]);
  return Promise.resolve([]);
}`;
  let html = leer('facturacion/index.html');
  html = html.replace(/<script>if\(!window\.FX_DEMO\)document\.write\([\s\S]*?auth\.js[\s\S]*?<\/script>/, '');
  html = html.replace(/<script>if\(window\.FX_DEMO\)document\.write\([\s\S]*?<\/script>/, '');
  html = html.replace(/<script src="\.\.\/assets\/gestoor-menu\.js"><\/script>/, '');
  html = html.replace('<script src="../supabase.js"></script>', `<script>${MOCK}</script>`);
  for (const f of ['facturacion.js', 'adicional.js', 'adicional-real.js']) html = html.replace(`<script src="${f}"></script>`, () => `<script>${leer('facturacion/' + f)}</script>`);
  return html;
}
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function abrir(rol: 'master' | 'facturador', opc: { envio?: boolean; sinTablas?: boolean; edge?: unknown } = {}) {
  const respEdge = opc.edge ?? { correo: 'ENVIADO', destino: 'cliente@ejemplo.cl' };
  const dom = new JSDOM(armarHtml(rol, opc.envio ?? true, !!opc.sinTablas), { runScripts: 'dangerously', url: 'https://gestoor.contadoor.cl/facturacion/?tab=adicional&fa=9', pretendToBeVisual: true,
    beforeParse(w: any) {
      w.Response = Response; w.HTMLElement.prototype.scrollIntoView = () => {};
      w.fetch = (url: string, o: any) => { w.__edge.push({ url, body: JSON.parse(o?.body || '{}') });
        return Promise.resolve(new Response(JSON.stringify(respEdge), { status: 200, headers: { 'Content-Type': 'application/json' } })); };
    } });
  const w: any = dom.window, d = w.document;
  await espera(150);
  d.querySelector('[data-vista="ADICIONAL"]').click(); await espera(200);
  return { dom, w, d };
}
const boton = (d: any, act: string) => d.querySelector(`#vistaAdic [data-fa="${act}"]`);

{ // Master
  const { dom, w, d } = await abrir('master');
  const caja = d.querySelector('#vistaAdic .fa-correo');
  res('2 Master: la ficha muestra la caja «Correo al cliente» con el destino congelado', !!caja && /Correo al cliente/.test(caja.textContent) && /cliente@ejemplo\.cl/.test(caja.textContent), caja?.textContent);
  res('2 Master: ve «Probar correo (info@)» habilitado', !!boton(d, 'prueba-fa') && !boton(d, 'prueba-fa').disabled && /Probar correo \(info@\)/.test(boton(d, 'prueba-fa').textContent));
  res('2 Master: ve «Enviar correo al cliente» habilitado', !!boton(d, 'correo-fa') && !boton(d, 'correo-fa').disabled && /Enviar correo al cliente/.test(boton(d, 'correo-fa').textContent));
  boton(d, 'prueba-fa').click(); await espera(50);
  res('2 Master: «Probar» abre la confirmación que dice que va SOLO a info@', /solo a info@contadoor\.cl/.test(d.getElementById('mBody').textContent));
  d.querySelector('#mFoot [data-m="si"]').click(); await espera(150);
  const e1 = w.__edge.filter((x: any) => x.body.accion === 'correo_prueba_adicional');
  res('2 Master: la prueba llama a la Edge con {accion:"correo_prueba_adicional", factura_id:9}', e1.length === 1 && e1[0].body.factura_id === 9 && /facturacion-emitir$/.test(e1[0].url), w.__edge);
  dom.window.close();
}
{ // Facturador: envía de verdad (mock) y el cuerpo es el correcto
  const { dom, w, d } = await abrir('facturador');
  res('2 Facturador: NO ve «Probar correo (info@)»', !boton(d, 'prueba-fa'));
  res('2 Facturador: ve «Enviar correo al cliente» habilitado', !!boton(d, 'correo-fa') && !boton(d, 'correo-fa').disabled);
  boton(d, 'correo-fa').click(); await espera(50);
  res('2 Facturador: la confirmación muestra el destino y que se envía una sola vez', /cliente@ejemplo\.cl/.test(d.getElementById('mBody').textContent) && /una sola vez/.test(d.getElementById('mBody').textContent));
  d.querySelector('#mFoot [data-m="si"]').click(); await espera(150);
  const e = w.__edge.filter((x: any) => x.body.accion === 'correo_adicional');
  res('2 Facturador: llama a la Edge con {accion:"correo_adicional", factura_id:9} y nada más', e.length === 1 && JSON.stringify(e[0].body) === '{"accion":"correo_adicional","factura_id":9}', w.__edge);
  dom.window.close();
}
{ // Interruptor apagado: el botón se ve pero deshabilitado, con el aviso
  const { dom, d } = await abrir('facturador', { envio: false });
  const b2 = boton(d, 'correo-fa');
  res('2 Interruptor apagado: «Enviar» deshabilitado y aviso de envío APAGADO', !!b2 && b2.disabled && /APAGADO/.test(d.querySelector('#vistaAdic .fa-correo').textContent));
  dom.window.close();
}
{ // Error de la Edge en español simple (200 con codigo)
  const { dom, d } = await abrir('master', { edge: { correo: 'PENDIENTE', codigo: 'SII_NO_ACEPTADO:SIN_CONSULTA' } });
  boton(d, 'correo-fa').click(); await espera(50);
  d.querySelector('#mFoot [data-m="si"]').click(); await espera(150);
  const err = d.getElementById('mErr');
  res('2 Error SII_NO_ACEPTADO → mensaje simple que pide «Consultar estado SII»', !!err && !err.hidden && /Consultar estado SII/.test(err.textContent), err?.textContent);
  dom.window.close();
}
{ // Migración sin instalar: no se rompe la ficha
  const { dom, d } = await abrir('master', { sinTablas: true });
  await espera(100);
  const b3 = boton(d, 'correo-fa');
  res('2 Sin migración: los botones quedan deshabilitados (fail-closed) y la ficha sigue visible', !!b3 && b3.disabled && !!d.querySelector('#vistaAdic .fa-det'));
  dom.window.close();
}
{ // Mapeo de mensajes
  const { dom, w } = await abrir('master');
  const m = w.FX_ADICIONAL._msg;
  const C: [string, RegExp][] = [
    ['CORREO_NO_HABILITADO: el Master no ha encendido el envío', /APAGADO/], ['CORREO_BLOQUEADO_EN_EDGE', /bloqueado en el servidor/],
    ['CORREO_YA_ENVIADO', /nunca se manda dos veces/], ['INCIERTO: timeout', /no se reenvía solo/], ['CORREO_INCIERTO: el Master lo resuelve', /no se reenvía solo/],
    ['GRAPH_429', /429/], ['GRAPH_400', /Microsoft rechazó el correo \(400\)/], ['GRAPH_403', /autorización/], ['SII_RECHAZADO: x', /rechazó esta factura/],
    ['SII_REPAROS_REVISION:OTRO_REPARO', /revisión manual/], ['CORREO_MAX_INTENTOS', /3 envíos/], ['PRUEBA_INCIERTA_SIN_RESOLVER: x', /incierta/],
    ['DOCUMENTO_ALTERADO', /huella/], ['CANCELADO_ANTES_DE_ENVIAR: SWITCH_APAGADO', /No salió nada/],
  ];
  for (const [c, re] of C) { const t = m({ codigo: c }); res(`3 mensaje ${c.split(':')[0]} → español simple`, re.test(t), t); }
  dom.window.close();
}
console.log(`\nFA-CORREO · correo de la factura adicional (pantalla): ${ok}/${ok + mal}`);
Deno.exit(mal ? 1 : 0);
