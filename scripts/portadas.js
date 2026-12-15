// =============================================================================
// portadas.js — Crea portadas tipográficas para las obras de "La Barraca"
//
// Qué hace:
//   1. Lee datos/catalogo.json
//   2. Dibuja una portada SVG por obra: título, autor y un adorno geométrico
//   3. La guarda en datos/portadas/<id>.svg
//   4. Apunta la ruta en el campo "portada" del catálogo (el resto no se toca)
//
// Uso:  node scripts/portadas.js              (todas las obras)
//       node scripts/portadas.js 68283 70652  (solo esas obras)
//
// Todo se dibuja por código, sin imágenes de terceros. La tipografía es Cinzel,
// con licencia libre SIL OFL 1.1 (ver fuentes/cinzel/OFL.txt).
// =============================================================================

const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.join(__dirname, '..');
const RUTA_CATALOGO = path.join(RAIZ, 'datos', 'catalogo.json');
const CARPETA_PORTADAS = path.join(RAIZ, 'datos', 'portadas');
const RUTA_FUENTE = path.join(RAIZ, 'fuentes', 'cinzel', 'Cinzel-latin.woff2');

// -----------------------------------------------------------------------------
// Estilo: lo que hay que tocar para cambiar el aspecto
// -----------------------------------------------------------------------------

const ANCHO = 600;
const ALTO = 900;

const COLORES = {
  fondo: '#0d1211', // casi negro, con un punto verde
  texto: '#e8dfc8', // hueso
  adorno: '#6f9480', // verde apagado
};

// Adorno de cada obra (se dibujan más abajo, en ADORNOS)
const ADORNO_POR_OBRA = {
  68283: 'orbitas', // The call of Cthulhu
  70652: 'picos', // At the mountains of madness
  73181: 'mareas', // The shadow over Innsmouth
  50133: 'monolitos', // The Dunwich horror
  68236: 'meteorito', // The colour out of space
  73547: 'portal', // The case of Charles Dexter Ward
  73233: 'cristal', // The haunter of the dark
  73230: 'umbral', // The thing on the door-step
  31469: 'casa', // The Shunned House
  79401: 'cuadro', // Pickman's model
  68553: 'procesion', // The festival
  70478: 'llave', // The silver key
};

// Las obras que no estén en la lista reciben uno de estos, según su id
const ADORNOS_GENERICOS = ['orbitas', 'picos', 'portal'];

// El título ocupa la parte de arriba; con esta altura máxima no pisa el adorno
const TITULO = { anchoMaximo: 470, altoMaximo: 290, interlineado: 1.18, tamanoMaximo: 76, tamanoMinimo: 24, centroY: 250 };
const CENTRO_ADORNO = { x: ANCHO / 2, y: 610 };

// -----------------------------------------------------------------------------
// Texto
// -----------------------------------------------------------------------------

/** Evita que caracteres como & o < rompan el SVG. */
function escaparXml(texto) {
  return texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** "Lovecraft, H. P. (Howard Phillips)" → "H. P. Lovecraft" */
function nombreParaPortada(nombre) {
  const [apellidos, ...resto] = nombre.replace(/\s*\([^)]*\)/g, '').split(', ');
  return [...resto, apellidos].join(' ');
}

/** Ancho aproximado de un texto en mayúsculas, en proporción al tamaño de letra. */
function anchoAproximado(texto) {
  let ancho = 0;
  for (const letra of texto) {
    if ('IJ.,:;\'’!-'.includes(letra)) ancho += 0.45;
    else if (letra === ' ') ancho += 0.35;
    else if ('MWOQCGD'.includes(letra)) ancho += 0.98;
    else ancho += 0.78;
  }
  return ancho;
}

/** Reparte las palabras en líneas que quepan en el ancho indicado. */
function partirEnLineas(texto, anchoMaximo) {
  const lineas = [];
  for (const palabra of texto.split(/\s+/)) {
    const ultima = lineas.at(-1);
    if (ultima && anchoAproximado(`${ultima} ${palabra}`) <= anchoMaximo) {
      lineas[lineas.length - 1] = `${ultima} ${palabra}`;
    } else {
      lineas.push(palabra);
    }
  }
  return lineas;
}

/** Busca el tamaño de letra más grande con el que el título cabe. */
function ajustarTitulo(titulo) {
  const texto = titulo.toUpperCase();
  for (let tamano = TITULO.tamanoMaximo; ; tamano -= 2) {
    const anchoMaximo = TITULO.anchoMaximo / tamano;
    const lineas = partirEnLineas(texto, anchoMaximo);
    const alto = lineas.length * tamano * TITULO.interlineado;
    const cabe = alto <= TITULO.altoMaximo && lineas.every((linea) => anchoAproximado(linea) <= anchoMaximo);
    if (cabe || tamano <= TITULO.tamanoMinimo) return { lineas, tamano };
  }
}

// -----------------------------------------------------------------------------
// Adornos: solo círculos, líneas y polígonos
// -----------------------------------------------------------------------------

/**
 * Números "al azar" que siempre son los mismos para la misma obra. Así, al
 * volver a ejecutar el script, la portada no cambia.
 */
function crearAzar(semilla) {
  let estado = semilla;
  return () => {
    estado = (estado * 1103515245 + 12345) % 2147483648;
    return estado / 2147483648;
  };
}

const n = (numero) => Number(numero.toFixed(1)); // un decimal basta

/** Punto a cierta distancia y ángulo (en radianes) del centro del adorno. */
function punto(radio, angulo) {
  return { x: n(CENTRO_ADORNO.x + radio * Math.cos(angulo)), y: n(CENTRO_ADORNO.y + radio * Math.sin(angulo)) };
}

const ADORNOS = {
  /** Órbitas concéntricas con astros, alrededor de un ojo. */
  orbitas(azar) {
    const { x, y } = CENTRO_ADORNO;
    const partes = [];
    let angulo = azar() * Math.PI * 2;
    for (let radio = 60; radio <= 165; radio += 21) {
      angulo += 2.4; // este giro reparte los astros sin que se amontonen
      const astro = punto(radio, angulo);
      partes.push(`<circle cx="${x}" cy="${y}" r="${radio}"/>`);
      partes.push(`<circle cx="${astro.x}" cy="${astro.y}" r="${n(3 + azar() * 5)}" class="lleno"/>`);
    }
    partes.push(`<path d="M${x - 42} ${y}Q${x} ${y - 44} ${x + 42} ${y}Q${x} ${y + 44} ${x - 42} ${y}Z"/>`);
    partes.push(`<ellipse cx="${x}" cy="${y}" rx="5" ry="20" class="lleno"/>`);
    return partes;
  },

  /** Cordillera de triángulos bajo un astro. */
  picos(azar) {
    const { x, y } = CENTRO_ADORNO;
    const base = y + 135;
    const partes = [`<circle cx="${x}" cy="${y - 75}" r="62"/>`, `<circle cx="${x}" cy="${y - 75}" r="50"/>`];
    const picos = [[-125, 130], [120, 150], [-60, 205], [65, 185], [5, 255]];
    for (const [desplazamiento, altura] of picos) {
      const cima = n(base - altura + azar() * 14);
      const mitad = n(altura * 0.42);
      const cx = x + desplazamiento;
      // Relleno del color del fondo: cada pico tapa a los de detrás
      partes.push(`<path d="M${n(cx - mitad)} ${base}L${cx} ${cima}L${n(cx + mitad)} ${base}Z" class="tapa"/>`);
      partes.push(`<path d="M${cx} ${cima}L${n(cx + mitad * 0.3)} ${base}"/>`);
    }
    partes.push(`<path d="M${x - 200} ${base}H${x + 200}"/>`);
    return partes;
  },

  /** Polígonos girados unos dentro de otros, como un sello o un portal. */
  portal(azar) {
    const { x, y } = CENTRO_ADORNO;
    const lados = 5 + Math.floor(azar() * 3);
    const partes = [`<circle cx="${x}" cy="${y}" r="165"/>`, `<circle cx="${x}" cy="${y}" r="156"/>`];
    for (let i = 0, radio = 156; radio > 14; i++, radio *= 0.84) {
      const vertices = Array.from({ length: lados }, (_, k) => {
        const p = punto(radio, (k / lados) * Math.PI * 2 - Math.PI / 2 + i * 0.16);
        return `${p.x},${p.y}`;
      });
      partes.push(`<polygon points="${vertices.join(' ')}"/>`);
    }
    partes.push(`<circle cx="${x}" cy="${y}" r="5" class="lleno"/>`);
    return partes;
  },

  /** Luna sobre el mar y el arrecife (Innsmouth). */
  mareas() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [58, 74, 90].map((r) => `<path d="M${x - r} ${y - 20}A${r} ${r} 0 0 1 ${x + r} ${y - 20}"/>`);
    // Arrecife: rocas delante de la luna
    partes.push(`<path d="M${x - 70} ${y - 20}L${x - 48} ${y - 44}L${x - 30} ${y - 30}L${x - 8} ${y - 62}L${x + 14} ${y - 34}L${x + 34} ${y - 48}L${x + 62} ${y - 20}Z" class="tapa"/>`);
    // Olas: cada fila es más estrecha que la anterior
    for (let fila = 0; fila < 7; fila++) {
      const crestas = 8 - fila;
      const inicio = x - crestas * 21;
      partes.push(`<path d="M${inicio} ${y - 2 + fila * 20}${'q10.5 -13 21 0t21 0'.repeat(crestas)}"/>`);
    }
    return partes;
  },

  /** Dólmenes en lo alto de una colina (Dunwich). */
  monolitos() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [34, 46].map((r) => `<circle cx="${x}" cy="${y - 100}" r="${r}"/>`);
    // Curvas de nivel de la colina
    for (let i = 0; i < 5; i++) {
      partes.push(`<path d="M${x - 180 + i * 14} ${y + 140}Q${x} ${y - 90 + i * 46} ${x + 180 - i * 14} ${y + 140}"/>`);
    }
    // Dólmenes: dos piedras verticales y una encima, apoyadas en la ladera
    const ladera = (dx) => {
      const t = 0.5 + dx / 360;
      return y + 140 - 460 * t * (1 - t);
    };
    for (const [dx, alto] of [[-92, 50], [92, 50], [0, 66]]) {
      const arriba = n(ladera(dx) - alto);
      for (const lado of [-20, 20]) {
        const pie = n(ladera(dx + lado) + 3);
        partes.push(`<path d="M${x + dx + lado - 8} ${pie}L${x + dx + lado - 6} ${arriba}H${x + dx + lado + 6}L${x + dx + lado + 8} ${pie}Z" class="tapa"/>`);
      }
      partes.push(`<path d="M${x + dx - 35} ${arriba}L${x + dx - 32} ${n(arriba - 13)}H${x + dx + 33}L${x + dx + 36} ${arriba}Z" class="tapa"/>`);
    }
    partes.push(`<path d="M${x - 180} ${y + 140}H${x + 180}"/>`);
    return partes;
  },

  /** Meteorito que cae y deja ondas en la tierra (El color). */
  meteorito() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [];
    for (let i = 0; i < 6; i++) {
      partes.push(`<ellipse cx="${x}" cy="${y + 95}" rx="${26 + i * 28}" ry="${7 + i * 8}"/>`);
    }
    // Estela: líneas que se abren desde el impacto hacia arriba
    for (let i = -4; i <= 4; i++) {
      partes.push(`<path d="M${x + i * 5} ${y + 42}L${x + i * 25} ${y - 160 + Math.abs(i) * 14}"/>`);
    }
    partes.push(`<polygon points="${x},${y + 92} ${x - 25},${y + 66} ${x - 17},${y + 34} ${x + 14},${y + 28} ${x + 27},${y + 58}" class="tapa"/>`);
    partes.push(`<path d="M${x - 17} ${y + 34}L${x + 3} ${y + 58}L${x + 27} ${y + 58}M${x + 3} ${y + 58}L${x} ${y + 92}"/>`);
    return partes;
  },

  /** Cristal tallado que irradia, con tres ojos (El morador de las tinieblas). */
  cristal() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [];
    for (let i = 0; i < 36; i++) {
      const angulo = (i / 36) * Math.PI * 2;
      const dentro = punto(122, angulo);
      const fuera = punto(i % 3 === 0 ? 165 : 142, angulo);
      partes.push(`<path d="M${dentro.x} ${dentro.y}L${fuera.x} ${fuera.y}"/>`);
    }
    partes.push(`<polygon points="${x},${y - 108} ${x + 76},${y - 46} ${x + 76},${y + 46} ${x},${y + 108} ${x - 76},${y + 46} ${x - 76},${y - 46}"/>`);
    partes.push(`<polygon points="${x},${y - 60} ${x + 50},${y + 32} ${x - 50},${y + 32}"/>`);
    partes.push(`<path d="M${x} ${y - 108}V${y - 60}M${x + 76} ${y - 46}L${x} ${y - 60}L${x - 76} ${y - 46}M${x + 76} ${y + 46}L${x + 50} ${y + 32}L${x + 76} ${y - 46}M${x - 76} ${y + 46}L${x - 50} ${y + 32}L${x - 76} ${y - 46}M${x + 50} ${y + 32}L${x} ${y + 108}L${x - 50} ${y + 32}"/>`);
    // Ojo de tres lóbulos
    for (const [dx, dy] of [[0, -14], [12, 7], [-12, 7]]) {
      partes.push(`<circle cx="${x + dx}" cy="${y + dy}" r="13"/>`);
    }
    partes.push(`<circle cx="${x}" cy="${y}" r="5" class="lleno"/>`);
    return partes;
  },

  /** Puerta entreabierta al final de unos escalones (El ser en el umbral). */
  umbral() {
    const { x, y } = CENTRO_ADORNO;
    const pie = y + 82;
    // Marcos en arco, uno dentro de otro
    const partes = [92, 80, 68].map((r) => `<path d="M${x - r} ${pie}V${y - 70}A${r} ${r} 0 0 1 ${x + r} ${y - 70}V${pie}"/>`);
    // Hoja de la puerta, girada hacia dentro
    partes.push(`<path d="M${x - 68} ${pie}V${y - 70}Q${x - 50} ${y - 122} ${x + 12} ${y - 112}V${pie - 18}Z"/>`);
    partes.push(`<circle cx="${x}" cy="${y + 2}" r="4.5" class="lleno"/>`);
    // Escalones, cada vez más anchos
    for (let i = 0; i < 4; i++) {
      const medio = 108 + i * 20;
      partes.push(`<path d="M${x - medio} ${pie + i * 19}H${x + medio}V${pie + (i + 1) * 19}H${x - medio}Z"/>`);
    }
    return partes;
  },

  /** Casa cerrada, con raíces que bajan del sótano (La casa evitada). */
  casa() {
    const { x, y } = CENTRO_ADORNO;
    const suelo = y + 50;
    const partes = [
      `<path d="M${x - 88} ${suelo}V${y - 62}L${x} ${y - 150}L${x + 88} ${y - 62}V${suelo}"/>`,
      `<path d="M${x - 104} ${y - 46}L${x} ${y - 150}L${x + 104} ${y - 46}"/>`,
      `<path d="M${x + 46} ${y - 104}V${y - 150}H${x + 68}V${y - 82}"/>`,
      `<path d="M${x - 170} ${suelo}H${x + 170}"/>`,
      `<path d="M${x - 15} ${suelo}V${y - 2}H${x + 15}V${suelo}"/>`,
      `<circle cx="${x}" cy="${y - 92}" r="13"/>`,
    ];
    for (const [dx, dy] of [[-62, -48], [-13, -48], [36, -48], [-62, 2], [36, 2]]) {
      partes.push(`<path d="M${x + dx} ${y + dy}h26v32h-26zM${x + dx} ${y + dy}l26 32M${x + dx + 26} ${y + dy}l-26 32"/>`);
    }
    for (let i = -5; i <= 5; i++) {
      const largo = 105 - Math.abs(i) * 14;
      partes.push(`<path d="M${x + i * 15} ${suelo}Q${x + i * 13} ${n(suelo + largo * 0.5)} ${x + i * 27} ${suelo + largo}"/>`);
    }
    return partes;
  },

  /** Cuadro en un caballete desde el que algo mira (El modelo de Pickman). */
  cuadro() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [
      `<path d="M${x - 50} ${y + 70}L${x - 92} ${y + 165}M${x + 50} ${y + 70}L${x + 92} ${y + 165}M${x} ${y + 70}V${y + 150}M${x} ${y - 135}V${y - 165}"/>`,
      `<path d="M${x - 118} ${y + 70}H${x + 118}V${y + 82}H${x - 118}Z" class="tapa"/>`,
    ];
    // Marcos que se alejan, como un pasillo detrás del lienzo
    for (const margen of [0, 9, 18, 34, 48, 60]) {
      partes.push(`<rect x="${x - 102 + margen}" y="${y - 135 + margen}" width="${204 - margen * 2}" height="${205 - margen * 2}"/>`);
    }
    partes.push(`<path d="M${x - 84} ${y - 117}L${x - 42} ${y - 75}M${x + 84} ${y - 117}L${x + 42} ${y - 75}M${x - 84} ${y + 52}L${x - 42} ${y + 10}M${x + 84} ${y + 52}L${x + 42} ${y + 10}"/>`);
    // Dos ojos rasgados al fondo
    for (const lado of [-1, 1]) {
      const dentro = x + lado * 7;
      const fuera = x + lado * 31;
      partes.push(`<path d="M${dentro} ${y - 28}Q${x + lado * 14} ${y - 42} ${fuera} ${y - 43}Q${x + lado * 25} ${y - 26} ${dentro} ${y - 28}Z" class="lleno"/>`);
    }
    return partes;
  },

  /** Procesión de luces en espiral hacia una llama (La ceremonia). */
  procesion() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [`<circle cx="${x}" cy="${y}" r="165"/>`];
    const trazo = [];
    for (let i = 0; i <= 150; i++) {
      const p = punto(48 + (i / 150) * 104, (i / 150) * Math.PI * 5);
      trazo.push(`${p.x},${p.y}`);
      if (i % 6 === 0) partes.push(`<circle cx="${p.x}" cy="${p.y}" r="${n(2.5 + (i / 150) * 3)}" class="lleno"/>`);
    }
    partes.push(`<polyline points="${trazo.join(' ')}"/>`);
    partes.push(`<path d="M${x} ${y - 34}Q${x + 26} ${y + 2} ${x} ${y + 24}Q${x - 26} ${y + 2} ${x} ${y - 34}Z"/>`);
    partes.push(`<path d="M${x} ${y - 8}Q${x + 10} ${y + 8} ${x} ${y + 18}Q${x - 10} ${y + 8} ${x} ${y - 8}Z" class="lleno"/>`);
    return partes;
  },

  /** Llave antigua con un laberinto de círculos (La llave de plata). */
  llave() {
    const { x, y } = CENTRO_ADORNO;
    const cabeza = y - 92;
    const partes = [72, 60].map((r) => `<circle cx="${x}" cy="${cabeza}" r="${r}"/>`);
    for (let i = 0; i < 6; i++) {
      const angulo = (i / 6) * Math.PI * 2 + Math.PI / 6;
      partes.push(`<circle cx="${n(x + 30 * Math.cos(angulo))}" cy="${n(cabeza + 30 * Math.sin(angulo))}" r="30"/>`);
    }
    partes.push(`<circle cx="${x}" cy="${cabeza}" r="5" class="lleno"/>`);
    partes.push(`<path d="M${x - 8} ${y - 20}V${y + 158}H${x + 8}V${y - 20}"/>`);
    partes.push(`<path d="M${x - 18} ${y - 8}H${x + 18}V${y + 2}H${x - 18}ZM${x - 14} ${y + 10}H${x + 14}V${y + 18}H${x - 14}Z" class="tapa"/>`);
    partes.push(`<path d="M${x + 8} ${y + 86}H${x + 58}V${y + 104}H${x + 40}V${y + 114}H${x + 58}V${y + 146}H${x + 34}V${y + 130}H${x + 22}V${y + 146}H${x + 8}"/>`);
    return partes;
  },
};

// -----------------------------------------------------------------------------
// Portada
// -----------------------------------------------------------------------------

/**
 * Crea el SVG de la portada de una obra.
 * La fuente va dentro del archivo: así se ve igual en cualquier dispositivo.
 */
function crearPortada(obra, fuenteBase64) {
  const { lineas, tamano } = ajustarTitulo(obra.titulo);
  const interlineado = tamano * TITULO.interlineado;
  const primeraLinea = TITULO.centroY - ((lineas.length - 1) * interlineado) / 2 + tamano * 0.35;
  const titulo = lineas
    .map((linea, i) => `<text x="300" y="${n(primeraLinea + i * interlineado)}" font-size="${tamano}" font-weight="600">${escaparXml(linea)}</text>`)
    .join('\n    ');

  const autores = obra.autores.map((autor) => nombreParaPortada(autor.nombre)).join(' · ').toUpperCase();
  const tamanoAutor = n(Math.min(26, 420 / anchoAproximado(autores || ' ')));

  const adorno = ADORNO_POR_OBRA[obra.id] ?? ADORNOS_GENERICOS[obra.id % ADORNOS_GENERICOS.length];
  const descripcion = escaparXml(autores ? `${obra.titulo}, ${autores}` : obra.titulo);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ANCHO} ${ALTO}" width="${ANCHO}" height="${ALTO}" role="img" aria-label="${descripcion}">
  <style>
    @font-face { font-family: "Cinzel"; font-weight: 400 700; src: url(data:font/woff2;base64,${fuenteBase64}) format("woff2"); }
    text { font-family: "Cinzel", Georgia, serif; fill: ${COLORES.texto}; text-anchor: middle; }
    .adorno { fill: none; stroke: ${COLORES.adorno}; stroke-width: 1.8; stroke-linejoin: round; }
    .adorno .lleno { fill: ${COLORES.adorno}; stroke: none; }
    .adorno .tapa { fill: ${COLORES.fondo}; }
  </style>
  <rect width="${ANCHO}" height="${ALTO}" fill="${COLORES.fondo}"/>
  <rect x="28" y="28" width="${ANCHO - 56}" height="${ALTO - 56}" fill="none" stroke="${COLORES.adorno}" stroke-width="1.5"/>
  <g>
    ${titulo}
  </g>
  <g class="adorno">
    ${ADORNOS[adorno](crearAzar(obra.id)).join('\n    ')}
  </g>
  <text x="300" y="832" font-size="${tamanoAutor}" letter-spacing="2">${escaparXml(autores)}</text>
</svg>
`;
}

// -----------------------------------------------------------------------------
// Programa principal
// -----------------------------------------------------------------------------

function main() {
  const catalogo = JSON.parse(fs.readFileSync(RUTA_CATALOGO, 'utf-8'));
  const fuenteBase64 = fs.readFileSync(RUTA_FUENTE).toString('base64');

  // Si se pasan ids en la línea de comandos, solo se crean esas portadas
  const ids = process.argv.slice(2).map(Number);
  const desconocidos = ids.filter((id) => !catalogo.obras.some((obra) => obra.id === id));
  if (desconocidos.length > 0) throw new Error(`Estos ids no están en el catálogo: ${desconocidos.join(', ')}`);
  const obras = ids.length > 0 ? catalogo.obras.filter((obra) => ids.includes(obra.id)) : catalogo.obras;

  fs.mkdirSync(CARPETA_PORTADAS, { recursive: true });
  for (const obra of obras) {
    const ruta = `datos/portadas/${obra.id}.svg`; // relativa a la raíz del proyecto
    fs.writeFileSync(path.join(RAIZ, ruta), crearPortada(obra, fuenteBase64), 'utf-8');
    obra.portada = ruta;
    console.log(`✓ ${ruta} — ${obra.titulo}`);
  }
  fs.writeFileSync(RUTA_CATALOGO, JSON.stringify(catalogo, null, 2) + '\n', 'utf-8');
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error(`✗ No se han podido crear las portadas: ${error.message}`);
    process.exit(1);
  }
}

module.exports = { nombreParaPortada, ajustarTitulo, crearPortada };
