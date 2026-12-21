/* ============================================================
   clientes/onb-accesos-ficha.js — ONB-ACCESOS-1 (07-12-2026): tarjeta «Accesos del cliente» en la ficha.
   · Estado por RPC onb_accesos_estado (solo Master/Admin; si responde 42501 no se muestra nada). Nunca trae claves.
   · «Enviar enlace de accesos» / «Reenviar» → Edge onb-accesos-invitar (JWT del usuario; el correo sale desde info@).
     Reenviar crea un enlace nuevo y el anterior deja de servir.
   · «Anular enlace» → RPC onb_accesos_anular (pide motivo).
   · Todo dato del servidor se pinta con textContent. Estilos en clientes/onb-accesos-ficha.css (sin estilos en línea).
   Uso: OnbAccesosFicha.montar(elemento, clienteId)
   · ONB-ACCESOS-3 (08-12): también en el CASO de Onboarding (cliente nuevo, sin ficha): OnbAccesosFicha.montar(elemento, casoId, { caso: true }).
     Estado por onb_accesos_estado_caso, envío con { caso_id } y anular con onb_accesos_anular_caso (Master y equipo Comercial).
     Lo que el cliente escribe (RUT, razón social, contacto, correo) llena el caso; «Crear cliente» pasa todo a la ficha.
   ============================================================ */
(function () {
  'use strict';
  var seq = 0;
  var NOMBRE = { sii_empresa: 'Clave SII de la empresa', sii_socio: 'Clave SII del socio', previred: 'Previred',
                 licencias: 'Portal de Licencias Médicas', caja: 'Caja de compensación' };
  var ESTADO = { en_ficha: ['Ya en la ficha', 'verde'], entregada: ['Entregada · falta pasarla a la ficha', 'ambar'],
                 por_telefono: ['La dará por teléfono', 'ambar'], no_aplica: ['No aplica', 'gris'],
                 caducada: ['Caducó sin pasar a la ficha · pedir de nuevo', 'rojo'], pendiente: ['Pendiente', 'rojo'] };
  var ERR = { RP_CLIENTE_SIN_CORREO: 'La ficha no tiene un correo válido del cliente.', RP_CLIENTE_SIN_RUT: 'La ficha no tiene un RUT válido.',
              RP_LIMITE: 'Demasiados envíos en la última hora. Prueba más tarde.', CORREO_NO_ENVIADO: 'No se pudo enviar el correo. Intenta de nuevo.',
              SIN_PERMISO: 'Solo el Master o un administrador puede hacerlo.', SIN_SESION: 'Tu sesión venció. Vuelve a entrar.',
              RP_MOTIVO_REQUERIDO: 'Escribe un motivo (5 a 200 caracteres).', RP_CASO_CERRADO: 'Este caso ya se cerró.' };

  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function rpc(fn, args) {
    if (typeof window.sbFetch !== 'function') return Promise.reject({ codigo: 'SIN_SESION' });
    return window.sbFetch('rpc/' + fn, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(args || {}) }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (j) {
        if (!r.ok) throw { status: r.status, codigo: (j && j.code === '42501') ? 'SIN_PERMISO' : ((j && j.message) || ('HTTP ' + r.status)) };
        return j;
      });
    });
  }
  function edge(fn, body) {
    var f = typeof window.edgeFetch === 'function' ? window.edgeFetch : function (n, b) {
      var tok = window._gestoorAccessToken;
      if (!tok) return Promise.reject({ status: 401 });
      return fetch(window.SB_URL + '/functions/v1/' + n, { method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: window.SB_KEY, Authorization: 'Bearer ' + tok }, body: JSON.stringify(b || {}) });
    };
    return f(fn, body).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok || !j || j.ok !== true) throw { status: r.status, codigo: (j && j.error) || 'ERROR' };
        return j;
      });
    }, function (e) { throw { codigo: e && e.status === 401 ? 'SIN_SESION' : 'RED' }; });
  }
  function fecha(iso) {
    var d = new Date(iso); if (!iso || isNaN(d.getTime())) return '';
    return d.toLocaleString('es-CL', { timeZone: 'America/Santiago', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }
  function msg(e) { var c = e && e.codigo; return ERR[c] || ('No se pudo completar (' + (c || 'error') + ').'); }

  function pintar(cont, clienteId, d, o) {
    cont.textContent = '';
    var caso = !!(o && o.caso);
    var inv = d.invitacion, acc = d.accesos || {};
    var card = el('div', 'oac-card');
    var hd = el('div', 'oac-hd');
    var h = el('h3', null, 'Accesos del cliente '); hd.appendChild(h);
    if (inv) {
      var sem = acc.completo ? ['Completo', 'verde'] : [String(acc.faltan || 0) + (acc.faltan === 1 ? ' pendiente' : ' pendientes'), 'rojo'];
      hd.appendChild(el('span', 'oac-sem ' + sem[1], sem[0]));
      if (acc.por_pasar_a_ficha) hd.appendChild(el('span', 'oac-sem ambar', acc.por_pasar_a_ficha + ' por pasar a la ficha'));
    }
    card.appendChild(hd);

    var info = el('div', 'oac-info');
    if (!inv) info.textContent = caso
      ? 'Todavía no le enviamos el enlace. Ahí el cliente escribe el RUT y la razón social de su empresa, su contacto, sus claves (SII, Previred, licencias, caja) y su correo de notificaciones.'
      : 'Todavía no le enviamos el enlace para que entregue sus claves (SII, Previred, licencias, caja) y su correo de notificaciones.';
    else {
      var est = inv.anulada_at ? 'Enlace anulado el ' + fecha(inv.anulada_at)
        : !inv.vigente ? 'El enlace venció el ' + fecha(inv.expira_at)
        : (inv.envio_estado === 'enviado' ? 'Enlace enviado el ' + fecha(inv.envio_at) : inv.envio_estado === 'error' ? 'El correo del enlace falló' : 'Enlace creado')
          + ' · vence el ' + fecha(inv.expira_at);
      info.textContent = est + (inv.abierta_at ? ' · el cliente ya lo abrió' : inv.vigente ? ' · aún no lo abre' : '');
      if (inv.recordatorios > 0 && !acc.completo) info.textContent += ' · ' + inv.recordatorios + (inv.recordatorios === 1 ? ' recordatorio automático enviado' : ' recordatorios automáticos enviados') + ' (sigue a diario hasta que complete)';
    }
    card.appendChild(info);

    if (inv && Array.isArray(acc.items)) {
      var ul = el('ul', 'oac-lista');
      acc.items.forEach(function (it) {
        var e = ESTADO[it.estado] || [it.estado, 'gris'];
        var li = el('li', e[1]);
        var t = el('div', 't');
        t.appendChild(el('b', null, (NOMBRE[it.acceso] || it.acceso) + (it.acceso === 'sii_socio' && it.titular_nombre ? ' · ' + it.titular_nombre : '')));
        var sub = caso && it.estado === 'entregada' ? 'Entregada · pasa a la ficha al crear el cliente' : e[0];
        if (it.estado === 'entregada' && it.vence_at) sub += ' (vence el ' + fecha(it.vence_at) + ')';
        t.appendChild(el('small', null, sub));
        li.appendChild(t); ul.appendChild(li);
      });
      card.appendChild(ul);
      var dt = acc.datos;
      var pie = el('div', 'oac-datos');
      pie.appendChild(el('div', null, 'Correo para notificaciones: ' + ((dt && dt.correo_notificaciones) || 'pendiente')));
      if (dt && dt.contacto_nombre) pie.appendChild(el('div', null, 'Contacto: ' + dt.contacto_nombre + (dt.contacto_telefono ? ' · ' + dt.contacto_telefono : '')));
      if (dt && dt.tiene_trabajadores != null) pie.appendChild(el('div', null, 'Tiene trabajadores: ' + (dt.tiene_trabajadores ? 'Sí' : 'No')));
      if (dt && dt.tiene_caja != null) pie.appendChild(el('div', null, 'Caja de compensación: ' + (dt.tiene_caja ? 'Sí' + (dt.caja_nombre ? ' · ' + dt.caja_nombre : '') : 'No')));
      if (dt && dt.contador_nombre) pie.appendChild(el('div', null, 'Contador anterior: ' + dt.contador_nombre + [dt.contador_correo, dt.contador_telefono].filter(Boolean).map(function (x) { return ' · ' + x; }).join('')));
      card.appendChild(pie);
      if (caso) card.appendChild(el('div', 'oac-nota', acc.empresa_completa
          ? 'Lo que escribió el cliente ya está en este caso (recarga para verlo). Al «Crear cliente», sus datos y claves pasan a la ficha; ahí se promueven con la herramienta del Mac.'
          : 'Falta que el cliente escriba el RUT y la razón social de su empresa.'));
      else if (acc.por_pasar_a_ficha) card.appendChild(el('div', 'oac-nota', 'Las claves entregadas se pasan a la ficha con la herramienta del Mac (la misma de Renta). Caducan a los 60 días.'));
    }

    var accs = el('div', 'oac-acc'), out = el('div', 'oac-msg');
    var vig = inv && inv.vigente;
    var bEnv = el('button', 'oac-btn ok', vig ? 'Reenviar enlace' : 'Enviar enlace de accesos'); bEnv.type = 'button';
    bEnv.onclick = function () {
      if (vig && !window.confirm('Se enviará un enlace NUEVO y el anterior dejará de servir. ¿Seguimos?')) return;
      bEnv.disabled = true; out.className = 'oac-msg'; out.textContent = 'Enviando…';
      var body = caso ? { caso_id: Number(clienteId), recordatorio: !!inv } : { cliente_id: Number(clienteId), recordatorio: !!inv };
      edge('onb-accesos-invitar', body).then(function (r) {
        out.className = 'oac-msg ok'; out.textContent = 'Listo: enlace enviado a ' + r.correo + '.';
        setTimeout(function () { montar(cont, clienteId, o); }, 1200);
      }).catch(function (e) { bEnv.disabled = false; out.className = 'oac-msg err'; out.textContent = msg(e); });
    };
    accs.appendChild(bEnv);
    if (vig) {
      var bAn = el('button', 'oac-btn', 'Anular enlace'); bAn.type = 'button';
      // 21-12 (Luciano): motivo obligatorio pero de un clic; «Otro» permite escribirlo.
      var MOTIVOS = [['📨 Envió los accesos de otra forma', 'El cliente envió los accesos por otra vía (correo o WhatsApp)'],
                     ['🔕 No respondió', 'Sin respuesta del cliente tras los recordatorios'],
                     ['❌ Ya no será cliente', 'El cliente no continuará con Contadoor'],
                     ['✏️ Otro…', null]];
      var anular = function (m) {
        bAn.disabled = true; caja.hidden = true; out.className = 'oac-msg'; out.textContent = 'Anulando…';
        (caso ? rpc('onb_accesos_anular_caso', { p_caso_id: Number(clienteId), p_motivo: String(m) }) : rpc('onb_accesos_anular', { p_cliente_id: Number(clienteId), p_motivo: String(m) }))
          .then(function () { montar(cont, clienteId, o); })
          .catch(function (e) { bAn.disabled = false; out.className = 'oac-msg err'; out.textContent = msg({ codigo: /RP_MOTIVO/.test(e && e.codigo) ? 'RP_MOTIVO_REQUERIDO' : e && e.codigo }); });
      };
      var caja = el('div', 'oac-motivos'); caja.hidden = true;
      caja.appendChild(el('div', 'oac-motivos-t', '¿Por qué anulas el enlace?'));
      MOTIVOS.forEach(function (x) {
        var b = el('button', 'oac-btn', x[0]); b.type = 'button';
        b.onclick = function () {
          if (x[1]) return anular(x[1]);
          var m = window.prompt('Escribe el motivo (5 a 200 caracteres)');
          if (m != null) anular(m);
        };
        caja.appendChild(b);
      });
      bAn.onclick = function () { caja.hidden = !caja.hidden; };
      accs.appendChild(bAn); accs.appendChild(caja);
    }
    card.appendChild(accs); card.appendChild(out);
    cont.appendChild(card);
  }

  function montar(cont, clienteId, o) {
    if (!cont) return;
    var mio = ++seq, caso = !!(o && o.caso);
    (caso ? ((o && o.rpc) || rpc)('onb_accesos_estado_caso', { p_caso_id: Number(clienteId) }) : rpc('onb_accesos_estado', { p_cliente_id: Number(clienteId) })).then(function (d) {
      if (mio !== seq || !d) return;
      if (caso && d.estado_caso !== 'por_iniciar') { cont.textContent = ''; return; } /* creado o descartado: el avance sigue en la ficha */
      pintar(cont, clienteId, d, o);
    }).catch(function () { if (mio === seq) cont.textContent = ''; /* sin permiso o sin instalar: la ficha sigue igual */ });
  }
  /* ONB-4: «Nuevo onboarding» envía el enlace apenas crea el caso. */
  function invitarCaso(casoId) { return edge('onb-accesos-invitar', { caso_id: Number(casoId), recordatorio: false }); }
  window.OnbAccesosFicha = { montar: montar, invitarCaso: invitarCaso, mensaje: msg };
})();
