/* ============================================================
   pir/proyeccion-14d8-logica.js — MiRenta · Proyección 14 D N°8 (T1-D), lógica de presentación
   Arma lo que muestra la pantalla a partir de lo que YA calculó el motor T1_RLI_14D8 (t8-1@1.0.0):
     renta_t8_proyeccion_vigente (outputs de la corrida vigente) · renta_t8_propietarios_vigente (composición) ·
     renta_t8_antecedentes_vigentes (otras rentas de cada socio).
   La pantalla NUNCA calcula impuestos: el IGC, la base personal y el saldo vienen del motor. Aquí solo se ordenan,
   se suman partidas ya ingresadas para mostrarlas (los antecedentes) y se traducen códigos a palabras simples.
   Sin DOM: se prueba con node --test pir/proyeccion-14d8-logica.test.js
   ============================================================ */
(function (raiz) {
  'use strict';

  var TIPOS_ITEM = [
    ['RENTA_AFECTA', 'Renta afecta', 'Suma a la base: sueldos, honorarios brutos, otras rentas afectas'],
    ['REBAJA', 'Rebaja', 'Resta a la base: intereses de dividendo hipotecario (art. 55 bis), APV régimen B, etc.'],
    ['CREDITO_SIN_DEVOLUCION', 'Crédito sin devolución', 'Se usa hasta el monto del impuesto; el excedente se pierde'],
    ['CREDITO_CON_DEVOLUCION', 'Crédito con devolución', 'Si sobra, se devuelve: retenciones, etc.']
  ];
  var NOMBRE_ITEM = {}; TIPOS_ITEM.forEach(function (t) { NOMBRE_ITEM[t[0]] = t[1]; });

  var FUNDAMENTO = { UTILIDADES_PACTO: 'utilidades (pacto)', CAPITAL_ENTERADO: 'capital enterado', CAPITAL_SUSCRITO: 'capital suscrito' };
  var RESIDENCIA = { RESIDENTE: ['verde', 'Residente'], NO_RESIDENTE: ['rojo', 'No residente'], DESCONOCIDA: ['ambar', 'Por confirmar'] };
  var TIPO = { PN: 'persona natural', PJ: 'empresa' };

  // Alertas de la corrida (final_bloqueos) en palabras simples. Las que no están aquí se muestran con su código.
  var ALERTAS = {
    RESULTADO_PRELIMINAR: null,          // se dice en la cabecera; no se repite
    MOTOR_LOGICA_NO_CERTIFICADA: null,
    CPTS_NO_CALCULADO: ['gris', 'Capital propio tributario simplificado (CPTS): no se calcula en esta versión.'],
    ART21_NO_CALCULADO: ['gris', 'Gastos rechazados (art. 21): no se calculan en esta versión; revisa si hay partidas.'],
    RELACIONADAS_14A_NO_REVISADAS: ['gris', 'Operaciones con empresas relacionadas del 14 A: no revisadas en esta versión.'],
    LAYOUT_NO_CERTIFICADO: ['gris', 'Los códigos del F22 son provisionales (formato AT 2027 en borrador).'],
    APERTURA_TRIBUTARIA_AUSENTE: ['ambar', 'Sin F22 del año anterior: la pérdida de años anteriores (si la hay) no está considerada.'],
    APERTURA_TRIBUTARIA_NO_VERIFICADA: ['ambar', 'Los saldos del F22 del año anterior están confirmados pero falta la verificación del Master.'],
    REGLA_NO_ACTIVA: ['ambar', 'Falta activar una regla de cálculo: '],
    MES_NO_ACREDITADO: ['ambar', 'Hay meses sin F29 acreditado; la proyección a diciembre es una estimación: '],
    MES_DECLARADO_CON_MOVIMIENTO: ['ambar', 'Meses declarados sin movimiento que sí tienen asientos: '],
    BALANCE_HASTA_DERIVADO: ['gris', 'La fecha de corte del Balance se dedujo del Libro Diario.'],
    SIN_BALANCE_DE_CONTROL: ['ambar', 'Sin Balance del año: los saldos salen solo del Libro Diario, sin control cruzado.'],
    SIN_SUPUESTO_FORECAST: ['ambar', 'Sin supuesto de proyección: no se estima el cierre de diciembre.'],
    MAPEO_INFERIDO: ['ambar', 'Hay cuentas con clasificación propuesta y no confirmada: '],
    PPM_SIN_EVIDENCIA_PAGO: ['ambar', 'Hay PPM registrados sin evidencia de pago (no se reparten): '],
    PPM_SIN_REAJUSTE: ['gris', 'El PPM se reparte a valor nominal: falta activar la regla de reajuste.'],
    INGRESO_DIFERIDO_PENDIENTE: ['rojo', 'Hay ingreso diferido pendiente del cambio de régimen: la asignación a los socios queda bloqueada (fuera del alcance v1).'],
    INGRESO_DIFERIDO_NO_CONFIRMADO: ['ambar', 'Falta confirmar en la apertura tributaria el saldo de ingreso diferido (0 si no hay): mientras tanto no se reparte a los socios.'],
    CREDITOS_RECIBIDOS_NO_ASIGNADOS: ['ambar', 'La empresa recibió créditos de otras empresas (DJ 1947) que MiRenta no reparte: el saldo de ese socio queda incompleto.'],
    CREDITOS_RECIBIDOS_SIN_CONFIRMAR: ['gris', 'Falta indicar, en los antecedentes de cada socio, si la empresa recibió créditos de otras empresas (DJ 1947).'],
    ASIGNACION_BLOQUEADA: ['rojo', 'No se pudo repartir la base entre los socios: '],
    COMPOSICION_PROYECTADA: ['ambar', 'La composición de socios al 31-12 aún no está acreditada por el analista (los montos de los socios son estimados).'],
    PROPIETARIO_ALERTA_PJ: ['ambar', 'Un socio es empresa: posible incompatibilidad con el 14 D N°8 (sus dueños deben pagar impuestos finales). Revísalo antes de seguir.'],
    PPM_REGLA_REAJUSTE_INVALIDA: ['ambar', 'La regla de reajuste del PPM está incompleta: no se usa y el PPM va a valor nominal.'],
    PROPIETARIO_OUT_OF_SCOPE_NO_RESIDENTE: ['ambar', 'Un socio es no residente: su parte tributa con Impuesto Adicional (fuera del alcance v1).'],
    PROPIETARIO_BLOQUEADO_RESIDENCIA: ['ambar', 'Falta confirmar la residencia de un socio: su impuesto personal no se calcula.']
  };

  var REGLAS = { 'ppm.reajuste_factores': 'reajuste del PPM (factores del año)', 'igc.escala': 'escala del impuesto personal AT 2027', 'radar.materialidad': 'umbral de materialidad' };

  // Razones de un monto «No disponible» (unknown_reasons) en palabras simples.
  var RAZONES = [
    [/^MISSING_DATA:antecedentes_personales$/, 'faltan sus antecedentes personales'],
    [/^MISSING_DATA:propietarios$/, 'faltan los socios (ficha SII)'],
    [/^PARAM_NO_ACTIVA:igc\.escala$/, 'falta activar la escala del impuesto (AT 2027)'],
    [/^PARAM_NO_ACTIVA:(.+)$/, 'falta activar la regla $1'],
    [/^ALERTA_PJ$/, 'es empresa (no tributa en Global Complementario)'],
    [/^OUT_OF_SCOPE_NO_RESIDENTE$/, 'es no residente (Impuesto Adicional, fuera del alcance)'],
    [/^BLOQUEADO_RESIDENCIA$/, 'falta confirmar su residencia'],
    [/^SUMA_DISTINTA_100|^SUMA_/, 'los porcentajes no suman 100 %'],
    [/^OUT_OF_SCOPE:TR8-03$/, 'ingreso diferido pendiente'],
    [/^SIN_SUPUESTO_FORECAST$/, 'falta el supuesto de proyección'],
    [/^MES_NO_ACREDITADO/, 'meses sin F29 acreditado'],
    [/^COMPOSICION_PROYECTADA$/, 'composición aún no acreditada'],
    [/^CONSOLIDADA_INCOMPLETA$/, 'antecedentes marcados como incompletos'],
    [/^PARCIAL_SOLO_EMPRESA$/, 'solo con la renta de esta empresa']
  ];
  function razon(r) {
    for (var i = 0; i < RAZONES.length; i++) if (RAZONES[i][0].test(r)) return String(r).replace(RAZONES[i][0], RAZONES[i][1]);
    return String(r);
  }

  function n(v) { return v == null || v === '' || isNaN(v) ? null : Number(v); }

  function indexar(outputs) { var o = {}; (outputs || []).forEach(function (x) { o[x.output_key] = x; }); return o; }
  function monto(o, k) { return o[k] ? n(o[k].monto) : null; }

  // Partidas del F22 (14 D N°8) que tienen monto (o son totales), con su glosa: actual (al corte) y proyectado (diciembre).
  function partidasF22(o) {
    var cods = {};
    Object.keys(o).forEach(function (k) {
      var m = /^(actual|forecast)\.f22\.(.+)$/.exec(k); if (!m) return;
      var c = cods[m[2]] || (cods[m[2]] = { codigo: m[2], glosa: o[k].explicacion || m[2], actual: null, forecast: null, orden: Infinity });
      c[m[1]] = n(o[k].monto);
    });
    var tot = { '1610': 1, '1629': 1, '1630': 1 };
    return Object.keys(cods).map(function (c) { return cods[c]; })
      .filter(function (c) { return tot[c.codigo] || (c.actual || 0) !== 0 || (c.forecast || 0) !== 0; })
      .sort(function (a, b) { return pos(a.codigo) - pos(b.codigo); })
      .map(function (c) { c.total = !!tot[c.codigo]; c.interno = !/^\d+$/.test(c.codigo); return c; });
  }
  // Orden del recuadro del F22 14 D N°8 (layout AT 2027): ingresos → 1610 → egresos → 1629 → 1630 → control interno.
  var ORDEN = ['1600', '1819', '1601', '1602', '1603', '1604', '1605', '1606', '1607', '1608', '1609', '1610', '1611', '1612', '1613', '1614', '1820', '1615',
               '1616', '1617', '1618', '1620', '1621', '1622', '1624', '1625', '1626', '1627', '1628', '1909', '1629', '1630'];
  function pos(c) { var i = ORDEN.indexOf(String(c)); return i < 0 ? 1000 : i; }

  function sumaItems(an, tipo) {
    return ((an && an.datos && an.datos.items) || []).filter(function (i) { return i.tipo === tipo; })
      .reduce(function (s, i) { return s + Number(i.monto || 0); }, 0);
  }
  function itemsDe(an, tipo) { return ((an && an.datos && an.datos.items) || []).filter(function (i) { return i.tipo === tipo; }); }
  var COMPLETITUD = {
    PARCIAL_SOLO_EMPRESA: ['ambar', 'Solo esta empresa'],
    CONSOLIDADA_COMPLETA: ['verde', 'Con otras rentas'],
    CONSOLIDADA_INCOMPLETA: ['ambar', 'Otras rentas incompletas']
  };

  // Un socio: lo de la composición vigente + lo que calculó el motor (si la corrida lo incluye).
  //   Qué cálculo se muestra lo decide LA CORRIDA, no los antecedentes de hoy: si el motor no tenía antecedentes de este socio
  //   (MISSING_DATA:antecedentes_personales), se muestra el cálculo «solo esta empresa», aunque después se hayan registrado
  //   (en ese caso se marca pendienteRecalculo). Así nunca se mezclan montos de una corrida con datos posteriores.
  function socio(o, fila, an) {
    var u = fila.propietario_uid, k = function (s) { return 'prop.' + u + '.' + s; };
    var oBp = o[k('base_personal')], rBp = (oBp && oBp.unknown_reasons) || [];
    var sinAnt = !oBp || rBp.indexOf('MISSING_DATA:antecedentes_personales') >= 0;
    var cpl = sinAnt ? 'PARCIAL_SOLO_EMPRESA' : rBp.indexOf('CONSOLIDADA_INCOMPLETA') >= 0 ? 'CONSOLIDADA_INCOMPLETA' : 'CONSOLIDADA_COMPLETA';
    var con = !sinAnt;
    var oImp = o[k(con ? 'igc_consolidado' : 'igc_solo_empresa')], oSal = o[k(con ? 'saldo_consolidado' : 'saldo_solo_empresa')];
    var en = !!o[k('base_asignada_forecast')];
    var ad = con ? an : null;   // partidas que se muestran en el detalle: solo si la corrida las consideró
    var csd = sumaItems(ad, 'CREDITO_SIN_DEVOLUCION'), imp = oImp ? n(oImp.monto) : null;
    return {
      uid: u, nombre: fila.nombre || 'Socio', rut: fila.rut, tipo: fila.tipo, residencia: fila.residencia,
      pct: n(fila.pct_usado), fundamento: fila.pct_fundamento, validado: !!fila.validado_at,
      enCorrida: en,
      baseAsignadaActual: monto(o, k('base_asignada_actual')), baseAsignada: monto(o, k('base_asignada_forecast')),
      ppmActual: monto(o, k('ppm_asignado_actual')), ppm: monto(o, k('ppm_asignado_forecast')),
      completitud: cpl, antecedentes: an || null, antecedentesEnCalculo: ad || null,
      pendienteRecalculo: en && sinAnt && !!(an && an.datos),
      estadoAntecedentes: !an || !an.datos ? 'SIN_REGISTRAR' : an.datos.completo && an.datos.creditos_empresa === 'SIN_CREDITOS' ? 'COMPLETOS' : 'INCOMPLETOS',
      rentasAfectas: sumaItems(ad, 'RENTA_AFECTA'), rebajas: sumaItems(ad, 'REBAJA'),
      creditoSinDev: csd, creditoSinDevUsado: imp == null ? null : Math.min(csd, imp), creditoConDev: sumaItems(ad, 'CREDITO_CON_DEVOLUCION'),
      basePersonal: con ? n(oBp.monto) : monto(o, k('base_asignada_forecast')),
      impuesto: imp, saldo: oSal ? n(oSal.monto) : null,
      razones: ((oSal && oSal.unknown_reasons) || (oImp && oImp.unknown_reasons) || []).filter(function (r) { return r && r !== 'NO_DETERMINADO'; }),
      estadoDato: oSal ? oSal.estado_dato : null
    };
  }

  function alertas(bloqueos) {
    var out = [], vistos = {};
    (bloqueos || []).forEach(function (b) {
      var cod = typeof b === 'string' ? b : b && b.codigo; if (!cod) return;
      var def = ALERTAS[cod];
      if (def === null) return;
      var extra = '';
      if (b && typeof b === 'object') {
        if (b.clave) extra = REGLAS[b.clave] || b.clave;
        else if (b.meses) extra = [].concat(b.meses).join(', ');
        else if (b.cuentas) extra = [].concat(b.cuentas).slice(0, 8).join(', ') + ([].concat(b.cuentas).length > 8 ? '…' : '');
        else if (b.razones) extra = [].concat(b.razones).map(razon).join(', ');
        else if (b.monto != null) extra = '$' + Math.round(Math.abs(b.monto)).toLocaleString('es-CL');
      }
      var texto = def ? def[1] + (/: $/.test(def[1]) ? extra : '') : cod + (extra ? ' · ' + extra : '');
      if (vistos[texto]) return; vistos[texto] = 1;
      out.push({ tono: def ? def[0] : 'gris', codigo: cod, texto: texto });
    });
    var peso = { rojo: 0, ambar: 1, gris: 2 };
    return out.sort(function (a, b) { return peso[a.tono] - peso[b.tono]; });
  }

  // Modelo completo de la pantalla. pv = renta_t8_proyeccion_vigente; pr = renta_t8_propietarios_vigente; an = renta_t8_antecedentes_vigentes.
  function modelo(pv, pr, an) {
    pv = pv || {}; pr = pr || {}; an = an || {};
    var o = indexar(pv.outputs), c = pv.corrida || {};
    var filas = pr.estado === 'OK' ? (pr.filas || []) : [];
    var socios = filas.map(function (f) { return socio(o, f, an[f.propietario_uid]); });
    // Socios de la corrida que ya no están en la composición vigente (cambió la ficha): se avisan, no se muestran como vigentes.
    var uidsCorrida = {}; Object.keys(o).forEach(function (k) { var m = /^prop\.([^.]+)\./.exec(k); if (m) uidsCorrida[m[1]] = 1; });
    var fuera = Object.keys(uidsCorrida).filter(function (u) { return !filas.some(function (f) { return f.propietario_uid === u; }); });
    return {
      estado: pv.estado || 'SIN_PROYECCION', motivo: pv.motivo || null, cambios: pv.cambios || [],
      corrida: c.id ? { id: c.id, corte: c.cutoff_date, calculada: c.finalizado_at, resultado: c.resultado_estado, motor: c.engine_version } : null,
      empresa: {
        baseActual: monto(o, 'actual.f22.1630'), base: monto(o, 'forecast.f22.1630'),
        perdida: monto(o, 'forecast.perdida_empresa'),
        partidas: partidasF22(o),
        ppm: {
          pagado: monto(o, 'actual.ppm.pagado_acreditado'), declaradoNoPagado: monto(o, 'actual.ppm.declarado_no_pagado'),
          sinEvidencia: monto(o, 'actual.ppm.sin_evidencia_pago'), anterior: monto(o, 'actual.ppm.ejercicio_anterior_excluido'),
          reajuste: monto(o, 'actual.ppm.reajuste'), reajusteRazones: (o['actual.ppm.reajuste'] || {}).unknown_reasons || [],
          asignableActual: monto(o, 'actual.ppm.asignable'), proyectado: monto(o, 'forecast.ppm.proyectado'), asignable: monto(o, 'forecast.ppm.asignable')
        },
        retiros: monto(o, 'actual.retiros')
      },
      composicion: pr.estado === 'OK' ? { snapshot: pr.snapshot_id, estado: pr.composicion_estado, origen: pr.origen, creado: pr.creado_at,
                                          evidencia: pr.evidencia, problemas: pr.problemas || [] } : null,
      socios: socios, sociosFuera: fuera,
      alertas: alertas(c.final_bloqueos)
    };
  }

  // Antecedentes del formulario → forma canónica que valida la base (renta_t8_antecedentes_validar). Devuelve {datos, errores}.
  function montoDeTexto(t) {
    var s = String(t == null ? '' : t).replace(/[$\s.]/g, '').replace(/,0*$/, '');   // «,00» se acepta; «,5» no (pesos enteros)
    if (!/^\d+$/.test(s)) return null;
    var v = Number(s); return v <= 1e13 ? v : null;
  }
  function armarAntecedentes(filas, completo, sinOtras, creditos) {
    var errores = [], items = [];
    (filas || []).forEach(function (f, i) {
      var vacio = !String(f.glosa || '').trim() && !String(f.monto || '').trim();
      if (vacio) return;
      var m = montoDeTexto(f.monto), g = String(f.glosa || '').trim();
      if (!NOMBRE_ITEM[f.tipo]) errores.push('Fila ' + (i + 1) + ': elige el tipo.');
      if (!g) errores.push('Fila ' + (i + 1) + ': escribe el detalle.');
      else if (g.length > 200) errores.push('Fila ' + (i + 1) + ': el detalle es muy largo (máx. 200).');
      if (m == null) errores.push('Fila ' + (i + 1) + ': el monto debe ser un número entero en pesos.');
      items.push({ tipo: f.tipo, glosa: g, monto: m });
    });
    if (items.length > 50) errores.push('Máximo 50 partidas por socio.');
    if (sinOtras && items.length) errores.push('Marcaste «No tiene otras rentas» pero hay partidas: quita las partidas o desmarca la opción.');
    if (sinOtras && !completo) completo = true;   // sin otras rentas = antecedentes completos
    // «Completos» sin partidas exige marcar expresamente «No tiene otras rentas» (una lista vacía no es esa declaración)
    if (completo && !sinOtras && !items.length) errores.push('Marcaste «Están todas sus rentas» sin partidas: agrega las partidas o marca «No tiene otras rentas».');
    var datos = { completo: !!completo, sin_otras_rentas: !!sinOtras, items: items };
    // TR8-02: créditos recibidos por la empresa (DJ 1947). Sin responder = sin confirmar (el resultado nunca queda «completo»).
    if (creditos === 'SIN_CREDITOS' || creditos === 'CON_CREDITOS') datos.creditos_empresa = creditos;
    return { datos: datos, errores: errores };
  }

  // Acreditación: valida el formulario antes de enviarlo (la base vuelve a validar todo).
  function armarAcreditacion(filas, cierre) {
    var errores = [], suma = 0;
    var out = (filas || []).map(function (f) {
      var p = Number(String(f.pct == null ? '' : f.pct).replace(',', '.'));
      if (!isFinite(p) || p <= 0 || p > 100) errores.push((f.nombre || 'Socio') + ': el % debe ser mayor que 0 y hasta 100.');
      else if (Math.round(p * 1e6) / 1e6 !== p) errores.push((f.nombre || 'Socio') + ': el % admite hasta 6 decimales.');
      suma += isFinite(p) ? p : 0;
      return { propietario_uid: f.propietario_uid, pct_usado: p, pct_fundamento: f.pct_fundamento, tipo: f.tipo, residencia: f.residencia };
    });
    var sumaR = Math.round(suma * 1e6) / 1e6;
    if (cierre && sumaR !== 100) errores.push('Para acreditar el cierre al 31-12 los % deben sumar 100 exacto (suman ' + String(sumaR).replace('.', ',') + ').');
    if (cierre && out.some(function (f) { return f.residencia === 'DESCONOCIDA'; })) errores.push('Para acreditar el cierre confirma la residencia de todos los socios.');
    return { filas: out, suma: sumaR, errores: errores };
  }

  var ESTADO = {
    VIGENTE: ['verde', 'Proyección vigente'],
    DESACTUALIZADA: ['ambar', 'Desactualizada: hay cambios sin recalcular'],
    CONGELADA: ['gris', 'Congelada (caso cerrado)'],
    SIN_PROYECCION: ['gris', 'Sin proyección']
  };
  var CAMBIOS = { propietarios: 'los socios', antecedentes: 'los antecedentes personales', reglas: 'las reglas', supuesto: 'el supuesto', motor: 'la versión del motor', precondiciones: 'los datos de entrada' };
  function textoCambios(lista) {
    var t = (lista || []).map(function (k) { return CAMBIOS[k] || ({ diario: 'el Libro Diario', balance: 'el Balance', mapeo: 'el mapeo de cuentas', apertura: 'la apertura' }[k]) || k; });
    return t.length ? 'Cambió ' + t.join(', ') + '.' : '';
  }

  var api = { modelo: modelo, partidasF22: partidasF22, alertas: alertas, razon: razon, armarAntecedentes: armarAntecedentes, armarAcreditacion: armarAcreditacion,
              montoDeTexto: montoDeTexto, itemsDe: itemsDe, sumaItems: sumaItems, textoCambios: textoCambios,
              TIPOS_ITEM: TIPOS_ITEM, NOMBRE_ITEM: NOMBRE_ITEM, FUNDAMENTO: FUNDAMENTO, RESIDENCIA: RESIDENCIA, TIPO: TIPO, COMPLETITUD: COMPLETITUD, ESTADO: ESTADO };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  raiz.Renta14D8Logica = api;
})(typeof window !== 'undefined' ? window : globalThis);
