# Manual de operación del proyecto

Para Alejandro. Explica cómo trabajar con tu equipo de Claude Code sin saber programar.

## 1. Cómo está organizado tu equipo

Tú hablas **solo con el director** (la conversación principal de Claude Code). El director entiende lo que pides, te propone un plan, reparte el trabajo entre los especialistas, revisa lo que entregan y te explica el resultado.

| Especialista | Qué hace por ti |
|---|---|
| Arquitecto de datos y seguridad | Diseña dónde se guarda la información y quién puede ver cada cosa |
| Especialista en finanzas | Hace que todas las sumas, saldos y alertas cuadren al centavo |
| Desarrollador móvil | Construye las pantallas que usas en el celular |
| Especialista en reportes PDF | Arma los PDF que mandas al comité |
| Auditor de seguridad | Inspecciona todo lo anterior; no construye, solo revisa |
| Probador | Usa la app como tú y te deja la guía de prueba |
| Ingeniero de despliegue | Pone la app en internet y te guía en GitHub, Supabase y Vercel |

## 2. Tus cuatro comandos

Escríbelos al inicio de tu mensaje en Claude Code. Al escribir `/` aparece la lista.

| Comando | Cuándo usarlo | Ejemplo |
|---|---|---|
| `/estado-del-proyecto` | Al abrir una conversación nueva, o para saber "¿cómo vamos?" | `/estado-del-proyecto` |
| `/nueva-tarea` | Para pedir cualquier cosa: una etapa, un cambio, una corrección | `/nueva-tarea Quiero que al capturar un gasto aparezcan primero las cuentas que más uso` |
| `/control-calidad` | Si quieres que se revise todo antes de dar algo por bueno (el director lo hace solo, pero puedes pedirlo) | `/control-calidad captura de egresos` |
| `/cerrar-sesion` | Antes de terminar el día o de usar `/clear` | `/cerrar-sesion` |

También puedes escribir normal, sin comando. El comando solo asegura que se siga el procedimiento completo.

## 3. El ciclo de trabajo

1. **Pides** con `/nueva-tarea` y tus palabras. Di qué quieres lograr, no cómo programarlo.
2. **El director te propone un plan** en 3 a 5 viñetas y te pregunta si sigue. Respondes "sí" o lo que quieras cambiar.
3. **El equipo trabaja.** Verás que llama a los especialistas; no necesitas hacer nada.
4. **Control de calidad.** Antes de decirte "listo", se revisan cálculos, seguridad y la vista en celular.
5. **Te entrega** qué quedó y cómo probarlo: primero en tu celular, luego en la computadora.
6. **Pruebas tú** y dices qué no te gustó o qué falta.
7. **Se anota todo** en la bitácora con `/cerrar-sesion`.

## 4. Cómo retomar otro día sin empezar de cero

Todo lo importante queda escrito en archivos del proyecto, no en la memoria de la conversación:

| Archivo | Qué guarda |
|---|---|
| `docs/BITACORA.md` | Qué se hizo cada día y cuál es el siguiente paso |
| `docs/PENDIENTES.md` | Preguntas que te esperan y trabajo que quedó fuera |
| `docs/DECISIONES.md` | Lo que ya se decidió y por qué |
| `CLAUDE.md` | Las reglas permanentes; Claude lo lee solo al empezar |

Para continuar: abre una conversación nueva y escribe `/estado-del-proyecto`.

## 5. Reglas que todos respetan

- **Primero el celular.** Nada se da por terminado sin revisarse en tamaño de celular.
- **Cada condominio es independiente.** Nadie de un condominio puede ver otro.
- **El rol "actividades" nunca ve dinero**, ni por error.
- **El dinero cuadra al centavo** y se comprueba con tus números reales de octubre (saldo final $721,686.89).
- **Tus datos reales** (`docs/ejemplos/`) nunca se suben a internet.
- **Producción** (la versión que usan tus clientes) no se toca sin que tú lo confirmes en el chat.
- **Nada de morosidad, cobranza ni fondos apartados**: ya decidiste que eso va en otra aplicación.
- **No se agregan herramientas nuevas** sin explicarte para qué sirven y pedirte permiso.

## 6. Controles de calidad (lo que se revisa antes de decirte "listo")

1. Que el programa no tenga errores al construirse.
2. Que los cálculos de dinero pasen sus pruebas con tus casos reales.
3. Que el auditor no encuentre fugas de información (si se tocó algo de datos o seguridad).
4. Que se vea y se use bien en celular y computadora.
5. Que la bitácora, los pendientes y las decisiones estén al día.

Si algo falla, el director te dice "Todavía no: falta X" en lugar de "listo".

## 7. Tu seguridad

- **Nunca pegues contraseñas ni llaves en el chat.** Cuando haga falta una llave, te dirán en qué archivo pegarla. Claude tiene bloqueado leer ese archivo.
- Si Claude te pide confirmar algo sobre **producción**, léelo con calma antes de decir que sí.
- Las llaves de prueba y las de producción son distintas; no las mezcles.

## 8. Si algo no sale bien

- Escribe qué hiciste y qué viste: "Toqué Guardar y salió un mensaje rojo que dice ...". Si puedes, agrega una captura de pantalla.
- Si no entiendes una explicación: "No entendí, explícamelo como si nunca hubiera usado una computadora para programar."
- Si la conversación se vuelve muy larga o confusa: `/cerrar-sesion`, luego `/clear`, y después `/estado-del-proyecto`.

## 9. Dónde está cada cosa (por si te da curiosidad)

```
app-condominios/
├── CLAUDE.md                 reglas permanentes del proyecto
├── LEEME-PRIMERO.md          guía de arranque
├── .claude/
│   ├── agents/               los 7 especialistas
│   ├── skills/               lo que aprendió cada uno y tus comandos
│   └── settings.json         permisos de seguridad del proyecto
└── docs/
    ├── MANUAL-DE-OPERACION.md  este manual
    ├── ESPECIFICACION.md       qué hace la app
    ├── CATALOGOS.md            cuentas, conceptos y casos de prueba
    ├── PLAN-DE-ETAPAS.md       qué se construye en cada etapa
    ├── PROMPTS.md              mensajes sugeridos por etapa
    ├── BITACORA.md             qué se hizo y qué sigue
    ├── DECISIONES.md           lo que ya se decidió
    ├── PENDIENTES.md           lo que te espera
    ├── equipo/COLABORACION.md  cómo trabaja el equipo entre sí
    └── ejemplos/               tus archivos reales (nunca se suben)
```
