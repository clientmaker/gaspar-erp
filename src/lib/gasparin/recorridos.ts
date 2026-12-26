// Recorridos de Gasparín: la presentación inicial del sistema y, más adelante, una por cada función nueva.
// Puro (sin servidor) para que lo usen la API y el panel.

export type Paso = {
  titulo: string;
  texto: string;
  // Ruta a la que lleva el paso. "proyecto:ejemplo" se resuelve con un proyecto en ejecución.
  ruta?: string;
  // Qué iluminar: "texto:Algo" busca un título, botón o enlace con ese texto; "sel:css" usa un selector.
  resaltar?: string;
  // Texto corto que aparece junto al elemento iluminado.
  senal?: string;
  // Pregunta de feedback opcional al final del paso.
  pregunta?: string;
  // Permiso del rol que hace falta para ver el paso (nombre del permiso en lib/supabase/server).
  permiso?: string;
};

export type Recorrido = { id: string; nombre: string; publicado: string; pasos: Paso[] };

export const PRESENTACION: Recorrido = {
  id: "presentacion",
  nombre: "Presentación del sistema",
  publicado: "2026-12-19",
  pasos: [
    {
      titulo: "Hola, soy Gasparín",
      texto:
        "Te voy a mostrar el sistema pantalla por pantalla, en unos 15 minutos. En cualquier momento me puedes preguntar algo, pedirme que te lleve a otra parte o dejar un comentario. Los clientes y proyectos que vas a ver dicen \"prueba\": son datos de ejemplo para que veas todo funcionando.",
    },
    {
      titulo: "El tablero de la mañana",
      ruta: "/panel",
      resaltar: "texto:Por gestionar",
      senal: "Lo que pide atención hoy",
      permiso: "verTablero",
      texto:
        "Cada noche reviso los proyectos activos y dejo aquí lo que pide atención: propuestas sin respuesta, eventos próximos, cierres atrasados, sobrecostos, margen bajo y legalizaciones sin revisar. El resumen también llega por correo.",
    },
    {
      titulo: "Proyectos",
      ruta: "/panel/proyectos",
      resaltar: "sel:a[href=\"/panel/proyectos/nueva\"]",
      senal: "Aquí nace un proyecto",
      texto:
        "Aquí viven todos los proyectos, desde la propuesta hasta el cierre. Un proyecto nace con la propuesta que se le presentó al cliente.",
    },
    {
      titulo: "Nueva propuesta",
      ruta: "/panel/proyectos/nueva",
      resaltar: "texto:Nueva propuesta",
      permiso: "crearPropuesta",
      texto:
        "Subes la propuesta en PDF o el Excel del presupuesto. La IA arma la ficha del proyecto y las partidas, y te entrevista por lo que no venía en el documento: fechas, condiciones de pago, anticipo. Con el Excel de Acme sacó las 37 partidas iguales al original.",
    },
    {
      titulo: "La ficha del proyecto",
      ruta: "proyecto:ejemplo",
      resaltar: "texto:Ficha del proyecto",
      texto:
        "Este es un proyecto de ejemplo en ejecución. Arriba ves el valor a facturar, el costo presupuestado, el costo real y la rentabilidad, que se actualizan solos con cada costo aprobado. La barra muestra en qué etapa va: propuesta, producción, por cerrar y cerrado.",
    },
    {
      titulo: "Presupuesto",
      ruta: "proyecto:ejemplo?tab=presupuesto",
      resaltar: "sel:a[href=\"?tab=presupuesto\"]",
      texto:
        "El presupuesto va por partidas y secciones, como el Excel de Gaspar, con la gestión y la financiación. Si el margen queda por debajo de 26 % o por encima de 35 %, el sistema pide validarlo, y el socio líder del cliente aprueba la propuesta antes de enviarla.",
      pregunta: "¿El presupuesto se parece a como lo arman hoy? ¿Qué le falta?",
    },
    {
      titulo: "Órdenes de compra",
      ruta: "proyecto:ejemplo?tab=ordenes",
      resaltar: "sel:a[href=\"?tab=ordenes\"]",
      texto:
        "Las órdenes de compra salen del presupuesto, una por proveedor. Después se cruzan con las facturas que llegan, y lo que falta por facturar queda como saldo para provisionar o liberar al cierre.",
    },
    {
      titulo: "Costos reales",
      ruta: "proyecto:ejemplo?tab=costos",
      resaltar: "sel:a[href=\"?tab=costos\"]",
      texto:
        "Aquí llega todo lo que se gasta en el proyecto: facturas de proveedores, legalizaciones del equipo, compras con tarjeta y caja menor. Cada costo se compara con su partida; si se pasa de la tolerancia, lo tiene que aprobar el socio líder.",
    },
    {
      titulo: "Facturación",
      ruta: "proyecto:ejemplo?tab=facturacion",
      resaltar: "sel:a[href=\"?tab=facturacion\"]",
      texto:
        "La facturación al cliente: anticipos, solicitudes a contabilidad, facturas emitidas y pagos. Con eso sale el estado de resultados del proyecto, con la comisión por referencia si el proyecto la lleva.",
    },
    {
      titulo: "Cierre del proyecto",
      ruta: "proyecto:ejemplo?tab=cierre",
      resaltar: "texto:Antes de cerrar",
      senal: "Lo que falta para cerrar",
      texto:
        "El cierre sigue el calendario de Gaspar: saldos de órdenes por provisionar o liberar, verificación con contabilidad (órdenes recibidas, provisiones cruzadas y pantallazo), aprobaciones del ejecutivo de cuenta y de Controlling, y el resultado final. El sistema dice qué falta antes de dejar cerrar.",
      pregunta: "¿Así es como cierran hoy un proyecto? ¿Qué cambiarías?",
    },
    {
      titulo: "Costos",
      ruta: "/panel/costos",
      resaltar: "texto:Legalizaciones por revisar",
      permiso: "revisarCostos",
      texto:
        "Controlling revisa aquí las legalizaciones de todo el equipo: la IA ya leyó el soporte y llenó proveedor, NIT, fecha y valor. Lo aprobado se exporta al sistema contable en el formato de comprobantes que usa contabilidad, con el centro de costo de cada proyecto.",
    },
    {
      titulo: "Cierre del mes",
      ruta: "/panel/costos/cierre-mensual",
      resaltar: "texto:Enviar a contabilidad",
      permiso: "aprobarProyecto",
      texto:
        "El día 28: por cada proyecto en ejecución, el sistema calcula cuánto ingreso provisionar o diferir y cuánto de anticipos reclasificar, para que la utilidad quede en cero en contabilidad mientras el proyecto está abierto. Se envía a contabilidad con un Excel.",
    },
    {
      titulo: "Conciliación con contabilidad",
      ruta: "/panel/costos/conciliacion",
      permiso: "revisarCostos",
      texto:
        "Subes el reporte por centro de costo del sistema contable y el sistema lo compara con lo facturado y los costos aprobados de cada proyecto. Muestra dónde no cuadra.",
      pregunta: "¿Qué reporte sacan hoy de contabilidad para revisar los proyectos?",
    },
    {
      titulo: "Cartera",
      ruta: "/panel/cartera",
      resaltar: "texto:Cartera por cliente y antigüedad",
      permiso: "solicitarFactura",
      texto: "Lo que deben los clientes, por antigüedad, y las facturas que el equipo pidió emitir y contabilidad tiene pendientes.",
    },
    {
      titulo: "Anticipos",
      ruta: "/panel/anticipos",
      resaltar: "texto:Solicitar anticipo",
      texto:
        "Los anticipos del equipo con los cuatro tipos del formulario de Gaspar. Controlling valida y aprueba quien la persona eligió. Después la persona legaliza los gastos contra el anticipo y se cierra el saldo.",
    },
    {
      titulo: "Legalizar un gasto",
      ruta: "/panel/legalizar",
      resaltar: "texto:Adjuntar archivo",
      permiso: "legalizar",
      texto:
        "Desde el celular o el computador: una foto de la factura y la IA llena los datos; la persona revisa y envía. Si fue con tarjeta, queda de quién es la tarjeta y quién autorizó la compra.",
    },
    {
      titulo: "Tráfico",
      ruta: "/panel/trafico",
      resaltar: "texto:Para esta semana",
      permiso: "verTrafico",
      texto:
        "Las tareas y entregas de cada proyecto, con responsable, fecha y estado. Es la base de la reunión semanal de tráfico: se ve qué está vencido, qué sale esta semana y qué está bloqueado, por proyecto o por persona.",
    },
    {
      titulo: "Horas del equipo",
      ruta: "/panel/horas",
      texto:
        "Cada persona registra sus horas por proyecto. Con el costo por hora, el sistema muestra cuánto costó el equipo en cada proyecto, aparte del margen.",
    },
    {
      titulo: "Clientes y proveedores",
      ruta: "/panel/clientes",
      permiso: "verTerceros",
      texto:
        "Los clientes y proveedores se crean subiendo el RUT; la IA lo lee. Cada cliente tiene su socio líder, contactos, documentos y su análisis: ventas, utilidad, NPS y horas.",
    },
    {
      titulo: "Indicadores para socios",
      ruta: "/panel/indicadores",
      resaltar: "texto:Embudo por ejecutivo de cuenta",
      permiso: "verIndicadores",
      texto:
        "La vista de los socios: utilidad bruta, tasa de cierre, NPS, cartera, ventas por mes, lo que debe entrar a caja, el embudo por ejecutivo de cuenta y los clientes que más venden.",
      pregunta: "¿Qué indicador te gustaría ver aquí que no está?",
    },
    {
      titulo: "Configuración",
      ruta: "/panel/sistema",
      permiso: "configurarSistema",
      texto:
        "Los márgenes (26 % mínimo y 35 % para validar), la tolerancia de sobrecosto, las alertas y el resto de reglas del sistema se ajustan aquí, sin tocar el código.",
    },
    {
      titulo: "Eso es todo por ahora",
      texto:
        "Ya viste el sistema completo. Lo que sigue en construcción es el CRM con el embudo de ventas y el costeo desde la oportunidad con las cotizaciones de los proveedores. Me puedes llamar cuando quieras desde este panel y repetir la presentación desde el menú de arriba.",
      pregunta: "¿Qué es lo primero que cambiarías o lo que más falta para usarlo en un proyecto real?",
    },
  ],
};

// Recorridos de funciones nuevas: se ofrecen a quien ya terminó la presentación antes de su fecha.
export const NOVEDADES: Recorrido[] = [];

export const RECORRIDOS: Record<string, Recorrido> = Object.fromEntries([PRESENTACION, ...NOVEDADES].map((r) => [r.id, r]));
