// REPORTE-ENVIO-1 · prueba LOCAL del front del Panel (no toca Supabase; datos 100 % ficticios).
// Extrae del panel el motor de envío y lo corre con dependencias simuladas: JWT del usuario (nunca la clave anon como Bearer),
// sin cierre no llama a la Edge, reporte incompleto no se envía, PRUEBA/REAL, REPORTE_YA_ENVIADO → ofrece reenvío, masivo secuencial.
// Uso: deno run --allow-read pruebas/reporte_envio_test.ts
const RAIZ = new URL('../', import.meta.url);
const panel = Deno.readTextFileSync(new URL('panel-de-control/index.html', RAIZ));
const corte = (a: string, b: string) => { const i = panel.indexOf(a), j = panel.indexOf(b, i); if (i < 0 || j < 0) throw new Error('marcador: ' + a); return panel.slice(i, j); };
const motor = corte('// ── REPORTE-ENVIO-1 (19-12-2026)', 'function _rpToast(txt,ok){')
  + corte('function _rpConfirmarEnvio(r,tipo){', '// ═══════════════════════════════════════════════════════════\n// P1-B · PUENTE 12-NOV');
let total = 0, fallas = 0;
const res = (n: string, ok: boolean, det = '') => { total++; console.log((ok ? 'OK   ' : 'MAL  ') + n + (ok || !det ? '' : ' · ' + det)); if (!ok) fallas++; };
const espera = () => new Promise((r) => setTimeout(r, 30));
const HTML = '<table style="background:#17091A"><tr><td>' + 'Reporte ficticio. '.repeat(40) + '</td></tr></table>';

function entorno(respuestas: Array<{ status: number; body: any } | 'red'>, opc: { confirmar?: boolean[]; token?: string | null; datos?: any } = {}) {
  const llamadas: { url: string; headers: any; body: any }[] = []; const alertas: string[] = []; const toasts: string[] = []; const confirms: string[] = [];
  const conf = [...(opc.confirmar ?? [])];
  const reportes = [
    { id: 101, rut: '11.111.111-1', clienteNombre: 'Empresa Ficticia Uno SpA', periodo: '2026-11', cierreVigente: { version: 1 }, envioCorreo: null },
    { id: 102, rut: '22.222.222-2', clienteNombre: 'Empresa Ficticia Dos SpA', periodo: '2026-11', cierreVigente: null, envioCorreo: null },
    { id: 103, rut: '33.333.333-3', clienteNombre: 'Empresa Ficticia Tres SpA', periodo: '2026-11', cierreVigente: { version: 2 }, envioCorreo: { enviado_at: '2026-12-01T12:00:00Z' } },
    { id: 104, rut: '44.444.444-4', clienteNombre: 'Empresa Ficticia Cuatro SpA', periodo: '2026-11', cierreVigente: { version: 1 }, envioCorreo: null },
  ];
  const g: any = {
    window: {} as any, SB_URL: 'https://ficticio.supabase.test', SB_KEY: 'clave-anon-ficticia', _vistaId: '101',
    getReportes: () => reportes, formatPer: (p: string) => p, closeVista: () => {}, renderAll: () => {}, cargarReportesSupabase: (_p: string, cb: () => void) => cb(),
    _rpToast: (t: string) => toasts.push(t), alert: (t: string) => alertas.push(t), confirm: (t: string) => { confirms.push(t); return conf.length ? conf.shift() : true; },
    construirDatosReporte: () => Promise.resolve(opc.datos ?? { _completo: true, plan: 'asesoria' }),
    GestoorReporte: { plantilla: (p: string) => (p === 'asesoria' ? 'completa' : null), render: () => HTML },
    document: { querySelectorAll: () => [{ getAttribute: () => '101' }, { getAttribute: () => '102' }, { getAttribute: () => '103' }, { getAttribute: () => '104' }] },
    sbFetch: () => Promise.resolve(new Response('[]')),
    fetch: (url: string, o: any) => { llamadas.push({ url, headers: o.headers, body: JSON.parse(o.body) }); const x = respuestas.shift() ?? { status: 200, body: { estado: 'enviado', modo: 'PRUEBA', mensaje: 'PRUEBA: ok' } };
      if (x === 'red') return Promise.reject(new Error('fallo de red')); return Promise.resolve(new Response(JSON.stringify(x.body), { status: x.status })); },
  };
  g.window._gestoorAccessToken = opc.token === undefined ? 'jwt-ficticio' : opc.token;
  const fn = new Function(...Object.keys(g), motor + '\nreturn {enviarReporteCore, enviarEmail, enviarSeleccionados, _rpEnvioEstados};');
  return { api: fn(...Object.values(g)), llamadas, alertas, toasts, confirms, reportes };
}
const OKP = { status: 200, body: { estado: 'enviado', modo: 'PRUEBA', mensaje: 'PRUEBA: el reporte fue a info@contadoor.cl (no al cliente).' } };

{ const e = entorno([OKP]); const r = await e.api.enviarReporteCore(e.reportes[0], 'envio');
  res('Envío llama a /functions/v1/reporte-enviar', e.llamadas.length === 1 && e.llamadas[0].url.endsWith('/functions/v1/reporte-enviar'));
  res('Bearer = JWT del usuario (no la clave anon)', e.llamadas[0].headers.Authorization === 'Bearer jwt-ficticio');
  res('Cuerpo: reporte_id, tipo y html (sin destinatarios)', e.llamadas[0].body.reporte_id === 101 && e.llamadas[0].body.tipo === 'envio' && e.llamadas[0].body.html === HTML
    && !('destinatarios' in e.llamadas[0].body) && !('email' in e.llamadas[0].body));
  res('Respuesta PRUEBA se informa como prueba', r.ok === true && r.prueba === true && /PRUEBA/.test(r.mensaje)); }
{ const e = entorno([]); let err = ''; await e.api.enviarReporteCore(e.reportes[1], 'envio').catch((x: Error) => { err = x.message; });
  res('Sin cierre vigente: REPORTE_NO_PUBLICADO y NO llama a la Edge', /REPORTE_NO_PUBLICADO/.test(err) && e.llamadas.length === 0); }
{ const e = entorno([], { datos: { _completo: false, f29Estado: 'pendiente', f29Motivo: 'falta validar' } }); let err = '';
  await e.api.enviarReporteCore(e.reportes[0], 'envio').catch((x: Error) => { err = x.message; });
  res('Reporte incompleto (F29 pendiente): no se envía', /pendiente/.test(err) && e.llamadas.length === 0); }
{ const e = entorno([], { datos: { _completo: true, plan: 'raro' } }); let err = '';
  await e.api.enviarReporteCore(e.reportes[0], 'envio').catch((x: Error) => { err = x.message; });
  res('Plan sin plantilla: no se envía', /plantilla/.test(err) && e.llamadas.length === 0); }
{ const e = entorno([], { token: null }); const r = await e.api.enviarReporteCore(e.reportes[0], 'envio');
  res('Sin sesión: no llama a la Edge', r.ok === false && r.codigo === 'SIN_SESION' && e.llamadas.length === 0); }
{ const e = entorno(['red']); const r = await e.api.enviarReporteCore(e.reportes[0], 'envio');
  res('Red caída: incierto (no reenviar a ciegas)', r.incierto === true && /NO lo reenvíes/.test(r.mensaje)); }
{ const e = entorno([{ status: 409, body: { ok: false, codigo: 'REPORTE_YA_ENVIADO', mensaje: 'ya se envió' } }, OKP], { confirmar: [true, true] });
  await e.api.enviarEmail(); await espera();
  res('Confirmación antes de enviar: cliente, período y destino decidido por el servidor', /Empresa Ficticia Uno/.test(e.confirms[0]) && /2026-11/.test(e.confirms[0]) && /lo decide el servidor/.test(e.confirms[0]));
  res('REPORTE_YA_ENVIADO → ofrece reenvío y llama con tipo reenvio', e.confirms.length === 2 && /REENVIAR/i.test(e.confirms[1]) && e.llamadas[1]?.body.tipo === 'reenvio'); }
{ const e = entorno([], { confirmar: [false] }); await e.api.enviarEmail();
  res('Si no confirma, no envía', e.llamadas.length === 0); }
{ const e = entorno([OKP, { status: 502, body: { estado: 'error', modo: 'PRUEBA', mensaje: 'El correo NO salió (GRAPH_400).' } }]);
  e.api.enviarSeleccionados(); for (let i = 0; i < 10 && !e.alertas.length; i++) await espera();
  res('Masivo: solo publicados y no enviados (101, 104), en orden', e.llamadas.map((x) => x.body.reporte_id).join(',') === '101,104');
  res('Masivo: resumen con enviados, errores y aviso de PRUEBA', /Enviados: 1 de 2/.test(e.alertas[0] || '') && /GRAPH_400/.test(e.alertas[0] || '') && /MODO PRUEBA/.test(e.alertas[0] || '')); }
{ const e = entorno([{ status: 202, body: { estado: 'incierto', modo: 'REAL', mensaje: 'No sabemos si el correo salió' } }, OKP]);
  e.api.enviarSeleccionados(); for (let i = 0; i < 10 && !e.alertas.length; i++) await espera();
  res('Masivo: se detiene tras un incierto', e.llamadas.length === 1 && /DETUVO/.test(e.alertas[0] || '')); }
res('Botones de envío ya no dicen «Se activa con el servicio seguro de correos»', !/Se activa con el servicio seguro de correos/.test(panel));

console.log(`\n${total - fallas}/${total} OK`);
if (fallas) Deno.exit(1);
