/**
 * Posibles duplicados (§4.3): misma fecha Y mismo monto Y descripción parecida.
 * Solo se marcan para revisión ("Es correcto" / "Eliminar"); nunca se borran.
 */
import { claveDia } from "./fechas";
import type { MovimientoCalculo } from "./tipos";

/** Umbral de similitud (0 a 1) a partir del cual dos descripciones se consideran parecidas. */
export const SIMILITUD_MINIMA = 0.8;

/** Minúsculas, sin acentos, sin signos y sin espacios dobles. */
export function normalizarDescripcion(texto: string | null | undefined): string {
  return (texto ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9ñ ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function distanciaLevenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  let anterior = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const actual = [i];
    for (let j = 1; j <= b.length; j++) {
      const costo = a[i - 1] === b[j - 1] ? 0 : 1;
      actual[j] = Math.min((actual[j - 1] ?? 0) + 1, (anterior[j] ?? 0) + 1, (anterior[j - 1] ?? 0) + costo);
    }
    anterior = actual;
  }
  return anterior[b.length] ?? 0;
}

/** Similitud de 0 a 1 entre dos textos ya normalizados (1 = idénticos). */
export function similitud(a: string, b: string): number {
  const largo = Math.max(a.length, b.length);
  if (largo === 0) return 1;
  return 1 - distanciaLevenshtein(a, b) / largo;
}

/** Descripciones parecidas: una contiene a la otra o similitud ≥ 0.8 (tras normalizar). */
export function descripcionesParecidas(a: string | null | undefined, b: string | null | undefined): boolean {
  const na = normalizarDescripcion(a);
  const nb = normalizarDescripcion(b);
  if (na.includes(nb) || nb.includes(na)) return true;
  return similitud(na, nb) >= SIMILITUD_MINIMA;
}

/**
 * Agrupa los movimientos que podrían estar repetidos.
 * - Ignora los ya marcados `revisado_duplicado` ("Es correcto").
 * - La fecha se compara por día en hora de México.
 * - Devuelve grupos de ids (cada grupo con 2 o más), ordenados por fecha y en
 *   el orden en que llegaron los movimientos.
 */
export function detectarPosiblesDuplicados(movimientos: readonly MovimientoCalculo[]): string[][] {
  const candidatos = movimientos.filter((m) => !m.revisado_duplicado);

  // Primero por día + monto (rápido), luego por descripción dentro de cada cubeta.
  const cubetas = new Map<string, MovimientoCalculo[]>();
  for (const m of candidatos) {
    const llave = `${claveDia(m.fecha)}|${m.monto}`;
    const lista = cubetas.get(llave);
    if (lista) lista.push(m);
    else cubetas.set(llave, [m]);
  }

  const grupos: { dia: string; ids: string[] }[] = [];
  for (const [llave, lista] of cubetas) {
    if (lista.length < 2) continue;
    // Unión de pares parecidos (si A~B y B~C, los tres van juntos).
    const padre = lista.map((_, i) => i);
    const raiz = (i: number): number => {
      let r = i;
      while (padre[r] !== r) r = padre[r] ?? r;
      return r;
    };
    for (let i = 0; i < lista.length; i++) {
      for (let j = i + 1; j < lista.length; j++) {
        if (descripcionesParecidas(lista[i]?.descripcion, lista[j]?.descripcion)) {
          padre[raiz(j)] = raiz(i);
        }
      }
    }
    const porRaiz = new Map<number, string[]>();
    lista.forEach((m, i) => {
      const r = raiz(i);
      const ids = porRaiz.get(r);
      if (ids) ids.push(m.id);
      else porRaiz.set(r, [m.id]);
    });
    const dia = llave.split("|")[0] ?? "";
    for (const ids of porRaiz.values()) {
      if (ids.length >= 2) grupos.push({ dia, ids });
    }
  }

  return grupos.sort((a, b) => a.dia.localeCompare(b.dia)).map((g) => g.ids);
}
