/* ============================================================
   clientes/pagos-recibidos.js — «Pagos recibidos» en la ficha del cliente (CONC-VER-1, 21-12-2026). SOLO LECTURA.
   · Estado de cuenta de lo que el cliente nos transfirió y en qué se usó cada peso: totales por concepto
     (nuestros servicios, impuestos, cotizaciones, convenios, pagos extraordinarios), filtro por año y la lista de
     transferencias; al pinchar una se despliega el mismo detalle de Conciliación (assets/concil-detalle.js).
   · Fuente: ingresos conciliados de la cartola (concil_movimientos con cliente = este RUT). Lee con la RLS vigente:
     lo ven el Master, admin y Tesorería (rol pagos). Para el resto el botón no aparece. No escribe nada.
   Uso: GestoorPagosRecibidos.montar(elemento, {id, razon, rut}, sesion)
   ============================================================ */
(function (raiz) {
  'use strict';
  var doc = raiz.document;
  function el(tag, cls, txt) { var e = doc.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function puedeVer(s) { return !!s && (s.esMaster === true || ['master', 'admin', 'pagos'].indexOf(s.rol) >= 0); }
  function CD() { return raiz.ConcilDetalle; }
  function fechaMov(fh) { if (!fh) return '—'; var d = String(fh); return d.slice(8, 10) + '-' + d.slice(5, 7) + '-' + d.slice(0, 4); }

  function estilos() {
    if (doc.getElementById('pgr-css')) return;
    var s = el('style'); s.id = 'pgr-css';
    s.textContent = [
      '.pgr-ficha{margin-top:10px;display:flex;align-items:center;gap:10px;flex-wrap:wrap}.pgr-ficha small{color:#C9A8CC;font-size:12px}',
      '.pgr-btn{display:inline-flex;align-items:center;gap:8px;min-height:40px;padding:0 16px;border-radius:999px;font-weight:700;font-size:13px;cursor:pointer;border:1.5px solid #6B4672;background:transparent;color:#F3E9F4}',
      '.pgr-btn .ic{display:inline-flex;line-height:0;color:#5CC8FF}.pgr-btn .g-ic{width:16px;height:16px}',
      '.pgr-velo{position:fixed;inset:0;z-index:420;background:rgba(12,7,14,.82);display:flex;align-items:flex-start;justify-content:center;padding:16px;overflow:auto}',
      '.pgr-caja{width:1080px;max-width:100%;background:#1E1222;color:#F2EAF4;border:1px solid #3A2140;border-radius:18px;padding:18px 20px;box-shadow:0 30px 80px rgba(0,0,0,.6)}',
      '.pgr-cab{display:flex;align-items:center;gap:10px}.pgr-cab h3{margin:0;flex:1;font:800 17px var(--g-titulo,Montserrat,sans-serif)}.pgr-cab h3 span{color:#E39BE5;font-weight:700;font-size:13px;display:block;margin-top:2px}',
      '.pgr-cab .ic{display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:10px;color:#5CC8FF;background:rgba(92,200,255,.16);line-height:0}.pgr-cab .ic .g-ic{width:18px;height:18px}',
      '.pgr-x{width:36px;height:36px;border-radius:50%;border:0;background:rgba(255,255,255,.1);color:#fff;font-size:18px;cursor:pointer}',
      '.pgr-ctl{display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap;margin-top:12px}.pgr-ctl label{display:flex;flex-direction:column;gap:4px;font-size:11px;color:#C9A8CC}',
      '.pgr-ctl select{min-height:38px;border-radius:10px;border:1px solid #4A2B50;background:#140B17;color:#F3E9F4;padding:0 10px;font:inherit;font-size:13px}',
      '.pgr-tot{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-top:14px}',
      '.pgr-k{border:1px solid #4A2B50;border-radius:14px;padding:10px 12px;background:rgba(255,255,255,.03)}.pgr-k b{display:block;font:800 17px var(--g-titulo,Montserrat,sans-serif);font-variant-numeric:tabular-nums;margin-top:6px}',
      '.pgr-k small{display:flex;align-items:center;gap:6px;color:#C9A8CC;font-size:11px}.pgr-k.total{border-color:#924893;background:rgba(146,72,147,.18)}',
      '.pgr-k .ic{display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:8px;line-height:0}.pgr-k .ic .g-ic{width:14px;height:14px}',
      '.pgr-msg{margin-top:12px;font-size:12.5px;color:#C9A8CC}.pgr-msg.roj{color:#FF8A7A}.pgr-msg.amb{color:#FFC85A}',
      '.pgr-t{width:100%;border-collapse:collapse;font-size:12.5px;font-variant-numeric:tabular-nums;margin-top:12px}',
      '.pgr-t th{background:#2A1430;color:#C9A8CC;font-size:10.5px;text-transform:uppercase;letter-spacing:.4px;padding:7px 8px;text-align:right;white-space:nowrap}',
      '.pgr-t td{padding:8px;border-top:1px solid #33203A;text-align:right}.pgr-t .izq{text-align:left}',
      '.pgr-t tr.mov{cursor:pointer}.pgr-t tr.mov:hover td{background:rgba(92,200,255,.05)}.pgr-t tr.mov.on td{background:rgba(92,200,255,.08)}',
      '.pgr-t tr.det>td{padding:2px 6px 10px;border-top:0}.pgr-fl{display:inline-block;width:12px;color:#5CC8FF;font-weight:700}',
      '.pgr-t .ok{color:#46D69A}.pgr-t .amb{color:#FFC85A}.pgr-t .roj{color:#FF8A7A}',
      '.pgr-aviso{margin-top:12px;font-size:11.5px;color:#C9A8CC}'
    ].join('\n');
    doc.head.appendChild(s);
  }

  function montar(cont, cliente, sesion) {
    if (!cont) return;
    cont.textContent = '';
    if (!cliente || !cliente.rut || !puedeVer(sesion) || !CD()) return;
    estilos();
    var w = el('div', 'pgr-ficha');
    var b = el('button', 'pgr-btn'); b.type = 'button'; b.id = 'pgr-abrir';
    var i = el('i', 'ic'); i.innerHTML = raiz.gIcon ? raiz.gIcon('banco') : ''; b.appendChild(i); b.appendChild(doc.createTextNode('Pagos recibidos'));
    b.addEventListener('click', function () { abrir(cliente); });
    w.appendChild(b); w.appendChild(el('small', null, 'Lo que el cliente nos transfirió y en qué se usó cada pago (servicios, impuestos, cotizaciones, convenios…).'));
    cont.appendChild(w);
  }

  var vista = null;
  function cerrar() { if (vista) vista.remove(); vista = null; doc.removeEventListener('keydown', alEsc); }
  function alEsc(ev) { if (ev.key === 'Escape') cerrar(); }

  function abrir(cliente) {
    cerrar(); estilos(); CD().estilos();
    var velo = el('div', 'pgr-velo'); velo.id = 'pgr-velo'; velo.setAttribute('role', 'dialog'); velo.setAttribute('aria-modal', 'true'); velo.setAttribute('aria-label', 'Pagos recibidos');
    var caja = el('div', 'pgr-caja'); velo.appendChild(caja);
    var cab = el('div', 'pgr-cab'); var ic = el('i', 'ic'); ic.innerHTML = raiz.gIcon ? raiz.gIcon('banco') : ''; cab.appendChild(ic);
    var h = el('h3', null, 'Pagos recibidos'); h.appendChild(el('span', null, (cliente.razon || 'Cliente') + ' · ' + cliente.rut)); cab.appendChild(h);
    var x = el('button', 'pgr-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Cerrar'); x.addEventListener('click', cerrar); cab.appendChild(x);
    caja.appendChild(cab);
    var ctl = el('div', 'pgr-ctl'), lb = el('label', null, 'Año'), sel = el('select'); sel.id = 'pgr-anio';
    lb.appendChild(sel); ctl.appendChild(lb); caja.appendChild(ctl);
    var tot = el('div', 'pgr-tot'); tot.id = 'pgr-tot'; caja.appendChild(tot);
    var msg = el('div', 'pgr-msg', 'Cargando los pagos…'); msg.id = 'pgr-msg'; caja.appendChild(msg);
    var tw = el('div'); caja.appendChild(tw);
    caja.appendChild(el('div', 'pgr-aviso', 'Se muestran las transferencias de la cartola ya conciliadas con este cliente. Pincha una para ver en qué se usó, quién la concilió y cuándo. Solo consulta: para corregir, usa el módulo Conciliación.'));
    velo.addEventListener('click', function (ev) { if (ev.target === velo) cerrar(); });
    doc.addEventListener('keydown', alEsc);
    doc.body.appendChild(velo); vista = velo;
    function aviso(t, c) { msg.className = 'pgr-msg' + (c ? ' ' + c : ''); msg.textContent = t; }

    var movs = [], det = {}, abiertos = {};
    var q = 'concil_movimientos?select=id,codigo,fecha_hora,fecha,rut_origen,nombre_origen,banco_origen,monto,saldo,monto_aplicado,estado,cliente_rut'
      + '&cliente_rut=eq.' + encodeURIComponent(cliente.rut) + '&estado=in.(conciliado,parcial)&monto_aplicado=gt.0&order=fecha_hora.desc,id.desc&limit=2000';
    raiz.sbFetch(q).then(function (r) { if (!r.ok) { var e = new Error('HTTP ' + r.status); e.status = r.status; throw e; } return r.json(); })
      .then(function (rows) {
        if (vista !== velo) return;
        movs = rows || [];
        if (!movs.length) { aviso('Aún no hay transferencias conciliadas de este cliente.', 'amb'); pintarAnios(); pintar(); return; }
        return CD().cargar(movs, { nombreClientePorId: nombreOtra }).then(function (r) { if (vista !== velo) return; det = r; pintarAnios(); pintar(); });
      })
      .catch(function (e) { if (vista !== velo) return; aviso(e && (e.status === 401 || e.status === 403) ? 'No tienes permiso para ver los pagos de este cliente.' : 'No pudimos cargar los pagos ahora. Intenta de nuevo en un momento.', 'roj'); });
    sel.addEventListener('change', pintar);

    // Una factura de OTRA empresa pagada con la transferencia de este cliente se marca con su nombre.
    function nombreOtra(cid) {
      var L = typeof raiz.getClientes === 'function' ? raiz.getClientes() : [];
      var c = (L || []).find(function (z) { return Number(z.id) === Number(cid); });
      return c && Number(c.id) !== Number(cliente.id) ? (c.razon || 'otra empresa') : '';
    }
    function anio(m) { return String(m.fecha_hora || m.fecha || '').slice(0, 4); }
    function pintarAnios() {
      var A = {}; movs.forEach(function (m) { if (anio(m)) A[anio(m)] = 1; });
      var L = Object.keys(A).sort().reverse(); sel.textContent = '';
      var o0 = el('option', null, 'Todos los años'); o0.value = ''; sel.appendChild(o0);
      L.forEach(function (y) { var o = el('option', null, y); o.value = y; sel.appendChild(o); });
      if (L.length) sel.value = L[0];
    }
    function pintar() {
      var y = sel.value, lista = movs.filter(function (m) { return !y || anio(m) === y; });
      var t = CD().totalesPorCategoria(lista.map(function (m) { return det[m.id]; }));
      var recibido = lista.reduce(function (s, m) { return s + Number(m.monto || 0); }, 0);
      var aplicado = lista.reduce(function (s, m) { return s + ((det[m.id] || {}).total || 0); }, 0);
      tot.textContent = '';
      function tarjeta(nombre, monto, icn, cls, extra) {
        var k = el('div', 'pgr-k' + (extra ? ' ' + extra : '')), sm = el('small');
        if (icn) { var i = el('i', 'ic ' + cls); i.innerHTML = raiz.gIcon ? raiz.gIcon(icn) : ''; sm.appendChild(i); }
        sm.appendChild(doc.createTextNode(nombre)); k.appendChild(sm); k.appendChild(el('b', null, CD().pesos(monto))); tot.appendChild(k);
      }
      tarjeta('Total recibido' + (y ? ' ' + y : ''), recibido, 'banco', 'cd-cel', 'total');
      CD().CATEGORIAS.forEach(function (c) { tarjeta(c.n, t[c.k] || 0, c.ic, c.c); });
      if (recibido - aplicado !== 0) tarjeta('Sin aplicar', recibido - aplicado, 'alerta', 'cd-amb');
      if (movs.length) aviso(lista.length + ' transferencia(s)' + (y ? ' en ' + y : '') + ' · ' + CD().pesos(recibido) + ' recibido · ' + CD().pesos(aplicado) + ' aplicado.', '');
      tw.textContent = '';
      if (!lista.length) return;
      var tb = el('table', 'pgr-t'); tb.id = 'pgr-tabla';
      var hr = el('tr'); [['Fecha', 1], ['Transfiere', 1], ['Monto', 0], ['Aplicado', 0], ['Estado', 1], ['En qué se usó', 1]].forEach(function (c) { hr.appendChild(el('th', c[1] ? 'izq' : null, c[0])); });
      var th = el('thead'); th.appendChild(hr); tb.appendChild(th);
      var body = el('tbody');
      lista.forEach(function (m) {
        var d = det[m.id] || { partes: [], total: 0 }, b = CD().balance(m.monto, d.total), ab = !!abiertos[m.id];
        var r = el('tr', 'mov' + (ab ? ' on' : '')); r.setAttribute('data-mov', m.id); r.tabIndex = 0; r.title = 'Ver en qué se usó esta transferencia';
        var c0 = el('td', 'izq'); c0.style.whiteSpace = 'nowrap'; c0.appendChild(el('span', 'pgr-fl', ab ? '▾' : '▸')); c0.appendChild(doc.createTextNode(' ' + fechaMov(m.fecha_hora || m.fecha))); r.appendChild(c0);
        r.appendChild(el('td', 'izq', (m.nombre_origen || '—') + ' · ' + (m.rut_origen || '')));
        r.appendChild(el('td', null, CD().pesos(m.monto)));
        r.appendChild(el('td', null, CD().pesos(d.total)));
        r.appendChild(el('td', 'izq ' + (b.k === 'ok' ? 'ok' : b.k === 'sobra' ? 'amb' : 'roj'), b.k === 'ok' ? 'Calza' : b.k === 'sobra' ? 'Sobra' : 'Falta'));
        var cats = {}; d.partes.forEach(function (p) { cats[p.categoria] = 1; });
        r.appendChild(el('td', 'izq', CD().CATEGORIAS.filter(function (c) { return cats[c.k]; }).map(function (c) { return c.n; }).join(' · ') || '—'));
        function alternar() { if (abiertos[m.id]) delete abiertos[m.id]; else abiertos[m.id] = 1; pintar(); var f = doc.querySelector('#pgr-tabla tr[data-mov="' + m.id + '"]'); if (f) f.focus(); }
        r.addEventListener('click', alternar);
        r.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); alternar(); } });
        body.appendChild(r);
        if (ab) {
          var rd = el('tr', 'det'), cd = el('td'); cd.colSpan = 6;
          cd.innerHTML = CD().html(m, d, { cliente: cliente.razon || cliente.rut });   // html() escapa todo dato
          rd.appendChild(cd); body.appendChild(rd);
        }
      });
      tb.appendChild(body); tw.appendChild(tb);
    }
  }

  raiz.GestoorPagosRecibidos = { montar: montar, abrir: abrir, cerrar: cerrar, puedeVer: puedeVer };
})(window);
