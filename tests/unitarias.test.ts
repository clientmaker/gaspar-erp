import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { importarPresupuesto } from "../src/lib/importar-excel.ts";
import { resumen, totalCliente, totalCosto, realPorPartida } from "../src/lib/presupuesto.ts";
import { FICHA_VACIA, faltantes, fichaCompleta, unirFicha } from "../src/lib/ficha.ts";
import { filasSiigo, COLUMNAS_SIIGO, type CostoExportable } from "../src/lib/siigo.ts";
import { revisar, type ProyectoRevision } from "../src/lib/senales.ts";

test("el importador lee el Excel de Acme y cuadra con sus totales", async () => {
  const r = await importarPresupuesto(readFileSync("content/ejemplos/presupuesto-acme.xlsx"));
  assert.equal(r.cliente, "Acme");
  assert.equal(r.proyecto, "Evento lanzamiento ficticio");
  assert.equal(r.gestionPct, 0.12);
  assert.equal(r.partidas.length, 37);
  const costos = r.partidas.flatMap((p) => p.costosReales.map((c) => ({ valor: c.valor, estado: "aprobado" as const })));
  const s = resumen(r.partidas, costos, 0.12, 0.19);
  // Valores del Excel: SUBTOTAL GENERAL, COMISIÓN, SUBTOTAL SIN IVA, TOTAL GENERAL, costos reales.
  assert.equal(s.subtotal, 35_903_122);
  assert.equal(s.comision, 4_308_374.64);
  assert.equal(s.subtotalSinIva, 40_211_496.64);
  assert.equal(s.total, 47_851_681);
  assert.equal(s.costoPresupuestado, 30_098_800);
  assert.equal(s.costoReal, 27_649_313);
  assert.equal(Math.round(s.margenReal * 1000) / 1000, 0.312);
  const transporte = r.partidas.find((p) => p.costosReales.length === 2 && p.costosReales[0].proveedor === "Empleado 21");
  assert.ok(transporte, "la partida con dos pagos reales conserva ambos");
});

test("totales por partida usan cantidad × días × valor", () => {
  const p = { cantidad: 3, dias: 4, valor_unitario: 210_000, costo_unitario: 180_000 };
  assert.equal(totalCliente(p), 2_520_000);
  assert.equal(totalCosto(p), 2_160_000);
});

test("solo los costos aprobados cuentan como reales", () => {
  const s = resumen([{ cantidad: 1, dias: 1, valor_unitario: 100, costo_unitario: 60 }], [
    { valor: 50, estado: "aprobado", partida_id: "a" },
    { valor: 30, estado: "pendiente" },
    { valor: 99, estado: "rechazado" },
  ], 0, 0.19);
  assert.equal(s.costoReal, 50);
  assert.equal(s.costoPendiente, 30);
  assert.equal(realPorPartida([{ valor: 50, estado: "aprobado", partida_id: "a" }]).get("a"), 50);
});

test("la ficha reporta lo indispensable que falta y no borra datos", () => {
  assert.ok(faltantes(FICHA_VACIA).some((c) => c.clave === "condiciones_pago"));
  const f = unirFicha(FICHA_VACIA, { cliente: "Acme", ciudad: "Bogotá" });
  const g = unirFicha(f, { cliente: null, ciudad: "" });
  assert.equal(g.cliente, "Acme");
  assert.equal(g.ciudad, "Bogotá");
  assert.equal(fichaCompleta(g), false);
});

const costoBase: CostoExportable = {
  id: "c1", origen: "viatico", fecha: "2026-12-10", concepto: "Taxi montaje", documento: "DS-1-403", nit: "901.549.995-1",
  valor: 217_895, cuenta_costo: "710534", centro_costo: "2026-54", codigo_proyecto: "54", documento_empleado: "1020725005",
};

test("cada costo genera débito con centro de costo y crédito a la contrapartida", () => {
  const r = filasSiigo([costoBase], { viatico: { tipo_comprobante: "5", cuenta_contrapartida: "233595" } }, { "5": 1338 });
  assert.equal(r.errores.length, 0);
  assert.equal(r.filas.length, 2);
  const [deb, cred] = r.filas;
  assert.equal(deb.length, COLUMNAS_SIIGO.length);
  assert.equal(deb[0], 5);
  assert.equal(deb[1], 1338);
  assert.equal(deb[5], 710534);
  assert.equal(deb[6], 901549995);
  assert.equal(deb[20], "2026-54");
  assert.equal(deb[21], 217_895);
  assert.equal(cred[5], 233595);
  assert.equal(cred[6], 1020725005);
  assert.equal(cred[22], 217_895);
  assert.equal(cred[26], "NO");
});

test("un costo sin datos contables no se exporta y dice por qué", () => {
  const r = filasSiigo([{ ...costoBase, cuenta_costo: null, centro_costo: null }], { viatico: { tipo_comprobante: "5", cuenta_contrapartida: null } }, {});
  assert.equal(r.filas.length, 0);
  assert.match(r.errores[0].motivo, /cuenta contable/);
  assert.match(r.errores[0].motivo, /centro de costo/);
  assert.match(r.errores[0].motivo, /contrapartida/);
});

const base: ProyectoRevision = {
  id: "p1", nombre: "Lanzamiento", codigo: "105-08-2026", centro_costo: "2026-54", estado: "aprobado",
  fecha_inicio: "2026-12-18", fecha_fin: "2026-12-20", presentado_en: null, creado_en: "2026-11-01", actualizado_en: "2026-12-01",
  subtotalSinIva: 40_000_000, costoPresupuestado: 30_000_000, costoReal: 10_000_000, margenPresupuestado: 0.25, margenReal: 0.75,
  partidas: 10, pendientes: [],
};

test("el agente avisa eventos próximos, sobrecostos y cierres atrasados", () => {
  const s = revisar([
    base,
    { ...base, id: "p2", costoReal: 31_000_000 },
    { ...base, id: "p3", estado: "ejecutado", fecha_fin: "2026-10-01" },
    { ...base, id: "p4", centro_costo: null, pendientes: [{ valor: 100_000, creado_en: "2026-12-01T10:00:00Z" }] },
  ], "2026-12-15");
  const tipos = s.map((x) => `${x.proyecto_id}:${x.tipo}`);
  assert.ok(tipos.includes("p1:evento_proximo"));
  assert.ok(tipos.includes("p2:sobrecosto"));
  assert.ok(tipos.includes("p3:cierre_atrasado"));
  assert.ok(tipos.includes("p4:sin_centro_costo"));
  assert.ok(tipos.includes("p4:legalizaciones_pendientes"));
  assert.equal(s[0].gravedad, "alta");
});
