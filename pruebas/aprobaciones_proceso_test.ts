// APROB-PROCESO (29-12) · Aprobaciones separadas por proceso y aprobación de varios juntos · jsdom, datos 100 % ficticios.
// Uso: deno run -A pruebas/aprobaciones_proceso_test.ts
import { JSDOM } from 'npm:jsdom@24.1.0';
const html0 = Deno.readTextFileSync(new URL('../pagos/index.html', import.meta.url));
let mal = 0; const res = (n: string, ok: boolean, d: unknown = '') => { console.log((ok ? 'OK   ' : 'MAL  ') + n + (ok ? '' : ' · ' + d)); if (!ok) mal++; };
const ob = (id: number, tipo: string, monto: number, x = {}) => ({ id, cliente_rut: '7611111' + id + '-6', periodo: '2026-12', tipo_obligacion: tipo, concepto: tipo + ' ' + id, monto_exigible: monto, monto_conciliado: monto, vencimiento: '2027-01-13', estado: 'pendiente_aprobacion', created_at: '2026-12-15T17:01:18Z', creado_por_usuario_id: 5, comprobante_path: 'a/' + id + '.pdf', ref_reporte_id: tipo === 'f29' || tipo === 'cotizaciones' ? 1 : null, ...x });
const BASE = [ob(1, 'cotizaciones', 100), ob(2, 'cotizaciones', 200), ob(3, 'f29', 1000), ob(4, 'convenio', 50), ob(5, 'otro', 7), ob(6, 'cotizaciones', 9, { comprobante_path: null }), ob(10, 'convenio', 4, { comprobante_path: null }), ob(7, 'convenio', 60, { estado: 'pendiente_fondos' }), ob(8, 'f29', 70, { estado: 'rechazada', motivo_rechazo: 'Otro mes' }), ob(9, 'servicio_contadoor', 3, { ref_factura_id: 8 })];
async function pagina(o: { master?: boolean; cambia?: number; fallaRpc?: number; confirma?: boolean; fuera?: boolean; sinLista?: boolean } = {}) {
  const mock = `<script>var _q=[],_rpc=[],_al=[],_cf=[],OBS=${JSON.stringify(BASE)};window.alert=function(m){_al.push(m)};window.confirm=function(m){_cf.push(m);return ${o.confirma !== false}};
  window.PagosSeg={simples:function(){return ${o.sinLista ? "Promise.reject(new Error('x'))" : 'Promise.resolve(1)'}},simple:function(r){return ${!o.fuera && !o.sinLista}},cargarReportes:function(){},sello:function(){return ''}};
  function _r(o,s){s=s||200;return Promise.resolve({ok:s<400,status:s,json:function(){return Promise.resolve(JSON.parse(JSON.stringify(o)));}});}
  function sbFetch(p,x){_q.push(p);if(p.indexOf('rpc/avanzar')===0){var b=JSON.parse(x.body);if(b.p_obligacion_id===${o.fallaRpc || 0})return _r({message:'No permitido'},400);_rpc.push(b.p_accion+':'+b.p_obligacion_id);OBS.find(function(z){return z.id===b.p_obligacion_id}).estado='aprobada';return _r([]);}
  var m=p.match(/^obligaciones_pago.*&id=eq\\.(\\d+)/);if(m){var f=OBS.filter(function(z){return z.id===+m[1]});if(+m[1]===${o.cambia || 0}){f=[Object.assign({},f[0],{monto_exigible:999})];}return _r(f);}
  if(p.indexOf('obligaciones_pago')===0)return _r(OBS);return _r([]);}
  function sbGetClientes(f){f([])}
  function getUsuario(){return {rol:'${o.master === false ? 'pagos' : 'master'}',esMaster:${o.master !== false},id:1};}function gIcon(){return '';}window._contadoorSesion={rol:'x'};</script>`;
  const html = html0.replace(/<script src="\.\.\/supabase\.js[^"]*"><\/script>/, () => mock).replace(/<script src="[^"]*"><\/script>/g, '');
  const w = new JSDOM(html, { runScripts: 'dangerously', url: 'https://gestoor.ejemplo.test/pagos/index.html' }).window as any;
  await new Promise((r) => setTimeout(r, 300)); return w;
}
const g = (w: any, i: string) => w.document.getElementById(i).textContent, filas = (w: any) => w.document.querySelectorAll('#tablaBody tbody tr').length, esp = () => new Promise((r) => setTimeout(r, 120));
let w = await pagina();
res('abre en «Por aprobar» con todos los procesos', g(w, 'tabla-titulo') === 'Por aprobar' && filas(w) === 8, g(w, 'tabla-titulo') + filas(w));
res('cuenta por proceso', ['todos', 'cotizaciones', 'f29', 'convenio', 'otros'].map((k) => g(w, 'ct-' + k)).join() === '8,3,1,2,2', ['todos', 'cotizaciones', 'f29', 'convenio', 'otros'].map((k) => g(w, 'ct-' + k)).join());
res('suma el monto por proceso', g(w, 'mt-cotizaciones') === '$309' && g(w, 'mt-f29') === '$1.000', g(w, 'mt-cotizaciones'));
for (const [k, n] of [['cotizaciones', 3], ['f29', 1], ['convenio', 2], ['otros', 2]] as [string, number][]) { w.setTipo(k); res('tarjeta ' + k + ' filtra', filas(w) === n && w.document.querySelectorAll('.proc.on').length === 1, filas(w)); }
w.setVista('rechazadas'); w.setTipo('f29'); res('rechazadas muestra el motivo', filas(w) === 1 && g(w, 'tablaBody').includes('Otro mes'));
res('cambiar de vista conserva la tarjeta elegida', w.document.querySelector('.proc.on').dataset.t === 'f29');
w.setTipo('todos'); w.setVista('proceso'); res('la cuota de convenio sin transferir no aparece', !g(w, 'tablaBody').includes('convenio 7') && filas(w) === 9, filas(w));
res('sin selección fuera de «Por aprobar»', !w.document.querySelector('.ck'));
w = await pagina(); w.setTipo('cotizaciones'); w.marcarTodos(true);
res('cotizaciones se aprueban sin comprobante', w.document.querySelectorAll('#tablaBody tbody .ck').length === 3 && g(w, 'lote-txt') === '3 pagos seleccionados · $309' && g(w, 'lote-ok') === '✓ Aprobar 3 por $309' && g(w, 'tablaBody').includes('Cuadrar con el banco'), g(w, 'lote-txt'));
res('encabezados y celdas calzan', w.document.querySelectorAll('#tablaBody th').length === w.document.querySelectorAll('#tablaBody tbody tr:first-child > td').length);
res('cotizaciones muestran a la analista de RR. HH. como responsable', w.respId({ tipo_obligacion: 'cotizaciones', responsable_usuario_id: 10, creado_por_usuario_id: 13 }) === 10 && w.respId({ tipo_obligacion: 'f29', responsable_usuario_id: 10, creado_por_usuario_id: 13 }) === 13);
w.marcar(6, false); w.aprobarLote(); await esp(); res('aprueba solo los seleccionados del proceso', w._rpc.join() === 'aprobar:1,aprobar:2' && w._cf.length === 1, w._rpc.join());
w = await pagina(); w.setTipo('convenio'); w.marcarTodos(true); res('un convenio sin comprobante sigue sin poder aprobarse', w.document.querySelectorAll('#tablaBody tbody .ck').length === 1 && w.document.querySelectorAll('#tablaBody .btn-ok[disabled]').length === 1);
w = await pagina(); w.marcar(1, true); w.setTipo('f29'); w.aprobarLote(); await esp(); res('cambiar de proceso borra la selección', w._rpc.length === 0);
w = await pagina(); w.marcar(1, true); w.document.getElementById('searchQ').value = 'f29'; w.renderTabla(); w.aprobarLote(); await esp(); res('lo que no se ve no se aprueba', w._rpc.length === 0, w._rpc.join());
w = await pagina({ cambia: 1 }); w.setTipo('cotizaciones'); w.marcarTodos(true); w.aprobarLote(); await esp(); res('si cambió el monto, ese no se aprueba y se avisa', w._rpc.join() === 'aprobar:2,aprobar:6' && w._al[0].includes('Aprobados: 2 de 3'), w._rpc.join() + w._al);
w = await pagina({ fallaRpc: 1 }); w.setTipo('cotizaciones'); w.marcarTodos(true); w.aprobarLote(); await esp(); res('si uno falla, sigue con el resto y avisa', w._rpc.join() === 'aprobar:2,aprobar:6' && w._al[0].includes('No permitido'), w._al);
w = await pagina({ confirma: false }); w.marcarTodos(true); w.aprobarLote(); await esp(); res('cancelar no aprueba nada', w._rpc.length === 0);
w = await pagina(); w.marcarTodos(true); w.aprobarLote(); w.aprobarLote(); await esp(); res('doble clic no duplica', w._rpc.length === 7 && new Set(w._rpc).size === 7, w._rpc.join());
w = await pagina({ master: false }); w.marcarTodos(true); w.aprobarLote(); await esp(); res('quien no es Master no selecciona ni aprueba', !w.document.querySelector('.ck') && w._rpc.length === 0 && !g(w, 'tablaBody').includes('✓ Aprobar'));
// Barra de selección (30-12): siempre visible si hay algo que aprobar, con la suma en vivo y por proceso.
w = await pagina({ fuera: true }); res('la barra aparece antes de marcar, con el botón apagado', w.document.getElementById('lote').classList.contains('on') && w.document.getElementById('lote-ok').disabled && g(w, 'lote-todos') === 'Seleccionar todos (6)' && g(w, 'lote-txt').includes('2 sin comprobante'), g(w, 'lote-todos') + g(w, 'lote-txt'));
w.setTipo('cotizaciones'); w.document.getElementById('lote-todos').click(); res('«Seleccionar todos» toma solo ese proceso y suma', g(w, 'lote-ok') === '✓ Aprobar 2 por $300', g(w, 'lote-ok')); w.marcar(2, false); res('al quitar uno la suma baja', g(w, 'lote-ok') === '✓ Aprobar 1 por $100', g(w, 'lote-ok'));
w.limpiarLote(); res('quitar selección vuelve a cero', w.document.getElementById('lote-ok').disabled); w.setVista('rechazadas'); res('la barra no aparece en otras vistas', !w.document.getElementById('lote').classList.contains('on'));
w = await pagina({ master: false }); res('la barra no aparece para quien no aprueba', !w.document.getElementById('lote').classList.contains('on'));
// ALCANCE (R3): fuera de la lista, o sin poder leerla, las cotizaciones exigen comprobante como siempre.
for (const [n, x] of [['fuera de la lista', { fuera: true }], ['lista ilegible', { sinLista: true }]] as [string, any][]) { w = await pagina(x); w.setTipo('cotizaciones'); w.marcarTodos(true);
  res('AL ' + n + ': sin comprobante no se aprueba', w.document.querySelectorAll('#tablaBody tbody .ck').length === 2 && w.document.querySelectorAll('#tablaBody .btn-ok[disabled]').length === 1 && !g(w, 'tablaBody').includes('Cuadrar con el banco')); res('AL ' + n + ': responsable como antes', w.respId({ tipo_obligacion: 'cotizaciones', responsable_usuario_id: 10, creado_por_usuario_id: 13 }) === 13); }
console.log(mal ? 'FALLAS ' + mal : 'TODO OK'); Deno.exit(mal ? 1 : 0);
