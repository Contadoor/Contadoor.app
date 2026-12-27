/* ============================================================
   clientes/previred-cliente.js — Tarjeta «Previred» en la ficha del cliente (PREVIRED-2, 18-12-2026).
   · Guía de Cartapra «Previred en tu sistema, igual que el SII» (dic-2026): conexión POR CLIENTE.
   · Habla SOLO con la Edge `cartapra` (JWT del usuario): previred_cliente · previred_ventana · previred_cargar · previred_excel.
     El RUT lo pone el servidor desde la ficha; la llave de Cartapra nunca llega al navegador.
   · La clave de Previred la escribe la persona en la ventana de Cartapra (iframe de app.cartapra.com): no pasa por Gestoor.
     Solo se aceptan mensajes con origen https://app.cartapra.com, de ESE iframe y con fuente "cartapra-conecta".
   · Lo ven el Master, el analista de remuneraciones asignado y los conectores (lo decide el servidor; 403 = no se muestra).
   · Es solo consulta: no se declara ni se paga nada en Previred. Todo dato externo se pinta con textContent.
   ============================================================ */
(function () {
  var CARTAPRA = 'https://app.cartapra.com';
  var actual = null, modal = null, alMensaje = null, sondeo = null;

  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function horaChile(iso) {
    var d = new Date(iso); if (!iso || isNaN(d.getTime())) return null;
    return d.toLocaleString('es-CL', { timeZone: 'America/Santiago', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }
  function pedir(body) {
    var tok = window._gestoorAccessToken;
    if (typeof window.edgeFetch === 'function') return window.edgeFetch('cartapra', body);
    if (!tok || typeof window.SB_URL !== 'string' || typeof window.SB_KEY !== 'string') return Promise.reject({ status: 401, error: 'SIN_SESION' });
    return fetch(window.SB_URL + '/functions/v1/cartapra', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: window.SB_KEY, Authorization: 'Bearer ' + tok }, body: JSON.stringify(body) });
  }
  function llamar(body) {
    return pedir(body).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok || !j || j.ok !== true) throw { status: r.status, error: (j && j.error) || 'ERROR', detalle: j && j.detalle };
        return j;
      });
    });
  }

  function estilos() {
    if (document.getElementById('pvc-css')) return;
    var s = el('style'); s.id = 'pvc-css';
    s.textContent = [
      '.pvc{margin-top:12px;border:1px solid rgba(255,200,90,.32);border-radius:14px;padding:14px 16px;background:rgba(255,200,90,.05);color:#F3E9F4;font:400 13px var(--g-texto,Inter,system-ui,sans-serif)}',
      '.pvc-cab{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.pvc-t{font:700 14px var(--g-titulo,Montserrat,system-ui,sans-serif);color:#FFC85A}',
      '.pvc-chip{display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:600;background:rgba(255,255,255,.07)}',
      '.pvc-chip i{width:8px;height:8px;border-radius:50%;background:#8E7A91}.pvc-chip.ok i{background:#46D69A}.pvc-chip.mal i{background:#FF8A7A}',
      '.pvc-fila{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:10px}',
      '.pvc-b{min-height:34px;padding:0 14px;border-radius:10px;border:1px solid rgba(255,200,90,.5);background:rgba(255,200,90,.12);color:#F3E9F4;font:600 12.5px inherit;cursor:pointer}',
      '.pvc-b.p{background:linear-gradient(135deg,#A4599C,#924893 55%,#803889);border-color:transparent;color:#fff}.pvc-b:disabled{opacity:.55;cursor:default}',
      '.pvc select{min-height:34px;border-radius:10px;border:1px solid rgba(255,255,255,.18);background:#1d0f21;color:#F3E9F4;padding:0 10px}',
      '.pvc-n{font-size:12px;opacity:.8;margin-top:8px}.pvc-n.roj{color:#FF8A7A;opacity:1}.pvc-n.amb{color:#FFC85A;opacity:1}',
      '.pvc-car{margin:8px 0 0;padding:0;list-style:none;font-size:12.5px}.pvc-car li{padding:3px 0}',
      '.pvc-velo{position:fixed;inset:0;background:rgba(10,3,12,.72);z-index:1300;display:flex;align-items:center;justify-content:center}',
      '.pvc-velo iframe{width:min(460px,94vw);height:min(720px,90vh);border:0;border-radius:16px;background:#fff}',
      '.pvc-velo .x{position:absolute;top:14px;right:18px;width:38px;height:38px;border-radius:50%;border:0;background:rgba(255,255,255,.14);color:#fff;font-size:18px;cursor:pointer}'
    ].join('');
    document.head.appendChild(s);
  }

  var MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  function mes(p) { p = String(p); return (MESES[Number(p.slice(4, 6)) - 1] || p.slice(4, 6)) + ' ' + p.slice(0, 4); }
  var ESTADO_CARGA = { en_cola: 'en cola', leyendo: 'leyendo', lista: 'lista', fallo: 'no se pudo leer' };
  function textoError(e) {
    if (e && e.detalle) return e.detalle;
    if (e && e.status === 429) return 'Cartapra pide esperar un momento antes de volver a consultar.';
    return 'No se pudo consultar Previred ahora. Intenta de nuevo en unos minutos.';
  }

  function pintar(j, aviso, tono) {
    if (!actual) return;
    var box = actual.box; box.textContent = '';
    var card = el('div', 'pvc'), cab = el('div', 'pvc-cab');
    cab.appendChild(el('span', 'pvc-t', 'Previred'));
    var p = j && j.previred, est = p ? p.estado : null;
    var chip = el('span', 'pvc-chip' + (est === 'conectada' ? ' ok' : est === 'clave_rechazada' ? ' mal' : ''));
    chip.appendChild(el('i'));
    chip.appendChild(document.createTextNode(est === 'conectada' ? 'Conectado' : est === 'clave_rechazada' ? 'La clave de Previred cambió' : 'Sin conectar'));
    cab.appendChild(chip);
    card.appendChild(cab);

    var fila = el('div', 'pvc-fila');
    if (est !== 'conectada') {
      var bc = el('button', 'pvc-b p', est === 'clave_rechazada' ? 'Reconectar Previred' : 'Conectar con Previred'); bc.type = 'button';
      bc.onclick = function () { conectar(bc); };
      fila.appendChild(bc);
      card.appendChild(fila);
      card.appendChild(el('div', 'pvc-n', 'Se usa el usuario de Previred de la persona que tiene a cargo esta empresa (su RUT, no el de la empresa). La clave se escribe en la ventana segura de Cartapra y no pasa por Gestoor. Solo consulta: no se declara ni se paga nada.'));
    } else {
      var sel = el('select'); sel.setAttribute('aria-label', 'Año');
      var max = Number(j.anio_max) || new Date().getFullYear();
      for (var a = max; a > max - 6 && a >= 2016; a--) { var o = el('option', null, String(a)); o.value = String(a); sel.appendChild(o); }
      if (actual.anio) sel.value = String(actual.anio);
      sel.onchange = function () { actual.anio = Number(sel.value); };
      var bt = el('button', 'pvc-b', 'Traer año'); bt.type = 'button'; bt.onclick = function () { traer(Number(sel.value), bt); };
      var bx = el('button', 'pvc-b', 'Descargar Excel'); bx.type = 'button'; bx.onclick = function () { excel(Number(sel.value), bx); };
      fila.appendChild(el('span', null, 'Año')); fila.appendChild(sel); fila.appendChild(bt); fila.appendChild(bx);
      card.appendChild(fila);
      var h = horaChile(p.ultimaActualizacion);
      card.appendChild(el('div', 'pvc-n', (h ? 'Actualizado: ' + h + ' · ' : '') + 'Se actualiza solo cada madrugada. Al conectar se leen los últimos 13 meses; los años anteriores se traen con «Traer año».'));
      var cs = Array.isArray(j.cargas) ? j.cargas : [];
      if (cs.length) {
        var ul = el('ul', 'pvc-car');
        cs.slice(0, 6).forEach(function (c) {
          var nombre = c.anio ? String(c.anio) : (c.desde && c.hasta ? mes(c.desde) + ' a ' + mes(c.hasta) : 'Lectura');
          var t = nombre + ': ' + (ESTADO_CARGA[c.estado] || c.estado);
          if (c.estado === 'leyendo' || c.estado === 'en_cola') t += (c.meses ? ' (' + (c.mesesLeidos || 0) + ' de ' + c.meses + ' meses)' : '');
          if (c.estado === 'lista' && c.meses) t += ' · ' + c.meses + ' meses';
          if (c.estado === 'fallo' && c.error) t += ' · ' + c.error;
          ul.appendChild(el('li', c.estado === 'fallo' ? 'pvc-n roj' : null, t));
        });
        card.appendChild(ul);
      }
      if (p.ultimoError) card.appendChild(el('div', 'pvc-n roj', p.ultimoError));
      card.appendChild(el('div', 'pvc-n', 'Previred deja una sola sesión por usuario: si alguien entra mientras se lee, la lectura se corta y se retoma sola.'));
      programarSondeo(cs);
    }
    if (aviso) card.appendChild(el('div', 'pvc-n ' + (tono || ''), aviso));
    box.appendChild(card);
  }

  function programarSondeo(cs) {
    if (sondeo) { clearTimeout(sondeo); sondeo = null; }
    var activo = cs.some(function (c) { return c.estado === 'en_cola' || c.estado === 'leyendo'; });
    if (!activo || !actual || Date.now() - actual.desde > 30 * 60000) return;
    sondeo = setTimeout(function () { sondeo = null; cargar(); }, 10000);
  }

  function cargar(aviso, tono) {
    if (!actual) return;
    var mio = actual;
    return llamar({ accion: 'previred_cliente', cliente_id: mio.clienteId }).then(function (j) {
      if (actual !== mio) return;
      mio.ultimo = j; pintar(j, aviso, tono);
      guardarMeses(mio.clienteId, j);
    }, function (e) {
      if (actual !== mio) return;
      if (e && (e.status === 403 || e.status === 401)) { mio.box.textContent = ''; return; }   // sin permiso: no se muestra
      if (e && e.error === 'EMPRESA_NO_CONECTADA') { pintarMsg('Para conectar Previred, primero conecta la empresa con el SII («Datos del SII»).'); return; }
      pintarMsg(textoError(e), 'roj');
    });
  }
  // PAGOS-VINC-1: los totales por mes quedan guardados para «Tus últimos meses» del reporte. En el servidor, sin datos de trabajadores.
  // Una vez por ficha y visita; en los primeros meses del año también el año anterior. Si falla, la tarjeta sigue igual.
  var guardados = {};
  function guardarMeses(id, j) {
    if (!j || !j.previred || j.previred.estado !== 'conectada' || guardados[id]) return;
    if ((j.cargas || []).some(function (c) { return c.estado === 'en_cola' || c.estado === 'leyendo'; })) return;
    guardados[id] = true;
    var a = Number(j.anio_max) || new Date().getFullYear(), anios = new Date().getMonth() < 5 ? [a, a - 1] : [a];
    anios.forEach(function (y) { llamar({ accion: 'previred_meses', cliente_id: id, anio: y }).catch(function (e) { console.warn('Previred: totales por mes no guardados', e && e.error); }); });
  }
  function pintarMsg(t, tono) {
    if (!actual) return;
    actual.box.textContent = '';
    var card = el('div', 'pvc'); card.appendChild(el('span', 'pvc-t', 'Previred'));
    card.appendChild(el('div', 'pvc-n ' + (tono || ''), t)); actual.box.appendChild(card);
  }

  function traer(anio, btn) {
    if (!actual) return; var mio = actual;
    btn.disabled = true; btn.textContent = 'Pidiendo…';
    llamar({ accion: 'previred_cargar', cliente_id: mio.clienteId, anio: anio }).then(function (j) {
      if (actual !== mio) return;
      mio.desde = Date.now();
      cargar(j.ya_cargado ? anio + ' ya está leído: puedes descargarlo.' : 'Leyendo ' + anio + ' desde Previred' + (j.minutosEstimados ? ' (unos ' + j.minutosEstimados + ' min)' : '') + '…', j.ya_cargado ? '' : 'amb');
    }, function (e) {
      if (actual !== mio) return;
      btn.disabled = false; btn.textContent = 'Traer año';
      pintar(mio.ultimo, textoError(e), 'roj');
    });
  }

  // ── Asientos dentro del Excel (ExcelJS 4.4.0, misma versión + SRI que levantamiento-detalle.js; se carga solo al descargar) ──
  var EXCELJS_URL = 'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js';
  var EXCELJS_SRI = 'sha384-Pqp51FUN2/qzfxZxBCtF0stpc9ONI6MYZpVqmo8m20SoaQCzf+arZvACkLkirlPz';
  var cargaExcel = null;
  function excelJS() {
    if (window.ExcelJS) return Promise.resolve(window.ExcelJS);
    if (cargaExcel) return cargaExcel;
    cargaExcel = new Promise(function (ok, mal) {
      var s = document.createElement('script'); s.src = EXCELJS_URL; s.integrity = EXCELJS_SRI; s.crossOrigin = 'anonymous'; s.referrerPolicy = 'no-referrer';
      s.onload = function () { window.ExcelJS ? ok(window.ExcelJS) : mal({ mensaje: 'no cargó el lector de Excel' }); };
      s.onerror = function () { cargaExcel = null; mal({ mensaje: 'no cargó el lector de Excel' }); };
      document.head.appendChild(s);
    });
    return cargaExcel;
  }
  function conAsientos(ab) {
    if (!window.PreviredAsientos) return Promise.reject({ mensaje: 'falta el módulo de asientos' });
    return excelJS().then(function (X) { return window.PreviredAsientos.enriquecer(X, ab); });
  }
  function bajar(buf, nombre) {
    var b = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    var a = document.createElement('a'), u = URL.createObjectURL(b);
    a.href = u; a.download = nombre;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(u); }, 30000);
  }

  function excel(anio, btn) {
    if (!actual) return; var mio = actual;
    btn.disabled = true; btn.textContent = 'Descargando…';
    pedir({ accion: 'previred_excel', cliente_id: mio.clienteId, anio: anio }).then(function (r) {
      var tipo = (r.headers.get('content-type') || '');
      if (!r.ok || tipo.indexOf('spreadsheetml') < 0) return r.json().catch(function () { return {}; }).then(function (j) { throw { status: r.status, error: j && j.error, detalle: j && j.detalle }; });
      return r.arrayBuffer().then(function (ab) {
        // 19-12: se agregan las hojas «Asiento por mes» y «Asiento consolidado» al MISMO Excel (previred-asientos.js).
        // Si no se pueden armar, se entrega el Excel de Previred tal cual y se AVISA (nunca en silencio).
        btn.textContent = 'Armando asientos…';
        return conAsientos(ab).then(function (x) {
          bajar(x.buffer, 'Previred ' + anio + ' - cliente ' + mio.clienteId + ' (con asientos).xlsx');
          return { ok: true, meses: x.meses };
        }, function (e) {
          bajar(ab, 'Previred ' + anio + ' - cliente ' + mio.clienteId + '.xlsx');
          return { ok: false, motivo: (e && e.mensaje) || 'no se pudo leer el Excel' };
        });
      });
    }).then(function (res) {
      if (actual !== mio) return; btn.disabled = false; btn.textContent = 'Descargar Excel';
      if (res && res.ok) pintar(mio.ultimo, 'Excel descargado con los asientos contables de ' + res.meses + (res.meses === 1 ? ' mes' : ' meses') + ' (hojas «Asiento por mes» y «Asiento consolidado»).', '');
      else if (res) pintar(mio.ultimo, 'Se descargó el Excel de Previred SIN asientos: ' + res.motivo + '.', 'roj');
    }, function (e) {
      if (actual !== mio) return; btn.disabled = false; btn.textContent = 'Descargar Excel';
      pintar(mio.ultimo, e && e.status === 409 && !e.detalle ? 'Ese año aún no está leído: usa «Traer año» primero.' : textoError(e), 'roj');
    });
  }

  // ── Ventana de Cartapra (iframe propio + postMessage verificado), igual que la del SII ──
  function cerrarVentana() {
    if (alMensaje) { window.removeEventListener('message', alMensaje); alMensaje = null; }
    document.removeEventListener('keydown', alTeclado);
    if (modal) { modal.remove(); modal = null; }
  }
  function alTeclado(e) { if (e.key === 'Escape') { cerrarVentana(); cargar(); } }
  function conectar(btn) {
    if (!actual) return; var mio = actual;
    btn.disabled = true; btn.textContent = 'Abriendo…';
    llamar({ accion: 'previred_ventana', cliente_id: mio.clienteId }).then(function (j) {
      if (actual !== mio) return;
      var url = j.widget && j.widget.url;
      if (typeof url !== 'string' || url.indexOf(CARTAPRA + '/') !== 0) throw { detalle: 'Cartapra entregó una ventana no válida.' };
      cerrarVentana();
      modal = el('div', 'pvc-velo'); modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-label', 'Conectar con Previred');
      var fr = el('iframe'); fr.src = url; fr.title = 'Conectar con Previred (Cartapra)';
      fr.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms'); fr.setAttribute('referrerpolicy', 'no-referrer');
      var x = el('button', 'x', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Cerrar');
      x.onclick = function () { cerrarVentana(); cargar(); };
      modal.onclick = function (e) { if (e.target === modal) { cerrarVentana(); cargar(); } };
      modal.appendChild(fr); modal.appendChild(x); document.body.appendChild(modal);
      alMensaje = function (ev) {
        if (ev.origin !== CARTAPRA || ev.source !== fr.contentWindow) return;
        var d = ev.data; if (!d || d.fuente !== 'cartapra-conecta') return;
        if (d.evento === 'conectada' && window.toast) window.toast('Previred aceptó la clave. Se leen los últimos 13 meses…');
        if (d.evento === 'cerrar') { cerrarVentana(); cargar(); }
      };
      window.addEventListener('message', alMensaje);
      document.addEventListener('keydown', alTeclado);
    }).catch(function (e) {
      if (actual !== mio) return;
      if (mio.ultimo) pintar(mio.ultimo, textoError(e), 'roj'); else pintarMsg(textoError(e), 'roj');
    });
  }

  function montar(box, clienteId) {
    cerrar();
    if (!box || !(Number(clienteId) > 0)) return;
    estilos();
    actual = { box: box, clienteId: Number(clienteId), anio: null, ultimo: null, desde: Date.now() };
    cargar();
  }
  function cerrar() {
    if (sondeo) { clearTimeout(sondeo); sondeo = null; }
    cerrarVentana();
    actual = null;
  }
  window.GestoorPreviredCli = { montar: montar, cerrar: cerrar };
})();
