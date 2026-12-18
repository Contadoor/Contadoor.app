/* ============================================================
   clientes/previred-cartapra.js — Botón «Previred» en la lista de Clientes (PREVIRED-1, 11-12).
   · Habla SOLO con la Edge `cartapra` de Gestoor (JWT del usuario): acciones «previred_estado» y «previred_actualizar».
     La llave de Cartapra nunca llega al navegador.
   · Previred es UNO por oficina: el usuario y la clave de Previred de la oficina se escriben en la ventana de Cartapra
     (PREVIRED-3, 18-12: «previred_ventana_oficina», solo Master; iframe de app.cartapra.com + postMessage verificado).
     Gestoor nunca ve la clave. El panel de Cartapra queda como alternativa.
   · El botón aparece solo si el servidor responde (Master o conector). 403/otros → no se muestra.
   · Todo dato externo se pinta con textContent.
   ============================================================ */
(function () {
  var PANEL = 'https://app.cartapra.com/', CARTAPRA = 'https://app.cartapra.com';
  var ventana = null, alMensaje = null;
  var iniciado = false, cont = null, velo = null, modal = null, est = null, ocupado = false;

  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function horaChile(iso) {
    var d = new Date(iso); if (!iso || isNaN(d.getTime())) return null;
    return d.toLocaleString('es-CL', { timeZone: 'America/Santiago', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }
  function edge(body) {
    var tok = window._gestoorAccessToken;
    var f = typeof window.edgeFetch === 'function' ? window.edgeFetch : function (fn, b) {
      if (!tok || typeof window.SB_URL !== 'string' || typeof window.SB_KEY !== 'string') return Promise.reject({ status: 401, error: 'SIN_SESION' });
      return fetch(window.SB_URL + '/functions/v1/' + fn, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: window.SB_KEY, Authorization: 'Bearer ' + tok }, body: JSON.stringify(b) });
    };
    return f('cartapra', body).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok || !j || j.ok !== true) throw { status: r.status, error: (j && j.error) || 'ERROR', detalle: j && j.detalle, reintentarEn: j && j.reintentarEn };
        return j;
      });
    });
  }

  function estilos() {
    if (document.getElementById('prv-css')) return;
    var s = el('style'); s.id = 'prv-css';
    s.textContent = [
      '.prv-abrir{display:inline-flex;align-items:center;gap:7px;min-height:38px;padding:8px 14px;border-radius:10px;border:1px solid rgba(70,214,154,.45);background:rgba(70,214,154,.08);color:#F3E9F4;font:600 13px var(--g-texto,Inter,system-ui,sans-serif);cursor:pointer}',
      '.prv-abrir:hover{background:rgba(70,214,154,.16)}.prv-abrir .prv-pt{width:8px;height:8px;border-radius:50%;background:#8E7A91}',
      '.prv-abrir.ok .prv-pt{background:#46D69A}.prv-abrir.mal .prv-pt{background:#FF8A7A}.prv-abrir.falta .prv-pt{background:#FFC85A}',
      '.prv-velo{position:fixed;inset:0;background:rgba(10,3,12,.72);z-index:1200}',
      '.prv-modal{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(480px,calc(100vw - 32px));z-index:1201;border:1px solid #4A2B50;border-radius:18px;background:#1E0D22;color:#F3E9F4;padding:20px 22px;font:14px var(--g-texto,Inter,system-ui,sans-serif)}',
      '.prv-modal h3{font:800 17px var(--g-titulo,Montserrat,sans-serif);margin:0 0 12px}.prv-modal h3 span{color:#E39BE5}',
      '.prv-est{display:flex;gap:10px;align-items:flex-start;padding:12px;border-radius:12px;background:rgba(42,20,48,.72);margin-bottom:12px}',
      '.prv-est b{display:block;font-size:14px}.prv-est small{color:#C9A8CC;font-size:12px;line-height:1.45;display:block;margin-top:2px}',
      '.prv-dot{width:10px;height:10px;border-radius:50%;margin-top:4px;flex:none}.prv-dot.ok{background:#46D69A}.prv-dot.mal{background:#FF8A7A}.prv-dot.falta{background:#FFC85A}.prv-dot.lee{background:#5CC8FF}',
      '.prv-datos{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px}.prv-datos div{padding:8px 10px;border-radius:10px;background:rgba(255,255,255,.04)}',
      '.prv-datos b{display:block;font-size:18px}.prv-datos small{color:#C9A8CC;font-size:11px}',
      '.prv-pasos{margin:0 0 12px 18px;padding:0;color:#E5D3E7;font-size:13px;line-height:1.55}',
      '.prv-msg{min-height:18px;font-size:12.5px;color:#C9A8CC;margin:0 0 10px}.prv-msg.err{color:#FF8A7A}.prv-msg.ok{color:#46D69A}',
      '.prv-acc{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end}',
      '.prv-btn{min-height:38px;padding:8px 14px;border-radius:10px;border:1px solid #5A3A60;background:transparent;color:#F3E9F4;font:600 13px var(--g-texto,Inter,sans-serif);cursor:pointer;text-decoration:none;display:inline-flex;align-items:center}',
      '.prv-btn.prim{background:#924893;border-color:#924893}.prv-btn:disabled{opacity:.5;cursor:default}',
      '.prv-win{position:fixed;inset:0;background:rgba(10,3,12,.78);z-index:1300;display:flex;align-items:center;justify-content:center}',
      '.prv-win iframe{width:min(460px,94vw);height:min(720px,90vh);border:0;border-radius:16px;background:#fff}',
      '.prv-win .x{position:absolute;top:14px;right:16px;width:40px;height:40px;border-radius:50%;border:1px solid #5A3A60;background:#1E0D22;color:#F3E9F4;font-size:18px;cursor:pointer}'
    ].join('');
    document.head.appendChild(s);
  }

  // Estado resumido para el botón y el panel: ok | falta (sin usuario) | mal (clave rechazada) | lee (leyendo)
  function clase(p) { return !p.configurado ? 'falta' : p.rechazado ? 'mal' : p.leyendo ? 'lee' : 'ok'; }

  function pintarBoton() {
    if (!cont) return;
    var c = est ? clase(est) : '';
    var b = cont.querySelector('.prv-abrir');
    b.className = 'prv-abrir ' + (c === 'lee' ? 'ok' : c);
    b.title = c === 'falta' ? 'Falta conectar el Previred de la oficina' : c === 'mal' ? 'Previred rechazó la clave guardada' : 'Previred conectado';
  }

  function cerrar() { cerrarVentana(); if (velo) velo.remove(); if (modal) modal.remove(); velo = modal = null; document.removeEventListener('keydown', esc); }
  function esc(e) { if (e.key === 'Escape') cerrar(); }

  function pintarModal(msg, tipo) {
    if (!modal) return;
    modal.textContent = '';
    var h = el('h3'); h.appendChild(document.createTextNode('Conexión con ')); h.appendChild(el('span', '', 'Previred')); modal.appendChild(h);
    var p = est || { configurado: false, usuarios: [] };
    var c = clase(p), u = (p.usuarios || [])[0] || {};
    var caja = el('div', 'prv-est'); caja.appendChild(el('i', 'prv-dot ' + c));
    var t = el('div');
    var tit = c === 'falta' ? 'Falta conectar Previred' : c === 'mal' ? 'Previred rechazó la clave' : c === 'lee' ? 'Leyendo Previred…' : 'Previred conectado';
    t.appendChild(el('b', '', tit));
    var sub = c === 'falta' ? 'Previred se conecta una sola vez para toda la oficina: se guarda el usuario de Previred que ve a todas las empresas.'
      : c === 'mal' ? (u.error ? String(u.error) : 'Alguien cambió la clave en Previred.') + ' Vuelve a guardarla en el panel de Cartapra.'
      : c === 'lee' ? 'Cartapra está leyendo todas las empresas (unos minutos). Vuelve a revisar en un rato.'
      : 'Cartapra lee Previred todas las madrugadas.';
    var ul = horaChile(u.ultimaLectura); if (ul && c !== 'falta') sub += ' Última lectura: ' + ul + '.';
    t.appendChild(el('small', '', sub)); caja.appendChild(t); modal.appendChild(caja);

    if (c === 'falta' || c === 'mal') {
      var ol = el('ol', 'prv-pasos');
      ['Presiona «Conectar Previred de la oficina».', 'En la ventana de Cartapra escribe el RUT de la PERSONA que entra a Previred (no el de la empresa) y su clave. Gestoor no la ve.',
       'Ese usuario debe tener a cargo las empresas de los clientes: todas las que vea quedan conectadas.', 'Al terminar se leen solos los últimos 13 meses (unos minutos).']
        .forEach(function (x) { ol.appendChild(el('li', '', x)); });
      modal.appendChild(ol);
    } else if (u.resumen) {
      var g = el('div', 'prv-datos');
      [[u.resumen.enPrevired, 'empresas en Previred'], [u.resumen.leidas, 'empresas leídas'], [u.resumen.noEstanEnPrevired, 'conectadas que no ve Previred'], [p.alertasAltas, 'alertas importantes']]
        .forEach(function (x) { var d = el('div'); d.appendChild(el('b', '', x[0] == null ? '—' : String(x[0]))); d.appendChild(el('small', '', x[1])); g.appendChild(d); });
      modal.appendChild(g);
    }
    modal.appendChild(el('p', 'prv-msg' + (tipo ? ' ' + tipo : ''), msg || ''));

    var acc = el('div', 'prv-acc');
    var bc = el('button', 'prv-btn', 'Cerrar'); bc.type = 'button'; bc.onclick = cerrar; acc.appendChild(bc);
    var a = el('a', 'prv-btn', 'Abrir panel de Cartapra'); a.href = PANEL; a.target = '_blank'; a.rel = 'noopener noreferrer'; acc.appendChild(a);
    if (c === 'falta' || c === 'mal') {
      var br = el('button', 'prv-btn', 'Revisar de nuevo'); br.type = 'button'; br.disabled = ocupado; br.onclick = function () { revisar(true); }; acc.appendChild(br);
      var bk = el('button', 'prv-btn prim', c === 'mal' ? 'Reconectar Previred de la oficina' : 'Conectar Previred de la oficina'); bk.type = 'button'; bk.disabled = ocupado; bk.onclick = function () { conectarOficina(bk); }; acc.appendChild(bk);
    } else {
      var bcl = el('button', 'prv-btn', 'Cambiar la clave'); bcl.type = 'button'; bcl.disabled = ocupado; bcl.onclick = function () { conectarOficina(bcl); }; acc.appendChild(bcl);
      var bu = el('button', 'prv-btn prim', ocupado ? 'Pidiendo…' : 'Actualizar Previred ahora'); bu.type = 'button'; bu.disabled = ocupado || c === 'lee'; bu.onclick = actualizar; acc.appendChild(bu);
    }
    modal.appendChild(acc);
  }

  // ── Ventana de Cartapra para el usuario de Previred de la OFICINA (iframe propio + postMessage verificado) ──
  function cerrarVentana() {
    if (alMensaje) { window.removeEventListener('message', alMensaje); alMensaje = null; }
    if (ventana) { ventana.remove(); ventana = null; }
  }
  function conectarOficina(btn) {
    if (ocupado) return;
    ocupado = true; btn.disabled = true; btn.textContent = 'Abriendo…';
    edge({ accion: 'previred_ventana_oficina' }).then(function (j) {
      ocupado = false;
      var url = j.widget && j.widget.url;
      if (typeof url !== 'string' || url.indexOf(CARTAPRA + '/') !== 0) { pintarModal('Cartapra entregó una ventana no válida.', 'err'); return; }
      cerrarVentana();
      ventana = el('div', 'prv-win'); ventana.setAttribute('role', 'dialog'); ventana.setAttribute('aria-label', 'Conectar Previred de la oficina');
      var fr = el('iframe'); fr.src = url; fr.title = 'Conectar Previred de la oficina (Cartapra)';
      fr.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms'); fr.setAttribute('referrerpolicy', 'no-referrer');
      var x = el('button', 'x', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Cerrar');
      var fin = function () { cerrarVentana(); revisar(true); };
      x.onclick = fin; ventana.onclick = function (e) { if (e.target === ventana) fin(); };
      ventana.appendChild(fr); ventana.appendChild(x); document.body.appendChild(ventana);
      alMensaje = function (ev) {
        if (ev.origin !== CARTAPRA || ev.source !== fr.contentWindow) return;
        var d = ev.data; if (!d || d.fuente !== 'cartapra-conecta') return;
        if (d.evento === 'conectada') pintarModal('Previred aceptó la clave. Cartapra lee los últimos 13 meses de todas las empresas (unos minutos).', 'ok');
        if (d.evento === 'cerrar') fin();
      };
      window.addEventListener('message', alMensaje);
    }, function (e) {
      ocupado = false;
      pintarModal(e && e.status === 403 ? 'Solo el Master puede conectar el Previred de la oficina.' : e && e.status === 401 ? 'Tu sesión venció: vuelve a entrar.'
        : (e && e.detalle) || 'No pudimos abrir la ventana de Cartapra. Intenta en unos minutos.', 'err');
    });
  }

  function abrir() {
    cerrar(); estilos();
    velo = el('div', 'prv-velo'); velo.onclick = cerrar;
    modal = el('div', 'prv-modal'); modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true');
    document.body.appendChild(velo); document.body.appendChild(modal);
    document.addEventListener('keydown', esc);
    pintarModal('Revisando…');
    revisar(true);
  }

  function revisar(enModal) {
    ocupado = true;
    return edge({ accion: 'previred_estado' }).then(function (j) {
      ocupado = false; est = j.previred || null; pintarBoton(); if (enModal) pintarModal('');
      return true;
    }, function (e) {
      ocupado = false;
      if (enModal) pintarModal(e && e.status === 401 ? 'Tu sesión venció: vuelve a entrar.' : 'No pudimos revisar Previred ahora. Intenta en unos minutos.', 'err');
      return false;
    });
  }

  function actualizar() {
    if (ocupado) return;
    ocupado = true; pintarModal('Pidiendo la lectura a Cartapra…');
    edge({ accion: 'previred_actualizar' }).then(function (j) {
      ocupado = false;
      var min = j.pedido && j.pedido.minutosEstimados;
      if (est && est.usuarios && est.usuarios[0]) est.usuarios[0].lecturaPedida = true; if (est) est.leyendo = true;
      pintarBoton(); pintarModal('Listo: Cartapra está leyendo Previred' + (min ? ' (unos ' + min + ' minutos)' : '') + '.', 'ok');
    }, function (e) {
      ocupado = false;
      var err = e && e.error;
      if (err === 'PREVIRED_SIN_USUARIO' || err === 'PREVIRED_CLAVE_RECHAZADA') { revisar(true); return; }
      pintarModal(e && e.status === 429 ? 'Previred se leyó hace poco: Cartapra permite una lectura cada 15 minutos.' : 'No pudimos pedir la lectura ahora. Intenta en unos minutos.', 'err');
    });
  }

  function iniciar() {
    var ancla = document.getElementById('mcPanelBoton');
    if (!ancla || !window._gestoorAccessToken && typeof window.edgeFetch !== 'function') return;
    if (iniciado) return; iniciado = true;
    estilos();
    edge({ accion: 'previred_estado' }).then(function (j) {
      if (cont) return;
      est = j.previred || null;
      cont = el('div'); cont.id = 'prvBoton';
      var b = el('button', 'prv-abrir'); b.type = 'button'; b.appendChild(el('i', 'prv-pt')); b.appendChild(document.createTextNode('Previred'));
      b.onclick = abrir; cont.appendChild(b);
      ancla.parentNode.insertBefore(cont, ancla);
      pintarBoton();
    }, function () { /* sin permiso o sin servicio: no hay botón */ });
  }

  window.GestoorPrevired = { iniciar: iniciar, abrir: abrir };
})();
