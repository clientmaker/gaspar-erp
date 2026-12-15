# Plan del sistema completo (noche del 15 de diciembre de 2026)

Orden de construcción; cada módulo se publica por separado (migración en local y en producción, pruebas, build, axe, deploy).

| # | Módulo | Estado |
|---|---|---|
| 1 | Proveedores con lectura del RUT, documentos y categorías; OC, cotizaciones y costos amarrados al proveedor | publicado |
| 2 | Clientes con RUT, contactos, documentos con renovación; análisis por cliente (pareto, utilidad, NPS, horas) | publicado (horas y NPS se llenan con los módulos 5 y 7) |
| 3 | Ingresos del proyecto: facturas al cliente, anticipos, cartera; P&G del proyecto | publicado |
| 4 | Cierre del proyecto: acta, provisionar o liberar saldos de OC, utilidad final, aprobaciones | publicado |
| 5 | Horas del equipo con costo por hora (costo de equipo aparte del margen) | publicado (el costo por hora de cada persona se define en Usuarios; pendiente que Gaspar lo entregue) |
| 6 | Anticipos y reembolsos a empleados con aprobación y legalización contra el anticipo | publicado |
| 7 | NPS al cierre con enlace público para el contacto del cliente | publicado (envío automático apagado por defecto; se enciende en Configuración del sistema) |
| 8 | Resultados del evento (manual, CSV, API) e informe del proyecto en PDF | publicado |
| 9 | Embudo comercial | publicado |
| 10 | Tablero de socios | publicado |
| 11 | Conciliación con Siigo por centro de costo | publicado (falta probar con un reporte real de Gaspar) |

Pendientes con Gaspar (no inventar): margen mínimo, si los salarios entran al costeo, formato del reporte de Siigo, si Siigo importa órdenes de compra, NIT y dirección de Gaspar, condiciones de la OC.
