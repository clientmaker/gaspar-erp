import { conSesion, json } from "@/lib/api";
import { estadoGasparin } from "@/lib/gasparin/servidor";

export const GET = () => conSesion(async (u) => json(await estadoGasparin(u)));
