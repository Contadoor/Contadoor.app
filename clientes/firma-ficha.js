/* ============================================================
   clientes/firma-ficha.js — FIRMA-1D: firma electrónica del acuerdo de servicios, en Clientes.
   · REGLA DURA (Luciano, 15-12-2026): solo el Master y quien tiene el módulo `acuerdos` (con alcance sobre el cliente) ven algo.
     Lo decide el SERVIDOR: las RPC firma_* responden 403 (42501) a cualquier otro → aquí no se pinta NADA (ni ícono ni tarjeta).
   · Lista: insignia por cliente desde firma_seguimiento_listar (una llamada). Ficha: tarjeta con estado, representante y acciones.
   · Acciones:
       - registrar o revocar representante (RPC firma_rep_registrar / firma_rep_revocar);
       - emitir y reenviar (Edge firma-emitir, con el JWT del usuario);
       - copiar enlace (solo el enlace recién emitido, que vive en memoria; se informa con enlace_copiado);
       - anular (RPC firma_anular; solo el Master: el servidor lo valida).
   · Todo dato del servidor se pinta con textContent. Estilos en clientes/firma-ficha.css.
   Uso: FirmaFicha.montar(elemento, clienteId) · FirmaFicha.insignia(clienteId) → <span> (se completa al llegar el listado).
   ============================================================ */
(function () {
  'use strict';
  var ETAPA = {
    FALTAN_DATOS: ['Faltan datos para el acuerdo', 'rojo'], LISTO_PARA_ENVIAR: ['Acuerdo listo para enviar', 'ambar'],
    ESPERANDO_FIRMA: ['Acuerdo enviado · esperando firma', 'ambar'], REQUIERE_REENVIO: ['Acuerdo: requiere reenvío', 'rojo'],
    FIRMADO: ['Acuerdo firmado', 'verde'], FUERA_DE_ALCANCE: ['Acuerdo fuera de alcance', 'gris']
  };
  var ESTADO_SOL = {
    PREPARANDO: 'Preparando', EMITIDA: 'Enviado al representante', VERIFICADA: 'El representante abrió el acuerdo', FIRMADA: 'Firmado',
    RECHAZADA: 'Rechazado por el representante', ANULADA: 'Anulado', VENCIDA: 'Enlace vencido', INVALIDADA_POR_CAMBIO: 'Invalidado por cambio de datos',
    FALLIDA: 'La emisión falló'
  };
  var INVITACION = { PENDIENTE: 'Correo pendiente', ENVIADA: 'Correo enviado', ERROR: 'El correo no salió', INCIERTA: 'No sabemos si el correo llegó',
                     COMPARTIDA_MANUAL: 'Enlace compartido a mano' };
  var ERR = {
    SIN_SESION: 'Tu sesión venció. Vuelve a entrar.', NO_AUTORIZADO: 'No tienes permiso para esta acción.',
    YA_EXISTE_ACTIVA: 'Ya hay un acuerdo en curso para este cliente.', YA_FIRMADO: 'Este cliente ya firmó el acuerdo.',
    FALTAN_DATOS: 'Faltan datos del cliente o del representante.', PLANTILLA_NO_APROBADA: 'No hay una plantilla de acuerdo aprobada.',
    EMISION_FALLIDA: 'No se pudo generar el documento. Revisa los datos del cliente e inténtalo de nuevo.',
    ACREDITACION_INSUFICIENTE: 'Faltan datos de acreditación del representante.', OCUPADO_REINTENTE: 'Otra operación está en curso. Intenta en unos segundos.',
    SERVICIO_NO_DISPONIBLE: 'El servicio no está disponible. Intenta más tarde.', RED: 'No hay conexión. Intenta de nuevo.'
  };
  var FALTA = {
    nombre: 'nombre', rut: 'RUT', correo: 'correo', facultades_fuente: 'fuente de las facultades', facultades_evidencia_ref: 'referencia del documento de facultades',
    facultades_actuacion: 'forma de actuar', correo_fuente: 'cómo consta el correo', correo_evidencia_ref: 'referencia de la evidencia del correo',
    correo_generico_requiere_excepcion: 'un correo genérico requiere excepción justificada', correo_justificacion: 'justificación (mín. 20 caracteres)'
  };
  var seq = 0, enlaces = {};   // enlace recién emitido por cliente (solo en memoria, se pierde al recargar)

  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function rpc(fn, args) {
    if (typeof window.sbFetch !== 'function') return Promise.reject({ codigo: 'SIN_SESION' });
    return window.sbFetch('rpc/' + fn, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(args || {}) }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (j) {
        if (!r.ok) throw { status: r.status, codigo: r.status === 401 ? 'SIN_SESION' : (r.status === 403 || (j && j.code === '42501')) ? 'NO_AUTORIZADO' : 'SERVICIO_NO_DISPONIBLE' };
        return j;
      });
    }, function () { throw { codigo: 'RED' }; });
  }
  function edge(body) {
    var f = typeof window.edgeFetch === 'function' ? window.edgeFetch : function (n, b) {
      var tok = window._gestoorAccessToken;
      if (!tok) return Promise.reject({ status: 401 });
      return fetch(window.SB_URL + '/functions/v1/' + n, { method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: window.SB_KEY, Authorization: 'Bearer ' + tok }, body: JSON.stringify(b || {}) });
    };
    return f('firma-emitir', body).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok || !j || j.ok !== true) throw { status: r.status, codigo: (j && j.codigo) || 'SERVICIO_NO_DISPONIBLE', faltantes: j && j.faltantes };
        return j;
      });
    }, function (e) { throw { codigo: e && e.status === 401 ? 'SIN_SESION' : 'RED' }; });
  }
  function msg(e) { var c = e && e.codigo; return ERR[c] || ('No se pudo completar (' + (c || 'error') + ').'); }
  function fecha(iso) {
    var d = new Date(iso); if (!iso || isNaN(d.getTime())) return '';
    return d.toLocaleString('es-CL', { timeZone: 'America/Santiago', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  // ── Insignia en la lista ──────────────────────────────────────────────
  var mapa = null, pedido = null;
  function cargarMapa() {
    if (pedido) return pedido;
    pedido = rpc('firma_seguimiento_listar', {}).then(function (d) {
      mapa = {};
      ((d && d.filas) || []).forEach(function (f) { mapa[String(f.cliente_id)] = f; });
      return mapa;
    }, function () { mapa = false; return false; });   // 403 o error: no se muestra nada (fail-closed)
    return pedido;
  }
  function pintarInsignia(sp) {
    var f = mapa && mapa[sp.getAttribute('data-firma-cliente')];
    if (!f || !ETAPA[f.etapa]) { sp.remove(); return; }
    sp.className = 'fir-ins ' + ETAPA[f.etapa][1];
    sp.textContent = ETAPA[f.etapa][0];
    sp.title = ETAPA[f.etapa][0];
  }
  function insignia(clienteId) {
    var sp = el('span', 'fir-ins pendiente');
    sp.setAttribute('data-firma-cliente', String(Number(clienteId)));
    if (mapa === false) return null;
    if (mapa) { var f = mapa[String(Number(clienteId))]; if (!f || !ETAPA[f.etapa]) return null; pintarInsignia(sp); return sp; }
    cargarMapa().then(function () { pintarInsignia(sp); });   // se completa (o se quita) al llegar el listado
    return sp;
  }
  function refrescarLista() { pedido = null; mapa = null; return cargarMapa(); }

  // ── Tarjeta en la ficha ───────────────────────────────────────────────
  function montar(cont, clienteId) {
    if (!cont) return;
    var mio = ++seq; cont.textContent = '';
    rpc('firma_estado_cliente', { p_cliente_id: Number(clienteId) }).then(function (d) {
      if (mio !== seq || !d || d.ok !== true) return;
      pintar(cont, Number(clienteId), d);
    }, function () { /* 403 (analistas) o error: la ficha sigue sin la tarjeta */ });
  }

  function pintar(cont, cli, d) {
    cont.textContent = '';
    var card = el('div', 'fir-card');
    var hd = el('div', 'fir-hd');
    hd.appendChild(el('h3', null, 'Acuerdo de servicios · firma electrónica'));
    var et = d.seguimiento && ETAPA[d.seguimiento.etapa];
    if (d.firmado) hd.appendChild(el('span', 'fir-sem verde', 'Firmado'));
    else if (et) hd.appendChild(el('span', 'fir-sem ' + et[1], et[0]));
    card.appendChild(hd);
    var aviso = el('div', 'fir-aviso'); aviso.hidden = true;

    // Representante
    var rep = d.representante || {};
    var bR = el('div', 'fir-bloque');
    bR.appendChild(el('div', 'fir-lbl', 'Representante que firma'));
    if (rep.estado === 'VIGENTE') {
      bR.appendChild(el('div', 'fir-val', rep.nombre || ''));
      bR.appendChild(el('div', 'fir-sub', (rep.correo || '') + (rep.actuacion === 'CONJUNTA' ? ' · actúa en forma conjunta' : '')));
      if (rep.correo_generico) bR.appendChild(el('div', 'fir-nota', 'Correo genérico registrado como excepción justificada.'));
    } else {
      bR.appendChild(el('div', 'fir-sub', 'Sin representante registrado.'));
    }
    card.appendChild(bR);

    // Solicitud
    var s = d.solicitud;
    if (s) {
      var bS = el('div', 'fir-bloque');
      bS.appendChild(el('div', 'fir-lbl', 'Último acuerdo'));
      bS.appendChild(el('div', 'fir-val', ESTADO_SOL[s.estado] || s.estado));
      var det = [];
      if (s.emitida_at) det.push('enviado el ' + fecha(s.emitida_at));
      if (s.vence_at && (s.estado === 'EMITIDA' || s.estado === 'VERIFICADA')) det.push('el enlace vence el ' + fecha(s.vence_at));
      if (s.invitacion_estado && (s.estado === 'EMITIDA' || s.estado === 'VERIFICADA')) det.push(INVITACION[s.invitacion_estado] || s.invitacion_estado);
      if (s.estado === 'FIRMADA') det.push(s.entrega_pdf_estado === 'ENVIADA' ? 'PDF firmado enviado al cliente' : 'PDF firmado en preparación');
      if (det.length) bS.appendChild(el('div', 'fir-sub', det.join(' · ')));
      card.appendChild(bS);
    }
    if (d.seguimiento && d.seguimiento.faltantes && d.seguimiento.faltantes.length && !d.firmado) {
      card.appendChild(el('div', 'fir-nota', 'Falta: ' + d.seguimiento.faltantes.join(', ')));
    }

    // Acciones
    var acc = el('div', 'fir-acc');
    var activa = s && (s.estado === 'EMITIDA' || s.estado === 'VERIFICADA');
    var esMaster = !!(window._contadoorSesion && window._contadoorSesion.esMaster === true);
    function boton(txt, cls, fn) {
      var b = el('button', 'fir-btn' + (cls ? ' ' + cls : ''), txt); b.type = 'button';
      b.addEventListener('click', function () {
        b.disabled = true; aviso.hidden = true;
        Promise.resolve().then(fn).then(function (t) { if (t) { aviso.textContent = t; aviso.className = 'fir-aviso ok'; aviso.hidden = false; } },
          function (e) { aviso.textContent = msg(e) + (e && e.faltantes ? ' (' + e.faltantes.join(', ') + ')' : ''); aviso.className = 'fir-aviso error'; aviso.hidden = false; })
          .then(function () { b.disabled = false; });
      });
      acc.appendChild(b); return b;
    }
    function recargar(t) { refrescarLista(); setTimeout(function () { montar(cont, cli); }, 0); return t; }

    if (!d.firmado && !activa && rep.estado === 'VIGENTE') {
      boton('Enviar acuerdo para firma', 'ok', function () {
        if (!confirm('Se enviará el acuerdo de servicios a ' + (rep.correo || 'el representante') + ' para su firma. ¿Continuar?')) return null;
        return edge({ accion: 'emitir', cliente_id: cli }).then(function (r) {
          enlaces[cli] = { enlace: r.enlace, solicitud_id: r.solicitud_id, generacion: r.generacion, intento_id: r.intento_id };
          return recargar(r.invitacion === 'ENVIADA' ? 'Acuerdo enviado al representante.' : 'Acuerdo emitido, pero el correo no salió: usa «Copiar enlace».');
        });
      });
    }
    if (activa) {
      boton('Reenviar (enlace nuevo)', null, function () {
        if (!confirm('Se generará un enlace nuevo y el anterior dejará de servir. ¿Continuar?')) return null;
        return edge({ accion: 'reenviar', solicitud_id: s.id }).then(function (r) {
          enlaces[cli] = { enlace: r.enlace, solicitud_id: r.solicitud_id, generacion: r.generacion, intento_id: r.intento_id };
          return recargar('Enlace nuevo enviado.');
        });
      });
      var e0 = enlaces[cli];
      if (e0 && e0.solicitud_id === s.id && Number(e0.generacion) === Number(s.generacion)) {
        boton('Copiar enlace', null, function () {
          var copiar = navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(e0.enlace) : Promise.reject({ codigo: 'SIN_PORTAPAPELES' });
          return copiar.then(function () {
            return edge({ accion: 'enlace_copiado', cliente_id: cli, solicitud_id: e0.solicitud_id, generacion: Number(e0.generacion), intento_id: e0.intento_id });
          }).then(function () { return recargar('Enlace copiado. Compártelo solo con el representante.'); });
        });
      }
      if (esMaster) {
        boton('Anular', 'peligro', function () {
          var m = prompt('Motivo de la anulación (mínimo 10 caracteres):'); if (!m) return null;
          return rpc('firma_anular', { p_solicitud_id: s.id, p_motivo: m }).then(function (r) { if (!r || !r.ok) throw { codigo: r && r.codigo }; return recargar('Acuerdo anulado.'); });
        });
      }
    }
    if (!d.firmado) {
      boton(rep.estado === 'VIGENTE' ? 'Cambiar representante' : 'Registrar representante', rep.estado === 'VIGENTE' ? null : 'ok', function () {
        formulario(card, cli, function () { recargar('Representante registrado.'); }); return null;
      });
    }
    if (rep.estado === 'VIGENTE' && !d.firmado) {
      boton('Revocar representante', 'peligro', function () {
        var m = prompt('Motivo de la revocación (mínimo 10 caracteres):'); if (!m) return null;
        return rpc('firma_rep_revocar', { p_cliente_id: cli, p_motivo: m }).then(function (r) { if (!r || !r.ok) throw { codigo: r && r.codigo }; return recargar('Representante revocado.'); });
      });
    }
    card.appendChild(acc);
    card.appendChild(aviso);
    cont.appendChild(card);
  }

  // ── Formulario del representante (acreditación: V2.1) ───────────────────
  function campo(form, nombre, etiqueta, tipo, opciones) {
    var w = el('label', 'fir-campo'); w.appendChild(el('span', null, etiqueta));
    var i;
    if (opciones) { i = el('select'); opciones.forEach(function (o) { var op = el('option', null, o[1]); op.value = o[0]; i.appendChild(op); }); }
    else if (tipo === 'area') { i = el('textarea'); i.rows = 2; }
    else { i = el('input'); i.type = tipo || 'text'; }
    i.setAttribute('name', nombre); w.appendChild(i); form.appendChild(w); return i;
  }
  function formulario(card, cli, listo) {
    var viejo = card.querySelector('.fir-form'); if (viejo) { viejo.remove(); return; }
    var f = el('form', 'fir-form'); f.noValidate = true;
    f.appendChild(el('div', 'fir-lbl', 'Datos del representante y cómo se acreditan'));
    campo(f, 'nombre', 'Nombre completo');
    campo(f, 'rut', 'RUT');
    campo(f, 'correo', 'Correo (al que llegará el enlace y el código)', 'email');
    campo(f, 'facultades_fuente', 'Facultades: dónde constan', null, [['', 'Elegir…'], ['ESCRITURA_O_ESTATUTO', 'Escritura o estatuto'], ['CERTIFICADO_VIGENCIA', 'Certificado de vigencia'],
      ['PODER_NOTARIAL', 'Poder notarial'], ['REGISTRO_EMPRESAS_EN_UN_DIA', 'Registro Empresas en un Día']]);
    campo(f, 'facultades_evidencia_ref', 'Referencia del documento (n.° o ubicación)');
    campo(f, 'facultades_actuacion', 'Actúa', null, [['INDIVIDUAL', 'En forma individual'], ['CONJUNTA', 'En forma conjunta']]);
    campo(f, 'correo_fuente', 'El correo consta en', null, [['', 'Elegir…'], ['CONSTA_EN_DOCUMENTO', 'Un documento'], ['CONFIRMADO_POR_ESCRITO_DESDE_ESE_CORREO', 'Confirmación escrita desde ese correo'],
      ['CONFIRMADO_EN_REUNION_REGISTRADA', 'Reunión registrada'], ['EXCEPCION_JUSTIFICADA', 'Excepción justificada']]);
    campo(f, 'correo_evidencia_ref', 'Referencia de esa evidencia');
    campo(f, 'correo_justificacion', 'Justificación (solo si es excepción)', 'area');
    var err = el('div', 'fir-aviso error'); err.hidden = true;
    var b = el('button', 'fir-btn ok', 'Guardar representante'); b.type = 'submit';
    f.appendChild(b); f.appendChild(err);
    f.addEventListener('submit', function (ev) {
      ev.preventDefault(); b.disabled = true; err.hidden = true;
      var datos = {};
      Array.prototype.forEach.call(f.querySelectorAll('[name]'), function (x) { var k = x.getAttribute('name'); var v = String(x.value || '').trim(); if (k && v) datos[k] = v; });
      rpc('firma_rep_registrar', { p_cliente_id: cli, p_datos: datos }).then(function (r) {
        if (!r || !r.ok) throw { codigo: r && r.codigo, faltantes: r && r.faltantes };
        f.remove(); listo();
      }).catch(function (e) {
        err.textContent = msg(e) + (e && e.faltantes ? ' Falta: ' + e.faltantes.map(function (k) { return FALTA[k] || k; }).join(', ') + '.' : '');
        err.hidden = false;
      }).then(function () { b.disabled = false; });
    });
    card.appendChild(f);
  }

  window.FirmaFicha = { montar: montar, insignia: insignia, refrescar: refrescarLista };
})();
