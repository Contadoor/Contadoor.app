// CONV-PAGO-1 · Pagar y registrar una cuota desde Convenios · prueba LOCAL en jsdom, base simulada, datos 100 % ficticios.
// Uso: deno run -A pruebas/convenios_pagar_test.ts
import { JSDOM } from 'npm:jsdom@24.1.0';
const RAIZ = new URL('../', import.meta.url);
const leer = (p: string) => Deno.readTextFileSync(new URL(p, RAIZ));
const espera = (ms = 120) => new Promise((r) => setTimeout(r, ms));
let total = 0, fallas = 0;
const res = (n: string, ok: boolean, det: unknown = '') => { total++; console.log((ok ? 'OK   ' : 'MAL  ') + n + (ok ? '' : ' · ' + String(det))); if (!ok) fallas++; };
type Any = Record<string, any>;
const q = (n: number, f: string, x: Any = {}) => ({ numero: n, vencimiento: f, monto: 250000, esUltima: false, estado: 'pendiente', pago: null, contab: null, capital_plan: 200000, interes_plan: 50000, ...x });
const CONV = { id: 900, version: 3, cliente_rut: '76111111-6', cliente_nombre: 'Panadería Ficticia SpA', tipo: 'TGR', n_convenio: 'C-1', concepto: 'IVA', periodo_deuda: '2025', monto_total: 750000, monto_cuota: 250000, n_cuotas: 3,
  estado: 'activo', deuda_capital: 600000, pie: { numero: 0, esPie: true, vencimiento: '2026-12-31', monto: 100000, capital_plan: 0, interes_plan: 100000, estado: 'pendiente', pago: null, contab: null },
  cuotas_detalle: [q(1, '2026-12-30'), q(2, '2027-01-30'), q(3, '2027-02-28')] };
async function pagina(obs: Any[], usuario: Any, falla = '', directo = false) {
  const libs = ['assets/convenio-pago.js', 'assets/convenio-pasos.js'].map((p) => '<script>' + leer(p) + '</script>').join('');
  const mock = `<script>
    var CONV=${JSON.stringify(CONV)}, OBS=${JSON.stringify(obs)}, FALLA=${JSON.stringify(falla)}; window._w=[];
    function _r(o,s){s=s||200;return Promise.resolve({ok:s<400,status:s,json:function(){return Promise.resolve(JSON.parse(JSON.stringify(o)));},text:function(){return Promise.resolve(JSON.stringify(o));}});}
    var T={iniciar_ejecucion:['conciliada','en_ejecucion'],corregir:['rechazada','en_ejecucion'],enviar_aprobacion:['en_ejecucion','pendiente_aprobacion'],finalizar:['aprobada','finalizada']};
    function sbFetch(p,op){
      var b=op&&op.body?JSON.parse(op.body):null;
      if(p.indexOf('convenios?select')===0)return _r([CONV]);
      if(p.indexOf('clientes?select=rut&modalidad_pago=eq.directo')===0)return FALLA==='directos'?_r({message:'x'},500):_r(${JSON.stringify(directo)}?[{rut:CONV.cliente_rut}]:[]);
      if(p.indexOf('usuarios_sistema')===0)return _r([{id:5,nombre:'Analista Ficticia'}]);
      if(p.indexOf('obligaciones_pago?')===0){var m=/&id=eq\\.(\\d+)/.exec(p);return _r(m?OBS.filter(function(o){return o.id===+m[1];}):OBS);}
      if(p.indexOf('rpc/avanzar')===0){_w.push(b.p_accion);var o=OBS.find(function(x){return x.id===b.p_obligacion_id;});
        if(FALLA===b.p_accion)return _r({message:'Error simulado'},400);
        if(T[b.p_accion][0]!==o.estado)return _r({message:'estado'},400);o.estado=T[b.p_accion][1];
        if(o.estado==='finalizada'){var c=o.convenio_cuota===0?CONV.pie:CONV.cuotas_detalle.find(function(x){return x.numero===o.convenio_cuota;});c.estado='pagada';c.pago={fecha:'2026-12-28',monto:c.monto,capital:c.capital_plan,interes:c.interes_plan,recargo:0,origen:'pagos',obligacion_id:o.id,quien:'Pagos'};}
        return _r([{ok:1}]);}
      if(op&&op.method==='PATCH'){_w.push('PATCH');CONV=Object.assign({},CONV,b);return _r([CONV]);}
      return _r([]);
    }
    function gComprobanteSubir(id){_w.push('subir');if(FALLA==='subir')return Promise.reject(new Error('sin red'));var o=OBS.find(function(x){return x.id===id;});o.comprobante_path=id+'/x.pdf';if(FALLA==='cambia')o.estado='anulada';return Promise.resolve(id+'/x.pdf');}
    function getUsuario(){return ${JSON.stringify(usuario)};} function gestoorMiUsuarioSistemaId(){return ${usuario.id};} function gIcon(){return '';}
    localStorage.setItem('clientes_bd','[]');</script>`;
  const html = leer('convenios/index.html')
    .replace(/<script src="\.\.\/supabase\.js"><\/script>/, () => mock).replace(/<script src="\.\.\/assets\/comprobantes\.js"><\/script>/, () => libs)
    .replace(/<script src="\.\.\/assets\/convenio-pa[^"]*"><\/script>/g, '').replace(/<script src="https:\/\/cdnjs[^"]*"><\/script>/, '')
    .replace(/<script src="\.\.\/(assets\/gestoor-menu|notifications|assets\/buscador-cliente|auth)\.js[^"]*"><\/script>/g, '');
  const w = new JSDOM(html, { runScripts: 'dangerously', url: 'https://gestoor.ejemplo.test/convenios/index.html', pretendToBeVisual: true }).window as unknown as Any;
  w._al = []; w.alert = (m: string) => w._al.push(m); w.confirm = () => true;
  await espera(250);
  const $ = (i: string) => w.document.getElementById(i);
  const archivo = () => Object.defineProperty($('pg-file'), 'files', { value: [new w.File(['x'], 'c.pdf', { type: 'application/pdf' })], configurable: true });
  return { w, $, archivo };
}
const ob = (estado: string, x: Any = {}) => ({ id: 94, tipo_obligacion: 'convenio', convenio_id: 900, convenio_cuota: 1, estado, monto_exigible: 250000, monto_conciliado: 250000, creado_por_usuario_id: 5, comprobante_path: null, motivo_rechazo: null, ...x });
const ANA = { id: 5, nombre: 'Analista Ficticia', rol: 'contable' }, OTRA = { id: 6, nombre: 'Otra', rol: 'contable' }, JEFE = { id: 1, nombre: 'Jefe', rol: 'master', esMaster: true };
const activo = (p: Any, id: string) => p.$(id).classList.contains('on');

{ const p = await pagina([ob('conciliada')], ANA);
  res('la cuota transferida aparece con «Pagar» y sin enlace a Pagos', /Transferencia recibida, listas para pagar: 1/.test(p.$('pasosConv').textContent) && !!p.$('pasosConv').querySelector('button.btn-p') && !/reportes-pagos/.test(p.$('pasosConv').innerHTML));
  p.w.abrirPagar(900, 0); res('abre la ventana con cuota y monto', activo(p, 'modalPagar') && /cuota 2 de 4/.test(p.$('pg-tit').textContent) && /250/.test(p.$('pg-monto').textContent), p.$('pg-tit').textContent);
  p.w.enviarPago(); await espera(); res('sin comprobante no escribe', p.w._w.length === 0 && /comprobante/.test(p.$('pg-err').textContent));
  p.archivo(); p.w.enviarPago(); await espera(); res('sin confirmar no escribe', p.w._w.length === 0 && /confirmación/.test(p.$('pg-err').textContent));
  p.$('pg-conf').checked = true; p.w.enviarPago(); p.w.enviarPago(); await espera(300);
  res('doble clic: una sola secuencia', p.w._w.join() === 'iniciar_ejecucion,subir,enviar_aprobacion', p.w._w.join());
  res('se cierra y sale de «listas para pagar»', !activo(p, 'modalPagar') && /listas para pagar: 0/.test(p.$('pasosConv').textContent)); }
{ const p = await pagina([ob('conciliada')], ANA, 'subir');
  p.w.abrirPagar(900, 0); p.archivo(); p.$('pg-conf').checked = true; p.w.enviarPago(); await espera(300);
  res('falla la subida: queda abierta, avisa y no envía', activo(p, 'modalPagar') && /aún NO se envió/.test(p.$('pg-err').textContent) && p.w._w.join() === 'iniciar_ejecucion,subir', p.w._w.join());
  p.w.FALLA = ''; p.archivo(); p.w.enviarPago(); await espera(300);
  res('al repetir retoma sin registrar dos veces', p.w._w.join() === 'iniciar_ejecucion,subir,subir,enviar_aprobacion' && !activo(p, 'modalPagar'), p.w._w.join()); }
{ const p = await pagina([ob('rechazada', { motivo_rechazo: 'Comprobante <b>borroso</b>' })], ANA); p.w.abrirPagar(900, 0);
  res('rechazada: muestra el motivo como texto', /borroso/.test(p.$('pg-rech').textContent) && !p.$('pg-rech').querySelector('b')); }
{ const p = await pagina([ob('conciliada')], OTRA);
  res('otra analista: ve a quién le toca, sin botón', /Le toca a Analista Ficticia/.test(p.$('pasosConv').textContent) && !p.$('pasosConv').querySelector('button.btn-p')); }
{ const p = await pagina([ob('pendiente_aprobacion')], JEFE); p.w.toggleExpand(900);
  res('Master con cuota por aprobar: enlace a Aprobaciones', /\.\.\/pagos\/index\.html/.test(p.$('listaConvenios').innerHTML)); }
{ const p = await pagina([ob('aprobada', { comprobante_path: 'x' })], ANA);
  res('aprobada: recuadro «listas para registrar»', /Aprobadas, listas para registrar: 1/.test(p.$('pasosConv').textContent));
  p.w.registrarPagoCuota(900, 0); await espera(300);
  res('registra y abre el asiento cuadrado', p.w._w.join() === 'finalizar' && activo(p, 'modalAsiento') && !p.$('btn-asiento-ok').disabled, p.w._w.join() + p.w._al.join());
  p.w.confirmarAsiento(); await espera(300);
  res('confirmar el asiento la deja contabilizada', p.w._w.join() === 'finalizar,PATCH' && !!p.w.CONV.cuotas_detalle[0].contab && !activo(p, 'modalAsiento'), p.w._w.join()); }
{ const p = await pagina([ob('conciliada', { convenio_cuota: 0, monto_exigible: 100000 })], ANA);
  res('el pie transferido también aparece', /pie inicial/.test(p.$('pasosConv').textContent));
  p.w.abrirPagar(900, -1); p.archivo(); p.$('pg-conf').checked = true; p.w.enviarPago(); await espera(300);
  res('el pie sigue el mismo flujo', /pie/.test(p.$('pg-tit').textContent) && p.w._w.join() === 'iniciar_ejecucion,subir,enviar_aprobacion', p.w._w.join());
  p.w.toggleExpand(900); res('con pago en curso no se ofrece el «Pagar» manual en el pie', !/abrirPagarCuota\(900,-1\)/.test(p.$('listaConvenios').innerHTML)); }
{ const p = await pagina([ob('conciliada')], ANA, 'cambia'); p.w.abrirPagar(900, 0); p.archivo(); p.$('pg-conf').checked = true; p.w.enviarPago(); await espera(300);
  res('cambia durante la subida: se detiene, no envía y avisa', p.w._w.join() === 'iniciar_ejecucion,subir' && /cambió de estado/.test(p.$('pg-err').textContent + p.w._al.join()), p.w._w.join() + p.w._al.join()); }
{ const a = await pagina([], ANA), j = await pagina([], JEFE); a.w.toggleExpand(900); j.w.toggleExpand(900);
  const ha = a.$('listaConvenios').innerHTML, hj = j.$('listaConvenios').innerHTML;
  res('2027: la analista no tiene el «Pagar» manual; el Master sí', !/abrirPagarCuota\(900,1\)/.test(ha) && /abrirPagarCuota\(900,1\)/.test(hj));
  a.w.abrirPagarCuota(900, 1); res('ni llamándolo directo', a.w._al.some((x: string) => /con aprobación/.test(x)) && !activo(a, 'modalCuota'));
  res('2026: la analista sí puede regularizar a mano', /abrirPagarCuota\(900,0\)/.test(ha));
  res('el Master puede iniciar el pie; la analista no', /crearCuotaEnPagos\(900,0\)/.test(hj) && !/crearCuotaEnPagos/.test(ha)); }
{ let mal = ''; for (const [u, o] of [[ANA, []], [JEFE, []], [ANA, [ob('conciliada')]], [ANA, [ob('aprobada', { convenio_cuota: 0, monto_exigible: 100000 })]]] as Any[]) {
    const p = await pagina(o, u); for (const f of ['renderCalendario', 'renderKPI', 'renderStats']) try { p.w[f](); } catch (e) { mal += f + ': ' + (e as Error).message + ' '; }
    if (o.length && o[0].convenio_cuota === 1 && !/Pago en curso/.test(p.$('kpiContent').innerHTML)) mal += 'KPI sin «Pago en curso» '; }
  res('Calendario e Indicadores abren con y sin pagos en curso', !mal, mal); }
// CONV-DIRECTO-1: el cliente paga directo (según su ficha)
{ const p = await pagina([], ANA, '', true); p.w.toggleExpand(900); const h = p.$('listaConvenios');
  res('paga directo: las 4 cuotas (también 2027) se registran aquí', h.querySelectorAll('button[onclick*="abrirPagarCuota"]').length === 4 && /Registrar pago/.test(h.textContent), h.querySelectorAll('button[onclick*="abrirPagarCuota"]').length);
  res('paga directo: sin pasos de transferencia ni «Espera transferencia»', !h.querySelector('.cvp-tr') && !/Espera transferencia/.test(h.textContent));
  p.w.abrirPagarCuota(900, 1); res('paga directo: abre el registro de una cuota de 2027', activo(p, 'modalCuota') && p.w._al.length === 0, p.w._al.join());
  p.$('c-comp').value = 'TGR-1'; p.w.confirmarPago(); await espera(300);
  res('paga directo: guarda el pago, sin pasar por Pagos', p.w._w.join() === 'PATCH' && p.w.CONV.cuotas_detalle[1].estado === 'pagada', p.w._w.join() + p.w._al.join());
  p.w.setView('calendario'); res('calendario: grupo «Las paga el cliente»', /Las paga el cliente/.test(p.$('calPasos').textContent), p.$('calPasos').textContent); }
{ const p = await pagina([ob('conciliada')], ANA, '', true); p.w.toggleExpand(900);
  res('paga directo con dinero ya conciliado: esa cuota sigue su flujo', /listas para pagar: 1/.test(p.$('pasosConv').textContent) && p.$('listaConvenios').querySelectorAll('.cvp-tr').length === 1); }
{ const p = await pagina([], JEFE, '', true); p.w.toggleExpand(900);
  res('paga directo: el Master no ve «Iniciar cobro y pago»', !/Iniciar cobro/.test(p.$('listaConvenios').textContent)); }
for (const f of ['', 'directos']) { const p = await pagina([], ANA, f, f !== ''); p.w.toggleExpand(900);
  res(f ? 'si no se puede leer la ficha: se mantiene la regla normal' : 'cliente normal: 2027 sigue esperando transferencia', p.$('listaConvenios').querySelectorAll('button[onclick*="abrirPagarCuota"]').length === 2 && /Espera transferencia/.test(p.$('listaConvenios').textContent)); }
console.log(`\n${total - fallas} de ${total} correctas`); Deno.exit(fallas ? 1 : 0);
