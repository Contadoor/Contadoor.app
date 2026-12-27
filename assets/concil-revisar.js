/* PAGOS-VINC-1 (27-12-2026) · Conciliación → «Pagos por revisar».
   Pagos anotados como TEXTO que no quedaron unidos a ninguna obligación ni factura: el sistema los sigue viendo como deuda.
   La persona elige a qué corresponde cada uno (hay sugerencia, nunca se aplica sola). Todo por RPC: concil_manual_pendientes (lectura),
   concil_manual_vincular (anula el texto y aplica el MISMO dinero, en una sola transacción) y concil_manual_revisar («no corresponde»). */
(function () {
  'use strict';
  var NOMBRE = { cotizaciones: 'Cotizaciones', f29: 'Impuestos (F29)', convenio: 'Convenio', factura: 'Factura', servicio_contadoor: 'Nuestros servicios', otro: 'Otro pago' };
  var ERR = { SOBRA_DINERO: 'Lo pagado supera lo que falta: actualiza la lista y vuelve a intentar.', TEXTO_NO_DISPONIBLE: 'Alguien ya cambió este pago: actualiza la lista.', TEXTO_DE_MAS: 'Con uno de los ingresos ya queda pagado: vincula los textos por separado.',
    DESTINO_NO_DISPONIBLE: 'Esa obligación o factura ya no está abierta: actualiza la lista.', DESTINO_SIN_SALDO: 'Eso ya está pagado: actualiza la lista.', TEXTO_REVISADO: 'Este pago está marcado como «no corresponde».' };
  var datos = null, grupos = [], ocupado = false, ctx = null;
  function fechaC(f) { f = String(f || ''); return f.slice(8, 10) + '-' + f.slice(5, 7) + '-' + f.slice(0, 4); }
  function clave(o) { return o ? o.destino + ':' + o.id : ''; }
  function etiqueta(o) { return (NOMBRE[o.tipo] || o.tipo) + (o.folio ? ' ' + o.folio : '') + (o.cuota ? ' cuota ' + o.cuota : '') + (o.periodo ? ' · ' + o.periodo : '') + ' · falta ' + ctx.ff(o.saldo); }
  function mensaje(e) { var m = String(e && e.message || ''), k = Object.keys(ERR).find(function (x) { return m.indexOf(x) === 0; }); return k ? ERR[k] : e && e.claro ? m : 'No sabemos si quedó registrado (sin respuesta). Vuelve a apretar el mismo botón: no se duplica.'; }
  // Textos del mismo cliente con la misma sugerencia van juntos (p. ej. 3 transferencias de las cotizaciones del mes).
  function agrupar(L) {
    var m = {}, out = [];
    L.forEach(function (x) {
      var s = clave(x.sugerida), k = s ? x.cliente_rut + '|' + s : 'id' + x.id, g = m[k];
      if (!g) { g = m[k] = { rut: x.cliente_rut, cliente: x.cliente, textos: [], opciones: x.opciones, sug: s, sel: s, total: 0, idem: null }; out.push(g); }
      g.textos.push(x); g.total += Number(x.monto);
    });
    return out;
  }
  function leer() { return ctx.rpc('concil_manual_pendientes', {}).then(function (j) { datos = Array.isArray(j) ? j : []; grupos = agrupar(datos); }); }
  function pintar(cont, q, c) {
    ctx = c; var h = ctx.hesc;
    if (!datos) {
      cont.innerHTML = '<div style="padding:30px;text-align:center;color:var(--tm)">Cargando…</div>';
      leer().then(function () { ctx.render(); }, function (e) { cont.innerHTML = '<div style="padding:30px;text-align:center;color:var(--red)">No se pudo cargar la lista' + (e && e.claro ? ': ' + h(e.message) : '') + '. Recarga la página.</div>'; });
      return;
    }
    var L = grupos.map(function (g, i) { return { g: g, i: i }; }).filter(function (x) { return !q || (x.g.rut + ' ' + x.g.cliente + ' ' + x.g.textos.map(function (t) { return t.concepto; }).join(' ')).toLowerCase().indexOf(q) >= 0; });
    ctx.meta(datos.length + ' pago(s) anotado(s) como texto · ' + grupos.filter(function (g) { return g.sug; }).length + ' con sugerencia');
    cont.innerHTML = '<div class="info-box" style="margin:10px 14px">Estos pagos ya están conciliados, pero como <b>texto</b>: el sistema no sabe qué se pagó y puede volver a cobrarlo. Elige a qué corresponde y aprieta <b>Vincular</b>. La plata no se mueve de cliente ni se duplica.</div>'
      + (L.length ? '<table><thead><tr><th>Cliente</th><th>Pago anotado</th><th style="text-align:right">Monto</th><th>Corresponde a</th><th></th></tr></thead><tbody>' + L.map(function (x) {
        var g = x.g, i = x.i;
        return '<tr><td>' + h(g.cliente) + '<div style="font-size:10px;color:var(--tm)">' + h(g.rut) + '</div></td><td>' + g.textos.map(function (t) { return h(t.concepto) + ' <span style="font-size:10px;color:var(--tm)">· ' + h(fechaC(t.fecha)) + (g.textos.length > 1 ? ' · ' + h(ctx.ff(t.monto)) : '') + '</span>'; }).join('<br>') + '</td>'
          + '<td style="text-align:right;font-weight:700;white-space:nowrap">' + h(ctx.ff(g.total)) + '</td>'
          + '<td>' + (g.opciones.length ? '<select aria-label="Corresponde a" onchange="ConcilRevisar.elegir(' + i + ',this.value)" style="width:100%;max-width:360px;font-size:12px;padding:6px 8px;border-radius:7px"><option value="">Elige…</option>' + g.opciones.map(function (o) { var k = clave(o); return '<option value="' + h(k) + '"' + (k === g.sel ? ' selected' : '') + '>' + h((k === g.sug ? '★ ' : '') + etiqueta(o)) + '</option>'; }).join('') + '</select>' : '<span style="color:var(--tm)">No tiene nada abierto</span>') + '</td>'
          + '<td style="white-space:nowrap">' + (g.opciones.length ? '<button class="btn-purple" style="font-size:12px;padding:6px 12px' + (g.sel ? '' : ';opacity:.4;cursor:not-allowed') + '" onclick="ConcilRevisar.vincular(' + i + ')"' + (g.sel ? '' : ' disabled title="Primero elige a qué corresponde"') + '>Vincular</button> ' : '') + '<button class="btn-s" onclick="ConcilRevisar.noCorresponde(' + i + ')">No corresponde</button></td></tr>';
      }).join('') + '</tbody></table>' : '<div style="padding:30px;text-align:center;color:var(--tm)">✓ No hay pagos por revisar.</div>');
  }
  function fin(ok) { ocupado = false; if (ok) { datos = null; ctx.recargar(); } }
  function elegir(i, v) { var g = grupos[i]; if (!g || ocupado) return; g.sel = v; g.idem = null; ctx.render(); }
  function vincular(i) {
    var g = grupos[i]; if (!g || ocupado || !g.sel) return;
    var o = g.opciones.find(function (x) { return clave(x) === g.sel; }); if (!o) return;
    var sobra = g.total - Number(o.saldo), falta = -sobra;
    if (!g.idem && !confirm(g.cliente + '\n\n' + ctx.ff(g.total) + ' → ' + etiqueta(o) + '\n\n' + (sobra > 0 ? 'Sobran ' + ctx.ff(sobra) + ': vuelven a «Por conciliar».\n' : falta > 0 ? 'Queda con abono: aún faltan ' + ctx.ff(falta) + '.\n' : 'Queda pagado completo.\n') + '\n¿Vincular?')) return;
    ocupado = true; g.idem = g.idem || ctx.nuevaClave();   // sin respuesta: el reintento usa la MISMA clave (la base no lo aplica dos veces)
    return ctx.rpc('concil_manual_vincular', { p_imputaciones: g.textos.map(function (t) { return t.id; }), p_destino: o.destino, p_destino_id: o.id, p_clave_idem: g.idem, p_acepta_sobrante: sobra > 0 })
      .then(function () { fin(true); }, function (e) { if (e && e.claro) g.idem = null; fin(false); alert(mensaje(e)); });
  }
  function noCorresponde(i) {
    var g = grupos[i]; if (!g || ocupado) return;
    var m = prompt('¿Qué es este pago? (mínimo 10 caracteres)\nQueda como está y sale de esta lista.'); if (m === null) return;
    if (m.trim().length < 10) { alert('Escribe al menos 10 caracteres.'); return; }
    ocupado = true;
    return g.textos.reduce(function (p, t) { return p.then(function () { return ctx.rpc('concil_manual_revisar', { p_imputacion_id: t.id, p_motivo: m.trim() }); }); }, Promise.resolve())
      .then(function () { fin(true); }, function (e) { fin(true); alert(mensaje(e)); });
  }
  // Al conciliar: ¿el texto que se va a anotar parece algo que está en la lista de pendientes?
  function pareceDeLista(t) { return /previred|cotiz|f-?29|impuesto|\biva\b|convenio|cuota|servicio|mensualidad|factura|\bplan\b/i.test(String(t || '').replace(/_/g, ' ')); }
  window.ConcilRevisar = { pintar: pintar, elegir: elegir, vincular: vincular, noCorresponde: noCorresponde, pareceDeLista: pareceDeLista, olvidar: function () { datos = null; } };
})();
