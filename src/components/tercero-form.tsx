"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FileUp, Loader2, Save, Sparkles } from "lucide-react";
import { enviar } from "@/lib/cliente";

type Tipo = "proveedor" | "cliente";
type Valores = Record<string, string | boolean>;
type Campo = { k: string; texto: string; ancho?: "completo" | "medio"; opciones?: [string, string][]; ayuda?: string };

const COMUNES: Campo[] = [
  { k: "nit", texto: "NIT o cédula" },
  { k: "dv", texto: "DV" },
  { k: "tipo_persona", texto: "Tipo de persona", opciones: [["", "Sin definir"], ["juridica", "Jurídica"], ["natural", "Natural"]] },
  { k: "direccion", texto: "Dirección", ancho: "completo" },
  { k: "ciudad", texto: "Ciudad" },
  { k: "telefono", texto: "Teléfono" },
  { k: "correo", texto: "Correo" },
  { k: "actividad_economica", texto: "Actividad económica (CIIU)" },
];

export const CAMPOS: Record<Tipo, Campo[]> = {
  proveedor: [
    { k: "razon_social", texto: "Razón social", ancho: "completo" },
    { k: "nombre_comercial", texto: "Nombre comercial", ancho: "completo", ayuda: "Como lo conoce el equipo. Sirve para encontrarlo en el presupuesto." },
    ...COMUNES,
    { k: "departamento", texto: "Departamento" },
    { k: "contacto", texto: "Contacto comercial" },
  ],
  cliente: [
    { k: "nombre", texto: "Nombre del cliente", ancho: "completo", ayuda: "Como aparece en los proyectos." },
    { k: "razon_social", texto: "Razón social", ancho: "completo" },
    ...COMUNES,
    { k: "tipo", texto: "Tipo de cliente", opciones: [["", "Sin definir"], ["Marca directa", "Marca directa"], ["Agencia", "Agencia"], ["Gobierno", "Gobierno"], ["Otro", "Otro"]] },
  ],
};

const BANCARIOS: Campo[] = [
  { k: "banco", texto: "Banco" },
  { k: "tipo_cuenta", texto: "Tipo de cuenta", opciones: [["", "Sin definir"], ["ahorros", "Ahorros"], ["corriente", "Corriente"]] },
  { k: "numero_cuenta", texto: "Número de cuenta" },
];

// Crear o editar un proveedor o un cliente. Al crear, el RUT llena los datos.
export default function TerceroForm({ tipo, id, inicial, categorias, socios }: {
  tipo: Tipo; id?: string; inicial?: Valores; categorias?: { id: number; nombre: string }[]; socios?: { id: string; nombre: string }[];
}) {
  const router = useRouter();
  const [v, setV] = useState<Valores>(inicial ?? {});
  const [rut, setRut] = useState<File | null>(null);
  const [cert, setCert] = useState<File | null>(null);
  const [lectura, setLectura] = useState<unknown>(null);
  const [leyendo, setLeyendo] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string; enlace?: string } | null>(null);
  const base = tipo === "proveedor" ? "proveedores" : "clientes";
  const poner = (k: string, x: string | boolean) => setV((a) => ({ ...a, [k]: x }));

  async function leer(f: File) {
    setRut(f);
    setLeyendo(true);
    setAviso(null);
    try {
      const fd = new FormData();
      fd.set("rut", f);
      const r = await enviar<{ lectura: Record<string, unknown>; proveedor: { id: string } | null; cliente: { id: string } | null }>("/api/terceros/rut", "POST", fd);
      const l = r.lectura;
      setLectura(l);
      const nuevo: Valores = { ...v };
      for (const [k, x] of Object.entries(l)) if (typeof x === "string" && x) nuevo[k] = x;
      if (tipo === "cliente" && !nuevo.nombre) nuevo.nombre = (l.nombre_comercial as string) || (l.razon_social as string) || "";
      setV(nuevo);
      const ya = tipo === "proveedor" ? r.proveedor : r.cliente;
      setAviso(ya
        ? { ok: false, texto: `Ya existe un ${tipo} con el NIT ${l.nit}.`, enlace: `/panel/${base}/${ya.id}` }
        : { ok: true, texto: "Leímos el RUT. Revisa los datos antes de guardar." });
    } catch (e) {
      setAviso({ ok: false, texto: (e as Error).message });
    } finally {
      setLeyendo(false);
    }
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setGuardando(true);
    setAviso(null);
    try {
      if (id) {
        await enviar(`/api/${base}/${id}`, "PATCH", v);
        setAviso({ ok: true, texto: "Cambios guardados." });
        router.refresh();
      } else {
        const fd = new FormData();
        for (const [k, x] of Object.entries(v)) fd.set(k, String(x));
        if (lectura) fd.set("lectura_rut", JSON.stringify(lectura));
        if (rut) fd.set("rut", rut);
        if (cert) fd.set("certificacion_bancaria", cert);
        const r = await enviar<{ id: string }>(`/api/${base}`, "POST", fd);
        router.push(`/panel/${base}/${r.id}`);
      }
    } catch (err) {
      setAviso({ ok: false, texto: (err as Error).message });
    } finally {
      setGuardando(false);
    }
  }

  const control = (c: Campo) => {
    const val = String(v[c.k] ?? "");
    return (
      <label key={c.k} className={`etiqueta-campo ${c.ancho === "completo" ? "sm:col-span-2" : ""}`}>
        {c.texto}
        {c.opciones ? (
          <select className="campo" value={val} onChange={(e) => poner(c.k, e.target.value)}>
            {c.opciones.map(([o, t]) => <option key={o} value={o}>{t}</option>)}
          </select>
        ) : (
          <input className="campo" value={val} onChange={(e) => poner(c.k, e.target.value)} inputMode={c.k === "nit" || c.k === "dv" ? "numeric" : undefined} />
        )}
        {c.ayuda && <span className="text-xs font-normal">{c.ayuda}</span>}
      </label>
    );
  };

  return (
    <form onSubmit={guardar} className="flex flex-col gap-6">
      {!id && (
        <label className={`tarjeta flex cursor-pointer flex-col items-center gap-2 border-2 border-dashed border-primario/30 px-6 py-8 text-center transition-colors hover:border-primario/60 ${leyendo ? "opacity-70" : ""}`}>
          <span className="grid size-11 place-items-center rounded-2xl bg-primario/10 text-primario">
            {leyendo ? <Loader2 className="size-5 animate-spin" /> : <Sparkles className="size-5" />}
          </span>
          <span className="font-semibold">{leyendo ? "Leyendo el RUT…" : rut ? `RUT: ${rut.name}` : "Sube el RUT y llenamos los datos"}</span>
          <span className="max-w-md text-sm text-suave">PDF de la DIAN o foto legible. La IA toma NIT, razón social, dirección, actividad y responsabilidades. Queda guardado en los documentos.</span>
          <input type="file" accept="application/pdf,image/*" className="sr-only" disabled={leyendo} onChange={(e) => e.target.files?.[0] && leer(e.target.files[0])} />
        </label>
      )}

      {aviso && (
        <p role="status" className={`rounded-xl px-4 py-3 text-sm ${aviso.ok ? "bg-verde/15 text-acento" : "bg-alerta/10 text-alerta"}`}>
          {aviso.texto} {aviso.enlace && <Link href={aviso.enlace} className="font-semibold">Abrir ficha</Link>}
        </p>
      )}

      <div className="tarjeta grid gap-4 p-5 sm:grid-cols-2">
        {CAMPOS[tipo].map(control)}
        {tipo === "cliente" && socios && (
          <label className="etiqueta-campo">
            Socio líder
            <select className="campo" value={String(v.socio_id ?? "")} onChange={(e) => poner("socio_id", e.target.value)}>
              <option value="">Sin asignar (decide el gerente general)</option>
              {socios.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
            </select>
            <span className="text-xs font-normal text-suave">Aprueba las propuestas antes de enviarlas, valida márgenes altos y aprueba sobrecostos.</span>
          </label>
        )}
        {tipo === "proveedor" && categorias && (
          <label className="etiqueta-campo">
            Categoría
            <select className="campo" value={String(v.categoria_id ?? "")} onChange={(e) => poner("categoria_id", e.target.value)}>
              <option value="">Sin categoría</option>
              {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          </label>
        )}
      </div>

      {tipo === "proveedor" && (
        <div className="tarjeta grid gap-4 p-5 sm:grid-cols-3">
          <p className="font-bold sm:col-span-3">Datos para pago</p>
          {BANCARIOS.map(control)}
          {!id && (
            <label className="etiqueta-campo sm:col-span-3">
              Certificación bancaria
              <input type="file" accept="application/pdf,image/*" className="campo" onChange={(e) => setCert(e.target.files?.[0] ?? null)} />
            </label>
          )}
        </div>
      )}

      <div className="tarjeta flex flex-col gap-4 p-5">
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={v.creado_en_siigo === true || v.creado_en_siigo === "true"} onChange={(e) => poner("creado_en_siigo", e.target.checked)} />
          Creado en Siigo
        </label>
        {tipo === "proveedor" && id && (
          <label className="flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" checked={v.activo !== false && v.activo !== "false"} onChange={(e) => poner("activo", e.target.checked)} />
            Activo (aparece al armar presupuestos y órdenes)
          </label>
        )}
        <label className="etiqueta-campo">
          Notas
          <textarea className="campo min-h-20" value={String(v.notas ?? "")} onChange={(e) => poner("notas", e.target.value)} />
        </label>
      </div>

      <div className="flex justify-end">
        <button className="btn" disabled={guardando || leyendo}>
          {guardando ? <Loader2 className="ico animate-spin" /> : id ? <Save className="ico" /> : <FileUp className="ico" />}
          {id ? "Guardar cambios" : tipo === "proveedor" ? "Crear proveedor" : "Crear cliente"}
        </button>
      </div>
    </form>
  );
}
