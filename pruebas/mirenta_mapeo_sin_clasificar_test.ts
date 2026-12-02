// MiRenta paso 4: una cuenta sin clasificar CON saldo bloquea la proyección (02-12-2026).
// deno test pruebas/mirenta_mapeo_sin_clasificar_test.ts   (o: node --experimental-strip-types)
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const L = require('../pir/proyectar-logica.js');
function ok(c: unknown, m: string) { if (!c) throw new Error(m); }

function base(resultados: any[]) {
  return {
    cliente: { id: 1, regimen: '14D3' }, rc: { estado: 'OPERATIONAL' },
    caso: { id: 1, anio_comercial: 2026, anio_tributario: 2027, regimen: '14D3', estado: 'IN_PROGRESS' },
    fuentes: [{ id: 1, tipo_fuente: 'LIBRO_DIARIO', estado: 'REGISTRADA' }, { id: 2, tipo_fuente: 'BALANCE', estado: 'REGISTRADA', metadatos: { periodo: '2026' } }],
    corridas: [{ id: 1, fuente_id: 1, estado: 'PROCESSED' }, { id: 2, fuente_id: 2, estado: 'PROCESSED' }],
    lecturas: [], aperturaVigente: { effective: { id: 1 } },
    entrada: { efectivo: { conciliaciones: { diario_balance: { evaluacion: 'CUADRA' } }, apertura_contable: { estado: 'A2' } }, bloqueos_final: [], avisos: [] },
    snapshot: { id: 9, cuentas_usadas: 3, cuentas_mapeadas: 2, cuentas_resueltas: 2 }, resultados,
  };
}
const casos: [string, any[], string, boolean][] = [
  ['UNKNOWN con saldo bloquea', [{ cuenta_codigo: '410103', estado: 'UNKNOWN', saldo: 5247323 }, { cuenta_codigo: '110101', estado: 'RESOLVED', saldo: 10 }], 'problema', false],
  ['UNKNOWN con saldo 0 no bloquea', [{ cuenta_codigo: '310104', estado: 'UNKNOWN', saldo: 0 }], 'revisar', true],
  ['solo INFERRED: se puede proyectar', [{ cuenta_codigo: '410149', estado: 'INFERRED', categoria: 'GENERAL_EXPENSE', saldo: 100 }], 'revisar', true],
  ['todo clasificado', [{ cuenta_codigo: '110101', estado: 'RESOLVED', saldo: 10 }], 'listo', true],
];
let n = 0;
for (const [nom, res, e4, corre] of casos) {
  const P = L.pasos(base(res));
  ok(P[0].estado === 'listo' && P[2].estado === 'listo', nom + ': pasos 1-3 deberían estar listos (' + P[0].estado + '/' + P[2].estado + ')');
  ok(P[3].estado === e4, nom + ': paso 4 = ' + P[3].estado + ', esperado ' + e4);
  ok(P[4].listoParaCorrer === corre, nom + ': listoParaCorrer = ' + P[4].listoParaCorrer);
  if (e4 === 'problema') ok(/Faltan 1 cuenta por clasificar/.test(P[3].detalle[0]) && /paso 4/.test(P[4].detalle[0] || ''), nom + ': textos');
  n++;
}
console.log('mirenta_mapeo_sin_clasificar: ' + n + '/' + casos.length + ' OK');
