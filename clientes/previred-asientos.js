/* ============================================================
   clientes/previred-asientos.js — Asientos contables dentro del Excel de Previred (19-12-2026).
   Para clientes nuevos: armar el balance con lo que trae Previred (Cartapra), sin libro de remuneraciones en Gestoor.
   Agrega 2 hojas al MISMO Excel que entrega Cartapra («Descargar Excel» de la tarjeta Previred de la ficha):
     · «Asiento por mes»: por cada mes, 1) centralización de remuneraciones (desde «Previred trabajadores»)
       y 2) pago de cotizaciones (contra lo REALMENTE pagado según «Previred planillas»).
     · «Asiento consolidado»: resumen mes a mes + centralización y pagos del año sumados por cuenta.
   Reglas (fail-closed):
     · Si falta una hoja o una columna obligatoria → error: el Excel se entrega SIN asiento y se avisa (nunca ceros inventados).
     · Lo pagado distinto del detalle por trabajador (p. ej. plan Isapre sobre el 7%, otras nóminas, ajustes) va como
       «Diferencia con lo pagado en Previred (revisar)». Mes no pagado → sin asiento de pago, queda en «por pagar».
     · Previred no trae haberes no imponibles ni impuesto único: «Remuneraciones por pagar» es el líquido ANTES de impuesto
       único y sin no imponibles (se dice en la hoja).
   Plan de cuentas estándar Contadoor (nombres). Núcleo puro: armar(trab, planillas, porMes) con filas [encabezado, ...datos].
   ============================================================ */
(function (raiz) {
  'use strict';

  var CU = {
    REM: 'Remuneraciones (haberes imponibles)',
    G_SIS: 'Aporte empleador: SIS',
    G_SS: 'Aporte empleador: Seguro social (expectativa de vida, rentabilidad protegida)',
    G_AFC: 'Aporte empleador: Seguro de cesantía',
    G_MUT: 'Aporte empleador: Mutual / ISL',
    AFP: 'AFP por pagar (cotización del trabajador)',
    APV: 'APV por pagar',
    SAL: 'Salud por pagar (Fonasa / Isapre)',
    CCAF: 'CCAF por pagar',
    AFC: 'Seguro de cesantía por pagar',
    SIS: 'SIS por pagar',
    SS: 'Seguro social por pagar',
    MUT: 'Mutual / ISL por pagar',
    LIQ: 'Remuneraciones por pagar (antes de impuesto único)',
    DIF: 'Diferencia con lo pagado en Previred (revisar)',
    BCO: 'Banco'
  };
  var OBLIG_T = ['Período', 'Renta imponible', 'AFP', 'SIS', 'Salud', 'Mutual', 'Cesantía trabajador', 'Cesantía empleador'];
  var OPC_T = ['Expectativa de vida', 'Rentabilidad protegida', 'Capitalización individual', 'Adicional Isapre', 'APV', 'CCAF'];
  var OBLIG_P = ['Período', 'Estado', 'Tipo', 'Monto'];

  function num(v) { var x = Number(v); return isFinite(x) ? Math.round(x) : 0; }
  function txt(v) { return v === null || v === undefined ? '' : String(v).trim(); }
  function falla(m) { var e = new Error(m); e.mensaje = m; return e; }

  // filas = [encabezado, ...datos]; devuelve objetos por nombre de columna. Error si falta una obligatoria.
  function aObjetos(filas, oblig, hoja) {
    if (!Array.isArray(filas) || !filas.length) throw falla('Falta la hoja «' + hoja + '».');
    var h = filas[0].map(txt), idx = {};
    h.forEach(function (c, i) { if (c && !(c in idx)) idx[c] = i; });
    oblig.forEach(function (c) { if (!(c in idx)) throw falla('La hoja «' + hoja + '» no trae la columna «' + c + '».'); });
    return filas.slice(1).filter(function (r) { return r && txt(r[idx['Período']]); }).map(function (r) {
      var o = {}; Object.keys(idx).forEach(function (c) { o[c] = r[idx[c]]; }); return o;
    });
  }

  function L(arr, cuenta, monto, nota) { if (monto) arr.push({ cuenta: cuenta, monto: monto, nota: nota || '' }); }
  function suma(arr) { return arr.reduce(function (a, l) { return a + l.monto; }, 0); }
  function perValido(p) { return /^\d{6}$/.test(p); }
  function ultimoDia(p) { var a = Number(p.slice(0, 4)), m = Number(p.slice(4, 6)); return p.slice(0, 4) + '-' + p.slice(4, 6) + '-' + String(new Date(a, m, 0).getDate()).padStart(2, '0'); }
  var MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  function nomMes(p) { return MES[Number(p.slice(4, 6)) - 1] + '-' + p.slice(0, 4); }

  function armar(trabFilas, planFilas, porMesFilas) {
    var T = aObjetos(trabFilas, OBLIG_T, 'Previred trabajadores');
    var P = aObjetos(planFilas, OBLIG_P, 'Previred planillas');
    var estadoMes = {};
    if (Array.isArray(porMesFilas) && porMesFilas.length) {
      try { aObjetos(porMesFilas, ['Período', 'Estado'], 'Previred por mes').forEach(function (r) { estadoMes[txt(r['Período'])] = txt(r['Estado']); }); } catch (e) { /* opcional */ }
    }
    var S = {};
    T.forEach(function (r) {
      var p = txt(r['Período']); if (!perValido(p)) throw falla('Período no válido en «Previred trabajadores»: ' + p);
      if (r['Renta imponible'] === null || r['Renta imponible'] === undefined || r['Renta imponible'] === '' || !isFinite(Number(r['Renta imponible']))) throw falla('Falta la renta imponible de un trabajador en ' + nomMes(p) + '.');
      var s = S[p] || (S[p] = { n: 0, imp: 0, afp: 0, sis: 0, ss: 0, sal: 0, adic: 0, mut: 0, cesT: 0, cesE: 0, apv: 0, ccaf: 0 });
      s.n++; s.imp += num(r['Renta imponible']); s.afp += num(r['AFP']); s.sis += num(r['SIS']);
      s.ss += num(r['Expectativa de vida']) + num(r['Rentabilidad protegida']) + num(r['Capitalización individual']);
      s.sal += num(r['Salud']); s.adic += num(r['Adicional Isapre']); s.mut += num(r['Mutual']);
      s.cesT += num(r['Cesantía trabajador']); s.cesE += num(r['Cesantía empleador']); s.apv += num(r['APV']); s.ccaf += num(r['CCAF']);
    });
    var PG = {};
    P.forEach(function (r) {
      var p = txt(r['Período']); if (!perValido(p)) return;
      var g = PG[p] || (PG[p] = { pagado: 0, noPagado: 0, salud: 0, mutual: 0, resto: 0 });
      var monto = num(r['Monto']), tipo = txt(r['Tipo']).toUpperCase();
      if (!/^pagad/i.test(txt(r['Estado']))) { g.noPagado += monto; return; }
      g.pagado += monto;
      if (/ISAPRE|FONASA/.test(tipo)) g.salud += monto; else if (/MUTUAL|ISL/.test(tipo)) g.mutual += monto; else g.resto += monto;
    });

    var meses = Object.keys(S).sort().map(function (p) {
      var s = S[p], d = [], h = [];
      var salud = s.sal + s.adic, liq = s.imp - s.afp - s.apv - salud - s.ccaf - s.cesT;
      L(d, CU.REM, s.imp); L(d, CU.G_SIS, s.sis); L(d, CU.G_SS, s.ss); L(d, CU.G_AFC, s.cesE); L(d, CU.G_MUT, s.mut);
      L(h, CU.AFP, s.afp); L(h, CU.APV, s.apv); L(h, CU.SAL, salud); L(h, CU.CCAF, s.ccaf);
      L(h, CU.AFC, s.cesT + s.cesE, 'Trabajador ' + s.cesT + ' + empleador ' + s.cesE); L(h, CU.SIS, s.sis); L(h, CU.SS, s.ss); L(h, CU.MUT, s.mut);
      L(h, CU.LIQ, liq, 'Líquido antes de impuesto único; no incluye haberes no imponibles (no vienen en Previred)');
      var cot = s.afp + s.apv + salud + s.ccaf + s.cesT + s.cesE + s.sis + s.ss + s.mut;
      var m = { periodo: p, n: s.n, imponible: s.imp, aportes: s.sis + s.ss + s.cesE + s.mut, cotizaciones: cot, liquido: liq,
        estado: estadoMes[p] || '', centralizacion: { debe: d, haber: h }, pago: null, pagado: 0, diferencia: 0, avisos: [] };
      if (liq < 0) m.avisos.push('Remuneraciones por pagar negativas: revisar el detalle de ' + nomMes(p) + '.');
      var g = PG[p] || { pagado: 0, noPagado: 0, salud: 0, mutual: 0, resto: 0 };
      m.pagado = g.pagado;
      if (g.noPagado) m.avisos.push('Hay planillas no pagadas por $' + g.noPagado.toLocaleString('es-CL') + ': quedan en «por pagar» (revisar deuda / DNP).');
      if (g.pagado) {
        var pd = [], ph = [];
        L(pd, CU.AFP, s.afp); L(pd, CU.APV, s.apv); L(pd, CU.SAL, salud); L(pd, CU.CCAF, s.ccaf);
        L(pd, CU.AFC, s.cesT + s.cesE); L(pd, CU.SIS, s.sis); L(pd, CU.SS, s.ss); L(pd, CU.MUT, s.mut);
        var dif = g.pagado - cot; m.diferencia = dif;
        var ds = g.salud - salud, dm = g.mutual - s.mut, dr = dif - ds - dm, partes = [];
        function pz(nom, v, porque) { if (Math.abs(v) > 1) partes.push(nom + ' ' + (v > 0 ? '+' : '−') + '$' + Math.abs(v).toLocaleString('es-CL') + (porque ? ' (' + porque + ')' : '')); }
        pz('Salud', ds, ds > 0 ? 'probable plan Isapre sobre el 7%: descuento al trabajador' : '');
        pz('Mutual', dm, ''); pz('AFP / cesantía / seguro social', dr, '');
        m.desglose = { salud: ds, mutual: dm, resto: dr };
        var notaDif = 'Lo pagado no calza con el detalle por trabajador: ' + (partes.join(' · ') || 'revisar') + '. Revisar antes de contabilizar.';
        if (dif > 1) L(pd, CU.DIF, dif, notaDif);
        if (dif < -1) L(ph, CU.DIF, -dif, notaDif);
        L(ph, CU.BCO, g.pagado, 'Pagado en Previred');
        if (Math.abs(dif) <= 1 && dif !== 0) { if (dif > 0) L(pd, CU.DIF, dif); else L(ph, CU.DIF, -dif); }
        m.pago = { debe: pd, haber: ph };
      } else {
        m.avisos.push('Sin pago registrado en Previred: no hay asiento de pago; las cotizaciones quedan «por pagar».');
      }
      return m;
    });
    if (!meses.length) throw falla('Previred no trae trabajadores en ese año: no hay asiento que armar.');
    return { meses: meses, consolidado: consolidar(meses) };
  }

  function consolidar(meses) {
    function acum(clave) {
      var mapa = {}, orden = [];
      meses.forEach(function (m) {
        var a = m[clave]; if (!a) return;
        [['debe', a.debe], ['haber', a.haber]].forEach(function (x) {
          x[1].forEach(function (l) {
            if (!mapa[l.cuenta]) { mapa[l.cuenta] = { cuenta: l.cuenta, debe: 0, haber: 0 }; orden.push(l.cuenta); }
            mapa[l.cuenta][x[0]] += l.monto;
          });
        });
      });
      return orden.map(function (k) { return mapa[k]; });
    }
    return { centralizacion: acum('centralizacion'), pagos: acum('pago') };
  }

  // ── Escritura en el libro de ExcelJS (mismo archivo de Cartapra) ──
  var MORADO = 'FF924893', ROJO = 'FFD34433', FMT = '#,##0;-#,##0;""';

  function encabezado(ws, fila, valores) {
    var r = ws.getRow(fila); r.values = valores;
    r.eachCell(function (c) { c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: MORADO } }; });
  }
  function nota(ws, texto, rojo) { var r = ws.addRow([texto]); r.getCell(1).font = { italic: true, color: { argb: rojo ? ROJO : 'FF666666' } }; return r; }

  function escribir(wb, res, titulo) {
    ['Asiento por mes', 'Asiento consolidado'].forEach(function (n) { var w = wb.getWorksheet(n); if (w) wb.removeWorksheet(w.id); });
    var ws = wb.addWorksheet('Asiento por mes', { properties: { tabColor: { argb: MORADO } } });
    ws.columns = [{ width: 6 }, { width: 12 }, { width: 44 }, { width: 58 }, { width: 14 }, { width: 14 }, { width: 70 }];
    ws.addRow([(titulo || 'Previred') + ' · Asientos contables (plan de cuentas estándar Contadoor)']).getCell(1).font = { bold: true, size: 13 };
    nota(ws, 'Centralización desde el detalle por trabajador de Previred; pago contra lo realmente pagado. Previred no trae haberes no imponibles ni impuesto único: agrégalos desde el libro de remuneraciones o el F29.');
    ws.addRow([]);
    encabezado(ws, ws.rowCount + 1, ['N°', 'Fecha', 'Glosa', 'Cuenta', 'Debe', 'Haber', 'Nota']);
    var n = 0;
    function bloque(fecha, glosa, a) {
      n++;
      a.debe.forEach(function (l) { pinta(ws.addRow([n, fecha, glosa, l.cuenta, l.monto, null, l.nota]), l); });
      a.haber.forEach(function (l) { pinta(ws.addRow([n, fecha, glosa, '      ' + l.cuenta, null, l.monto, l.nota]), l); });
      var td = suma(a.debe), th = suma(a.haber), t = ws.addRow([null, null, null, 'Total asiento ' + n + (Math.abs(td - th) <= 0 ? '' : ' — NO CUADRA'), td, th]);
      t.font = { bold: true }; t.getCell(5).numFmt = FMT; t.getCell(6).numFmt = FMT;
      t.getCell(4).border = t.getCell(5).border = t.getCell(6).border = { top: { style: 'thin' } };
      ws.addRow([]);
    }
    function pinta(r, l) { r.getCell(5).numFmt = FMT; r.getCell(6).numFmt = FMT; if (l.cuenta === CU.DIF) r.font = { bold: true, color: { argb: ROJO } }; }
    res.meses.forEach(function (m) {
      m.avisos.forEach(function (a) { nota(ws, nomMes(m.periodo) + ': ' + a, true); });
      bloque(ultimoDia(m.periodo), 'Centralización de remuneraciones ' + nomMes(m.periodo) + ' (' + m.n + ' trabajadores)', m.centralizacion);
      if (m.pago) bloque('Pagado', 'Pago de cotizaciones Previred ' + nomMes(m.periodo), m.pago);
    });
    ws.views = [{ state: 'frozen', ySplit: 4 }];

    var wc = wb.addWorksheet('Asiento consolidado', { properties: { tabColor: { argb: MORADO } } });
    wc.columns = [{ width: 58 }, { width: 14 }, { width: 16 }, { width: 18 }, { width: 16 }, { width: 18 }, { width: 14 }, { width: 18 }];
    wc.addRow([(titulo || 'Previred') + ' · Resumen y asiento consolidado']).getCell(1).font = { bold: true, size: 13 };
    wc.addRow([]);
    encabezado(wc, 3, ['Mes', 'Trabajadores', 'Renta imponible', 'Aportes empleador', 'Cotizaciones', 'Pagado en Previred', 'Diferencia', 'Estado']);
    var tot = [0, 0, 0, 0, 0];
    res.meses.forEach(function (m) {
      var v = [m.imponible, m.aportes, m.cotizaciones, m.pagado, m.pago ? m.diferencia : 0];
      v.forEach(function (x, i) { tot[i] += x; });
      var r = wc.addRow([nomMes(m.periodo), m.n].concat(v).concat([m.estado || (m.pago ? 'Pagada' : 'Sin pago')]));
      for (var c = 3; c <= 7; c++) r.getCell(c).numFmt = FMT;
      if (m.pago && Math.abs(m.diferencia) > 1) r.getCell(7).font = { bold: true, color: { argb: ROJO } };
    });
    var rt = wc.addRow(['Total', null].concat(tot)); rt.font = { bold: true }; for (var c2 = 3; c2 <= 7; c2++) rt.getCell(c2).numFmt = FMT;
    function tablaCons(tit, filas) {
      wc.addRow([]);
      encabezado(wc, wc.rowCount + 1, [tit, 'Debe', 'Haber']);
      filas.forEach(function (f) {
        var r = wc.addRow([f.cuenta, f.debe || null, f.haber || null]); r.getCell(2).numFmt = FMT; r.getCell(3).numFmt = FMT;
        if (f.cuenta === CU.DIF) r.font = { bold: true, color: { argb: ROJO } };
      });
      var td = filas.reduce(function (a, f) { return a + f.debe; }, 0), th = filas.reduce(function (a, f) { return a + f.haber; }, 0);
      var t = wc.addRow(['Totales', td, th]); t.font = { bold: true }; t.getCell(2).numFmt = FMT; t.getCell(3).numFmt = FMT;
    }
    tablaCons('Centralización consolidada del año', res.consolidado.centralizacion);
    if (res.consolidado.pagos.length) tablaCons('Pagos de cotizaciones consolidados del año', res.consolidado.pagos);
    wc.addRow([]);
    nota(wc, 'Saldo por pagar al cierre = centralización − pagos de cada cuenta. Las diferencias en rojo se revisan antes de contabilizar.');
  }

  // Lee una hoja de ExcelJS como [encabezado, ...datos] partiendo de la fila cuya 1ª celda es «Período».
  function hojaAFilas(ws) {
    if (!ws) return null;
    var filas = [], ini = false;
    ws.eachRow({ includeEmpty: false }, function (row) {
      var v = (row.values || []).slice(1).map(function (c) {
        if (c && typeof c === 'object') return c.result !== undefined ? c.result : (c.text !== undefined ? c.text : (c.richText ? c.richText.map(function (t) { return t.text; }).join('') : null));
        return c;
      });
      if (!ini && txt(v[0]) === 'Período') ini = true;
      if (ini) filas.push(v);
    });
    return filas.length ? filas : null;
  }

  // Abre el Excel de Cartapra (ArrayBuffer), agrega las hojas y devuelve el nuevo ArrayBuffer. Rechaza con {mensaje} si no se puede.
  function enriquecer(ExcelJS, buffer, titulo) {
    var wb = new ExcelJS.Workbook();
    return wb.xlsx.load(buffer).then(function () {
      var res = armar(hojaAFilas(wb.getWorksheet('Previred trabajadores')), hojaAFilas(wb.getWorksheet('Previred planillas')), hojaAFilas(wb.getWorksheet('Previred por mes')));
      var t0 = wb.worksheets[0] && wb.worksheets[0].getCell(1, 1).value;
      escribir(wb, res, titulo || (typeof t0 === 'string' ? t0.split(' · ')[0] : ''));
      return wb.xlsx.writeBuffer().then(function (buf) { return { buffer: buf, meses: res.meses.length }; });
    });
  }

  var api = { armar: armar, consolidar: consolidar, escribir: escribir, hojaAFilas: hojaAFilas, enriquecer: enriquecer, cuentas: CU };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  raiz.PreviredAsientos = api;
})(typeof window !== 'undefined' ? window : globalThis);
