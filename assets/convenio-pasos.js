// CONV-CUOTAS-1 (22-12-2026) · Seguimiento de una cuota de convenio en el flujo de Pagos, en 6 pasos.
// Función pura (sin red): ConvPasos.calcular(cuota, obligacion, hoy) + dibujo HTML (tarjeta de vidrio con íconos de color).
// Se prueba con: node --test assets/convenio-pasos.test.js (datos ficticios; repo público).
//   1 Cuota del mes   · Se crea sola      → existe la obligación en Pagos (tipo 'convenio')
//   2 Transferido     · Conciliación      → el cliente transfirió y quedó conciliada
//   3 Gestión         · Analista          → el analista registró el pago (en_ejecucion)
//   4 Por aprobar     · Envía analista    → lo envió a aprobación con comprobante
//   5 Liberado        · Luciano           → el Master lo aprobó
//   6 Pagado TGR      · Cuota pagada      → la obligación se finalizó y la cuota quedó pagada en Convenios
(function (raiz) {
  'use strict';
  var PASOS = [
    { k: 'mes', l: 'Cuota del mes', q: 'Se crea sola', ic: 'calendario', c: 'cvp-c-mor' },
    { k: 'transf', l: 'Transferido', q: 'Conciliación', ic: 'banco', c: 'cvp-c-cel' },
    { k: 'gestion', l: 'Gestión', q: 'Analista', ic: 'pagos', c: 'cvp-c-amb' },
    { k: 'aprob', l: 'Por aprobar', q: 'Envía analista', ic: 'enviar', c: 'cvp-c-ama' },
    { k: 'libera', l: 'Aprobado', q: 'Luciano', ic: 'aprobar', c: 'cvp-c-mor' },
    { k: 'pagado', l: 'Registrado', q: 'Pago y asiento', ic: 'check', c: 'cvp-c-ver' }
  ];
  // Desde qué estado de la obligación cada paso está HECHO.
  var HECHO = {
    transf: ['conciliada', 'en_ejecucion', 'pendiente_aprobacion', 'aprobada', 'rechazada', 'finalizada'],
    gestion: ['en_ejecucion', 'pendiente_aprobacion', 'aprobada', 'rechazada', 'finalizada'],
    aprob: ['pendiente_aprobacion', 'aprobada', 'finalizada'],
    libera: ['aprobada', 'finalizada'],
    pagado: ['finalizada']
  };
  var CHIP = {
    pendiente_fondos: { t: 'Esperando la transferencia del cliente', c: 'cvp-chip-gris' },
    parcialmente_conciliada: { t: 'Transferencia parcial', c: 'cvp-chip-amb' },
    requiere_revision: { t: 'Requiere revisión', c: 'cvp-chip-roj' },
    conciliada: { t: 'Transferido · falta gestionar', c: 'cvp-chip-ama' },
    en_ejecucion: { t: 'En gestión · falta enviar a aprobación', c: 'cvp-chip-amb' },
    pendiente_aprobacion: { t: 'Por aprobar · Luciano', c: 'cvp-chip-amb' },
    aprobada: { t: 'Aprobado · listo para registrar', c: 'cvp-chip-amb' },
    rechazada: { t: 'Rechazado · corregir y reenviar', c: 'cvp-chip-roj' },
    finalizada: { t: 'Pagada y registrada', c: 'cvp-chip-ver' }
  };
  var ABIERTOS = ['pendiente_fondos', 'parcialmente_conciliada', 'requiere_revision', 'conciliada', 'en_ejecucion', 'pendiente_aprobacion', 'aprobada', 'rechazada'];
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

  // R1: misma validación que la base (_conv_cuota_fecha): '2026-02-30' cumple el formato pero no existe.
  function fechaValida(s) {
    var m = /^(\d{4})-(0[1-9]|1[0-2])-(\d{2})$/.exec(String(s || ''));
    if (!m) return false;
    var y = +m[1], mm = +m[2], d = +m[3];
    if (y < 2000 || y > 2100 || d < 1) return false;
    return d <= new Date(Date.UTC(y, mm, 0)).getUTCDate();
  }
  function pesos(n) { return '$' + Math.round(Number(n) || 0).toLocaleString('es-CL'); }
  function esAbierta(ob) { return !!ob && ABIERTOS.indexOf(ob.estado) >= 0; }
  function pagadaPorPagos(cuota) { return !!(cuota && cuota.estado === 'pagada' && cuota.pago && cuota.pago.origen === 'pagos'); }

  // cuota: elemento de convenios.cuotas_detalle · ob: obligación vinculada NO anulada (o null) · hoy: 'AAAA-MM-DD'.
  // opts.duplicada: true si otra cuota del convenio tiene el mismo número (la base no la crea en Pagos).
  // Devuelve { pasos:[{k,l,q,ic,c,est:'ok'|'actual'|'pend'}], actual: índice o -1, nota, chip, abierta, modo }.
  // modo: 'pagos' (con obligación) · 'manual' (pagada fuera de Pagos) · 'espera' (aún sin obligación).
  function calcular(cuota, ob, hoy, opts) {
    opts = opts || {};
    cuota = cuota || {}; hoy = String(hoy || '').slice(0, 10);
    var est = ob ? ob.estado : null, hechos = [];
    if (ob) {
      hechos.push(true);
      ['transf', 'gestion', 'aprob', 'libera', 'pagado'].forEach(function (k) { hechos.push(HECHO[k].indexOf(est) >= 0); });
      if (cuota.estado === 'pagada' && est === 'finalizada') hechos[5] = true;
      // Rechazada: vuelve al analista (Por aprobar queda pendiente: debe corregir y reenviar).
      if (est === 'rechazada') hechos[3] = false;
    } else {
      hechos = [false, false, false, false, false, false];
    }
    var actual = -1;
    if (!(cuota.estado === 'pagada' && !ob)) for (var i = 0; i < 6; i++) if (!hechos[i]) { actual = i; break; }
    var nota = '', modo = ob ? 'pagos' : cuota.estado === 'pagada' ? 'manual' : 'espera';
    if (modo === 'manual') nota = 'Pagada fuera de Pagos (registro manual)';
    else if (modo === 'espera') {
      var v = String(cuota.vencimiento || ''), mesV = v.slice(0, 7), mesHoy = hoy.slice(0, 7);
      if (!fechaValida(v)) { nota = 'Revisar: la fecha de vencimiento «' + v + '» no existe. Corrígela y la cuota entra sola a Pagos.'; actual = -1; }
      else if (opts.duplicada) { nota = 'Revisar: otra cuota del convenio tiene el mismo número. Corrige la numeración y entra sola a Pagos.'; actual = -1; }
      else if (mesV && mesHoy && mesV > mesHoy) nota = 'Se crea sola el 1 de ' + (MESES[+mesV.slice(5, 7) - 1] || '') + ' ' + mesV.slice(0, 4);
      else if (mesV && mesHoy && mesV < mesHoy) nota = 'Atrasada: no se creó sola en Pagos (el Master puede crearla tras revisarla)';
      else nota = 'Se crea sola en Pagos al inicio del mes (todavía no aparece)';
      if (fechaValida(v) && mesV && mesHoy && mesV > mesHoy) actual = -1;
    } else if (est === 'parcialmente_conciliada') nota = 'Transferencia parcial: faltan ' + pesos((Number(ob.monto_exigible) || 0) - (Number(ob.monto_conciliado) || 0));
    else if (est === 'requiere_revision') nota = 'Requiere revisión antes de seguir';
    else if (est === 'rechazada') nota = 'Rechazado por Luciano: corregir y reenviar';
    var pasos = PASOS.map(function (p, j) {
      var x = {}; for (var k in p) x[k] = p[k];
      x.est = hechos[j] ? 'ok' : j === actual ? 'actual' : 'pend';
      return x;
    });
    return { pasos: pasos, actual: actual, nota: nota, chip: ob ? (CHIP[est] || { t: est, c: 'cvp-chip-gris' }) : null, abierta: esAbierta(ob), modo: modo };
  }

  // ── Dibujo ──────────────────────────────────────────────────────────────────
  var CSS = '.cvp{display:flex;gap:6px;align-items:stretch;flex-wrap:wrap;padding:8px 10px;border-radius:12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}'
    + '.cvp-p{flex:1 1 90px;min-width:84px;display:flex;gap:6px;align-items:center;padding:5px 7px;border-radius:9px;border:1px solid rgba(255,255,255,.08);background:rgba(255,255,255,.03);opacity:.6}'
    + '.cvp-p .ic{display:inline-flex;align-items:center;justify-content:center;font-style:normal;line-height:0;width:22px;height:22px;border-radius:50%;flex-shrink:0;background:rgba(255,255,255,.07)}'
    + '.cvp-p .ic .g-ic{width:13px;height:13px}.cvp-p b{display:block;font-size:11px;font-weight:700;color:var(--t1,#fff);line-height:1.15}.cvp-p small{display:block;font-size:9.5px;color:var(--tm,#bbb);line-height:1.15}'
    + '.cvp-p.ok{opacity:1;border-color:rgba(40,134,91,.45);background:rgba(40,134,91,.12)}.cvp-p.ok .ic{background:#28865B;color:#fff}'
    + '.cvp-p.actual{opacity:1;border-color:rgba(245,158,11,.6);background:rgba(245,158,11,.14);box-shadow:0 0 0 1px rgba(245,158,11,.25) inset}.cvp-p.actual .ic{background:#F59E0B;color:#1f1300}'
    + '.cvp-c-mor{color:#C9A8CC}.cvp-c-cel{color:#8FDBFF}.cvp-c-amb{color:#FBBF24}.cvp-c-ama{color:#FDE68A}.cvp-c-ver{color:#6EE7B7}'
    + '.cvp-nota{flex-basis:100%;font-size:10.5px;color:var(--amber,#FBBF24);margin-top:2px}'
    + '.cvp-mini{display:inline-flex;gap:3px;align-items:center;vertical-align:middle}.cvp-mini i{width:9px;height:9px;border-radius:50%;background:rgba(255,255,255,.18);display:inline-block}'
    + '.cvp-mini i.ok{background:#28865B}.cvp-mini i.actual{background:#F59E0B;box-shadow:0 0 0 2px rgba(245,158,11,.3)}'
    + '.cvp-chip{display:inline-block;font-size:10px;font-weight:700;padding:2px 8px;border-radius:20px;margin-top:3px;border:1px solid transparent}'
    + '.cvp-chip-gris{background:rgba(255,255,255,.08);color:var(--t2,#ddd);border-color:rgba(255,255,255,.15)}.cvp-chip-ama{background:#fef9c3;color:#713f12;border-color:#fde68a}'
    + '.cvp-chip-amb{background:rgba(245,158,11,.16);color:#FBBF24;border-color:rgba(245,158,11,.4)}.cvp-chip-roj{background:rgba(211,68,51,.16);color:#FF8A7A;border-color:rgba(211,68,51,.45)}'
    + '.cvp-chip-ver{background:rgba(40,134,91,.18);color:#6EE7B7;border-color:rgba(40,134,91,.45)}.cvp-tag{display:inline-block;font-size:9.5px;font-weight:700;padding:1px 7px;border-radius:20px;background:rgba(201,168,204,.18);color:#E9D5EB;border:1px solid rgba(201,168,204,.4);margin-right:4px}';
  function estilos() {
    if (typeof document === 'undefined' || document.getElementById('cvp-css')) return;
    var s = document.createElement('style'); s.id = 'cvp-css'; s.textContent = CSS; document.head.appendChild(s);
  }
  function icono(n) { return typeof raiz.gIcon === 'function' ? raiz.gIcon(n) : ''; }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  // Tarjeta completa de 6 pasos (ficha de Convenios).
  function html(r) {
    estilos();
    return '<div class="cvp" role="list" aria-label="Seguimiento de la cuota en Pagos">' + r.pasos.map(function (p, i) {
      // 28-12: el paso en curso «Transferido» se leía como si ya estuviera transferido.
      if (p.est === 'actual' && p.k === 'transf') p = { k: p.k, l: 'Falta transferencia', q: 'Del cliente', ic: p.ic, c: p.c, est: p.est };
      return '<div class="cvp-p ' + p.est + '" role="listitem" title="' + esc((i + 1) + '. ' + p.l + ' · ' + p.q + (p.est === 'ok' ? ' · listo' : p.est === 'actual' ? ' · en curso' : ' · pendiente')) + '">'
        + '<i class="ic ' + (p.est === 'pend' ? p.c : '') + '">' + icono(p.est === 'ok' ? 'check' : p.ic) + '</i><span><b>' + esc(p.l) + '</b><small>' + esc(p.q) + '</small></span></div>';
    }).join('') + (r.nota ? '<div class="cvp-nota">' + esc(r.nota) + '</div>' : '') + '</div>';
  }
  // Versión compacta: 6 puntos + chip (listas de Pagos / Aprobaciones).
  function mini(r) {
    estilos();
    var titulo = r.pasos.map(function (p, i) { return (i + 1) + '. ' + p.l + (p.est === 'ok' ? ' ✓' : p.est === 'actual' ? ' ←' : ''); }).join(' · ');
    return '<div><span class="cvp-tag">Cuota convenio</span><span class="cvp-mini" title="' + esc(titulo) + '">' + r.pasos.map(function (p) { return '<i class="' + p.est + '"></i>'; }).join('') + '</span></div>'
      + (r.chip ? '<span class="cvp-chip ' + r.chip.c + '">' + esc(r.chip.t) + '</span>' : '');
  }

  // 28-12 · Qué hacer ahora según el estado de la obligación. a:'pagar'|'registrar' = se hace aquí mismo, en Convenios
  // (CONV-PAGO-1, assets/convenio-pago.js); u = enlace a otra pantalla.
  function siguiente(ob, esMaster) {
    if (!esAbierta(ob)) return null;
    var g = '../reportes-pagos/index.html?ob=' + Number(ob.id), c = '../conciliacion/index.html?vista=obl';
    if (ob.estado === 'pendiente_fondos') return { t: 'El cliente aún no transfiere, o falta conciliar su transferencia contra esta cuota.', b: 'Ir a Conciliación →', u: c };
    if (ob.estado === 'parcialmente_conciliada') return { t: 'Falta completar la transferencia para poder pagar.', b: 'Ir a Conciliación →', u: c };
    if (ob.estado === 'requiere_revision') return { t: 'Hay que revisarla antes de seguir.', b: 'Ver en Pagos →', u: g };
    if (ob.estado === 'conciliada') return { t: '💰 Transferencia recibida: paga en Tesorería y envía el comprobante.', b: 'Pagar', a: 'pagar', ok: true };
    if (ob.estado === 'en_ejecucion') return { t: 'Falta subir el comprobante o enviarla a aprobación.', b: 'Continuar', a: 'pagar', ok: true };
    if (ob.estado === 'rechazada') return { t: 'Luciano la rechazó: corrige y vuelve a enviar.', b: 'Corregir', a: 'pagar', ok: true };
    if (ob.estado === 'pendiente_aprobacion') return esMaster ? { t: 'Esperando tu aprobación.', b: 'Ir a Aprobaciones →', u: '../pagos/index.html', ok: true } : { t: 'Enviada: esperando la aprobación de Luciano.', b: '', u: '' };
    if (ob.estado === 'aprobada') return { t: '✅ Aprobada: registra el pago y su asiento.', b: 'Registrar pago y asiento', a: 'registrar', ok: true };
    return null;
  }

  raiz.ConvPasos = { siguiente: siguiente, calcular: calcular, html: html, mini: mini, esAbierta: esAbierta, pagadaPorPagos: pagadaPorPagos, fechaValida: fechaValida, PASOS: PASOS };
  if (typeof module !== 'undefined' && module.exports) module.exports = raiz.ConvPasos;   // pruebas con node
})(typeof window !== 'undefined' ? window : globalThis);
