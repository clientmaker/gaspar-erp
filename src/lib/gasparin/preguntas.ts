// Preguntas que Gasparín hace por su cuenta en cada pantalla durante la etapa de validación.
// Se hace una sola vez por pantalla y por persona, cuando ya lleva un rato en ella.
export type Pregunta = { clave: string; ruta: RegExp; texto: string };

export const PREGUNTAS: Pregunta[] = [
  { clave: "nueva-propuesta", ruta: /^\/panel\/proyectos\/nueva/, texto: "¿Cómo te parece armar la propuesta subiendo el PDF o el Excel? ¿Le faltó algo a lo que armó la IA?" },
  { clave: "proyecto", ruta: /^\/panel\/proyectos\/[^/]+$/, texto: "Esta es la ficha de un proyecto. ¿Tiene lo que necesitas para seguirlo? ¿Qué le quitarías o le agregarías?" },
  { clave: "proyectos", ruta: /^\/panel\/proyectos\/?$/, texto: "¿Te sirve ver los proyectos así? ¿Qué te gustaría encontrar primero en esta lista?" },
  { clave: "tablero", ruta: /^\/panel\/?$/, texto: "¿Este tablero te dice lo que quieres saber al llegar en la mañana? ¿Qué le falta?" },
  { clave: "indicadores", ruta: /^\/panel\/indicadores/, texto: "¿Estos indicadores son los que miran los socios? ¿Cuál falta o cuál sobra?" },
  { clave: "trafico", ruta: /^\/panel\/trafico/, texto: "El tráfico está en una primera versión. ¿Se parece a como lo llevan hoy? ¿Qué columna o vista te hace falta?" },
  { clave: "cierre-mes", ruta: /^\/panel\/costos\/cierre-mensual/, texto: "¿Este cierre del mes se parece a lo que hacen el 28? ¿Qué le cambiarías?" },
  { clave: "conciliacion", ruta: /^\/panel\/costos\/conciliacion/, texto: "¿La conciliación con contabilidad te ahorraría trabajo así? ¿Qué reporte usan hoy para cruzar?" },
  { clave: "costos", ruta: /^\/panel\/costos\/?$/, texto: "¿Cómo te parece revisar las legalizaciones aquí? ¿Así lo harían en Gaspar o le falta algo?" },
  { clave: "cartera", ruta: /^\/panel\/cartera/, texto: "¿Te sirve ver la cartera y lo que hay por facturar así? ¿Qué te gustaría ver?" },
  { clave: "anticipos", ruta: /^\/panel\/anticipos/, texto: "¿El flujo de anticipos se parece al formulario que usan hoy? ¿Qué cambiarías?" },
  { clave: "legalizar", ruta: /^\/panel\/legalizar/, texto: "¿Te parece fácil legalizar un gasto así? ¿Qué dato le falta?" },
  { clave: "horas", ruta: /^\/panel\/horas/, texto: "¿Registrar las horas así le funcionaría al equipo? ¿Cada cuánto crees que lo harían?" },
  { clave: "clientes", ruta: /^\/panel\/clientes/, texto: "¿La ficha de clientes tiene lo que necesitan? ¿Qué le agregarías?" },
  { clave: "proveedores", ruta: /^\/panel\/proveedores/, texto: "¿La ficha de proveedores tiene lo que necesitan? ¿Qué le agregarías?" },
  { clave: "sistema", ruta: /^\/panel\/sistema/, texto: "¿Estas reglas y márgenes son los que usa Gaspar? ¿Cuál cambiarías?" },
];

export const preguntaPara = (ruta: string) => PREGUNTAS.find((p) => p.ruta.test(ruta.split("?")[0]));
