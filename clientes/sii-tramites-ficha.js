/* ============================================================
   clientes/sii-tramites-ficha.js — SII-PET (29-11): en la ficha del cliente, «Trámites y cartas del SII vigentes»
   (peticiones administrativas agrupadas con su estado + cartas/notificaciones no atendidas), con «Ver texto» y «Marcar atendida».
   · RPC (JWT del usuario, migración 202611291500_sii_peticiones): sii_tramites_lista(p_vista 'vigentes', p_cliente) ·
     sii_tramite_detalle · sii_seguimiento_marcar. El permiso lo decide el servidor (el mismo de la ficha).
   · Todo dato del servidor se pinta con textContent. Sin estilos en línea (CSP): clientes/sii-tramites-ficha.css.
   · Si la RPC aún no está instalada (PGRST202) la tarjeta no se muestra (no rompe la ficha).
   Uso: GestoorSiiTram.montar(elemento, clienteId) · GestoorSiiTram.cerrar()
   ============================================================ */
(function () {
  var actual = null, seq = 0;
  var ESTADO = { recibida: 'Recibida por el SII', admitida: 'Admitida · esperando respuesta', requiere_antecedentes: 'El SII pide antecedentes',
                 cerrada: 'Cerrada por el SII', abierta: 'Por revisar' };
  var TIPO = { peticion: 'Petición administrativa', solicitud: 'Solicitud', carta: 'Carta', notificacion: 'Notificación' };
  var PASO = { recibida: 'Recibida', admitida: 'Admitida', antecedentes: 'Requiere antecedentes', cerrada: 'Cerrada' };
  var ERR = { SII_SIN_PERMISO: 'Solo el Master o el analista asignado pueden marcarlo.', SII_NO_EXISTE: 'Ya no está en Gestoor (recarga).',
              SII_NOTA_LARGA: 'La nota puede tener hasta 500 caracteres.', SII_DATOS: 'Datos no válidos.' };

  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function rpc(fn, args) {
    if (typeof window.sbFetch !== 'function') return Promise.reject({ codigo: 'SIN_SESION' });
    return window.sbFetch('rpc/' + fn, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(args || {}) }).then(function (r) {
      return r.text().then(function (t) { var j = null; try { j = JSON.parse(t); } catch (e) {}
        if (!r.ok) throw { status: r.status, codigo: (j && (j.code === 'PGRST202' ? 'PGRST202' : j.message)) || ('HTTP ' + r.status) };
        return j; });
    });
  }
  function dma(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? m[3] + '-' + m[2] + '-' + m[1] : ''; }
  function hoy() { try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); } catch (e) { return new Date().toISOString().slice(0, 10); } }
  function dias(a, b) { var x = Date.parse(a + 'T00:00:00Z'), y = Date.parse(String(b).slice(0, 10) + 'T00:00:00Z'); return isNaN(x) || isNaN(y) ? null : Math.round((y - x) / 864e5); }
  function vence(iso) { var n = dias(hoy(), iso); if (n === null) return ''; return n < 0 ? 'vencida hace ' + (-n) + (n === -1 ? ' día' : ' días') : n === 0 ? 'vence HOY' : 'vence en ' + n + (n === 1 ? ' día' : ' días'); }

  function linea(i) {
    if (i.tipo === 'peticion' || i.tipo === 'solicitud') {
      var p = [];
      if (i.fecha_ingreso) p.push('Ingreso ' + dma(i.fecha_ingreso));
      if (i.estado === 'admitida' && i.plazo_sii) p.push('Plazo del SII ' + i.plazo_sii + (i.plazo_sii_fecha ? ' (≈ ' + dma(i.plazo_sii_fecha) + ')' : ''));
      if (i.estado === 'cerrada' && i.fecha_cierre) p.push('Cerrada el ' + dma(i.fecha_cierre));
      var pasos = (i.cartas || []).map(function (c) { return PASO[c.paso]; }).filter(Boolean);
      if (pasos.length) p.push(pasos.join(' → '));
      return p.join(' · ');
    }
    return (TIPO[i.tipo] || 'Carta') + ' del ' + (dma(i.fecha) || 'sin fecha') + (i.plazo ? ' · Plazo: ' + i.plazo : '');
  }

  function verTexto(li, i, btn) {
    var caja = li.querySelector('.sit-texto');
    if (caja) { caja.remove(); btn.textContent = 'Ver texto'; return; }
    btn.disabled = true;
    rpc('sii_tramite_detalle', { p_cliente: actual.clienteId, p_tipo: i.tipo, p_clave: String(i.clave) }).then(function (r) {
      btn.disabled = false;
      if (!r || r.ok !== true) throw { codigo: r && r.codigo };
      var d = el('div', 'sit-texto');
      (r.cartas || []).forEach(function (c) {
        d.appendChild(el('h5', null, (c.paso ? PASO[c.paso] : c.titulo) + (c.fecha ? ' · ' + dma(c.fecha) : '')));
        d.appendChild(el('div', null, c.texto || 'Cartapra no trajo el texto de esta carta (solo el título).'));
      });
      li.appendChild(d); btn.textContent = 'Ocultar texto';
    }).catch(function (e) { btn.disabled = false; li.appendChild(el('div', 'sit-err', 'No se pudo abrir: ' + (ERR[e && e.codigo] || (e && e.codigo) || 'error'))); });
  }

  function formMarcar(li, i) {
    if (li.querySelector('.sit-form')) return;
    var f = el('div', 'sit-form');
    var ta = el('textarea'); ta.maxLength = 500; ta.placeholder = 'Nota (opcional): qué se hizo'; ta.setAttribute('aria-label', 'Nota');
    var fila = el('div', 'sit-acc'), si = el('button', 'sit-btn ok', 'Confirmar «Atendida»'), no = el('button', 'sit-btn', 'Cancelar'), err = el('div', 'sit-err');
    si.type = 'button'; no.type = 'button';
    no.onclick = function () { f.remove(); };
    si.onclick = function () {
      si.disabled = true; err.textContent = '';
      rpc('sii_seguimiento_marcar', { p_cliente: actual.clienteId, p_tipo: i.tipo, p_clave: String(i.clave), p_accion: 'atendida', p_nota: ta.value.trim() || null }).then(function (r) {
        if (!r || r.ok !== true) throw { codigo: r && r.codigo };
        if (window.toast) window.toast('Listo: marcada como atendida.');
        cargar();
      }).catch(function (e) { si.disabled = false; err.textContent = ERR[e && e.codigo] || ('No se pudo marcar: ' + ((e && e.codigo) || 'error')); });
    };
    fila.appendChild(si); fila.appendChild(no); f.appendChild(ta); f.appendChild(fila); f.appendChild(err); li.appendChild(f); ta.focus();
  }

  function pintar(j) {
    var box = actual.el; box.textContent = '';
    var card = el('div', 'sit-card'), hd = el('div', 'sit-hd');
    var ic = el('i', 'ic sit-ic'); ic.innerHTML = window.gIcon ? window.gIcon('correo') : ''; hd.appendChild(ic);
    var h3 = el('h3', null, 'Trámites y cartas del SII '); h3.appendChild(el('span', null, 'vigentes')); hd.appendChild(h3);
    var t = j.totales || {}, cnt = el('div', 'sit-cnt');
    [['rojo', 'Urgente'], ['ambar', 'En trámite'], ['verde', 'Cerradas'], ['gris', 'Por revisar']].forEach(function (x) {
      if (t[x[0]] > 0) cnt.appendChild(el('span', 'sit-sem ' + x[0], x[1] + ': ' + t[x[0]]));
    });
    hd.appendChild(cnt); card.appendChild(hd);
    var L = j.items || [];
    if (!L.length) card.appendChild(el('div', 'sit-vacio', 'Sin trámites ni cartas del SII vigentes. ✓'));
    else {
      var ul = el('ul', 'sit-lista');
      L.slice(0, 8).forEach(function (i) {
        var li = el('li', i.semaforo || 'gris'), fila = el('div', 'sit-fila'), tx = el('div', 't');
        tx.appendChild(el('b', null, (i.tramite || i.titulo) + ' · ' + (ESTADO[i.estado] || i.estado)));
        if (i.tramite) tx.appendChild(el('small', null, i.titulo));
        tx.appendChild(el('small', null, linea(i)));
        if (i.estado === 'requiere_antecedentes') tx.appendChild(el('small', i.semaforo === 'rojo' ? 'urg' : '', i.fecha_limite ? 'Responder antes del ' + dma(i.fecha_limite) + ' · ' + vence(i.fecha_limite) : 'Revisa la fecha límite en la carta'));
        if (i.resultado) tx.appendChild(el('span', 'res', 'Resultado: ' + i.resultado));
        fila.appendChild(tx);
        var acc = el('div', 'sit-acc'), bv = el('button', 'sit-btn', 'Ver texto'); bv.type = 'button';
        bv.onclick = function () { verTexto(li, i, bv); }; acc.appendChild(bv);
        if (i.puede_marcar) { var bm = el('button', 'sit-btn ok', 'Marcar atendida'); bm.type = 'button'; bm.onclick = function () { formMarcar(li, i); }; acc.appendChild(bm); }
        fila.appendChild(acc); li.appendChild(fila); ul.appendChild(li);
      });
      card.appendChild(ul);
    }
    var pie = el('div', 'sit-pie'), a = el('a', null, (L.length > 8 ? 'Ver los ' + L.length + ' vigentes' : 'Abrir en Trámites SII') + ' →');
    a.href = '../sii-tramites/index.html?cliente=' + encodeURIComponent(actual.clienteId); pie.appendChild(a);
    if (j.historial_n > 0) pie.appendChild(el('span', null, 'Historial (atendidas o cerradas, 12 meses): ' + j.historial_n));
    card.appendChild(pie);
    box.appendChild(card);
  }

  function cargar() {
    if (!actual) return Promise.resolve();
    var mio = actual, n = ++seq;
    return rpc('sii_tramites_lista', { p_vista: 'vigentes', p_cliente: mio.clienteId }).then(function (j) {
      if (actual !== mio || n !== seq) return;
      if (!j || j.ok !== true || !Array.isArray(j.items)) throw { codigo: (j && j.codigo) || 'SII_RESPUESTA' };
      pintar(j);
    }).catch(function (e) {
      if (actual !== mio || n !== seq) return;
      mio.el.textContent = '';
      if (e && (e.codigo === 'PGRST202' || e.status === 404)) return;            // aún no instalado: no se muestra
      if (e && e.status === 403) return;                                          // sin permiso: la ficha ya lo controla
      var c = el('div', 'sit-card'); c.appendChild(el('div', 'sit-err', 'No se pudieron cargar los trámites del SII. Vuelve a abrir la ficha.')); mio.el.appendChild(c);
    });
  }

  window.GestoorSiiTram = {
    montar: function (elemento, clienteId) { if (!elemento || !(Number(clienteId) > 0)) return; actual = { el: elemento, clienteId: Number(clienteId) }; cargar(); },
    cerrar: function () { actual = null; seq++; },
    recargar: cargar
  };
})();
