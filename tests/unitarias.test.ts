import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resumen, totalCliente, totalCosto, realPorPartida, evaluarSobrecosto, partidasSinCosto, agruparPorProveedor, cruceOrden } from "../src/lib/presupuesto.ts";
import { FICHA_VACIA, asegurarFaltantes, faltantes, fichaCompleta, unirFicha } from "../src/lib/ficha.ts";
import { filasSiigo, COLUMNAS_SIIGO, type CostoExportable } from "../src/lib/siigo.ts";
import { revisar, type ProyectoRevision } from "../src/lib/senales.ts";

test("las fórmulas cuadran con los totales del Excel de Acme", () => {
  const acme = JSON.parse(readFileSync("tests/fixtures/acme.json", "utf8")) as {
    gestionPct: number;
    partidas: { cantidad: number; dias: number; valor_unitario: number; costo_unitario: number }[];
    costosReales: number[];
  };
  const costos = acme.costosReales.map((valor) => ({ valor, estado: "aprobado" as const }));
  const s = resumen(acme.partidas, costos, acme.gestionPct, 0.19);
  // Valores del Excel: SUBTOTAL GENERAL, COMISIÓN, SUBTOTAL SIN IVA, TOTAL GENERAL, costos reales.
  assert.equal(s.subtotal, 35_903_122);
  assert.equal(s.comision, 4_308_374.64);
  assert.equal(s.subtotalSinIva, 40_211_496.64);
  assert.equal(s.total, 47_851_681);
  assert.equal(s.costoPresupuestado, 30_098_800);
  assert.equal(s.costoReal, 27_649_313);
  assert.equal(Math.round(s.margenReal * 1000) / 1000, 0.312);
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
    { ...base, id: "p2", costoReal: 33_000_000 },
    { ...base, id: "p5", costoReal: 31_000_000 },
    { ...base, id: "p6", detallePartidas: [{ concepto: "Hotel", tope: 1_000_000, costo: 1_000_000, real: 1_200_000, cotizado: false }] },
    { ...base, id: "p3", estado: "ejecutado", fecha_fin: "2026-10-01" },
    { ...base, id: "p4", centro_costo: null, pendientes: [{ valor: 100_000, creado_en: "2026-12-01T10:00:00Z" }] },
  ], "2026-12-15");
  const tipos = s.map((x) => `${x.proyecto_id}:${x.tipo}`);
  assert.ok(tipos.includes("p1:evento_proximo"));
  assert.ok(tipos.includes("p2:sobrecosto"));
  assert.ok(tipos.includes("p3:cierre_atrasado"));
  assert.ok(tipos.includes("p4:sin_centro_costo"));
  assert.ok(!tipos.includes("p5:sobrecosto"), "3 % sobre el presupuesto cabe en la tolerancia de 5 %");
  assert.ok(tipos.includes("p6:sobrecosto_partida"));
  assert.ok(tipos.includes("p4:legalizaciones_pendientes"));
  assert.equal(s[0].gravedad, "alta");
});

test("la entrevista no da la ficha por completa si falta algo indispensable", () => {
  const m = asegurarFaltantes("La ficha ya quedó completa.", ["Contacto del cliente"]);
  assert.match(m, /contacto del cliente/);
  assert.match(m, /\?/);
  assert.equal(asegurarFaltantes("¿Cuál es el contacto?", ["Contacto del cliente"]), "¿Cuál es el contacto?");
  assert.equal(asegurarFaltantes("Listo, puedes crear el proyecto.", []), "Listo, puedes crear el proyecto.");
});

test("sobrecosto: 1.000.000 presupuestado y factura de 1.200.000", () => {
  const t5 = evaluarSobrecosto(1_000_000, 1_200_000, { pct: 0.05, valor: 0 });
  assert.equal(t5.exceso, 200_000);
  assert.equal(t5.pct, 0.2);
  assert.equal(t5.requiereAprobacion, true);
  // Con 20 % de tolerancia pasa sin aprobación, pero queda marcado.
  const t20 = evaluarSobrecosto(1_000_000, 1_200_000, { pct: 0.2, valor: 0 });
  assert.equal(t20.requiereAprobacion, false);
  assert.equal(t20.tolerado, true);
  // La tolerancia en pesos cubre las partidas pequeñas.
  assert.equal(evaluarSobrecosto(100_000, 180_000, { pct: 0.05, valor: 100_000 }).requiereAprobacion, false);
  assert.equal(evaluarSobrecosto(1_000_000, 900_000, { pct: 0.05, valor: 0 }).exceso, 0);
});

test("partidas vendidas sin costo bloquean el paso a producción", () => {
  const ps = [
    { cantidad: 1, dias: 1, valor_unitario: 50_000_000, costo_unitario: 10_000_000 },
    { cantidad: 1, dias: 1, valor_unitario: 8_000_000, costo_unitario: 0 },
    { cantidad: 1, dias: 1, valor_unitario: 0, costo_unitario: 0 },
  ];
  assert.equal(partidasSinCosto(ps).length, 1);
});

test("órdenes de compra: una por proveedor y su saldo por facturar", () => {
  const ps = [
    { id: "a", proveedor: "Hotel Las Américas", cantidad: 40, dias: 2, valor_unitario: 380_000, costo_unitario: 300_000 },
    { id: "b", proveedor: "hotel las américas ", cantidad: 1, dias: 1, valor_unitario: 2_000_000, costo_unitario: 1_500_000 },
    { id: "c", proveedor: "Audio Total", cantidad: 1, dias: 2, valor_unitario: 4_000_000, costo_unitario: 2_600_000 },
    { id: "d", proveedor: null, cantidad: 1, dias: 1, valor_unitario: 1_000_000, costo_unitario: 500_000 },
  ];
  const g = agruparPorProveedor(ps);
  assert.equal(g.length, 2);
  assert.equal(g[0].partidas.length, 2);
  const c = cruceOrden(
    [{ partida_id: "a", valor_total: 24_000_000 }, { partida_id: "b", valor_total: 1_500_000 }],
    [{ partida_id: "a", valor: 20_000_000, estado: "aprobado" }, { partida_id: "b", valor: 1_500_000, estado: "pendiente" }, { partida_id: "c", valor: 9, estado: "aprobado" }],
  );
  assert.equal(c.valor, 25_500_000);
  assert.equal(c.facturado, 20_000_000);
  assert.equal(c.porRevisar, 1_500_000);
  assert.equal(c.saldo, 5_500_000);
});

test("análisis de clientes: pareto, margen y tasa de cierre", async () => {
  const { analisisClientes, nps } = await import("../src/lib/analisis.ts");
  const P = (cliente_id: string, estado: string, ventas: number, costo: number) => ({ cliente_id, cliente: cliente_id, estado, ventas, costoReal: estado === "cerrado" ? costo : 0, costoPresupuestado: costo });
  const filas = analisisClientes([
    P("a", "cerrado", 800, 600), P("a", "perdido", 0, 0),
    P("b", "aprobado", 150, 100), P("c", "ejecutado", 50, 40), P("c", "propuesta", 70, 50),
  ], new Map([["a", { horas: 10, costo: 50 }]]), new Map([["a", [10, 9, 6, 8]]]));
  assert.deepEqual(filas.map((f) => [f.cliente_id, f.clase]), [["a", "A"], ["b", "B"], ["c", "C"]]);
  assert.equal(filas[0].tasaCierre, 0.5);
  assert.equal(filas[0].utilidad, 200);
  assert.equal(filas[0].utilidadNeta, 150);
  assert.equal(filas[0].nps, 25);
  assert.equal(filas[2].propuestas, 1);
  assert.equal(nps([]), null);
});

test("ingresos: cartera, edades y P&G", async () => {
  const { ingresos, edad, pyg, saldoFactura } = await import("../src/lib/ingresos.ts");
  const F = (tipo: "anticipo" | "factura" | "nota_credito", estado: "solicitada" | "emitida" | "anulada", valor: number, vence: string | null, pagos: { valor: number; retenciones: number }[] = []) => ({ tipo, estado, valor, iva_pct: 0.19, vence, pagos });
  const fs = [
    F("anticipo", "emitida", 500, "2026-11-01", [{ valor: 545, retenciones: 50 }]),
    F("factura", "emitida", 500, "2026-11-20"),
    F("factura", "solicitada", 100, null),
    F("factura", "anulada", 999, null),
  ];
  const i = ingresos(1000, fs, "2026-12-15");
  assert.equal(i.facturado, 1000);
  assert.equal(i.porFacturar, 0);
  assert.equal(i.solicitado, 100);
  assert.equal(i.cartera, 595);
  assert.equal(i.vencida, 595);
  assert.equal(saldoFactura(fs[0]), 0);
  assert.equal(edad("2026-11-20", "2026-12-15"), "1_30");
  assert.equal(edad("2026-12-20", "2026-12-15"), "al_dia");
  assert.equal(edad("2026-08-01", "2026-12-15"), "mas_90");
  const g = pyg({ venta: 1000, facturado: 1000, costoReal: 600, provisiones: 100, costoEquipo: 50 });
  assert.equal(g.base, "facturado");
  assert.equal(g.utilidad, 300);
  assert.equal(g.utilidadDespuesEquipo, 250);
  assert.equal(pyg({ venta: 1000, facturado: 400, costoReal: 0, provisiones: 0 }).base, "presupuesto");
});

test("cierre: bloqueos y advertencias", async () => {
  const { revisarCierre } = await import("../src/lib/cierre.ts");
  const base = { costosPorRevisar: 0, ordenesConSaldo: [], porFacturar: 0, solicitudesPorEmitir: 0, aprobaciones: [], requeridas: ["comercial", "controller"] as ("comercial" | "controller")[] };
  const r1 = revisarCierre({ ...base, costosPorRevisar: 2, ordenesConSaldo: [{ codigo: "OC-0005", decision: null }, { codigo: "OC-0001", decision: "liberar" }] });
  assert.equal(r1.bloqueos.length, 3);
  assert.match(r1.bloqueos[1], /OC-0005/);
  const r2 = revisarCierre({ ...base, porFacturar: 500, aprobaciones: [{ rol: "controller", usuario_id: "x", nombre: "C", fecha: "2026-12-15" }] });
  assert.deepEqual(r2.bloqueos, []);
  assert.equal(r2.advertencias.length, 2);
});

test("anticipos: saldo, reintegro y saldo a favor", async () => {
  const { saldoAnticipo } = await import("../src/lib/anticipos.ts");
  const s1 = saldoAnticipo(1000, [{ valor: 600, estado: "aprobado" }, { valor: 100, estado: "pendiente" }, { valor: 900, estado: "rechazado" }]);
  assert.deepEqual(s1, { legalizado: 600, enRevision: 100, saldo: 300, porReintegrar: 300, aFavor: 0 });
  const s2 = saldoAnticipo(500, [{ valor: 650, estado: "aprobado" }]);
  assert.equal(s2.aFavor, 150);
});

test("resultados: CSV de indicadores y de registros", async () => {
  const { leerCsv, cumplimiento } = await import("../src/lib/resultados.ts");
  const a = leerCsv("Indicador;Valor;Meta\nLeads;1.250;1.000\nVisitas;3.400,5;\n");
  assert.equal(a.tipo, "indicadores");
  if (a.tipo === "indicadores") {
    assert.deepEqual(a.filas[0], { nombre: "Leads", valor: 1250, meta: 1000 });
    assert.equal(a.filas[1].valor, 3400.5);
    assert.equal(a.filas[1].meta, null);
  }
  const b = leerCsv("﻿nombre_completo,correo,telefono\nAna,a@x.co,300\nLuis,l@x.co,301\n");
  assert.deepEqual(b, { tipo: "registros", total: 2, columnas: ["nombre_completo", "correo", "telefono"] });
  assert.equal(cumplimiento(1250, 1000), 1.25);
});

test("embudo: tasa por comercial, días de decisión, motivos y flujo de caja", async () => {
  const { porComercial, porMes, motivosPerdida, flujoEsperado, ultimosMeses } = await import("../src/lib/embudo.ts");
  const base = { utilidad: 0, creado_en: "2026-01-01T15:00:00Z", presentado_en: null, aprobado_en: null, perdido_en: null, motivo_perdida: null };
  const ps = [
    { ...base, estado: "aprobado", comercial: "Ana", valor: 100, utilidad: 30, presentado_en: "2026-11-01T15:00:00Z", aprobado_en: "2026-11-11T15:00:00Z" },
    { ...base, estado: "perdido", comercial: "Ana", valor: 50, motivo_perdida: "Precio", presentado_en: "2026-11-02T15:00:00Z" },
    { ...base, estado: "propuesta", comercial: "Ana", valor: 70, presentado_en: "2026-12-01T15:00:00Z" },
    { ...base, estado: "perdido", comercial: null, valor: 20 },
    { ...base, estado: "borrador", comercial: "Ana", valor: 999 },
  ];
  const [ana, sin] = porComercial(ps);
  assert.equal(ana.comercial, "Ana");
  assert.equal(ana.presentadas, 3);
  assert.equal(ana.tasa, 0.5);
  assert.equal(ana.diasDecision, 10);
  assert.equal(ana.valorAbierto, 70);
  assert.equal(sin.comercial, "Sin ejecutivo de cuenta");
  assert.deepEqual(ultimosMeses("2026-12-15", 3), ["2026-10", "2026-11", "2026-12"]);
  const meses = porMes(ps, ultimosMeses("2026-12-15", 3));
  assert.equal(meses[1].ganado, 100);
  assert.equal(meses[1].presentado, 150);
  assert.equal(meses[2].presentado, 70);
  assert.deepEqual(motivosPerdida(ps).map((m) => m.motivo), ["Precio", "Sin motivo registrado"]);
  const f = { tipo: "factura" as const, estado: "emitida" as const, iva_pct: 0, pagos: [] };
  const flujo = flujoEsperado([{ ...f, valor: 10, vence: "2026-12-01" }, { ...f, valor: 20, vence: "2027-01-20" }, { ...f, valor: 5, vence: "2027-09-01" }, { ...f, valor: 1, vence: null }], "2026-12-15");
  assert.deepEqual(flujo, [
    { clave: "vencido", valor: 10 }, { clave: "2026-12", valor: 0 }, { clave: "2027-01", valor: 20 }, { clave: "2027-02", valor: 0 },
    { clave: "despues", valor: 5 }, { clave: "sin_fecha", valor: 1 },
  ]);
});

test("conciliación: encabezado con títulos, auxiliares, clases del PUC y tolerancia", async () => {
  const { detectarColumnas, leerMovimientos, soloAuxiliares, conciliar } = await import("../src/lib/conciliacion.ts");
  const filas = [
    ["GASPAR EXPERIENTIAL SAS", null, null, null, null],
    ["Movimiento por centro de costo", null, null, null, null],
    ["Centro de costo", "Cuenta contable", "Nombre cuenta", "Débito", "Crédito"],
    ["2026-54 Lanzamiento", "4170", "Servicios", 0, 1000000],
    ["2026-54 Lanzamiento", "41709501", "Servicios eventos", 0, 1000000],
    ["2026-54 Lanzamiento", "61359501", "Costo producción", "600.000", 0],
    ["2026-54 Lanzamiento", "51950501", "Gastos varios", 20000, 0],
    ["2026-54 Lanzamiento", "24080101", "IVA", 0, 190000],
    ["2026-99", "61359501", "Costo", 5000, 0],
  ];
  const d = detectarColumnas(filas)!;
  assert.equal(d.fila, 2);
  assert.deepEqual(d.columnas, { centro: 0, cuenta: 1, debito: 3, credito: 4, valor: null });
  const limpias = soloAuxiliares(filas, d.fila, d.columnas);
  const movs = leerMovimientos(limpias, d.fila, d.columnas, []);
  assert.equal(movs.length, 4);
  const r = conciliar(movs, [{ id: "p1", nombre: "Lanzamiento", codigo: "105", centro_costo: "2026-54", facturado: 1000400, costo: 650000 }]);
  assert.equal(r.filas[0].contableIngresos, 1000000);
  assert.equal(r.filas[0].difCostos, -50000);
  assert.equal(r.filas[0].gastos, 20000);
  assert.equal(r.filas[0].cuadra, false);
  assert.deepEqual(r.sinProyecto, [{ centro: "2026-99", valor: 5000 }]);
});

test("comisión por referencia: cuadra con el real cumplido del Excel de Acme (Q84)", async () => {
  const { comisionReferido } = await import("../src/lib/presupuesto.ts");
  const { pyg } = await import("../src/lib/ingresos.ts");
  // Excluidas en el Excel: transporte (T59), operación (T70) y financiación (T72).
  const c = comisionReferido({ activa: true, pct: 0.15, subtotalSinIva: 40_211_496.64, costoReal: 27_649_313, excluidas: [{ venta: 600_000, real: 480_000 }, { venta: 200_000, real: 0 }, { venta: 1_045_722, real: 0 }] });
  assert.equal(c.base, 11_196_461.64);
  assert.equal(c.valor, 1_679_469.25);
  const g = pyg({ venta: 40_211_496.64, facturado: 40_211_496.64, costoReal: 27_649_313, provisiones: 0, comision: c.valor });
  assert.equal(g.costoTotal, 29_328_782.25);
  assert.equal(Math.round(g.margen * 10000) / 10000, 0.2706);
  assert.deepEqual(comisionReferido({ activa: false, pct: 0.15, subtotalSinIva: 1, costoReal: 0, excluidas: [] }), { base: 0, valor: 0 });
});

test("cierre mensual: utilidad en cero con provisión, reclasificación de anticipo y diferido", async () => {
  const { provisionIngreso } = await import("../src/lib/provision.ts");
  // Costo 10 M, nada facturado como ingreso, anticipo de 4 M: se reclasifican 4 M y se provisionan 6 M.
  assert.deepEqual(provisionIngreso({ costo: 10_000_000, facturado: 0, anticipos: 4_000_000 }), { costo: 10_000_000, facturado: 0, anticipos: 4_000_000, diferencia: 10_000_000, reclasificar: 4_000_000, provision: 6_000_000 });
  // Facturado 12 M contra costo 10 M: se difieren 2 M.
  assert.equal(provisionIngreso({ costo: 10_000_000, facturado: 12_000_000, anticipos: 0 }).provision, -2_000_000);
  // Anticipo mayor que la diferencia: solo se reclasifica lo necesario.
  assert.equal(provisionIngreso({ costo: 3_000_000, facturado: 0, anticipos: 5_000_000 }).reclasificar, 3_000_000);
});
