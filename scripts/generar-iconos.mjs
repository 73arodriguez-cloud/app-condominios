// Genera los íconos de la app (PNG) sin librerías externas: solo Node (zlib).
// Fondo azul #1d4ed8 con un edificio blanco hecho de rectángulos.
//
// Uso:  node scripts/generar-iconos.mjs
//
// Crea:
//   public/icons/icon-192.png           (192 px, purpose "any")
//   public/icons/icon-512.png           (512 px, purpose "any")
//   public/icons/icon-maskable-512.png  (512 px, dibujo dentro de la zona segura)
//   public/apple-touch-icon.png         (180 px, iPhone)

import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");

const AZUL = [0x1d, 0x4e, 0xd8];
const BLANCO = [0xff, 0xff, 0xff];

// Dibujo en un lienzo de 100 x 100 (se escala al tamaño final).
// Se pintan en orden: el último rectángulo que cubre un punto gana.
const DESPLAZAMIENTO_Y = -2.5; // centra verticalmente el dibujo
const figura = [
  // Edificio izquierdo
  { x: 16, y: 44, w: 12, h: 36, c: BLANCO },
  // Edificio principal
  { x: 30, y: 22, w: 40, h: 58, c: BLANCO },
  // Edificio derecho
  { x: 72, y: 52, w: 12, h: 28, c: BLANCO },
  // Banqueta
  { x: 12, y: 80, w: 76, h: 3, c: BLANCO },
  // Ventanas del edificio principal (3 columnas x 4 filas)
  ...[28, 39, 50, 61].flatMap((y) =>
    [35, 46.5, 58].map((x) => ({ x, y, w: 7, h: 7, c: AZUL })),
  ),
  // Puerta
  { x: 45, y: 70, w: 10, h: 10, c: AZUL },
  // Ventanas edificio izquierdo
  ...[49, 58, 67].map((y) => ({ x: 19, y, w: 6, h: 5, c: AZUL })),
  // Ventanas edificio derecho
  ...[57, 66].map((y) => ({ x: 75, y, w: 6, h: 5, c: AZUL })),
].map((r) => ({ ...r, y: r.y + DESPLAZAMIENTO_Y }));

function colorEn(u, v) {
  let color = AZUL;
  for (const r of figura) {
    if (u >= r.x && u < r.x + r.w && v >= r.y && v < r.y + r.h) color = r.c;
  }
  return color;
}

/**
 * Dibuja el ícono. `escala` < 1 encoge el dibujo hacia el centro
 * (para íconos maskable, cuya zona segura es un círculo del 80%).
 * Usa 4 x 4 muestras por píxel para bordes suaves.
 */
function dibujar(tamano, escala) {
  const MUESTRAS = 4;
  const pixeles = Buffer.alloc(tamano * tamano * 3);
  for (let py = 0; py < tamano; py++) {
    for (let px = 0; px < tamano; px++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let sy = 0; sy < MUESTRAS; sy++) {
        for (let sx = 0; sx < MUESTRAS; sx++) {
          const x = ((px + (sx + 0.5) / MUESTRAS) / tamano) * 100;
          const y = ((py + (sy + 0.5) / MUESTRAS) / tamano) * 100;
          const u = (x - 50) / escala + 50;
          const v = (y - 50) / escala + 50;
          const [cr, cg, cb] = colorEn(u, v);
          r += cr;
          g += cg;
          b += cb;
        }
      }
      const n = MUESTRAS * MUESTRAS;
      const i = (py * tamano + px) * 3;
      pixeles[i] = Math.round(r / n);
      pixeles[i + 1] = Math.round(g / n);
      pixeles[i + 2] = Math.round(b / n);
    }
  }
  return pixeles;
}

// ---- Escritura de PNG (RGB, 8 bits) ----

const TABLA_CRC = (() => {
  const tabla = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    tabla[n] = c >>> 0;
  }
  return tabla;
})();

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = TABLA_CRC[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function bloque(tipo, datos) {
  const longitud = Buffer.alloc(4);
  longitud.writeUInt32BE(datos.length);
  const tipoYDatos = Buffer.concat([Buffer.from(tipo, "ascii"), datos]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(tipoYDatos));
  return Buffer.concat([longitud, tipoYDatos, crc]);
}

function png(tamano, pixeles) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(tamano, 0); // ancho
  ihdr.writeUInt32BE(tamano, 4); // alto
  ihdr[8] = 8; // bits por canal
  ihdr[9] = 2; // color RGB
  ihdr[10] = 0; // compresión
  ihdr[11] = 0; // filtro
  ihdr[12] = 0; // sin entrelazado

  const filaBytes = tamano * 3;
  const crudo = Buffer.alloc((filaBytes + 1) * tamano);
  for (let y = 0; y < tamano; y++) {
    crudo[y * (filaBytes + 1)] = 0; // filtro "None" por fila
    pixeles.copy(crudo, y * (filaBytes + 1) + 1, y * filaBytes, (y + 1) * filaBytes);
  }

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    bloque("IHDR", ihdr),
    bloque("IDAT", deflateSync(crudo, { level: 9 })),
    bloque("IEND", Buffer.alloc(0)),
  ]);
}

const iconos = [
  { archivo: "public/icons/icon-192.png", tamano: 192, escala: 1 },
  { archivo: "public/icons/icon-512.png", tamano: 512, escala: 1 },
  { archivo: "public/icons/icon-maskable-512.png", tamano: 512, escala: 0.75 },
  { archivo: "public/apple-touch-icon.png", tamano: 180, escala: 0.85 },
];

for (const { archivo, tamano, escala } of iconos) {
  const destino = join(raiz, archivo);
  mkdirSync(dirname(destino), { recursive: true });
  writeFileSync(destino, png(tamano, dibujar(tamano, escala)));
  console.log(`Listo: ${archivo} (${tamano} x ${tamano})`);
}
