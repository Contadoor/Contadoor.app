/* ============================================================
   assets/concil-detalle.js — Detalle de un ingreso conciliado (CONC-VER-1, 21-12-2026). SOLO LECTURA.
   · ¿En qué se usó cada transferencia? Para cada ingreso de la cartola junta lo que se le aplicó desde las 3 fuentes:
       concil_operaciones            → obligaciones (IVA/F29, cotizaciones, pagos extraordinarios, convenios…)
       cobranza_pagos (VIGENTE)      → facturas de nuestros servicios (Cobranza)
       concil_imputaciones_manuales  → imputaciones manuales y clientes externos
     con el concepto legible, el monto de cada parte, quién lo concilió, cuándo y con qué criterio,
     y compara el total aplicado con el monto del ingreso (calza / sobra / falta).
   · Lee con la RLS vigente (Master, admin y rol pagos) y los nombres del equipo con la RPC existente equipo_nombres.
     No escribe nada y no llama ninguna RPC de escritura.
   · Lo usan: conciliacion/index.html (vista «Conciliados») y clientes/pagos-recibidos.js (ficha del cliente).
   Uso:
     ConcilDetalle.cargar(movimientos, {nombreClientePorId}) → Promise<{ [movimiento_id]: detalle }>
     ConcilDetalle.html(movimiento, detalle, {cliente}) → string HTML (datos escapados)
     ConcilDetalle.CATEGORIAS / ConcilDetalle.categoriaManual(texto) / ConcilDetalle.humanizar(texto)
   ============================================================ */
(function (raiz) {
  'use strict';
  if (raiz.ConcilDetalle) { if (typeof module !== 'undefined' && module.exports) module.exports = raiz.ConcilDetalle; return; }

  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  // Categorías del «estado de cuenta» (mismo orden en la ficha). Ícono + matiz propio (regla 13-oct: íconos con color).
  var CATEGORIAS = [
    { k: 'servicios', n: 'Nuestros servicios', ic: 'factura', c: 'cd-mor' },
    { k: 'impuestos', n: 'Impuestos (IVA / F29)', ic: 'iva', c: 'cd-cel' },
    { k: 'cotizaciones', n: 'Cotizaciones previsionales', ic: 'rrhh', c: 'cd-ver' },
    { k: 'convenios', n: 'Convenios (TGR)', ic: 'convenios', c: 'cd-ama' },
    { k: 'extras', n: 'Pagos extraordinarios', ic: 'maletin', c: 'cd-amb' }
  ];
  var CAT = {}; CATEGORIAS.forEach(function (c) { CAT[c.k] = c; });
  var CRITERIO = { exacto: 'Sugerencia exacta', manual: 'Montos a mano', antiguedad: 'Por antigüedad', cliente_indica: 'Lo indicó el cliente' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pesos(n) { n = Math.round(Number(n) || 0); return (n < 0 ? '-$' : '$') + Math.abs(n).toLocaleString('es-CL'); }
  function fechaHora(ts) {
    if (!ts) return '—'; var d = new Date(ts); if (isNaN(d.getTime())) return '—';
    try { return d.toLocaleString('es-CL', { timeZone: 'America/Santiago', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { return d.toISOString().slice(0, 16).replace('T', ' '); }
  }
  function fechaMov(fh) { if (!fh) return '—'; var d = String(fh).slice(0, 16).replace('T', ' '); return d.slice(8, 10) + '-' + d.slice(5, 7) + '-' + d.slice(0, 4) + (d.length > 10 ? ' ' + d.slice(11, 16) : ''); }
  // «2026-11» / «202611» / «11.2026» → «noviembre 2026»
  function mesTxt(p) {
    p = String(p || '').trim(); var m;
    if ((m = /^(\d{4})-?(\d{2})$/.exec(p))) return (MESES[Number(m[2]) - 1] || m[2]) + ' ' + m[1];
    if ((m = /^(\d{2})[.\-/](\d{4})$/.exec(p))) return (MESES[Number(m[1]) - 1] || m[1]) + ' ' + m[2];
    return p;
  }
  function icono(n, cls) { return '<i class="ic ' + (cls || '') + '">' + (raiz.gIcon ? raiz.gIcon(n) : '') + '</i>'; }

  // Imputaciones manuales (texto libre: «F29_10.2026», «PREVIRED_11.2026», «Plan mensual_10.2026», «Pie_Inicial_10.2026…»).
  // Orden importa: un abono «…F29_11.2026» es impuesto aunque diga «servicio».
  function categoriaManual(t) {
    t = String(t || '').toLowerCase();
    if (/convenio|pie[ _]?inicial|cuota|tgr/.test(t)) return 'convenios';
    if (/f\s*29|\biva\b|impuesto|ppm|f\s*22|renta/.test(t)) return 'impuestos';
    if (/previred|cotizaci/.test(t)) return 'cotizaciones';
    if (/plan|servicio|honorario|mensualidad|factura/.test(t)) return 'servicios';
    return 'extras';
  }
  function humanizar(t) {
    var s = String(t || '').trim(), m = /^(.*?)[_\s]+(\d{2})\.(\d{4})(.*)$/.exec(s);
    if (!m) return s;
    var base = m[1].replace(/_/g, ' ').trim(), b = base.toLowerCase();
    if (b === 'f29') base = 'IVA (F29)'; else if (b === 'previred') base = 'Cotizaciones (Previred)'; else if (/^nuestros servicios$/.test(b)) base = 'Nuestros servicios';
    else if (/^plan mensual$/.test(b)) base = 'Plan mensual';
    return base + ' · ' + mesTxt(m[2] + '.' + m[3]) + (m[4] ? ' ' + m[4].replace(/_/g, ' ').trim() : '');
  }
  function categoriaOb(o) {
    if (!o) return 'extras';
    if (o.tipo_obligacion === 'f29') return 'impuestos';
    if (o.tipo_obligacion === 'cotizaciones') return 'cotizaciones';
    if (o.tipo_obligacion === 'servicio_contadoor') return 'servicios';
    if (o.tipo_obligacion === 'convenio') return 'convenios';   // CONV-CUOTAS-1
    return /convenio|pie inicial|cuota|tgr/i.test(o.concepto || '') ? 'convenios' : 'extras';
  }
  function etiquetaOb(o, id) {
    if (!o) return 'Obligación #' + id;
    var mes = o.periodo ? mesTxt(o.periodo) : '';
    if (o.tipo_obligacion === 'f29') return 'IVA (F29)' + (mes ? ' · ' + mes : '');
    if (o.tipo_obligacion === 'cotizaciones') return 'Cotizaciones previsionales' + (mes ? ' · ' + mes : '');
    if (o.tipo_obligacion === 'servicio_contadoor') return 'Nuestros servicios' + (mes ? ' · ' + mes : '');
    return (o.concepto || 'Pago extraordinario') + (mes ? ' · ' + mes : '');
  }
  function etiquetaDoc(d, id) {
    if (!d) return 'Factura de nuestros servicios #' + id;
    var n = d.folio ? ' N° ' + d.folio : '', mes = d.periodo ? ' · ' + mesTxt(d.periodo) : '';
    if (d.origen === 'TRABAJO_ESPECIAL') return 'Trabajo especial · factura' + n + (d.concepto ? ' · ' + String(d.concepto).replace(/^Factura N° \d+ · /, '') : '');
    if (d.origen === 'SALDO_INICIAL') return 'Deuda inicial · ' + (d.concepto || 'servicios') + (d.folio ? ' (factura' + n + ')' : '');
    return 'Factura de nuestros servicios' + n + mes;
  }

  // ── Lectura ────────────────────────────────────────────────────────────────
  var LOTE = 100, _nombres = null, _promNombres = null;
  function getJSON(path) {
    if (typeof raiz.sbFetch !== 'function') return Promise.reject(new Error('sin sesión'));
    return raiz.sbFetch(path).then(function (r) { if (!r.ok) { var e = new Error('HTTP ' + r.status); e.status = r.status; throw e; } return r.json(); });
  }
  function porLotes(ids, fn) {
    var L = [], u = {}; ids.forEach(function (i) { i = Number(i); if (i > 0 && !u[i]) { u[i] = 1; L.push(i); } });
    var ps = []; for (var i = 0; i < L.length; i += LOTE) ps.push(fn(L.slice(i, i + LOTE).join(',')));
    return Promise.all(ps).then(function (rs) { return rs.reduce(function (a, b) { return a.concat(b || []); }, []); });
  }
  function nombres() {
    if (_nombres) return Promise.resolve(_nombres);
    if (_promNombres) return _promNombres;
    _promNombres = raiz.sbFetch('rpc/equipo_nombres', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
      .then(function (r) { return r.ok ? r.json() : []; })
      .catch(function () { return []; })
      .then(function (rows) { var m = {}; (Array.isArray(rows) ? rows : []).forEach(function (u) { if (u && u.id != null) m[Number(u.id)] = String(u.nombre || ''); }); _nombres = m; return m; });
    return _promNombres;
  }
  function nombreUsuario(id) { if (id == null) return '—'; var n = _nombres && _nombres[Number(id)]; return n || 'Usuario #' + id; }

  /** Lee y arma el detalle de cada ingreso. movs: filas de concil_movimientos (id, monto, cliente_rut…). */
  function cargar(movs, opts) {
    opts = opts || {};
    var ids = (movs || []).map(function (m) { return m.id; });
    if (!ids.length) return Promise.resolve({});
    var ops, cobs, mans;
    return Promise.all([
      porLotes(ids, function (l) { return getJSON('concil_operaciones?select=id,movimiento_id,aplicaciones,total,criterio,creada_por_usuario_id,created_at&anulada=eq.false&movimiento_id=in.(' + l + ')&order=id.asc'); }),
      porLotes(ids, function (l) { return getJSON('cobranza_pagos?select=id,cliente_id,movimiento_id,monto,aplicaciones_norm,registrado_por,registrado_at&estado=eq.VIGENTE&movimiento_id=in.(' + l + ')&order=id.asc'); }),
      // Las imputaciones manuales pueden no existir/no verse: no rompe el resto (se avisa en el detalle).
      porLotes(ids, function (l) { return getJSON('concil_imputaciones_manuales?select=id,movimiento_id,concepto,monto,creada_por_usuario_id,created_at,externo,externo_nombre,externo_rut&anulada=eq.false&movimiento_id=in.(' + l + ')&order=id.asc'); }).catch(function () { return null; }),
      nombres()
    ]).then(function (r) {
      ops = r[0]; cobs = r[1]; mans = r[2];
      var idOb = [], idDoc = [];
      ops.forEach(function (o) { (o.aplicaciones || []).forEach(function (a) { idOb.push(a.obligacion_id); }); });
      cobs.forEach(function (p) { (p.aplicaciones_norm || []).forEach(function (a) { idDoc.push(a.documento_id); }); });
      return Promise.all([
        porLotes(idOb, function (l) { return getJSON('obligaciones_pago?select=id,concepto,periodo,tipo_obligacion,area_origen&id=in.(' + l + ')'); }).catch(function () { return []; }),
        porLotes(idDoc, function (l) { return getJSON('cobranza_documentos?select=id,cliente_id,folio,periodo,concepto,origen&id=in.(' + l + ')'); }).catch(function () { return []; })
      ]);
    }).then(function (r) {
      var OB = {}, DOC = {}; r[0].forEach(function (o) { OB[o.id] = o; }); r[1].forEach(function (d) { DOC[d.id] = d; });
      var res = {};
      (movs || []).forEach(function (m) { res[m.id] = { partes: [], manualesOk: mans !== null }; });
      ops.forEach(function (o) {
        var d = res[o.movimiento_id]; if (!d) return;
        (o.aplicaciones || []).forEach(function (a) {
          var ob = OB[a.obligacion_id];
          d.partes.push({ fuente: 'op', ref: { f: 'op', id: o.id }, categoria: categoriaOb(ob), concepto: etiquetaOb(ob, a.obligacion_id), monto: Number(a.monto) || 0,
            usuario: nombreUsuario(o.creada_por_usuario_id), cuando: o.created_at, criterio: CRITERIO[o.criterio] || o.criterio || '—' });
        });
      });
      cobs.forEach(function (p) {
        var d = res[p.movimiento_id]; if (!d) return;
        var otra = opts.nombreClientePorId ? opts.nombreClientePorId(p.cliente_id, p.movimiento_id) : '';
        (p.aplicaciones_norm || []).forEach(function (a) {
          d.partes.push({ fuente: 'cob', ref: { f: 'cob', id: p.id }, categoria: 'servicios', concepto: etiquetaDoc(DOC[a.documento_id], a.documento_id), monto: Number(a.monto) || 0,
            usuario: nombreUsuario(p.registrado_por), cuando: p.registrado_at, criterio: 'Factura de Cobranza', otraEmpresa: otra || '' });
        });
      });
      (mans || []).forEach(function (x) {
        var d = res[x.movimiento_id]; if (!d) return;
        d.partes.push({ fuente: 'man', ref: { f: 'man', id: x.id }, categoria: x.externo ? 'extras' : categoriaManual(x.concepto), concepto: (x.externo ? 'Cliente externo · ' + (x.externo_nombre || '') + ' · ' : '') + humanizar(x.concepto), original: x.concepto,
          monto: Number(x.monto) || 0, usuario: nombreUsuario(x.creada_por_usuario_id), cuando: x.created_at, criterio: x.externo ? 'Cliente externo' : 'Imputación manual' });
      });
      Object.keys(res).forEach(function (k) {
        var d = res[k]; d.partes.sort(function (a, b) { return String(a.cuando || '') < String(b.cuando || '') ? -1 : String(a.cuando || '') > String(b.cuando || '') ? 1 : 0; });
        d.total = d.partes.reduce(function (s, p) { return s + p.monto; }, 0);
      });
      return res;
    });
  }

  /** Suma por categoría (para el estado de cuenta de la ficha). */
  function totalesPorCategoria(detalles) {
    var t = {}; CATEGORIAS.forEach(function (c) { t[c.k] = 0; });
    (detalles || []).forEach(function (d) { (d && d.partes || []).forEach(function (p) { t[p.categoria] = (t[p.categoria] || 0) + p.monto; }); });
    return t;
  }

  function balance(monto, total) {
    var dif = Math.round(Number(monto) || 0) - Math.round(Number(total) || 0);
    if (dif === 0) return { k: 'ok', txt: 'Calza: se aplicó todo el ingreso' };
    if (dif > 0) return { k: 'sobra', txt: 'Sobran ' + pesos(dif) + ' sin aplicar' };
    return { k: 'falta', txt: 'Faltan ' + pesos(-dif) + ': se aplicó más de lo recibido' };
  }

  /** HTML del detalle (todo dato escapado). opts.cliente = nombre del cliente a mostrar.
   *  opts.accion(parte) → HTML opcional al final de la fila (CONC-ANULAR-1: botón «Anular» en Conciliación; la ficha no lo pasa). */
  function html(m, d, opts) {
    estilos(); opts = opts || {};
    if (!d) return '<div class="cd-caja"><div class="cd-cargando">Cargando el detalle…</div></div>';
    if (d.error) return '<div class="cd-caja"><div class="cd-aviso roj">No se pudo leer el detalle. Recarga la página; si sigue, avísale a Luciano.</div></div>';
    var b = balance(m.monto, d.total);
    var h = '<div class="cd-caja ' + b.k + '">';
    h += '<div class="cd-cab">' + icono('banco', 'cd-cel') + '<div><b>' + esc(opts.cliente || 'Sin cliente') + '</b>'
      + '<span>Ingreso ' + esc(m.codigo || ('#' + m.id)) + ' · ' + esc(fechaMov(m.fecha_hora || m.fecha)) + ' · transfiere ' + esc(m.nombre_origen || '—') + ' (' + esc(m.rut_origen || '') + ')</span></div>'
      + '<div class="cd-monto"><small>Monto recibido</small>' + esc(pesos(m.monto)) + '</div></div>';
    if (!d.partes.length) h += '<div class="cd-aviso amb">Este ingreso no tiene partes aplicadas vigentes.</div>';
    else {
      h += '<table class="cd-t"><thead><tr><th class="izq">En qué se usó</th><th class="izq">Concilió</th><th class="izq">Cuándo</th><th class="izq">Criterio</th><th>Monto</th>' + (opts.accion ? '<th></th>' : '') + '</tr></thead><tbody>';
      d.partes.forEach(function (p) {
        var c = CAT[p.categoria] || CAT.extras;
        h += '<tr><td class="izq"><span class="cd-con">' + icono(c.ic, c.c) + '<span><span' + (p.original ? ' title="' + esc(p.original) + '"' : '') + '>' + esc(p.concepto) + '</span>'
          + '<small>' + esc(c.n) + (p.otraEmpresa ? ' · factura de ' + esc(p.otraEmpresa) : '') + '</small></span></span></td>'
          + '<td class="izq">' + esc(p.usuario) + '</td><td class="izq">' + esc(fechaHora(p.cuando)) + '</td><td class="izq">' + esc(p.criterio) + '</td>'
          + '<td class="cd-num">' + esc(pesos(p.monto)) + '</td>' + (opts.accion ? '<td class="cd-acc">' + opts.accion(p) + '</td>' : '') + '</tr>';
      });
      h += '</tbody></table>';
    }
    h += '<div class="cd-pie"><span>Total aplicado <b>' + esc(pesos(d.total)) + '</b> de ' + esc(pesos(m.monto)) + '</span>'
      + '<span class="cd-chip ' + b.k + '">' + icono(b.k === 'ok' ? 'check' : 'alerta') + esc(b.txt) + '</span></div>';
    if (d.manualesOk === false) h += '<div class="cd-aviso amb">No se pudieron leer las imputaciones manuales; el total puede estar incompleto.</div>';
    return h + '</div>';
  }

  function estilos() {
    if (!raiz.document || raiz.document.getElementById('cd-css')) return;
    var s = raiz.document.createElement('style'); s.id = 'cd-css';
    s.textContent = [
      '.cd-caja{--c:92,200,255;position:relative;overflow:hidden;margin:6px 0 10px;padding:16px 18px 14px;border-radius:18px;color:#F3E9F4;font-size:12.5px;text-align:left;background:linear-gradient(155deg,rgba(var(--c),.26) 0%,rgba(var(--c),.09) 45%,rgba(255,255,255,.02) 100%),#160B1A;border:1px solid rgba(var(--c),.40);box-shadow:inset 0 1px 0 rgba(255,255,255,.20),0 14px 32px rgba(12,7,14,.35);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}',
      '.cd-caja::before{content:"";position:absolute;top:-90px;right:-70px;width:240px;height:240px;border-radius:50%;background:radial-gradient(circle,rgba(var(--c),.40),transparent 68%);pointer-events:none}.cd-caja::after{content:"";position:absolute;inset:0;border-radius:inherit;background:linear-gradient(180deg,rgba(255,255,255,.07),transparent 38%);pointer-events:none}.cd-caja>*{position:relative;z-index:1}',
      '.cd-caja.ok{--c:95,207,156}.cd-caja.sobra{--c:242,184,75}.cd-caja.falta{--c:236,120,104}',
      '.cd-cab{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px}.cd-cab b{display:block;font:800 14px var(--g-titulo,Montserrat,sans-serif)}.cd-cab span{color:#C9A8CC;font-size:11.5px}',
      '.cd-monto{margin-left:auto;text-align:right;font:800 16px var(--g-titulo,Montserrat,sans-serif);font-variant-numeric:tabular-nums}.cd-monto small{display:block;font:600 10px Inter,sans-serif;color:#C9A8CC;text-transform:uppercase;letter-spacing:.5px}',
      '.cd-caja .ic{display:inline-flex;align-items:center;justify-content:center;font-style:normal;line-height:0;width:28px;height:28px;border-radius:9px;flex:0 0 auto}.cd-caja .ic .g-ic{width:16px;height:16px}',
      '.cd-cel{color:#5CC8FF;background:rgba(92,200,255,.16)}.cd-cab>.ic{width:38px;height:38px;border-radius:12px;box-shadow:inset 0 1px 0 rgba(255,255,255,.18)}.cd-ama{color:#FFD24D;background:rgba(255,210,77,.16)}.cd-amb{color:#FFC85A;background:rgba(255,200,90,.16)}',
      '.cd-ver{color:#46D69A;background:rgba(70,214,154,.16)}.cd-mor{color:#E39BE5;background:rgba(227,155,229,.16)}',
      '.cd-t{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}.cd-t th{font-size:10px;text-transform:uppercase;letter-spacing:.4px;color:#C9A8CC;padding:6px 8px;text-align:right;border-bottom:1px solid #4A2B50;background:transparent}',
      '.cd-t{border-collapse:separate;border-spacing:0 6px}.cd-t th{border-bottom:0!important}.cd-t td{padding:9px 10px;background:rgba(255,255,255,.045);border-top:1px solid rgba(255,255,255,.08);border-bottom:1px solid rgba(255,255,255,.04);text-align:right;vertical-align:middle}.cd-t td:nth-child(3){white-space:nowrap}.cd-t td:first-child{border-radius:12px 0 0 12px;min-width:200px;border-left:1px solid rgba(255,255,255,.06)}.cd-t td:last-child{border-radius:0 12px 12px 0;border-right:1px solid rgba(255,255,255,.06)}.cd-t tr:hover td{background:rgba(var(--c),.10)}',
      '.cd-anu{display:inline-flex;align-items:center;padding:7px 14px;border-radius:999px;border:1px solid rgba(255,138,122,.45);background:rgba(255,138,122,.12);color:#FFB3A8;font:700 12px Inter,sans-serif;cursor:pointer;white-space:nowrap}.cd-anu:hover,.cd-anu:focus-visible{background:rgba(255,138,122,.24)}.cd-acc{width:1%}',
      '.cd-x{}.cd-t .izq{text-align:left}.cd-num{font-family:var(--mono,monospace);font-weight:700;white-space:nowrap}',
      '.cd-con{display:flex;align-items:center;gap:8px}.cd-con small{display:block;color:#C9A8CC;font-size:10.5px}',
      '.cd-pie{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:8px;padding-top:10px;border-top:1px solid rgba(var(--c),.25)}.cd-pie b{font-variant-numeric:tabular-nums}',
      '.cd-chip{display:inline-flex;align-items:center;gap:6px;margin-left:auto;padding:3px 12px 3px 4px;border-radius:999px;font-weight:700;font-size:12px}.cd-chip .ic{width:22px;height:22px;border-radius:50%}.cd-chip .ic .g-ic{width:13px;height:13px}',
      '.cd-chip.ok{background:rgba(70,214,154,.14);color:#46D69A}.cd-chip.sobra{background:rgba(255,200,90,.14);color:#FFC85A}.cd-chip.falta{background:rgba(255,138,122,.14);color:#FF8A7A}',
      '.cd-aviso{margin-top:8px;font-size:12px}.cd-aviso.amb{color:#FFC85A}.cd-aviso.roj{color:#FF8A7A}.cd-cargando{color:#C9A8CC;padding:6px 0}'
    ].join('\n');
    raiz.document.head.appendChild(s);
  }

  raiz.ConcilDetalle = { cargar: cargar, html: html, estilos: estilos, totalesPorCategoria: totalesPorCategoria, balance: balance,
    CATEGORIAS: CATEGORIAS, categoriaManual: categoriaManual, categoriaOb: categoriaOb, humanizar: humanizar, mesTxt: mesTxt, pesos: pesos, esc: esc, icono: icono };
  if (typeof module !== 'undefined' && module.exports) module.exports = raiz.ConcilDetalle;   // pruebas con node
})(typeof window !== 'undefined' ? window : globalThis);
