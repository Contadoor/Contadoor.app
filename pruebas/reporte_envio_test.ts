// REPORTE-ENVIO-1 R3–R5 · prueba LOCAL del front del Panel (no toca Supabase; datos 100 % ficticios).
// Extrae del panel el motor de envío y lo corre con dependencias simuladas: JWT del usuario (nunca la clave anon como Bearer),
// sin cierre no llama a la Edge, se mandan identificadores + datos (sin HTML), éxito completo vs advertencia, ENVIO_INCIERTO = incierto,
// masivo secuencial que se detiene, «Envíos por resolver» del Master (conciliar ≠ reparar) y md5 de reporte-email.js fijado
// (copia versionada en el backend).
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
const OKC = (modo = 'PRUEBA') => ({ status: 200, body: { ok: true, aceptado: true, registrado: true, reporte_actualizado: modo === 'REAL', estado: 'enviado', modo, mensaje: modo + ': ok' } });

function entorno(respuestas: Array<{ status: number; body: any } | 'red'>, opc: { confirmar?: boolean[]; token?: string | null; datos?: any; master?: boolean; prompts?: (string | null)[]; vista?: string; rpc?: any } = {}) {
  const llamadas: { url: string; headers: any; body: any }[] = []; const alertas: string[] = []; const toasts: string[] = []; const confirms: string[] = [];
  const conf = [...(opc.confirmar ?? [])]; const prm = [...(opc.prompts ?? [])]; const rpcs: { url: string; body: any }[] = [];
  const reportes = [
    { id: 101, rut: '11.111.111-1', clienteNombre: 'Empresa Ficticia Uno SpA', periodo: '2026-11', cierreVigente: { version: 1 }, envioCorreo: null },
    { id: 102, rut: '22.222.222-2', clienteNombre: 'Empresa Ficticia Dos SpA', periodo: '2026-11', cierreVigente: null, envioCorreo: null },
    { id: 103, rut: '33.333.333-3', clienteNombre: 'Empresa Ficticia Tres SpA', periodo: '2026-11', cierreVigente: { version: 2 }, envioCorreo: { enviado_at: '2026-12-01T12:00:00Z' } },
    { id: 104, rut: '44.444.444-4', clienteNombre: 'Empresa Ficticia Cuatro SpA', periodo: '2026-11', cierreVigente: { version: 1 }, envioCorreo: null },
    { id: 105, rut: '55.555.555-5', clienteNombre: 'Empresa Ficticia Cinco SpA', periodo: '2026-11', cierreVigente: { version: 3 }, envioCorreo: { cierre_version: 3, por_conciliar: true, ultimo_id: 77, ultimo_at: '2026-12-01T12:00:00Z' } },
    { id: 106, rut: '66.666.666-6', clienteNombre: 'Empresa Ficticia Seis SpA', periodo: '2026-11', cierreVigente: { version: 1 }, envioCorreo: { cierre_version: 1, enviado_at: '2026-12-01T12:00:00Z', por_reparar: true } },
  ];
  const g: any = {
    window: {} as any, SB_URL: 'https://ficticio.supabase.test', SB_KEY: 'clave-anon-ficticia', _vistaId: opc.vista ?? '101',
    getReportes: () => reportes, formatPer: (p: string) => p, closeVista: () => {}, renderAll: () => {}, cargarReportesSupabase: (_p: string, cb: () => void) => cb(),
    _rpToast: (t: string) => toasts.push(t), alert: (t: string) => alertas.push(t), confirm: (t: string) => { confirms.push(t); return conf.length ? conf.shift() : true; },
    construirDatosReporte: () => Promise.resolve(opc.datos ?? { _completo: true, plan: 'asesoria', empresa: 'X', items: [{ tipo: 'imp', monto: 10, _fecha: new Date('2026-11-20T12:00:00Z') }] }),
    getUsuario: () => ({ esMaster: opc.master === true }), prompt: () => (prm.length ? prm.shift() : null),
    GestoorReporte: { plantilla: (p: string) => (p === 'asesoria' ? 'completa' : null), render: () => HTML },
    document: { querySelectorAll: () => ['101', '102', '103', '104', '105'].map((v) => ({ getAttribute: () => v })), getElementById: () => null },
    hesc: (x: string) => String(x), getPeriodoActivo: () => ({ periodo: '2026-11' }),
    sbFetch: (url: string, o: any) => { rpcs.push({ url, body: o && o.body ? JSON.parse(o.body) : null });
      const j = opc.rpc ?? (url.includes('conciliar') ? { ok: true, estado_reporte: true } : url.includes('reparar') ? { ok: true, reparacion: 'actualizado' } : []);
      return Promise.resolve(new Response(JSON.stringify(j))); },
    fetch: (url: string, o: any) => { llamadas.push({ url, headers: o.headers, body: JSON.parse(o.body) }); const x = respuestas.shift() ?? { status: 200, body: { estado: 'enviado', modo: 'PRUEBA', mensaje: 'PRUEBA: ok' } };
      if (x === 'red') return Promise.reject(new Error('fallo de red')); return Promise.resolve(new Response(JSON.stringify(x.body), { status: x.status })); },
  };
  g.window._gestoorAccessToken = opc.token === undefined ? 'jwt-ficticio' : opc.token;
  const fn = new Function(...Object.keys(g), motor + '\nreturn {enviarReporteCore, enviarEmail, enviarSeleccionados, _rpEnvioEstados, abrirEnviosPorResolver, _rpConciliarEnvio, _rpRepararEnvio, _rpLeerPendientes, _rpContarPendientes};');
  return { api: fn(...Object.values(g)), llamadas, alertas, toasts, confirms, reportes, rpcs, g };
}
const OKP = OKC('PRUEBA');

{ const e = entorno([OKP]); const r = await e.api.enviarReporteCore(e.reportes[0], 'envio');
  res('Envío llama a /functions/v1/reporte-enviar', e.llamadas.length === 1 && e.llamadas[0].url.endsWith('/functions/v1/reporte-enviar'));
  res('Bearer = JWT del usuario (no la clave anon)', e.llamadas[0].headers.Authorization === 'Bearer jwt-ficticio');
  const b = e.llamadas[0].body;
  res('Cuerpo: reporte_id, tipo, cierre_version y datos — SIN html ni destinatarios', b.reporte_id === 101 && b.tipo === 'envio' && b.cierre_version === 1
    && b.datos && b.datos.plan === 'asesoria' && !('html' in b) && !('destinatarios' in b) && !('email' in b));
  res('Fechas de los datos viajan como texto', b.datos.items[0]._fecha === '2026-11-20T12:00:00.000Z');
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
// Aceptado por Microsoft pero sin registro / reporte sin marcar: NUNCA verde
{ const e = entorno([{ status: 202, body: { ok: false, aceptado: true, registrado: false, incierto: true, estado: 'enviado', modo: 'REAL', discrepancia: 'RESULTADO_NO_REGISTRADO', mensaje: 'ATENCIÓN: Microsoft ACEPTÓ el correo…' } }]);
  const r = await e.api.enviarReporteCore(e.reportes[0], 'envio');
  res('Aceptado sin registro: no es ok, es aviso e incierto', r.ok === false && r.aviso === true && r.incierto === true); }
{ const e = entorno([{ status: 202, body: { ok: false, aceptado: true, registrado: true, reporte_actualizado: false, incierto: false, estado: 'enviado', modo: 'REAL', discrepancia: 'REPORTE_NO_ACTUALIZADO_CIERRE_NO_VIGENTE', mensaje: 'ATENCIÓN: …' } }]);
  await e.api.enviarEmail(); await espera();
  res('Reporte no marcado (cierre reabierto): alerta ⚠️, sin toast verde', e.alertas.length === 1 && /^⚠️/.test(e.alertas[0]) && !e.toasts.some((t) => /^✅/.test(t))); }
{ const e = entorno([{ status: 409, body: { ok: false, codigo: 'ENVIO_INCIERTO', incierto: true, mensaje: 'quedó sin confirmar… Conciliar' } }]);
  const r = await e.api.enviarReporteCore(e.reportes[0], 'envio');
  res('ENVIO_INCIERTO se trata como incierto', r.incierto === true && r.ok === false);
  const e2 = entorno([{ status: 409, body: { ok: false, codigo: 'ENVIO_INCIERTO', mensaje: 'x' } }]);
  const r2 = await e2.api.enviarReporteCore(e2.reportes[0], 'envio'); res('ENVIO_INCIERTO aunque la Edge no marque incierto', r2.incierto === true); }
{ const e = entorno([OKP, { status: 502, body: { estado: 'error', modo: 'PRUEBA', mensaje: 'El correo NO salió (GRAPH_400).' } }]);
  e.api.enviarSeleccionados(); for (let i = 0; i < 10 && !e.alertas.length; i++) await espera();
  res('Masivo: solo publicados, no enviados y sin conciliar pendiente (101, 104), en orden', e.llamadas.map((x) => x.body.reporte_id).join(',') === '101,104');
  res('Masivo: resumen con enviados, errores, omitidos y aviso de PRUEBA', /sin confirmar/.test(e.confirms[0] || '') && /registrados: 1 de 2/.test(e.alertas[0] || '') && /GRAPH_400/.test(e.alertas[0] || '') && /MODO PRUEBA/.test(e.alertas[0] || '')); }
{ const e = entorno([{ status: 202, body: { estado: 'incierto', modo: 'REAL', mensaje: 'No sabemos si el correo salió' } }, OKP]);
  e.api.enviarSeleccionados(); for (let i = 0; i < 10 && !e.alertas.length; i++) await espera();
  res('Masivo: se detiene tras un incierto', e.llamadas.length === 1 && /DETUVO/.test(e.alertas[0] || '')); }
{ const e = entorno([{ status: 409, body: { ok: false, codigo: 'ENVIO_INCIERTO', mensaje: 'sin confirmar' } }, OKP]);
  e.api.enviarSeleccionados(); for (let i = 0; i < 10 && !e.alertas.length; i++) await espera();
  res('Masivo: se detiene ante ENVIO_INCIERTO', e.llamadas.length === 1 && /DETUVO/.test(e.alertas[0] || '')); }
{ const e = entorno([{ status: 202, body: { ok: false, aceptado: true, registrado: true, reporte_actualizado: false, estado: 'enviado', modo: 'REAL', mensaje: 'ATENCIÓN' } }, OKP]);
  e.api.enviarSeleccionados(); for (let i = 0; i < 10 && !e.alertas.length; i++) await espera();
  res('Masivo: se detiene ante una discrepancia (aceptado sin marcar)', e.llamadas.length === 1 && /DETUVO/.test(e.alertas[0] || '')); }
{ const e = entorno([], { vista: '105' }); await e.api.enviarEmail();
  res('Envío individual bloqueado si hay un envío por conciliar', e.llamadas.length === 0 && /Envíos por resolver/.test(e.alertas[0] || '')); }
{ const e = entorno([], { vista: '106' }); await e.api.enviarEmail('reenvio');
  res('Envío individual bloqueado si hay un envío por REPARAR (ya salió: no reenviar)', e.llamadas.length === 0 && /REPARAR|repararlo/.test(e.alertas[0] || '') && /No lo reenvíes/.test(e.alertas[0] || '')); }
{ const e = entorno([], { master: false }); e.api.abrirEnviosPorResolver(); await espera();
  res('Envíos por resolver: solo Master', e.rpcs.length === 0 && /Solo el Master/.test(e.alertas[0] || '')); }
{ const e = entorno([]); await e.api._rpLeerPendientes();
  res('Envíos por resolver: lee rpc/reporte_envio_pendientes (todos los meses, versiones y modos)', e.rpcs[0]?.url === 'rpc/reporte_envio_pendientes'); }
{ const e = entorno([], { master: true, prompts: ['SALIO', 'corta'] }); e.api._rpConciliarEnvio(77, 'x'); await espera();
  res('Conciliar: nota de al menos 10 caracteres', e.rpcs.length === 0 && /10 y 500/.test(e.alertas[0] || '')); }
{ const e = entorno([], { master: true, prompts: ['no salió', 'Revisé Elementos enviados de reportes@: no está'] }); e.api._rpConciliarEnvio(77, 'x'); for (let i = 0; i < 5 && !e.toasts.length; i++) await espera();
  const c = e.rpcs.find((x) => x.url === 'rpc/reporte_envio_conciliar');
  res('Conciliar: llama a la RPC con el intento, el resultado y la nota (no reenvía)', !!c && c.body.p_envio_id === 77 && c.body.p_resultado === 'no_salio' && /Elementos enviados/.test(c.body.p_nota) && e.llamadas.length === 0); }
{ const e = entorno([], { master: true, prompts: ['SALIO', 'Revisé Elementos enviados de reportes@: está'], rpc: { ok: true, estado_reporte: false, estado_reporte_error: 'CIERRE_NO_VIGENTE', por_reparar: true } });
  e.api._rpConciliarEnvio(78, 'x'); for (let i = 0; i < 5 && !e.toasts.length; i++) await espera();
  res('Conciliar «salió» sin marcar el reporte: avisa que queda para REPARAR', /REPARAR/.test(e.toasts[0] || '')); }
{ const e = entorno([], { master: true, confirmar: [false] }); e.api._rpRepararEnvio(79, 'x'); await espera();
  res('Reparar: se puede cancelar sin llamar a la base', e.rpcs.length === 0); }
{ const e = entorno([], { master: true, prompts: ['Revisé el envío: el correo salió; marco el reporte'] }); e.api._rpRepararEnvio(79, 'x'); for (let i = 0; i < 5 && !e.toasts.length; i++) await espera();
  const c = e.rpcs.find((x) => x.url === 'rpc/reporte_envio_reparar');
  res('Reparar: llama a reporte_envio_reparar con el intento y la nota (no reenvía, no concilia)', !!c && c.body.p_envio_id === 79 && /salió/.test(c.body.p_nota)
    && !e.rpcs.some((x) => x.url.includes('conciliar')) && e.llamadas.length === 0 && /Reparado/.test(e.toasts[0] || '')); }
// STOP R3 · punto 1: «Envíos por resolver» fuera de #barraEnvio (que se oculta sin selección); visible por Master + pendientes.
{ const ini = panel.indexOf('<span id="barraEnvio"'), fin = panel.indexOf('</span>\n', panel.indexOf('enviarSeleccionados()', ini));
  const barra = panel.slice(ini, fin), filtros = panel.slice(panel.indexOf('<div class="g-filtros">'), panel.indexOf('<div id="stats-bar"'));
  res('R4: botón «Envíos por resolver» FUERA de #barraEnvio y dentro de la barra de filtros (siempre visible)',
    ini > 0 && fin > ini && !barra.includes('btnEnviosPorResolver') && filtros.includes('id="btnEnviosPorResolver"') && (panel.match(/id="btnEnviosPorResolver"/g) || []).length === 1); }
for (const [master, pend, esperado] of [[true, 2, ''], [true, 0, 'none'], [false, 2, 'none']] as const) {
  const e = entorno([], { master, rpc: Array.from({ length: pend }, (_, k) => ({ envio_id: k + 1, accion: 'conciliar' })) });
  const btn = { style: { display: 'none' } }, cnt = { textContent: '' };
  e.g.document.getElementById = (id: string) => (id === 'btnEnviosPorResolver' ? btn : id === 'nEnviosPorResolver' ? cnt : null);
  e.g.document.querySelectorAll = () => [];   // SIN clientes seleccionados: no influye
  e.api._rpContarPendientes(); await espera();
  res(`R4: sin selección, Master=${master} y ${pend} pendientes → botón ${esperado === '' ? 'visible' : 'oculto'}`, btn.style.display === esperado && (esperado !== '' || cnt.textContent === '(' + pend + ')'), btn.style.display); }
// R5 · calendario y UF del período desde la BASE al armar el reporte (caso 409: en un origen nuevo la caché no tenía venc_*).
{ const fn = (n: string) => { const i = panel.indexOf('function ' + n + '('); let k = panel.indexOf('{', i), d = 0;
    for (; k < panel.length; k++) { if (panel[k] === '{') d++; else if (panel[k] === '}' && --d === 0) break; } return panel.slice(i, k + 1); };
  const src = ['var _rpPeriodoBD={};', fn('_rpPerDash'), fn('_rpLeerPeriodosBD'), fn('_rpPeriodoConfig'), fn('_ufDelPeriodo'), fn('_cachearPeriodoActivo'), fn('sincronizarPeriodoActivo')].join('\n');
  const mk = (cache: any[], resp: any, ls: Record<string, string> = {}) => { const urls: string[] = [];
    const g: any = { getPeriodos: () => cache, getPeriodoActivo: () => cache[0] || null, localStorage: { getItem: (k: string) => ls[k] ?? null, setItem: (k: string, v: string) => { ls[k] = v; } },
      console: { warn: () => {} }, sbFetch: (u: string) => { urls.push(decodeURIComponent(u)); return resp === 'red' ? Promise.reject(new Error('fallo de red')) : Promise.resolve(new Response(JSON.stringify(resp), { status: resp && resp.status ? resp.status : 200 })); } };
    const api = new Function(...Object.keys(g), src + '\nreturn {_rpLeerPeriodosBD,_rpPeriodoConfig,_ufDelPeriodo,sincronizarPeriodoActivo};')(...Object.values(g));
    return { api, urls, ls }; };
  const FILA = { id: 8, periodo: '2026-11', uf: 41446.78, venc_previred_gestion: 12, venc_previred_limite: 13, venc_f29_gestion: 19, venc_f29_limite: 20 };
  // caché VACÍA y caché SIN calendario (lo que dejaba sincronizarPeriodoActivo en un origen nuevo) → igual, la BD manda
  for (const [nombre, cache] of [['vacía', []], ['sin venc_*', [{ periodo: '2026-11', uf: 1, utm: 1, ts: 1 }]]] as const) {
    const e = mk(cache as any[], [FILA, { id: 7, periodo: '2026-10', uf: 41000 }]);
    const sinBD = e.api._rpPeriodoConfig('2026-11');
    await e.api._rpLeerPeriodosBD(['2026-11', '2026-10', '2026-09', '2026-08']);
    const cfg = e.api._rpPeriodoConfig('2026-11');
    res(`R5: caché ${nombre} → antes f29Ok=false; leído de la BD: f29Ok, día 20 y UF de la base`, sinBD.f29Ok === false && cfg.f29Ok === true && cfg.f29L === 20 && cfg.f29G === 19 && cfg.prevL === 13
      && e.api._ufDelPeriodo('2026-11') === 41446.78 && e.api._ufDelPeriodo('202610') === 41000 && e.api._ufDelPeriodo('2026-09') === 0, JSON.stringify(cfg));
    res(`R5: caché ${nombre} → una sola lectura de periodos (mes + 3 anteriores, ambos formatos, con venc_*)`, e.urls.length === 1 && /^periodos\?periodo=in\.\("2026-11","202611","2026-10","202610","2026-09","202609","2026-08","202608"\)&select=id,periodo,uf,venc_previred_gestion,venc_previred_limite,venc_f29_gestion,venc_f29_limite&order=id\.desc$/.test(e.urls[0]), e.urls[0]);
  }
  { const e = mk([], 'red'); let err = ''; await e.api._rpLeerPeriodosBD(['2026-11']).catch((x: Error) => { err = x.message; });
    res('R5: si la lectura de periodos falla, el armado se DETIENE (no usa la caché ni valores por defecto)', /No se pudo leer el calendario/.test(err)); }
  { const e = mk([], { status: 401, message: 'x' }); let err = ''; await e.api._rpLeerPeriodosBD(['2026-11']).catch((x: Error) => { err = x.message; });
    res('R5: HTTP de error en periodos → también se detiene', /HTTP 401/.test(err)); }
  { const g2 = mk([], [FILA], {}); await g2.api.sincronizarPeriodoActivo();
    const rpt = JSON.parse(g2.ls.rpt_periodos || '[]');
    res('R5: sincronizarPeriodoActivo pide y guarda en caché los venc_* del período activo', /venc_f29_limite/.test(g2.urls[0]) && rpt[0]?.venc_f29_limite === 20 && rpt[0]?.venc_previred_limite === 13, JSON.stringify(rpt)); }
  res('R5: construirDatosReporte lee periodos de la BD antes de armar', /_rpLeerPeriodosBD\(\[perR,_rpPerAnt\(perR,1\),_rpPerAnt\(perR,2\),_rpPerAnt\(perR,3\)\]\)/.test(fn('construirDatosReporte')));
}
// R5 · nómina: columna CONVENIOS y TOTAL de la fila = total del correo (F29 + cotizaciones + servicios + convenios [+ atrasados]).
{ const fn = (n: string) => { const i = panel.indexOf('function ' + n + '('); if (i < 0) throw new Error('no está ' + n); let k = panel.indexOf('{', i), d = 0;
    for (; k < panel.length; k++) { if (panel[k] === '{') d++; else if (panel[k] === '}' && --d === 0) break; } return panel.slice(i, k + 1); };
  const src = ['var _rpConvNomina={per:\'\',estado:\'\',mapa:{},bloques:{}};', ...['_rpPerDash', '_rpMesSig', '_rpNum', '_rpCuotaDelMes', '_rpCargarConveniosNomina', '_rpBloquesDe', '_rpAtrasosTotal', '_rpPendDe', '_rpServDe', '_rpConvDe', '_totalReporteInfo'].map(fn)].join('\n');
  const wG: any = {}; new Function('window', 'location', new TextDecoder().decode(Deno.readFileSync(new URL('reporte-email.js', RAIZ))))(wG, { hostname: 'gestoor.contadoor.cl', origin: 'https://gestoor.contadoor.cl' });
  const CONV = [ // ficticios: cliente A con 2 convenios; cliente B con cuotas pasadas/pagadas y la siguiente en enero
    { cliente_rut: '11.111.111-1', tipo: 'TGR', cuotas_detalle: [{ numero: 10, monto: 9013, estado: 'pagada', vencimiento: '2026-11-02' }, { numero: 11, monto: 9013, estado: 'pendiente', vencimiento: '2026-12-01' }, { numero: 12, monto: 9013, estado: 'pendiente', vencimiento: '2027-01-04' }] },
    { cliente_rut: '11.111.111-1', tipo: 'TGR', cuotas_detalle: [{ numero: 4, monto: 6986, estado: 'pendiente', vencimiento: '2026-12-30' }] },
    { cliente_rut: '22.222.222-2', tipo: 'SII', cuotas_detalle: [{ numero: 1, monto: 5000, estado: 'pendiente', vencimiento: '2026-11-25' }, { numero: 2, monto: 5000, estado: 'pagada', vencimiento: '2026-12-20' }, { numero: 3, monto: 7000, estado: 'pendiente', vencimiento: '2027-01-20' }] }];
  const mk = (resp: any, cierres: any[] = []) => { const urls: string[] = [];
    const g: any = { _rpF29Sync: () => ({ estado: 'ok', aPagarAhora: 60799 }), calcularServicios: () => ({ ok: false, total: 0 }), GestoorReporte: wG.GestoorReporte,
      sbFetch: (u: string) => { urls.push(u); return resp === 'red' ? Promise.reject(new Error('red')) : Promise.resolve(new Response(JSON.stringify(u.startsWith('reportes_cierres?') ? cierres : resp))); } };
    return { api: new Function(...Object.keys(g), src + '\nreturn {_rpCargarConveniosNomina,_rpConvDe,_totalReporteInfo,_rpCuotaDelMes};')(...Object.values(g)), urls }; };
  const rA = { rut: '11.111.111-1', periodo: '2026-11', totalCot: 0, atrasos: [] }, rB = { rut: '22.222.222-2', periodo: '2026-11', totalCot: 120000, atrasos: [] }, rC = { rut: '33.333.333-3', periodo: '2026-11', totalCot: 0, atrasos: [] };
  { const mkS = (servicios: any) => mk([], [{ reporte_id: 77, version: 2, convenios: { estado: 'ok', items: [], total: 0 }, pendientes: { estado: 'ok', servicios: null, atrasos: [], total: 0, corte: '2026-12-01' }, servicios }]);
    const rS = { ...rA, id: 77, cierreVigente: { version: 2 } };
    const e1 = mkS({ estado: 'emitida', folios: ['17001'], monto: 219272 }); e1.api._rpCargarConveniosNomina('2026-11', () => {}); await espera();
    res('R7 nómina: factura congelada en el cierre → servicios = factura', e1.api._totalReporteInfo(rS).total === 60799 + 219272, String(e1.api._totalReporteInfo(rS).total));
    const e2 = mkS({ estado: 'sin_factura' }); e2.api._rpCargarConveniosNomina('2026-11', () => {}); await espera();
    res('R7 nómina: sin factura emitida → cálculo de la ficha', e2.api._totalReporteInfo(rS).total === 60799); }
  { const e = mk(CONV); let n = 0; e.api._rpCargarConveniosNomina('2026-11', () => n++);
    res('R5 nómina: mientras se leen los convenios, la fila no los da por cero (estado «cargando»)', e.api._rpConvDe(rA).estado === 'cargando');
    await espera();
    const a = e.api._totalReporteInfo(rA), b = e.api._totalReporteInfo(rB), c = e.api._totalReporteInfo(rC);
    res('R5 nómina: cliente con 2 convenios TGR → $15.999 (cuota de dic de cada uno) y TOTAL = F29 + convenios = $76.798', a.conv.monto === 15999 && a.conv.n === 2 && a.total === 76798, JSON.stringify(a.conv));
    res('R5 nómina: cuota vencida o pagada no cuenta; si no hay cuota en el mes de pago, la siguiente pendiente (misma regla del correo)', b.conv.monto === 7000 && b.total === 120000 + 60799 + 7000);
    res('R5 nómina: sin convenios → monto 0 y n 0 (chip «—»)', c.conv.estado === 'ok' && c.conv.n === 0 && c.total === 60799);
    res('R5 nómina: una sola lectura de convenios (y de bloques congelados) por período y repinta al terminar', e.urls.length === 2 && e.urls.some((u) => /^convenios\?estado=eq\.activo&select=cliente_rut,tipo,cuotas_detalle&order=id\.asc$/.test(u))
      && e.urls.some((u) => u === 'reportes_cierres?select=reporte_id,version,convenios:datos->convenios,pendientes:datos->pendientes,servicios:datos->servicios&estado=eq.VIGENTE&periodo=eq.2026-11') && n === 1);
    e.api._rpCargarConveniosNomina('2026-11', () => n++); res('R5 nómina: no relee el mismo período', e.urls.length === 2);
    res('R5 nómina: un reporte de otro período no usa estos convenios', e.api._rpConvDe({ rut: rA.rut, periodo: '2026-10' }).estado === 'cargando'); }
  { const e = mk('red'); e.api._rpCargarConveniosNomina('2026-11'); await espera(); const a = e.api._totalReporteInfo(rA);
    res('R5 nómina: si la lectura falla → «Sin leer» y el total NO incluye convenios (se muestra parcial)', a.conv.estado === 'error' && a.total === 60799); }
  // R6.1: con cierre VIGENTE que trae los bloques congelados, la fila = composición EXACTA del correo (foto, no tabla viva).
  { const PEND = { estado: 'ok', corte: '2026-12-01', total: 186580, servicios: { n: 2, monto: 79980, vence_desde: '2026-09-05' },
      atrasos: [{ tipo: 'f29', concepto: 'IVA', periodo: '2026-09', vence: '2026-10-20', monto: 100000, reajuste: 2100, intereses: 4500, total: 106600, girado: true, folio_giro: null }] };
    const CONVF = { estado: 'ok', total: 12000, items: [{ id: 1, tipo: 'TGR', concepto: 'IVA', periodo_deuda: '2025-05', numero: 3, total_cuotas: 12, pagadas: 2, monto: 12000, vencimiento: '2026-12-26' }] };
    const e = mk(CONV, [{ reporte_id: 7, version: 2, convenios: CONVF, pendientes: PEND }, { reporte_id: 8, version: 1, convenios: CONVF, pendientes: { ...PEND, total: -20000 } }]);
    e.api._rpCargarConveniosNomina('2026-11'); await espera();
    const a = e.api._totalReporteInfo({ ...rA, id: 7, cierreVigente: { version: 2 }, atrasos: [{ monto: 100000 }] });
    res('R6.1 nómina: cierre vigente con bloques → convenios de la FOTO + pendientes completos (reajuste, intereses y Cobranza) = correo',
      a.conv.monto === 12000 && a.conv.congelado === true && a.atrasos === 186580 && a.total === 60799 + 12000 + 186580 && a.pendCongelado === true, JSON.stringify(a));
    const v = e.api._totalReporteInfo({ ...rA, id: 7, cierreVigente: { version: 3 }, atrasos: [] });
    res('R6.1 nómina: bloque de OTRA versión del cierre no se usa (vuelve a la tabla viva)', v.conv.monto === 15999 && !v.pendCongelado);
    const i = e.api._totalReporteInfo({ ...rA, id: 8, cierreVigente: { version: 1 }, atrasos: [] });
    res('R6.1 nómina: bloque inválido (total negativo) → «Cierre inválido», sin sumar nada de los bloques', i.conv.estado === 'invalido' && i.atrasos === 0 && i.total === 60799, JSON.stringify(i));
    const o = e.api._totalReporteInfo({ ...rA, id: 9, cierreVigente: null, atrasos: [{ monto: 1000, reajuste: 20, intereses: 30 }] });
    res('R6.1 nómina: reporte abierto → atrasos guardados con reajuste e intereses', o.atrasos === 1050 && o.total === 60799 + 15999 + 1050);
    // R6.1-b: reporte abierto con atrasos INVÁLIDOS → nunca se convierten en cero ni restan: «Atrasos inválidos» y total parcial.
    for (const [m, at] of [['reajuste negativo', [{ monto: 100000, reajuste: -120000, intereses: 0 }]], ['intereses en texto', [{ monto: 1000, intereses: '30' }]],
                           ['monto decimal', [{ monto: 10.5 }]], ['monto 0', [{ monto: 0 }]], ['no es lista', { monto: 1 }]] as [string, any][]) {
      const x = e.api._totalReporteInfo({ ...rA, id: 9, cierreVigente: null, atrasos: at });
      res('R6.1 nómina: reporte abierto con ' + m + ' → inválido, sin sumar', x.atrasosInvalidos === true && x.atrasos === 0 && x.conv.estado === 'invalido' && x.total === 60799, JSON.stringify(x)); } }
  res('R5 nómina: el armado del reporte usa la MISMA función de cuota', /var q=_rpCuotaDelMes\(cv,per\);if\(!q\)return;/.test(fn('_construirDatosReporte')));
  res('R5 nómina: encabezado y fila con «Convenios» entre Contable y Servicios; grilla de 4 procesos',
    panel.includes('<span>RRHH</span><span>Contable</span><span>Convenios</span><span>Servicios</span>') && panel.includes("<small>Convenios</small>") && (panel.match(/repeat\(4,minmax\(0,1fr\)\)/g) || []).length === 2
    && panel.indexOf('<small>Contable</small>') < panel.indexOf('<small>Convenios</small>') && panel.indexOf('<small>Convenios</small>') < panel.indexOf('<small>Servicios</small>'));
}
// R5: fotos del equipo con base pública aunque la vista previa se arme en localhost (si no, la Edge responde VISTA_NO_COINCIDE).
{ const src = corte('var RP_BASE_FOTOS=', '// Llama a la Edge.');
  const f = new Function(src + '; return _rpDatosParaEnvio;')();
  const P = (b: string) => ({ nombre: 'Persona Ficticia', foto: b + 'assets/equipo/persona-ficticia.jpg' });
  const o = f({ analista: P('http://localhost:8765/'), revisor: P('http://127.0.0.1:8765/'), asesores: [P('http://localhost:8765/'), { nombre: 'Sin foto', foto: '' }],
    items: [{ monto: 1, _fecha: new Date('2026-12-21T12:00:00Z') }] });
  const pub = 'https://gestoor.contadoor.cl/assets/equipo/persona-ficticia.jpg';
  res('R5 fotos: analista/revisor/asesores van con https://gestoor.contadoor.cl/ desde localhost',
    o.analista.foto === pub && o.revisor.foto === pub && o.asesores[0].foto === pub && o.asesores[1].foto === '' && o.items[0]._fecha === '2026-12-21T12:00:00.000Z', JSON.stringify(o));
  const q = f({ analista: P('https://gestoor.contadoor.cl/'), asesores: null, revisor: null });
  res('R5 fotos: en producción no cambia nada', q.analista.foto === pub && q.asesores === null && q.revisor === null); }
// R5: los convenios se leen en el MISMO orden que la Edge (reclamar: ORDER BY cv.id); sin orden, PostgREST puede devolverlos
// en otro orden y los ítems del correo no cuadran (VISTA_NO_COINCIDE del 409, envíos 8 y 9).
res('R5 convenios: el armado y la nómina leen convenios con order=id.asc',
  /convenios\?cliente_rut=eq\.'\+rut\+'&estado=eq\.activo&select=\*&order=id\.asc'/.test(panel)
  && panel.includes("convenios?estado=eq.activo&select=cliente_rut,tipo,cuotas_detalle&order=id.asc"));
// R6 (decisión 21-12): las cuotas antiguas sin pago registrado NO se informan al cliente (solo alerta interna a la analista).
res('R6 convenios: el correo ya no trae «cuotas anteriores sin pago registrado»',
  !panel.includes('_rpTextoSinPago') && !panel.includes('_rpCuotasSinPago') && !panel.includes('sin pago registrado ('));
// R6: «Pendiente de meses anteriores» congelado en el cierre (mismo bloque que la Edge) y generador compacto.
{ const w: any = {}; new Function('window', 'location', new TextDecoder().decode(Deno.readFileSync(new URL('reporte-email.js', RAIZ))))(w, { hostname: 'gestoor.contadoor.cl', origin: 'https://gestoor.contadoor.cl' });
  const G = w.GestoorReporte;
  const p = { estado: 'ok', corte: '2026-12-01', atrasos: [{ tipo: 'f29', concepto: 'IVA', periodo: '2026-09', vence: '2026-10-20', monto: 100000, reajuste: 2000, intereses: 3000, total: 105000, girado: true, folio_giro: null }],
    servicios: { n: 2, monto: 79980, vence_desde: '2026-10-05' }, total: 184980 };
  const L = G.lineasPendientes(p);
  res('R6 pendientes: líneas compactas (IVA girado con reajuste e intereses + facturas impagas)',
    L.length === 2 && L[0].t === 'IVA sep 2026 · girado por el SII' && L[0].v === 'Venció 20 oct 2026' && L[0].x === 'incluye reajuste e intereses'
    && L[1].t === 'Nuestros servicios · 2 facturas impagas' && G.totalPendientes(p) === 184980 && G.totalPendientes(null) === 0, JSON.stringify(L));
  const d = { periodo: 'Noviembre 2026', contacto: 'Ana', empresa: 'Empresa Ficticia', modalidad: 'contadoor', plan: 'pro', items: [{ tipo: 'imp', titulo: 'F29', detalle: 'x', monto: 50000, paga: 'contadoor' }],
    fechas: [], anexo: [], historial: [], aviso: {}, fechaVence: '20 de diciembre', diasVence: 3, iva: null, remuneraciones: null, analista: G.persona('Persona Ficticia'), asesores: [G.persona('Persona Ficticia')], revisor: G.persona('Persona Ficticia'),
    pendientes: { estado: 'ok', corte: '2026-12-01', atrasos: [1, 2, 3, 4].map((k) => ({ tipo: 'f29', concepto: 'IVA', periodo: '2026-0' + k, vence: '2026-0' + k + '-20', monto: 1000, reajuste: 0, intereses: 0, total: 1000, girado: false, folio_giro: null })), servicios: null, total: 4000 } };
  const h = G.renderCompleto(d);
  res('R6 pendientes: total = mes + atrasados con «incluye $X atrasados»; máx. 3 líneas + «y 1 más · ver Mi cuenta»; «si ya pagaste algo, respóndenos»',
    h.includes('$54.000') && h.includes('incluye $4.000 atrasados') && h.includes('y 1 más · ver Mi cuenta') && h.includes('Si ya pagaste algo, respóndenos')
    && (h.match(/IVA (ene|feb|mar|abr) 2026/g) || []).length === 3);
  const h0 = G.renderCompleto({ ...d, pendientes: null });
  res('R6 pendientes: sin bloque → sin aviso ni cambio del total', !h0.includes('Pendiente de meses anteriores') && !h0.includes('atrasados') && h0.includes('$50.000'));
  // R6.1 · validación ESTRICTA: nunca convertir lo inválido en cero (caso de ChatGPT: principal 100.000, reajuste −120.000, total −20.000).
  const malo = (cambio: any, at: any = {}) => ({ ...p, ...cambio, atrasos: [{ ...p.atrasos[0], ...at }] });
  const casos: [string, any][] = [['reajuste negativo', malo({ total: -20000 + 79980 }, { reajuste: -120000, intereses: 0, total: -20000 })],
    ['monto en texto', malo({}, { monto: '100000' })], ['monto con decimales', malo({}, { monto: 100000.5, total: 105000.5 })],
    ['total del atraso ≠ suma', malo({}, { total: 999 })], ['total del bloque ≠ suma', { ...p, total: 1 }], ['fecha imposible', malo({}, { vence: '2026-02-30' })],
    ['sin concepto', malo({}, { concepto: '' })], ['período inválido', malo({}, { periodo: 'sep 2026' })], ['girado no booleano', malo({}, { girado: 'si' })],
    ['monto 0', malo({ total: 79980 + 5000 }, { monto: 0, total: 5000 })], ['servicios negativos', { ...p, servicios: { n: 2, monto: -1, vence_desde: '2026-10-05' } }],
    ['sin estado ok', { ...p, estado: undefined }], ['entero no seguro', malo({}, { monto: 2 ** 60 })]];
  const fallos = casos.filter(([, x]) => !G.validarPendientes(x)).map(([n]) => n);
  res('R6.1 pendientes: validación estricta rechaza 13 formas inválidas (tipos, enteros seguros, no negativos, totales, fechas, obligatorios)', fallos.length === 0 && G.validarPendientes(p) === '', fallos.join(', '));
  let lanzo = ''; try { G.renderCompleto({ ...d, pendientes: casos[0][1] }); } catch (e) { lanzo = String((e as Error).message); }
  res('R6.1 pendientes: un bloque inválido NO se dibuja ni se suma: el generador lanza PENDIENTES_INVALIDOS', lanzo.startsWith('PENDIENTES_INVALIDOS'), lanzo);
  // R6.1-b: un atraso sin bloque congelado (vista previa de un reporte abierto) llega como tarjeta 'deuda' SIN vencimiento: no rompe
  // ninguna plantilla («lo antes posible») — mismo arreglo que trae PEND-ANT-1 (#292), así el merge no cambia el generador.
  const dd = { ...d, modalidad: 'cliente', pendientes: null, items: [{ tipo: 'deuda', titulo: 'F29 atrasado · sep 2026', detalle: 'x', monto: 1000, atrasado: true, paga: 'cliente', donde: 'sii.cl' }] };
  let hd = '', hc = '', ed = ''; try { hd = G.renderCompleto(dd); hc = G.render({ ...dd, plan: 'cumplimiento' }); } catch (e) { ed = String((e as Error).message); }
  res('R6.1-b generador: tarjeta «atrasado» sin vencimiento → «lo antes posible» en ambas plantillas (sin error)', !ed && hd.includes('lo antes posible') && hc.includes('lo antes posible'), ed);
  // R6.1 · convenios desde la FOTO: vencimiento, concepto e importe salen de lo congelado.
  const CF = { estado: 'ok', total: 9013, items: [{ id: 3, tipo: 'TGR', concepto: 'IVA', periodo_deuda: '2025-05', numero: 11, total_cuotas: 12, pagadas: 10, monto: 9013, vencimiento: '2026-11-25' }] };
  const it = G.conveniosFoto(CF)[0];
  res('R6.1 convenios: tarjeta armada desde la foto (cuota, total, importe, vencimiento, concepto, progreso)',
    it.titulo === 'Convenio TGR · cuota 11 de 12' && it.detalle === 'Deuda de origen: IVA · 2025-05' && it.monto === 9013 && it.vencimiento === '2026-11-25' && it.progreso.pagadas === 10 && it.progreso.total === 12, JSON.stringify(it));
  const cmal = [{ ...CF, total: 1 }, { ...CF, items: [{ ...CF.items[0], monto: -5 }], total: -5 }, { ...CF, items: [{ ...CF.items[0], vencimiento: '2026-13-01' }] }, { ...CF, items: [{ ...CF.items[0], numero: 13 }] }, { ...CF, estado: 'x' }];
  res('R6.1 convenios: foto inválida (total, monto, fecha, cuota, estado) → FOTO_CONVENIOS', cmal.every((x) => { try { G.conveniosFoto(x); return false; } catch (e) { return String((e as Error).message).startsWith('FOTO_CONVENIOS'); } })); }
res('R6 Panel: pendientes desde reporte_cierre_vista (congelado o el que quedaría al cerrar) y sin tarjetas «deuda» con el bloque',
  panel.includes("sbFetch('rpc/reporte_cierre_vista'") && panel.includes("if(pend)items=items.filter(function(i){return i.tipo!=='deuda';});") && panel.includes(',pendientes:pend,'));
res('R6.1 Panel: con convenios congelados la tarjeta sale de la foto (GestoorReporte.conveniosFoto) y la tabla viva solo sin bloque',
  panel.includes('if(convFoto!=null){GestoorReporte.conveniosFoto(convFoto).forEach(') && panel.includes('if(convFoto==null)(res[0]||[]).forEach(function(cv){'));
// R6.1 · «solo lo confirmado»: 'girado' (inferido de un convenio) no es «Pendiente · IVA» ni «Pagado».
{ const w: any = {}; new Function('window', 'location', Deno.readTextFileSync(new URL('../reporte-email.js', import.meta.url)))(w, undefined);
  const em = (pago: string) => w.GestoorReporte.mesHistorial({ mes: 'sep 26', cot: 1, cotOk: true, imp: 1, impOk: true, serv: 1, servOk: true, sii: { pago, f29: 'declarado', total: 1 }, servEst: 'pagado', m: { cot: { estado: 'pagada', total: 1 }, conv: null } }).estado;
  const g1 = em('girado'), g2 = em('pendiente');
  res('R6.1 historial: IVA «girado» → «Declarado» (no «Pendiente · IVA» ni «Pagado»); «pendiente» sigue siendo Pendiente · IVA',
    g1.t === 'Declarado' && g2.t === 'Pendiente' && g2.d === 'IVA', JSON.stringify([g1, g2])); }
res('PAGOS-VINC-1 Panel: lee rpc/reporte_pagos (si falla se detiene) y marca lo pagado con la función compartida con el servidor',
  panel.includes("sbFetch('rpc/reporte_pagos'") && panel.includes("throw new Error('No se pudo leer lo que el cliente ya pagó") && panel.includes('GestoorReporte.aplicarPagos(items,pagos)') && !panel.includes('_rpPreviredPagos') && !panel.includes('_rpEstadoMes'));
res('R6 vencimiento: el principal solo toma plazos ≥ hoy y los vencidos se avisan aparte',
  /if\(lim&&_k\(lim\)<hoyK\)return;/.test(panel) && panel.includes("i.vencida=true;i.vence='Venció '") && panel.includes("'Cuota vencida: confirma si se pagó'"));
// La copia versionada del generador en el backend (supabase/functions/_shared/reporte/reporte_email_fuente.ts) se generó desde ESTE archivo.
// Si cambia reporte-email.js, hay que regenerar esa copia (generar_fuente.ts) y actualizar este md5 en el mismo cambio.
{ const { createHash } = await import('node:crypto');
  const md5 = createHash('md5').update(Deno.readFileSync(new URL('reporte-email.js', RAIZ))).digest('hex');
  res('reporte-email.js = copia versionada del backend (md5 baf17ba8…)', md5 === 'baf17ba8420330d0b8ca076808552ad4', md5); }
res('El panel ya no manda HTML a la Edge', !/reporte_id:Number\(reporteId\),tipo:tipo,html:html/.test(panel));
res('Botones de envío ya no dicen «Se activa con el servicio seguro de correos»', !/Se activa con el servicio seguro de correos/.test(panel));

console.log(`\n${total - fallas}/${total} OK`);
if (fallas) Deno.exit(1);
