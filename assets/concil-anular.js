/* ============================================================
   assets/concil-anular.js — CONC-ANULAR-1 (28-12-2026): anular una conciliación desde «Conciliados».
   Antes, un pago conciliado con TEXTO no se podía anular desde la lista (solo facturas y obligaciones).
   · Una ventana para los tres casos. Escribe UNA sola vez, con las RPC que ya existen (bloqueos y permisos en el servidor):
       man → concil_imputacion_manual_anular(p_id, p_motivo)
       cob → cobranza_pago_anular(p_pago_id, p_motivo)
       op  → anular_conciliacion(p_operacion_id, p_motivo)
   · No borra nada: queda anulado con motivo, autor y fecha. El dinero vuelve al saldo del ingreso.
   · Antes de mostrar qué se anula lee el detalle FRESCO; si no cuadra con lo aplicado, no deja seguir.
   · Sin respuesta del servidor NO se reintenta: se recarga y la persona revisa.
   Uso: ConcilAnular.abrir(movimientoId, {f,id}|null, deps)
     deps: { mov(id), rpc(fn,args), cargar(cb), ocupar(bool), ocupado(), nombre(rut), mensaje(f,error), cambiarEmpresa(id), asignar(id), conciliar(id) }
   ============================================================ */
(function (raiz) {
  'use strict';
  var RPC = {
    man: function (id, m) { return ['concil_imputacion_manual_anular', { p_id: id, p_motivo: m }]; },
    cob: function (id, m) { return ['cobranza_pago_anular', { p_pago_id: id, p_motivo: m }]; },
    op: function (id, m) { return ['anular_conciliacion', { p_operacion_id: id, p_motivo: m }]; }
  };
  var QUE = {
    man: 'Se quita este pago anotado con texto. No cambia ninguna factura.',
    cob: 'La factura vuelve a quedar pendiente y puede volver a recibir cobranza. Si el correo de pago recibido ya salió, no se puede retirar.',
    op: 'La obligación vuelve a esperar el dinero. Si ya se envió a pago o se pagó, el sistema no deja anularla.'
  };
  var A = null, D = null, turno = 0;
  function $(id) { return raiz.document.getElementById(id); }
  function esc(s) { return raiz.ConcilDetalle.esc(s); }
  function pesos(n) { return raiz.ConcilDetalle.pesos(n); }

  /** Junta las partes que se anulan juntas (una operación o un pago puede cubrir varias). */
  function agrupar(partes) {
    var G = [], por = {};
    (partes || []).forEach(function (p) {
      if (!p.ref) return; var k = p.ref.f + ':' + p.ref.id;
      if (!por[k]) { por[k] = { k: k, f: p.ref.f, id: p.ref.id, monto: 0, partes: [], usuario: p.usuario }; G.push(por[k]); }
      por[k].monto += p.monto; por[k].partes.push(p);
    });
    return G;
  }
  function pintar(html, botones) {
    $('anBody').innerHTML = html;
    $('anPie').innerHTML = botones || '<button type="button" class="btn-s" onclick="ConcilAnular.cerrar()">Cerrar</button>';
  }
  function aviso(t) { var e = $('anErr'); if (e) { e.textContent = t || ''; e.style.display = t ? 'block' : 'none'; } }

  function abrir(mid, ref, deps) {
    if (deps.ocupado()) return;
    var m = deps.mov(mid); if (!m) return;
    D = deps; A = { mid: mid, sel: ref ? ref.f + ':' + ref.id : null, grupos: [] };
    var t = ++turno;
    $('anTit').textContent = 'Anular conciliación';
    $('anSub').textContent = (m.cliente_rut ? deps.nombre(m.cliente_rut) : 'Sin cliente') + ' · ingreso de ' + pesos(m.monto) + ' · transfiere ' + (m.nombre_origen || m.rut_origen || '—');
    pintar('<div class="info-box">Cargando el detalle…</div>'); $('mAnu').classList.add('on');
    return raiz.ConcilDetalle.cargar([m], {}).then(function (r) {
      if (t !== turno || !A) return;
      var d = r[mid] || { partes: [], total: 0 };
      if (d.manualesOk === false || Math.round(d.total) !== Math.round(Number(m.monto_aplicado) || 0)) {
        pintar('<div class="info-box">Este ingreso cambió o no se pudo leer completo. Recarga la página y vuelve a intentarlo.</div>'); return;
      }
      A.grupos = agrupar(d.partes);
      if (!A.grupos.length) { pintar('<div class="info-box">Este ingreso ya no tiene nada conciliado.</div>'); return; }
      if (!A.grupos.some(function (g) { return g.k === A.sel; })) A.sel = A.grupos.length === 1 ? A.grupos[0].k : null;
      paso1();
    }).catch(function () { if (t === turno && A) pintar('<div class="info-box">No se pudo leer el detalle. Recarga la página y vuelve a intentarlo.</div>'); });
  }

  function paso1() {
    var varios = A.grupos.length > 1;
    pintar((varios ? '<label>¿Qué parte quieres anular?</label>' : '')
      + A.grupos.map(function (g) {
        return '<label class="an-op"><input type="radio" name="anSel" value="' + esc(g.k) + '"' + (g.k === A.sel ? ' checked' : '') + (varios ? '' : ' style="display:none"') + ' onchange="ConcilAnular.elegir(this.value)">'
          + '<span class="an-txt">' + g.partes.map(function (p) { return '<b>' + esc(p.concepto) + '</b>' + (g.partes.length > 1 ? ' ' + esc(pesos(p.monto)) : ''); }).join('<br>')
          + '<small>Lo concilió ' + esc(g.usuario) + '</small></span><span class="an-monto">' + esc(pesos(g.monto)) + '</span></label>';
      }).join('')
      + '<div class="info-box" id="anQue"></div>'
      + '<label for="anMot">¿Por qué se anula? (obligatorio)</label><input id="anMot" maxlength="300" placeholder="Ej: el pago era de otra empresa" autocomplete="off">'
      + '<div class="ob-err" id="anErr"></div>',
      '<button type="button" class="btn-s" onclick="ConcilAnular.cerrar()">Cancelar</button><button type="button" class="btn-purple" id="anBtn" onclick="ConcilAnular.confirmar()">Anular</button>');
    elegir(A.sel);
  }
  function elegido() { return A && A.grupos.filter(function (g) { return g.k === A.sel; })[0]; }
  function elegir(k) {
    if (!A || D.ocupado()) return; A.sel = k; var g = elegido();
    $('anQue').textContent = g ? QUE[g.f] + ' Vuelven ' + pesos(g.monto) + ' al ingreso para conciliarlos de nuevo.' : 'Elige una parte.';
    $('anBtn').disabled = !g; $('anBtn').textContent = g ? 'Anular ' + pesos(g.monto) : 'Anular';
  }

  function confirmar() {
    if (!A || D.ocupado()) return; var g = elegido(); if (!g) return;
    var mot = String($('anMot').value || '').trim();
    if (mot.length < 10) { aviso('Escribe el motivo (mínimo 10 caracteres).'); return; }
    aviso(''); D.ocupar(true); $('anBtn').disabled = true; $('anBtn').textContent = 'Anulando…';
    var c = RPC[g.f](g.id, mot), mid = A.mid;
    return D.rpc(c[0], c[1]).then(function () {
      D.ocupar(false); $('anTit').textContent = 'Conciliación anulada';
      pintar('<div class="info-box">Listo, quedó anulada. Actualizando…</div>');
      D.cargar(function (ok) { if (A && A.mid === mid) paso2(ok, g.monto); });
    }, function (e) {
      D.ocupar(false);
      if (e && e.claro) { $('anBtn').disabled = false; elegir(A.sel); aviso(D.mensaje(g.f, e)); return; }
      pintar('<div class="info-box">No sabemos si se anuló, porque no hubo respuesta. Cierra y revisa el ingreso antes de intentarlo otra vez.</div>'); D.cargar();
    });
  }

  /** Después de anular: el paso que sigue, según cómo quedó el ingreso recién leído. */
  function paso2(ok, monto) {
    var m = ok ? D.mov(A.mid) : null;
    if (!m) { pintar('<div class="info-box">Quedó anulada, pero no se pudo actualizar la lista. Recarga la página.</div>'); return; }
    var libre = m.estado === 'por_conciliar' && Number(m.monto_aplicado) === 0, b = '';
    if (!m.cliente_rut) b = '<button type="button" class="btn-purple" onclick="ConcilAnular.seguir(\'asignar\')">Asignar cliente</button>';
    else b = (libre ? '<button type="button" class="btn-s" onclick="ConcilAnular.seguir(\'cambiarEmpresa\')">Cambiar de empresa</button>' : '')
      + '<button type="button" class="btn-purple" onclick="ConcilAnular.seguir(\'conciliar\')">Conciliar de nuevo</button>';
    pintar('<div class="info-box"><b>' + esc(pesos(monto)) + ' volvieron al ingreso.</b> ' + (m.cliente_rut
      ? 'Hoy está en ' + esc(D.nombre(m.cliente_rut)) + '.' + (libre ? ' Si el pago era de otra empresa, cámbiala primero.' : ' La empresa se puede cambiar cuando no quede nada conciliado.')
      : 'Falta asignarle un cliente.') + '</div>',
      '<button type="button" class="btn-s" onclick="ConcilAnular.cerrar()">Dejar para después</button>' + b);
  }
  function seguir(que) { if (!A || D.ocupado()) return; var id = A.mid; cerrar(); D[que](id); }
  function cerrar() { if (D && D.ocupado()) return; turno++; A = null; $('mAnu').classList.remove('on'); }

  raiz.ConcilAnular = { abrir: abrir, elegir: elegir, confirmar: confirmar, seguir: seguir, cerrar: cerrar, agrupar: agrupar };
  if (typeof module !== 'undefined' && module.exports) module.exports = raiz.ConcilAnular;
})(typeof window !== 'undefined' ? window : globalThis);
