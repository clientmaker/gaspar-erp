# Estado del MVP

Rama claude/mvp-base. Compila, las 7 pruebas de cálculo pasan y las 7 de permisos sobre la base de datos también (`npm test`, `scripts/probar-db.sh`). Todavía no corre contra Supabase, Vercel ni OpenAI reales.

## Qué hace

* Propuesta nueva: el comercial sube el PDF o la imagen de la propuesta, la IA arma la ficha del proyecto y entrevista al comercial por lo que falta. Con la ficha completa se crea el proyecto en estado "Propuesta presentada".
* Proyecto: datos, cambio de estado (el controller aprueba y cierra), código y centro de costo de Siigo, presupuesto por partidas con costo, precio, proveedor y categoría, y el resumen con valor a facturar, gestión, IVA, costo, ingreso neto y rentabilidad presupuestada y real. Las fórmulas son las del Excel de Gaspar y se probaron con el presupuesto de Acme.
* Costos reales: facturas de proveedor que registra contabilidad o el controller, y legalizaciones desde el celular (foto del soporte, la IA prellena, la persona revisa y envía). El controller aprueba o rechaza con motivo.
* Siigo: archivo de comprobantes contables con las 27 columnas de la plantilla que envió Alex, débito a la cuenta de costo de la categoría con el centro de costo del proyecto y crédito a la contrapartida del tipo de gasto. Antes de exportar muestra qué costos quedan por fuera y por qué.
* Tablero de la mañana: cada noche el agente revisa los proyectos activos, arma las alertas (entrevistas abandonadas, propuestas sin respuesta, eventos próximos, cierres atrasados, sobrecostos, margen bajo, legalizaciones sin revisar), escribe un resumen para Alex y se lo envía por correo.
* Configuración contable y usuarios con 5 roles: administrador, controller, comercial, producción en campo y contabilidad.

## Pendiente de validar con Gaspar

* Campos indispensables de la ficha del proyecto (con Alex).
* Cuenta de costo por categoría de proveedor, cuentas de contrapartida e impuestos; hoy el valor va bruto (con contabilidad).
* Cómo se relaciona el código del proyecto (105-08-2026) con el centro de costo de Siigo (2026-54).
* Si Siigo importa también órdenes de compra y facturas de proveedor.

## Siguiente etapa

* Cotizaciones de proveedores adjuntas por partida y precio a partir del margen deseado.
* CRM de NewBizz completo.
* Anticipos.
* Carga de los proyectos activos desde el Excel de Gaspar, directo a la base de datos, cuando lo envíen.
