/* ============================================================
   panel-de-control/pendientes-anteriores.js — PEND-ANT-1 (19-12-2026)
   Pendientes de MESES ANTERIORES (F29 y cotizaciones) en el reporte mensual al cliente.
   1) Gestoor PROPONE solo lo confirmado en Pagos (RPC reporte_pendientes_anteriores, solo lectura).
   2) La analista confirma o quita ANTES de cerrar el reporte; lo confirmado se guarda en reportes_mensuales.atrasos.
   3) El reporte muestra lo guardado, agrupado por concepto (máx. una tarjeta por F29 y otra por cotizaciones).
   Fail-closed: si la consulta falla o responde algo inesperado, no se propone nada y el reporte queda con lo ya confirmado.
   Nunca incluye nuestros servicios (eso lo cobra Cobranza). Previred aún no se guarda en la base: sin datos.
   ============================================================ */
(function (root) {
  'use strict';
  var MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  var TIPO = {
    f29: { concepto: 'F29', singular: 'F29 atrasado', plural: 'F29 atrasados', donde: 'sii.cl' },
    cotizaciones: { concepto: 'Cotizaciones', singular: 'Cotizaciones atrasadas', plural: 'Cotizaciones atrasadas', donde: 'Previred' }
  };
  var RE_PER = /^\d{4}-(0[1-9]|1[0-2])$/, RE_FECHA = /^\d{4}-\d{2}-\d{2}$/;

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function pesos(n) { return '$' + Math.round(n).toLocaleString('es-CL'); }
  function perTxt(p) { return MES[Number(p.slice(5, 7)) - 1] + ' ' + p.slice(0, 4); }
  function fechaTxt(f) { return Number(f.slice(8, 10)) + ' ' + MES[Number(f.slice(5, 7)) - 1]; }
  function montoOk(m) { return typeof m === 'number' && Number.isSafeInteger(m) && m > 0; }
  // R6.1 (REPORTE-ENVIO-1): mismo contrato que el bloque «Pendiente de meses anteriores» del cierre: total = monto + reajuste + intereses,
  // enteros seguros ≥ 0 (ausentes = 0). Un componente inválido deja el atraso FUERA de la suma (y el cierre lo bloquea: PENDIENTES_INVALIDOS).
  function compOk(v) { return v === undefined || v === null || (typeof v === 'number' && Number.isSafeInteger(v) && v >= 0); }
  function totalDe(a) {
    if (!a || !montoOk(a.monto) || !compOk(a.reajuste) || !compOk(a.intereses)) return null;
    var t = a.monto + (a.reajuste || 0) + (a.intereses || 0); return Number.isSafeInteger(t) ? t : null;
  }

  // Respuesta de la RPC → propuesta validada. Cualquier cosa inesperada lanza (no se propone nada).
  function normalizar(json) {
    if (!json || json.version !== 'PEND-ANT-1' || !Array.isArray(json.items) || !RE_PER.test(json.periodo || '')) throw new Error('respuesta inesperada del servidor');
    var vistos = {};
    var items = json.items.map(function (x) {
      var m = x && x.monto;   // número JSON entero; un texto («60000») no se acepta
      if (!x || !Number.isSafeInteger(x.obligacion_id) || !TIPO[x.tipo] || !RE_PER.test(x.periodo || '') || !(x.periodo < json.periodo)
          || !RE_FECHA.test(x.vencimiento || '') || !montoOk(m) || vistos[x.obligacion_id]) throw new Error('pendiente con datos inválidos');
      vistos[x.obligacion_id] = true;
      return { obligacion_id: x.obligacion_id, tipo: x.tipo, concepto: TIPO[x.tipo].concepto, periodo: x.periodo, monto: m, vence: x.vencimiento };
    });
    return { periodo: json.periodo, items: items, enRevision: Number(json.en_revision) || 0, previred: json.previred || 'sin_datos' };
  }

  // Filas para la analista: une lo guardado en el reporte con lo propuesto hoy.
  // propuesto y guardado → marcado · solo propuesto → marcado (sin confirmar) · guardado que ya no figura pendiente → desmarcado.
  function conciliar(guardados, propuestos) {
    var filas = [], porId = {};
    (propuestos || []).forEach(function (p) { var f = { atraso: p, propuesto: true, guardado: false, marcado: true }; porId[p.obligacion_id] = f; filas.push(f); });
    (guardados || []).forEach(function (g) {
      if (g && g.obligacion_id != null && porId[g.obligacion_id]) { porId[g.obligacion_id].guardado = true; return; }
      var manual = !g || g.obligacion_id == null;   // atraso antiguo sin obligación: se respeta tal cual
      filas.push({ atraso: g, propuesto: false, guardado: true, marcado: manual, manual: manual });
    });
    return filas;
  }
  function aAtrasos(filas) {
    return filas.filter(function (f) { return f.marcado; }).map(function (f) {
      var a = f.atraso; if (f.manual) return a;
      // R6.1: forma completa del bloque del cierre. Reajuste e intereses en 0 hasta que se confirmen (la notificación de giro del SII
      // NO acredita deuda ni importe: girado=false; el conector TGR es otra fase).
      return { obligacion_id: a.obligacion_id, tipo: a.tipo, concepto: a.concepto, periodo: a.periodo, monto: a.monto, reajuste: 0, intereses: 0,
               girado: false, folio_giro: null, vence: a.vence, fuente: 'PEND-ANT-1' };
    });
  }
  function total(atrasos) { return (atrasos || []).reduce(function (s, a) { var t = totalDe(a); return s + (t === null ? 0 : t); }, 0); }
  function clave(atrasos) { return (atrasos || []).map(function (a) { return a.obligacion_id != null ? 'o' + a.obligacion_id + ':' + a.monto : 'm' + JSON.stringify(a); }).sort().join('|'); }

  function listaMeses(ps) {
    var anios = {}; ps.forEach(function (p) { anios[p.slice(0, 4)] = 1; });
    var mismoAnio = Object.keys(anios).length === 1;
    var t = ps.map(function (p) { return mismoAnio ? MES[Number(p.slice(5, 7)) - 1] : perTxt(p); });
    var s = t.length === 1 ? t[0] : t.slice(0, -1).join(', ') + ' y ' + t[t.length - 1];
    return mismoAnio ? s + ' ' + ps[0].slice(0, 4) : s;
  }
  // Ítems del reporte: una tarjeta por concepto (compacto). Los atrasos antiguos sin tipo siguen como antes, uno por uno.
  function itemsReporte(atrasos, paga) {
    var grupos = {}, out = [];
    (atrasos || []).forEach(function (a) {
      if (totalDe(a) === null) return;
      if (!TIPO[a.tipo] || !RE_PER.test(a.periodo || '')) {
        out.push({ tipo: 'deuda', titulo: (a.concepto || 'Obligación') + (a.periodo ? ' ' + a.periodo : '') + ' (atrasado)', detalle: 'Obligación de un período anterior pendiente de pago', monto: totalDe(a), atrasado: true, paga: paga, donde: /previred|cotiz/i.test(a.concepto || '') ? 'Previred' : 'sii.cl' });
        return;
      }
      (grupos[a.tipo] = grupos[a.tipo] || []).push(a);
    });
    ['f29', 'cotizaciones'].forEach(function (t) {
      var g = grupos[t]; if (!g) return;
      g.sort(function (x, y) { return x.periodo < y.periodo ? -1 : x.periodo > y.periodo ? 1 : 0; });
      var monto = g.reduce(function (s, a) { return s + totalDe(a); }, 0);
      var detalle = g.length === 1
        ? (RE_FECHA.test(g[0].vence || '') ? 'Venció el ' + fechaTxt(g[0].vence) + ' · ' : '') + 'aún sin pago registrado'
        : g.map(function (a) { return MES[Number(a.periodo.slice(5, 7)) - 1] + ' ' + pesos(totalDe(a)); }).join(' · ') + ' · aún sin pago registrado';
      out.unshift({ tipo: 'deuda', titulo: (g.length === 1 ? TIPO[t].singular : TIPO[t].plural) + ' · ' + listaMeses(g.map(function (a) { return a.periodo; })),
        detalle: detalle, monto: monto, atrasado: true, paga: paga, donde: TIPO[t].donde });
    });
    return out;
  }

  // ── UI en la vista del reporte (Panel). ctx: {reporte, rpc(id)→Promise<json>, guardar(atrasos)→Promise, alGuardar()} ──
  function textoError(e) {
    var m = String(e && e.message || e);
    if (/PGRST202|404/.test(m)) return 'La consulta de pendientes aún no está instalada en el servidor.';
    if (/SIN_PERMISO/.test(m)) return 'Solo el Master o el analista contable asignado pueden revisar los pendientes.';
    return 'No se pudo consultar los pendientes (' + m + ').';
  }
  function montar(cont, ctx) {
    var r = ctx.reporte, cerrado = !!r.cierreVigente, guardados = Array.isArray(r.atrasos) ? r.atrasos : [];
    var caja = function (html) { cont.innerHTML = '<div style="padding:8px 14px;border-bottom:1px solid var(--bdr);font-size:12px">'
      + '<b style="color:var(--p)">⚠️ Pendientes de meses anteriores</b> ' + html + '</div>'; };
    caja('<span style="color:var(--tm)">⏳ consultando…</span>');
    return Promise.resolve().then(function () { return ctx.rpc(r.id); }).then(normalizar).then(function (prop) {
      var filas = conciliar(guardados, prop.items);
      var notas = [];
      if (prop.enRevision) notas.push(prop.enRevision + ' en revisión en Pagos (no se proponen)');
      if (prop.previred === 'sin_datos') notas.push('Previred aún no se lee: solo cuentan las cotizaciones registradas en Pagos');
      if (!filas.length) { caja('<span style="color:var(--tm)">Sin pendientes confirmados.' + (notas.length ? ' ' + esc(notas.join(' · ')) : '') + '</span>'); return; }
      var h = cerrado ? '<span style="color:var(--tm)">· reporte publicado: no se cambia</span>' : '<span style="color:var(--tm)">· solo lo marcado y confirmado entra al reporte y al total</span>';
      h += '<div style="margin-top:6px">' + filas.map(function (f, i) {
        var a = f.atraso || {}, tag = f.manual ? 'manual' : f.propuesto && f.guardado ? 'en el reporte' : f.propuesto ? 'propuesto · sin confirmar' : 'ya no figura pendiente';
        var txt = (a.concepto || 'Obligación') + (RE_PER.test(a.periodo || '') ? ' ' + perTxt(a.periodo) : a.periodo ? ' ' + a.periodo : '') + (RE_FECHA.test(a.vence || '') ? ' · venció ' + fechaTxt(a.vence) : '');
        return '<label style="display:flex;gap:8px;align-items:center;padding:2px 0"><input type="checkbox" data-i="' + i + '"' + (f.marcado ? ' checked' : '') + (cerrado ? ' disabled' : '') + '>'
          + '<span>' + esc(txt) + ' · <b>' + esc(montoOk(a.monto) ? pesos(a.monto) : '—') + '</b></span><span style="color:var(--tm);font-size:11px">(' + esc(tag) + ')</span></label>';
      }).join('') + '</div>';
      if (notas.length) h += '<div style="color:var(--tm);font-size:11px;margin-top:4px">' + esc(notas.join(' · ')) + '</div>';
      if (!cerrado) h += '<div style="margin-top:6px"><button class="btn-s btn-sm" data-pa="ok">Confirmar en el reporte</button> <span data-pa="msg" style="font-size:11px"></span></div>';
      caja(h);
      if (cerrado) return;
      var btn = cont.querySelector('[data-pa="ok"]'), msg = cont.querySelector('[data-pa="msg"]');
      var refrescar = function () { btn.disabled = clave(aAtrasos(filas)) === clave(guardados); };
      Array.prototype.forEach.call(cont.querySelectorAll('input[data-i]'), function (c) {
        c.onchange = function () { filas[Number(c.getAttribute('data-i'))].marcado = c.checked; refrescar(); };
      });
      refrescar();
      btn.onclick = function () {
        var nuevos = aAtrasos(filas);
        btn.disabled = true; msg.style.color = 'var(--tm)'; msg.textContent = 'Guardando…';
        Promise.resolve().then(function () { return ctx.guardar(nuevos); }).then(function () { if (ctx.alGuardar) ctx.alGuardar(nuevos); })
          .catch(function (e) { msg.style.color = 'var(--red)'; msg.textContent = '❌ No se guardó: ' + (e && e.message || e); refrescar(); });
      };
    }).catch(function (e) {
      caja('<span style="color:var(--amber)">' + esc(textoError(e)) + ' El reporte queda con lo ya confirmado' + (guardados.length ? ' (' + guardados.length + ')' : '') + '.</span>');
    });
  }

  var api = { totalDe: totalDe, normalizar: normalizar, conciliar: conciliar, aAtrasos: aAtrasos, total: total, clave: clave, itemsReporte: itemsReporte, montar: montar };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.GestoorPendAnt = api;
})(typeof window !== 'undefined' ? window : globalThis);
