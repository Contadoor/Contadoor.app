// SII-PET (29-11) · prueba LOCAL en jsdom con sbFetch simulado (no toca Supabase). Datos FICTICIOS.
// 1) Menú «Trámites SII» y número de avisos en el menú (sii.peticion_* → Trámites SII; sii.carta_nueva sigue en Clientes).
// 2) Tarjeta de la ficha del cliente (clientes/sii-tramites-ficha.js): pinta, escapa, «Marcar atendida» llama a la RPC correcta, PGRST202 no rompe.
// 3) Página sii-tramites/ en modo demo: lista, semáforo, filtro por cliente (?cliente=), detalle con texto y marcar atendida.
// Uso: deno run --allow-read --allow-env --allow-sys --allow-net=registry.npmjs.org pruebas/sii_tramites_test.ts
import { JSDOM } from 'npm:jsdom@24.1.0';
const RAIZ = new URL('../', import.meta.url);
const leer = (p: string) => Deno.readTextFileSync(new URL(p, RAIZ));
let ok = 0, mal = 0;
const res = (n: string, b: boolean, d: unknown = '') => { if (b) { ok++; console.log('OK  ', n); } else { mal++; console.log('MAL ', n, JSON.stringify(d)); } };
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));
const MENU = leer('assets/gestoor-menu.js'), NOTIF = leer('notifications.js');

// ── 1. Menú y números por módulo ──
{
  const dom = new JSDOM('<!doctype html><html><head></head><body class="g-shell"><div class="layout"><aside class="sidebar" data-gestoor-activo="clientes"></aside><div class="topbar"><h1 class="tb-title">X</h1></div></div></body></html>', {
    runScripts: 'dangerously', url: 'https://gestoor.contadoor.cl/clientes/index.html', pretendToBeVisual: true,
    beforeParse(w: any) {
      w._sbAuthReady = true;
      w.sbFetch = (path: string) => {
        const fn = path.replace('rpc/', '');
        if (fn === 'mis_alertas') return Promise.resolve(new Response(JSON.stringify([
          { id: 1, tipo: 'accion_requerida', modulo: 'contable', evento: 'sii.peticion_antecedentes', prioridad: 'alta', titulo: '📑 El SII pide antecedentes: Empresa Demo', estado: 'pendiente', accion_url: '/sii-tramites/index.html?cliente=7', created_at: new Date().toISOString(), leida_at: null },
          { id: 2, tipo: 'info', modulo: 'contable', evento: 'sii.peticion_cerrada', prioridad: 'media', titulo: '✅ El SII cerró una petición: Empresa Demo', estado: 'pendiente', accion_url: '/sii-tramites/index.html?cliente=7', created_at: new Date().toISOString(), leida_at: null },
          { id: 3, tipo: 'accion_requerida', modulo: 'contable', evento: 'sii.carta_nueva', prioridad: 'alta', titulo: '📬 Carta del SII: Empresa Demo', estado: 'pendiente', accion_url: '/clientes/index.html?abrir=7', created_at: new Date().toISOString(), leida_at: null },
        ]), { status: 200 }));
        return Promise.resolve(new Response('{"message":"x"}', { status: 404 }));
      };
    } });
  const w: any = dom.window, d = w.document;
  const m = d.createElement('script'); m.textContent = MENU; d.body.appendChild(m);
  const s = d.createElement('script'); s.textContent = NOTIF; d.body.appendChild(s);
  await espera(80);
  const item = [...d.querySelectorAll('.sidebar a.sb-item')].find((a: any) => /Trámites SII/.test(a.textContent)) as any;
  res('1.1 menú: «Trámites SII» en Operación mensual → ../sii-tramites/index.html', !!item && item.getAttribute('href') === '../sii-tramites/index.html');
  res('1.2 ícono con color (svg de línea) en la entrada', !!item && !!item.querySelector('svg.g-ic'));
  const badge = (re: RegExp) => { const a = [...d.querySelectorAll('.sidebar a.sb-item')].find((x: any) => re.test(x.textContent)) as any; const b = a && a.querySelector('.sb-badge'); return b ? b.textContent : ''; };
  res('1.3 los 2 avisos de peticiones cuentan en «Trámites SII»', badge(/Trámites SII/) === '2', badge(/Trámites SII/));
  res('1.4 sii.carta_nueva sigue contando en «Clientes»', badge(/^Clientes/) === '1', badge(/^Clientes/));
  dom.window.close();
}

// ── 2. Tarjeta de la ficha ──
const FICHA = leer('clientes/sii-tramites-ficha.js');
const hoy = new Date().toISOString().slice(0, 10);
const LISTA = () => ({ ok: true, vista: 'vigentes', items: [
  { tipo: 'solicitud', clave: '33333333', titulo: 'Solicitud N° 33333333', tramite: '<img src=x onerror=alert(1)>Verificación', numero: '33333333', estado: 'requiere_antecedentes', semaforo: 'rojo',
    fecha: hoy, fecha_ingreso: hoy, fecha_limite: hoy, puede_marcar: true, cartas: [{ id: '9006', paso: 'antecedentes', fecha: hoy, titulo: 'SOLICITUD…' }], cliente: { id: 7 } },
  { tipo: 'peticion', clave: '11111111111', titulo: 'Petición administrativa N° 11111111111', tramite: 'Devoluciones de IVA', numero: '11111111111', estado: 'admitida', semaforo: 'ambar',
    fecha: hoy, fecha_ingreso: hoy, plazo_sii: '2 meses', plazo_sii_fecha: hoy, puede_marcar: false, cartas: [{ id: '1', paso: 'recibida' }, { id: '2', paso: 'admitida' }], cliente: { id: 7 } }],
  totales: { rojo: 1, ambar: 1, verde: 0, gris: 0 }, historial_n: 4 });
async function ficha(modo: string) {
  const llamadas: any[] = [];
  const dom = new JSDOM('<!doctype html><html><body><div id="det-sit"></div></body></html>', { runScripts: 'dangerously', url: 'https://gestoor.contadoor.cl/clientes/index.html', pretendToBeVisual: true,
    beforeParse(w: any) {
      w.toast = () => {};
      w.sbFetch = (path: string, opts: any) => {
        const fn = path.replace('rpc/', ''), b = JSON.parse(opts && opts.body || '{}'); llamadas.push({ fn, b });
        if (modo === 'no_instalada') return Promise.resolve(new Response('{"code":"PGRST202","message":"no existe"}', { status: 404 }));
        if (fn === 'sii_tramites_lista') return Promise.resolve(new Response(JSON.stringify(LISTA()), { status: 200 }));
        if (fn === 'sii_tramite_detalle') return Promise.resolve(new Response(JSON.stringify({ ok: true, cartas: [{ paso: 'antecedentes', fecha: hoy, texto: 'Texto <b>de la carta</b>' }] }), { status: 200 }));
        if (fn === 'sii_seguimiento_marcar') return Promise.resolve(new Response(JSON.stringify({ ok: true, estado: 'atendida' }), { status: 200 }));
        return Promise.resolve(new Response('{}', { status: 400 }));
      };
    } });
  const w: any = dom.window, d = w.document;
  const s = d.createElement('script'); s.textContent = FICHA; d.body.appendChild(s);
  w.GestoorSiiTram.montar(d.getElementById('det-sit'), 7); await espera(30);
  return { dom, w, d, llamadas };
}
{
  let f = await ficha('ok');
  const box = f.d.getElementById('det-sit');
  res('2.1 pide la lista vigente DEL cliente', f.llamadas[0].fn === 'sii_tramites_lista' && f.llamadas[0].b.p_cliente === 7 && f.llamadas[0].b.p_vista === 'vigentes');
  res('2.2 pinta 2 ítems con semáforo (rojo y ámbar) y totales', box.querySelectorAll('.sit-lista > li.rojo').length === 1 && box.querySelectorAll('.sit-lista > li.ambar').length === 1 && /Urgente: 1/.test(box.textContent));
  res('2.3 todo escapado (textContent): no se crea <img> desde el servidor', !box.querySelector('img') && /<img src=x/.test(box.textContent));
  res('2.4 «Marcar atendida» solo donde puede_marcar', box.querySelectorAll('.sit-btn.ok').length === 1);
  res('2.5 enlace a la página global filtrada por el cliente + historial', !!box.querySelector('a[href="../sii-tramites/index.html?cliente=7"]') && /Historial .*: 4/.test(box.textContent));
  res('2.6 antecedentes: «Responder antes del …» y «vence HOY»', /Responder antes del .* vence HOY/.test(box.textContent));
  (box.querySelector('.sit-lista > li.rojo .sit-btn') as any).click(); await espera(20);
  res('2.7 «Ver texto» trae el detalle y lo muestra como texto', f.llamadas.some((x) => x.fn === 'sii_tramite_detalle' && x.b.p_tipo === 'solicitud' && x.b.p_clave === '33333333') && /Texto <b>de la carta<\/b>/.test(box.querySelector('.sit-texto').textContent) && !box.querySelector('.sit-texto b'));
  (box.querySelector('.sit-btn.ok') as any).click(); await espera(5);
  const ta = box.querySelector('.sit-form textarea') as any; ta.value = '  Se subió el contrato  ';
  (box.querySelector('.sit-form .sit-btn.ok') as any).click(); await espera(30);
  const m = f.llamadas.find((x) => x.fn === 'sii_seguimiento_marcar');
  res('2.8 confirmar llama a sii_seguimiento_marcar con cliente, tipo, clave, «atendida» y la nota', !!m && m.b.p_cliente === 7 && m.b.p_tipo === 'solicitud' && m.b.p_clave === '33333333' && m.b.p_accion === 'atendida' && m.b.p_nota === 'Se subió el contrato', m);
  res('2.9 después de marcar, vuelve a cargar la lista', f.llamadas.filter((x) => x.fn === 'sii_tramites_lista').length === 2);
  f.dom.window.close();
  f = await ficha('no_instalada');
  res('2.10 si la RPC no está instalada (PGRST202), la tarjeta no aparece y la ficha sigue', f.d.getElementById('det-sit').textContent === '');
  f.dom.window.close();
}

// ── 3. Página en modo demo ──
{
  const html = leer('sii-tramites/index.html').replace(/<script>if\(window\.SIT_DEMO\)document\.write[^\n]*\n/, '').replace(/<script>if\(!window\.SIT_DEMO\)[^\n]*\n/, '')
    .replace(/<script src="[^"]+"><\/script>/g, '').replace(/<link[^>]+>/g, '');
  const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'http://localhost:8857/sii-tramites/index.html?demo=1&cliente=202', pretendToBeVisual: true });
  const w: any = dom.window, d = w.document;
  for (const f of ['assets/gestoor-menu.js', 'assets/gestoor-cartera.js', 'sii-tramites/sii-tramites-demo.js', 'sii-tramites/sii-tramites.js']) {
    const s = d.createElement('script'); s.textContent = leer(f); d.body.appendChild(s);
  }
  await espera(500);
  const app = d.getElementById('gcApp');
  res('3.1 demo: carga y muestra el aviso de cliente filtrado (?cliente=202)', /Mostrando solo/.test(app.textContent) && /Taller Ruedas del Sur/.test(app.textContent));
  res('3.2 solo ítems de ese cliente (2) con semáforo', app.querySelectorAll('.st-item').length === 2 && app.querySelectorAll('.st-item.verde').length === 1, app.querySelectorAll('.st-item').length);
  res('3.3 línea de tiempo de la petición: Recibida → Admitida → Cerrada', /Recibida.*Admitida.*Cerrada/.test(app.querySelector('.st-item.verde .st-linea').textContent));
  res('3.4 sin atributos style= en lo que pinta la página (CSP)', !app.querySelector('[style]'));
  (app.querySelector('[data-act="quitar-cliente"]') as any).click(); await espera(20);
  res('3.5 «Ver todos los clientes» quita el filtro', app.querySelectorAll('.st-item').length > 2);
  res('3.6 orden: lo rojo primero', app.querySelector('.st-item').classList.contains('rojo'));
  (app.querySelector('.st-item.rojo [data-act="ver"]') as any).click(); await espera(400);
  res('3.7 detalle: muestra el texto de la carta', /necesita que corrija su formulario/.test(d.getElementById('gcDetCuerpo').textContent));
  const antes = app.querySelectorAll('.st-item').length;
  (app.querySelector('.st-item.rojo [data-act="marcar"]') as any).click(); await espera(20);
  (d.querySelector('.gc-modal [data-m="si"]') as any).click(); await espera(700);
  res('3.8 marcar atendida: sale de lo vigente', d.getElementById('gcApp').querySelectorAll('.st-item').length === antes - 1, [antes, d.getElementById('gcApp').querySelectorAll('.st-item').length]);
  dom.window.close();
}

console.log(`\n${ok}/${ok + mal} OK`);
if (mal) Deno.exit(1);
