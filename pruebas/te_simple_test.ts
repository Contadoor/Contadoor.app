// TE-SIMPLE · prueba LOCAL con mocks (jsdom; no toca Supabase ni producción; datos 100 % ficticios).
// 1) Analista: ve el tablero (sus trabajos), NO ve «Abrir trabajo especial» ni la pestaña «Cobro»; la ficha no muestra montos.
// 2) Master: ve «Abrir…», «Tipos de trabajo» y la pestaña «Cobro» (que llama a te_simple_cobro_ver solo al abrirla).
// 3) Un trabajo FORMAL del tablero lleva a formal.html; el enlace de la campana ?trabajo=<id> abre la ficha.
// 4) CSP: ni te-simple.js ni index.html escriben atributos style= (los anchos van por CSSOM).
// Uso: deno run --allow-read --allow-env --allow-sys --allow-net=registry.npmjs.org pruebas/te_simple_test.ts
import { JSDOM, VirtualConsole } from 'npm:jsdom@24.1.0';

const RAIZ = new URL('../', import.meta.url);
const leer = (p: string) => Deno.readTextFileSync(new URL(p, RAIZ));
const gcJs = leer('assets/gestoor-cartera.js'), tesJs = leer('trabajos-especiales/te-simple.js'), html0 = leer('trabajos-especiales/index.html');
const espera = (ms = 60) => new Promise((r) => setTimeout(r, ms));
let total = 0, fallas = 0;
const res = (n: string, ok: boolean, det = '') => { total++; console.log((ok ? 'OK   ' : 'MAL  ') + n + (ok || !det ? '' : ' · ' + det)); if (!ok) fallas++; };
const sinScript = (s: string) => s.replace(/<\/script>/g, '<\\/script>');

const FILAS = [
  { id: 11, codigo: 'TE-2026-011', modalidad: 'SIMPLE', cliente: 'Panadería Ficticia SpA', externo: false, titulo: 'Regularización F29', tipo: 'Regularización F29', tipo_id: 1, responsable_id: 21,
    responsable: 'Analista Ficticia', es_mio: true, etapa: 'EN_EJECUCION', estatus: 'EN_CURSO', entrega_estimada: '2026-12-14', avance: 40, total: 5, hechas: 2, atrasadas: 1, bloqueadas: 0,
    etapa_actual: 'Declarar en el SII', etapa_actual_vence: '2026-11-28', semaforo: 'atrasado' },
  { id: 12, codigo: 'TE-2026-012', modalidad: 'FORMAL', cliente: 'Prospecto Ficticio', externo: true, titulo: 'Constitución', tipo: null, tipo_id: null, responsable_id: 1,
    responsable: 'Master Ficticio', es_mio: false, etapa: 'BORRADOR', estatus: 'EN_CURSO', entrega_estimada: null, avance: null, total: 0, hechas: 0, atrasadas: 0, bloqueadas: 0, semaforo: 'a_tiempo' }];
const FICHA = { trabajo: { id: 11, codigo: 'TE-2026-011', cliente: 'Panadería Ficticia SpA', externo: false, titulo: 'Regularización F29', tipo: 'Regularización F29', tipo_version: 1, responsable_id: 21,
    responsable: 'Analista Ficticia', etapa: 'EN_EJECUCION', estatus: 'EN_CURSO', entrega_estimada: '2026-12-14', avance: 40, total: 2, hechas: 1, semaforo: 'atrasado', creado_por: 'Master Ficticio', creado_at: '2026-11-20T12:00:00Z' },
  etapas: [{ id: 101, nombre: 'Revisar F29', plazo_dias: 3, vence_el: '2026-11-23', estado: 'HECHO', situacion: 'PENDIENTE', visible_cliente: true, texto_cliente: 'Revisión', hecho_at: '2026-11-22T12:00:00Z', semaforo: 'hecha', comentarios: 0 },
    { id: 102, nombre: 'Declarar en el SII', plazo_dias: 3, vence_el: '2026-11-28', estado: 'PENDIENTE', situacion: 'EN_CURSO', visible_cliente: false, texto_cliente: null, semaforo: 'atrasada', comentarios: 1 }],
  bitacora: [{ id: 1, tipo: 'COBRO_DEFINIDO', at: '2026-11-21T12:00:00Z', actor: 'usuario', autor: 'Master Ficticio', detalle: {} }] };

async function pagina(yo: Record<string, unknown>, permisos: Record<string, boolean>, query = '') {
  const mock = `<script>
    window._llamadas = [];
    function _r(o, st){ st = st || 200; return Promise.resolve({ ok: st < 400, status: st, json: function(){ return Promise.resolve(o); }, text: function(){ return Promise.resolve(JSON.stringify(o)); } }); }
    function sbFetch(path){
      window._llamadas.push(path);
      if (path === 'rpc/te_simple_yo') return _r(${JSON.stringify(yo)});
      if (path === 'rpc/te_simple_tablero') return _r(${JSON.stringify(FILAS)});
      if (path === 'rpc/te_simple_ficha') return _r(${JSON.stringify({ ...FICHA, permisos })});
      if (path === 'rpc/te_simple_cobro_ver') return _r({ trabajo_id: 11, definido: false, pagos: [], facturas: [], conciliado: 0 });
      return _r([]);
    }
  </script>`;
  const html = html0.replace(/<script src="\.\.\/supabase\.js"><\/script>/, () => mock)
    .replace(/<script src="\.\.\/assets\/gestoor-cartera\.js"><\/script>/, () => '<script>' + sinScript(gcJs) + '</script>')
    .replace(/<script src="te-simple\.js"><\/script>/, () => '<script>' + sinScript(tesJs) + '</script>')
    .replace(/<script>if\(window\.GC_DEMO\)document\.write[^\n]*<\/script>/g, '').replace(/<script>if\(!window\.GC_DEMO\)document\.write[^\n]*<\/script>/g, '')
    .replace(/<script src="\.\.\/assets\/(gestoor-menu|buscador-cliente)\.js"><\/script>/g, '');
  const vc = new VirtualConsole(); vc.sendTo(console, { omitJSDOMErrors: true });   // jsdom no navega: el salto a formal.html se ve en las llamadas
  const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'https://gestoor.ejemplo.test/trabajos-especiales/index.html' + query, pretendToBeVisual: true, virtualConsole: vc });
  const w = dom.window as unknown as Record<string, any>;
  await espera(200);
  return w;
}
const YO_AN = { usuario_id: 21, nombre: 'Analista Ficticia', es_master: false, puede_crear: false, comercial: false, formal: false };
const YO_M = { usuario_id: 1, nombre: 'Master Ficticio', es_master: true, puede_crear: true, comercial: false, formal: true };

{
  const w = await pagina(YO_AN, { editar: true, comentar: true, master: false, cobro: false });
  const d = w.document as Document, txt = d.getElementById('gcApp')!.textContent || '';
  res('A1 analista: el tablero muestra su trabajo (columna Atrasados) y la etapa actual', txt.includes('TE-2026-011') && txt.includes('Declarar en el SII') && txt.includes('Atrasados'), txt.slice(0, 300));
  res('A2 analista: sin «Abrir trabajo especial» ni «Tipos de trabajo» ni el enlace al flujo formal', !d.querySelector('[data-act="nuevo"]') && !d.querySelector('[data-act="tipos"]') && !d.querySelector('a[href="formal.html"]'));
  (d.querySelector('.te-card[data-id="11"]') as HTMLElement).click(); await espera(150);
  const f = d.getElementById('gcDetCuerpo')!.textContent || '';
  res('A3 analista: ficha con etapas y botones de operación, SIN pestaña Cobro', f.includes('Declarar en el SII') && !!d.querySelector('[data-act="e-hecho"]') && !d.querySelector('[data-v="cobro"]'), f.slice(0, 200));
  res('A4 analista: la ficha no muestra montos ($) y la bitácora dice «Cobro definido» sin cifras', !/\$\s?\d/.test(f) && f.includes('Cobro definido'));
  res('A5 analista: no se llamó a te_simple_cobro_ver', !(w._llamadas as string[]).includes('rpc/te_simple_cobro_ver'));
  res('A6 la etapa solo interna lo dice («solo interna») y la visible muestra el texto del cliente', f.includes('solo interna') && f.includes('cliente: «Revisión»'));
}
{
  const w = await pagina(YO_M, { editar: true, comentar: true, master: true, cobro: true }, '?trabajo=11');
  const d = w.document as Document;
  res('B1 Master: botones «Abrir trabajo especial», «Tipos de trabajo» y «Flujo formal»', !!d.querySelector('[data-act="nuevo"]') && !!d.querySelector('[data-act="tipos"]') && !!d.querySelector('a[href="formal.html"]'));
  res('B2 enlace de la campana ?trabajo=11 abre la ficha', (d.getElementById('gcDetCuerpo')!.textContent || '').includes('Regularización F29') && (w._llamadas as string[]).includes('rpc/te_simple_ficha'));
  res('B3 Master: ve la pestaña «Cobro · solo Master»', !!d.querySelector('[data-v="cobro"]'));
  (d.querySelector('[data-v="cobro"]') as HTMLElement).click(); await espera(150);
  res('B4 al abrir «Cobro» se llama a te_simple_cobro_ver y ofrece «Definir cobro»', (w._llamadas as string[]).includes('rpc/te_simple_cobro_ver') && !!d.querySelector('[data-act="cobro-editar"]'));
}
{
  const w = await pagina(YO_M, { editar: true, comentar: true, master: true, cobro: true }, '?trabajo=12');
  res('C1 un trabajo FORMAL desde la campana va a formal.html (no llama a te_simple_ficha)', !(w._llamadas as string[]).includes('rpc/te_simple_ficha'));
}
res('D1 CSP: te-simple.js e index.html no escriben atributos style=', !/style=/.test(tesJs) && !/\sstyle=/.test(html0));

console.log(`\n${total - fallas}/${total} OK`);
if (fallas) Deno.exit(1);
