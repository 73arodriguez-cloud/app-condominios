// `Image` se renombra a `Imagen`: en un PDF no existe el atributo alt y así
// la regla de accesibilidad de ESLint (pensada para <img> de la web) no se confunde.
import { Document, Image as Imagen, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { COLORES, FUENTE, FUENTE_NEGRITA, capitalizar, textoPagina } from "@/lib/pdf/comun";
import type { ActividadPdf, DatosActividades, FotoPdf } from "@/lib/pdf/tipos";

// Reporte de actividades en 16:9 horizontal (960 × 540 puntos), como el
// PowerPoint actual. Este documento NUNCA recibe montos.

const ANCHO = 960;
const ALTO = 540;
const TAMANO: [number, number] = [ANCHO, ALTO];
const MARGEN_X = 36;
const ALTO_BANDA = 46;
const ANCHO_UTIL = ANCHO - MARGEN_X * 2;
/** Espacio vertical entre la banda y el pie. */
const ALTO_UTIL = ALTO - ALTO_BANDA - 18 - 34;
const SEPARACION = 10;
const ALTO_PIE_FOTO = 16;
export const FOTOS_POR_PAGINA = 6;
const ACTIVIDADES_SIN_FOTO_POR_PAGINA = 4;

const s = StyleSheet.create({
  pagina: { fontFamily: FUENTE, color: COLORES.texto, fontSize: 11 },
  banda: {
    height: ALTO_BANDA,
    paddingHorizontal: MARGEN_X,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  bandaTitulo: { fontFamily: FUENTE_NEGRITA, fontSize: 16 },
  bandaDerecha: { flexDirection: "row", alignItems: "center" },
  bandaCondominio: { fontSize: 9 },
  bandaLogo: {
    width: 32,
    height: 32,
    objectFit: "contain",
    marginLeft: 8,
    backgroundColor: "#ffffff",
    borderRadius: 4,
    padding: 2,
  },
  cuerpo: { paddingHorizontal: MARGEN_X, paddingTop: 18, height: ALTO_UTIL + 18 },
  titulo: {
    fontFamily: FUENTE_NEGRITA,
    fontSize: 18,
    marginBottom: 3,
    maxLines: 2,
    textOverflow: "ellipsis",
  },
  fecha: { fontSize: 10, color: COLORES.suave, marginBottom: 6 },
  descripcion: { fontSize: 11, lineHeight: 1.35, maxLines: 3, textOverflow: "ellipsis" },
  aviso: { fontSize: 9, color: COLORES.suave, marginTop: 4 },
  cuadricula: { flexDirection: "row", flexWrap: "wrap", marginTop: 12 },
  celda: { alignItems: "center" },
  foto: { objectFit: "contain", backgroundColor: "#f3f4f6" },
  pieFoto: {
    fontSize: 8.5,
    color: COLORES.suave,
    height: ALTO_PIE_FOTO,
    paddingTop: 3,
    textAlign: "center",
    maxLines: 1,
    textOverflow: "ellipsis",
  },
  pie: {
    position: "absolute",
    bottom: 14,
    left: MARGEN_X,
    right: MARGEN_X,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 8,
    color: COLORES.suave,
  },
  listaItem: {
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: COLORES.borde,
  },
  // Portada
  portada: { fontFamily: FUENTE, color: COLORES.texto, flexDirection: "row" },
  portadaIzq: { width: 360, alignItems: "center", justifyContent: "center", padding: 40 },
  portadaLogoCaja: {
    width: 230,
    height: 230,
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  portadaLogo: { width: 198, height: 198, objectFit: "contain" },
  portadaNombreSinLogo: { fontFamily: FUENTE_NEGRITA, fontSize: 30, textAlign: "center" },
  portadaDer: { flexGrow: 1, flexShrink: 1, justifyContent: "center", paddingHorizontal: 56 },
  portadaTitulo: { fontSize: 22, color: COLORES.suave },
  portadaMes: { fontFamily: FUENTE_NEGRITA, fontSize: 44, marginTop: 6 },
  portadaRaya: { width: 90, height: 4, marginTop: 20, marginBottom: 20 },
  portadaNombre: { fontFamily: FUENTE_NEGRITA, fontSize: 20 },
  portadaGenerado: { fontSize: 10, color: COLORES.suave, marginTop: 10 },
  // Gracias
  gracias: {
    fontFamily: FUENTE,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "column",
  },
  graciasLogo: {
    width: 110,
    height: 110,
    objectFit: "contain",
    backgroundColor: "#ffffff",
    borderRadius: 10,
    padding: 8,
    marginBottom: 26,
  },
  graciasTexto: { fontFamily: FUENTE_NEGRITA, fontSize: 60 },
  graciasNombre: { fontSize: 18, marginTop: 12 },
  // Sin actividades
  vacioCaja: { flexGrow: 1, alignItems: "center", justifyContent: "center" },
  vacioTexto: { fontSize: 16, color: COLORES.suave, textAlign: "center" },
});

// --------------------------------------------------------- armado de páginas

type PaginaPlan =
  | {
      tipo: "fotos";
      seccion: string;
      actividad: ActividadPdf;
      fotos: FotoPdf[];
      continuacion: boolean;
    }
  | { tipo: "lista"; seccion: string; actividades: ActividadPdf[] };

function enBloques<T>(lista: readonly T[], tamano: number): T[][] {
  const bloques: T[][] = [];
  for (let i = 0; i < lista.length; i += tamano) bloques.push(lista.slice(i, i + tamano));
  return bloques;
}

/**
 * Cada actividad con fotos ocupa una o más páginas (máx. 6 fotos por página).
 * Las actividades sin fotos consecutivas se juntan en una página de lista
 * (máx. 4), respetando el orden.
 */
function planear(datos: DatosActividades): PaginaPlan[] {
  const paginas: PaginaPlan[] = [];
  for (const seccion of datos.secciones) {
    let sinFoto: ActividadPdf[] = [];
    const vaciar = () => {
      for (const bloque of enBloques(sinFoto, ACTIVIDADES_SIN_FOTO_POR_PAGINA)) {
        paginas.push({ tipo: "lista", seccion: seccion.nombre, actividades: bloque });
      }
      sinFoto = [];
    };
    for (const actividad of seccion.actividades) {
      if (actividad.fotos.length === 0) {
        sinFoto.push(actividad);
        continue;
      }
      vaciar();
      enBloques(actividad.fotos, FOTOS_POR_PAGINA).forEach((fotos, i) => {
        paginas.push({
          tipo: "fotos",
          seccion: seccion.nombre,
          actividad,
          fotos,
          continuacion: i > 0,
        });
      });
    }
    vaciar();
  }
  return paginas;
}

function columnasPara(n: number): { columnas: number; filas: number } {
  if (n <= 1) return { columnas: 1, filas: 1 };
  if (n === 2) return { columnas: 2, filas: 1 };
  if (n === 3) return { columnas: 3, filas: 1 };
  if (n === 4) return { columnas: 2, filas: 2 };
  return { columnas: 3, filas: 2 };
}

// ------------------------------------------------------------------- piezas

function Banda({ datos, titulo }: { datos: DatosActividades; titulo: string }) {
  const { condominio } = datos;
  return (
    <View style={[s.banda, { backgroundColor: condominio.color }]}>
      <Text style={[s.bandaTitulo, { color: condominio.colorTexto }]}>{titulo}</Text>
      <View style={s.bandaDerecha}>
        <Text style={[s.bandaCondominio, { color: condominio.colorTexto }]}>{condominio.nombre}</Text>
        {condominio.logo ? <Imagen src={condominio.logo} style={s.bandaLogo} /> : null}
      </View>
    </View>
  );
}

function Pie({ datos }: { datos: DatosActividades }) {
  return (
    <View style={s.pie} fixed>
      <Text>Reporte de actividades · {capitalizar(datos.periodo.nombre)}</Text>
      <Text render={textoPagina} />
    </View>
  );
}

function AvisoOmitidas({ actividad }: { actividad: ActividadPdf }) {
  if (actividad.fotosOmitidas === 0) return null;
  const n = actividad.fotosOmitidas;
  return (
    <Text style={s.aviso}>
      {n === 1
        ? "1 foto no se pudo incluir (formato no compatible o no se pudo descargar)."
        : `${n} fotos no se pudieron incluir (formato no compatible o no se pudieron descargar).`}
    </Text>
  );
}

function PaginaFotos({
  datos,
  plan,
}: {
  datos: DatosActividades;
  plan: Extract<PaginaPlan, { tipo: "fotos" }>;
}) {
  const { actividad, fotos, continuacion } = plan;
  const conDescripcion = !continuacion && Boolean(actividad.descripcion);
  // Alto aproximado del bloque de texto para que la cuadrícula quepa en la página
  // (el título largo ocupa 2 renglones; la descripción, máximo 3).
  const tituloLargo = actividad.titulo.length > 80;
  const altoTexto =
    (continuacion ? 36 : 46) +
    (tituloLargo ? 22 : 0) +
    (conDescripcion ? 48 : 0) +
    (!continuacion && actividad.fotosOmitidas > 0 ? 14 : 0);
  const altoFotos = ALTO_UTIL - altoTexto - 12;
  const { columnas, filas } = columnasPara(fotos.length);
  const hayPies = fotos.some((f) => f.pie);
  const anchoCelda = (ANCHO_UTIL - SEPARACION * (columnas - 1)) / columnas;
  const altoCelda = (altoFotos - SEPARACION * (filas - 1)) / filas;
  const altoImagen = altoCelda - (hayPies ? ALTO_PIE_FOTO : 0);

  return (
    <Page size={TAMANO} style={s.pagina} wrap={false}>
      <Banda datos={datos} titulo={plan.seccion} />
      <View style={s.cuerpo}>
        <Text style={s.titulo}>
          {actividad.titulo}
          {continuacion ? " (continuación)" : ""}
        </Text>
        <Text style={s.fecha}>{actividad.fecha}</Text>
        {conDescripcion ? <Text style={s.descripcion}>{actividad.descripcion}</Text> : null}
        {!continuacion ? <AvisoOmitidas actividad={actividad} /> : null}
        <View style={s.cuadricula}>
          {fotos.map((foto, i) => (
            <View
              key={i}
              style={[
                s.celda,
                {
                  width: anchoCelda,
                  height: altoCelda,
                  marginRight: (i + 1) % columnas === 0 ? 0 : SEPARACION,
                  marginBottom: i < columnas * (filas - 1) ? SEPARACION : 0,
                },
              ]}
            >
              <Imagen src={foto.imagen} style={[s.foto, { width: anchoCelda, height: altoImagen }]} />
              {hayPies ? <Text style={[s.pieFoto, { width: anchoCelda }]}>{foto.pie ?? ""}</Text> : null}
            </View>
          ))}
        </View>
      </View>
      <Pie datos={datos} />
    </Page>
  );
}

function PaginaLista({
  datos,
  plan,
}: {
  datos: DatosActividades;
  plan: Extract<PaginaPlan, { tipo: "lista" }>;
}) {
  return (
    <Page size={TAMANO} style={s.pagina} wrap={false}>
      <Banda datos={datos} titulo={plan.seccion} />
      <View style={s.cuerpo}>
        {plan.actividades.map((a) => (
          <View key={a.id} style={s.listaItem}>
            <Text style={[s.titulo, { fontSize: 15 }]}>{a.titulo}</Text>
            <Text style={s.fecha}>{a.fecha}</Text>
            {a.descripcion ? <Text style={s.descripcion}>{a.descripcion}</Text> : null}
            <AvisoOmitidas actividad={a} />
          </View>
        ))}
      </View>
      <Pie datos={datos} />
    </Page>
  );
}

// ---------------------------------------------------------------- documento

export function DocumentoActividades({ datos }: { datos: DatosActividades }) {
  const { condominio, periodo } = datos;
  const mes = capitalizar(periodo.nombre);
  const paginas = planear(datos);

  return (
    <Document
      title={`Reporte de actividades ${mes} - ${condominio.nombre}`}
      author={condominio.nombre}
      subject={`Reporte de actividades de ${periodo.nombre}`}
      creator="App de Administración de Condominios"
      producer="App de Administración de Condominios"
      language="es-MX"
    >
      {/* Portada */}
      <Page size={TAMANO} style={s.portada} wrap={false}>
        <View style={[s.portadaIzq, { backgroundColor: condominio.color }]}>
          {condominio.logo ? (
            <View style={s.portadaLogoCaja}>
              <Imagen src={condominio.logo} style={s.portadaLogo} />
            </View>
          ) : (
            <Text style={[s.portadaNombreSinLogo, { color: condominio.colorTexto }]}>
              {condominio.nombre}
            </Text>
          )}
        </View>
        <View style={s.portadaDer}>
          <Text style={s.portadaTitulo}>Reporte de actividades</Text>
          <Text style={s.portadaMes}>{mes}</Text>
          <View style={[s.portadaRaya, { backgroundColor: condominio.color }]} />
          <Text style={s.portadaNombre}>{condominio.nombre}</Text>
          <Text style={s.portadaGenerado}>Generado el {datos.generadoEn}</Text>
        </View>
      </Page>

      {paginas.length === 0 ? (
        <Page size={TAMANO} style={s.pagina} wrap={false}>
          <Banda datos={datos} titulo="Actividades del mes" />
          <View style={[s.cuerpo, s.vacioCaja]}>
            <Text style={s.vacioTexto}>
              Este mes no hay actividades marcadas como &quot;Lista para reporte&quot;.
            </Text>
          </View>
          <Pie datos={datos} />
        </Page>
      ) : (
        paginas.map((plan, i) =>
          plan.tipo === "fotos" ? (
            <PaginaFotos key={`p-${i}`} datos={datos} plan={plan} />
          ) : (
            <PaginaLista key={`p-${i}`} datos={datos} plan={plan} />
          ),
        )
      )}

      {/* Cierre */}
      <Page size={TAMANO} style={[s.gracias, { backgroundColor: condominio.color }]} wrap={false}>
        {condominio.logo ? <Imagen src={condominio.logo} style={s.graciasLogo} /> : null}
        <Text style={[s.graciasTexto, { color: condominio.colorTexto }]}>Gracias</Text>
        <Text style={[s.graciasNombre, { color: condominio.colorTexto }]}>{condominio.nombre}</Text>
      </Page>
    </Document>
  );
}
