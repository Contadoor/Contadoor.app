/* PAGOS-SEG-1 (30-12-2026) · Seguimiento del pago de cotizaciones e IVA dentro de Remuneraciones y Contable.
   Una sola casilla bajo la fila del cliente, y solo cuando hay algo que hacer: paga directo, postergación, monto distinto o comprobante por subir.
   La base decide todo (permiso, montos, fechas y correos); aquí solo se muestra y se pide. Mientras el seguimiento esté apagado no hay fichas y no se ve nada. */
(function () {
  var _f = {}, _per = null, _seq = 0, _err = false, _abierto = {}, _borr = {}, _env = {}, _msg = {}, _pintar = null, _sim = {}, _simP = null;
  var COLS = 'id,cliente_rut,reporte_id,concepto,quien_paga,periodo,monto_original,intereses,vence,postergado_hasta,estado,motivo_revision,previred_estado,previred_monto,previred_leido_at,previred_error,revisar_ya,pagado_monto,pagado_fuente,comprobante_el,comprobante_path';
  var esc = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); };
  var plata = function (n) { return '$' + Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
  var fecha = function (d) { return String(d || '').slice(0, 10).split('-').reverse().join('-'); };
  var ico = function (n) { return typeof gIcon === 'function' ? gIcon(n) : ''; };
  var hoy = function () { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); };
  var cuando = function (t) { return new Intl.DateTimeFormat('es-CL', { timeZone: 'America/Santiago', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(t)); };
  function leerError(r) { return r.json().catch(function () { return {}; }).then(function (j) { var m = String(j.message || 'Error ' + r.status); if (/^SIN_PERMISO/.test(m)) m = 'Solo la analista asignada o el Master puede hacerlo.'; throw new Error(m.replace(/^[A-Z_]+: /, '')); }); }
  function de(rep, concepto) { return rep && rep.id != null && _per === rep.periodo ? _f[concepto + ':' + rep.id] || null : null; }
  function debe(s) { return s.postergado_hasta ? (s.intereses == null ? null : Number(s.monto_original) + Number(s.intereses)) : Number(s.monto_original); }
  function porId(id) { for (var k in _f) if (Number(_f[k].id) === Number(id)) return _f[k]; return null; }
  function pinta() { if (_pintar) _pintar(); }

  // ALCANCE (R3): la base dice qué empresas usan el flujo nuevo (interruptor + lista). Las demás, y todas si no se puede leer, conservan el flujo anterior.
  var nrut = function (r) { return String(r == null ? '' : r).replace(/[.\s]/g, '').toUpperCase(); };
  function simple(rut) { return _sim[nrut(rut)] === true; }
  function simples() {
    if (_simP) return _simP;
    _simP = sbFetch('rpc/cotizaciones_flujo_simple', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
      .then(function (r) { return r.status === 404 ? [] : r.ok ? r.json() : leerError(r); })
      .then(function (l) { if (!Array.isArray(l)) throw new Error('respuesta inesperada'); var m = {}; l.forEach(function (x) { m[nrut(x)] = true; }); _sim = m; _simP = null; return l.length; })
      .catch(function (e) { _sim = {}; _simP = null; throw e; });
    return _simP;
  }

  function cargar(periodo, pintar) {
    var seq = ++_seq; _pintar = pintar || _pintar;
    if (_per !== periodo) { _f = {}; _per = periodo; _err = false; _abierto = {}; _borr = {}; _msg = {}; }
    if (!periodo) return Promise.resolve();
    return simples().then(function (n) { return !n ? { ok: true, status: 200, json: function () { return []; } } : sbFetch('pagos_seguimiento?select=' + COLS + '&concepto=in.(cotizaciones,f29)&estado=neq.anulado&periodo=eq.' + encodeURIComponent(periodo) + '&order=id.asc&limit=1000'); }).then(function (r) {
      if (r.status === 404) return [];           // el seguimiento aún no está instalado
      return r.ok ? r.json() : leerError(r);
    }).then(function (filas) { if (seq !== _seq) return; var m = {}; (filas || []).forEach(function (s) { if (simple(s.cliente_rut)) m[s.concepto + ':' + s.reporte_id] = s; }); _f = m; _err = false; pinta(); })
      .catch(function (e) { if (seq !== _seq) return; console.error('[seguimiento de pagos]', e); _err = true; pinta(); });
  }

  /** Aprobaciones: varios meses a la vez, por reporte. Solo informa; si falla, no estorba (el Master igual cuadra con el banco). */
  function cargarReportes(ids, pintar) {
    var seq = ++_seq, u = (ids || []).map(Number).filter(function (x, i, a) { return x > 0 && a.indexOf(x) === i; }).slice(0, 300); _f = {}; _per = null; _pintar = pintar; if (!u.length) return Promise.resolve();
    return sbFetch('pagos_seguimiento?select=' + COLS + '&concepto=eq.cotizaciones&reporte_id=in.(' + u.join(',') + ')').then(function (r) { return r.ok ? r.json() : r.status === 404 ? [] : leerError(r); })
      .then(function (fs) { if (seq !== _seq || !fs.length) return; fs.forEach(function (s) { if (simple(s.cliente_rut)) _f['cotizaciones:' + s.reporte_id] = s; }); pinta(); }).catch(function (e) { console.error('[seguimiento de pagos]', e); });
  }

  function lectura(s) {
    if (s.previred_error === 'SIN_CONEXION') return 'Esta empresa no está conectada a Previred: conéctala en su ficha para que se revise sola.';
    if (s.previred_error === 'CLAVE_RECHAZADA') return 'Previred rechazó la clave: vuelve a conectarla en su ficha.';
    if (s.revisar_ya) return 'Revisión pedida: el resultado aparece en unos minutos.';
    if (!s.previred_leido_at) return 'Aún no revisamos Previred.';
    return 'Previred, revisado el ' + cuando(s.previred_leido_at) + ': ' + (s.previred_estado === 'pagada' ? 'pagado ' + plata(s.previred_monto) : 'todavía sin pago') + '.';
  }
  function btn(s, que, texto, icono, sec) { return '<button class="' + (sec ? 'btn-s' : 'btn-p') + '" ' + (_env[s.id] ? 'disabled ' : '') + 'onclick="event.stopPropagation();PagosSeg.' + que + '(' + Number(s.id) + ')">' + ico(icono) + ' ' + texto + '</button>'; }
  function diasPostergar(s) { var p = s.vence.slice(0, 8), o = []; for (var d = 25; d <= 30; d++) { var f = p + d, x = new Date(f + 'T12:00:00Z'); if (x.toISOString().slice(0, 10) === f && x.getUTCDay() % 6 && f >= hoy()) o.push(f); } return o; }
  function campo(s, k, tipo, etq, ph) { return '<label class="ps-c">' + etq + '<input ' + (tipo === 'monto' ? 'inputmode="numeric" ' : 'maxlength="300" ') + 'placeholder="' + esc(ph || '') + '" value="' + esc((_borr[s.id] || {})[k] || '') + '" oninput="PagosSeg.borrador(' + Number(s.id) + ',\'' + k + '\',this.value)"></label>'; }
  function formPostergar(s) {
    var ds = diasPostergar(s), b = _borr[s.id] || (_borr[s.id] = {}); if (!ds.length) return '<div class="ps-f">Ya no quedan fechas para postergar este mes.</div>';
    if (ds.indexOf(b.fecha) < 0) b.fecha = ds[ds.length - 1];
    return '<div class="ps-f"><label class="ps-c">Nueva fecha de pago<select onchange="PagosSeg.borrador(' + Number(s.id) + ',\'fecha\',this.value)">' + ds.map(function (d) { return '<option value="' + d + '"' + (d === b.fecha ? ' selected' : '') + '>' + fecha(d) + '</option>'; }).join('') + '</select></label>'
      + campo(s, 'total', 'monto', 'Total que muestra Previred ese día', 'Ej.: ' + plata(Number(s.monto_original) + 1000))
      + '<label class="ps-ok"><input type="checkbox" ' + (b.declarado ? 'checked ' : '') + 'onchange="PagosSeg.borrador(' + Number(s.id) + ',\'declarado\',this.checked)"> Ya las declaré en Previred</label>'
      + btn(s, 'postergar', 'Guardar y avisar al cliente', 'calendario') + '</div><small>Si aún no tienes el total, déjalo vacío: te lo recordaremos antes de la fecha.</small>';
  }
  function formValidar(s) {
    var b = _borr[s.id] || (_borr[s.id] = {}); if (b.monto == null) b.monto = String(s.previred_estado === 'pagada' && s.previred_monto ? s.previred_monto : debe(s) || '');
    return '<div class="ps-f">' + campo(s, 'monto', 'monto', 'Monto pagado') + campo(s, 'nota', 'texto', 'Nota (obligatoria si el monto es distinto)', 'Ej.: incluye recargos') + btn(s, 'validar', 'Validar pago y cerrar', 'check') + '</div>';
  }

  // obligacionId: pago de Gestoor, necesario solo para guardar el comprobante.
  function caja(rep, concepto, obligacion) {
    var s = de(rep, concepto); if (!s) return '';
    var cot = concepto === 'cotizaciones', directo = s.quien_paga === 'cliente', d = debe(s), t = '', sub = [], acc = '', form = '', monto = d == null ? s.monto_original : d, mal = false, ab = _abierto[s.id];
    if (s.estado === 'pagado') {
      if (directo || !cot || !obligacion || obligacion.estado !== 'finalizada' || obligacion.comprobante_path || s.comprobante_path) return '';
      t = 'Sube el comprobante de Previred'; monto = s.pagado_monto; sub.push('Al cliente le llega solo por correo el ' + fecha(s.comprobante_el) + '.');
      acc = '<label class="btn-p" style="cursor:pointer" onclick="event.stopPropagation()">' + ico('subir') + (_env[s.id] ? ' Subiendo…' : ' Subir comprobante') + '<input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" hidden ' + (_env[s.id] ? 'disabled ' : '') + 'onchange="PagosSeg.comprobante(' + Number(s.id) + ',' + Number(obligacion.id) + ',this.files[0])"></label>';
    } else if (s.estado === 'fondos') return '';
    else if (s.estado === 'revisar' && s.motivo_revision === 'MONTO_DISTINTO') {
      mal = true; t = 'Pagó un monto distinto'; monto = s.previred_monto; var dif = Number(s.previred_monto) - Number(d || s.monto_original);
      sub.push('Previred muestra ' + plata(s.previred_monto) + ' y esperábamos ' + plata(d || s.monto_original) + ': ' + (dif > 0 ? plata(dif) + ' de más.' : plata(-dif) + ' de menos.')); form = formValidar(s);
    } else {
      if (s.estado === 'revisar') { mal = true; t = 'Venció la postergación y no vemos el pago'; sub.push('Ese monto ya no sirve: elige otra fecha e ingresa el nuevo total.'); }
      else if (s.postergado_hasta) { t = 'Postergado al ' + fecha(s.postergado_hasta); sub.push(d == null ? 'Falta ingresar el total de Previred con intereses.' : 'Incluye ' + plata(s.intereses) + ' de intereses. Sirve solo para esa fecha.'); mal = d == null; }
      else if (directo) { t = cot ? 'Paga directo en Previred' : 'Paga directo su IVA en el SII'; sub.push('Vence el ' + fecha(s.vence) + '. ' + (cot ? 'Se cierra solo cuando Previred lo muestre pagado.' : 'El SII no informa el pago: valídalo cuando el cliente lo confirme.')); }
      else if (!cot) return '';
      else { t = 'Esperando la transferencia'; sub.push('Vence el ' + fecha(s.vence) + '.'); }
      if (cot && directo) sub.push(lectura(s));
      if (cot && directo && s.previred_error !== 'CLAVE_RECHAZADA' && !s.revisar_ya) acc += btn(s, 'revisar', 'Revisar ahora', 'repetir', 1);
      if (cot) acc += btn(s, 'abrirPostergar', s.postergado_hasta ? 'Cambiar fecha o total' : 'Postergar', 'calendario', 1);
      if (directo) acc += btn(s, 'abrirValidar', 'Ya pagó', 'check', 1);
      form = ab === 'postergar' ? formPostergar(s) : ab === 'validar' && directo ? formValidar(s) : '';
    }
    return '<div class="ps-caja' + (mal ? ' mal' : '') + '" onclick="event.stopPropagation()"><div class="ps-l"><div class="ps-t"><b>' + t + '</b>' + sub.map(function (x) { return '<small>' + esc(x) + '</small>'; }).join('') + '</div><div class="ps-m">' + plata(monto) + '</div><div class="ps-a">' + acc + '</div></div>'
      + form + (_msg[s.id] ? '<small role="alert" class="ps-e">' + esc(_msg[s.id]) + '</small>' : '') + '</div>';
  }

  function pedir(id, rpc, cuerpo, aviso) {
    if (_env[id]) return Promise.resolve(); var per = _per; _env[id] = true; delete _msg[id]; pinta();
    return sbFetch('rpc/' + rpc, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) }).then(function (r) { return r.ok ? r.json() : leerError(r); })
      .then(function (x) { if (!x || x.ok !== true) throw new Error('La base no confirmó el cambio.'); delete _abierto[id]; delete _borr[id]; if (typeof toast === 'function') toast(typeof aviso === 'function' ? aviso(x) : aviso); })
      .catch(function (e) { _msg[id] = 'No se guardó: ' + (e && e.message || e); }).then(function () { delete _env[id]; if (_per === per) return cargar(per); });
  }
  var numero = function (t) { var x = String(t == null ? '' : t).trim(); if (!x) return null; x = x.replace(/^\$\s*/, ''); return /^\d{1,3}(\.\d{3})+$|^\d+$/.test(x) ? Number(x.replace(/\./g, '')) : NaN; };
  function falla(id, m) { _msg[id] = m; pinta(); return Promise.resolve(); }
  window.PagosSeg = {
    cargar: cargar, simples: simples, simple: simple, cargarReportes: cargarReportes, de: de, caja: caja, error: function () { return _err; }, numero: numero,
    /** Para el Master en Aprobaciones: lo que Previred dice de este pago. */
    sello: function (o) {
      var s = o && o.tipo_obligacion === 'cotizaciones' ? _f['cotizaciones:' + o.ref_reporte_id] : null; if (!s || s.previred_estado !== 'pagada') return '';
      return Number(s.previred_monto) === Number(o.monto_exigible) ? '<div class="ps-s ok">✓ Previred confirma el pago</div>' : '<div class="ps-s no">Previred muestra ' + plata(s.previred_monto) + '</div>';
    },
    borrador: function (id, k, v) { (_borr[id] || (_borr[id] = {}))[k] = v; },
    abrirPostergar: function (id) { _abierto[id] = _abierto[id] === 'postergar' ? '' : 'postergar'; delete _msg[id]; pinta(); },
    abrirValidar: function (id) { _abierto[id] = _abierto[id] === 'validar' ? '' : 'validar'; delete _msg[id]; pinta(); },
    revisar: function (id) { return pedir(id, 'pago_revisar_ahora', { p_seg: Number(id) }, function (x) { return x.reciente ? 'Previred se revisó hace menos de 10 minutos' : 'Listo: lo revisamos en unos minutos'; }); },
    postergar: function (id) {
      var b = _borr[id] || {}, n = numero(b.total); if (!b.declarado) return falla(id, 'Primero declara las cotizaciones en Previred y marca la casilla.');
      if (n !== n) return falla(id, 'Escribe el total solo con números.');
      return pedir(id, 'cotizaciones_postergar', { p_seg: Number(id), p_fecha: b.fecha, p_declarado: true, p_total: n }, n == null ? 'Postergado. Falta ingresar el total de Previred' : 'Postergado: le avisamos al cliente');
    },
    validar: function (id) {
      var s = porId(id), b = _borr[id] || {}, n = numero(b.monto), nota = String(b.nota || '').trim(); if (!s) return Promise.resolve();
      if (!(n > 0)) return falla(id, 'Escribe el monto pagado solo con números.');
      if (n !== debe(s) && nota.length < 5) return falla(id, 'El monto es distinto al esperado: explica la diferencia en la nota.');
      return pedir(id, 'pago_directo_validar', { p_seg: Number(id), p_monto: n, p_nota: nota || null }, 'Pago validado y cerrado');
    },
    comprobante: function (id, obId, file) {
      if (!file || _env[id]) return Promise.resolve(); if (file.size > 2900000) return falla(id, 'El archivo pesa más de 2,9 MB y no cabe en el correo: súbelo más liviano.');
      var per = _per; _env[id] = true; delete _msg[id]; pinta();
      return gComprobanteSubir(obId, file, { rpc: 'pago_comprobante_registrar', cuerpo: function (path) { return { p_seg: Number(id), p_path: path }; } })
        .then(function () { if (typeof toast === 'function') toast('Comprobante guardado: sale solo por correo'); }).catch(function (e) { _msg[id] = 'No se guardó: ' + (e && e.message || e); })
        .then(function () { delete _env[id]; if (_per === per) return Promise.all([cargar(per), typeof cargarPagosCotiz === 'function' ? cargarPagosCotiz(per) : null]); });
    }
  };
  var st = document.createElement('style');
  st.textContent = '.ps-caja{margin:0 6px 10px 42px;padding:12px 16px;border-radius:12px;background:rgba(199,123,201,.12);border:1px solid rgba(199,123,201,.45);color:#F3E9F4;font-size:13px;text-align:left}.ps-caja.mal{border-color:#fbbf24;background:rgba(251,191,36,.10)}'
    + '.ps-l{display:flex;align-items:center;gap:14px;flex-wrap:wrap}.ps-t{flex:1;min-width:220px;line-height:1.5}.ps-caja small{display:block;color:#D9C6DB;font-size:12px}.ps-m{font-size:19px;font-weight:800;white-space:nowrap}.ps-a{display:flex;gap:8px;flex-wrap:wrap}'
    + '.ps-f{display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end;margin-top:12px;padding-top:12px;border-top:1px solid rgba(255,255,255,.12)}.ps-c{display:flex;flex-direction:column;gap:4px;font-size:11.5px;color:#D9C6DB;flex:1;min-width:170px;max-width:300px}'
    + '.ps-c input,.ps-c select{background:#1A0E1F;color:#F3E9F4;border:1px solid #6A3A73;border-radius:9px;padding:9px 11px;font:600 13.5px Inter,sans-serif}.ps-ok{display:flex;gap:7px;align-items:center;padding-bottom:9px}.ps-ok input{accent-color:#924893;width:16px;height:16px}.ps-caja small.ps-e{color:#FCA5A5;margin-top:8px}.ps-s{font-size:11.5px;font-weight:700;margin-top:3px;white-space:normal}.ps-s.ok{color:#5FCF9C}.ps-s.no{color:#FFC85A}';
  document.head.appendChild(st);
})();
