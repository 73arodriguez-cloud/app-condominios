import {
  Document,
  G,
  Image as Imagen, // sin alt en PDF; el nombre evita la regla de <img> de ESLint
  Line,
  Page,
  Rect,
  StyleSheet,
  Svg,
  Text,
  View,
} from "@react-pdf/renderer";
import { formatoMXN } from "@/lib/calculos";
import {
  COLORES,
  FUENTE,
  FUENTE_NEGRITA,
  capitalizar,
  formatoCompacto,
  textoPagina,
} from "@/lib/pdf/comun";
import type { DatosFinanzas, MesTendencia, RenglonPdf } from "@/lib/pdf/tipos";

// Reporte financiero en carta vertical (612 × 792 puntos).
// Recibe todo ya calculado (lib/pdf/datos.ts → lib/calculos): aquí no se suma nada.

const MARGEN = 40;
const ANCHO_CONTENIDO = 612 - MARGEN * 2;

const s = StyleSheet.create({
  pagina: {
    fontFamily: FUENTE,
    fontSize: 10,
    color: COLORES.texto,
    paddingTop: 32,
    paddingBottom: 56,
    paddingHorizontal: MARGEN,
  },
  // Portada
  portada: { fontFamily: FUENTE, color: COLORES.texto, flexDirection: "column" },
  franja: { height: 28 },
  portadaCuerpo: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 60,
  },
  portadaLogo: { width: 190, height: 190, objectFit: "contain", marginBottom: 28 },
  portadaNombre: {
    fontFamily: FUENTE_NEGRITA,
    fontSize: 26,
    textAlign: "center",
    lineHeight: 1.25,
  },
  portadaRaya: { width: 90, height: 4, marginTop: 22, marginBottom: 22 },
  portadaTitulo: { fontSize: 18, color: COLORES.suave, textAlign: "center" },
  portadaMes: { fontFamily: FUENTE_NEGRITA, fontSize: 30, marginTop: 8, textAlign: "center" },
  portadaPie: { fontSize: 9, color: COLORES.suave, textAlign: "center", marginBottom: 18 },
  // Encabezado y pie de las páginas interiores
  encabezado: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 8,
    marginBottom: 16,
    borderBottomWidth: 2,
  },
  encabezadoIzq: { flexDirection: "row", alignItems: "center", flexShrink: 1 },
  encabezadoLogo: { width: 30, height: 30, objectFit: "contain", marginRight: 8 },
  encabezadoNombre: { fontFamily: FUENTE_NEGRITA, fontSize: 11 },
  encabezadoSub: { fontSize: 8.5, color: COLORES.suave, marginTop: 1 },
  encabezadoMes: { fontSize: 9, color: COLORES.suave },
  pie: {
    position: "absolute",
    bottom: 24,
    left: MARGEN,
    right: MARGEN,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 8,
    color: COLORES.suave,
    borderTopWidth: 0.5,
    borderTopColor: COLORES.borde,
    paddingTop: 6,
  },
  // Secciones
  tituloSeccion: { fontFamily: FUENTE_NEGRITA, fontSize: 13, marginBottom: 8, marginTop: 4 },
  bloque: { marginBottom: 20 },
  // Tabla de resumen
  resumenFila: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderBottomWidth: 0.5,
    borderBottomColor: COLORES.borde,
  },
  resumenEtiqueta: { fontSize: 11 },
  resumenMonto: { fontSize: 11 },
  resumenFinal: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 9,
    paddingHorizontal: 10,
    marginTop: 4,
    borderRadius: 3,
  },
  resumenFinalTexto: { fontFamily: FUENTE_NEGRITA, fontSize: 13 },
  // Tablas
  filaTabla: {
    flexDirection: "row",
    paddingVertical: 5,
    paddingHorizontal: 6,
    borderBottomWidth: 0.5,
    borderBottomColor: COLORES.borde,
  },
  filaCabecera: {
    flexDirection: "row",
    paddingVertical: 6,
    paddingHorizontal: 6,
  },
  textoCabecera: { fontFamily: FUENTE_NEGRITA, fontSize: 9 },
  filaTotal: {
    flexDirection: "row",
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderTopWidth: 1,
    borderTopColor: COLORES.texto,
    marginTop: 2,
  },
  textoTotal: { fontFamily: FUENTE_NEGRITA, fontSize: 10 },
  colNombre: { flexGrow: 1, flexShrink: 1, paddingRight: 8 },
  colMonto: { width: 100, textAlign: "right" },
  colFecha: { width: 62 },
  colConcepto: { flexGrow: 1, flexShrink: 1, flexBasis: 0, paddingRight: 8 },
  colCuenta: { width: 150, paddingRight: 8 },
  colMontoDetalle: { width: 84, textAlign: "right" },
  textoFila: { fontSize: 9 },
  vacio: { fontSize: 10, color: COLORES.suave, paddingVertical: 8 },
  nota: { fontSize: 8, color: COLORES.suave, marginTop: 6 },
  // Gráfica
  leyenda: { flexDirection: "row", marginTop: 10, justifyContent: "center" },
  leyendaItem: { flexDirection: "row", alignItems: "center", marginHorizontal: 10 },
  leyendaCuadro: { width: 9, height: 9, marginRight: 4 },
  leyendaTexto: { fontSize: 9 },
});

// ------------------------------------------------------------------- piezas

function Encabezado({ datos, subtitulo }: { datos: DatosFinanzas; subtitulo: string }) {
  const { condominio, periodo } = datos;
  return (
    <View fixed style={[s.encabezado, { borderBottomColor: condominio.color }]}>
      <View style={s.encabezadoIzq}>
        {condominio.logo ? <Imagen src={condominio.logo} style={s.encabezadoLogo} /> : null}
        <View>
          <Text style={s.encabezadoNombre}>{condominio.nombre}</Text>
          <Text style={s.encabezadoSub}>{subtitulo}</Text>
        </View>
      </View>
      <Text style={s.encabezadoMes}>{capitalizar(periodo.nombre)}</Text>
    </View>
  );
}

function Pie({ datos }: { datos: DatosFinanzas }) {
  return (
    <View fixed style={s.pie}>
      <Text>
        Reporte financiero · {capitalizar(datos.periodo.nombre)} · Generado el {datos.generadoEn}
      </Text>
      <Text render={textoPagina} />
    </View>
  );
}

function TablaRenglones({
  titulo,
  renglones,
  total,
  etiquetaTotal,
  vacio,
}: {
  titulo: string;
  renglones: RenglonPdf[];
  total: number;
  etiquetaTotal: string;
  vacio: string;
}) {
  return (
    <View style={s.bloque}>
      <Text style={s.tituloSeccion} minPresenceAhead={60}>
        {titulo}
      </Text>
      {renglones.length === 0 ? (
        <Text style={s.vacio}>{vacio}</Text>
      ) : (
        <>
          {renglones.map((r, i) => (
            <View
              key={`${r.nombre}-${i}`}
              wrap={false}
              style={[s.filaTabla, i % 2 === 1 ? { backgroundColor: COLORES.fondoSuave } : {}]}
            >
              <Text style={[s.textoFila, s.colNombre]}>{r.nombre}</Text>
              <Text style={[s.textoFila, s.colMonto]}>{formatoMXN(r.monto)}</Text>
            </View>
          ))}
          <View wrap={false} style={s.filaTotal}>
            <Text style={[s.textoTotal, s.colNombre]}>{etiquetaTotal}</Text>
            <Text style={[s.textoTotal, s.colMonto]}>{formatoMXN(total)}</Text>
          </View>
        </>
      )}
    </View>
  );
}

/** Redondea hacia arriba a un número "bonito" para el eje (1, 2, 2.5, 5 × 10^n). */
function techoBonito(valor: number): number {
  if (valor <= 0) return 100; // $1.00, solo para que el eje no quede en cero
  const potencia = 10 ** Math.floor(Math.log10(valor));
  for (const factor of [1, 2, 2.5, 5, 10]) {
    if (valor <= factor * potencia) return factor * potencia;
  }
  return 10 * potencia;
}

function GraficaTendencia({ meses }: { meses: MesTendencia[] }) {
  const ancho = ANCHO_CONTENIDO;
  const alto = 230;
  const izquierda = 60; // espacio para las etiquetas del eje
  const arriba = 8;
  const abajo = 22; // espacio para los meses
  const anchoArea = ancho - izquierda - 4;
  const altoArea = alto - arriba - abajo;

  // Escala de dibujo (solo para acomodar barras; no es un cálculo de dinero).
  const maximo = techoBonito(Math.max(0, ...meses.map((m) => Math.max(m.ingresos, m.egresos))));
  const anchoGrupo = anchoArea / Math.max(meses.length, 1);
  const anchoBarra = anchoGrupo * 0.32;
  const yDe = (valor: number) => arriba + altoArea - (valor / maximo) * altoArea;
  const lineas = [0, 1, 2, 3, 4];

  return (
    <View wrap={false}>
      <View style={{ position: "relative", width: ancho, height: alto }}>
        <Svg width={ancho} height={alto}>
          {lineas.map((k) => {
            const y = yDe((maximo * k) / 4);
            return (
              <Line
                key={`linea-${k}`}
                x1={izquierda}
                x2={ancho - 4}
                y1={y}
                y2={y}
                stroke={k === 0 ? "#9ca3af" : COLORES.borde}
                strokeWidth={k === 0 ? 1 : 0.5}
              />
            );
          })}
          {meses.map((m, i) => {
            const x = izquierda + i * anchoGrupo + anchoGrupo * 0.16;
            const yIng = yDe(m.ingresos);
            const yEgr = yDe(m.egresos);
            return (
              <G key={`barras-${m.anio}-${m.mes}`}>
                <Rect
                  x={x}
                  y={yIng}
                  width={anchoBarra}
                  height={arriba + altoArea - yIng}
                  fill={COLORES.ingreso}
                />
                <Rect
                  x={x + anchoBarra + 1}
                  y={yEgr}
                  width={anchoBarra}
                  height={arriba + altoArea - yEgr}
                  fill={COLORES.egreso}
                />
              </G>
            );
          })}
        </Svg>
        {lineas.map((k) => (
          <Text
            key={`eje-${k}`}
            style={{
              position: "absolute",
              left: 0,
              width: izquierda - 6,
              top: yDe((maximo * k) / 4) - 4,
              fontSize: 7,
              color: COLORES.suave,
              textAlign: "right",
            }}
          >
            {formatoCompacto((maximo * k) / 4)}
          </Text>
        ))}
        {meses.map((m, i) => (
          <Text
            key={`mes-${m.anio}-${m.mes}`}
            style={{
              position: "absolute",
              left: izquierda + i * anchoGrupo,
              width: anchoGrupo,
              top: arriba + altoArea + 6,
              fontSize: 7,
              textAlign: "center",
              color: m.conDatos ? COLORES.texto : "#9ca3af",
            }}
          >
            {m.etiqueta}
          </Text>
        ))}
      </View>
      <View style={s.leyenda}>
        <View style={s.leyendaItem}>
          <View style={[s.leyendaCuadro, { backgroundColor: COLORES.ingreso }]} />
          <Text style={s.leyendaTexto}>Ingresos</Text>
        </View>
        <View style={s.leyendaItem}>
          <View style={[s.leyendaCuadro, { backgroundColor: COLORES.egreso }]} />
          <Text style={s.leyendaTexto}>Egresos</Text>
        </View>
      </View>
    </View>
  );
}

// ---------------------------------------------------------------- documento

export function DocumentoFinanzas({ datos }: { datos: DatosFinanzas }) {
  const { condominio, periodo, resumen } = datos;
  const mes = capitalizar(periodo.nombre);
  const hayMesesSinDatos = datos.tendencia.some((m) => !m.conDatos);

  return (
    <Document
      title={`Reporte financiero ${mes} - ${condominio.nombre}`}
      author={condominio.nombre}
      subject={`Reporte financiero de ${periodo.nombre}`}
      creator="App de Administración de Condominios"
      producer="App de Administración de Condominios"
      language="es-MX"
    >
      {/* 1. Portada */}
      <Page size="LETTER" style={s.portada}>
        <View style={[s.franja, { backgroundColor: condominio.color }]} />
        <View style={s.portadaCuerpo}>
          {condominio.logo ? <Imagen src={condominio.logo} style={s.portadaLogo} /> : null}
          <Text style={s.portadaNombre}>{condominio.nombre}</Text>
          <View style={[s.portadaRaya, { backgroundColor: condominio.color }]} />
          <Text style={s.portadaTitulo}>Reporte financiero</Text>
          <Text style={s.portadaMes}>{mes}</Text>
        </View>
        <Text style={s.portadaPie}>Generado el {datos.generadoEn}</Text>
        <View style={[s.franja, { backgroundColor: condominio.color }]} />
      </Page>

      {/* 2. Resumen, ingresos por concepto y egresos por cuenta */}
      <Page size="LETTER" style={s.pagina}>
        <Encabezado datos={datos} subtitulo="Resumen del mes" />

        <View style={s.bloque} wrap={false}>
          <Text style={s.tituloSeccion}>Resumen</Text>
          <View style={s.resumenFila}>
            <Text style={s.resumenEtiqueta}>Saldo inicial</Text>
            <Text style={s.resumenMonto}>{formatoMXN(resumen.saldoInicial)}</Text>
          </View>
          <View style={s.resumenFila}>
            <Text style={s.resumenEtiqueta}>Ingresos</Text>
            <Text style={[s.resumenMonto, { color: COLORES.ingreso }]}>
              {formatoMXN(resumen.totalIngresos)}
            </Text>
          </View>
          <View style={s.resumenFila}>
            <Text style={[s.resumenEtiqueta, { fontFamily: FUENTE_NEGRITA }]}>Total</Text>
            <Text style={[s.resumenMonto, { fontFamily: FUENTE_NEGRITA }]}>
              {formatoMXN(resumen.totalDisponible)}
            </Text>
          </View>
          <View style={s.resumenFila}>
            <Text style={s.resumenEtiqueta}>Egresos</Text>
            <Text style={[s.resumenMonto, { color: COLORES.egreso }]}>
              {formatoMXN(resumen.totalEgresos)}
            </Text>
          </View>
          <View style={[s.resumenFinal, { backgroundColor: condominio.color }]}>
            <Text style={[s.resumenFinalTexto, { color: condominio.colorTexto }]}>Saldo final</Text>
            <Text style={[s.resumenFinalTexto, { color: condominio.colorTexto }]}>
              {formatoMXN(resumen.saldoFinal)}
            </Text>
          </View>
        </View>

        <TablaRenglones
          titulo="Ingresos por concepto"
          renglones={datos.ingresos}
          total={resumen.totalIngresos}
          etiquetaTotal="Total de ingresos"
          vacio="No hubo ingresos este mes."
        />

        <TablaRenglones
          titulo="Egresos por cuenta"
          renglones={datos.egresosPorCuenta}
          total={resumen.totalEgresos}
          etiquetaTotal="Total de egresos"
          vacio="No hubo egresos este mes."
        />

        <Pie datos={datos} />
      </Page>

      {/* 3. Detalle de egresos: encabezado de tabla repetido en cada página */}
      <Page size="LETTER" style={s.pagina}>
        <Encabezado datos={datos} subtitulo="Detalle de egresos" />
        <View fixed style={[s.filaCabecera, { backgroundColor: condominio.color }]}>
          <Text style={[s.textoCabecera, s.colFecha, { color: condominio.colorTexto }]}>Fecha</Text>
          <Text style={[s.textoCabecera, s.colConcepto, { color: condominio.colorTexto }]}>
            Concepto
          </Text>
          <Text style={[s.textoCabecera, s.colMontoDetalle, { color: condominio.colorTexto }]}>
            Monto
          </Text>
          <Text
            style={[s.textoCabecera, s.colCuenta, { color: condominio.colorTexto, paddingLeft: 10 }]}
          >
            Cuenta
          </Text>
        </View>
        {datos.egresos.length === 0 ? (
          <Text style={s.vacio}>No hubo egresos este mes.</Text>
        ) : (
          datos.egresos.map((e, i) => (
            <View
              key={e.id}
              wrap={false}
              style={[s.filaTabla, i % 2 === 1 ? { backgroundColor: COLORES.fondoSuave } : {}]}
            >
              <Text style={[s.textoFila, s.colFecha]}>{e.fecha}</Text>
              <Text style={[s.textoFila, s.colConcepto]}>{e.concepto}</Text>
              <Text style={[s.textoFila, s.colMontoDetalle]}>{formatoMXN(e.monto)}</Text>
              <Text style={[s.textoFila, s.colCuenta, { paddingLeft: 10 }]}>{e.cuenta}</Text>
            </View>
          ))
        )}
        <View wrap={false} style={s.filaTotal}>
          <Text style={[s.textoTotal, s.colFecha]}> </Text>
          <Text style={[s.textoTotal, s.colConcepto]}>Total de egresos</Text>
          <Text style={[s.textoTotal, s.colMontoDetalle]}>{formatoMXN(resumen.totalEgresos)}</Text>
          <Text style={[s.textoTotal, s.colCuenta]}> </Text>
        </View>
        <Pie datos={datos} />
      </Page>

      {/* 4. Tendencia de 12 meses */}
      <Page size="LETTER" style={s.pagina}>
        <Encabezado datos={datos} subtitulo="Tendencia de 12 meses" />
        <View style={s.bloque}>
          <Text style={s.tituloSeccion}>Ingresos y egresos de los últimos 12 meses</Text>
          <GraficaTendencia meses={datos.tendencia} />
        </View>

        <View style={s.bloque}>
          <View style={[s.filaCabecera, { backgroundColor: COLORES.fondoSuave }]}>
            <Text style={[s.textoCabecera, s.colNombre]}>Mes</Text>
            <Text style={[s.textoCabecera, s.colMonto]}>Ingresos</Text>
            <Text style={[s.textoCabecera, s.colMonto]}>Egresos</Text>
          </View>
          {datos.tendencia.map((m) => (
            <View key={`fila-${m.anio}-${m.mes}`} wrap={false} style={s.filaTabla}>
              <Text style={[s.textoFila, s.colNombre, m.conDatos ? {} : { color: COLORES.suave }]}>
                {capitalizar(m.etiqueta)}
                {m.conDatos ? "" : " (sin datos)"}
              </Text>
              <Text style={[s.textoFila, s.colMonto]}>{formatoMXN(m.ingresos)}</Text>
              <Text style={[s.textoFila, s.colMonto]}>{formatoMXN(m.egresos)}</Text>
            </View>
          ))}
          {hayMesesSinDatos ? (
            <Text style={s.nota}>
              &quot;Sin datos&quot;: ese mes todavía no está registrado en la app.
            </Text>
          ) : null}
        </View>
        <Pie datos={datos} />
      </Page>
    </Document>
  );
}
