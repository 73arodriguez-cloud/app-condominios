# Especificación funcional — App de Administración de Condominios

Versión 1.0 · diciembre 2026 · Dueño del producto: Alejandro

## 1. Problema que resuelve

Hoy cada condominio se lleva en un Excel: los movimientos del estado de cuenta se copian a mano, las facturas se guardan en una carpeta de la computadora sin relación con su gasto, las fotos de los trabajos llegan por WhatsApp y el reporte mensual se arma en PowerPoint desde cero. Los ejemplos reales están en `docs/ejemplos/`:

- `Ingresos_Egresos_2026 - excel.xlsx`: hoja "Consolidado" con banco, estado de resultados, detalle de ingresos por concepto y detalle de egresos por cuenta, mes por mes.
- `Detalle de gastos - octubre 2026.pdf`: resumen (saldo inicial, ingresos, total, egresos, saldo final) y una tabla de egresos (fecha, concepto, monto, cuenta).
- `Actividades - octubre 2026.pdf`: reporte de 8 láminas con secciones y fotos.

Problemas detectados en los ejemplos, que la app debe evitar:
- Meses con el total de ingresos capturado pero sin detalle por concepto (octubre), o con montos sin concepto (mayo: 67,785.58).
- Gastos en una cuenta que no corresponde (caja chica en OTROS, honorarios legales en Gastos de oficina).
- Posibles duplicados (dos cargos de Telmex de $798 el 23/10).

## 2. Usuarios

- Hoy son 3 condominios, con 20 a 80 movimientos de egreso al mes cada uno. Cada condominio es un **espacio independiente**, con su logo, catálogos, presupuesto, usuarios y reportes.
- Una persona puede pertenecer a varios condominios con roles distintos. Alejandro es `administrador` en todos.

## 3. Roles y permisos

| Acción | Administrador | Capturista | Actividades | Comité |
|---|:-:|:-:|:-:|:-:|
| Configurar condominio (logo, catálogos, presupuesto, usuarios) | ✅ | ❌ | ❌ | ❌ |
| Registrar, editar o importar ingresos y egresos | ✅ | ✅ | ❌ | ❌ |
| Adjuntar facturas o recibos | ✅ | ✅ | ❌ | ❌ |
| Ver montos y movimientos | ✅ | ✅ | ❌ | ✅ (solo meses publicados) |
| Crear actividades con fotos y documentos | ✅ | ✅ | ✅ | ❌ |
| Ver la bitácora de actividades | ✅ | ✅ | ✅ (solo las suyas y las publicadas) | ✅ (solo las publicadas) |
| Ver análisis, tendencias y alertas | ✅ | ❌ | ❌ | ❌ |
| Enviar el reporte a revisión del comité | ✅ | ❌ | ❌ | ❌ |
| Dejar observaciones en el reporte | ✅ | ❌ | ❌ | ✅ |
| Aprobar, cerrar y reabrir mes; descargar el PDF final | ✅ | ❌ | ❌ | ✅ (solo descarga) |

Todos los permisos se aplican con RLS en la base de datos.

## 4. Módulos

### 4.1 Condominio (configuración)
- Nombre, logo (PNG o JPG), color principal (para el PDF y el encabezado), umbral de alerta (40% por defecto), mes y año de inicio.
- Catálogo de **conceptos de ingreso** y **cuentas de egreso**: editable, con orden; las cuentas se desactivan en lugar de borrarse. Cada cuenta de egreso tiene una **frecuencia**: `mensual`, `bimestral` o `eventual`.
- Gestión de usuarios: invitar por correo y asignar rol.

### 4.2 Periodos (meses)
- Un periodo por mes y condominio. Estados: `abierto` → `en_revision` (enviado al comité) → `cerrado` (aprobado y publicado).
- El saldo inicial se toma del saldo final del mes anterior; solo el primer mes se captura a mano.
- Se captura el **saldo del estado de cuenta al cierre** para conciliar.
- **Validaciones para enviar a revisión:**
  1. No hay movimientos sin clasificar.
  2. Saldo calculado = saldo del estado de cuenta (diferencia $0.00).
  3. Advertencia, no bloqueo: egresos sin comprobante (se pide una justificación breve).
  4. Advertencia: posibles duplicados sin revisar.
- Un mes cerrado no se edita. Solo el administrador lo puede reabrir, indicando un motivo que queda en la auditoría.

### 4.3 Movimientos (ingresos y egresos)
- Campos: fecha, tipo (ingreso o egreso), concepto o descripción, monto (> 0), cuenta o concepto del catálogo, unidad o casa (opcional, ej. "C168", "V129"), proveedor (opcional), referencia bancaria (opcional), notas, origen (`manual` o `importado`).
- Egresos: adjuntar **uno o más comprobantes** (foto de cámara, imagen, PDF o XML de CFDI). Tipos: factura, recibo, otro.
- Alta rápida desde el celular: monto → cuenta (las más usadas primero) → foto del comprobante → guardar.
- **Detección de duplicados:** misma fecha y mismo monto, y concepto parecido → marcar para revisión ("Es correcto" / "Eliminar").

### 4.4 Importación del estado de cuenta (Etapa 2)
- Subir el archivo **Excel o CSV** del banco. La primera vez, el usuario indica qué columna es la fecha, la descripción, el cargo, el abono y la referencia; ese **mapeo se guarda por banco**.
- Los abonos se convierten en ingresos y los cargos en egresos.
- **Sugerencia de clasificación**, en este orden:
  1. Reglas guardadas (texto contiene → cuenta).
  2. Historial: cómo se clasificó antes un concepto parecido.
  3. Sin sugerencia: queda "sin clasificar".
- Pantalla de revisión en tarjetas: el capturista confirma o corrige. Cada corrección puede guardarse como regla nueva ("Siempre que diga TELMEX → Gastos de oficina").
- Se detecta el número de casa en el concepto cuando aparezca (patrones configurables, ej. letra + números).
- No se importan movimientos ya existentes (huella: fecha + monto + referencia o descripción).

### 4.5 Bitácora de actividades
- Campos: fecha, **sección**, título, descripción, evidencias (fotos y documentos, con pie de foto y orden), monto informativo opcional y egreso relacionado opcional (este último solo lo ven los roles con acceso a dinero).
- Secciones por defecto, editables por condominio: ver `docs/CATALOGOS.md` §3.
- Desde el celular se toma la foto en el momento o se eligen archivos existentes. **Las dos opciones siempre están disponibles.**
- Estado: `borrador` → `lista para reporte`.
- Etapa 2: cola sin conexión (si no hay señal, la actividad y sus fotos se guardan en el dispositivo y se suben al recuperar la conexión).

### 4.6 Presupuesto e historial (Etapa 2)
- Presupuesto anual por cuenta de egreso, repartido por mes (por defecto, anual ÷ 12; editable mes a mes).
- Carga del **historial** mensual por cuenta desde el Excel actual (hoja Consolidado), para tener promedios desde el primer día.

### 4.7 Análisis y alertas (solo administrador)
- **Estado de resultados**: mensual y acumulado del año, con el formato del Excel (saldo inicial, ingresos por concepto, total de ingresos, egresos por cuenta, total de egresos y saldo final).
- **Tendencias**: ingresos contra egresos de los últimos 12 meses (líneas o barras) y evolución de cada cuenta.
- **Real contra presupuesto**: por cuenta, del mes y acumulado, con semáforo.
- **Alerta de desviación (umbral configurable, 40% por defecto):**
  - `mensual`: gasto del mes > promedio mensual de los últimos 12 meses × 1.4.
  - `bimestral`: gasto del bimestre > promedio de los bimestres anteriores × 1.4. Los meses sin cargo no cuentan como $0.
  - `eventual`: no se compara contra el promedio; solo se alerta si el acumulado del año supera el presupuesto anual.
  - Además, para todas las cuentas: alerta si el acumulado del año supera el presupuesto acumulado a ese mes en más del umbral.
  - Cada alerta muestra la cuenta, el monto, la referencia, el % de desviación y un enlace a los movimientos.
- Las alertas se ven en un panel de inicio para el administrador y como insignia en la navegación.

### 4.8 Reporte mensual y PDF
- Se genera a partir del periodo y tiene dos partes, que se descargan juntas o por separado (hoy son dos PDF):
  1. **Finanzas**: portada con logo, nombre del condominio y mes; resumen (saldo inicial, ingresos, total, egresos y saldo final); ingresos por concepto; tabla de egresos (fecha, concepto, monto y cuenta), igual que en "Detalle de gastos"; gráfica de tendencia de 12 meses.
  2. **Actividades**: una o más páginas por sección, con título, descripción y fotos en cuadrícula, y página de cierre ("Gracias").
- Formato horizontal 16:9 para las actividades (como el PowerPoint actual) y carta vertical para las finanzas.
- Peso objetivo menor a 10 MB para compartir por WhatsApp (fotos comprimidas).
- **Flujo:** el administrador envía a revisión → el comité recibe aviso (correo en Etapa 3) → el comité deja **observaciones** ligadas a una sección o a un movimiento → el administrador responde o corrige → marca cada observación como atendida → aprueba → se genera el PDF final, que se guarda en Storage → botón "Compartir" (Web Share API en el celular, para mandarlo directo a WhatsApp).
- Todas las versiones del PDF quedan guardadas.

## 5. Modelo de datos (propuesta inicial)

```
condominios(id, nombre, logo_path, color, umbral_alerta numeric default 0.40, creado_en)
perfiles(id = auth.users.id, nombre, telefono)
membresias(user_id, condominio_id, rol enum[administrador,capturista,actividades,comite], activo)
conceptos_ingreso(id, condominio_id, nombre, orden, activo)
cuentas_egreso(id, condominio_id, nombre, frecuencia enum[mensual,bimestral,eventual], orden, activo)
periodos(id, condominio_id, anio, mes, saldo_inicial, saldo_banco_cierre, estado enum[abierto,en_revision,cerrado], cerrado_por, cerrado_en)
movimientos(id, condominio_id, periodo_id, fecha, tipo enum[ingreso,egreso], descripcion, monto numeric(14,2),
            concepto_ingreso_id null, cuenta_egreso_id null, unidad, proveedor, referencia, notas,
            origen enum[manual,importado], importacion_id null, huella, revisado_duplicado bool,
            justificacion_sin_comprobante, creado_por, creado_en, actualizado_en)
comprobantes(id, movimiento_id, condominio_id, storage_path, tipo enum[factura,recibo,otro], nombre_archivo, subido_por)
importaciones(id, condominio_id, archivo_path, banco, filas_total, filas_nuevas, creado_por, creado_en)
mapeos_banco(id, condominio_id, banco, mapeo jsonb)
reglas_clasificacion(id, condominio_id, patron, tipo, concepto_ingreso_id, cuenta_egreso_id, prioridad)
presupuestos(id, condominio_id, anio, mes, cuenta_egreso_id, monto)
historico_mensual(id, condominio_id, anio, mes, tipo, concepto_ingreso_id, cuenta_egreso_id, monto)
secciones_actividad(id, condominio_id, nombre, orden, activo)
actividades(id, condominio_id, periodo_id, fecha, seccion_id, titulo, descripcion, monto_informativo,
            movimiento_id null, estado enum[borrador,lista], creado_por)
evidencias(id, actividad_id, condominio_id, storage_path, tipo enum[foto,documento], pie, orden)
reportes(id, condominio_id, periodo_id, version, estado enum[borrador,en_revision,aprobado], pdf_finanzas_path, pdf_actividades_path, aprobado_por, aprobado_en)
observaciones(id, reporte_id, condominio_id, autor_id, seccion, movimiento_id null, texto, estado enum[abierta,atendida], respuesta, creado_en)
auditoria(id, condominio_id, usuario_id, tabla, registro_id, accion, antes jsonb, despues jsonb, motivo, creado_en)
```

Vistas o funciones SQL: `estado_resultados(condominio, anio)`, `promedios_por_cuenta(condominio, hasta_mes)`, `alertas(condominio, periodo)`.

## 6. Requisitos no funcionales

- PWA instalable, móvil primero (ver CLAUDE.md, Regla #1).
- Funciona en Chrome para Android, Safari para iOS y navegadores de escritorio actuales.
- Carga inicial en celular con 4G: menos de 3 s.
- Accesibilidad: contraste AA y textos de al menos 16 px en los campos (evita el zoom automático en iOS).
- Respaldos: los automáticos de Supabase y una exportación a Excel por periodo y por año, a cargo del administrador.
- Idioma: español (México). Moneda: MXN. Zona horaria: America/Mexico_City.

## 7. Fuera de alcance

- Morosidad y cobranza (se lleva en otra aplicación; en el reporte solo se adjunta su resumen como evidencia de la sección "Recuperación de cartera vencida").
- Fondos apartados o retenciones.
- Facturación electrónica (emitir CFDI).
- Portal para condóminos (reciben el PDF por WhatsApp).
