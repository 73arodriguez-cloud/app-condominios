# Plan de etapas

Cada etapa termina con algo que Alejandro puede **usar y probar en su celular**. No se pasa a la siguiente etapa sin su visto bueno.

## Etapa 0: Cimientos (1 a 2 sesiones)

- Proyecto Next.js + TypeScript + Tailwind + shadcn/ui.
- PWA: manifest, íconos, service worker y página sin conexión.
- Conexión con Supabase (proyecto de desarrollo), `.env.example` y `.gitignore` (incluye `docs/ejemplos/`).
- Repositorio privado en GitHub y despliegue automático en Vercel.
- Pantalla de inicio de sesión (correo y contraseña) y una pantalla de "Hola" con barra inferior.

**Listo cuando:** Alejandro abre la URL de Vercel en su celular, la instala en la pantalla de inicio, se abre como app (sin la barra del navegador) e inicia sesión.

## Etapa 1: Lo esencial, con un condominio de prueba

1. Esquema base con RLS: condominios, perfiles, membresías, catálogos, periodos, movimientos, comprobantes, secciones, actividades, evidencias y auditoría.
2. Configuración del condominio: logo, color y catálogos precargados desde `docs/CATALOGOS.md`.
3. Usuarios y roles: invitar por correo y asignar rol.
4. Periodos: abrir el mes, con saldo inicial y saldo del banco al cierre.
5. Captura de ingresos y egresos desde el celular, con foto o archivo del comprobante.
6. Detección de duplicados y validaciones de cierre.
7. Bitácora de actividades con secciones, cámara o archivos, pies de foto y orden.
8. Estado de resultados mensual y anual (formato del Excel).
9. PDF de Finanzas y PDF de Actividades con logo; botón "Compartir".

**Listo cuando:** se captura octubre de 2026 completo con los datos de `docs/ejemplos/`, el estado de resultados cuadra con el Excel (saldo final de 721,686.89) y los dos PDF se parecen a los actuales.

## Etapa 2: Ahorro de captura y análisis

1. Importación del estado de cuenta en Excel o CSV, con mapeo por banco, sugerencias y reglas que aprenden.
2. Carga del historial 2026 desde el Excel.
3. Presupuesto anual por cuenta.
4. Tendencias de 12 meses, comparación real contra presupuesto y alertas del 40% según frecuencia.
5. Cola sin conexión para actividades y fotos.

**Listo cuando:** importar el estado de cuenta de un mes toma menos de 10 minutos de revisión y las alertas de octubre coinciden con los casos de `docs/CATALOGOS.md` §4.

## Etapa 3: Colaboración y crecimiento

1. Flujo de revisión del comité: observaciones, respuestas, aprobación y versiones del PDF.
2. Avisos por correo al comité y al administrador.
3. Alta de los otros 2 condominios y selector de condominio.
4. Exportación a Excel y consulta de la auditoría.
5. Paso a producción: proyecto de Supabase de producción y planes de pago (ver LEEME-PRIMERO).
