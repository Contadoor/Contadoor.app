// CONV-PAGO-1 (28-12-2026) · Pago de una cuota de convenio SIN salir de Convenios.
// Usa las mismas RPC de Pagos (avanzar_estado_obligacion, registrar_comprobante): la base valida rol, orden y comprobante.
// Aquí solo se encadenan los pasos. Reglas:
//   · antes de cada escritura se LEE el estado real; nunca se supone.
//   · nunca se reintenta una escritura sola: si una respuesta es incierta, se lee el estado y se sigue solo si ya avanzó.
//   · si algo falla, se detiene y se informa en qué quedó. Al volver a abrir se retoma desde ahí.
// Funciones puras respecto de la red (d = {leer, avanzar, subir}); se prueban con node --test assets/convenio-pago.test.js
(function (raiz) {
  'use strict';
  var DONDE = {
    conciliada: 'La cuota sigue «Transferida»: no se registró nada.',
    rechazada: 'La cuota sigue rechazada: no se cambió nada.',
    en_ejecucion: 'El pago quedó registrado, pero aún NO se envió a aprobación. Vuelve a abrir la cuota para continuar desde ahí.',
    pendiente_aprobacion: 'La cuota ya está esperando la aprobación de Luciano.',
    aprobada: 'La cuota sigue aprobada, lista para registrar.',
    finalizada: 'La cuota ya quedó registrada como pagada.'
  };
  function fallo(msg, estado) { var e = new Error(msg + (DONDE[estado] ? ' ' + DONDE[estado] : '')); e.estado = estado || null; return e; }

  // Lee la obligación y comprueba que sea la que la persona tiene en pantalla.
  function leerOb(d, x) {
    return d.leer(x.id).then(function (o) {
      if (!o || Number(o.id) !== Number(x.id)) throw fallo('No se pudo leer el estado del pago. Recarga la página.');
      if (o.tipo_obligacion !== 'convenio' || Number(o.convenio_id) !== Number(x.convenioId) || Number(o.convenio_cuota) !== Number(x.cuota))
        throw fallo('El pago no corresponde a esta cuota. No se hizo nada; recarga la página.');
      if (Number(o.monto_exigible) !== Number(x.monto)) throw fallo('El monto de la cuota cambió. No se hizo nada; recarga la página.');
      return o;
    });
  }
  // Un paso: escribe y confirma leyendo. Si la escritura da error pero el estado ya es el esperado, se continúa.
  function paso(d, x, accion, esperado) {
    var err = null;
    return d.avanzar(x.id, accion).catch(function (e) { err = e || new Error('Sin respuesta'); })
      .then(function () { return leerOb(d, x).catch(function (e) { throw err ? fallo((err.message || err) + ' Además, no se pudo confirmar en qué quedó: recarga la página antes de repetir.') : e; }); })
      .then(function (o) {
        if (o.estado === esperado) return o;
        throw fallo(err ? (err.message || String(err)) : 'La base no confirmó el cambio.', o.estado);
      });
  }

  // Analista: «ya pagué en Tesorería» + comprobante → deja la cuota esperando la aprobación de Luciano.
  // x = {id, convenioId, cuota, monto, archivo}. archivo puede faltar solo si la obligación ya tiene comprobante y no viene de un rechazo.
  function enviar(d, x) {
    return leerOb(d, x).then(function (o) {
      if (['conciliada', 'en_ejecucion', 'rechazada'].indexOf(o.estado) < 0) throw fallo('Esta cuota cambió de estado mientras la tenías abierta.', o.estado);
      if (!x.archivo && !(o.estado === 'en_ejecucion' && o.comprobante_path)) throw fallo('Adjunta el comprobante del pago.', o.estado);
      var p = o.estado === 'conciliada' ? paso(d, x, 'iniciar_ejecucion', 'en_ejecucion')
        : o.estado === 'rechazada' ? paso(d, x, 'corregir', 'en_ejecucion') : Promise.resolve(o);
      return p.then(function () {
        if (!x.archivo) return null;
        return d.subir(x.id, x.archivo).catch(function (e) { throw fallo('No se pudo subir el comprobante: ' + (e && e.message || e), 'en_ejecucion'); });
      }).then(function () { return paso(d, x, 'enviar_aprobacion', 'pendiente_aprobacion'); });
    });
  }

  // Analista, después de la aprobación: registra el pago (la base marca la cuota pagada). Luego se abre el asiento.
  function registrar(d, x) {
    return leerOb(d, x).then(function (o) {
      if (o.estado === 'finalizada') return o;
      if (o.estado !== 'aprobada') throw fallo('Todavía no se puede registrar.', o.estado);
      return paso(d, x, 'finalizar', 'finalizada');
    });
  }

  raiz.ConvPago = { enviar: enviar, registrar: registrar };
  if (typeof module !== 'undefined' && module.exports) module.exports = raiz.ConvPago;
})(typeof window !== 'undefined' ? window : globalThis);
