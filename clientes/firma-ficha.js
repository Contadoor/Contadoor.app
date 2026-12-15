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
   · FIRMA-1E-0:
       - condiciones comerciales: confirmar la propuesta aceptada (R01; extras sin efecto contractual solo el Master);
       - 4 ejes separados: contractual, invitación, documento y entrega (R09) — nunca «en preparación» si el PDF ya está disponible;
       - descargar el PDF firmado por URL temporal, verificando su huella en el navegador (R08; Master y `acuerdos` con alcance);
       - expediente y respaldo cifrado (solo Master, R07); recuperar documento/entrega sin pedir otra firma (R09).
     Los permisos de la UI vienen del servidor (firma_estado_cliente.permisos); el servidor vuelve a validar cada acción.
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
    SERVICIO_NO_DISPONIBLE: 'El servicio no está disponible. Intenta más tarde.', RED: 'No hay conexión. Intenta de nuevo.',
    CONFIRMACION_COMERCIAL_FALTANTE: 'Falta confirmar las condiciones comerciales (propuesta aceptada).',
    CONFIRMACION_COMERCIAL_DESACTUALIZADA: 'Las condiciones del cliente cambiaron: confírmalas de nuevo.',
    CONDICIONES_NO_REPRESENTADAS: 'El cliente tiene condiciones especiales que el acuerdo no recoge: solo el Master puede acreditarlas.',
    CONDICIONES_CAMBIARON: 'Las condiciones cambiaron mientras confirmabas. Vuelve a revisarlas.', DATOS_INVALIDOS: 'Revisa los datos ingresados.',
    PDF_NO_DISPONIBLE: 'El PDF firmado aún no está disponible.', INTEGRIDAD: 'El archivo no coincide con su huella registrada. Avisa al Master.',
    NOTA_REQUERIDA: 'Escribe una nota que explique la acción.', ESTADO_NO_PERMITE: 'El estado actual no permite esta acción.',
    HUELLA_NAVEGADOR: 'El archivo descargado no coincide con su huella. No se guardó.'
  };
  var COND = { VIGENTE: ['Condiciones confirmadas', 'verde'], DESACTUALIZADA: ['Condiciones cambiaron: confirmar de nuevo', 'rojo'],
               SIN_CONFIRMAR: ['Condiciones sin confirmar', 'ambar'] };
  var DOCUMENTO = { PENDIENTE: 'PDF firmado en preparación', DISPONIBLE: 'PDF firmado disponible', ERROR_REINTENTABLE: 'Error al generar el PDF (se reintenta)',
                    ERROR_FINAL: 'No se pudo generar el PDF firmado' };
  var ENTREGA = { PENDIENTE: 'Correo al cliente pendiente', ENVIADA: 'PDF enviado al cliente', ERROR_REINTENTABLE: 'El correo al cliente falló (se reintenta)',
                  ERROR_FINAL: 'El correo al cliente no salió', INCIERTA: 'No sabemos si el correo con el PDF llegó' };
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
  function edge(body, nombre) {
    var f = typeof window.edgeFetch === 'function' ? window.edgeFetch : function (n, b) {
      var tok = window._gestoorAccessToken;
      if (!tok) return Promise.reject({ status: 401 });
      return fetch(window.SB_URL + '/functions/v1/' + n, { method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: window.SB_KEY, Authorization: 'Bearer ' + tok }, body: JSON.stringify(b || {}) });
    };
    return f(nombre || 'firma-emitir', body).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok || !j || j.ok !== true) throw { status: r.status, codigo: (j && j.codigo) || 'SERVICIO_NO_DISPONIBLE', faltantes: j && j.faltantes };
        return j;
      });
    }, function (e) { throw { codigo: e && e.status === 401 ? 'SIN_SESION' : 'RED' }; });
  }
  function huella(bytes) {
    return crypto.subtle.digest('SHA-256', bytes).then(function (d) { return Array.prototype.map.call(new Uint8Array(d), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); });
  }
  function guardar(bytes, nombre, tipo) {
    var u = URL.createObjectURL(new Blob([bytes], { type: tipo })); var a = el('a'); a.href = u; a.download = nombre;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 30000);
  }
  function b64(s) { var bin = atob(s); var u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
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
      if (s.estado === 'FIRMADA' && s.firmada_at) det.push('firmado el ' + fecha(s.firmada_at));
      if (det.length) bS.appendChild(el('div', 'fir-sub', det.join(' · ')));
      // R09 · Ejes independientes: el PDF puede estar disponible aunque el correo haya fallado.
      var ejes = el('div', 'fir-ejes');
      function eje(lbl, txt, cls) { var x = el('div', 'fir-eje ' + (cls || '')); x.appendChild(el('span', 'fir-lbl', lbl)); x.appendChild(el('span', null, txt)); ejes.appendChild(x); }
      eje('Acuerdo', ESTADO_SOL[s.estado] || s.estado, s.estado === 'FIRMADA' ? 'verde' : '');
      if (s.invitacion_estado) eje('Invitación', INVITACION[s.invitacion_estado] || s.invitacion_estado, s.invitacion_estado === 'ERROR' || s.invitacion_estado === 'INCIERTA' ? 'rojo' : '');
      if (s.estado === 'FIRMADA') {
        eje('Documento', DOCUMENTO[s.documental_estado] || s.documental_estado || '', s.documental_estado === 'DISPONIBLE' ? 'verde' : /^ERROR/.test(s.documental_estado || '') ? 'rojo' : '');
        eje('Entrega', ENTREGA[s.entrega_pdf_estado] || s.entrega_pdf_estado || '', s.entrega_pdf_estado === 'ENVIADA' ? 'verde'
          : /^ERROR|INCIERTA/.test(s.entrega_pdf_estado || '') ? 'rojo' : '');
      }
      bS.appendChild(ejes);
      card.appendChild(bS);
    }
    if (d.seguimiento && d.seguimiento.faltantes && d.seguimiento.faltantes.length && !d.firmado) {
      card.appendChild(el('div', 'fir-nota', 'Falta: ' + d.seguimiento.faltantes.join(', ')));
    }

    // R01 · Condiciones comerciales (propuesta aceptada)
    var co = d.condiciones || {};
    if (!d.firmado && co.estado) {
      var bC = el('div', 'fir-bloque');
      bC.appendChild(el('div', 'fir-lbl', 'Condiciones comerciales'));
      var cc = COND[co.estado] || [co.estado, 'gris'];
      bC.appendChild(el('span', 'fir-sem ' + cc[1], cc[0]));
      if (co.propuesta_numero) bC.appendChild(el('div', 'fir-sub', 'Propuesta aceptada N° ' + co.propuesta_numero + (co.propuesta_fecha ? ' del ' + co.propuesta_fecha : '')));
      if (co.campos_extra && co.campos_extra.length) bC.appendChild(el('div', 'fir-nota', 'Condiciones fuera del acuerdo estándar: ' + co.campos_extra.join(', ') + '.'));
      card.appendChild(bC);
    }
    var perm = d.permisos || {};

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

    if (!d.firmado && !activa && co.estado && co.estado !== 'VIGENTE') {
      boton('Confirmar condiciones', 'ok', function () { condiciones(card, cli, perm, function () { recargar('Condiciones confirmadas.'); }); return null; });
    }
    if (!d.firmado && !activa && rep.estado === 'VIGENTE' && (!co.estado || co.estado === 'VIGENTE')) {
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
    if (s && s.estado === 'FIRMADA') {
      if (perm.pdf_firmado && s.documental_estado === 'DISPONIBLE') {
        boton('Descargar PDF firmado', 'ok', function () {
          return edge({ accion: 'pdf_firmado', solicitud_id: s.id }, 'firma-documentos').then(function (r) {
            return fetch(r.url, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' }).then(function (x) {
              if (!x.ok) throw { codigo: 'SERVICIO_NO_DISPONIBLE' }; return x.arrayBuffer();
            }).then(function (buf) {
              return huella(buf).then(function (h) { if (h !== r.sha256) throw { codigo: 'HUELLA_NAVEGADOR' }; guardar(buf, r.nombre, 'application/pdf'); return 'PDF firmado descargado (huella verificada).'; });
            });
          });
        });
      }
      if (perm.recuperar && /^ERROR/.test(s.documental_estado || '')) {
        boton('Reintentar el PDF firmado', null, function () {
          var m = prompt('Nota (qué se corrigió antes de reintentar):'); if (m === null) return null;
          return rpc('firma_entrega_recuperar', { p_solicitud_id: s.id, p_accion: 'REINTENTAR_DOCUMENTO', p_nota: m }).then(function (r) { if (!r || !r.ok) throw { codigo: r && r.codigo }; return recargar('Se volverá a generar el PDF firmado.'); });
        });
      }
      if (perm.recuperar && s.documental_estado === 'DISPONIBLE' && /^ERROR|INCIERTA/.test(s.entrega_pdf_estado || '')) {
        boton('Reenviar PDF al cliente', null, function () {
          var incierta = s.entrega_pdf_estado === 'INCIERTA';
          var m = incierta ? prompt('Puede que el cliente ya lo haya recibido. Nota obligatoria (por qué se reenvía):') : '';
          if (m === null) return null;
          return rpc('firma_entrega_recuperar', { p_solicitud_id: s.id, p_accion: 'REENVIAR_PDF', p_nota: m }).then(function (r) { if (!r || !r.ok) throw { codigo: r && r.codigo }; return recargar('El PDF firmado se reenviará al cliente.'); });
        });
      }
      if (perm.recuperar && s.entrega_pdf_estado === 'INCIERTA') {
        boton('Confirmar que lo recibió', null, function () {
          var m = prompt('¿Cómo confirmaste que el cliente recibió el PDF? (obligatorio)'); if (!m) return null;
          return rpc('firma_entrega_recuperar', { p_solicitud_id: s.id, p_accion: 'CONFIRMAR_RECIBIDO', p_nota: m }).then(function (r) { if (!r || !r.ok) throw { codigo: r && r.codigo }; return recargar('Entrega confirmada.'); });
        });
      }
      if (perm.expediente && s.documental_estado === 'DISPONIBLE') {
        boton('Exportar expediente', null, function () {
          return edge({ accion: 'expediente', solicitud_id: s.id }, 'firma-documentos').then(function (r) {
            var z = b64(r.zip_base64);
            return huella(z).then(function (h) { if (h !== r.sha256) throw { codigo: 'HUELLA_NAVEGADOR' }; guardar(z, r.nombre, 'application/zip'); return 'Expediente exportado (7 archivos, huellas verificadas).'; });
          });
        });
        boton('Respaldar en SharePoint', null, function () {
          return edge({ accion: 'respaldar', solicitud_id: s.id }, 'firma-documentos').then(function () { return 'Respaldo cifrado guardado en «Acuerdos firmados».'; });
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

  // ── Confirmación de condiciones comerciales (R01) ─────────────────────────
  function condiciones(card, cli, perm, listo) {
    var viejo = card.querySelector('.fir-form'); if (viejo) { viejo.remove(); return; }
    var f = el('form', 'fir-form'); f.noValidate = true;
    f.appendChild(el('div', 'fir-lbl', 'Confirmar condiciones comerciales (propuesta aceptada)'));
    var info = el('div', 'fir-sub', 'Cargando condiciones…'); f.appendChild(info);
    var err = el('div', 'fir-aviso error'); err.hidden = true;
    rpc('firma_condiciones_ver', { p_cliente_id: cli }).then(function (v) {
      if (!v || !v.ok) throw { codigo: v && v.codigo };
      var e = v.estandar || {};
      info.textContent = 'Plan ' + (e.plan_codigo || '—') + ' · ' + (e.monto_base != null ? e.monto_base : '—') + ' ' + (e.moneda_plan || '') + ' · IVA ' + (e.iva_condicion || '—')
        + (e.modalidad_pago ? ' · pago ' + e.modalidad_pago : '');
      var extras = v.campos_extra || [];
      if (extras.length) f.appendChild(el('div', 'fir-nota', 'Fuera del acuerdo estándar: ' + extras.join(', ') + '. Debe corregirse la ficha o, solo el Master, acreditar que no tienen efecto contractual.'));
      campo(f, 'propuesta_numero', 'N° de la propuesta aceptada');
      campo(f, 'propuesta_fecha', 'Fecha de la propuesta', 'date');
      campo(f, 'evidencia_ref', 'Dónde consta la aceptación (correo, carpeta…)');
      var dec = extras.length ? (perm.acreditar_extras ? [['EXTRAS_SIN_EFECTO_CONTRACTUAL', 'Acredito que esas condiciones no tienen efecto contractual']] : [])
                              : [['ESTANDAR', 'Las condiciones de la ficha son las de la propuesta aceptada']];
      if (!dec.length) { err.textContent = ERR.CONDICIONES_NO_REPRESENTADAS; err.hidden = false; f.appendChild(err); return; }
      campo(f, 'decision', 'Decisión', null, dec);
      var b = el('button', 'fir-btn ok', 'Confirmar'); b.type = 'submit'; f.appendChild(b); f.appendChild(err);
      f.addEventListener('submit', function (ev) {
        ev.preventDefault(); b.disabled = true; err.hidden = true;
        var datos = { sha256_condiciones: v.sha256_condiciones };
        Array.prototype.forEach.call(f.querySelectorAll('[name]'), function (x) { datos[x.getAttribute('name')] = String(x.value || '').trim(); });
        rpc('firma_condiciones_confirmar', { p_cliente_id: cli, p_datos: datos }).then(function (r) {
          if (!r || !r.ok) throw { codigo: r && r.codigo };
          f.remove(); listo();
        }).catch(function (x) { err.textContent = msg(x); err.hidden = false; }).then(function () { b.disabled = false; });
      });
    }).catch(function (x) { info.textContent = msg(x); });
    card.appendChild(f);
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
