import { decideComoSocio, socioDeProyecto, sociosPosibles } from "@/lib/socio";
import { TIPOS_ANTICIPO } from "@/lib/anticipos";
import { resolverProveedor } from "@/lib/terceros";
import { conPermiso, error, json, bitacora, confirmar } from "@/lib/api";
import { revisarTope } from "@/lib/sobrecosto";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { puede } from "@/lib/supabase/server";
import { cop } from "@/lib/formato";

const ORIGENES = ["factura", "tarjeta", "viatico", "caja_menor"] as const;
const MAX_MB = 15;

// Registra un costo real: una legalización desde campo (queda pendiente) o una factura de proveedor (queda aprobada).
export async function POST(req: Request) {
  return conPermiso("legalizar", async (u) => {
    const f = await req.formData();
    const origen = String(f.get("origen") ?? "") as (typeof ORIGENES)[number];
    if (!ORIGENES.includes(origen)) return error("Elige el tipo de gasto: viático, caja menor o tarjeta corporativa.");
    if (origen === "factura" && !puede(u, "registrarFactura")) return error("Las facturas de proveedor las registra Controlling o contabilidad.", 403);
    const proyectoId = String(f.get("proyecto_id") ?? "");
    const valor = Number(f.get("valor"));
    const concepto = String(f.get("concepto") ?? "").trim().slice(0, 200);
    if (!proyectoId || !concepto || !(valor > 0)) return error("Falta el proyecto, el concepto o el valor.");

    const sb = supabaseAdmin();
    const { data: p } = await sb.from("proyecto").select("estado, nombre").eq("id", proyectoId).maybeSingle();
    if (!p) return error("No encontramos el proyecto. Recarga la página y vuelve a elegirlo.", 404);
    if (!["aprobado", "ejecutado"].includes(p.estado)) return error("Los costos se registran en proyectos en producción o por cerrar, y este está en otra etapa.", 409);

    // Una factura que pasa el tope más allá de la tolerancia la aprueba el socio líder del cliente; si no, queda por revisar.
    let sobre: Awaited<ReturnType<typeof revisarTope>> = null;
    let aprobado = origen === "factura";
    if (aprobado) {
      sobre = await revisarTope(proyectoId, String(f.get("partida_id") ?? "").trim() || null, valor);
      if (sobre?.requiereAprobacion) {
        if (!puede(u, "revisarCostos") || !decideComoSocio(u, await socioDeProyecto(proyectoId))) aprobado = false;
        else if (!f.get("aceptar_sobrecosto")) return confirmar(sobre.mensaje, "aceptar_sobrecosto", "¿Apruebas el sobrecosto? Quedará en la bitácora con tu nombre.");
      }
    }

    let soporte_path: string | null = null;
    const foto = f.get("soporte");
    if (foto instanceof File && foto.size > 0) {
      if (foto.size > MAX_MB * 1024 * 1024) return error(`El soporte pesa más de ${MAX_MB} MB. Toma la foto de nuevo o comprime el PDF.`);
      soporte_path = `${proyectoId}/${Date.now()}-${foto.name.replace(/[^\w.-]+/g, "_")}`;
      const { error: e } = await sb.storage.from("soportes").upload(soporte_path, Buffer.from(await foto.arrayBuffer()), { contentType: foto.type || "image/jpeg" });
      if (e) return error("No pudimos guardar el soporte. Intenta de nuevo en un momento.", 500);
    } else if (origen !== "factura") return error("Adjunta la foto o el PDF del soporte.");

    const texto = (k: string) => String(f.get(k) ?? "").trim() || null;
    const lectura = texto("lectura_ia");
    const prov = await resolverProveedor({ nit: texto("nit"), nombre: texto("proveedor") });
    // Un gasto de campo se descuenta de un anticipo entregado a la persona; un viático sin anticipo se le reembolsa.
    let anticipoId: string | null = null;
    let cargoAnticipo: "cliente" | "agencia" | null = null;
    const pedido = texto("anticipo_id");
    if (pedido && origen !== "factura") {
      const { data: a } = await sb.from("anticipo").select("id, usuario_id, estado, tipo").eq("id", pedido).maybeSingle();
      if (!a || a.usuario_id !== u.id || a.estado !== "entregado") return error("Ese anticipo no está abierto a tu nombre. Elige otro o déjalo en blanco.");
      anticipoId = a.id;
      if (!texto("cargo") && a.tipo) cargoAnticipo = TIPOS_ANTICIPO[a.tipo]?.cargo ?? null;
    }
    const autorizado = texto("autorizado_por");
    if (origen === "tarjeta" && autorizado && !(await sociosPosibles()).some((x) => x.id === autorizado)) return error("Quien autorizó la compra no está en la lista de aprobadores.");
    const { error: e } = await sb.from("costo").insert({
      proyecto_id: proyectoId,
      partida_id: texto("partida_id"),
      origen,
      estado: aprobado ? "aprobado" : "pendiente",
      fecha: texto("fecha") ?? undefined,
      proveedor: texto("proveedor"),
      nit: texto("nit") ?? prov?.nit ?? null,
      proveedor_id: prov?.id ?? null,
      anticipo_id: anticipoId,
      reembolsable: origen === "viatico" && !anticipoId,
      documento: texto("documento"),
      concepto,
      valor,
      cargo: texto("cargo") === "agencia" ? "agencia" : texto("cargo") === "cliente" ? "cliente" : cargoAnticipo ?? "cliente",
      tarjeta_titular: origen === "tarjeta" ? texto("tarjeta_titular") : null,
      autorizado_por: origen === "tarjeta" ? autorizado : null,
      categoria_id: Number(f.get("categoria_id")) || null,
      soporte_path,
      lectura_ia: lectura ? JSON.parse(lectura) : null,
      registrado_por: u.id,
      revisado_por: aprobado ? u.id : null,
      revisado_en: aprobado ? new Date().toISOString() : null,
    });
    if (e) return error("No pudimos registrar el gasto. Intenta de nuevo en un momento.", 500);
    await bitacora(proyectoId, "costo", `${u.nombre} registró ${concepto} por ${cop(valor)}.`, u.id);
    if (sobre) {
      const quien = !sobre.requiereAprobacion ? "Sobrecosto dentro de la tolerancia" : aprobado ? `${u.nombre} aprobó un sobrecosto` : "Factura por revisar: pasa el tope";
      await bitacora(proyectoId, "sobrecosto", `${quien} en ${sobre.sobre}: ${sobre.mensaje.replace(/^Con este gasto, /, "")}`, u.id);
    }
    return json({ ok: true, pendiente: origen === "factura" && !aprobado });
  });
}
