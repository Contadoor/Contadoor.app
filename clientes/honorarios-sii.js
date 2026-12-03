/* ============================================================
   clientes/honorarios-sii.js — «Honorarios» en la ficha del cliente (HON-1, 03-12-2026).
   · Boletas de honorarios RECIBIDAS por la empresa (Cartapra) mes a mes, cruzadas con la retención declarada en el F29
     (cód. 151). Solo lectura: RPC public.sii_honorarios_cliente (permiso en la base: Master o analista asignado).
   · Por mes: boletas, bruto, retención que corresponde, cód. 151 declarado, diferencia y estado. Clic en un mes → sus boletas.
   · «Descargar CSV» con todas las boletas del rango (se genera en el navegador; nada sale de Gestoor).
   · Datos externos SIEMPRE con textContent.
   Uso: GestoorHonorariosSII.montar(elemento, {id, razon, rut}, sesion) · GestoorHonorariosSII.abrir(cliente)
   ============================================================ */
(function (raiz) {
  'use strict';
  var doc = raiz.document;
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var ESTADOS = {
    calza: ['Calza', 'ver'], falta_declarar: ['Retención sin declarar', 'roj'], difiere: ['Diferencia', 'roj'],
    sin_f29: ['Sin F29', 'roj'], sin_montos: ['F29 sin montos', 'amb'], solo_f29: ['Declara sin boletas', 'amb'],
    por_declarar: ['Por declarar', 'gri'], sin_boletas: ['Sin boletas', 'gri']
  };

  function el(tag, cls, txt) { var e = doc.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function icono(n) { var i = el('i', 'ic'); i.innerHTML = raiz.gIcon ? raiz.gIcon(n) : ''; return i; }
  function puedeVer(s) { return !!s && (s.esMaster === true || s.rol === 'master' || s.rol === 'contable' || s.rol === 'rrhh'); }
  function clp(n) { if (n == null || isNaN(Number(n))) return '—'; var v = Math.round(Number(n)); return (v < 0 ? '−$' : '$') + Math.abs(v).toLocaleString('es-CL'); }
  function mesTxt(p) { var s = String(p || '').replace('-', ''); if (!/^\d{6}$/.test(s)) return String(p || ''); return MESES[Number(s.slice(4)) - 1] + ' ' + s.slice(0, 4); }
  function fechaTxt(f) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(f || '')); return m ? m[3] + '-' + m[2] + '-' + m[1] : ''; }
  function aInput(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }

  function rpc(nombre, cuerpo) {
    var f = typeof raiz.sbFetch === 'function' ? raiz.sbFetch : null;
    if (!f) return Promise.reject({ codigo: 'SIN_SESION' });
    return f('rpc/' + nombre, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) }).then(function (r) {
      return r.text().then(function (t) {
        var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { /* */ }
        if (!r.ok) throw { status: r.status, codigo: (j && j.message) || (j && j.code) || '' };
        return j;
      });
    });
  }
  function mensajeError(e) {
    var c = String((e && e.codigo) || '');
    if (e && e.status === 404) return 'La vista de honorarios aún no está instalada en el servidor.';
    if (/SIN_PERMISO|42501/.test(c)) return 'Solo el Master o el analista asignado a esta empresa pueden ver sus honorarios.';
    if (/SIN_SESION/.test(c) || (e && e.status === 401)) return 'Tu sesión venció. Vuelve a ingresar.';
    if (/PERIODO_INVALIDO/.test(c)) return 'Revisa el rango: «desde» antes que «hasta», sin meses futuros, máximo 6 años.';
    return 'No pudimos cargar los honorarios ahora. Intenta de nuevo en un momento.';
  }

  function estilos() {
    if (doc.getElementById('hon-css')) return;
    var s = el('style'); s.id = 'hon-css';
    s.textContent = [
      '.hon-btn{display:inline-flex;align-items:center;gap:8px;min-height:40px;padding:0 16px;border-radius:999px;font-weight:700;font-size:13px;cursor:pointer;border:1.5px solid #6B4672;background:transparent;color:#F3E9F4}',
      '.hon-btn.pri{background:linear-gradient(135deg,#803889,#A4599C);border-color:transparent;color:#fff}.hon-btn[disabled]{opacity:.55;cursor:not-allowed}.hon-btn .ic{display:inline-flex;line-height:0}.hon-btn .g-ic{width:16px;height:16px}',
      '.hon-ficha{margin-top:10px;display:flex;align-items:center;gap:10px;flex-wrap:wrap}.hon-ficha small{color:#C9A8CC;font-size:12px}',
      '.hon-velo{position:fixed;inset:0;z-index:440;background:rgba(12,7,14,.82);display:flex;align-items:flex-start;justify-content:center;padding:16px;overflow:auto}',
      '.hon-caja{width:980px;max-width:100%;background:#1E1222;color:#F2EAF4;border:1px solid #3A2140;border-radius:18px;padding:18px 20px;box-shadow:0 30px 80px rgba(0,0,0,.6);margin-top:4vh}',
      '.hon-cab{display:flex;align-items:center;gap:10px}.hon-cab h3{margin:0;flex:1;font:800 17px var(--g-titulo,Montserrat,sans-serif)}.hon-cab h3 span{color:#E39BE5;font-weight:700;font-size:13px;display:block;margin-top:2px}',
      '.hon-x{width:38px;height:38px;border-radius:999px;border:0;background:rgba(255,255,255,.12);color:#fff;font-size:18px;cursor:pointer}',
      '.hon-ctl{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end;margin-top:14px}.hon-ctl label{display:flex;flex-direction:column;gap:4px;font-size:11px;color:#C9A8CC}',
      '.hon-ctl input{min-height:38px;border-radius:10px;border:1px solid #4A2B50;background:#140B17;color:#F3E9F4;padding:0 10px;font:inherit;font-size:13px}',
      '.hon-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-top:14px}',
      '.hon-kpi{border:1px solid #3A2140;border-radius:12px;padding:10px 12px;background:rgba(12,7,14,.35)}.hon-kpi small{display:block;font-size:11px;color:#C9A8CC}.hon-kpi b{display:block;font-size:18px;margin-top:4px;font-variant-numeric:tabular-nums}',
      '.hon-kpi.roj b{color:#FF8A7A}.hon-kpi.ver b{color:#46D69A}',
      '.hon-tab{width:100%;border-collapse:collapse;margin-top:14px;font-size:12.5px}.hon-tab th{text-align:left;font-size:11px;color:#C9A8CC;font-weight:600;padding:6px 8px;border-bottom:1px solid #3A2140}',
      '.hon-tab td{padding:7px 8px;border-bottom:1px solid #2A1830;font-variant-numeric:tabular-nums}.hon-tab td.n,.hon-tab th.n{text-align:right}',
      '.hon-tab tr.mes{cursor:pointer}.hon-tab tr.mes:hover td{background:rgba(164,89,156,.10)}.hon-tab tr.abierto td{background:rgba(164,89,156,.16)}',
      '.hon-tab tr.det td{background:#170D1B;padding:0}.hon-sub{width:100%;border-collapse:collapse;font-size:12px}.hon-sub td,.hon-sub th{padding:5px 10px;border-bottom:1px solid #261629}',
      '.hon-chip{display:inline-block;padding:2px 9px;border-radius:999px;font-size:11px;font-weight:700;border:1px solid}',
      '.hon-chip.ver{color:#46D69A;border-color:rgba(70,214,154,.45)}.hon-chip.roj{color:#FF8A7A;border-color:rgba(255,138,122,.5)}.hon-chip.amb{color:#FFC85A;border-color:rgba(255,200,90,.45)}.hon-chip.gri{color:#B9A6BC;border-color:#4A2B50}',
      '.hon-msg{margin-top:12px;font-size:12.5px;line-height:1.45;padding:8px 12px;border-radius:10px;border:1px solid #3A2140}.hon-msg.roj{color:#FF8A7A;border-color:rgba(255,138,122,.55)}',
      '.hon-nota{margin-top:12px;font-size:11.5px;color:#C9A8CC;line-height:1.5}.hon-scroll{overflow-x:auto}'
    ].join('\n');
    doc.head.appendChild(s);
  }

  function montar(cont, cliente, sesion) {
    if (!cont) return;
    cont.textContent = '';
    if (!cliente || !(Number(cliente.id) > 0) || !puedeVer(sesion)) return;
    estilos();
    var w = el('div', 'hon-ficha');
    var b = el('button', 'hon-btn'); b.type = 'button'; b.id = 'hon-abrir';
    b.appendChild(icono('pdf')); b.appendChild(doc.createTextNode('Honorarios'));
    b.addEventListener('click', function () { abrir(cliente); });
    w.appendChild(b); w.appendChild(el('small', null, 'Boletas de honorarios recibidas (SII) y su retención contra el F29 (cód. 151).'));
    cont.appendChild(w);
  }

  var vista = null;
  function cerrar() { if (vista && vista.velo) vista.velo.remove(); vista = null; doc.removeEventListener('keydown', alEsc); }
  function alEsc(ev) { if (ev.key === 'Escape') cerrar(); }

  function abrir(cliente) {
    cerrar(); estilos();
    var hoy = new Date();
    var velo = el('div', 'hon-velo'); velo.setAttribute('role', 'dialog'); velo.setAttribute('aria-modal', 'true');
    var caja = el('div', 'hon-caja'); velo.appendChild(caja);
    var cab = el('div', 'hon-cab'); var h = el('h3', null, 'Honorarios recibidos');
    h.appendChild(el('span', null, (cliente.razon || '') + (cliente.rut ? ' · ' + cliente.rut : '')));
    var x = el('button', 'hon-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Cerrar'); x.addEventListener('click', cerrar);
    cab.appendChild(h); cab.appendChild(x); caja.appendChild(cab);

    var ctl = el('div', 'hon-ctl');
    var lD = el('label', null, 'Desde'); var iD = el('input'); iD.type = 'month'; iD.value = hoy.getFullYear() + '-01'; lD.appendChild(iD);
    var lH = el('label', null, 'Hasta'); var iH = el('input'); iH.type = 'month'; iH.value = aInput(hoy); iH.max = aInput(hoy); lH.appendChild(iH);
    var bVer = el('button', 'hon-btn pri', 'Ver'); bVer.type = 'button';
    var bCsv = el('button', 'hon-btn', 'Descargar CSV'); bCsv.type = 'button'; bCsv.disabled = true;
    ctl.appendChild(lD); ctl.appendChild(lH); ctl.appendChild(bVer); ctl.appendChild(bCsv); caja.appendChild(ctl);
    var cuerpo = el('div'); caja.appendChild(cuerpo);

    vista = { velo: velo, datos: null, seq: 0 };
    function cargar() {
      var seq = ++vista.seq; cuerpo.textContent = ''; bCsv.disabled = true;
      cuerpo.appendChild(el('div', 'hon-nota', 'Cargando…'));
      rpc('sii_honorarios_cliente', { p_cliente_id: Number(cliente.id), p_desde: iD.value, p_hasta: iH.value }).then(function (j) {
        if (!vista || seq !== vista.seq) return;
        vista.datos = j; pintar(cuerpo, j); bCsv.disabled = !(j && j.boletas && j.boletas.length);
      }).catch(function (e) {
        if (!vista || seq !== vista.seq) return;
        cuerpo.textContent = ''; cuerpo.appendChild(el('div', 'hon-msg roj', mensajeError(e)));
      });
    }
    bVer.addEventListener('click', cargar);
    bCsv.addEventListener('click', function () { if (vista && vista.datos) descargarCsv(cliente, vista.datos); });
    velo.addEventListener('click', function (ev) { if (ev.target === velo) cerrar(); });
    doc.addEventListener('keydown', alEsc);
    doc.body.appendChild(velo);
    cargar();
  }

  function kpi(t, v, cls) { var k = el('div', 'hon-kpi' + (cls ? ' ' + cls : '')); k.appendChild(el('small', null, t)); k.appendChild(el('b', null, v)); return k; }

  function pintar(cont, j) {
    cont.textContent = '';
    var t = (j && j.totales) || {};
    if (j && j.conexion && j.conexion !== 'conectada' && j.conexion !== 'carga_inicial') {
      cont.appendChild(el('div', 'hon-msg roj', 'La empresa no está conectada con el SII (Cartapra): los honorarios pueden estar incompletos.'));
    }
    var k = el('div', 'hon-kpis');
    k.appendChild(kpi('Boletas vigentes', String(t.boletas || 0)));
    k.appendChild(kpi('Monto bruto', clp(t.bruto)));
    k.appendChild(kpi('Retención que corresponde', clp(t.retencion)));
    k.appendChild(kpi('Declarado en F29 (cód. 151)', clp(t.declarado)));
    k.appendChild(kpi('Retención por enterar', clp(t.por_enterar), Number(t.por_enterar) > 0 ? 'roj' : 'ver'));
    cont.appendChild(k);
    var alertas = [];
    if (Number(t.meses_con_diferencia) > 0) alertas.push(t.meses_con_diferencia + ' mes(es) con diferencia entre la retención de las boletas y el cód. 151');
    if (Number(t.meses_sin_f29) > 0) alertas.push(t.meses_sin_f29 + ' mes(es) con boletas y sin F29 presentado');
    if (alertas.length) cont.appendChild(el('div', 'hon-msg roj', alertas.join(' · ') + '. Revisa si corresponde rectificar.'));

    var meses = (j && j.meses) || [];
    var boletas = (j && j.boletas) || [];
    var sc = el('div', 'hon-scroll'); var tab = el('table', 'hon-tab'); sc.appendChild(tab);
    var th = el('tr');
    [['Mes'], ['Boletas', 'n'], ['Bruto', 'n'], ['Retención', 'n'], ['F29 cód. 151', 'n'], ['Diferencia', 'n'], ['Estado']].forEach(function (c) { th.appendChild(el('th', c[1] || null, c[0])); });
    var thead = el('thead'); thead.appendChild(th); tab.appendChild(thead);
    var tb = el('tbody'); tab.appendChild(tb);
    meses.forEach(function (m) {
      var tr = el('tr', 'mes');
      tr.appendChild(el('td', null, mesTxt(m.periodo)));
      tr.appendChild(el('td', 'n', String(m.boletas || 0) + (m.anuladas ? ' (+' + m.anuladas + ' anul.)' : '')));
      tr.appendChild(el('td', 'n', m.boletas ? clp(m.bruto) : '—'));
      tr.appendChild(el('td', 'n', m.boletas ? clp(m.retencion) : '—'));
      tr.appendChild(el('td', 'n', m.f29 ? (m.f29.montos ? clp(m.f29.cod151) : 'sin montos') : '—'));
      tr.appendChild(el('td', 'n', m.diferencia == null || Math.abs(m.diferencia) <= 1 ? '—' : clp(m.diferencia)));
      var e = ESTADOS[m.estado] || [m.estado || '', 'gri'];
      var td = el('td'); td.appendChild(el('span', 'hon-chip ' + e[1], e[0])); tr.appendChild(td);
      tb.appendChild(tr);
      var det = null;
      tr.addEventListener('click', function () {
        if (det) { det.remove(); det = null; tr.classList.remove('abierto'); return; }
        var bs = boletas.filter(function (b) { return b.periodo === m.periodo; });
        det = el('tr', 'det'); var c = el('td'); c.colSpan = 7; det.appendChild(c);
        if (!bs.length) c.appendChild(el('div', 'hon-nota', 'Sin boletas recibidas este mes.'));
        else {
          var st = el('table', 'hon-sub'); var h2 = el('tr');
          ['Fecha', 'RUT emisor', 'Folio', 'Bruto', 'Retención', 'Líquido', 'Estado'].forEach(function (x) { h2.appendChild(el('th', null, x)); });
          st.appendChild(h2);
          bs.forEach(function (b) {
            var r = el('tr');
            r.appendChild(el('td', null, fechaTxt(b.fecha))); r.appendChild(el('td', null, b.rut_emisor || ''));
            r.appendChild(el('td', null, b.folio == null ? '' : String(b.folio)));
            r.appendChild(el('td', 'n', clp(b.bruto))); r.appendChild(el('td', 'n', clp(b.retencion))); r.appendChild(el('td', 'n', clp(b.liquido)));
            r.appendChild(el('td', null, b.estado === 'anulada' ? 'Anulada' : (Number(b.retencion) > 0 ? 'Vigente' : 'Vigente · retuvo el emisor')));
            st.appendChild(r);
          });
          c.appendChild(st);
        }
        tr.classList.add('abierto'); tr.parentNode.insertBefore(det, tr.nextSibling);
      });
    });
    cont.appendChild(sc);
    cont.appendChild(el('div', 'hon-nota', 'Fuente: Registro de boletas de honorarios recibidas del SII (Cartapra) y F29 vigente de cada mes. ' +
      'La retención que corresponde suma solo boletas vigentes con retención del receptor; si el emisor retuvo, no se exige a la empresa. ' +
      'Los meses cuyo F29 aún no vence quedan «Por declarar». Clic en un mes para ver sus boletas.'));
  }

  function csvCampo(v) { var s = v == null ? '' : String(v); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; }
  function descargarCsv(cliente, j) {
    var filas = [['Periodo', 'Fecha', 'RUT emisor', 'Folio', 'Bruto', 'Retencion', 'Liquido', 'Estado']];
    (j.boletas || []).forEach(function (b) { filas.push([b.periodo, b.fecha, b.rut_emisor, b.folio, b.bruto, b.retencion, b.liquido, b.estado]); });
    var txt = '﻿' + filas.map(function (f) { return f.map(csvCampo).join(';'); }).join('\r\n');
    var url = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' }));
    var a = el('a'); a.href = url; a.download = 'Honorarios_' + String(cliente.rut || cliente.id).replace(/[^0-9kK-]/g, '') + '_' + j.desde + '-' + j.hasta + '.csv';
    doc.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  }

  raiz.GestoorHonorariosSII = { montar: montar, abrir: abrir, cerrar: cerrar, puedeVer: puedeVer, mensajeError: mensajeError, csvCampo: csvCampo };
})(typeof window !== 'undefined' ? window : globalThis);
