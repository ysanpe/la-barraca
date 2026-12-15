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

// Cada colección tiene sus colores. Una obra usa los de su primera temática
const COLORES = {
  'Horror cósmico': {
    fondo: '#0d1211', // casi negro, con un punto verde
    texto: '#e8dfc8', // hueso
    adorno: '#6f9480', // verde apagado
  },
  'Literatura hispánica': {
    fondo: '#22374d', // azul apagado
    texto: '#f6ecd2', // crema
    adorno: '#d8b25c', // dorado
  },
};
const COLORES_NORMALES = COLORES['Horror cósmico'];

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
  72665: 'luna', // Romancero gitano
  14765: 'guitarra', // El Gaucho Martín Fierro
  17340: 'mirada', // Marianela
  16961: 'navio', // Trafalgar
  52597: 'abanico', // Insolación
  54436: 'torre', // La vida es sueño
  78160: 'espada', // El castigo sin venganza
  50027: 'jaula', // El sí de las niñas
  68525: 'camino', // Poesías completas, de Machado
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

/**
 * "Lovecraft, H. P. (Howard Phillips)" → "H. P. Lovecraft"
 * Los títulos nobiliarios se quitan: "Pardo Bazán, Emilia, condesa de" → "Emilia Pardo Bazán"
 */
function nombreParaPortada(nombre) {
  const [apellidos, ...resto] = nombre.replace(/\s*\([^)]*\)/g, '').replace(/, \p{Ll}[^,]* de$/u, '').split(', ');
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

  /** Luna menguante rodeada de nardos (Romancero gitano). */
  luna() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [96, 106].map((r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`);
    partes.push(`<path d="M${x + 22} ${y - 74}A76 76 0 1 0 ${x + 22} ${y + 74}A58 58 0 1 1 ${x + 22} ${y - 74}Z" class="lleno"/>`);
    // Cada nardo es un tallo con una flor de tres pétalos
    for (let i = 0; i < 16; i++) {
      const giro = (i * 360) / 16;
      partes.push(
        `<g transform="rotate(${giro} ${x} ${y})"><path d="M${x} ${y - 106}V${y - 134}"/>` +
          `<path d="M${x} ${y - 132}Q${x - 13} ${y - 150} ${x} ${y - 168}Q${x + 13} ${y - 150} ${x} ${y - 132}Z"/>` +
          `<path d="M${x} ${y - 132}Q${x - 18} ${y - 134} ${x - 19} ${y - 152}M${x} ${y - 132}Q${x + 18} ${y - 134} ${x + 19} ${y - 152}"/></g>`
      );
    }
    return partes;
  },

  /** Guitarra delante del sol que sale en la pampa (Martín Fierro). */
  guitarra() {
    const { x, y } = CENTRO_ADORNO;
    const suelo = y + 70;
    const partes = [];
    for (let i = 0; i <= 18; i++) {
      const angulo = Math.PI + (i / 18) * Math.PI;
      const desde = i % 2 ? 132 : 122;
      const hasta = i % 2 ? 150 : 172;
      const p = (r) => `${n(x + r * Math.cos(angulo))} ${n(suelo + r * Math.sin(angulo))}`;
      partes.push(`<path d="M${p(desde)}L${p(hasta)}"/>`);
    }
    partes.push(`<path d="M${x - 112} ${suelo}A112 112 0 0 1 ${x + 112} ${suelo}"/>`);
    for (const [medio, dy] of [[185, 0], [165, 22], [140, 44], [110, 66]]) partes.push(`<path d="M${x - medio} ${suelo + dy}H${x + medio}"/>`);
    // Guitarra: caja, boca, puente, mástil y clavijas
    partes.push(`<path d="M${x} ${y - 24}C${x + 46} ${y - 30} ${x + 48} ${y + 20} ${x + 32} ${y + 40}C${x + 26} ${y + 52} ${x + 62} ${y + 66} ${x + 60} ${y + 104}C${x + 58} ${y + 144} ${x + 26} ${y + 152} ${x} ${y + 152}C${x - 26} ${y + 152} ${x - 58} ${y + 144} ${x - 60} ${y + 104}C${x - 62} ${y + 66} ${x - 26} ${y + 52} ${x - 32} ${y + 40}C${x - 48} ${y + 20} ${x - 46} ${y - 30} ${x} ${y - 24}Z" class="tapa"/>`);
    partes.push(`<circle cx="${x}" cy="${y + 46}" r="18"/><circle cx="${x}" cy="${y + 46}" r="23"/>`);
    partes.push(`<path d="M${x - 9} ${y + 28}V${y - 124}H${x + 9}V${y + 28}Z" class="tapa"/>`);
    partes.push(`<path d="M${x - 12} ${y - 124}L${x - 15} ${y - 164}H${x + 15}L${x + 12} ${y - 124}Z" class="tapa"/>`);
    for (const dy of [-156, -145, -134]) partes.push(`<path d="M${x - 15} ${y + dy}H${x - 23}M${x + 15} ${y + dy}H${x + 23}"/>`);
    for (let i = 0; i < 8; i++) partes.push(`<path d="M${x - 9} ${y - 108 + i * 16}H${x + 9}"/>`);
    for (const dx of [-5, 0, 5]) partes.push(`<path d="M${x + dx} ${y - 124}V${y + 112}"/>`);
    partes.push(`<path d="M${x - 24} ${y + 112}H${x + 24}V${y + 119}H${x - 24}Z" class="lleno"/>`);
    return partes;
  },

  /** Ojo con una flor en lugar de pupila (Marianela). */
  mirada() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [0, 14].map((d) => `<path d="M${x - 172 + d * 1.8} ${y}Q${x} ${y - 190 + d * 2} ${x + 172 - d * 1.8} ${y}Q${x} ${y + 190 - d * 2} ${x - 172 + d * 1.8} ${y}Z"/>`);
    partes.push(`<circle cx="${x}" cy="${y}" r="74" class="tapa"/>`);
    for (let i = 0; i < 12; i++) {
      partes.push(`<path d="M${x} ${y - 18}Q${x - 17} ${y - 44} ${x} ${y - 68}Q${x + 17} ${y - 44} ${x} ${y - 18}Z" transform="rotate(${i * 30} ${x} ${y})"/>`);
    }
    partes.push(`<circle cx="${x}" cy="${y}" r="14" class="lleno"/>`);
    // Pestañas de arriba y abajo
    for (let i = -5; i <= 5; i++) {
      const alto = 101 - i * i * 2.6;
      for (const lado of [-1, 1]) partes.push(`<path d="M${x + i * 25} ${n(y + lado * alto)}L${x + i * 31} ${n(y + lado * (alto + 34))}"/>`);
    }
    return partes;
  },

  /** Navío de línea con las velas desplegadas (Trafalgar). */
  navio() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [];
    // Palos, con tres velas cada uno
    for (const [dx, alto, ancho] of [[-78, 205, 32], [0, 240, 40], [78, 205, 32]]) {
      const pie = y + 72;
      partes.push(`<path d="M${x + dx} ${pie}V${pie - alto}"/>`);
      partes.push(`<path d="M${x + dx} ${pie - alto}l22 7l-22 7Z" class="lleno"/>`);
      const tramo = (alto - 32) / 3;
      for (let i = 0; i < 3; i++) {
        const arriba = n(pie - alto + 20 + i * tramo);
        const abajo = n(arriba + tramo - 7);
        const a = ancho * (0.62 + i * 0.16);
        const b = ancho * (0.76 + i * 0.16);
        partes.push(`<path d="M${n(x + dx - a)} ${arriba}H${n(x + dx + a)}Q${n(x + dx + b + 7)} ${n((arriba + abajo) / 2)} ${n(x + dx + b)} ${abajo}Q${x + dx} ${n(abajo - 12)} ${n(x + dx - b)} ${abajo}Q${n(x + dx - a + 3)} ${n((arriba + abajo) / 2)} ${n(x + dx - a)} ${arriba}Z" class="tapa"/>`);
      }
    }
    partes.push(`<path d="M${x + 128} ${y + 80}L${x + 182} ${y + 38}M${x + 78} ${y - 110}L${x + 176} ${y + 43}"/>`);
    // Casco con dos filas de cañones
    partes.push(`<path d="M${x - 142} ${y + 56}L${x - 108} ${y + 72}H${x + 136}Q${x + 126} ${y + 118} ${x + 104} ${y + 132}H${x - 118}Q${x - 138} ${y + 100} ${x - 142} ${y + 56}Z" class="tapa"/>`);
    partes.push(`<path d="M${x - 134} ${y + 91}H${x + 131}M${x - 127} ${y + 112}H${x + 121}"/>`);
    for (let i = 0; i < 11; i++) {
      partes.push(`<rect x="${x - 112 + i * 21}" y="${y + 78}" width="8" height="8" class="lleno"/>`);
      if (i < 10) partes.push(`<rect x="${x - 103 + i * 21}" y="${y + 98}" width="8" height="8" class="lleno"/>`);
    }
    for (let fila = 0; fila < 3; fila++) partes.push(`<path d="M${x - 168 + fila * 21} ${y + 138 + fila * 14}${'q10.5 -11 21 0t21 0'.repeat(8 - fila)}"/>`);
    return partes;
  },

  /** Abanico abierto que es también un sol (Insolación). */
  abanico() {
    const { x, y } = CENTRO_ADORNO;
    const eje = y + 118;
    const partes = [];
    const polar = (r, angulo) => `${n(x + r * Math.cos(angulo))} ${n(eje + r * Math.sin(angulo))}`;
    const varillas = 16;
    const angulo = (i) => Math.PI * 1.06 + (i / varillas) * Math.PI * 0.88;
    const arco = (r) => `<path d="M${polar(r, angulo(0))}A${r} ${r} 0 0 1 ${polar(r, angulo(varillas))}"/>`;
    for (const r of [84, 92, 150, 196]) partes.push(arco(r));
    for (let i = 0; i <= varillas; i++) partes.push(`<path d="M${x} ${eje}L${polar(196, angulo(i))}"/>`);
    for (let i = 0; i < varillas; i++) {
      const medio = (angulo(i) + angulo(i + 1)) / 2;
      // Rayos: uno por pliegue, largos y cortos
      partes.push(`<path d="M${polar(196, angulo(i))}L${polar(i % 2 ? 222 : 240, medio)}L${polar(196, angulo(i + 1))}"/>`);
      partes.push(`<path d="M${polar(98, medio)}L${polar(146, angulo(i) + 0.03)}L${polar(146, angulo(i + 1) - 0.03)}Z" class="${i % 2 ? 'tapa' : 'lleno'}"/>`);
      partes.push(`<circle cx="${polar(173, medio).split(' ')[0]}" cy="${polar(173, medio).split(' ')[1]}" r="6"/>`);
    }
    partes.push(`<circle cx="${x}" cy="${eje}" r="13" class="tapa"/><circle cx="${x}" cy="${eje}" r="4" class="lleno"/>`);
    partes.push(`<path d="M${x} ${eje + 13}Q${x + 14} ${eje + 28} ${x} ${eje + 42}"/>`);
    return partes;
  },

  /** Torre cerrada con cadena, bajo las estrellas (La vida es sueño). */
  torre(azar) {
    const { x, y } = CENTRO_ADORNO;
    const suelo = y + 140;
    const partes = [];
    // Estrellas de cuatro puntas a los lados
    for (const [dx, dy] of [[-142, -110], [-98, -58], [-160, -22], [-112, 34], [142, -120], [104, -70], [162, -38], [116, 20]]) {
      const r = n(7 + azar() * 8);
      partes.push(`<path d="M${x + dx} ${y + dy - r}L${x + dx + 2.5} ${y + dy - 2.5}L${n(x + dx + r)} ${y + dy}L${x + dx + 2.5} ${y + dy + 2.5}L${x + dx} ${y + dy + r}L${x + dx - 2.5} ${y + dy + 2.5}L${n(x + dx - r)} ${y + dy}L${x + dx - 2.5} ${y + dy - 2.5}Z" class="lleno"/>`);
    }
    partes.push(`<path d="M${x - 64} ${suelo}L${x - 52} ${y - 104}H${x + 52}L${x + 64} ${suelo}Z" class="tapa"/>`);
    partes.push(`<path d="M${x - 66} ${y - 104}V${y - 158}H${x - 44}V${y - 138}H${x - 22}V${y - 158}H${x + 22}V${y - 138}H${x + 44}V${y - 158}H${x + 66}V${y - 104}Z" class="tapa"/>`);
    for (let fila = 0; fila < 12; fila++) {
      const alto = y - 84 + fila * 19;
      const medio = 52 + ((alto - y + 104) / 244) * 12;
      partes.push(`<path d="M${n(x - medio)} ${alto}H${n(x + medio)}"/>`);
      for (let k = -2; k <= 2; k++) {
        const pieza = x + k * 24 + (fila % 2 ? 12 : 0);
        if (Math.abs(pieza - x) < medio - 5 && fila < 11) partes.push(`<path d="M${pieza} ${alto}V${alto + 19}"/>`);
      }
    }
    // Ventana con rejas y, dentro, la luna
    partes.push(`<path d="M${x - 30} ${y + 24}V${y - 38}A30 30 0 0 1 ${x + 30} ${y - 38}V${y + 24}Z" class="tapa"/>`);
    partes.push(`<path d="M${x + 6} ${y - 40}A20 20 0 1 0 ${x + 6} ${y - 4}A15 15 0 1 1 ${x + 6} ${y - 40}Z" class="lleno"/>`);
    for (const dx of [-15, 0, 15]) partes.push(`<path d="M${x + dx} ${y - (dx ? 64 : 68)}V${y + 24}"/>`);
    // Cadena que cuelga de lado a lado
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const cx = n(x - 100 + t * 200);
      const cy = n(y + 56 + 150 * t * (1 - t));
      const giro = n((Math.atan2(150 * (1 - 2 * t), 200) * 180) / Math.PI);
      partes.push(`<ellipse cx="${cx}" cy="${cy}" rx="13" ry="${i % 2 ? 4 : 7.5}" transform="rotate(${giro} ${cx} ${cy})" class="tapa"/>`);
    }
    partes.push(`<path d="M${x - 180} ${suelo}H${x + 180}"/>`);
    return partes;
  },

  /** Espada que atraviesa una corona ducal (El castigo sin venganza). */
  espada() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [];
    for (let i = 0; i < 40; i++) {
      const a = punto(150, (i / 40) * Math.PI * 2);
      const b = punto(i % 2 ? 160 : 170, (i / 40) * Math.PI * 2);
      partes.push(`<path d="M${a.x} ${a.y}L${b.x} ${b.y}"/>`);
    }
    partes.push(`<circle cx="${x}" cy="${y}" r="142"/>`);
    // Corona: parte de atrás del aro, puntas y joyas
    partes.push(`<ellipse cx="${x}" cy="${y + 34}" rx="88" ry="20"/>`);
    // Espada: hoja, guarda, puño y pomo
    partes.push(`<path d="M${x - 9} ${y - 84}L${x - 7} ${y + 138}L${x} ${y + 160}L${x + 7} ${y + 138}L${x + 9} ${y - 84}Z" class="tapa"/>`);
    partes.push(`<path d="M${x} ${y - 84}V${y + 138}"/>`);
    partes.push(`<path d="M${x - 50} ${y - 96}Q${x} ${y - 78} ${x + 50} ${y - 96}L${x + 46} ${y - 84}Q${x} ${y - 68} ${x - 46} ${y - 84}Z" class="tapa"/>`);
    partes.push(`<path d="M${x - 6} ${y - 88}V${y - 132}H${x + 6}V${y - 88}" class="tapa"/><circle cx="${x}" cy="${y - 141}" r="10" class="tapa"/>`);
    for (let i = 0; i < 4; i++) partes.push(`<path d="M${x - 6} ${y - 96 - i * 9}L${x + 6} ${y - 102 - i * 9}"/>`);
    // Frente de la corona, que tapa la hoja
    partes.push(`<path d="M${x - 88} ${y + 34}L${x - 108} ${y - 34}L${x - 62} ${y + 18}L${x - 44} ${y - 40}L${x} ${y + 22}L${x + 44} ${y - 40}L${x + 62} ${y + 18}L${x + 108} ${y - 34}L${x + 88} ${y + 34}V${y + 62}A88 20 0 0 1 ${x - 88} ${y + 62}Z" class="tapa"/>`);
    partes.push(`<path d="M${x - 88} ${y + 34}A88 20 0 0 0 ${x + 88} ${y + 34}"/>`);
    for (const [dx, dy] of [[-108, -42], [-44, -48], [44, -48], [108, -42]]) partes.push(`<circle cx="${x + dx}" cy="${y + dy}" r="7" class="lleno"/>`);
    for (const [dx, dy] of [[-60, 62], [-21, 67], [21, 67], [60, 62]]) partes.push(`<path d="M${x + dx} ${y + dy - 8}l8 8l-8 8l-8 -8Z" class="lleno"/>`);
    return partes;
  },

  /** Jaula abierta y el pájaro fuera (El sí de las niñas). */
  jaula() {
    const { x, y } = CENTRO_ADORNO;
    const pie = y + 116;
    const partes = [`<circle cx="${x}" cy="${y - 152}" r="11"/>`];
    // Barrotes: rectos abajo y curvados hacia la punta de la cúpula
    for (let i = -5; i <= 5; i++) {
      const dx = i * 18;
      if (i >= 1 && i <= 3) partes.push(`<path d="M${x + dx} ${y - 14}V${y - 50}Q${x + dx} ${y - 122} ${x} ${y - 140}M${x + dx} ${pie}V${y + 76}"/>`);
      else partes.push(`<path d="M${x + dx} ${pie}V${y - 50}Q${x + dx} ${y - 122} ${x} ${y - 140}"/>`);
    }
    partes.push(`<path d="M${x - 90} ${y - 50}H${x + 90}"/>`);
    // Hueco de la puerta y puerta abierta hacia fuera
    partes.push(`<path d="M${x + 12} ${y - 14}H${x + 60}V${y + 76}H${x + 12}Z"/>`);
    partes.push(`<path d="M${x + 60} ${y - 14}L${x + 122} ${y - 2}V${y + 94}L${x + 60} ${y + 76}Z" class="tapa"/>`);
    for (const t of [0.33, 0.66]) partes.push(`<path d="M${n(x + 60 + 62 * t)} ${n(y - 14 + 12 * t)}V${n(y + 76 + 18 * t)}"/>`);
    partes.push(`<path d="M${x - 102} ${pie}H${x + 102}V${pie + 14}H${x - 102}ZM${x - 84} ${pie + 14}H${x + 84}V${pie + 24}H${x - 84}Z" class="tapa"/>`);
    // Columpio vacío
    partes.push(`<path d="M${x - 52} ${y - 100}V${y + 14}M${x - 20} ${y - 120}V${y + 14}"/><path d="M${x - 58} ${y + 12}H${x - 14}V${y + 18}H${x - 58}Z" class="lleno"/>`);
    // Pájaro que se va volando
    partes.push(`<path d="M${x + 104} ${y - 92}Q${x + 122} ${y - 104} ${x + 140} ${y - 98}Q${x + 132} ${y - 132} ${x + 106} ${y - 146}Q${x + 146} ${y - 144} ${x + 158} ${y - 106}Q${x + 170} ${y - 116} ${x + 180} ${y - 108}L${x + 190} ${y - 104}L${x + 179} ${y - 100}Q${x + 168} ${y - 78} ${x + 136} ${y - 82}Q${x + 120} ${y - 80} ${x + 104} ${y - 92}Z" class="lleno"/>`);
    return partes;
  },

  /** Camino entre campos, con un olmo seco y el sol al fondo (Antonio Machado). */
  camino() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [`<circle cx="${x - 34}" cy="${y - 52}" r="58"/>`, `<circle cx="${x - 34}" cy="${y - 52}" r="48"/>`];
    // Sierra al fondo
    partes.push(`<path d="M${x - 180} ${y}L${x - 128} ${y - 44}L${x - 92} ${y - 18}L${x - 40} ${y - 62}L${x + 14} ${y - 14}L${x + 62} ${y - 46}L${x + 180} ${y + 6}V${y + 20}H${x - 180}Z" class="tapa"/>`);
    // Lomas, de la más lejana a la más cercana
    partes.push(`<path d="M${x - 180} ${y + 22}Q${x - 80} ${y - 22} ${x + 20} ${y + 12}Q${x + 100} ${y + 36} ${x + 180} ${y + 10}V${y + 150}H${x - 180}Z" class="tapa"/>`);
    // Surcos
    for (let i = 0; i < 5; i++) {
      partes.push(`<path d="M${x - 180} ${y + 50 + i * 23}Q${x - 130} ${y + 34 + i * 23} ${x - 66 - i * 7} ${y + 38 + i * 24}"/>`);
      partes.push(`<path d="M${x + 180} ${y + 48 + i * 23}Q${x + 120} ${y + 38 + i * 23} ${x + 52 + i * 15} ${y + 46 + i * 23}"/>`);
    }
    // Camino que se estrecha hasta perderse
    partes.push(`<path d="M${x - 74} ${y + 150}C${x - 30} ${y + 100} ${x - 62} ${y + 70} ${x - 8} ${y + 50}C${x + 24} ${y + 38} ${x + 2} ${y + 22} ${x + 18} ${y + 11}L${x + 24} ${y + 13}C${x + 16} ${y + 26} ${x + 54} ${y + 40} ${x + 28} ${y + 62}C${x + 6} ${y + 82} ${x + 66} ${y + 104} ${x + 62} ${y + 150}Z" class="lleno"/>`);
    // Olmo seco, con una sola rama verde
    partes.push(`<path d="M${x + 112} ${y + 74}Q${x + 120} ${y + 20} ${x + 112} ${y - 34}L${x + 84} ${y - 82}M${x + 114} ${y - 6}L${x + 148} ${y - 62}L${x + 144} ${y - 98}M${x + 148} ${y - 62}L${x + 172} ${y - 82}M${x + 112} ${y - 34}L${x + 122} ${y - 88}L${x + 110} ${y - 122}M${x + 122} ${y - 88}L${x + 136} ${y - 120}M${x + 97} ${y - 60}L${x + 72} ${y - 62}M${x + 84} ${y - 82}L${x + 88} ${y - 110}M${x + 126} ${y + 74}Q${x + 130} ${y + 24} ${x + 122} ${y - 18}"/>`);
    for (const [dx, dy, giro] of [[66, -64, -100], [70, -70, -50], [72, -54, -140]]) {
      partes.push(`<path d="M${x + dx} ${y + dy}q-6 -9 0 -18q6 9 0 18Z" transform="rotate(${giro} ${x + dx} ${y + dy})" class="lleno"/>`);
    }
    partes.push(`<path d="M${x - 180} ${y + 150}H${x + 180}"/>`);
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
  const colores = COLORES[obra.tematicas?.[0]] ?? COLORES_NORMALES;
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
    text { font-family: "Cinzel", Georgia, serif; fill: ${colores.texto}; text-anchor: middle; }
    .adorno { fill: none; stroke: ${colores.adorno}; stroke-width: 1.8; stroke-linejoin: round; }
    .adorno .lleno { fill: ${colores.adorno}; stroke: none; }
    .adorno .tapa { fill: ${colores.fondo}; }
  </style>
  <rect width="${ANCHO}" height="${ALTO}" fill="${colores.fondo}"/>
  <rect x="28" y="28" width="${ANCHO - 56}" height="${ALTO - 56}" fill="none" stroke="${colores.adorno}" stroke-width="1.5"/>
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
