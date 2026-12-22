// PEND-ANT-1 · pendientes de meses anteriores en el reporte. Prueba LOCAL (sin Supabase, datos ficticios).
// Uso: deno run --allow-read --allow-env --allow-sys --allow-net=registry.npmjs.org pruebas/pendientes_anteriores_test.ts
import { JSDOM } from 'npm:jsdom@24.1.0';
const RAIZ = new URL('../', import.meta.url); const leer = (p: string) => Deno.readTextFileSync(new URL(p, RAIZ));
const repJs = leer('reporte-email.js'), paJs = leer('panel-de-control/pendientes-anteriores.js'), panel = leer('panel-de-control/index.html');
let total = 0, fallas = 0; const res = (n: string, ok: boolean) => { total++; console.log((ok ? 'OK   ' : 'MAL  ') + n); if (!ok) fallas++; };
const espera = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const dom = () => { const d = new JSDOM('<!DOCTYPE html><body><div id="c"></div></body>', { runScripts: 'outside-only', url: 'https://gestoor.ejemplo.test/' }); const w: any = d.window; w.eval(repJs); w.eval(paJs); return w; };
const RESP = { version: 'PEND-ANT-1', periodo: '2026-11', previred: 'sin_datos', en_revision: 1, items: [
  { obligacion_id: 1, tipo: 'f29', periodo: '2026-09', monto: 60000, vencimiento: '2026-10-20' },
  { obligacion_id: 2, tipo: 'cotizaciones', periodo: '2026-10', monto: 150000, vencimiento: '2026-11-13' }] };

// ── 1) Render: las tarjetas «atrasado» no rompen ninguna plantilla y entran al total ──
for (const [plan, nombre] of [['asesoria', 'completo'], ['cumplimiento', 'Cumplimiento']]) {
  const w = dom(); const PA = w.GestoorPendAnt; const per = w.GestoorReporte.persona('Persona Ficticia', 'Asesora', 'a@ejemplo.test');
  const at = PA.aAtrasos(PA.conciliar([], PA.normalizar(RESP).items));
  const items = [{ tipo: 'imp', titulo: 'Impuestos del mes (F29)', detalle: '', monto: 100000, paga: 'cliente', vence: 'Vence 20 dic', donde: 'sii.cl' }].concat(PA.itemsReporte(at, 'cliente'));
  const d = { periodo: 'Noviembre 2026', contacto: 'X', empresa: 'Ficticia SpA', modalidad: 'cliente', plan, fechas: [], aviso: {}, items, historial: [], anexo: [], analista: per, asesores: [per] };
  let html = '', ok = true; try { html = w.GestoorReporte.render(d); } catch (e) { ok = false; console.log(e); }
  res(`Render ${nombre}: no se cae con pendientes anteriores`, ok);
  res(`Render ${nombre}: muestra «F29 atrasado · sep 2026» y «Cotizaciones atrasadas · oct 2026»`, /F29 atrasado · sep 2026/.test(html) && /Cotizaciones atrasadas · oct 2026/.test(html));
  res(`Render ${nombre}: total incluye los pendientes ($310.000)`, html.includes('$310.000'));
  res(`Render ${nombre}: en «Cómo pagar» dice «lo antes posible» (sin «antes del undefined»)`, /lo antes posible/.test(html) && !/undefined/.test(html));
}

// ── 2) UI: propone, la analista confirma, guarda lo marcado; fail-closed ──
async function montar(rpc: () => Promise<any>, reporte: any, guardar?: (a: any[]) => Promise<any>) {
  const w = dom(); const c = w.document.getElementById('c'); const guardados: any[] = []; let alGuardar: any = null;
  await w.GestoorPendAnt.montar(c, { reporte, rpc, guardar: guardar || ((a: any[]) => { guardados.push(a); return Promise.resolve(); }), alGuardar: (a: any) => { alGuardar = a; } });
  return { w, c, guardados, get alGuardar() { return alGuardar; } };
}
{ const t = await montar(() => Promise.resolve(RESP), { id: 7, atrasos: [] });
  const chk = t.c.querySelectorAll('input[type=checkbox]'), btn = t.c.querySelector('[data-pa="ok"]');
  res('UI: propone 2 pendientes marcados, «sin confirmar»', chk.length === 2 && chk[0].checked && /sin confirmar/.test(t.c.textContent));
  res('UI: avisa en revisión y Previred sin datos', /1 en revisión/.test(t.c.textContent) && /Previred aún no se lee/.test(t.c.textContent));
  res('UI: botón Confirmar activo (hay cambios)', !btn.disabled);
  chk[1].checked = false; chk[1].dispatchEvent(new t.w.Event('change')); btn.click(); await espera();
  res('UI: guarda solo lo marcado (F29 sep, con obligacion_id y fuente)', t.guardados.length === 1 && t.guardados[0].length === 1 && t.guardados[0][0].obligacion_id === 1 && t.guardados[0][0].fuente === 'PEND-ANT-1');
  res('UI: tras guardar refresca el reporte', Array.isArray(t.alGuardar)); }
{ const t = await montar(() => Promise.resolve(RESP), { id: 7, atrasos: [{ obligacion_id: 1, tipo: 'f29', periodo: '2026-09', monto: 60000 }, { obligacion_id: 2, tipo: 'cotizaciones', periodo: '2026-10', monto: 150000 }] });
  res('UI: sin cambios respecto de lo guardado → botón desactivado', t.c.querySelector('[data-pa="ok"]').disabled); }
{ const t = await montar(() => Promise.resolve({ ...RESP, items: [] }), { id: 7, atrasos: [{ obligacion_id: 9, tipo: 'f29', periodo: '2026-08', monto: 5000 }] });
  const chk = t.c.querySelectorAll('input[type=checkbox]');
  res('UI: guardado que ya no figura pendiente → desmarcado para quitarlo', chk.length === 1 && !chk[0].checked && /ya no figura pendiente/.test(t.c.textContent)); }
{ const t = await montar(() => Promise.resolve(RESP), { id: 7, atrasos: [], cierreVigente: { version: 1 } });
  res('UI: reporte publicado → solo lectura, sin botón', !t.c.querySelector('[data-pa="ok"]') && t.c.querySelector('input').disabled && /publicado/.test(t.c.textContent)); }
{ const t = await montar(() => Promise.reject(new Error('PGRST202')), { id: 7, atrasos: [{ obligacion_id: 1, monto: 5 }] });
  res('UI: RPC no instalada → aviso, sin propuestas, conserva lo confirmado', !t.c.querySelector('input') && /aún no está instalada/.test(t.c.textContent) && /lo ya confirmado \(1\)/.test(t.c.textContent)); }
{ const t = await montar(() => Promise.reject(new Error('SIN_PERMISO')), { id: 7, atrasos: [] });
  res('UI: sin permiso → texto claro', /Solo el Master o el analista contable/.test(t.c.textContent)); }
{ const t = await montar(() => Promise.resolve({ ...RESP, items: [{ ...RESP.items[0], monto: '60000' }] }), { id: 7, atrasos: [] });
  res('UI: monto en texto → no propone nada (fail-closed)', !t.c.querySelector('input') && /No se pudo consultar/.test(t.c.textContent)); }
{ const t = await montar(() => Promise.resolve(RESP), { id: 7, atrasos: [] }, () => Promise.reject(new Error('la base no confirmó el cambio')));
  t.c.querySelector('[data-pa="ok"]').click(); await espera();
  res('UI: si la base no confirma, error visible y no refresca', /No se guardó: la base no confirmó/.test(t.c.textContent) && t.alGuardar === null); }

// ── 3) Panel: integración estática ──
res('Panel: ya no existe el botón muerto addAtraso()', !/addAtraso\(/.test(panel));
// R6.1: tras el merge con REPORTE-ENVIO-1 (#287) la versión de reporte-email.js es la de #287 (≥ 2026121905).
res('Panel: carga pendientes-anteriores.js y sube versión de reporte-email.js', /pendientes-anteriores\.js\?v=2026121901/.test(panel) && Number((/reporte-email\.js\?v=(\d{10})/.exec(panel) || [])[1]) >= 2026121905);
res('Panel: guardado estricto (exactamente 1 fila) en atrasos + total_atrasos', /rows\.length!==1/.test(panel) && /atrasos:atrasos,total_atrasos:GestoorPendAnt\.total\(atrasos\)/.test(panel));
res('Panel: no toca n_con_atrasos (asistencia de trabajadores)', !/nConAtrasos[^\n]*GestoorPendAnt/.test(panel));
// R6.1: misma regla estricta (monto + reajuste + intereses, enteros ≥ 0): aquí GestoorPendAnt.total; con #287, _rpAtrasosTotal / bloque congelado.
res('Panel: el total usa la misma suma validada', /GestoorPendAnt\.total\(r\.atrasos\)/.test(panel) || /_rpAtrasosTotal\(r\.atrasos\)/.test(panel));
console.log(`\nRESULTADO: ${total - fallas} OK · ${fallas} MAL · total ${total}`); if (fallas) Deno.exit(1);
