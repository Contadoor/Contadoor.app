// PAGOS-FECHAS (28-12) · fecha de creación y de envío a aprobar en Pagos · jsdom, datos 100 % ficticios.
// Uso: deno run -A pruebas/pagos_fechas_test.ts
import { JSDOM } from 'npm:jsdom@24.1.0';
const html0 = Deno.readTextFileSync(new URL('../pagos/index.html', import.meta.url));
let mal = 0; const res = (n: string, ok: boolean, d: unknown = '') => { console.log((ok ? 'OK   ' : 'MAL  ') + n + (ok ? '' : ' · ' + d)); if (!ok) mal++; };
const ob = (id: number, estado: string, x = {}) => ({ id, cliente_rut: '76111111-6', periodo: '2026-12', tipo_obligacion: 'otro', concepto: 'Finiquito · Persona ' + id, monto_exigible: 1000, monto_conciliado: 1000, vencimiento: '2026-12-18', estado, created_at: '2026-12-15T17:01:18Z', creado_por_usuario_id: 5, comprobante_path: 'x.pdf', ...x });
const HOY = new Date(), hace = (d: number) => new Date(HOY.getTime() - d * 864e5).toISOString();
async function pagina(obs: unknown[], ev: unknown[], falla = false) {
  const mock = `<script>var _q=[];function _r(o,s){s=s||200;return Promise.resolve({ok:s<400,status:s,json:function(){return Promise.resolve(o);}});}
  function sbFetch(p){_q.push(p);if(p.indexOf('obligaciones_eventos')===0)return ${falla}?_r({},500):_r(${JSON.stringify(ev)});if(p.indexOf('obligaciones_pago')===0)return _r(${JSON.stringify(obs)});return _r([]);}
  function getUsuario(){return {rol:'master',esMaster:true,id:1};}function gIcon(){return '';}window._contadoorSesion={rol:'master'};</script>`;
  const html = html0.replace(/<script src="\.\.\/supabase\.js[^"]*"><\/script>/, () => mock).replace(/<script src="[^"]*"><\/script>/g, '');
  const w = new JSDOM(html, { runScripts: 'dangerously', url: 'https://gestoor.ejemplo.test/pagos/index.html' }).window as any;
  await new Promise((r) => setTimeout(r, 400)); w.setVista('extra'); await new Promise((r) => setTimeout(r, 100)); return w;
}
const txt = (w: any) => w.document.getElementById('tablaBody').textContent.replace(/\s+/g, ' ');
let w = await pagina([ob(1, 'pendiente_aprobacion')], [{ obligacion_id: 1, created_at: hace(9) }, { obligacion_id: 1, created_at: hace(6) }]);
let t = txt(w);
res('muestra la fecha y hora de creación en hora de Chile', /Creada15-12-2026, 0?2:01|Creada15-12-2026, 14:01/.test(t), t);
res('usa el último envío (reenvío tras un rechazo)', t.includes('Enviada hace 6 días'), t);
res('mantiene los botones Aprobar y Rechazar', t.includes('✓ Aprobar') && t.includes('Rechazar'), t);
res('títulos y celdas calzan', w.document.querySelectorAll('#tablaBody th').length === w.document.querySelectorAll('#tablaBody tbody tr:first-child > td').length);
res('sigue diciendo si es extraordinario', t.includes('Extraordinario'), t);
w = await pagina([ob(1, 'pendiente_aprobacion')], [{ obligacion_id: 1, created_at: hace(0) }]); res('enviada hoy', txt(w).includes('Enviada hoy'), txt(w));
w = await pagina([ob(1, 'pendiente_aprobacion')], [], true); res('si falla la lectura lo dice y deja aprobar', txt(w).includes('no se pudo leer') && txt(w).includes('✓ Aprobar'), txt(w));
w = await pagina([ob(1, 'pendiente_aprobacion')], []); res('sin evento → «sin registro», no inventa fecha', txt(w).includes('sin registro'), txt(w));
w = await pagina([ob(2, 'conciliada')], []); w.setVista('proceso'); res('sin enviar → «aún no» y no consulta eventos', txt(w).includes('aún no') && !w._q.some((x: string) => x.startsWith('obligaciones_eventos')), txt(w));
console.log(mal ? 'FALLAS ' + mal : 'TODO OK'); Deno.exit(mal ? 1 : 0);
