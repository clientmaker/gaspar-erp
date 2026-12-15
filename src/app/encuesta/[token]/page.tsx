import { supabaseAdmin } from "@/lib/supabase/admin";
import Marca from "@/components/marca";
import Formulario from "./formulario";

export const dynamic = "force-dynamic";
export const metadata = { title: "Encuesta de satisfacción · Gaspar", robots: { index: false } };

export default async function Encuesta({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { data: e } = /^[a-f0-9]{20,64}$/.test(token)
    ? await supabaseAdmin().from("encuesta").select("nombre, respondida_en, proyecto(nombre)").eq("token", token).maybeSingle()
    : { data: null };
  const proyecto = (e?.proyecto as unknown as { nombre: string } | null)?.nombre;
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-6 px-5 py-10">
      <div className="vidrio-oscuro self-start rounded-2xl px-4 py-3"><Marca alto={24} /></div>
      {!e ? (
        <section className="tarjeta p-6"><h1 className="titulo text-xl">Este enlace no es válido</h1><p className="mt-2 text-sm text-suave">Revisa que lo hayas copiado completo o escríbenos para enviarte uno nuevo.</p></section>
      ) : e.respondida_en ? (
        <section className="tarjeta p-6"><h1 className="titulo text-xl">¡Gracias por responder!</h1><p className="mt-2 text-sm text-suave">Ya recibimos tus respuestas sobre {proyecto}.</p></section>
      ) : (
        <section className="tarjeta p-6">
          <h1 className="titulo text-2xl leading-tight">{e.nombre ? `${e.nombre.split(" ")[0]}, ¿cómo` : "¿Cómo"} te fue con {proyecto}?</h1>
          <p className="mt-2 text-sm text-suave">Son tres preguntas y toma menos de un minuto. Tus respuestas nos ayudan a hacerlo mejor.</p>
          <Formulario token={token} />
        </section>
      )}
    </main>
  );
}
