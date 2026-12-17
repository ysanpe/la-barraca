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
  'Literatura hispanoamericana': {
    fondo: '#22374d', // azul apagado
    texto: '#f6ecd2', // crema
    adorno: '#d8b25c', // dorado
  },
  'Literatura en alemán': {
    fondo: '#dd9458', // naranja apagado, más suave que el de la barraca del inicio
    texto: '#12352b', // verde muy oscuro
    adorno: '#1f4a3d', // verde botella
  },
  'Literatura en francés': {
    fondo: '#b3c3c6', // azul grisáceo claro
    texto: '#33141c', // granate casi negro
    adorno: '#74283a', // granate
  },
  'Literatura británica': {
    fondo: '#5a1c2e', // burdeos
    texto: '#e6d6ee', // lila muy claro
    adorno: '#b697cf', // morado claro
  },
  'Literatura estadounidense': {
    fondo: '#dfcb97', // trigo
    texto: '#16273f', // azul marino
    adorno: '#2b4a73', // azul vaquero
  },
  'Literatura italiana': {
    fondo: '#2f4a3c', // verde ciprés
    texto: '#f3ead7', // marfil
    adorno: '#dc9468', // terracota
  },
  'Literatura gallega': {
    fondo: '#1f5a6b', // azul de ría
    texto: '#f4efdf', // marfil
    adorno: '#a5d3c8', // verde agua
  },
  'Literatura vasca': {
    fondo: '#9c3f2a', // teja
    texto: '#fbf0dc', // crema
    adorno: '#f2c98e', // paja
  },
};

// Los relatos de horror de Lovecraft tienen los suyos, aunque estén en la colección estadounidense
const COLORES_HORROR = {
  fondo: '#0d1211', // casi negro, con un punto verde
  texto: '#e8dfc8', // hueso
  adorno: '#6f9480', // verde apagado
};
const COLORES_POR_AUTOR = { 'Lovecraft, H. P. (Howard Phillips)': COLORES_HORROR };

// Adorno de cada obra (se dibujan más abajo, en ADORNOS)
const ADORNO_POR_OBRA = {
  70652: 'picos', // At the Mountains of Madness
  50133: 'monolitos', // The Dunwich Horror
  68236: 'meteorito', // The Colour Out of Space
  73233: 'cristal', // The Haunter of the Dark
  31469: 'casa', // The Shunned House
  68553: 'procesion', // The Festival
  70478: 'llave', // The Silver Key
  72665: 'luna', // Romancero gitano
  14765: 'guitarra', // El Gaucho Martín Fierro
  17340: 'mirada', // Marianela
  16961: 'navio', // Trafalgar
  52597: 'abanico', // Insolación
  54436: 'torre', // La vida es sueño
  78160: 'espada', // El castigo sin venganza
  50027: 'jaula', // El sí de las niñas
  68525: 'camino', // Poesías completas, de Machado
  22367: 'puerta', // Die Verwandlung
  69327: 'balanza', // Der Prozess
  24173: 'cerradura', // Brennendes Geheimnis
  46184: 'rosa', // Frau Jenny Treibel
  45798: 'haya', // Die Judenbuche
  35312: 'violin', // Aus dem Leben eines Taugenichts
  17362: 'olla', // Der Goldene Topf
  48359: 'ventana', // Madame Bovary
  6838: 'reja', // Le Dernier Jour d'un condamné
  55860: 'tejados', // Le Père Goriot
  54873: 'nautilo', // Vingt mille lieues sous les mers
  5781: 'alameda', // Le Grand Meaulnes
  62100: 'pentagrama', // Un amour de Swann
  11131: 'faro', // Pierre et Jean
  34204: 'fuego', // La Petite Fadette
  18797: 'medallon', // La Princesse de Clèves
  49836: 'farola', // Niebla
  44358: 'colmena', // La tía Tula
  68154: 'calavera', // Tirano Banderas
  68745: 'espejo', // Luces de bohemia
  57781: 'barraca', // Cañas y barro
  75703: 'veleta', // Libro de poemas
  13507: 'vibora', // Cuentos de amor de locura y de muerte
  74087: 'libro', // Respuesta a sor Filotea de la Cruz
  75126: 'canaveral', // Sab
  52894: 'cisne', // Azul...
  16082: 'campanario', // Angelina
  62564: 'oasis', // Oasis en la vida
  10825: 'estrella', // La Navidad en las montañas
  62952: 'mate', // El casamiento de Laucha
  21282: 'balcon', // Tradiciones peruanas
  1342: 'mansion', // Pride and Prejudice
  43: 'frasco', // Strange Case of Dr Jekyll and Mr Hyde
  71865: 'campanadas', // Mrs. Dalloway
  41445: 'rayo', // Frankenstein
  1260: 'vela', // Jane Eyre
  768: 'paramo', // Wuthering Heights
  421: 'cardo', // Kidnapped
  550: 'rueca', // Silas Marner
  10052: 'ruina', // The Open Door
  37106: 'paraguas', // Little Women
  160: 'gaviota', // The Awakening
  11231: 'tintero', // Bartleby, the Scrivener
  4517: 'copo', // Ethan Frome
  25344: 'letra', // The Scarlet Letter
  1952: 'papel', // The Yellow Wallpaper
  17489: 'candelabros', // Les Misérables
  2000: 'molino', // Don Quijote de la Mancha
  320: 'jarro', // Lazarillo de Tormes
  1012: 'circulos', // La Divina Commedia
  64465: 'pluma', // Novelas ejemplares y amorosas
  61202: 'naipes', // Novelas ejemplares
  32315: 'dados', // El Buscón
  1619: 'escala', // La Celestina
  45334: 'lago', // I promessi sposi
  900001: 'fuente', // Decameron
  900003: 'palacio', // Il libro del Cortegiano
  900004: 'ruleta', // Il fu Mattia Pascal
  900005: 'provvidenza', // I Malavoglia
  70984: 'ribera', // En las orillas del Sar
  59037: 'pandereta', // Cantares gallegos
  65703: 'ramallo', // Follas novas
  900006: 'helecho', // Garoa
  1513: 'rosaConEspinas', // Romeo and Juliet
  1533: 'daga', // Macbeth
  1531: 'panuelo', // Othello
  1524: 'corona', // Hamlet
  60198: 'aperos', // Fuente Ovejuna
  900007: 'abanicoPintado', // Los empeños de una casa
  1041: 'arena', // Sonnets
  26: 'manzana', // Paradise Lost
  16950: 'cesta', // Goblin Market
  1065: 'cuervo', // The Raven
  12242: 'abeja', // Poems, de Dickinson
  900008: 'tulipan', // Miss Lulu Bett
  6099: 'lirio', // Les Fleurs du mal
  20498: 'botella', // Le Médecin malgré lui
  55236: 'volcan', // Canti
  18457: 'siluetas', // Sei personaggi in cerca d'autore
  900009: 'plancha', // La locandiera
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

// Autoras que Gutenberg cataloga de una forma distinta a la habitual
const NOMBRES_HABITUALES = {
  'Juana Inés de la Cruz, Sister': 'Sor Juana Inés de la Cruz',
  'Oliphant, Mrs. (Margaret)': 'Margaret Oliphant',
  'Rossetti, Christina Georgina': 'Christina Rossetti',
  'Shelley, Mary Wollstonecraft': 'Mary Shelley',
};

/**
 * "Lovecraft, H. P. (Howard Phillips)" → "H. P. Lovecraft"
 * Los títulos nobiliarios se quitan: "Pardo Bazán, Emilia, condesa de" → "Emilia Pardo Bazán"
 * y "Eichendorff, Joseph, Freiherr von" → "Joseph von Eichendorff"
 */
function nombreParaPortada(nombre) {
  if (NOMBRES_HABITUALES[nombre]) return NOMBRES_HABITUALES[nombre];
  const [apellidos, ...resto] = nombre.replace(/\s*\([^)]*\)/g, '').replace(', Freiherr von', ', von').replace(/, \p{Ll}[^,]* de$/u, '').split(', ');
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

  /** Puerta entreabierta que deja salir la luz (Die Verwandlung). Kafka pidió que no se dibujara el insecto. */
  puerta() {
    const { x, y } = CENTRO_ADORNO;
    const suelo = y + 84;
    const partes = [`<path d="M${x - 180} ${suelo}H${x - 74}M${x + 74} ${suelo}H${x + 180}"/>`];
    // Luz que cae en el suelo
    partes.push(`<path d="M${x + 14} ${suelo}H${x + 62}L${x + 128} ${y + 160}H${x - 6}Z" class="lleno"/>`);
    partes.push(`<path d="M${x - 74} ${suelo}V${y - 165}H${x + 74}V${suelo}M${x - 62} ${suelo}V${y - 153}H${x + 62}V${suelo}"/>`);
    // Hoja de la puerta, girada hacia fuera
    partes.push(`<path d="M${x - 62} ${y - 153}L${x + 14} ${y - 134}V${suelo + 20}L${x - 62} ${suelo}Z" class="tapa"/>`);
    partes.push(`<path d="M${x - 50} ${y - 132}L${x + 3} ${y - 119}V${y - 34}L${x - 50} ${y - 40}ZM${x - 50} ${y - 20}L${x + 3} ${y - 14}V${suelo + 2}L${x - 50} ${suelo - 12}Z"/>`);
    partes.push(`<circle cx="${x + 6}" cy="${y - 24}" r="4" class="lleno"/>`);
    for (let i = 0; i < 4; i++) partes.push(`<path d="M${x + 26 + i * 10} ${y - 140 + i * 2}V${suelo}"/>`);
    return partes;
  },

  /** Balanza desequilibrada en lo alto de una escalera sin final (Der Prozess). */
  balanza() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [];
    for (let i = 0; i < 5; i++) partes.push(`<path d="M${x - 44 - i * 30} ${y + 62 + i * 20}H${x + 44 + i * 30}V${y + 82 + i * 20}H${x - 44 - i * 30}Z"/>`);
    partes.push(`<path d="M${x - 5} ${y + 62}V${y - 112}H${x + 5}V${y + 62}Z" class="tapa"/>`);
    partes.push(`<path d="M${x - 22} ${y + 62}Q${x} ${y + 34} ${x + 22} ${y + 62}Z" class="lleno"/>`);
    // Brazo inclinado, con un plato mucho más bajo que el otro
    partes.push(`<path d="M${x - 124} ${y - 76}L${x + 124} ${y - 132}" stroke-width="5"/>`);
    partes.push(`<circle cx="${x}" cy="${y - 104}" r="12" class="tapa"/><circle cx="${x}" cy="${y - 104}" r="5" class="lleno"/>`);
    for (const [dx, arriba] of [[-124, -76], [124, -132]]) {
      const plato = y + arriba + 88;
      partes.push(`<path d="M${x + dx} ${y + arriba}L${x + dx - 40} ${plato}M${x + dx} ${y + arriba}L${x + dx + 40} ${plato}"/>`);
      partes.push(`<path d="M${x + dx - 46} ${plato}H${x + dx + 46}Q${x + dx} ${plato + 38} ${x + dx - 46} ${plato}Z"${dx < 0 ? ' class="lleno"' : ''}/>`);
    }
    return partes;
  },

  /** Cerradura con una llama dentro: lo que el niño quiere averiguar (Brennendes Geheimnis). */
  cerradura() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [];
    for (let i = 0; i < 40; i++) {
      const giro = (i / 40) * Math.PI * 2;
      const dentro = punto(138, giro);
      const fuera = punto(i % 2 ? 150 : 166, giro);
      partes.push(`<path d="M${dentro.x} ${dentro.y}L${fuera.x} ${fuera.y}"/>`);
    }
    partes.push(`<circle cx="${x}" cy="${y}" r="126"/><circle cx="${x}" cy="${y}" r="116"/>`);
    partes.push(`<path d="M${x - 24} ${y + 8}A50 50 0 1 1 ${x + 24} ${y + 8}L${x + 42} ${y + 90}H${x - 42}Z"/>`);
    partes.push(`<path d="M${x} ${y - 70}C${x + 8} ${y - 44} ${x + 32} ${y - 34} ${x + 22} ${y - 8}C${x + 16} ${y + 8} ${x - 16} ${y + 8} ${x - 22} ${y - 8}C${x - 28} ${y - 26} ${x - 10} ${y - 34} ${x} ${y - 70}Z" class="lleno"/>`);
    for (const [dx, dy] of [[-84, 0], [84, 0]]) partes.push(`<circle cx="${x + dx}" cy="${y + dy}" r="7"/>`);
    return partes;
  },

  /** Rosa con su tallo: la canción que canta Jenny Treibel. */
  rosa() {
    const { x } = CENTRO_ADORNO;
    const y = CENTRO_ADORNO.y - 14;
    const cy = y - 62;
    const partes = [];
    // Tallo y hojas
    partes.push(`<path d="M${x} ${cy + 60}Q${x + 14} ${y + 70} ${x - 4} ${y + 162}"/>`);
    for (const [lado, dy] of [[1, 62], [-1, 96]]) {
      partes.push(`<path d="M${x + 5} ${y + dy + 18}Q${x + lado * 40} ${y + dy - 40} ${x + lado * 104} ${y + dy - 34}Q${x + lado * 76} ${y + dy + 22} ${x + 5} ${y + dy + 18}ZM${x + 5} ${y + dy + 18}Q${x + lado * 50} ${y + dy} ${x + lado * 104} ${y + dy - 34}"/>`);
    }
    // Pétalos: tres coronas, de fuera adentro
    for (const [cuantos, radio, ancho, giroInicial] of [[7, 98, 50, 0], [6, 72, 42, 25], [5, 48, 32, 10]]) {
      for (let i = 0; i < cuantos; i++) {
        partes.push(`<path d="M${x} ${cy}C${x - ancho} ${cy - radio * 0.45} ${x - ancho} ${cy - radio} ${x} ${cy - radio}C${x + ancho} ${cy - radio} ${x + ancho} ${cy - radio * 0.45} ${x} ${cy}Z" transform="rotate(${n(giroInicial + (i * 360) / cuantos)} ${x} ${cy})" class="tapa"/>`);
      }
    }
    partes.push(`<circle cx="${x}" cy="${cy}" r="21" class="lleno"/>`);
    return partes;
  },

  /** Haya solitaria con la marca en el tronco (Die Judenbuche). */
  haya() {
    const { x, y } = CENTRO_ADORNO;
    const suelo = y + 130;
    const partes = [];
    // Copa: hojas repartidas en espiral, sin dibujar las que taparían el tronco
    for (let i = 4; i < 150; i++) {
      const giro = i * 2.39996;
      const radio = 10.2 * Math.sqrt(i);
      const px = n(x + radio * Math.cos(giro) * 1.15);
      const py = n(y - 52 + radio * Math.sin(giro) * 0.86);
      partes.push(`<path d="M${px} ${py + 9}q-7 -9 0 -18q7 9 0 18Z" transform="rotate(${Math.round((giro * 180) / Math.PI) % 360} ${px} ${py})"${i % 5 === 0 ? ' class="lleno"' : ''}/>`);
    }
    partes.push(`<path d="M${x - 40} ${suelo}Q${x - 16} ${suelo - 18} ${x - 15} ${y + 40}L${x - 13} ${y - 10}L${x - 58} ${y - 66}L${x - 4} ${y - 26}L${x + 2} ${y - 92}L${x + 8} ${y - 24}L${x + 60} ${y - 58}L${x + 15} ${y - 4}L${x + 17} ${y + 40}Q${x + 18} ${suelo - 18} ${x + 42} ${suelo}Z" class="tapa"/>`);
    partes.push(`<path d="M${x - 7} ${y + 56}L${x + 8} ${y + 72}M${x + 8} ${y + 56}L${x - 7} ${y + 72}M${x - 7} ${y + 82}H${x + 8}M${x - 7} ${y + 91}H${x + 8}"/>`);
    partes.push(`<path d="M${x - 180} ${suelo}H${x + 180}M${x - 130} ${suelo + 12}H${x + 130}M${x - 80} ${suelo + 24}H${x + 80}"/>`);
    return partes;
  },

  /** Violín delante del sol y unos pájaros: el viaje del Taugenichts. */
  violin() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [`<circle cx="${x}" cy="${y - 10}" r="118"/><circle cx="${x}" cy="${y - 10}" r="108"/>`];
    for (const [dx, dy, t] of [[-150, -110, 1], [-118, -138, 0.7], [142, -120, 0.9]]) {
      partes.push(`<path d="M${x + dx - 18 * t} ${n(y + dy - 8 * t)}q${9 * t} ${-8 * t} ${18 * t} ${8 * t}q${9 * t} ${-16 * t} ${18 * t} ${-8 * t}"/>`);
    }
    // Arco, cruzado por detrás
    partes.push(`<path d="M${x - 120} ${y + 122}L${x + 112} ${y - 112}M${x - 112} ${y + 130}L${x + 118} ${y - 102}M${x - 124} ${y + 118}L${x - 106} ${y + 136}"/>`);
    // Caja: dos lóbulos unidos por una cintura
    partes.push(`<path d="M${x} ${y - 34}C${x + 40} ${y - 36} ${x + 54} ${y - 4} ${x + 36} ${y + 22}C${x + 24} ${y + 38} ${x + 28} ${y + 52} ${x + 44} ${y + 66}C${x + 76} ${y + 98} ${x + 50} ${y + 158} ${x} ${y + 158}C${x - 50} ${y + 158} ${x - 76} ${y + 98} ${x - 44} ${y + 66}C${x - 28} ${y + 52} ${x - 24} ${y + 38} ${x - 36} ${y + 22}C${x - 54} ${y - 4} ${x - 40} ${y - 36} ${x} ${y - 34}Z" class="tapa"/>`);
    partes.push(`<path d="M${x - 8} ${y + 30}V${y - 134}H${x + 8}V${y + 30}Z" class="lleno"/>`);
    partes.push(`<path d="M${x - 7} ${y - 134}Q${x - 8} ${y - 166} ${x + 8} ${y - 164}Q${x + 18} ${y - 158} ${x + 7} ${y - 150}V${y - 134}M${x - 20} ${y - 144}H${x + 20}"/>`);
    for (const lado of [-1, 1]) partes.push(`<path d="M${x + lado * 20} ${y + 46}q${lado * 9} 8 ${lado * 3} 20q${lado * -6} 12 ${lado * 4} 18"/>`);
    partes.push(`<path d="M${x - 17} ${y + 78}H${x + 17}M${x - 3} ${y + 30}V${y + 108}M${x + 3} ${y + 30}V${y + 108}"/><path d="M${x - 7} ${y + 104}H${x + 7}L${x + 4} ${y + 146}H${x - 4}Z" class="lleno"/>`);
    return partes;
  },

  /** Olla de oro de la que sale un lirio, con la serpiente Serpentina (Der Goldene Topf). */
  olla() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [];
    // Destellos
    for (let i = 0; i < 13; i++) {
      const giro = Math.PI + (i / 12) * Math.PI;
      const dentro = { x: n(x + 112 * Math.cos(giro)), y: n(y - 18 + 112 * Math.sin(giro)) };
      const fuera = { x: n(x + (i % 2 ? 130 : 146) * Math.cos(giro)), y: n(y - 18 + (i % 2 ? 130 : 146) * Math.sin(giro)) };
      partes.push(`<path d="M${dentro.x} ${dentro.y}L${fuera.x} ${fuera.y}"/>`);
    }
    // Lirio: tallo, hojas y seis pétalos
    partes.push(`<path d="M${x} ${y + 30}V${y - 62}M${x} ${y + 20}Q${x - 14} ${y - 22} ${x - 52} ${y - 32}Q${x - 40} ${y + 6} ${x} ${y + 24}M${x} ${y + 20}Q${x + 14} ${y - 22} ${x + 52} ${y - 32}Q${x + 40} ${y + 6} ${x} ${y + 24}"/>`);
    for (const giro of [-62, 62, -32, 32, 0]) partes.push(`<path d="M${x} ${y - 56}Q${x - 19} ${y - 92} ${x} ${y - 122}Q${x + 19} ${y - 92} ${x} ${y - 56}Z" transform="rotate(${giro} ${x} ${y - 56})" class="tapa"/>`);
    partes.push(`<circle cx="${x}" cy="${y - 62}" r="6" class="lleno"/>`);
    // Olla
    partes.push(`<path d="M${x - 64} ${y + 38}C${x - 112} ${y + 70} ${x - 92} ${y + 140} ${x - 46} ${y + 146}H${x + 46}C${x + 92} ${y + 140} ${x + 112} ${y + 70} ${x + 64} ${y + 38}Z" class="tapa"/>`);
    partes.push(`<path d="M${x - 78} ${y + 24}H${x + 78}V${y + 38}H${x - 78}Z" class="lleno"/>`);
    partes.push(`<path d="M${x - 48} ${y + 146}L${x - 58} ${y + 164}M${x + 48} ${y + 146}L${x + 58} ${y + 164}"/>`);
    // Serpiente que rodea la olla
    partes.push(`<path d="M${x - 92} ${y + 92}Q${x - 46} ${y + 66} ${x} ${y + 92}T${x + 93} ${y + 88}M${x - 90} ${y + 104}Q${x - 46} ${y + 78} ${x} ${y + 104}T${x + 91} ${y + 100}"/>`);
    partes.push(`<path d="M${x + 92} ${y + 94}Q${x + 136} ${y + 84} ${x + 126} ${y + 42}Q${x + 122} ${y + 22} ${x + 134} ${y + 8}" stroke-width="7"/>`);
    partes.push(`<ellipse cx="${x + 138}" cy="${y}" rx="8" ry="13" transform="rotate(28 ${x + 138} ${y})" class="lleno"/>`);
    return partes;
  },

  /** Ventana con cortinas y un camino al fondo: la espera de Emma (Madame Bovary). */
  ventana() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [`<path d="M${x - 92} ${y + 120}V${y - 60}Q${x - 92} ${y - 150} ${x} ${y - 150}Q${x + 92} ${y - 150} ${x + 92} ${y - 60}V${y + 120}Z"/>`];
    // Paisaje: sol, colinas y camino
    partes.push(`<circle cx="${x + 22}" cy="${y - 34}" r="20" class="lleno"/>`);
    partes.push(`<path d="M${x - 84} ${y + 32}Q${x - 40} ${y - 4} ${x} ${y + 22}T${x + 84} ${y + 12}M${x - 10} ${y + 120}Q${x + 34} ${y + 80} ${x + 4} ${y + 56}Q${x - 14} ${y + 40} ${x + 8} ${y + 22}M${x + 34} ${y + 120}Q${x + 56} ${y + 78} ${x + 16} ${y + 54}Q${x + 2} ${y + 40} ${x + 14} ${y + 20}"/>`);
    partes.push(`<path d="M${x - 84} ${y + 120}V${y - 60}Q${x - 84} ${y - 142} ${x} ${y - 142}Q${x + 84} ${y - 142} ${x + 84} ${y - 60}V${y + 120}M${x} ${y - 142}V${y + 120}M${x - 84} ${y - 62}H${x + 84}"/>`);
    // Cortinas recogidas a los lados
    for (const lado of [-1, 1]) {
      const px = (distancia) => x + lado * distancia;
      partes.push(`<path d="M${px(8)} ${y - 160}Q${px(20)} ${y - 20} ${px(98)} ${y + 24}Q${px(70)} ${y + 80} ${px(76)} ${y + 134}H${px(130)}V${y - 160}Z" class="tapa"/>`);
      for (const pliegue of [34, 60, 86, 110]) partes.push(`<path d="M${px(pliegue)} ${y - 160}Q${px(pliegue + 8)} ${y - 40} ${px(100 + pliegue / 6)} ${y + 22}Q${px(76 + pliegue / 3)} ${y + 80} ${px(78 + pliegue / 2.6)} ${y + 134}"/>`);
      partes.push(`<path d="M${px(92)} ${y + 16}L${px(130)} ${y + 26}V${y + 38}L${px(90)} ${y + 28}Z" class="lleno"/>`);
    }
    partes.push(`<path d="M${x - 146} ${y - 160}H${x + 146}M${x - 110} ${y + 134}H${x + 110}" stroke-width="4"/>`);
    return partes;
  },

  /** Ventanuco con barrotes por el que entra la luz (Le Dernier Jour d'un condamné). */
  reja() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [];
    // Muro de sillares
    for (let fila = 0; fila < 9; fila++) {
      const alto = y - 162 + fila * 36;
      partes.push(`<path d="M${x - 150} ${alto}H${x + 150}"/>`);
      if (fila < 8) for (let i = 0; i <= 5; i++) {
        const px = x - 150 + i * 60 + (fila % 2) * 30;
        if (px <= x + 150) partes.push(`<path d="M${px} ${alto}v36"/>`);
      }
    }
    // Hueco, con el sol detrás
    partes.push(`<path d="M${x - 78} ${y + 72}V${y - 40}A78 78 0 0 1 ${x + 78} ${y - 40}V${y + 72}Z" class="tapa"/>`);
    partes.push(`<path d="M${x - 64} ${y + 60}V${y - 38}A64 64 0 0 1 ${x + 64} ${y - 38}V${y + 60}Z"/>`);
    partes.push(`<circle cx="${x}" cy="${y - 4}" r="26" class="lleno"/>`);
    for (let i = 0; i < 16; i++) {
      const giro = (i * Math.PI) / 8;
      partes.push(`<path d="M${n(x + 33 * Math.cos(giro))} ${n(y - 4 + 33 * Math.sin(giro))}L${n(x + 44 * Math.cos(giro))} ${n(y - 4 + 44 * Math.sin(giro))}"/>`);
    }
    for (const [dx, arriba] of [[-40, 88], [-14, 101], [12, 101], [38, 90]]) partes.push(`<path d="M${x + dx - 3} ${y + 60}V${y - arriba}H${x + dx + 3}V${y + 60}Z" class="tapa"/>`);
    partes.push(`<path d="M${x - 64} ${y + 22}H${x + 64}V${y + 28}H${x - 64}Z" class="tapa"/>`);
    return partes;
  },

  /** Tejados de París con sus chimeneas y la cúpula del Panteón (Le Père Goriot). */
  tejados() {
    const { x, y } = CENTRO_ADORNO;
    const suelo = y + 140;
    const partes = [`<circle cx="${x + 92}" cy="${y - 104}" r="30" class="lleno"/>`];
    // Panteón: linterna, cúpula y columnas
    partes.push(`<path d="M${x - 20} ${y - 162}V${y - 138}M${x - 28} ${y - 150}H${x - 12}M${x - 32} ${y - 112}V${y - 130}Q${x - 20} ${y - 144} ${x - 8} ${y - 130}V${y - 112}"/>`);
    partes.push(`<path d="M${x - 78} ${y - 44}Q${x - 76} ${y - 112} ${x - 20} ${y - 112}Q${x + 36} ${y - 112} ${x + 38} ${y - 44}Z" class="tapa"/><path d="M${x - 50} ${y - 44}Q${x - 48} ${y - 96} ${x - 20} ${y - 112}Q${x + 8} ${y - 96} ${x + 10} ${y - 44}M${x - 20} ${y - 112}V${y - 44}"/>`);
    partes.push(`<path d="M${x - 88} ${y - 44}H${x + 48}V${y - 34}H${x - 88}ZM${x - 80} ${y - 34}V${y + 40}M${x + 40} ${y - 34}V${y + 40}"/>`);
    for (let i = 1; i < 10; i++) partes.push(`<path d="M${x - 80 + i * 12} ${y - 34}V${y + 30}"/>`);
    // Casas: [izquierda, ancho, altura del alero], de atrás adelante
    for (const [dx, ancho, alto] of [[-170, 96, 10], [60, 110, 4], [-100, 104, 44], [-6, 92, 30], [-176, 88, 74], [70, 106, 66], [-92, 168, 88]]) {
      const izquierda = x + dx;
      const alero = y + alto;
      partes.push(`<path d="M${izquierda + 14} ${alero - 34}V${alero - 62}H${izquierda + 34}V${alero - 34}M${izquierda + 10} ${alero - 62}H${izquierda + 38}M${izquierda + 18} ${alero - 62}v-9h4v9M${izquierda + 27} ${alero - 62}v-9h4v9" class="tapa"/>`);
      partes.push(`<path d="M${izquierda} ${alero}L${izquierda + 12} ${alero - 36}H${izquierda + ancho - 12}L${izquierda + ancho} ${alero}V${suelo}H${izquierda}Z" class="tapa"/><path d="M${izquierda} ${alero}H${izquierda + ancho}"/>`);
      for (let vx = 18; vx < ancho - 16; vx += 24) {
        partes.push(`<path d="M${izquierda + vx} ${alero - 10}v-12q5 -6 10 0v12Z"${vx === 42 ? ' class="lleno"' : ''}/>`);
        if (alero + 34 < suelo) partes.push(`<path d="M${izquierda + vx} ${alero + 12}h10v16h-10Z"/>`);
      }
    }
    partes.push(`<path d="M${x - 184} ${suelo}H${x + 184}"/>`);
    return partes;
  },

  /** Concha de nautilo: una espiral con cámaras (Vingt mille lieues sous les mers). */
  nautilo() {
    const { x, y } = CENTRO_ADORNO;
    const VUELTAS = 2.6;
    const total = VUELTAS * Math.PI * 2;
    // Espiral logarítmica: en cada vuelta, el radio se multiplica por 3
    const radio = (giro) => 148 * 3 ** ((giro - total) / (Math.PI * 2));
    const en = (giro, r = radio(giro)) => `${n(x + 18 + r * Math.cos(giro + 0.5))} ${n(y + 6 + r * Math.sin(giro + 0.5))}`;
    const linea = (desde, hasta) => {
      const puntos = [];
      for (let giro = desde; giro <= hasta + 0.001; giro += 0.06) puntos.push(en(giro));
      return `M${puntos.join('L')}`;
    };
    const partes = [`<path d="${linea(0, total)}" stroke-width="3"/>`];
    // Tabiques curvos entre una vuelta y la anterior
    for (let giro = Math.PI * 2; giro < total - 1.1; giro += 0.27) {
      const dentro = radio(giro - Math.PI * 2);
      partes.push(`<path d="M${en(giro)}Q${en(giro + 0.2, (radio(giro) + dentro) / 2)} ${en(giro - 0.02, dentro)}"/>`);
    }
    // Boca de la concha
    partes.push(`<path d="M${en(total)}Q${en(total + 0.16, radio(total) * 0.66)} ${en(total, radio(total - Math.PI * 2))}" stroke-width="3"/>`);
    partes.push(`<circle cx="${x + 18}" cy="${y + 6}" r="5" class="lleno"/>`);
    for (const [dx, dy, r] of [[-150, -118, 8], [-128, -146, 5], [-164, -146, 3.5], [150, 112, 7], [166, 84, 4]]) partes.push(`<circle cx="${x + dx}" cy="${y + dy}" r="${r}"/>`);
    return partes;
  },

  /** Camino entre árboles hacia una casa iluminada: el dominio misterioso (Le Grand Meaulnes). */
  alameda() {
    const { x, y } = CENTRO_ADORNO;
    const suelo = y + 20;
    const partes = [`<circle cx="${x}" cy="${y - 62}" r="84"/><circle cx="${x}" cy="${y - 62}" r="76"/>`];
    // Casa con dos torres
    partes.push(`<path d="M${x - 30} ${suelo}V${y - 26}H${x + 30}V${suelo}Z" class="tapa"/><path d="M${x - 30} ${y - 26}L${x - 20} ${y - 46}H${x + 20}L${x + 30} ${y - 26}Z" class="tapa"/>`);
    for (const lado of [-1, 1]) partes.push(`<path d="M${x + lado * 30 - 9} ${suelo}V${y - 40}h18V${suelo}Z" class="tapa"/><path d="M${x + lado * 30 - 12} ${y - 40}L${x + lado * 30} ${y - 76}L${x + lado * 30 + 12} ${y - 40}Z" class="lleno"/>`);
    for (const dx of [-15, 9]) partes.push(`<path d="M${x + dx} ${y - 8}h6v-10h-6Z" class="lleno"/>`);
    partes.push(`<path d="M${x - 5} ${suelo}v-13q5 -6 10 0v13Z" class="lleno"/>`);
    // Camino
    partes.push(`<path d="M${x - 5} ${suelo}L${x - 74} ${y + 150}M${x + 5} ${suelo}L${x + 74} ${y + 150}M${x - 180} ${y + 150}H${x + 180}M${x - 110} ${suelo}H${x - 8}M${x + 8} ${suelo}H${x + 110}"/>`);
    // Árboles, más grandes cuanto más cerca
    for (const [distancia, t] of [[56, 0.42], [80, 0.6], [110, 0.82], [148, 1.12]]) {
      const pie = n(suelo + (distancia - 40) * 1.1);
      for (const lado of [-1, 1]) {
        const px = x + lado * distancia;
        partes.push(`<path d="M${px} ${n(pie - 60 * t)}C${n(px - 34 * t)} ${n(pie - 66 * t)} ${n(px - 30 * t)} ${n(pie - 150 * t)} ${px} ${n(pie - 196 * t)}C${n(px + 30 * t)} ${n(pie - 150 * t)} ${n(px + 34 * t)} ${n(pie - 66 * t)} ${px} ${n(pie - 60 * t)}Z" class="tapa"/>`);
        partes.push(`<path d="M${px} ${pie}V${n(pie - 170 * t)}"/>`);
        for (const rama of [84, 108, 132]) partes.push(`<path d="M${n(px - 14 * t)} ${n(pie - (rama + 16) * t)}L${px} ${n(pie - rama * t)}L${n(px + 14 * t)} ${n(pie - (rama + 16) * t)}"/>`);
      }
    }
    return partes;
  },

  /** Pentagrama ondulado: la "petite phrase" de la sonata (Un amour de Swann). */
  pentagrama() {
    const { x, y } = CENTRO_ADORNO;
    const altura = (px) => 46 * Math.sin((px - x) / 58);
    const partes = [];
    for (let linea = -2; linea <= 2; linea++) {
      const puntos = [];
      for (let px = x - 180; px <= x + 180; px += 6) puntos.push(`${px} ${n(y + altura(px) + linea * 20)}`);
      partes.push(`<path d="M${puntos.join('L')}"/>`);
    }
    // Notas: [distancia al centro, línea o espacio]; las que van de dos en dos se unen arriba
    const nota = (dx, lugar) => ({ px: x + dx, py: n(y + altura(x + dx) + lugar * 10) });
    const dibujar = ({ px, py }) => partes.push(`<ellipse cx="${px}" cy="${py}" rx="12" ry="8.5" transform="rotate(-22 ${px} ${py})" class="lleno"/>`);
    for (const [a, b] of [[nota(-140, 1), nota(-100, -1)], [nota(-20, 2), nota(20, 0)], [nota(98, 3), nota(138, 1)]]) {
      dibujar(a);
      dibujar(b);
      const alto = Math.min(a.py, b.py) - 74;
      const otro = alto + (a.py < b.py ? 12 : -12);
      partes.push(`<path d="M${a.px + 11} ${a.py - 4}V${n(alto)}M${b.px + 11} ${b.py - 4}V${n(otro)}" stroke-width="2.4"/>`);
      partes.push(`<path d="M${a.px + 10} ${n(alto)}L${b.px + 12} ${n(otro)}v11L${a.px + 10} ${n(alto + 11)}Z" class="lleno"/>`);
    }
    for (const [dx, lugar] of [[-60, 0], [60, -1]]) {
      const suelta = nota(dx, lugar);
      dibujar(suelta);
      partes.push(`<path d="M${suelta.px + 11} ${suelta.py - 4}v-66" stroke-width="2.4"/>`);
    }
    return partes;
  },

  /** Faro y un velero: el puerto de El Havre (Pierre et Jean). */
  faro() {
    const { x, y } = CENTRO_ADORNO;
    const mar = y + 92;
    const faro = x - 58;
    const partes = [];
    // Haces de luz
    for (const [dx, dy] of [[230, -62], [236, -30], [232, 4], [-92, -46], [-96, -18], [-92, 8]]) partes.push(`<path d="M${faro + Math.sign(dx) * 26} ${n(y - 118 + dy * 0.1)}L${faro + dx} ${y - 118 + dy}"/>`);
    // Torre con franjas
    partes.push(`<path d="M${faro - 20} ${y - 92}L${faro - 34} ${mar}H${faro + 34}L${faro + 20} ${y - 92}Z" class="tapa"/>`);
    for (const [arriba, abajo] of [[-56, -18], [22, 58]]) {
      const ancho = (dy) => n(20 + ((dy + 92) * 14) / 184);
      partes.push(`<path d="M${n(faro - ancho(arriba))} ${y + arriba}H${n(faro + ancho(arriba))}L${n(faro + ancho(abajo))} ${y + abajo}H${n(faro - ancho(abajo))}Z" class="lleno"/>`);
    }
    partes.push(`<path d="M${faro - 28} ${y - 100}H${faro + 28}V${y - 92}H${faro - 28}ZM${faro - 15} ${y - 100}V${y - 132}H${faro + 15}V${y - 100}M${faro} ${y - 148}V${y - 164}"/><path d="M${faro - 20} ${y - 132}Q${faro} ${y - 160} ${faro + 20} ${y - 132}Z" class="lleno"/><circle cx="${faro}" cy="${y - 116}" r="7" class="lleno"/>`);
    partes.push(`<path d="M${faro - 88} ${mar}Q${faro - 70} ${mar - 30} ${faro - 36} ${mar - 22}L${faro + 40} ${mar - 18}Q${faro + 66} ${mar - 20} ${faro + 78} ${mar}Z" class="tapa"/>`);
    // Velero
    const barco = x + 98;
    partes.push(`<path d="M${barco - 44} ${mar - 20}H${barco + 48}L${barco + 30} ${mar + 2}H${barco - 32}Z" class="lleno"/><path d="M${barco} ${mar - 20}V${mar - 116}M${barco + 5} ${mar - 108}Q${barco + 44} ${mar - 66} ${barco + 42} ${mar - 28}H${barco + 5}ZM${barco - 5} ${mar - 98}Q${barco - 18} ${mar - 56} ${barco - 38} ${mar - 28}H${barco - 5}Z"/>`);
    // Mar
    for (let fila = 0; fila < 4; fila++) {
      const ancho = 180 - fila * 30;
      partes.push(`<path d="M${x - ancho} ${mar + 8 + fila * 15}${`q15 -9 30 0t30 0`.repeat(ancho / 30)}"/>`);
    }
    return partes;
  },

  /** Los dos candelabros de plata que el obispo regala a Jean Valjean (Les Misérables). */
  candelabros() {
    const { x, y } = CENTRO_ADORNO;
    const base = y + 136;
    const partes = [];
    for (const [cx, alto] of [[x - 78, 0], [x + 78, 0]]) {
      const llama = y - 112 + alto;
      for (let i = 0; i < 16; i++) {
        const giro = (i * Math.PI) / 8;
        const largo = i % 2 ? 50 : 62;
        partes.push(`<path d="M${n(cx + 32 * Math.cos(giro))} ${n(llama + 32 * Math.sin(giro))}L${n(cx + largo * Math.cos(giro))} ${n(llama + largo * Math.sin(giro))}"/>`);
      }
      // Vela, llama y gota de cera
      partes.push(`<path d="M${cx - 11} ${y - 2}V${llama + 24}Q${cx} ${llama + 18} ${cx + 11} ${llama + 24}V${y - 2}Z" class="tapa"/><path d="M${cx + 4} ${llama + 22}V${llama + 46}"/>`);
      partes.push(`<path d="M${cx} ${llama + 18}C${cx - 18} ${llama + 4} ${cx - 8} ${llama - 10} ${cx} ${llama - 26}C${cx + 8} ${llama - 10} ${cx + 18} ${llama + 4} ${cx} ${llama + 18}Z" class="lleno"/>`);
      // Candelabro: platillo, nudos, fuste y pie
      partes.push(`<path d="M${cx - 34} ${y - 2}H${cx + 34}Q${cx + 28} ${y + 14} ${cx + 10} ${y + 16}H${cx - 10}Q${cx - 28} ${y + 14} ${cx - 34} ${y - 2}Z" class="lleno"/>`);
      partes.push(`<path d="M${cx - 7} ${y + 16}Q${cx - 4} ${y + 50} ${cx - 12} ${y + 78}Q${cx - 14} ${y + 104} ${cx - 44} ${base - 10}V${base}H${cx + 44}V${base - 10}Q${cx + 14} ${y + 104} ${cx + 12} ${y + 78}Q${cx + 4} ${y + 50} ${cx + 7} ${y + 16}Z" class="tapa"/>`);
      partes.push(`<ellipse cx="${cx}" cy="${y + 34}" rx="13" ry="7" class="lleno"/><ellipse cx="${cx}" cy="${y + 78}" rx="18" ry="8" class="lleno"/><path d="M${cx - 44} ${base - 10}H${cx + 44}"/>`);
    }
    for (const [ancho, dy] of [[170, 0], [130, 10], [84, 20]]) partes.push(`<path d="M${x - ancho} ${base + dy}H${x + ancho}"/>`);
    return partes;
  },

  /** Molino de viento, con otros dos a lo lejos (Don Quijote). */
  molino() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [`<circle cx="${x + 104}" cy="${y - 78}" r="34" class="lleno"/>`];
    const dibujar = (cx, suelo, escala, giro) => {
      const e = (valor) => valor * escala;
      const eje = suelo - e(158);
      partes.push(`<path d="M${n(cx - e(44))} ${suelo}L${n(cx - e(32))} ${n(eje)}H${n(cx + e(32))}L${n(cx + e(44))} ${suelo}Z" class="tapa"/><path d="M${n(cx - e(40))} ${n(eje)}L${cx} ${n(eje - e(46))}L${n(cx + e(40))} ${n(eje)}Z" class="lleno"/>`);
      if (escala === 1) partes.push(`<path d="M${cx - 13} ${suelo}V${suelo - 34}Q${cx} ${suelo - 48} ${cx + 13} ${suelo - 34}V${suelo}Z" class="lleno"/><rect x="${cx - 7}" y="${suelo - 92}" width="14" height="16" class="lleno"/>`);
      // Aspas: un brazo y una vela de rejilla a un lado
      for (let aspa = 0; aspa < 4; aspa++) {
        const rejilla = [0, 1, 2, 3, 4].map((i) => `M0 ${n(-e(36 + i * 20))}H${n(e(24))}`).join('');
        partes.push(`<g transform="translate(${cx} ${n(eje + e(4))}) rotate(${giro + aspa * 90})"><path d="M0 ${n(-e(28))}H${n(e(24))}V${n(-e(128))}H0Z" class="tapa"/><path d="M0 0V${n(-e(134))}M${n(e(12))} ${n(-e(28))}V${n(-e(128))}${rejilla}"/></g>`);
      }
      partes.push(`<circle cx="${cx}" cy="${n(eje + e(4))}" r="${n(e(8))}" class="lleno"/>`);
    };
    dibujar(x - 142, y + 92, 0.3, 12);
    dibujar(x + 146, y + 96, 0.38, 34);
    dibujar(x - 10, y + 122, 1, 22);
    // Lomas de la Mancha
    partes.push(`<path d="M${x - 200} ${y + 98}Q${x - 130} ${y + 84} ${x - 60} ${y + 118}M${x + 40} ${y + 118}Q${x + 130} ${y + 86} ${x + 200} ${y + 104}"/>`);
    for (const [ancho, dy] of [[200, 122], [164, 134], [118, 146]]) partes.push(`<path d="M${x - ancho} ${y + dy}Q${x} ${y + dy - 10} ${x + ancho} ${y + dy}"/>`);
    return partes;
  },

  /** El jarro de vino del ciego, con la paja larga de Lázaro (Lazarillo de Tormes). */
  jarro() {
    const { x, y } = CENTRO_ADORNO;
    const mesa = y + 118;
    const partes = [];
    // Paja de centeno que sale por la boca
    partes.push(`<path d="M${x - 12} ${y - 60}L${x + 92} ${y - 168}L${x + 99} ${y - 162}L${x - 2} ${y - 56}Z" class="tapa"/><path d="M${x + 38} ${y - 112}L${x + 45} ${y - 106}M${x + 66} ${y - 141}L${x + 73} ${y - 135}"/>`);
    // Asa, cuerpo y cuello
    partes.push(`<path d="M${x + 40} ${y - 62}C${x + 128} ${y - 78} ${x + 132} ${y + 32} ${x + 72} ${y + 48}L${x + 76} ${y + 30}C${x + 108} ${y + 14} ${x + 104} ${y - 52} ${x + 42} ${y - 44}Z" class="lleno"/>`);
    partes.push(`<path d="M${x - 44} ${y - 84}L${x - 38} ${y - 44}C${x - 104} ${y - 10} ${x - 96} ${y + 78} ${x - 48} ${mesa}H${x + 48}C${x + 96} ${y + 78} ${x + 104} ${y - 10} ${x + 38} ${y - 44}L${x + 44} ${y - 84}Z" class="tapa"/>`);
    partes.push(`<ellipse cx="${x}" cy="${y - 84}" rx="44" ry="10" class="tapa"/><path d="M${x - 12} ${y - 82}L${x + 6} ${y - 100}L${x + 14} ${y - 94}L${x + 1} ${y - 81}Z" class="lleno"/><path d="M${x - 38} ${y - 44}Q${x} ${y - 32} ${x + 38} ${y - 44}"/>`);
    // Franja de barro pintado
    partes.push(`<path d="M${x - 82} ${y + 6}Q${x} ${y + 26} ${x + 82} ${y + 6}L${x + 84} ${y + 34}Q${x} ${y + 56} ${x - 84} ${y + 34}Z" class="lleno"/>`);
    for (let i = -3; i <= 3; i++) partes.push(`<circle cx="${x + i * 22}" cy="${n(y + 31 - i * i * 1.2)}" r="5" class="tapa" stroke="none"/>`);
    // Gotas que caen por el agujero del fondo
    for (const [dx, dy, r] of [[-64, 92, 5], [-74, 110, 6]]) partes.push(`<path d="M${x + dx} ${y + dy - r * 2}Q${x + dx + r * 1.6} ${y + dy + r} ${x + dx} ${y + dy + r}Q${x + dx - r * 1.6} ${y + dy + r} ${x + dx} ${y + dy - r * 2}Z" class="lleno"/>`);
    for (const [ancho, dy] of [[176, 0], [140, 11], [92, 22]]) partes.push(`<path d="M${x - ancho} ${mesa + dy}H${x + ancho}"/>`);
    return partes;
  },

  /** Pluma y tintero a la luz de una vela (Novelas ejemplares y amorosas, de María de Zayas). */
  pluma() {
    const { x, y } = CENTRO_ADORNO;
    const mesa = y + 118;
    const partes = [];
    // Vela con su resplandor
    const vela = x + 108;
    for (let i = 0; i < 16; i++) {
      const giro = (i * Math.PI) / 8;
      const largo = i % 2 ? 48 : 60;
      partes.push(`<path d="M${n(vela + 32 * Math.cos(giro))} ${n(y - 52 + 32 * Math.sin(giro))}L${n(vela + largo * Math.cos(giro))} ${n(y - 52 + largo * Math.sin(giro))}"/>`);
    }
    partes.push(`<path d="M${vela} ${y - 32}C${vela - 18} ${y - 46} ${vela - 8} ${y - 60} ${vela} ${y - 76}C${vela + 8} ${y - 60} ${vela + 18} ${y - 46} ${vela} ${y - 32}Z" class="lleno"/>`);
    partes.push(`<path d="M${vela - 13} ${mesa - 18}V${y - 24}Q${vela} ${y - 32} ${vela + 13} ${y - 24}V${mesa - 18}Z" class="tapa"/><path d="M${vela + 5} ${y - 27}V${y + 12}"/><path d="M${vela - 46} ${mesa - 18}H${vela + 46}L${vela + 30} ${mesa}H${vela - 30}Z" class="lleno"/>`);
    // Pluma, metida en el tintero
    partes.push(`<path d="M${x - 46} ${y + 40}C${x - 70} ${y - 40} ${x - 40} ${y - 130} ${x + 34} ${y - 176}C${x + 48} ${y - 110} ${x + 20} ${y - 36} ${x - 38} ${y + 6}Z" class="tapa"/><path d="M${x - 46} ${y + 44}C${x - 40} ${y - 30} ${x - 14} ${y - 110} ${x + 34} ${y - 176}"/>`);
    for (let i = 0; i < 8; i++) {
      const t = i / 8;
      const cx = x - 40 + 52 * t * t + 12 * t;
      const cy = y - 10 - 128 * t;
      partes.push(`<path d="M${n(cx)} ${n(cy)}L${n(cx + 26 - 12 * t)} ${n(cy - 22)}M${n(cx)} ${n(cy)}L${n(cx - 13 + 4 * t)} ${n(cy - 20)}" stroke-width="1.1"/>`);
    }
    partes.push(`<path d="M${x - 64} ${y + 38}H${x - 28}V${y + 52}H${x - 64}Z" class="lleno"/><path d="M${x - 62} ${y + 52}H${x - 30}L${x + 8} ${mesa - 12}V${mesa}H${x - 100}V${mesa - 12}Z" class="tapa"/><path d="M${x - 82} ${y + 84}H${x - 10}L${x + 8} ${mesa - 12}V${mesa}H${x - 100}V${mesa - 12}Z" class="lleno"/>`);
    for (const [ancho, dy] of [[190, 0], [150, 11], [100, 22]]) partes.push(`<path d="M${x - ancho} ${mesa + dy}H${x + ancho}"/>`);
    return partes;
  },

  /** Cartas de la baraja española, las de Rinconete y Cortadillo (Novelas ejemplares). */
  naipes() {
    const { x, y } = CENTRO_ADORNO;
    const oro = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}" class="lleno"/><circle cx="${cx}" cy="${cy}" r="${n(r * 0.62)}" class="tapa"/><circle cx="${cx}" cy="${cy}" r="${n(r * 0.28)}" class="lleno"/>`;
    const copa = (cy) => `<path d="M-30 ${cy - 36}H30Q30 ${cy + 4} 5 ${cy + 8}V${cy + 28}H24V${cy + 36}H-24V${cy + 28}H-5V${cy + 8}Q-30 ${cy + 4} -30 ${cy - 36}Z" class="lleno"/><path d="M-22 ${cy - 24}H22" class="tapa"/>`;
    const espada = `<path d="M0 -84L8 -68V34H-8V-68Z" class="tapa"/><path d="M0 -68V34"/><path d="M-28 34H28V44H-28Z" class="lleno"/><path d="M-5 44H5V68H-5Z" class="tapa"/><circle cx="0" cy="75" r="8" class="lleno"/>`;
    const cartas = [
      [-30, `<g transform="translate(0 -6)">${espada}</g>`],
      [0, copa(-44) + copa(44)],
      [30, oro(0, 0, 26) + oro(-28, -62, 15) + oro(28, -62, 15) + oro(-28, 62, 15) + oro(28, 62, 15)],
    ];
    const partes = cartas.map(([giro, dibujo]) => `<g transform="translate(${x} ${y + 190}) rotate(${giro}) translate(0 -212)"><rect x="-64" y="-104" width="128" height="208" rx="10" class="tapa"/><rect x="-55" y="-95" width="110" height="190" rx="5" stroke-width="1"/>${dibujo}</g>`);
    return partes;
  },

  /** La barca en la que huyen los novios, de noche, y los montes que dejan atrás (I promessi sposi). */
  lago() {
    const { x, y } = CENTRO_ADORNO;
    const orilla = y + 34;
    const partes = [];
    // Los montes: detrás, uno liso; delante, el Resegone, con su cresta de sierra
    partes.push(`<path d="M${x - 200} ${orilla}L${x - 150} ${y - 46}L${x - 112} ${y - 18}L${x - 58} ${y - 92}L${x} ${orilla}Z" class="tapa"/>`);
    partes.push(`<path d="M${x - 70} ${orilla}L${x + 4} ${y - 66}L${x + 16} ${y - 56}L${x + 30} ${y - 104}L${x + 44} ${y - 84}L${x + 58} ${y - 128}L${x + 74} ${y - 98}L${x + 88} ${y - 120}L${x + 104} ${y - 82}L${x + 118} ${y - 94}L${x + 200} ${orilla}Z" class="lleno"/>`);
    // Luna menguante
    partes.push(`<path d="M${x - 118} ${y - 168}A30 30 0 1 0 ${x - 92} ${y - 120}A36 36 0 0 1 ${x - 118} ${y - 168}Z" class="lleno"/>`);
    partes.push(`<path d="M${x - 200} ${orilla}H${x + 200}"/>`);
    // Ondas
    for (const [cx, dy, largo] of [[-140, 26, 70], [120, 22, 90], [-60, 48, 60], [150, 66, 60], [-160, 92, 56], [-60, 128, 110], [80, 134, 80]]) {
      partes.push(`<path d="M${x + cx - largo / 2} ${orilla + dy}q${largo / 8} -6 ${largo / 4} 0t${largo / 4} 0t${largo / 4} 0t${largo / 4} 0"/>`);
    }
    // Barca, con el barquero en la popa y tres pasajeros
    const agua = y + 140;
    partes.push(`<path d="M${x + 66} ${agua - 62}L${x + 138} ${agua + 22}" stroke-width="4"/>`);
    partes.push(`<path d="M${x + 48} ${agua - 22}C${x + 48} ${agua - 58} ${x + 56} ${agua - 74} ${x + 68} ${agua - 74}C${x + 82} ${agua - 74} ${x + 88} ${agua - 54} ${x + 86} ${agua - 22}Z" class="lleno"/><circle cx="${x + 66}" cy="${agua - 86}" r="11" class="lleno"/>`);
    for (const [cx, alto] of [[-66, 34], [-26, 40], [12, 32]]) {
      partes.push(`<path d="M${x + cx - 16} ${agua - 20}C${x + cx - 16} ${agua - alto} ${x + cx - 10} ${agua - alto - 18} ${x + cx} ${agua - alto - 18}C${x + cx + 10} ${agua - alto - 18} ${x + cx + 16} ${agua - alto} ${x + cx + 16} ${agua - 20}Z" class="tapa"/><circle cx="${x + cx}" cy="${agua - alto - 26}" r="9" class="tapa"/>`);
    }
    partes.push(`<path d="M${x - 122} ${agua - 38}Q${x} ${agua - 12} ${x + 118} ${agua - 34}Q${x + 98} ${agua + 12} ${x + 66} ${agua + 14}H${x - 72}Q${x - 104} ${agua + 10} ${x - 122} ${agua - 38}Z" class="lleno"/>`);
    return partes;
  },

  /** La fuente del jardín donde los diez jóvenes cuentan sus historias (Decameron). */
  fuente() {
    const { x, y } = CENTRO_ADORNO;
    const suelo = y + 150;
    const partes = [];
    // Cipreses
    for (const [cx, alto, ancho] of [[-168, 250, 26], [-118, 196, 22], [118, 196, 22], [168, 250, 26]]) {
      partes.push(`<path d="M${x + cx} ${suelo - 14}V${suelo}" stroke-width="5"/><path d="M${x + cx} ${suelo - alto}C${x + cx + ancho} ${suelo - alto * 0.55} ${x + cx + ancho} ${suelo - 34} ${x + cx} ${suelo - 12}C${x + cx - ancho} ${suelo - 34} ${x + cx - ancho} ${suelo - alto * 0.55} ${x + cx} ${suelo - alto}Z" class="lleno"/>`);
    }
    // Agua que cae
    for (const ancho of [22, 46, 70]) {
      for (const lado of [-1, 1]) {
        partes.push(`<path d="M${x} ${y - 96}C${x + lado * ancho * 0.4} ${y - 112 - ancho / 3} ${x + lado * ancho} ${y - 96} ${x + lado * ancho} ${y + (ancho > 50 ? 84 : -8)}"/>`);
      }
    }
    // Tazas y pie
    partes.push(`<path d="M${x - 7} ${y - 98}H${x + 7}V${y - 14}H${x - 7}Z" class="lleno"/>`);
    partes.push(`<path d="M${x - 56} ${y - 10}H${x + 56}Q${x + 46} ${y + 20} ${x + 12} ${y + 24}V${y + 90}H${x - 12}V${y + 24}Q${x - 46} ${y + 20} ${x - 56} ${y - 10}Z" class="lleno"/>`);
    partes.push(`<path d="M${x - 92} ${y + 84}H${x + 92}V${y + 98}H${x - 92}Z" class="lleno"/><path d="M${x - 84} ${y + 98}H${x + 84}L${x + 76} ${suelo}H${x - 76}Z" class="tapa"/>`);
    for (const cx of [-50, -25, 0, 25, 50]) partes.push(`<path d="M${x + cx} ${y + 106}V${suelo - 8}"/>`);
    partes.push(`<path d="M${x - 200} ${suelo}H${x + 200}"/>`);
    return partes;
  },

  /** La fachada del palacio de Urbino, con sus dos torres (Il libro del Cortegiano). */
  palacio() {
    const { x, y } = CENTRO_ADORNO;
    const suelo = y + 160;
    const partes = [];
    partes.push(`<path d="M${x - 186} ${suelo}V${y - 10}H${x + 186}V${suelo}Z" class="tapa"/>`);
    for (const cx of [-158, -124, 124, 158]) {
      for (const cy of [22, 84]) partes.push(`<path d="M${x + cx - 9} ${y + cy + 34}V${y + cy}A9 9 0 0 1 ${x + cx + 9} ${y + cy}V${y + cy + 34}Z" class="lleno"/>`);
    }
    // Torres
    for (const cx of [-76, 76]) {
      partes.push(`<path d="M${x + cx - 27} ${suelo}V${y - 84}H${x + cx + 27}V${suelo}Z" class="tapa"/>`);
      partes.push(`<path d="M${x + cx - 34} ${y - 84}H${x + cx + 34}V${y - 96}H${x + cx - 34}Z" class="lleno"/><path d="M${x + cx - 20} ${y - 96}V${y - 124}H${x + cx + 20}V${y - 96}" class="tapa"/>`);
      partes.push(`<path d="M${x + cx - 26} ${y - 124}H${x + cx + 26}L${x + cx} ${y - 198}Z" class="lleno"/><path d="M${x + cx} ${y - 198}V${y - 216}"/>`);
      for (const cy of [-52, 6, 64, 122]) partes.push(`<path d="M${x + cx - 5} ${y + cy + 20}V${y + cy}H${x + cx + 5}V${y + cy + 20}Z" class="lleno"/>`);
    }
    // Entre las dos, los tres balcones con arco
    partes.push(`<path d="M${x - 49} ${y - 60}H${x + 49}" stroke-width="5"/>`);
    for (const cy of [-40, 28, 96]) {
      partes.push(`<path d="M${x - 24} ${y + cy + 38}V${y + cy + 12}A24 24 0 0 1 ${x + 24} ${y + cy + 12}V${y + cy + 38}Z" class="lleno"/><path d="M${x - 40} ${y + cy + 44}H${x + 40}" stroke-width="5"/>`);
    }
    partes.push(`<path d="M${x - 200} ${suelo}H${x + 200}"/>`);
    return partes;
  },

  /** La ruleta de Montecarlo, donde empieza su segunda vida (Il fu Mattia Pascal). */
  ruleta() {
    const { x, y } = CENTRO_ADORNO;
    const CASILLAS = 37;
    const punto = (radio, i) => {
      const giro = (i * 2 * Math.PI) / CASILLAS - Math.PI / 2;
      return `${n(x + radio * Math.cos(giro))} ${n(y + radio * Math.sin(giro))}`;
    };
    const partes = [`<circle cx="${x}" cy="${y}" r="182" class="tapa"/><circle cx="${x}" cy="${y}" r="168"/>`];
    for (let i = 0; i < CASILLAS; i++) {
      const casilla = `M${punto(168, i)}A168 168 0 0 1 ${punto(168, i + 1)}L${punto(118, i + 1)}A118 118 0 0 0 ${punto(118, i)}Z`;
      partes.push(`<path d="${casilla}"${i % 2 ? ' class="lleno"' : ''}/>`);
    }
    partes.push(`<circle cx="${x}" cy="${y}" r="118"/><circle cx="${x}" cy="${y}" r="78"/>`);
    // Bola
    partes.push(`<circle cx="${n(x + 98 * Math.cos(-0.7))}" cy="${n(y + 98 * Math.sin(-0.7))}" r="10" class="lleno"/>`);
    // Cruceta
    for (const giro of [0, 90, 180, 270]) {
      partes.push(`<g transform="translate(${x} ${y}) rotate(${giro + 22})"><path d="M-6 0L-4 -56H4L6 0Z" class="lleno"/><circle cx="0" cy="-60" r="9" class="lleno"/></g>`);
    }
    partes.push(`<circle cx="${x}" cy="${y}" r="22" class="tapa"/><circle cx="${x}" cy="${y}" r="10" class="lleno"/>`);
    return [`<g transform="translate(${x} ${y + 14}) scale(0.86) translate(${-x} ${-y})">${partes.join('')}</g>`];
  },

  /** La Provvidenza, la barca de la familia, con un ojo pintado en la proa (I Malavoglia). */
  provvidenza() {
    const { x, y } = CENTRO_ADORNO;
    const agua = y + 120;
    const partes = [];
    // Farallones de Aci Trezza, al fondo
    partes.push(`<path d="M${x - 196} ${agua - 6}L${x - 182} ${y + 18}L${x - 164} ${y - 22}L${x - 148} ${y + 30}L${x - 130} ${agua - 6}Z" class="tapa"/><path d="M${x + 138} ${agua - 6}L${x + 150} ${y + 44}L${x + 166} ${y + 14}L${x + 182} ${y + 52}L${x + 196} ${agua - 6}Z" class="tapa"/>`);
    // Mástil, antena y vela latina
    partes.push(`<path d="M${x - 10} ${y + 64}V${y - 148}" stroke-width="6"/>`);
    partes.push(`<path d="M${x + 112} ${y - 190}C${x + 122} ${y - 100} ${x + 96} ${y - 10} ${x + 58} ${y + 46}Q${x - 40} ${y + 50} ${x - 112} ${y + 16}Z" class="lleno"/><path d="M${x - 124} ${y + 26}L${x + 122} ${y - 204}" stroke-width="6"/>`);
    partes.push(`<path d="M${x + 58} ${y + 46}L${x + 104} ${y + 66}"/>`);
    // Casco
    partes.push(`<path d="M${x - 148} ${y + 46}Q${x} ${y + 92} ${x + 138} ${y + 54}Q${x + 124} ${y + 128} ${x + 84} ${y + 142}H${x - 84}Q${x - 132} ${y + 124} ${x - 148} ${y + 46}Z" class="tapa"/><path d="M${x - 148} ${y + 46}Q${x} ${y + 92} ${x + 138} ${y + 54}L${x + 134} ${y + 72}Q${x} ${y + 110} ${x - 143} ${y + 66}Z" class="lleno"/>`);
    partes.push(`<path d="M${x - 128} ${y + 94}Q${x - 108} ${y + 78} ${x - 84} ${y + 98}Q${x - 106} ${y + 110} ${x - 128} ${y + 94}Z"/><circle cx="${x - 106}" cy="${y + 95}" r="6" class="lleno"/>`);
    // Olas, que tapan la parte de abajo del casco
    for (const [dy, inicio] of [[0, -200], [22, -184], [44, -200]]) {
      const ondas = Array.from({ length: dy === 22 ? 9 : 10 }, () => 'q10 -14 20 0t20 0').join('');
      partes.push(`<path d="M${x + inicio} ${agua + dy + 12}${ondas}${dy === 0 ? `V${agua + 40}H${x - 200}Z" class="tapa" stroke="none` : ''}"/>`);
      if (dy === 0) partes.push(`<path d="M${x + inicio} ${agua + 12}${ondas}"/>`);
    }
    return partes;
  },

  /** El río entre dos robles, con un puente de piedra al fondo (En las orillas del Sar). */
  ribera() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [];
    // Puente de dos arcos
    partes.push(`<path d="M${x - 130} ${y + 6}Q${x} ${y - 44} ${x + 130} ${y + 6}V${y + 34}H${x + 84}A40 40 0 0 0 ${x + 8} ${y + 34}H${x - 8}A40 40 0 0 0 ${x - 84} ${y + 34}H${x - 130}Z" class="tapa"/>`);
    partes.push(`<path d="M${x - 130} ${y - 8}Q${x} ${y - 58} ${x + 130} ${y - 8}"/>`);
    // Orillas y corriente, que se ensancha hacia abajo
    partes.push(`<path d="M${x - 88} ${y + 34}Q${x - 70} ${y + 90} ${x - 150} ${y + 176}M${x + 88} ${y + 34}Q${x + 80} ${y + 90} ${x + 150} ${y + 176}"/>`);
    for (const [dx, dy, largo] of [[-46, 58, 40], [22, 72, 48], [-62, 98, 56], [30, 114, 60], [-84, 140, 70], [12, 156, 84]]) {
      partes.push(`<path d="M${x + dx} ${y + dy}q${largo / 4} -9 ${largo / 2} 0t${largo / 2} 0"/>`);
    }
    // Un roble en cada orilla: tronco y copa de lóbulos
    for (const lado of [-1, 1]) {
      const a = x + lado * 152;
      partes.push(`<path d="M${a - 9} ${y + 92}Q${a - 3} ${y + 40} ${a - 8} ${y - 30}H${a + 8}Q${a + 3} ${y + 40} ${a + 9} ${y + 92}Z" class="lleno"/>`);
      partes.push(`<path d="M${a - 44} ${y - 22}a28 28 0 0 1 -6 -50a32 32 0 0 1 24 -48a34 34 0 0 1 52 0a32 32 0 0 1 24 48a28 28 0 0 1 -6 50q-22 14 -44 2q-22 12 -44 -2Z" class="tapa"/>`);
      partes.push(`<path d="M${a} ${y - 30}V${y - 88}M${a} ${y - 46}l-20 -18M${a} ${y - 58}l20 -18"/>`);
    }
    return partes;
  },

  /** Pandereta con sonajas y cintas, como las que acompañan las coplas (Cantares gallegos). */
  pandereta() {
    const { x } = CENTRO_ADORNO;
    const y = CENTRO_ADORNO.y - 22;
    const partes = [];
    // Cintas, por detrás del aro
    for (const [dx, cae] of [[-34, 178], [-8, 196], [20, 172]]) {
      partes.push(`<path d="M${x + dx} ${y + 96}q-18 ${(cae - 96) / 3} 0 ${(cae - 96) / 1.6}t-4 ${cae - 96 - (cae - 96) / 1.6}l18 -8q14 -${(cae - 96) / 4} 0 -${(cae - 96) / 2}t2 -${(cae - 96) / 2}Z" class="lleno"/>`);
    }
    partes.push(`<circle cx="${x}" cy="${y - 20}" r="136" class="tapa"/><circle cx="${x}" cy="${y - 20}" r="102"/>`);
    // Sonajas: dos platillos en cada hueco del aro
    for (let i = 0; i < 8; i++) {
      partes.push(`<g transform="rotate(${i * 45 + 22.5} ${x} ${y - 20})"><rect x="${x - 25}" y="${y - 150}" width="50" height="22" rx="4" class="tapa"/><ellipse cx="${x - 8}" cy="${y - 139}" rx="5" ry="15" class="lleno"/><ellipse cx="${x + 8}" cy="${y - 139}" rx="5" ry="15" class="lleno"/></g>`);
    }
    // Flor de seis pétalos pintada en el parche
    for (let i = 0; i < 6; i++) {
      partes.push(`<path d="M${x} ${y - 20}Q${x - 26} ${y - 56} ${x} ${y - 94}Q${x + 26} ${y - 56} ${x} ${y - 20}Z" transform="rotate(${i * 60} ${x} ${y - 20})"/>`);
    }
    partes.push(`<circle cx="${x}" cy="${y - 20}" r="9" class="lleno"/>`);
    return partes;
  },

  /** Una rama con hojas nuevas; algunas ya se caen (Follas novas). */
  ramallo() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [`<path d="M${x - 70} ${y + 176}Q${x - 20} ${y + 60} ${x} ${y - 20}T${x + 46} ${y - 150}" stroke-width="5"/>`];
    const hoja = (hx, hy, giro, largo, llena) =>
      `<g transform="translate(${hx} ${hy}) rotate(${giro})"><path d="M0 0Q${largo * 0.36} ${-largo * 0.34} ${largo} 0Q${largo * 0.36} ${largo * 0.34} 0 0Z"${llena ? ' class="lleno"' : ''}/>${llena ? '' : `<path d="M0 0H${largo * 0.86}"/>`}</g>`;
    const hojas = [[-48, 124, -158, 92, 0], [-36, 92, -18, 104, 1], [-22, 58, -164, 112, 1], [-10, 20, -24, 116, 0], [1, -22, -158, 108, 0], [12, -60, -30, 100, 1], [24, -98, -150, 84, 1], [36, -126, -34, 70, 0], [46, -150, -78, 56, 0]];
    for (const [dx, dy, giro, largo, llena] of hojas) partes.push(hoja(x + dx, y + dy, giro, largo, llena));
    partes.push(hoja(x + 74, y + 112, 38, 62, 0), hoja(x + 34, y + 160, 12, 54, 1));
    return partes;
  },

  /** Hoja de helecho, «garo» en euskera, con un brote enrollado (Garoa). */
  helecho() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [];
    // Nervio central, algo curvado. Las pinnas menguan hacia la punta
    const punto = (t) => ({ x: x + 46 * Math.sin(t * 1.9) - 30, y: y + 176 - 340 * t });
    const nervio = Array.from({ length: 21 }, (_, i) => punto(i / 20)).map((p, i) => `${i ? 'L' : 'M'}${n(p.x)} ${n(p.y)}`).join('');
    partes.push(`<path d="${nervio}" stroke-width="5"/>`);
    for (let i = 0; i < 12; i++) {
      const t = 0.2 + (i / 12) * 0.78;
      const p = punto(t);
      const largo = 128 * Math.pow(1 - (t - 0.2) / 0.86, 0.8) + 8;
      for (const lado of [-1, 1]) {
        partes.push(`<path d="M0 0Q${n(largo * 0.4)} ${n(-largo * 0.15)} ${n(largo)} ${n(-largo * 0.16)}Q${n(largo * 0.5)} ${n(largo * 0.05)} 0 0Z" transform="translate(${n(p.x)} ${n(p.y)}) scale(${lado} 1) rotate(-20)" class="lleno"/>`);
      }
    }
    // Brote
    partes.push(`<path d="M${x + 20} ${y + 176}Q${x + 60} ${y + 130} ${x + 104} ${y + 118}C${x + 160} ${y + 104} ${x + 158} ${y + 46} ${x + 118} ${y + 50}C${x + 88} ${y + 54} ${x + 94} ${y + 92} ${x + 118} ${y + 86}C${x + 132} ${y + 82} ${x + 128} ${y + 66} ${x + 118} ${y + 69}" stroke-width="5"/>`);
    return partes;
  },

  /** Una rosa, que con otro nombre olería igual de bien (Romeo and Juliet). */
  rosaConEspinas() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [`<path d="M${x} ${y + 10}Q${x + 22} ${y + 90} ${x - 12} ${y + 186}" stroke-width="5"/>`];
    const hoja = (hx, hy, giro, largo) => `<g transform="translate(${hx} ${hy}) rotate(${giro})"><path d="M0 0Q${largo * 0.4} ${-largo * 0.36} ${largo} 0Q${largo * 0.4} ${largo * 0.36} 0 0Z" class="lleno"/></g>`;
    partes.push(hoja(x + 9, y + 92, -28, 108), hoja(x + 5, y + 124, 208, 100));
    partes.push(`<path d="M${x + 9} ${y + 62}l15 -6l-13 18Z" class="lleno"/><path d="M${x - 1} ${y + 154}l-16 -5l12 17Z" class="lleno"/>`);
    // Sépalos y pétalos, de fuera adentro
    for (const giro of [-52, 0, 52]) partes.push(`<path d="M0 0Q-16 30 0 58Q16 30 0 0Z" transform="translate(${x} ${y - 2}) rotate(${giro})" class="lleno"/>`);
    for (let i = 0; i < 5; i++) partes.push(`<path d="M0 12C-62 -12 -66 -92 0 -104C66 -92 62 -12 0 12Z" transform="translate(${x} ${y - 72}) rotate(${i * 72 + 36})" class="tapa"/>`);
    for (let i = 0; i < 5; i++) partes.push(`<path d="M0 8C-46 -8 -48 -62 0 -72C48 -62 46 -8 0 8Z" transform="translate(${x} ${y - 72}) rotate(${i * 72})" class="tapa"/>`);
    partes.push(`<circle cx="${x}" cy="${y - 72}" r="38" class="lleno"/>`);
    partes.push(`<path d="M${x - 24} ${y - 72}A24 24 0 1 1 ${x + 4} ${y - 49}A17 17 0 1 1 ${x + 14} ${y - 76}A10 10 0 1 0 ${x - 2} ${y - 66}" class="tapa" fill="none" stroke-width="4"/>`);
    return partes;
  },

  /** La daga que Macbeth cree ver en el aire, con sus gotas (Macbeth). */
  daga() {
    const { x } = CENTRO_ADORNO;
    const y = CENTRO_ADORNO.y - 6;
    const partes = [];
    partes.push(`<path d="M${x - 24} ${y - 62}L${x - 17} ${y + 70}L${x} ${y + 132}L${x + 17} ${y + 70}L${x + 24} ${y - 62}Z" class="tapa"/>`);
    partes.push(`<path d="M${x} ${y - 62}L${x} ${y + 132}L${x + 17} ${y + 70}L${x + 24} ${y - 62}Z" class="lleno"/>`);
    // Guarda, puño con su alambre y pomo
    partes.push(`<path d="M${x - 92} ${y - 88}Q${x - 78} ${y - 64} ${x - 40} ${y - 70}H${x + 40}Q${x + 78} ${y - 64} ${x + 92} ${y - 88}Q${x + 84} ${y - 44} ${x + 36} ${y - 50}H${x - 36}Q${x - 84} ${y - 44} ${x - 92} ${y - 88}Z" class="lleno"/>`);
    partes.push(`<path d="M${x - 13} ${y - 70}L${x - 17} ${y - 146}H${x + 17}L${x + 13} ${y - 70}Z" class="tapa"/>`);
    for (let i = 0; i < 5; i++) partes.push(`<path d="M${x - 15} ${y - 82 - i * 14}L${x + 15} ${y - 90 - i * 14}"/>`);
    partes.push(`<circle cx="${x}" cy="${y - 164}" r="21" class="tapa"/><circle cx="${x}" cy="${y - 164}" r="9" class="lleno"/>`);
    const gota = (gx, gy, alto) => `<path d="M${gx} ${gy}Q${gx + alto * 0.5} ${gy + alto * 0.7} ${gx} ${gy + alto}Q${gx - alto * 0.5} ${gy + alto * 0.7} ${gx} ${gy}Z" class="lleno"/>`;
    partes.push(gota(x, y + 138, 26));
    // Tres chispas: las tres brujas
    for (const [dx, dy, r] of [[-124, 24, 17], [122, -4, 14], [104, 92, 11]]) partes.push(`<path d="M${x + dx} ${y + dy - r}Q${x + dx} ${y + dy} ${x + dx + r} ${y + dy}Q${x + dx} ${y + dy} ${x + dx} ${y + dy + r}Q${x + dx} ${y + dy} ${x + dx - r} ${y + dy}Q${x + dx} ${y + dy} ${x + dx} ${y + dy - r}Z" class="lleno"/>`);
    return partes;
  },

  /** El pañuelo de Desdémona, bordado con fresas (Othello). */
  panuelo() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [];
    partes.push(`<g transform="rotate(45 ${x} ${y})"><rect x="${x - 116}" y="${y - 116}" width="232" height="232" class="tapa"/><rect x="${x - 98}" y="${y - 98}" width="196" height="196"/>`);
    // Puntilla
    for (let i = 0; i < 10; i++) {
      const d = -104.4 + i * 23.2;
      for (let lado = 0; lado < 4; lado++) partes.push(`<path d="M${n(x + d - 11.6)} ${y - 116}a11.6 11.6 0 0 1 23.2 0" transform="rotate(${lado * 90} ${x} ${y})" class="tapa"/>`);
    }
    partes.push('</g>');
    const fresa = (fx, fy, escala) => `<g transform="translate(${fx} ${fy}) scale(${escala})"><path d="M0 34C-34 12 -32 -16 -14 -18Q0 -20 14 -18C32 -16 34 12 0 34Z" class="lleno"/><path d="M0 -16L-20 -24L-7 -27L0 -42L7 -27L20 -24Z" class="lleno"/>${[[-11, -4], [0, -7], [11, -4], [-6, 8], [6, 8], [0, 20]].map(([a, b]) => `<circle cx="${a}" cy="${b}" r="2.4" class="tapa" stroke="none"/>`).join('')}</g>`;
    partes.push(fresa(x, y - 84, 0.95), fresa(x - 84, y + 4, 0.95), fresa(x + 84, y + 4, 0.95), fresa(x, y + 88, 0.95));
    // Hojas en el centro
    for (let i = 0; i < 4; i++) partes.push(`<path d="M${x} ${y}Q${x - 15} ${y - 24} ${x} ${y - 48}Q${x + 15} ${y - 24} ${x} ${y}Z" transform="rotate(${45 + i * 90} ${x} ${y})"/>`);
    partes.push(`<circle cx="${x}" cy="${y}" r="7" class="lleno"/>`);
    return partes;
  },

  /** La corona de Dinamarca, que se cae (Hamlet). */
  corona() {
    const { x, y } = CENTRO_ADORNO;
    const suelo = y + 118;
    const partes = [`<g transform="rotate(-13 ${x} ${y})">`];
    partes.push(`<ellipse cx="${x}" cy="${y + 46}" rx="132" ry="30" class="lleno"/>`);
    const puntas = [[-150, -62], [-82, -104], [0, -126], [82, -104], [150, -62]];
    const valles = [[-104, -8], [-40, -26], [40, -26], [104, -8]];
    partes.push(`<path d="M${x - 132} ${y + 46}L${puntas.map(([dx, dy], i) => `${x + dx} ${y + dy}${valles[i] ? `L${x + valles[i][0]} ${y + valles[i][1]}` : ''}`).join('L')}L${x + 132} ${y + 46}A132 30 0 0 1 ${x - 132} ${y + 46}Z" class="tapa"/>`);
    partes.push(`<path d="M${x - 132} ${y + 46}A132 30 0 0 0 ${x + 132} ${y + 46}L${x + 127} ${y + 84}A127 29 0 0 1 ${x - 127} ${y + 84}Z" class="tapa"/>`);
    for (const [dx, dy] of puntas) partes.push(`<circle cx="${x + dx}" cy="${y + dy - 11}" r="12" class="lleno"/>`);
    for (const [dx, dy] of [[-92, 85], [-34, 95], [34, 95], [92, 85]]) partes.push(`<path d="M${x + dx - 13} ${y + dy}L${x + dx} ${y + dy - 13}L${x + dx + 13} ${y + dy}L${x + dx} ${y + dy + 13}Z" class="lleno"/>`);
    partes.push(`<circle cx="${x}" cy="${y + 12}" r="15" class="lleno"/></g>`);
    for (const [ancho, dy] of [[190, 30], [146, 42], [96, 54]]) partes.push(`<path d="M${x - ancho} ${suelo + dy}H${x + ancho}"/>`);
    return partes;
  },

  /** Las horcas y la guadaña del pueblo que se levanta (Fuente Ovejuna). */
  aperos() {
    const { x, y } = CENTRO_ADORNO;
    const pie = y + 176;
    const horca = (giro) => `<g transform="rotate(${giro} ${x} ${pie})"><path d="M${x} ${pie}V${y - 92}" stroke-width="8"/><path d="M${x - 30} ${y - 164}V${y - 104}Q${x - 30} ${y - 78} ${x} ${y - 78}Q${x + 30} ${y - 78} ${x + 30} ${y - 104}V${y - 164}M${x} ${y - 78}V${y - 170}" stroke-width="6"/></g>`;
    const partes = [horca(-24)];
    partes.push(`<g transform="rotate(24 ${x} ${pie})"><path d="M${x} ${pie}V${y - 150}" stroke-width="8"/><path d="M${x - 6} ${y - 158}Q${x + 60} ${y - 176} ${x + 112} ${y - 98}Q${x + 60} ${y - 140} ${x - 6} ${y - 130}Z" class="lleno"/></g>`);
    partes.push(horca(0));
    // Haz de trigo que los ata
    for (let i = -4; i <= 4; i++) {
      const giro = i * 11;
      const granos = [0, 1, 2, 3].map((j) => `<ellipse cx="${x - 6}" cy="${y + 34 - j * 15}" rx="4" ry="9" transform="rotate(-24 ${x - 6} ${y + 34 - j * 15})" class="lleno"/><ellipse cx="${x + 6}" cy="${y + 34 - j * 15}" rx="4" ry="9" transform="rotate(24 ${x + 6} ${y + 34 - j * 15})" class="lleno"/>`).join('');
      if (i % 2) partes.push(`<g transform="rotate(${giro * 1.5} ${x} ${y + 128})"><path d="M${x} ${y + 128}V${y + 30}"/>${granos}</g>`);
    }
    for (let i = -3; i <= 3; i++) partes.push(`<path d="M${x + i * 4} ${y + 132}L${x + i * 17} ${pie + 6}" stroke-width="3"/>`);
    partes.push(`<rect x="${x - 26}" y="${y + 118}" width="52" height="20" rx="8" class="lleno"/>`);
    return partes;
  },

  /** Un abanico, para el coqueteo y para esconderse (Los empeños de una casa). */
  abanicoPintado() {
    const { x } = CENTRO_ADORNO;
    const eje = CENTRO_ADORNO.y + 128;
    const partes = [];
    const punto = (radio, grados) => `${n(x + radio * Math.sin((grados * Math.PI) / 180))} ${n(eje - radio * Math.cos((grados * Math.PI) / 180))}`;
    const ABIERTO = 76;
    const VARILLAS = 12;
    const arco = (radio) => `M${punto(radio, -ABIERTO)}A${radio} ${radio} 0 0 1 ${punto(radio, ABIERTO)}`;
    partes.push(`<path d="${arco(236)}L${punto(120, ABIERTO)}A120 120 0 0 0 ${punto(120, -ABIERTO)}Z" class="tapa"/>`);
    for (let i = 0; i <= VARILLAS; i++) {
      const grados = -ABIERTO + (i * 2 * ABIERTO) / VARILLAS;
      partes.push(`<path d="M${x} ${eje}L${punto(120, grados)}" stroke-width="7"/><path d="M${punto(120, grados)}L${punto(236, grados)}" stroke-width="1"/>`);
      if (i < VARILLAS) {
        const medio = grados + ABIERTO / VARILLAS;
        partes.push(`<circle cx="${punto(222, medio).split(' ')[0]}" cy="${punto(222, medio).split(' ')[1]}" r="5" class="lleno"/>`);
      }
    }
    partes.push(`<path d="${arco(208)}"/><path d="${arco(134)}"/>`);
    // Flores pintadas en el país
    for (const [grados, radio, escala] of [[-50, 170, 0.8], [0, 172, 1.1], [50, 170, 0.8]]) {
      const [fx, fy] = punto(radio, grados).split(' ');
      partes.push(`<g transform="translate(${fx} ${fy}) rotate(${grados}) scale(${escala})">${[0, 72, 144, 216, 288].map((giro) => `<path d="M0 0Q-13 -14 0 -28Q13 -14 0 0Z" transform="rotate(${giro})" class="lleno"/>`).join('')}</g>`);
    }
    for (const [grados, giro] of [[-26, -60], [26, 60]]) {
      const [hx, hy] = punto(170, grados).split(' ');
      partes.push(`<path d="M-24 0Q0 -15 24 0Q0 15 -24 0Z" transform="translate(${hx} ${hy}) rotate(${grados + giro / 3})" class="lleno"/>`);
    }
    // Clavo y borla
    partes.push(`<circle cx="${x}" cy="${eje}" r="13" class="tapa"/><circle cx="${x}" cy="${eje}" r="5" class="lleno"/>`);
    partes.push(`<path d="M${x} ${eje + 13}Q${x + 18} ${eje + 28} ${x + 34} ${eje + 22}" stroke-width="3"/><path d="M${x + 30} ${eje + 15}L${x + 74} ${eje + 12}L${x + 74} ${eje + 36}L${x + 32} ${eje + 29}Z" class="lleno"/>`);
    return partes;
  },

  /** Cubilete y dados con los que Pablos hace trampas (El Buscón). */
  dados() {
    const { x, y } = CENTRO_ADORNO;
    const mesa = y + 112;
    const partes = [];
    // Cubilete volcado, con la boca hacia la derecha
    partes.push(`<g transform="translate(${x - 62} ${y - 24}) rotate(38)"><path d="M-96 -46C-104 -20 -104 20 -96 46L70 66C84 30 84 -30 70 -66Z" class="tapa"/><path d="M-72 -49C-80 -20 -80 20 -72 49L-52 51C-60 20 -60 -20 -52 -51Z" class="lleno"/><path d="M34 -62C46 -30 46 30 34 62L46 63C58 30 58 -30 46 -63Z" class="lleno"/><ellipse cx="70" cy="0" rx="17" ry="66" class="lleno"/><ellipse cx="72" cy="0" rx="10" ry="54" class="tapa"/></g>`);
    // Dados: tres caras y sus puntos
    const dado = (cx, cy, lado, giro, [arriba, izquierda, derecha]) => {
      const PUNTOS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
      const cara = (numero, matriz) => `<g transform="matrix(${matriz.join(' ')})"><rect x="${-lado / 2}" y="${-lado / 2}" width="${lado}" height="${lado}" rx="4" class="tapa"/>${PUNTOS[numero].map(([a, b]) => `<circle cx="${n(a * lado * 0.27)}" cy="${n(b * lado * 0.27)}" r="${n(lado * 0.09)}" class="lleno"/>`).join('')}</g>`;
      const l = lado / 2;
      return `<g transform="translate(${cx} ${cy}) rotate(${giro})">${cara(arriba, [0.87, 0.5, -0.87, 0.5, 0, -l])}${cara(izquierda, [0.87, 0.5, 0, 1, n(-l * 0.87), n(l * 0.5)])}${cara(derecha, [0.87, -0.5, 0, 1, n(l * 0.87), n(l * 0.5)])}</g>`;
    };
    partes.push(dado(x + 56, mesa - 58, 58, 0, [6, 5, 3]), dado(x + 146, mesa - 44, 44, 0, [1, 2, 4]));
    for (const [ancho, dy] of [[196, 4], [156, 15], [106, 26]]) partes.push(`<path d="M${x - ancho} ${mesa + dy}H${x + ancho}"/>`);
    return partes;
  },

  /** La escala apoyada en la tapia del huerto de Melibea, de noche (La Celestina). */
  escala() {
    const { x, y } = CENTRO_ADORNO;
    const suelo = y + 130;
    const alto = y - 34;
    const partes = [];
    // Luna y cipreses que asoman por detrás
    partes.push(`<path d="M${x - 92} ${y - 168}A44 44 0 1 0 ${x - 56} ${y - 98}A36 36 0 1 1 ${x - 92} ${y - 168}Z" class="lleno"/>`);
    for (const [dx, punta, ancho] of [[70, -164, 24], [124, -126, 20]]) partes.push(`<path d="M${x + dx} ${y + punta}C${x + dx + ancho * 1.4} ${y - 90} ${x + dx + ancho} ${y - 50} ${x + dx + ancho * 0.7} ${alto}H${x + dx - ancho * 0.7}C${x + dx - ancho} ${y - 50} ${x + dx - ancho * 1.4} ${y - 90} ${x + dx} ${y + punta}Z" class="lleno"/>`);
    for (const [dx, dy, r] of [[-150, -100, 3], [-14, -156, 3.5], [20, -104, 2.5], [160, -160, 3]]) partes.push(`<circle cx="${x + dx}" cy="${y + dy}" r="${r}" class="lleno"/>`);
    // Tapia de sillares, con su albardilla
    partes.push(`<rect x="${x - 176}" y="${alto}" width="352" height="${suelo - alto}" class="tapa"/>`);
    const fila = (suelo - alto) / 5;
    for (let i = 0; i < 5; i++) {
      const arriba = alto + i * fila;
      if (i) partes.push(`<path d="M${x - 176} ${n(arriba)}H${x + 176}" stroke-width="1"/>`);
      for (let cx = x - 176 + (i % 2 ? 35 : 70); cx < x + 176; cx += 70) partes.push(`<path d="M${cx} ${n(arriba)}V${n(arriba + fila)}" stroke-width="1"/>`);
    }
    partes.push(`<rect x="${x - 188}" y="${alto - 14}" width="376" height="16" class="lleno"/>`);
    // Escala
    const [pie, cabeza] = [x - 84, x - 18];
    const arribaEscala = alto - 46;
    const enEscala = (t) => [pie + (cabeza - pie) * t, suelo + (arribaEscala - suelo) * t];
    partes.push(`<path d="M${pie} ${suelo}L${cabeza} ${arribaEscala}H${cabeza + 46}L${pie + 46} ${suelo}Z" class="tapa" stroke="none"/>`);
    for (let i = 1; i <= 8; i++) {
      const [cx, cy] = enEscala(i / 9);
      partes.push(`<path d="M${n(cx)} ${n(cy)}H${n(cx + 46)}" stroke-width="5"/>`);
    }
    for (const dx of [0, 46]) partes.push(`<path d="M${pie + dx} ${suelo}L${cabeza + dx} ${arribaEscala}" stroke-width="7"/>`);
    for (const [ancho, dy] of [[196, 0], [156, 11], [106, 22]]) partes.push(`<path d="M${x - ancho} ${suelo + dy}H${x + ancho}"/>`);
    return partes;
  },

  /** Los nueve círculos del Infierno, y arriba las estrellas con que acaba cada parte (La Divina Commedia). */
  circulos() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [];
    const anchos = [186, 162, 139, 117, 96, 76, 57, 39, 22];
    const altura = (i) => y - 46 + i * 22;
    // Pared del embudo, de un círculo al siguiente
    anchos.forEach((ancho, i) => {
      const siguiente = anchos[i + 1];
      partes.push(`<ellipse cx="${x}" cy="${altura(i)}" rx="${ancho}" ry="${n(ancho * 0.2)}" class="${i % 2 ? 'lleno' : 'tapa'}"/>`);
      if (i % 2 === 0 && siguiente) {
        for (let k = 0; k < 24; k++) {
          const giro = (k * Math.PI) / 12;
          partes.push(`<path d="M${n(x + ancho * Math.cos(giro))} ${n(altura(i) + ancho * 0.2 * Math.sin(giro))}L${n(x + siguiente * Math.cos(giro))} ${n(altura(i + 1) + siguiente * 0.2 * Math.sin(giro))}" stroke-width="0.9"/>`);
        }
      }
    });
    // Estrellas
    for (const [dx, dy, r] of [[0, -152, 20], [-84, -124, 11], [84, -124, 11], [-142, -148, 7], [142, -148, 7], [-40, -172, 5], [42, -176, 5]]) {
      const puntas = [];
      for (let k = 0; k < 16; k++) {
        const radio = k % 2 ? r * 0.34 : k % 4 ? r * 0.62 : r;
        puntas.push(`${n(x + dx + radio * Math.sin((k * Math.PI) / 8))} ${n(y + dy - radio * Math.cos((k * Math.PI) / 8))}`);
      }
      partes.push(`<path d="M${puntas.join('L')}Z" class="lleno"/>`);
    }
    return partes;
  },

  /** Fuego fatuo sobre el agua, entre juncos (La Petite Fadette). */
  fuego() {
    const { x, y } = CENTRO_ADORNO;
    const agua = y + 84;
    const partes = [];
    for (let i = 0; i < 18; i++) {
      const giro = (i * Math.PI) / 9;
      const largo = i % 2 ? 104 : 118;
      partes.push(`<path d="M${n(x + 88 * Math.cos(giro))} ${n(y - 40 + 88 * Math.sin(giro))}L${n(x + largo * Math.cos(giro))} ${n(y - 40 + largo * Math.sin(giro))}"/>`);
    }
    partes.push(`<path d="M${x + 6} ${y - 122}C${x + 14} ${y - 78} ${x + 58} ${y - 58} ${x + 50} ${y - 8}C${x + 46} ${y + 24} ${x + 20} ${y + 36} ${x} ${y + 36}C${x - 26} ${y + 36} ${x - 50} ${y + 16} ${x - 50} ${y - 14}C${x - 50} ${y - 44} ${x - 28} ${y - 54} ${x - 24} ${y - 84}C${x - 10} ${y - 78} ${x - 4} ${y - 66} ${x - 4} ${y - 54}C${x + 8} ${y - 70} ${x + 12} ${y - 98} ${x + 6} ${y - 122}Z" class="tapa"/>`);
    partes.push(`<path d="M${x + 2} ${y - 36}C${x + 8} ${y - 16} ${x + 28} ${y - 6} ${x + 24} ${y + 12}C${x + 20} ${y + 28} ${x - 20} ${y + 28} ${x - 24} ${y + 10}C${x - 26} ${y - 8} ${x - 4} ${y - 14} ${x + 2} ${y - 36}Z" class="lleno"/>`);
    // Juncos a los lados: [distancia, altura, inclinación]
    for (const lado of [-1, 1]) {
      for (const [dx, alto, giro] of [[84, 120, 6], [108, 176, 10], [130, 136, 16], [150, 96, 20]]) {
        const px = x + lado * dx;
        const punta = px + lado * giro;
        partes.push(`<path d="M${px} ${agua + 4}Q${px} ${agua - alto / 2} ${punta} ${agua - alto}"/><ellipse cx="${punta}" cy="${agua - alto}" rx="5" ry="18" transform="rotate(${lado * 8} ${punta} ${agua - alto})" class="lleno"/>`);
      }
      partes.push(`<path d="M${x + lado * 96} ${agua + 4}Q${x + lado * 92} ${agua - 60} ${x + lado * 66} ${agua - 84}M${x + lado * 140} ${agua + 4}Q${x + lado * 150} ${agua - 40} ${x + lado * 174} ${agua - 52}"/>`);
    }
    for (const [dy, ancho] of [[4, 176], [20, 130], [36, 88], [52, 44]]) partes.push(`<path d="M${x - ancho} ${agua + dy}H${x - ancho * 0.28}M${n(x - ancho * 0.16)} ${agua + dy}H${x + ancho}"/>`);
    return partes;
  },

  /** Retrato en miniatura, con lazo: el que roba el duque de Nemours (La Princesse de Clèves). */
  medallon() {
    const { x, y } = CENTRO_ADORNO;
    const centro = y + 34;
    const partes = [];
    // Marco ovalado, con perlas
    partes.push(`<ellipse cx="${x}" cy="${centro}" rx="92" ry="116"/><ellipse cx="${x}" cy="${centro}" rx="72" ry="96"/><ellipse cx="${x}" cy="${centro}" rx="67" ry="91"/>`);
    for (let i = 0; i < 36; i++) {
      const giro = (i * Math.PI) / 18;
      partes.push(`<circle cx="${n(x + 82 * Math.cos(giro))}" cy="${n(centro + 106 * Math.sin(giro))}" r="4.5"${i % 3 === 0 ? ' class="lleno"' : ''}/>`);
    }
    // Silueta de perfil, con moño y gorguera
    partes.push(`<path d="M${x - 14} ${centro - 56}C${x + 12} ${centro - 64} ${x + 30} ${centro - 46} ${x + 28} ${centro - 28}L${x + 38} ${centro - 10}L${x + 30} ${centro - 6}L${x + 31} ${centro + 4}L${x + 26} ${centro + 7}Q${x + 28} ${centro + 20} ${x + 8} ${centro + 18}L${x + 8} ${centro + 30}H${x - 24}L${x - 22} ${centro + 8}C${x - 32} ${centro} ${x - 36} ${centro - 14} ${x - 34} ${centro - 26}C${x - 58} ${centro - 30} ${x - 50} ${centro - 62} ${x - 30} ${centro - 52}Q${x - 24} ${centro - 56} ${x - 14} ${centro - 56}Z" class="lleno"/>`);
    partes.push(`<path d="M${x - 44} ${centro + 30}q9 -10 18 0t18 0t18 0t18 0q-2 14 -10 16H${x - 34}q-8 -2 -10 -16Z" class="tapa"/><path d="M${x - 34} ${centro + 48}Q${x - 52} ${centro + 56} ${x - 54} ${centro + 60}Q${x - 34} ${centro + 88} ${x} ${centro + 90}Q${x + 34} ${centro + 88} ${x + 54} ${centro + 60}Q${x + 40} ${centro + 50} ${x + 20} ${centro + 48}Z" class="lleno"/>`);
    // Lazo
    const lazo = y - 106;
    for (const lado of [-1, 1]) {
      partes.push(`<path d="M${x} ${lazo}C${x + lado * 30} ${lazo - 44} ${x + lado * 84} ${lazo - 42} ${x + lado * 80} ${lazo - 8}C${x + lado * 76} ${lazo + 22} ${x + lado * 30} ${lazo + 18} ${x} ${lazo}Z"/><path d="M${x + lado * 8} ${lazo}Q${x + lado * 42} ${lazo - 22} ${x + lado * 66} ${lazo - 14}"/>`);
      partes.push(`<path d="M${x + lado * 6} ${lazo + 6}Q${x + lado * 70} ${lazo + 30} ${x + lado * 104} ${lazo + 92}L${x + lado * 112} ${lazo + 70}L${x + lado * 130} ${lazo + 76}Q${x + lado * 92} ${lazo + 14} ${x + lado * 14} ${lazo + 2}"/>`);
    }
    partes.push(`<circle cx="${x}" cy="${lazo}" r="10" class="lleno"/><path d="M${x} ${lazo + 10}V${centro - 116}"/>`);
    return partes;
  },

  /** Mansión reflejada en el lago: Pemberley (Pride and Prejudice). */
  mansion() {
    const { x, y } = CENTRO_ADORNO;
    const agua = y + 42;
    const partes = [`<path d="M${x - 176} ${agua}Q${x - 150} ${y - 66} ${x - 84} ${y - 78}Q${x} ${y - 150} ${x + 84} ${y - 78}Q${x + 150} ${y - 66} ${x + 176} ${agua}"/>`];
    partes.push(`<path d="M${x - 132} ${agua}V${y - 34}H${x + 132}V${agua}Z" class="tapa"/><path d="M${x - 138} ${y - 34}H${x + 138}V${y - 44}H${x - 138}Z" class="tapa"/>`);
    partes.push(`<path d="M${x - 44} ${agua}V${y - 46}H${x + 44}V${agua}Z" class="tapa"/><path d="M${x - 54} ${y - 46}L${x} ${y - 84}L${x + 54} ${y - 46}Z" class="lleno"/>`);
    for (const dx of [-36, -14, 14, 36]) partes.push(`<path d="M${x + dx - 3} ${y - 46}V${agua}M${x + dx + 3} ${y - 46}V${agua}"/>`);
    partes.push(`<path d="M${x - 7} ${agua}V${y + 12}H${x + 7}V${agua}Z" class="lleno"/>`);
    for (const lado of [-1, 1]) for (const dx of [62, 86, 110]) partes.push(`<path d="M${x + lado * dx - 6} ${y - 22}h12v20h-12ZM${x + lado * dx - 6} ${y + 10}h12v20h-12Z"/>`);
    // Reflejo, hecho de líneas que se acortan
    for (let i = 0; i < 9; i++) {
      const ancho = 170 - i * 15;
      partes.push(`<path d="M${x - ancho} ${agua + 6 + i * 11}H${x - ancho * 0.45}M${n(x - ancho * 0.36)} ${agua + 6 + i * 11}H${n(x + ancho * 0.3)}M${n(x + ancho * 0.42)} ${agua + 6 + i * 11}H${x + ancho}"/>`);
    }
    return partes;
  },

  /** Frasco con la pócima, mitad llena y mitad vacía (Jekyll y Hyde). */
  frasco() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [];
    for (let i = 0; i < 24; i++) {
      const a = punto(138, (i * Math.PI) / 12);
      const b = punto(i % 2 ? 150 : 162, (i * Math.PI) / 12);
      partes.push(`<path d="M${a.x} ${a.y}L${b.x} ${b.y}"/>`);
    }
    const silueta = `M${x - 18} ${y - 84}V${y - 22}L${x - 78} ${y + 82}Q${x - 88} ${y + 106} ${x - 62} ${y + 108}H${x + 62}Q${x + 88} ${y + 106} ${x + 78} ${y + 82}L${x + 18} ${y - 22}V${y - 84}Z`;
    partes.push(`<path d="${silueta}" class="tapa"/>`);
    // Solo una mitad está llena: el doctor y el otro
    partes.push(`<path d="M${x} ${y + 20}H${x + 42}L${x + 71} ${y + 84}Q${x + 78} ${y + 100} ${x + 60} ${y + 101}H${x}Z" class="lleno"/>`);
    partes.push(`<path d="M${x} ${y - 84}V${y + 108}M${x - 26} ${y - 94}H${x + 26}V${y - 84}H${x - 26}ZM${x - 42} ${y + 20}H${x}M${x - 52} ${y + 42}H${x}M${x - 62} ${y + 64}H${x}M${x - 72} ${y + 86}H${x}"/>`);
    for (const [dx, dy, r] of [[-6, -112, 5], [10, -128, 7], [-8, -146, 4]]) partes.push(`<circle cx="${x + dx}" cy="${y + dy}" r="${r}"/>`);
    return partes;
  },

  /** El Big Ben y las ondas de sus campanadas (Mrs. Dalloway). */
  campanadas() {
    const { x, y } = CENTRO_ADORNO;
    const reloj = y - 48;
    const partes = [];
    for (let radio = 48; radio <= 172; radio += 15.5) {
      const abertura = Math.min(1, 118 / radio); // las ondas se cortan por abajo
      const giro = Math.PI / 2 - Math.asin(abertura) * 0.35;
      const dx = n(radio * Math.cos(giro - 0.9));
      const dy = n(radio * Math.sin(giro - 0.9));
      partes.push(`<path d="M${x - dx} ${reloj + dy}A${radio} ${radio} 0 1 1 ${x + dx} ${reloj + dy}"/>`);
    }
    partes.push(`<path d="M${x - 34} ${y + 150}V${y - 88}H${x + 34}V${y + 150}Z" class="tapa"/><path d="M${x - 40} ${y - 88}H${x + 40}V${y - 98}H${x - 40}Z" class="tapa"/>`);
    partes.push(`<path d="M${x - 34} ${y - 98}L${x - 16} ${y - 132}H${x + 16}L${x + 34} ${y - 98}Z" class="tapa"/><path d="M${x - 14} ${y - 132}L${x} ${y - 172}L${x + 14} ${y - 132}Z" class="lleno"/>`);
    partes.push(`<circle cx="${x}" cy="${reloj}" r="27"/><circle cx="${x}" cy="${reloj}" r="22"/><path d="M${x} ${reloj}V${reloj - 17}M${x} ${reloj}L${x + 10} ${reloj + 7}" stroke-width="3"/>`);
    for (let i = 0; i < 12; i++) {
      const giro = (i * Math.PI) / 6;
      partes.push(`<path d="M${n(x + 19 * Math.cos(giro))} ${n(reloj + 19 * Math.sin(giro))}L${n(x + 22 * Math.cos(giro))} ${n(reloj + 22 * Math.sin(giro))}"/>`);
    }
    partes.push(`<path d="M${x - 34} ${y - 12}H${x + 34}M${x - 34} ${y - 4}H${x + 34}"/>`);
    for (const dx of [-22, -8, 8, 22]) partes.push(`<path d="M${x + dx - 3} ${y + 142}V${y + 14}q3 -6 6 0V${y + 142}Z"/>`);
    partes.push(`<path d="M${x - 120} ${y + 150}H${x + 120}"/>`);
    return partes;
  },

  /** Rayo sobre los Alpes (Frankenstein). */
  rayo() {
    const { x, y } = CENTRO_ADORNO;
    const base = y + 140;
    const partes = [];
    // Nubes
    partes.push(`<path d="M${x - 150} ${y - 92}q-6 -32 30 -32q8 -30 44 -24q22 -26 56 -8q30 -16 52 8q38 -4 40 24q34 2 28 32Z" class="tapa"/><path d="M${x - 128} ${y - 104}H${x - 60}M${x - 40} ${y - 112}H${x + 30}M${x + 56} ${y - 104}H${x + 132}"/>`);
    // Montañas: [centro, media base, altura]
    for (const [dx, mitad, alto] of [[-104, 78, 120], [104, 78, 132], [-40, 72, 82], [52, 70, 74]]) {
      const cx = x + dx;
      partes.push(`<path d="M${cx - mitad} ${base}L${cx} ${base - alto}L${cx + mitad} ${base}Z" class="tapa"/>`);
      partes.push(`<path d="M${n(cx - mitad * 0.3)} ${n(base - alto * 0.7)}l${n(mitad * 0.16)} 12l${n(mitad * 0.14)} -14l${n(mitad * 0.14)} 16l${n(mitad * 0.16)} -14"/><path d="M${cx} ${base - alto}L${n(cx + mitad * 0.24)} ${base}"/>`);
    }
    partes.push(`<path d="M${x + 14} ${y - 92}L${x - 34} ${y - 4}H${x - 4}L${x - 26} ${y + 84}L${x + 40} ${y - 28}H${x + 8}L${x + 46} ${y - 92}Z" class="lleno"/>`);
    partes.push(`<path d="M${x - 182} ${base}H${x + 182}"/>`);
    return partes;
  },

  /** Vela encendida en la oscuridad del pasillo (Jane Eyre). */
  vela() {
    const { x, y } = CENTRO_ADORNO;
    const llama = y - 72;
    const partes = [];
    for (let i = 0; i < 28; i++) {
      const giro = (i * Math.PI) / 14;
      const [dentro, fuera] = i % 2 ? [66, 84] : [66, 98];
      partes.push(`<path d="M${n(x + dentro * Math.cos(giro))} ${n(llama + dentro * Math.sin(giro))}L${n(x + fuera * Math.cos(giro))} ${n(llama + fuera * Math.sin(giro))}"/>`);
    }
    partes.push(`<circle cx="${x}" cy="${llama}" r="56"/>`);
    partes.push(`<path d="M${x} ${llama - 42}C${x + 8} ${llama - 14} ${x + 22} ${llama} ${x + 16} ${llama + 18}C${x + 12} ${llama + 30} ${x - 12} ${llama + 30} ${x - 16} ${llama + 18}C${x - 20} ${llama + 2} ${x - 4} ${llama - 12} ${x} ${llama - 42}Z" class="lleno"/>`);
    partes.push(`<path d="M${x - 17} ${y + 104}V${y - 30}Q${x} ${y - 40} ${x + 17} ${y - 30}V${y + 104}Z" class="tapa"/><path d="M${x} ${y - 36}V${y - 46}M${x + 17} ${y - 24}q9 14 2 30q-5 8 -5 18M${x - 17} ${y - 20}q-6 10 -2 20"/>`);
    // Palmatoria
    partes.push(`<path d="M${x - 24} ${y + 84}H${x + 24}V${y + 108}H${x - 24}Z" class="lleno"/><path d="M${x - 84} ${y + 108}H${x + 84}Q${x + 72} ${y + 138} ${x + 44} ${y + 138}H${x - 44}Q${x - 72} ${y + 138} ${x - 84} ${y + 108}Z" class="tapa"/><circle cx="${x + 102}" cy="${y + 112}" r="18"/><circle cx="${x + 102}" cy="${y + 112}" r="11"/>`);
    return partes;
  },

  /** Árbol doblado por el viento en el páramo (Wuthering Heights). */
  paramo() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [];
    // Viento
    for (const [dx, dy, largo] of [[-176, -128, 190], [-150, -104, 250], [-178, -80, 120], [40, -136, 120], [-176, -30, 80], [96, -84, 80]]) {
      partes.push(`<path d="M${x + dx} ${y + dy}q${largo / 4} -12 ${largo / 2} 0t${largo / 2} 0"/>`);
    }
    // Casa, lejos
    partes.push(`<path d="M${x - 132} ${y + 62}V${y + 34}H${x - 84}V${y + 62}Z" class="tapa"/><path d="M${x - 138} ${y + 34}L${x - 122} ${y + 16}H${x - 94}L${x - 78} ${y + 34}Z" class="lleno"/><path d="M${x - 120} ${y + 16}v-10h8v10M${x - 112} ${y + 50}h8v-8h-8Z"/>`);
    // Árbol: tronco y ramas, todas hacia la derecha
    partes.push(`<path d="M${x - 6} ${y + 84}C${x + 2} ${y + 40} ${x - 14} ${y + 6} ${x + 14} ${y - 28}C${x + 34} ${y - 50} ${x + 66} ${y - 58} ${x + 104} ${y - 58}C${x + 72} ${y - 48} ${x + 46} ${y - 38} ${x + 32} ${y - 16}C${x + 16} ${y + 12} ${x + 26} ${y + 44} ${x + 26} ${y + 84}Z" class="lleno"/>`);
    for (const [x0, y0, x1, y1] of [[20, -34, 92, -92], [44, -48, 128, -78], [26, -8, 112, -28], [60, -54, 146, -56], [22, 8, 92, 0], [52, -18, 136, -38]]) {
      partes.push(`<path d="M${x + x0} ${y + y0}Q${x + (x0 + x1) / 2 - 8} ${y + y1 - 2} ${x + x1} ${y + y1}" stroke-width="2.6"/>`);
      for (const t of [0.45, 0.65, 0.85]) {
        const px = x + x0 + (x1 - x0) * t;
        const py = y + y1 + (y0 - y1) * (1 - t) * 0.3;
        partes.push(`<path d="M${n(px)} ${n(py)}q12 -12 28 -13M${n(px)} ${n(py)}q14 6 26 3"/>`);
      }
    }
    // Páramo y brezo
    partes.push(`<path d="M${x - 184} ${y + 70}Q${x - 100} ${y + 48} ${x - 20} ${y + 80}T${x + 184} ${y + 76}M${x - 184} ${y + 112}Q${x - 70} ${y + 78} ${x + 40} ${y + 112}T${x + 184} ${y + 108}M${x - 150} ${y + 144}Q${x - 40} ${y + 118} ${x + 60} ${y + 142}T${x + 150} ${y + 140}"/>`);
    for (const [dx, dy] of [[-150, 98], [-112, 92], [-66, 96], [-22, 104], [70, 110], [112, 104], [150, 100], [-96, 128], [-40, 126], [24, 130], [84, 136]]) partes.push(`<path d="M${x + dx} ${y + dy}l-5 -14M${x + dx} ${y + dy}v-18M${x + dx} ${y + dy}l5 -14"/><circle cx="${x + dx}" cy="${y + dy - 20}" r="2.6" class="lleno"/>`);
    return partes;
  },

  /** Cardo, la flor de Escocia (Kidnapped). */
  cardo() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [];
    // Penacho
    for (let i = -9; i <= 9; i++) {
      const giro = -Math.PI / 2 + i * 0.105;
      const largo = 108 - Math.abs(i) * 2.4 + (i % 2 ? 0 : 8);
      partes.push(`<path d="M${n(x + i * 3.2)} ${y - 52}Q${n(x + i * 4.6)} ${y - 92} ${n(x + largo * Math.cos(giro))} ${n(y - 46 + largo * Math.sin(giro))}" stroke-width="2.4"/>`);
    }
    // Cáliz con escamas
    partes.push(`<path d="M${x - 34} ${y - 56}C${x - 72} ${y - 30} ${x - 54} ${y + 22} ${x} ${y + 24}C${x + 54} ${y + 22} ${x + 72} ${y - 30} ${x + 34} ${y - 56}Q${x} ${y - 46} ${x - 34} ${y - 56}Z" class="tapa"/>`);
    for (let fila = 0; fila < 5; fila++) {
      const cuantas = [5, 6, 5, 4, 3][fila];
      for (let i = 0; i < cuantas; i++) {
        const px = n(x + (i - (cuantas - 1) / 2) * 17);
        const py = y - 34 + fila * 12;
        partes.push(`<path d="M${px - 7} ${py}q7 14 14 0l-7 -12Z"${(i + fila) % 2 ? ' class="lleno"' : ' class="tapa"'}/>`);
      }
    }
    // Tallo y hojas con pinchos
    partes.push(`<path d="M${x - 4} ${y + 24}V${y + 164}M${x + 4} ${y + 24}V${y + 164}"/>`);
    for (const lado of [-1, 1]) {
      const px = (d) => x + lado * d;
      partes.push(`<path d="M${px(4)} ${y + 130}L${px(30)} ${y + 118}L${px(34)} ${y + 88}L${px(56)} ${y + 98}L${px(72)} ${y + 58}L${px(90)} ${y + 74}L${px(136)} ${y + 22}L${px(124)} ${y + 80}L${px(142)} ${y + 88}L${px(104)} ${y + 110}L${px(112)} ${y + 128}L${px(66)} ${y + 132}L${px(60)} ${y + 150}L${px(4)} ${y + 146}Z" class="tapa"/><path d="M${px(4)} ${y + 138}Q${px(70)} ${y + 120} ${px(124)} ${y + 42}M${px(40)} ${y + 128}L${px(36)} ${y + 100}M${px(72)} ${y + 108}L${px(72)} ${y + 74}M${px(60)} ${y + 118}L${px(92)} ${y + 120}M${px(92)} ${y + 88}L${px(122)} ${y + 90}"/>`);
    }
    return partes;
  },

  /** Rueca, con las monedas del tejedor (Silas Marner). */
  rueca() {
    const { x, y } = CENTRO_ADORNO;
    const eje = { x: x - 42, y: y - 14 };
    const partes = [`<circle cx="${eje.x}" cy="${eje.y}" r="104"/><circle cx="${eje.x}" cy="${eje.y}" r="94"/><circle cx="${eje.x}" cy="${eje.y}" r="14"/><circle cx="${eje.x}" cy="${eje.y}" r="6" class="lleno"/>`];
    for (let i = 0; i < 12; i++) {
      const giro = (i * Math.PI) / 6 + 0.13;
      const en = (r) => `${n(eje.x + r * Math.cos(giro))} ${n(eje.y + r * Math.sin(giro))}`;
      partes.push(`<path d="M${en(14)}L${en(94)}"/><path d="M${en(44)}L${en(62)}" stroke-width="7"/>`);
    }
    // Banco y patas
    partes.push(`<path d="M${x - 140} ${y + 108}L${x + 150} ${y + 74}V${y + 88}L${x - 140} ${y + 122}Z" class="tapa"/><path d="M${x - 118} ${y + 120}L${x - 134} ${y + 160}M${x - 96} ${y + 118}L${x - 90} ${y + 160}M${x + 122} ${y + 92}L${x + 138} ${y + 160}" stroke-width="5"/>`);
    partes.push(`<path d="M${eje.x - 5} ${eje.y + 14}L${eje.x - 10} ${y + 110}H${eje.x + 10}L${eje.x + 5} ${eje.y + 14}Z" class="lleno"/>`);
    // Huso e hilo
    partes.push(`<path d="M${x + 112} ${y + 78}V${y - 62}" stroke-width="5"/><path d="M${x + 112} ${y - 62}C${x + 82} ${y - 84} ${x + 92} ${y - 136} ${x + 112} ${y - 152}C${x + 132} ${y - 136} ${x + 142} ${y - 84} ${x + 112} ${y - 62}Z" class="tapa"/><path d="M${x + 96} ${y - 96}Q${x + 112} ${y - 86} ${x + 128} ${y - 96}M${x + 96} ${y - 112}Q${x + 112} ${y - 102} ${x + 128} ${y - 112}M${x + 100} ${y - 128}Q${x + 112} ${y - 120} ${x + 124} ${y - 128}"/>`);
    partes.push(`<path d="M${x + 88} ${y + 12}H${x + 136}V${y + 28}H${x + 88}Z" class="lleno"/><path d="M${eje.x + 10} ${eje.y - 103}L${x + 90} ${y + 12}M${eje.x + 30} ${eje.y + 100}L${x + 90} ${y + 28}"/>`);
    // Monedas
    for (const [dx, cuantas] of [[16, 3], [46, 5], [76, 2]]) for (let i = 0; i < cuantas; i++) partes.push(`<ellipse cx="${x + dx}" cy="${y + 154 - i * 7}" rx="14" ry="5" class="${i === cuantas - 1 ? 'lleno' : 'tapa'}"/>`);
    return partes;
  },

  /** Puerta en ruinas, sin casa alrededor, a la luz de la luna (The Open Door). */
  ruina() {
    const { x, y } = CENTRO_ADORNO;
    const suelo = y + 112;
    const partes = [`<circle cx="${x + 40}" cy="${y - 92}" r="46"/><circle cx="${x + 40}" cy="${y - 92}" r="38" class="lleno"/>`];
    // Muro roto
    partes.push(`<path d="M${x - 118} ${suelo}V${y + 20}L${x - 100} ${y + 8}L${x - 94} ${y - 34}L${x - 72} ${y - 46}L${x - 66} ${y - 92}L${x - 30} ${y - 108}L${x - 12} ${y - 98}L${x + 22} ${y - 104}L${x + 52} ${y - 82}L${x + 62} ${y - 40}L${x + 84} ${y - 28}L${x + 90} ${y + 30}L${x + 118} ${y + 52}V${suelo}Z" class="tapa"/>`);
    for (const [dx, dy, ancho] of [[-104, 44, 40], [-90, 76, 34], [-88, 8, 24], [-62, -60, 28], [-30, -84, 34], [18, -80, 26], [56, 0, 26], [62, 44, 30], [66, 84, 40], [-108, 96, 30]]) partes.push(`<path d="M${x + dx} ${y + dy}h${ancho}v14h${-ancho}Z"/>`);
    // Vano, por el que se ve la noche
    partes.push(`<path d="M${x - 46} ${suelo}V${y - 10}A46 46 0 0 1 ${x + 46} ${y - 10}V${suelo}Z" class="tapa"/><path d="M${x - 34} ${suelo}V${y - 8}A34 34 0 0 1 ${x + 34} ${y - 8}V${suelo}Z" class="lleno"/>`);
    for (let i = 0; i <= 8; i++) {
      const giro = Math.PI + (i * Math.PI) / 8;
      partes.push(`<path d="M${n(x + 34 * Math.cos(giro))} ${n(y - 9 + 34 * Math.sin(giro))}L${n(x + 46 * Math.cos(giro))} ${n(y - 10 + 46 * Math.sin(giro))}"/>`);
    }
    partes.push(`<path d="M${x - 34} ${suelo}L${x - 70} ${y + 150}H${x + 70}L${x + 34} ${suelo}M${x - 180} ${suelo}H${x + 180}M${x - 130} ${y + 150}H${x + 130}"/>`);
    // Enebro
    for (const [dx, alto] of [[142, 74], [160, 50], [-150, 56]]) partes.push(`<path d="M${x + dx} ${suelo}C${x + dx - 22} ${suelo - 10} ${x + dx - 14} ${suelo - alto * 0.7} ${x + dx} ${suelo - alto}C${x + dx + 14} ${suelo - alto * 0.7} ${x + dx + 22} ${suelo - 10} ${x + dx} ${suelo}Z" class="tapa"/><path d="M${x + dx} ${suelo}V${suelo - alto * 0.75}M${x + dx - 9} ${suelo - 24}l9 10l9 -10"/>`);
    return partes;
  },

  /** Paraguas bajo la lluvia: "Under the Umbrella" (Little Women). */
  paraguas(azar) {
    const { x, y } = CENTRO_ADORNO;
    const borde = y + 8;
    const partes = [];
    // Lluvia, solo donde no la tapa el paraguas
    for (let i = 0; i < 60; i++) {
      const px = n(x - 172 + (i % 15) * 24 + azar() * 10);
      const py = n(y - 162 + Math.floor(i / 15) * 72 + azar() * 40);
      const dentro = Math.abs(px - x) < 142 && py > y - 138;
      if (!dentro) partes.push(`<path d="M${px} ${py}l-5 18"/>`);
    }
    // Tela: cuatro gajos, uno por hermana
    const puntas = [-136, -68, 0, 68, 136];
    partes.push(`<path d="M${x - 136} ${borde}C${x - 128} ${y - 146} ${x + 128} ${y - 146} ${x + 136} ${borde}${[102, 34, -34, -102].map((dx) => `Q${x + dx} ${borde - 28} ${x + dx - 34} ${borde}`).join('')}Z" class="tapa"/>`);
    for (const i of [0, 2]) {
      const [a, b] = [puntas[i], puntas[i + 1]];
      partes.push(`<path d="M${x} ${y - 108}Q${n(x + a * 0.86)} ${y - 92} ${x + a} ${borde}Q${x + a + 34} ${borde - 28} ${x + b} ${borde}Q${n(x + b * 0.86)} ${y - 92} ${x} ${y - 108}Z" class="lleno"/>`);
    }
    for (const dx of [-68, 68]) partes.push(`<path d="M${x} ${y - 108}Q${n(x + dx * 0.86)} ${y - 92} ${x + dx} ${borde}"/>`);
    partes.push(`<path d="M${x} ${y - 108}V${y - 126}"/><path d="M${x} ${borde}V${y + 118}Q${x} ${y + 142} ${x + 22} ${y + 142}Q${x + 42} ${y + 142} ${x + 42} ${y + 122}" stroke-width="5"/>`);
    partes.push(`<path d="M${x - 110} ${y + 156}q20 -9 40 0t40 0t40 0t40 0t40 0"/>`);
    return partes;
  },

  /** Pájaro sobre el mar al amanecer (The Awakening). */
  gaviota() {
    const { x, y } = CENTRO_ADORNO;
    const mar = y + 44;
    const partes = [`<path d="M${x - 78} ${mar}A78 78 0 0 1 ${x + 78} ${mar}Z"/><path d="M${x - 66} ${mar}A66 66 0 0 1 ${x + 66} ${mar}Z"/>`];
    for (let i = 1; i < 16; i++) {
      const giro = Math.PI + (i * Math.PI) / 16;
      const largo = i % 2 ? 108 : 124;
      partes.push(`<path d="M${n(x + 90 * Math.cos(giro))} ${n(mar + 90 * Math.sin(giro))}L${n(x + largo * Math.cos(giro))} ${n(mar + largo * Math.sin(giro))}"/>`);
    }
    partes.push(`<path d="M${x - 128} ${y - 106}Q${x - 62} ${y - 142} ${x - 8} ${y - 62}Q${x + 34} ${y - 150} ${x + 126} ${y - 138}Q${x + 62} ${y - 112} ${x + 26} ${y - 46}Q${x + 14} ${y - 26} ${x - 4} ${y - 22}Q${x - 18} ${y - 14} ${x - 34} ${y - 18}L${x - 22} ${y - 34}Q${x - 62} ${y - 100} ${x - 128} ${y - 106}Z" class="lleno"/>`);
    for (let fila = 0; fila < 7; fila++) {
      const ancho = [180, 180, 160, 140, 120, 80, 40][fila];
      partes.push(`<path d="M${x - ancho} ${mar + 8 + fila * 16}${'q10 -8 20 0t20 0'.repeat(ancho / 20)}"/>`);
    }
    return partes;
  },

  /** Tintero y pluma ante la ventana que da a un muro (Bartleby). */
  tintero() {
    const { x, y } = CENTRO_ADORNO;
    const mesa = y + 96;
    const partes = [];
    // Ventana tapada por un muro de ladrillo
    for (let fila = 0; fila < 12; fila++) {
      const alto = y - 156 + fila * 21;
      partes.push(`<path d="M${x - 96} ${alto}H${x + 96}"/>`);
      for (let px = x - 96 + (fila % 2 ? 24 : 48); px < x + 96; px += 48) partes.push(`<path d="M${px} ${alto}v21"/>`);
    }
    partes.push(`<path d="M${x - 96} ${mesa}V${y - 156}H${x + 96}V${mesa}M${x - 106} ${mesa}V${y - 166}H${x + 106}V${mesa}"/>`);
    // Pluma
    partes.push(`<path d="M${x + 10} ${y + 44}C${x - 2} ${y - 30} ${x + 26} ${y - 106} ${x + 86} ${y - 140}C${x + 92} ${y - 84} ${x + 70} ${y - 22} ${x + 24} ${y + 14}Z" class="tapa"/><path d="M${x + 6} ${y + 60}Q${x + 24} ${y - 50} ${x + 84} ${y - 138}M${x + 30} ${y - 26}L${x + 64} ${y - 30}M${x + 40} ${y - 54}L${x + 76} ${y - 62}M${x + 54} ${y - 82}L${x + 84} ${y - 96}M${x + 28} ${y - 22}L${x + 16} ${y - 46}M${x + 40} ${y - 52}L${x + 32} ${y - 76}"/>`);
    // Tintero y mesa
    partes.push(`<path d="M${x - 16} ${y + 42}H${x + 28}V${y + 54}H${x - 16}Z" class="lleno"/><path d="M${x - 12} ${y + 54}L${x - 40} ${y + 74}V${mesa}H${x + 52}V${y + 74}L${x + 24} ${y + 54}Z" class="tapa"/><path d="M${x - 34} ${y + 80}H${x + 46}V${mesa - 6}H${x - 34}Z" class="lleno"/>`);
    partes.push(`<path d="M${x - 168} ${mesa}H${x + 168}V${mesa + 12}H${x - 168}Z" class="tapa"/><path d="M${x - 150} ${mesa + 12}V${y + 160}M${x + 150} ${mesa + 12}V${y + 160}"/>`);
    return partes;
  },

  /** Cristal de nieve (Ethan Frome). */
  copo() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [];
    for (let i = 0; i < 6; i++) {
      const brazo = [`M0 0V-160`];
      for (const [altura, largo] of [[52, 22], [78, 36], [104, 44], [130, 26]]) brazo.push(`M0 ${-altura}l${largo} ${-largo * 0.58}M0 ${-altura}l${-largo} ${-largo * 0.58}`);
      partes.push(`<g transform="translate(${x} ${y}) rotate(${i * 60})"><path d="${brazo.join('').replace(/-?\d+\.\d+/g, (numero) => n(Number(numero)))}" stroke-width="2.6"/><path d="M0 -172l7 9l-7 9l-7 -9Z" class="lleno"/><path d="M0 -30L26 -15M14 -52L32 -42"/></g>`);
    }
    const hexagono = (radio) => `M${[0, 1, 2, 3, 4, 5].map((i) => { const p = punto(radio, (i * Math.PI) / 3 - Math.PI / 2); return `${p.x} ${p.y}`; }).join('L')}Z`;
    partes.push(`<path d="${hexagono(34)}" class="tapa"/><path d="${hexagono(20)}" class="lleno"/>`);
    return partes;
  },

  /** La letra A, bordada (The Scarlet Letter). */
  letra() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [];
    // Bastidor con puntadas
    for (let i = 0; i < 72; i++) {
      const a = punto(154, (i * Math.PI) / 36);
      const b = punto(i % 2 ? 162 : 166, (i * Math.PI) / 36 + 0.04);
      partes.push(`<path d="M${a.x} ${a.y}L${b.x} ${b.y}"/>`);
    }
    partes.push(`<circle cx="${x}" cy="${y}" r="150"/><circle cx="${x}" cy="${y}" r="142"/>`);
    // Tallos a los lados
    for (const lado of [-1, 1]) {
      partes.push(`<path d="M${x + lado * 34} ${y + 112}C${x + lado * 110} ${y + 96} ${x + lado * 126} ${y + 10} ${x + lado * 70} ${y - 44}C${x + lado * 58} ${y - 58} ${x + lado * 72} ${y - 80} ${x + lado * 88} ${y - 66}"/>`);
      for (const [dx, dy, giro] of [[84, 84, 40], [108, 44, 10], [106, 4, -15], [88, -26, -35]]) partes.push(`<path d="M${x + lado * dx} ${y + dy}q-8 -14 0 -28q8 14 0 28Z" transform="rotate(${lado * (giro + 40)} ${x + lado * dx} ${y + dy})" class="lleno"/>`);
    }
    partes.push(`<path d="M${x - 10} ${y - 104}H${x + 10}L${x + 66} ${y + 78}H${x + 80}V${y + 90}H${x + 26}V${y + 78}H${x + 40}L${x + 28} ${y + 38}H${x - 28}L${x - 40} ${y + 78}H${x - 26}V${y + 90}H${x - 80}V${y + 78}H${x - 66}ZM${x} ${y - 62}L${x - 22} ${y + 20}H${x + 22}Z" class="lleno" fill-rule="evenodd"/>`);
    return partes;
  },

  /** Papel pintado con ojos que miran (The Yellow Wallpaper). */
  papel() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [`<path d="M${x - 126} ${y - 162}H${x + 126}V${y + 162}H${x - 126}Z"/>`];
    for (let fila = 0; fila < 4; fila++) {
      for (let columna = 0; columna < 3; columna++) {
        const px = x - 84 + columna * 84;
        const py = y - 121.5 + fila * 81;
        // Volutas alrededor de un hueco con forma de ojo
        partes.push(`<path d="M${px} ${py - 40}C${px + 34} ${py - 30} ${px + 42} ${py - 8} ${px + 42} ${py}C${px + 42} ${py + 8} ${px + 34} ${py + 30} ${px} ${py + 40}C${px - 34} ${py + 30} ${px - 42} ${py + 8} ${px - 42} ${py}C${px - 42} ${py - 8} ${px - 34} ${py - 30} ${px} ${py - 40}Z"/>`);
        for (const lado of [-1, 1]) partes.push(`<path d="M${px} ${py + 40}q${lado * 8} -16 ${lado * 22} -14q${lado * 10} 4 ${lado * 4} 12q${lado * -8} 4 ${lado * -8} -5M${px} ${py - 40}q${lado * 8} 16 ${lado * 22} 14q${lado * 10} -4 ${lado * 4} -12q${lado * -8} -4 ${lado * -8} 5"/>`);
        // En uno de los huecos hay alguien mirando
        const abierto = fila === 2 && columna === 1;
        partes.push(`<path d="M${px - 24} ${py}Q${px} ${py - 20} ${px + 24} ${py}Q${px} ${py + 20} ${px - 24} ${py}Z"${abierto ? ' class="tapa"' : ''}/>`);
        partes.push(abierto ? `<circle cx="${px}" cy="${py}" r="9" class="lleno"/>` : `<path d="M${px - 24} ${py}H${px + 24}"/>`);
      }
    }
    // Esquina despegada
    partes.push(`<path d="M${x + 126} ${y - 162}H${x + 62}Q${x + 70} ${y - 118} ${x + 126} ${y - 98}Z" class="tapa"/><path d="M${x + 62} ${y - 162}Q${x + 96} ${y - 148} ${x + 90} ${y - 112}Q${x + 106} ${y - 102} ${x + 126} ${y - 98}Q${x + 72} ${y - 112} ${x + 62} ${y - 162}Z" class="lleno"/>`);
    return partes;
  },

  /** Víbora enroscada bajo el sol de Misiones (Cuentos de amor de locura y de muerte). */
  vibora() {
    const { x, y } = CENTRO_ADORNO;
    const cy = y + 40;
    const puntos = [];
    for (let i = 0; i <= 120; i++) {
      const giro = (i / 120) * Math.PI * 4.5;
      const radio = 22 + (i / 120) * 104;
      puntos.push([x + radio * Math.cos(giro), cy + radio * 0.66 * Math.sin(giro)]);
    }
    const trazo = `M${puntos.map(([px, py]) => `${n(px)} ${n(py)}`).join('L')}`;
    const partes = [`<circle cx="${x}" cy="${y - 104}" r="34" class="lleno"/>`];
    for (let i = 0; i < 16; i++) {
      const giro = (i * Math.PI) / 8;
      partes.push(`<path d="M${n(x + 44 * Math.cos(giro))} ${n(y - 104 + 44 * Math.sin(giro))}L${n(x + (i % 2 ? 54 : 62) * Math.cos(giro))} ${n(y - 104 + (i % 2 ? 54 : 62) * Math.sin(giro))}"/>`);
    }
    // Cuerpo: un trazo grueso con las escamas marcadas encima
    partes.push(`<path d="${trazo}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>`);
    for (let i = 8; i < 118; i += 5) partes.push(`<circle cx="${n(puntos[i][0])}" cy="${n(puntos[i][1])}" r="3.4" class="tapa" stroke="none"/>`);
    const [fx, fy] = puntos.at(-1);
    partes.push(`<path d="M${n(fx)} ${n(fy - 10)}C${n(fx + 18)} ${n(fy - 18)} ${n(fx + 38)} ${n(fy - 14)} ${n(fx + 44)} ${n(fy)}C${n(fx + 38)} ${n(fy + 14)} ${n(fx + 18)} ${n(fy + 18)} ${n(fx)} ${n(fy + 10)}Z" class="lleno"/>`);
    partes.push(`<path d="M${n(fx + 44)} ${n(fy)}h12l9 -7m-9 7l9 7"/>`);
    return partes;
  },

  /** Pluma y velo de monja sobre un libro abierto (Respuesta a sor Filotea). */
  libro() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [];
    // Rayos: el saber que defiende
    for (let i = 1; i < 18; i++) {
      const giro = Math.PI + (i * Math.PI) / 18;
      const lejos = i % 2 ? 150 : 172;
      partes.push(`<path d="M${n(x + 104 * Math.cos(giro))} ${n(y + 24 + 104 * Math.sin(giro))}L${n(x + lejos * Math.cos(giro))} ${n(y + 24 + lejos * Math.sin(giro))}"/>`);
    }
    // Pluma
    partes.push(`<path d="M${x} ${y + 66}C${x - 30} ${y + 8} ${x - 30} ${y - 48} ${x + 8} ${y - 92}C${x + 36} ${y - 40} ${x + 28} ${y + 16} ${x} ${y + 66}Z" class="tapa"/><path d="M${x} ${y + 92}C${x - 2} ${y + 30} ${x - 4} ${y - 30} ${x + 8} ${y - 90}"/>`);
    for (let i = 0; i < 7; i++) partes.push(`<path d="M${x - 1} ${y + 44 - i * 18}l${-15 + i} -14M${x} ${y + 44 - i * 18}l${17 - i} -12"/>`);
    // Libro
    partes.push(`<path d="M${x} ${y + 92}C${x - 40} ${y + 62} ${x - 100} ${y + 62} ${x - 146} ${y + 76}V${y + 140}C${x - 100} ${y + 126} ${x - 40} ${y + 126} ${x} ${y + 154}C${x + 40} ${y + 126} ${x + 100} ${y + 126} ${x + 146} ${y + 140}V${y + 76}C${x + 100} ${y + 62} ${x + 40} ${y + 62} ${x} ${y + 92}Z" class="tapa"/><path d="M${x} ${y + 92}V${y + 154}"/>`);
    for (const lado of [-1, 1]) for (const dy of [90, 102, 114]) partes.push(`<path d="M${x + lado * 16} ${y + dy + 4}C${x + lado * 50} ${y + dy - 12} ${x + lado * 96} ${y + dy - 12} ${x + lado * 130} ${y + dy - 4}"/>`);
    partes.push(`<path d="M${x - 146} ${y + 144}C${x - 100} ${y + 130} ${x - 40} ${y + 130} ${x} ${y + 158}C${x + 40} ${y + 130} ${x + 100} ${y + 130} ${x + 146} ${y + 144}V${y + 152}C${x + 100} ${y + 138} ${x + 40} ${y + 138} ${x} ${y + 167}C${x - 40} ${y + 138} ${x - 100} ${y + 138} ${x - 146} ${y + 152}Z" class="lleno"/>`);
    return partes;
  },

  /** Cañas de azúcar (Sab). */
  canaveral() {
    const { x, y } = CENTRO_ADORNO;
    const suelo = y + 140;
    const partes = [`<circle cx="${x}" cy="${y - 40}" r="92"/><circle cx="${x}" cy="${y - 40}" r="82"/>`];
    for (const [dx, alto, lleno] of [[-88, 190, 0], [88, 196, 0], [-46, 238, 1], [46, 230, 1], [0, 270, 0]]) {
      const px = x + dx;
      const cima = suelo - alto;
      // Hojas
      for (const [subida, largo] of [[0, 66], [34, 58], [78, 50]]) {
        partes.push(`<path d="M${px} ${cima + subida + 22}Q${px + largo * 0.5} ${cima + subida - 26} ${px + largo} ${cima + subida + 20}Q${px + largo * 0.46} ${cima + subida - 10} ${px} ${cima + subida + 30}Z" class="${lleno ? 'lleno' : 'tapa'}"/>`);
        partes.push(`<path d="M${px} ${cima + subida + 22}Q${px - largo * 0.5} ${cima + subida - 26} ${px - largo} ${cima + subida + 20}Q${px - largo * 0.46} ${cima + subida - 10} ${px} ${cima + subida + 30}Z" class="${lleno ? 'lleno' : 'tapa'}"/>`);
      }
      partes.push(`<path d="M${px - 7} ${suelo}V${cima + 18}H${px + 7}V${suelo}Z" class="tapa"/>`);
      for (let nudo = cima + 46; nudo < suelo - 8; nudo += 28) partes.push(`<path d="M${px - 9} ${nudo}H${px + 9}M${px - 9} ${nudo + 4}H${px + 9}"/>`);
    }
    partes.push(`<path d="M${x - 160} ${suelo}H${x + 160}M${x - 120} ${suelo + 12}H${x + 120}"/>`);
    return partes;
  },

  /** Cisne en el lago (Azul...). */
  cisne() {
    const { x, y } = CENTRO_ADORNO;
    const agua = y + 72;
    const partes = [];
    for (const [dx, dy, r] of [[-120, -120, 3], [-84, -146, 2.4], [92, -138, 3], [136, -92, 2.4], [58, -108, 2], [-140, -66, 2], [124, -30, 2.4]]) partes.push(`<circle cx="${x + dx}" cy="${y + dy}" r="${r}" class="lleno"/>`);
    partes.push(`<path d="M${x - 118} ${agua}C${x - 106} ${y + 2} ${x - 52} ${y - 20} ${x + 8} ${y + 6}C${x + 44} ${y + 20} ${x + 92} ${y + 6} ${x + 138} ${y - 30}C${x + 136} ${y + 30} ${x + 104} ${y + 62} ${x + 62} ${agua}Z" class="lleno"/>`);
    partes.push(`<path d="M${x - 20} ${y + 16}C${x + 20} ${y - 24} ${x + 76} ${y - 46} ${x + 128} ${y - 52}C${x + 112} ${y - 4} ${x + 72} ${y + 34} ${x + 22} ${y + 46}C${x} ${y + 48} ${x - 18} ${y + 36} ${x - 20} ${y + 16}Z" class="tapa"/><path d="M${x} ${y + 26}Q${x + 60} ${y} ${x + 118} ${y - 42}M${x + 8} ${y + 36}Q${x + 60} ${y + 18} ${x + 102} ${y - 16}"/>`);
    // Cuello en forma de interrogación
    partes.push(`<path d="M${x - 78} ${y + 34}C${x - 30} ${y - 18} ${x - 132} ${y - 44} ${x - 104} ${y - 92}C${x - 94} ${y - 110} ${x - 66} ${y - 108} ${x - 60} ${y - 88}" stroke-width="15" stroke-linecap="round"/>`);
    partes.push(`<path d="M${x - 66} ${y - 94}L${x - 50} ${y - 62}L${x - 54} ${y - 92}Z" class="lleno"/>`);
    for (let fila = 0; fila < 6; fila++) {
      const ancho = 172 - fila * 24;
      partes.push(`<path d="M${x - ancho} ${agua + 10 + fila * 13}H${n(x - ancho * 0.3)}M${n(x - ancho * 0.18)} ${agua + 10 + fila * 13}H${n(x + ancho * 0.5)}M${n(x + ancho * 0.62)} ${agua + 10 + fila * 13}H${x + ancho}"/>`);
    }
    return partes;
  },

  /** Campanario con enredadera y palomas (Angelina). */
  campanario() {
    const { x, y } = CENTRO_ADORNO;
    const suelo = y + 146;
    const partes = [`<path d="M${x - 172} ${suelo}L${x - 104} ${y + 44}L${x - 62} ${y + 92}M${x + 62} ${y + 84}L${x + 112} ${y + 26}L${x + 172} ${suelo}"/>`];
    partes.push(`<path d="M${x - 62} ${suelo}V${y - 44}H${x + 62}V${suelo}Z" class="tapa"/><path d="M${x - 72} ${y - 44}H${x + 72}V${y - 56}H${x - 72}Z" class="lleno"/><path d="M${x - 72} ${y + 48}H${x + 72}V${y + 60}H${x - 72}Z" class="tapa"/>`);
    partes.push(`<path d="M${x - 56} ${y - 56}C${x - 54} ${y - 106} ${x - 22} ${y - 124} ${x} ${y - 126}C${x + 22} ${y - 124} ${x + 54} ${y - 106} ${x + 56} ${y - 56}Z" class="tapa"/><path d="M${x} ${y - 126}V${y - 56}M${x - 28} ${y - 56}Q${x - 26} ${y - 104} ${x} ${y - 126}Q${x + 26} ${y - 104} ${x + 28} ${y - 56}"/>`);
    partes.push(`<path d="M${x} ${y - 126}V${y - 168}M${x - 13} ${y - 154}H${x + 13}" stroke-width="4"/>`);
    // Vano y campana
    partes.push(`<path d="M${x - 34} ${y + 48}V${y}A34 34 0 0 1 ${x + 34} ${y}V${y + 48}Z"/><path d="M${x - 24} ${y + 32}C${x - 14} ${y + 24} ${x - 18} ${y - 8} ${x} ${y - 10}C${x + 18} ${y - 8} ${x + 14} ${y + 24} ${x + 24} ${y + 32}Z" class="lleno"/><circle cx="${x}" cy="${y + 38}" r="5" class="lleno"/><path d="M${x} ${y - 10}V${y - 34}"/>`);
    partes.push(`<path d="M${x - 20} ${suelo}V${y + 104}A20 20 0 0 1 ${x + 20} ${y + 104}V${suelo}Z" class="lleno"/>`);
    // Enredadera
    partes.push(`<path d="M${x + 48} ${suelo}C${x + 30} ${y + 118} ${x + 62} ${y + 92} ${x + 46} ${y + 62}C${x + 34} ${y + 36} ${x + 60} ${y + 10} ${x + 48} ${y - 34}"/>`);
    for (const [dx, dy, lado] of [[42, 124, -1], [50, 104, 1], [50, 80, -1], [42, 34, 1], [50, 12, -1], [52, -14, 1]]) partes.push(`<path d="M${x + dx} ${y + dy}q${lado * 12} -10 ${lado * 18} 2q${lado * -8} 8 ${lado * -18} -2Z" class="lleno"/>`);
    // Palomas
    for (const [dx, dy, t] of [[-124, -96, 1], [-92, -128, 0.7], [116, -112, 0.9]]) partes.push(`<path d="M${x + dx - 20 * t} ${y + dy - 8 * t}Q${x + dx - 8 * t} ${y + dy - 12 * t} ${x + dx} ${y + dy}Q${x + dx + 8 * t} ${y + dy - 12 * t} ${x + dx + 20 * t} ${y + dy - 8 * t}"/>`.replace(/-?\d+\.\d+/g, (numero) => n(Number(numero))));
    partes.push(`<path d="M${x - 176} ${suelo}H${x + 176}"/>`);
    return partes;
  },

  /** Palmeras junto al agua (Oasis en la vida). */
  oasis() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [`<circle cx="${x + 70}" cy="${y - 62}" r="44"/><circle cx="${x + 70}" cy="${y - 62}" r="36"/>`];
    partes.push(`<path d="M${x - 176} ${y + 82}Q${x - 110} ${y + 34} ${x - 40} ${y + 70}Q${x + 60} ${y + 22} ${x + 176} ${y + 82}Z" class="tapa"/>`);
    const palmera = (px, pie, cimaX, cimaY, t) => {
      partes.push(`<path d="M${px - 7 * t} ${pie}Q${px - 4} ${(pie + cimaY) / 2} ${cimaX - 3} ${cimaY}H${cimaX + 3}Q${px + 10} ${(pie + cimaY) / 2} ${px + 7 * t} ${pie}Z" class="lleno"/>`);
      for (const [dx, dy, curva] of [[-84, 34, -44], [-74, -10, -40], [-40, -44, -34], [40, -44, -34], [74, -10, -40], [84, 34, -44]]) {
        const fx = n(cimaX + dx * t);
        const fy = n(cimaY + dy * t);
        const cx = n(cimaX + dx * 0.5 * t);
        partes.push(`<path d="M${cimaX} ${cimaY}Q${cx} ${n(cimaY + (dy / 2 + curva) * t)} ${fx} ${fy}Q${cx} ${n(cimaY + (dy / 2 + curva * 0.35) * t)} ${cimaX} ${cimaY}Z" class="${Math.abs(dx) === 74 ? 'lleno' : 'tapa'}"/>`);
      }
      for (const dx of [-7, 0, 7]) partes.push(`<circle cx="${cimaX + dx}" cy="${cimaY + 7}" r="5" class="tapa"/>`);
    };
    palmera(x + 62, y + 92, x + 84, y - 6, 0.72);
    palmera(x - 46, y + 96, x - 30, y - 84, 1);
    // Estanque
    partes.push(`<path d="M${x - 130} ${y + 114}Q${x} ${y + 78} ${x + 130} ${y + 114}Q${x} ${y + 156} ${x - 130} ${y + 114}Z" class="tapa"/><path d="M${x - 80} ${y + 112}H${x - 12}M${x + 6} ${y + 112}H${x + 84}M${x - 54} ${y + 123}H${x + 26}M${x + 44} ${y + 123}H${x + 62}M${x - 20} ${y + 101}H${x + 40}"/>`);
    return partes;
  },

  /** Estrella de Navidad sobre la sierra (La Navidad en las montañas). */
  estrella() {
    const { x, y } = CENTRO_ADORNO;
    const cielo = y - 82;
    const partes = [];
    const puntas = [];
    for (let i = 0; i < 16; i++) {
      const giro = (i * Math.PI) / 8 - Math.PI / 2;
      const radio = i % 2 ? 13 : i % 4 ? 34 : 62;
      puntas.push(`${n(x + radio * Math.cos(giro))} ${n(cielo + radio * Math.sin(giro))}`);
      if (i % 2) partes.push(`<path d="M${n(x + 34 * Math.cos(giro))} ${n(cielo + 34 * Math.sin(giro))}L${n(x + 54 * Math.cos(giro))} ${n(cielo + 54 * Math.sin(giro))}"/>`);
    }
    partes.push(`<path d="M${puntas.join('L')}Z" class="lleno"/>`);
    for (const [dx, mitad, alto] of [[-104, 80, 92], [104, 80, 104], [0, 96, 78]]) partes.push(`<path d="M${x + dx - mitad} ${y + 96}L${x + dx} ${y + 96 - alto}L${x + dx + mitad} ${y + 96}Z" class="tapa"/><path d="M${x + dx} ${y + 96 - alto}L${x + dx + 22} ${y + 96}M${x + dx} ${y + 96 - alto}l-18 30l12 -6l8 12l10 -12l12 8Z"/>`);
    // Pueblo
    partes.push(`<path d="M${x - 178} ${y + 96}H${x + 178}V${y + 98}H${x - 178}Z" class="lleno"/>`);
    for (const [dx, ancho] of [[-118, 42], [-66, 36], [64, 38], [114, 42]]) partes.push(`<path d="M${x + dx - ancho / 2} ${y + 136}V${y + 108}H${x + dx + ancho / 2}V${y + 136}Z" class="tapa"/><path d="M${x + dx - ancho / 2 - 6} ${y + 108}L${x + dx} ${y + 88}L${x + dx + ancho / 2 + 6} ${y + 108}Z" class="lleno"/><path d="M${x + dx - 5} ${y + 126}h10v-9h-10Z"/>`);
    partes.push(`<path d="M${x - 26} ${y + 136}V${y + 84}H${x + 26}V${y + 136}Z" class="tapa"/><path d="M${x - 32} ${y + 84}L${x} ${y + 52}L${x + 32} ${y + 84}Z" class="lleno"/><path d="M${x} ${y + 52}V${y + 34}M${x - 6} ${y + 41}H${x + 6}M${x - 9} ${y + 136}V${y + 114}A9 9 0 0 1 ${x + 9} ${y + 114}V${y + 136}"/><circle cx="${x}" cy="${y + 94}" r="5"/>`);
    partes.push(`<path d="M${x - 160} ${y + 136}H${x + 160}M${x - 110} ${y + 148}H${x + 110}"/>`);
    return partes;
  },

  /** Mate con su bombilla (El casamiento de Laucha). */
  mate() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [];
    // Bombilla, que sale por detrás
    partes.push(`<path d="M${x + 12} ${y - 34}L${x + 62} ${y - 146}" stroke-width="9" stroke-linecap="round"/><path d="M${x + 62} ${y - 146}L${x + 88} ${y - 156}" stroke-width="9" stroke-linecap="round"/><circle cx="${x + 38}" cy="${y - 92}" r="10" class="lleno"/>`);
    // Vapor
    for (const dx of [-44, -18]) partes.push(`<path d="M${x + dx} ${y - 66}q-14 -18 0 -36t0 -36"/>`);
    // Calabaza
    partes.push(`<path d="M${x - 46} ${y - 44}C${x - 40} ${y - 14} ${x - 96} ${y + 10} ${x - 92} ${y + 66}C${x - 88} ${y + 116} ${x - 44} ${y + 136} ${x} ${y + 136}C${x + 44} ${y + 136} ${x + 88} ${y + 116} ${x + 92} ${y + 66}C${x + 96} ${y + 10} ${x + 40} ${y - 14} ${x + 46} ${y - 44}Z" class="tapa"/>`);
    partes.push(`<ellipse cx="${x}" cy="${y - 44}" rx="50" ry="13" class="tapa"/><ellipse cx="${x}" cy="${y - 44}" rx="39" ry="8" class="lleno"/>`);
    // Guarda de plata
    partes.push(`<path d="M${x - 91} ${y + 48}Q${x} ${y + 74} ${x + 91} ${y + 48}M${x - 90} ${y + 84}Q${x} ${y + 112} ${x + 90} ${y + 84}"/>`);
    for (let i = -4; i <= 4; i++) {
      const px = x + i * 19;
      const py = n(y + 80 - i * i * 1.35);
      partes.push(`<path d="M${px} ${n(py - 11)}l8 11l-8 11l-8 -11Z" class="${i % 2 ? 'tapa' : 'lleno'}"/>`);
    }
    partes.push(`<path d="M${x - 34} ${y + 134}L${x - 46} ${y + 156}H${x + 46}L${x + 34} ${y + 134}" class="tapa"/><path d="M${x - 130} ${y + 156}H${x + 130}"/>`);
    return partes;
  },

  /** Balcón limeño de celosía (Tradiciones peruanas). */
  balcon() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [`<path d="M${x - 126} ${y - 92}H${x + 126}L${x + 108} ${y - 124}H${x - 108}Z" class="lleno"/><path d="M${x - 60} ${y - 124}Q${x} ${y - 172} ${x + 60} ${y - 124}" class="tapa"/><circle cx="${x}" cy="${y - 138}" r="7" class="lleno"/>`];
    partes.push(`<path d="M${x - 116} ${y - 92}H${x + 116}V${y + 96}H${x - 116}Z" class="tapa"/>`);
    for (let i = 0; i < 4; i++) {
      const px = x - 108 + i * 56;
      // Celosía
      partes.push(`<path d="M${px} ${y + 10}V${y - 58}A24 24 0 0 1 ${px + 48} ${y - 58}V${y + 10}Z"/>`);
      for (let k = 0; k < 4; k++) partes.push(`<path d="M${px + k * 12} ${y + 10}L${px + 48} ${y - 38 + k * 12}M${px} ${y - 38 + k * 12}L${px + 48 - k * 12} ${y + 10}M${px} ${y - 38 - 0 + k * 12}L${px + 12 + k * 12} ${y - 50}M${px + 48} ${y - 38 + k * 12}L${px + 36 - k * 12} ${y - 50}"/>`);
      // Tablero
      partes.push(`<path d="M${px} ${y + 28}H${px + 48}V${y + 84}H${px}Z"/><path d="M${px + 24} ${y + 36}L${px + 40} ${y + 56}L${px + 24} ${y + 76}L${px + 8} ${y + 56}Z"${i % 2 ? '' : ' class="lleno"'}/>`);
    }
    partes.push(`<path d="M${x - 124} ${y + 14}H${x + 124}V${y + 22}H${x - 124}Z" class="tapa"/><path d="M${x - 126} ${y + 96}H${x + 126}V${y + 108}H${x - 126}Z" class="lleno"/>`);
    for (const dx of [-100, -34, 34, 100]) partes.push(`<path d="M${x + dx - 12} ${y + 108}H${x + dx + 12}Q${x + dx + 8} ${y + 132} ${x + dx} ${y + 148}Q${x + dx - 8} ${y + 132} ${x + dx - 12} ${y + 108}Z" class="tapa"/>`);
    return partes;
  },

  /** Farola entre la niebla (Niebla). */
  farola() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [];
    for (const r of [58, 74, 90]) partes.push(`<circle cx="${x}" cy="${y - 92}" r="${r}" stroke-dasharray="${r === 74 ? '10 9' : '3 9'}"/>`);
    partes.push(`<path d="M${x - 5} ${y + 146}V${y - 54}H${x + 5}V${y + 146}Z" class="lleno"/><path d="M${x - 30} ${y + 146}Q${x - 10} ${y + 138} ${x - 9} ${y + 106}H${x + 9}Q${x + 10} ${y + 138} ${x + 30} ${y + 146}Z" class="lleno"/>`);
    partes.push(`<path d="M${x - 28} ${y - 34}H${x + 28}M${x - 11} ${y + 14}H${x + 11}" stroke-width="4"/>`);
    partes.push(`<path d="M${x - 16} ${y - 54}L${x - 28} ${y - 118}H${x + 28}L${x + 16} ${y - 54}Z" class="tapa"/><path d="M${x - 34} ${y - 118}H${x + 34}L${x + 12} ${y - 142}H${x - 12}Z" class="lleno"/><path d="M${x} ${y - 142}V${y - 156}"/>`);
    partes.push(`<path d="M${x} ${y - 66}C${x - 16} ${y - 76} ${x - 7} ${y - 90} ${x} ${y - 106}C${x + 7} ${y - 90} ${x + 16} ${y - 76} ${x} ${y - 66}Z" class="lleno"/>`);
    // Bancos de niebla: los de delante tapan la farola
    for (const [dx, dy, ancho, delante] of [[-74, -22, 74, 0], [86, -4, 78, 0], [-18, 44, 132, 1], [38, 74, 126, 1], [-34, 104, 136, 1], [92, 30, 60, 0], [-112, 74, 48, 0]]) {
      const onda = `M${x + dx - ancho} ${y + dy}q${ancho / 4} -9 ${ancho / 2} 0t${ancho / 2} 0t${ancho / 2} 0t${ancho / 2} 0`;
      if (delante) partes.push(`<path d="${onda}v12q${-ancho / 4} 9 ${-ancho / 2} 0t${-ancho / 2} 0t${-ancho / 2} 0t${-ancho / 2} 0Z" class="tapa"/>`);
      else partes.push(`<path d="${onda}"/>`);
    }
    return partes;
  },

  /** Colmena: Tula cría y cuida como las abejas de la novela (La tía Tula). */
  colmena() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [];
    const anchos = [34, 62, 82, 94, 98, 94, 82];
    anchos.forEach((ancho, i) => {
      const cy = y - 92 + i * 30;
      partes.push(`<rect x="${x - ancho}" y="${cy}" width="${ancho * 2}" height="30" rx="15" class="tapa"/><path d="M${x - ancho + 18} ${cy + 15}H${x + ancho - 18}" stroke-dasharray="9 7"/>`);
    });
    partes.push(`<path d="M${x - 22} ${y + 118}V${y + 92}A22 22 0 0 1 ${x + 22} ${y + 92}V${y + 118}Z" class="lleno"/><path d="M${x - 120} ${y + 118}H${x + 120}V${y + 130}H${x - 120}Z" class="lleno"/><path d="M${x - 92} ${y + 130}V${y + 154}M${x + 92} ${y + 130}V${y + 154}" stroke-width="5"/>`);
    partes.push(`<path d="M${x} ${y - 92}V${y - 108}" stroke-width="5"/>`);
    for (const [dx, dy, giro] of [[-124, -72, -24], [118, -96, 28], [140, 10, -14], [-142, 34, 18], [-58, -138, 12]]) {
      partes.push(`<g transform="translate(${x + dx} ${y + dy}) rotate(${giro})"><ellipse cx="-5" cy="-11" rx="6" ry="11" transform="rotate(-24 -5 -11)"/><ellipse cx="7" cy="-11" rx="6" ry="11" transform="rotate(24 7 -11)"/><ellipse cx="0" cy="0" rx="14" ry="8" class="lleno"/></g>`);
    }
    return partes;
  },

  /** Calavera con flores: la trama ocurre en torno al Día de Difuntos (Tirano Banderas). */
  calavera() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [];
    partes.push(`<path d="M${x - 62} ${y + 62}C${x - 112} ${y + 34} ${x - 116} ${y - 42} ${x - 82} ${y - 84}C${x - 44} ${y - 130} ${x + 44} ${y - 130} ${x + 82} ${y - 84}C${x + 116} ${y - 42} ${x + 112} ${y + 34} ${x + 62} ${y + 62}L${x + 54} ${y + 124}Q${x} ${y + 146} ${x - 54} ${y + 124}Z" class="tapa"/>`);
    for (const lado of [-1, 1]) {
      const cx = x + lado * 42;
      partes.push(`<circle cx="${cx}" cy="${y}" r="27" class="lleno"/>`);
      for (let i = 0; i < 12; i++) {
        const giro = (i * Math.PI) / 6;
        partes.push(`<circle cx="${n(cx + 34 * Math.cos(giro))}" cy="${n(y + 34 * Math.sin(giro))}" r="5.5" class="tapa"/>`);
      }
      partes.push(`<path d="M${x + lado * 64} ${y + 62}q${lado * 18} -4 ${lado * 22} -20"/>`);
    }
    partes.push(`<path d="M${x} ${y + 30}L${x - 13} ${y + 56}Q${x} ${y + 50} ${x + 13} ${y + 56}Z" class="lleno"/>`);
    partes.push(`<path d="M${x - 50} ${y + 92}Q${x} ${y + 108} ${x + 50} ${y + 92}"/>`);
    for (let i = -4; i <= 4; i++) partes.push(`<path d="M${x + i * 11} ${n(y + 84 - Math.abs(i) * 1.4)}V${n(y + 115 - Math.abs(i) * 1.4)}"/>`);
    // Flor en la frente
    for (let i = 0; i < 8; i++) partes.push(`<ellipse cx="${x}" cy="${y - 88}" rx="6" ry="13" transform="rotate(${i * 45} ${x} ${y - 70})" class="${i % 2 ? 'tapa' : 'lleno'}"/>`);
    partes.push(`<circle cx="${x}" cy="${y - 70}" r="7" class="tapa"/>`);
    // Cempasúchiles a los lados
    for (const lado of [-1, 1]) {
      const cx = x + lado * 128;
      const cy = y + 104;
      for (const [r, cuantos] of [[26, 14], [15, 9]]) for (let i = 0; i < cuantos; i++) {
        const giro = (i * 2 * Math.PI) / cuantos;
        partes.push(`<circle cx="${n(cx + r * Math.cos(giro))}" cy="${n(cy + r * Math.sin(giro))}" r="6.5" class="tapa"/>`);
      }
      partes.push(`<circle cx="${cx}" cy="${cy}" r="8" class="lleno"/>`);
    }
    return partes;
  },

  /** Espejo que deforma a un hombre con sombrero y bastón: el esperpento (Luces de bohemia). */
  espejo() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [`<ellipse cx="${x}" cy="${y - 14}" rx="102" ry="142" class="tapa"/><ellipse cx="${x}" cy="${y - 14}" rx="90" ry="130"/>`];
    for (let i = 0; i < 36; i++) {
      const giro = (i * Math.PI) / 18;
      partes.push(`<circle cx="${n(x + 96 * Math.cos(giro))}" cy="${n(y - 14 + 136 * Math.sin(giro))}" r="2.6" class="lleno"/>`);
    }
    partes.push(`<path d="M${x - 64} ${y + 152}L${x - 40} ${y + 118}M${x + 64} ${y + 152}L${x + 40} ${y + 118}M${x - 84} ${y + 152}H${x + 84}" stroke-width="4"/>`);
    // Figura torcida
    partes.push(`<path d="M${x - 24} ${y - 86}C${x - 34} ${y - 116} ${x - 4} ${y - 128} ${x + 12} ${y - 116}C${x + 24} ${y - 108} ${x + 22} ${y - 94} ${x + 26} ${y - 82}C${x + 44} ${y - 82} ${x + 50} ${y - 74} ${x + 34} ${y - 70}C${x + 6} ${y - 62} ${x - 28} ${y - 64} ${x - 48} ${y - 76}C${x - 54} ${y - 84} ${x - 42} ${y - 88} ${x - 24} ${y - 86}Z" class="lleno"/>`);
    partes.push(`<path d="M${x - 24} ${y - 66}C${x - 34} ${y - 40} ${x - 22} ${y - 26} ${x - 18} ${y - 4}C${x - 12} ${y + 10} ${x + 2} ${y + 8} ${x + 8} ${y - 6}C${x + 16} ${y - 26} ${x + 30} ${y - 40} ${x + 22} ${y - 68}" class="tapa"/><path d="M${x - 16} ${y - 48}h14M${x + 6} ${y - 50}h12M${x + 2} ${y - 46}l5 14l-9 1M${x - 16} ${y - 20}Q${x - 2} ${y - 28} ${x + 12} ${y - 20}M${x - 10} ${y - 14}L${x - 6} ${y + 4}M${x - 2} ${y - 16}V${y + 5}M${x + 6} ${y - 14}L${x + 2} ${y + 2}"/>`);
    partes.push(`<path d="M${x - 20} ${y + 2}C${x - 66} ${y + 14} ${x - 62} ${y + 54} ${x - 46} ${y + 76}C${x - 36} ${y + 90} ${x - 44} ${y + 98} ${x - 50} ${y + 100}Q${x} ${y + 122} ${x + 44} ${y + 102}C${x + 34} ${y + 80} ${x + 62} ${y + 62} ${x + 52} ${y + 34}C${x + 46} ${y + 16} ${x + 28} ${y + 6} ${x + 8} ${y}Q${x - 4} ${y + 14} ${x - 20} ${y + 2}Z" class="lleno"/>`);
    partes.push(`<path d="M${x + 60} ${y + 92}C${x + 74} ${y + 60} ${x + 54} ${y + 36} ${x + 68} ${y + 6}C${x + 72} ${y - 6} ${x + 60} ${y - 12} ${x + 54} ${y - 4}" stroke-width="5" stroke-linecap="round"/>`);
    return partes;
  },

  /** Barraca junto a la Albufera, con su barca (Cañas y barro). */
  barraca() {
    const { x, y } = CENTRO_ADORNO;
    const agua = y + 70;
    const partes = [`<circle cx="${x + 104}" cy="${y - 88}" r="28" class="lleno"/>`];
    partes.push(`<path d="M${x - 112} ${agua}L${x - 112} ${y + 18}H${x + 40}V${agua}Z" class="tapa"/>`);
    // Tejado de paja, muy alto
    partes.push(`<path d="M${x - 128} ${y + 22}L${x - 36} ${y - 118}L${x + 56} ${y + 22}L${x + 40} ${y + 26}L${x - 36} ${y - 88}L${x - 112} ${y + 26}Z" class="lleno"/><path d="M${x - 112} ${y + 22}L${x - 36} ${y - 90}L${x + 40} ${y + 22}Z" class="tapa"/>`);
    partes.push(`<path d="M${x - 36} ${y - 116}V${y - 146}M${x - 46} ${y - 136}H${x - 26}" stroke-width="4"/>`);
    partes.push(`<path d="M${x - 52} ${agua}V${y + 22}H${x - 20}V${agua}Z" class="lleno"/><path d="M${x - 94} ${y + 34}h24v18h-24ZM${x - 2} ${y + 34}h24v18h-24ZM${x - 46} ${y - 34}h20v22h-20ZM${x - 36} ${y - 34}v22"/>`);
    // Cañas
    for (const [dx, alto, curva] of [[88, 96, 8], [102, 128, 12], [118, 104, -6], [134, 136, 10], [150, 92, -8], [-142, 84, -8], [-156, 110, -10]]) {
      const px = x + dx;
      partes.push(`<path d="M${px} ${agua + 8}Q${px} ${agua - alto / 2} ${px + curva} ${agua - alto}"/><ellipse cx="${px + curva}" cy="${agua - alto}" rx="4.5" ry="14" class="lleno"/><path d="M${px} ${agua}q${curva > 0 ? 16 : -16} -22 ${curva > 0 ? 20 : -20} -46"/>`);
    }
    partes.push(`<path d="M${x - 176} ${agua}H${x + 70}"/>`);
    // Barca
    partes.push(`<path d="M${x - 40} ${agua + 30}Q${x + 30} ${agua + 44} ${x + 112} ${agua + 24}Q${x + 96} ${agua + 58} ${x + 40} ${agua + 60}Q${x - 18} ${agua + 60} ${x - 40} ${agua + 30}Z" class="lleno"/><path d="M${x + 4} ${agua + 62}L${x + 64} ${agua - 46}" stroke-width="3"/>`);
    partes.push(`<path d="M${x - 160} ${agua + 22}H${x - 70}M${x - 136} ${agua + 42}H${x - 58}M${x - 110} ${agua + 62}H${x - 34}M${x + 122} ${agua + 42}H${x + 164}M${x + 92} ${agua + 66}H${x + 142}M${x - 50} ${agua + 78}H${x + 72}"/>`);
    return partes;
  },

  /** Reloj de arena: el tiempo contra el que se escriben los sonetos (Sonnets). */
  arena() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [];
    for (const lado of [-1, 1]) {
      partes.push(`<path d="M${x - 92} ${y + lado * 138}h184v${lado * 14}h-184ZM${x - 80} ${y + lado * 126}h160v${lado * 8}h-160Z" class="lleno"/>`);
      partes.push(`<path d="M${x + lado * 74} ${y - 126}V${y + 126}" stroke-width="6"/><circle cx="${x + lado * 74}" cy="${y}" r="8" class="lleno"/><circle cx="${x + lado * 74}" cy="${y - 64}" r="5" class="lleno"/><circle cx="${x + lado * 74}" cy="${y + 64}" r="5" class="lleno"/>`);
    }
    partes.push(`<path d="M${x - 56} ${y - 126}C${x - 60} ${y - 50} ${x - 6} ${y - 36} ${x - 6} ${y}C${x - 6} ${y + 36} ${x - 60} ${y + 50} ${x - 56} ${y + 126}H${x + 56}C${x + 60} ${y + 50} ${x + 6} ${y + 36} ${x + 6} ${y}C${x + 6} ${y - 36} ${x + 60} ${y - 50} ${x + 56} ${y - 126}Z" class="tapa"/>`);
    // Arena: la que queda arriba, el hilo y el montón
    partes.push(`<path d="M${x - 44} ${y - 66}Q${x} ${y - 54} ${x + 44} ${y - 66}Q${x + 30} ${y - 38} ${x + 4} ${y - 14}L${x} ${y}L${x - 4} ${y - 14}Q${x - 30} ${y - 38} ${x - 44} ${y - 66}Z" class="lleno"/><path d="M${x} ${y}V${y + 84}" stroke-width="2.5"/><path d="M${x - 54} ${y + 124}Q${x - 30} ${y + 112} ${x} ${y + 76}Q${x + 30} ${y + 112} ${x + 54} ${y + 124}Z" class="lleno"/>`);
    return partes;
  },

  /** La manzana y la serpiente (Paradise Lost). */
  manzana() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [];
    partes.push(`<path d="M${x} ${y - 62}C${x - 30} ${y - 92} ${x - 104} ${y - 78} ${x - 104} ${y + 8}C${x - 104} ${y + 82} ${x - 50} ${y + 132} ${x} ${y + 112}C${x + 50} ${y + 132} ${x + 104} ${y + 82} ${x + 104} ${y + 8}C${x + 104} ${y - 78} ${x + 30} ${y - 92} ${x} ${y - 62}Z" class="lleno"/>`);
    partes.push(`<path d="M${x} ${y - 58}C${x - 2} ${y - 92} ${x + 8} ${y - 120} ${x + 26} ${y - 138}" stroke-width="7"/><path d="M${x + 10} ${y - 104}C${x + 36} ${y - 146} ${x + 84} ${y - 138} ${x + 108} ${y - 118}C${x + 78} ${y - 94} ${x + 40} ${y - 86} ${x + 10} ${y - 104}Z" class="tapa"/><path d="M${x + 12} ${y - 104}Q${x + 58} ${y - 122} ${x + 104} ${y - 118}"/>`);
    // La serpiente rodea la fruta: por delante en claro, con el borde fino
    const cuerpo = `M${x - 138} ${y + 138}C${x - 60} ${y + 168} ${x + 150} ${y + 128} ${x + 128} ${y + 70}C${x + 112} ${y + 30} ${x - 60} ${y + 70} ${x - 122} ${y + 26}C${x - 168} ${y - 12} ${x - 84} ${y - 44} ${x - 20} ${y - 22}C${x + 20} ${y - 8} ${x + 44} ${y - 14} ${x + 52} ${y - 34}`;
    partes.push(`<path d="${cuerpo}" stroke-width="24" stroke-linecap="round"/>`);
    partes.push(`<path d="${cuerpo}" stroke-width="19" stroke-linecap="round" style="stroke: var(--fondo)"/>`);
    partes.push(`<path d="${cuerpo}" stroke-width="5" stroke-dasharray="3 11" stroke-linecap="round"/>`);
    partes.push(`<path d="M${x + 40} ${y - 30}C${x + 34} ${y - 58} ${x + 50} ${y - 74} ${x + 64} ${y - 66}C${x + 80} ${y - 56} ${x + 74} ${y - 32} ${x + 58} ${y - 24}Z" class="tapa"/><circle cx="${x + 60}" cy="${y - 50}" r="3.5" class="lleno"/><path d="M${x + 62} ${y - 68}q6 -14 16 -18M${x + 70} ${y - 80}q0 -8 -4 -14" stroke-width="2.5"/>`);
    return partes;
  },

  /** La cesta de fruta de los duendes (Goblin Market). */
  cesta() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [`<path d="M${x - 108} ${y + 34}C${x - 108} ${y - 178} ${x + 108} ${y - 178} ${x + 108} ${y + 34}" stroke-width="9"/><path d="M${x - 108} ${y + 34}C${x - 108} ${y - 178} ${x + 108} ${y - 178} ${x + 108} ${y + 34}" stroke-width="5" stroke-dasharray="8 9" style="stroke: var(--fondo)"/>`];
    // Uvas que cuelgan por el borde, manzanas, cerezas e higos
    const hoja = (hx, hy, giro) => `<path d="M0 0Q14 -22 42 -8Q22 14 0 0ZM0 0L34 -7" transform="translate(${hx} ${hy}) rotate(${giro})" class="tapa"/>`;
    partes.push(hoja(x - 22, y - 62, -150), hoja(x + 18, y - 66, -40), hoja(x + 74, y - 16, -20), hoja(x - 72, y - 14, -165));
    for (const [dx, dy, r, clase] of [[-68, 4, 32, 'lleno'], [0, -34, 36, 'tapa'], [62, 0, 34, 'lleno'], [-2, 18, 30, 'lleno']]) {
      partes.push(`<circle cx="${x + dx}" cy="${y + dy}" r="${r}" class="${clase}"/><path d="M${x + dx} ${y + dy - r + 6}q2 -12 10 -18" stroke-width="3"/>`);
    }
    partes.push(`<path d="M${x - 128} ${y + 34}H${x + 128}L${x + 98} ${y + 144}Q${x} ${y + 158} ${x - 98} ${y + 144}Z" class="tapa"/>`);
    for (let fila = 0; fila < 4; fila++) {
      const fy = y + 52 + fila * 25;
      const medio = 120 - fila * 7.5;
      for (let i = 0; i < 9; i++) {
        const ancho = (medio * 2) / 9;
        if ((i + fila) % 2) partes.push(`<rect x="${n(x - medio + i * ancho + 2)}" y="${fy}" width="${n(ancho - 4)}" height="18" rx="6" class="lleno"/>`);
      }
    }
    partes.push(`<path d="M${x - 134} ${y + 28}h268v14h-268Z" class="lleno"/>`);
    for (const [dx, dy] of [[0, 0], [17, 2], [34, 0], [8, 15], [26, 16], [0, 30], [17, 31], [10, 46]]) partes.push(`<circle cx="${x + 46 + dx}" cy="${y + 40 + dy}" r="9.5" class="tapa"/>`);
    return partes;
  },

  /** El cuervo sobre el busto de Palas (The Raven). */
  cuervo() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [`<circle cx="${x + 18}" cy="${y - 40}" r="112"/><circle cx="${x + 18}" cy="${y - 40}" r="104" stroke-dasharray="2 8"/>`];
    // Busto, con su casco, de perfil
    partes.push(`<path d="M${x - 78} ${y + 152}V${y + 134}H${x + 78}V${y + 152}ZM${x - 52} ${y + 128}h104v-10h-104Z" class="lleno"/>`);
    partes.push(`<path d="M${x - 62} ${y + 116}Q${x - 54} ${y + 88} ${x - 18} ${y + 82}L${x - 20} ${y + 62}Q${x - 40} ${y + 66} ${x - 42} ${y + 54}L${x - 40} ${y + 46}L${x - 52} ${y + 40}L${x - 40} ${y + 20}Q${x - 42} ${y - 22} ${x + 4} ${y - 24}Q${x + 50} ${y - 20} ${x + 46} ${y + 30}Q${x + 42} ${y + 56} ${x + 30} ${y + 82}Q${x + 58} ${y + 88} ${x + 64} ${y + 116}Z" class="tapa"/>`);
    partes.push(`<path d="M${x - 44} ${y + 14}Q${x - 40} ${y - 24} ${x + 4} ${y - 26}Q${x + 54} ${y - 20} ${x + 48} ${y + 36}L${x + 34} ${y + 62}Q${x + 22} ${y + 20} ${x - 10} ${y + 16}Z" class="lleno"/><circle cx="${x - 28}" cy="${y + 30}" r="2.5" class="lleno"/>`);
    // El cuervo
    partes.push(`<path d="M${x - 92} ${y - 122}Q${x - 66} ${y - 134} ${x - 56} ${y - 138}C${x - 46} ${y - 160} ${x - 12} ${y - 158} ${x - 6} ${y - 134}C${x + 34} ${y - 122} ${x + 66} ${y - 86} ${x + 84} ${y - 46}L${x + 122} ${y + 6}L${x + 98} ${y - 4}L${x + 104} ${y + 18}L${x + 72} ${y - 18}C${x + 46} ${y - 22} ${x + 24} ${y - 30} ${x + 10} ${y - 38}C${x - 32} ${y - 42} ${x - 52} ${y - 80} ${x - 46} ${y - 108}C${x - 52} ${y - 116} ${x - 70} ${y - 116} ${x - 92} ${y - 122}Z" class="lleno"/>`);
    partes.push(`<circle cx="${x - 34}" cy="${y - 136}" r="4" class="tapa"/><path d="M${x - 8} ${y - 104}C${x + 24} ${y - 96} ${x + 54} ${y - 66} ${x + 74} ${y - 34}M${x - 10} ${y - 88}C${x + 14} ${y - 80} ${x + 38} ${y - 58} ${x + 54} ${y - 36}M${x - 8} ${y - 72}C${x + 8} ${y - 66} ${x + 20} ${y - 54} ${x + 32} ${y - 40}" style="stroke: var(--fondo)" stroke-width="2.5"/>`);
    partes.push(`<path d="M${x + 6} ${y - 40}V${y - 24}M${x + 20} ${y - 36}V${y - 22}" stroke-width="4"/>`);
    return partes;
  },

  /** Una abeja y un trébol (Poems, de Emily Dickinson). */
  abeja() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [];
    const ala = (lado, giro, largo, ancho) => `<g transform="translate(${x} ${y - 52}) rotate(${lado * giro})"><path d="M0 0C${-ancho} ${-largo * 0.4} ${-ancho} ${-largo} 0 ${-largo}C${ancho} ${-largo} ${ancho} ${-largo * 0.4} 0 0Z" class="tapa"/><path d="M0 0V${-largo * 0.82}M0 ${-largo * 0.35}Q${ancho * 0.5} ${-largo * 0.5} ${ancho * 0.5} ${-largo * 0.78}M0 ${-largo * 0.35}Q${-ancho * 0.5} ${-largo * 0.5} ${-ancho * 0.5} ${-largo * 0.78}"/></g>`;
    for (const lado of [-1, 1]) partes.push(ala(lado, 100, 104, 30), ala(lado, 66, 138, 38));
    partes.push(`<path d="M${x - 8} ${y - 108}Q${x - 14} ${y - 138} ${x - 32} ${y - 146}M${x + 8} ${y - 108}Q${x + 14} ${y - 138} ${x + 32} ${y - 146}" stroke-width="3"/>`);
    partes.push(`<circle cx="${x}" cy="${y - 92}" r="20" class="lleno"/><ellipse cx="${x}" cy="${y - 56}" rx="27" ry="25" class="lleno"/>`);
    partes.push(`<path d="M${x - 30} ${y - 22}C${x - 38} ${y + 20} ${x - 18} ${y + 56} ${x} ${y + 72}C${x + 18} ${y + 56} ${x + 38} ${y + 20} ${x + 30} ${y - 22}Q${x} ${y - 42} ${x - 30} ${y - 22}Z" class="tapa"/>`);
    for (const [dy, medio] of [[-18, 31], [8, 31], [32, 23]]) partes.push(`<path d="M${x - medio} ${y + dy}Q${x} ${y + dy + 10} ${x + medio} ${y + dy}L${x + medio - 1} ${y + dy + 12}Q${x} ${y + dy + 22} ${x - medio + 1} ${y + dy + 12}Z" class="lleno"/>`);
    // Dos tréboles: "To make a prairie it takes a clover and one bee"
    for (const lado of [-1, 1]) {
      const tx = x + lado * 96;
      const ty = y + 84;
      partes.push(`<path d="M${tx} ${ty}Q${tx - lado * 6} ${ty + 40} ${tx - lado * 34} ${ty + 70}" stroke-width="4"/>`);
      for (const giro of [0, 120, 240]) partes.push(`<path d="M0 0C-34 -12 -26 -44 0 -32C26 -44 34 -12 0 0Z" transform="translate(${tx} ${ty}) rotate(${giro})" class="lleno"/>`);
    }
    return partes;
  },

  /** El tulipán que Lulu compra para la mesa (Miss Lulu Bett). */
  tulipan() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [];
    // La ventana con visillos por la que acaba la maceta
    partes.push(`<path d="M${x - 118} ${y - 152}H${x + 118}V${y + 92}H${x - 118}ZM${x - 108} ${y - 142}H${x + 108}V${y + 92}M${x} ${y - 142}V${y + 92}M${x - 108} ${y - 34}H${x + 108}M${x - 108} ${y - 142}V${y + 92}"/>`);
    for (const lado of [-1, 1]) partes.push(`<path d="M${x + lado * 108} ${y - 142}H${x + lado * 16}Q${x + lado * 30} ${y - 60} ${x + lado * 108} ${y - 18}Z" class="tapa"/><path d="M${x + lado * 40} ${y - 142}Q${x + lado * 50} ${y - 74} ${x + lado * 108} ${y - 36}M${x + lado * 66} ${y - 142}Q${x + lado * 72} ${y - 88} ${x + lado * 108} ${y - 58}M${x + lado * 90} ${y - 142}Q${x + lado * 92} ${y - 108} ${x + lado * 108} ${y - 86}"/>`);
    partes.push(`<path d="M${x - 140} ${y + 148}H${x + 140}" stroke-width="5"/>`);
    partes.push(`<path d="M${x} ${y + 76}C${x + 4} ${y + 30} ${x - 4} ${y} ${x} ${y - 30}" stroke-width="6"/>`);
    partes.push(`<path d="M${x - 2} ${y + 76}C${x - 24} ${y + 56} ${x - 66} ${y + 22} ${x - 58} ${y - 22}C${x - 34} ${y - 6} ${x - 8} ${y + 32} ${x - 2} ${y + 76}Z" class="lleno"/><path d="M${x + 2} ${y + 76}C${x + 24} ${y + 60} ${x + 70} ${y + 40} ${x + 72} ${y + 2}C${x + 42} ${y + 10} ${x + 10} ${y + 40} ${x + 2} ${y + 76}Z" class="lleno"/>`);
    partes.push(`<path d="M${x} ${y - 26}C${x - 44} ${y - 28} ${x - 42} ${y - 76} ${x - 34} ${y - 108}Q${x - 18} ${y - 98} ${x - 14} ${y - 84}Q${x - 8} ${y - 106} ${x} ${y - 116}Q${x + 8} ${y - 106} ${x + 14} ${y - 84}Q${x + 18} ${y - 98} ${x + 34} ${y - 108}C${x + 42} ${y - 76} ${x + 44} ${y - 28} ${x} ${y - 26}Z" class="lleno"/><path d="M${x - 14} ${y - 84}Q${x - 18} ${y - 54} ${x} ${y - 34}Q${x + 18} ${y - 54} ${x + 14} ${y - 84}" style="stroke: var(--fondo)" stroke-width="2.5"/>`);
    partes.push(`<path d="M${x - 46} ${y + 90}H${x + 46}L${x + 34} ${y + 146}H${x - 34}Z" class="tapa"/><path d="M${x - 54} ${y + 72}h108v20h-108Z" class="lleno"/>`);
    return partes;
  },

  /** Un lirio oscuro que gotea (Les Fleurs du mal). */
  lirio() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [];
    partes.push(`<path d="M${x} ${y - 6}C${x - 14} ${y + 50} ${x + 16} ${y + 96} ${x - 4} ${y + 152}" stroke-width="7"/>`);
    for (const [py, lado] of [[y + 34, 1], [y + 66, -1], [y + 98, 1], [y + 126, -1]]) partes.push(`<path d="M${x + lado * 2} ${py - 7}L${x + lado * 24} ${py - 12}L${x + lado * 3} ${py + 5}Z" class="lleno"/>`);
    partes.push(`<path d="M${x} ${y + 120}C${x + 30} ${y + 60} ${x + 84} ${y + 56} ${x + 124} ${y + 84}C${x + 92} ${y + 122} ${x + 40} ${y + 138} ${x} ${y + 120}Z" class="tapa"/><path d="M${x + 4} ${y + 118}Q${x + 60} ${y + 84} ${x + 120} ${y + 85}M${x + 40} ${y + 100}q4 14 18 20M${x + 66} ${y + 90}q6 12 20 16M${x + 34} ${y + 103}q2 -14 12 -22M${x + 62} ${y + 91}q4 -10 14 -16"/>`);
    // Seis pétalos: los de atrás en claro y los de delante llenos
    const petalo = (giro, largo, ancho, clase) => `<g transform="translate(${x} ${y - 16}) rotate(${giro})"><path d="M0 0C${-ancho} ${-largo * 0.3} ${-ancho} ${-largo * 0.75} 0 ${-largo}C${ancho} ${-largo * 0.75} ${ancho} ${-largo * 0.3} 0 0Z" class="${clase}"/><path d="M0 ${-largo * 0.1}V${-largo * 0.86}"${clase === 'lleno' ? ' style="stroke: var(--fondo)"' : ''}/></g>`;
    partes.push(petalo(-38, 138, 30, 'tapa'), petalo(38, 138, 30, 'tapa'), petalo(0, 146, 34, 'lleno'), petalo(-82, 128, 32, 'lleno'), petalo(82, 128, 32, 'lleno'));
    for (const giro of [-26, -13, 0, 13, 26]) partes.push(`<g transform="translate(${x} ${y - 14}) rotate(${giro})"><path d="M0 0V-72" style="stroke: var(--fondo)" stroke-width="5"/><path d="M0 0V-72" stroke-width="2.5"/><ellipse cx="0" cy="-76" rx="9" ry="4.5" class="tapa"/></g>`);
    for (const [dx, dy, t] of [[-112, 30, 1], [-112, 64, 0.7], [112, 26, 0.9]]) partes.push(`<path d="M0 -14C10 0 9 11 0 11C-9 11 -10 0 0 -14Z" transform="translate(${x + dx} ${y + dy}) scale(${t})" class="lleno"/>`);
    return partes;
  },

  /** La botella de Sganarelle y el haz de leña (Le Médecin malgré lui). */
  botella() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [];
    partes.push(`<path d="M${x - 150} ${y + 148}H${x + 150}" stroke-width="4"/>`);
    // Haz de leña
    const troncos = [[-118, 122], [-70, 122], [-22, 122], [26, 122], [74, 122], [-94, 82], [-46, 82], [2, 82], [50, 82], [-70, 42], [-22, 42], [26, 42]];
    for (const [dx, dy] of troncos) partes.push(`<circle cx="${x + dx + 22}" cy="${y + dy}" r="23" class="tapa"/><circle cx="${x + dx + 22}" cy="${y + dy}" r="15"/><circle cx="${x + dx + 22}" cy="${y + dy}" r="7"/><path d="M${x + dx + 22} ${y + dy}l11 -18"/>`);
    // Botella forrada de mimbre, encima
    partes.push(`<path d="M${x - 14} ${y - 152}h28v12h-5V${y - 92}C${x + 14} ${y - 74} ${x + 50} ${y - 70} ${x + 50} ${y - 24}C${x + 50} ${y + 8} ${x + 34} ${y + 20} ${x} ${y + 20}C${x - 34} ${y + 20} ${x - 50} ${y + 8} ${x - 50} ${y - 24}C${x - 50} ${y - 70} ${x - 14} ${y - 74} ${x - 9} ${y - 92}V${y - 140}h-5Z" class="lleno"/>`);
    partes.push(`<path d="M${x - 49} ${y - 32}Q${x} ${y - 18} ${x + 49} ${y - 32}M${x - 49} ${y - 18}Q${x} ${y - 4} ${x + 49} ${y - 18}M${x - 46} ${y - 4}Q${x} ${y + 10} ${x + 46} ${y - 4}M${x - 24} ${y - 26}V${y + 16}M${x} ${y - 24}V${y + 20}M${x + 24} ${y - 26}V${y + 16}" style="stroke: var(--fondo)" stroke-width="2.5"/>`);
    // El vino sale a saludar: "vos petits glouglous"
    partes.push(`<circle cx="${x + 30}" cy="${y - 136}" r="5" class="lleno"/><circle cx="${x + 44}" cy="${y - 152}" r="3.5" class="lleno"/><circle cx="${x - 28}" cy="${y - 148}" r="4" class="lleno"/>`);
    return partes;
  },

  /** La retama en la ladera del Vesubio, bajo la luna (Canti). */
  volcan() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [];
    partes.push(`<path d="M${x + 96} ${y - 150}A30 30 0 1 0 ${x + 124} ${y - 106}A36 36 0 0 1 ${x + 96} ${y - 150}Z" class="lleno"/>`);
    partes.push(`<path d="M${x - 190} ${y + 92}C${x - 112} ${y + 60} ${x - 70} ${y - 30} ${x - 44} ${y - 70}Q${x - 30} ${y - 60} ${x - 16} ${y - 68}Q${x} ${y - 60} ${x + 14} ${y - 70}C${x + 46} ${y - 24} ${x + 96} ${y + 62} ${x + 190} ${y + 92}Z" class="lleno"/>`);
    for (const [dx, largo] of [[-22, 56], [-4, 96], [10, 44]]) partes.push(`<path d="M${x + dx} ${y - 62}q${dx / 3} ${largo / 2} ${dx / 1.4} ${largo}" style="stroke: var(--fondo)" stroke-width="3"/>`);
    partes.push(`<path d="M${x - 24} ${y - 84}C${x - 52} ${y - 108} ${x - 8} ${y - 116} ${x - 22} ${y - 138}C${x - 30} ${y - 154} ${x - 2} ${y - 158} ${x + 2} ${y - 146}M${x} ${y - 82}C${x - 14} ${y - 104} ${x + 24} ${y - 112} ${x + 16} ${y - 130}" stroke-width="3"/>`);
    partes.push(`<path d="M${x - 190} ${y + 92}Q${x} ${y + 64} ${x + 190} ${y + 92}V${y + 140}H${x - 190}Z" class="tapa"/>`);
    // Mata de retama
    for (const [dx, giro, alto] of [[-10, -46, 96], [-6, -26, 122], [0, -6, 134], [6, 14, 126], [10, 34, 106], [14, 54, 80]]) {
      const flores = [];
      for (let i = 0; i < 6; i++) flores.push(`<ellipse cx="${i % 2 ? 7 : -7}" cy="${-alto + i * 13}" rx="7.5" ry="5.5" transform="rotate(${i % 2 ? -28 : 28} ${i % 2 ? 7 : -7} ${-alto + i * 13})" class="tapa"/>`);
      partes.push(`<g transform="translate(${x + dx} ${y + 140}) rotate(${giro})"><path d="M0 0V${-alto}" stroke-width="5" style="stroke: var(--fondo)"/><path d="M0 0V${-alto}" stroke-width="2.5"/>${flores.join('')}</g>`);
    }
    partes.push(`<path d="M${x - 190} ${y + 140}H${x + 190}" stroke-width="3"/>`);
    return partes;
  },

  /** Los seis personajes, al fondo del escenario vacío (Sei personaggi in cerca d'autore). */
  siluetas() {
    const { x, y } = CENTRO_ADORNO;
    const suelo = y + 112;
    const partes = [];
    partes.push(`<path d="M${x} ${y - 158}V${y - 128}"/><path d="M${x - 8} ${y - 128}h16v10h-16Z" class="lleno"/><circle cx="${x}" cy="${y - 106}" r="13" class="tapa"/><path d="M${x - 5} ${y - 112}l5 8l5 -8"/>`);
    for (const giro of [-64, -40, 40, 64, 90, -90]) partes.push(`<path d="M0 22V34" transform="translate(${x} ${y - 106}) rotate(${giro})"/>`);
    partes.push(`<path d="M${x - 10} ${y - 86}L${x - 164} ${suelo + 12}Q${x} ${suelo + 44} ${x + 164} ${suelo + 12}L${x + 10} ${y - 86}Z" stroke-dasharray="4 7"/>`);
    const figura = (px, alto, falda) => {
      const r = alto * 0.085;
      const cy = suelo - alto + r;
      const hombro = cy + r * 1.5;
      const cuerpo = falda
        ? `M${px} ${n(hombro - 4)}C${n(px - alto * 0.13)} ${n(hombro)} ${n(px - alto * 0.1)} ${n(hombro + alto * 0.3)} ${n(px - alto * 0.17)} ${suelo}H${n(px + alto * 0.17)}C${n(px + alto * 0.1)} ${n(hombro + alto * 0.3)} ${n(px + alto * 0.13)} ${n(hombro)} ${px} ${n(hombro - 4)}Z`
        : `M${px} ${n(hombro - 4)}C${n(px - alto * 0.16)} ${n(hombro)} ${n(px - alto * 0.12)} ${n(hombro + alto * 0.2)} ${n(px - alto * 0.12)} ${n(suelo - alto * 0.36)}L${n(px - alto * 0.1)} ${suelo}H${n(px - 2)}L${px} ${n(suelo - alto * 0.36)}L${n(px + 2)} ${suelo}H${n(px + alto * 0.1)}L${n(px + alto * 0.12)} ${n(suelo - alto * 0.36)}C${n(px + alto * 0.12)} ${n(hombro + alto * 0.2)} ${n(px + alto * 0.16)} ${n(hombro)} ${px} ${n(hombro - 4)}Z`;
      return `<circle cx="${px}" cy="${n(cy)}" r="${n(r)}" class="lleno"/><path d="${cuerpo}" class="lleno"/>`;
    };
    // El hijo, el padre, la madre (con velo), la hijastra, el muchacho y la niña
    partes.push(figura(x - 116, 150, false), figura(x - 66, 158, false), figura(x - 14, 146, true), figura(x + 38, 148, true), figura(x + 84, 112, false), figura(x + 120, 82, true));
    partes.push(`<path d="M${x - 14} ${suelo - 150}C${x - 38} ${suelo - 148} ${x - 34} ${suelo - 108} ${x - 40} ${suelo - 74}H${x + 12}C${x + 6} ${suelo - 108} ${x + 10} ${suelo - 148} ${x - 14} ${suelo - 150}Z" class="lleno"/>`);
    partes.push(`<path d="M${x - 180} ${suelo}H${x + 180}" stroke-width="3"/>`);
    return partes;
  },

  /** La plancha con la que Mirandolina desespera al Caballero (La locandiera). */
  plancha() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [];
    // Puntilla de la ropa que está planchando
    partes.push(`<path d="M${x - 170} ${y + 86}H${x + 170}V${y + 122}H${x - 170}Z" class="tapa"/>`);
    for (let i = 0; i < 10; i++) partes.push(`<path d="M${x - 170 + i * 34} ${y + 122}a17 17 0 0 0 34 0" class="tapa"/><circle cx="${x - 153 + i * 34}" cy="${y + 124}" r="5" class="lleno"/><circle cx="${x - 153 + i * 34}" cy="${y + 104}" r="3"/>`);
    // Plancha de hierro
    partes.push(`<path d="M${x - 158} ${y + 84}C${x - 130} ${y + 46} ${x - 84} ${y + 10} ${x + 4} ${y + 8}H${x + 98}Q${x + 112} ${y + 10} ${x + 114} ${y + 24}L${x + 120} ${y + 84}Z" class="lleno"/><path d="M${x - 136} ${y + 66}H${x + 116}" style="stroke: var(--fondo)" stroke-width="4"/>`);
    partes.push(`<path d="M${x - 46} ${y + 16}V${y - 30}M${x + 82} ${y + 12}V${y - 30}" stroke-width="9"/><path d="M${x - 70} ${y - 56}H${x + 106}Q${x + 120} ${y - 42} ${x + 106} ${y - 28}H${x - 70}Q${x - 84} ${y - 42} ${x - 70} ${y - 56}Z" class="lleno"/><path d="M${x - 60} ${y - 42}H${x + 96}" style="stroke: var(--fondo)" stroke-width="2.5"/>`);
    // En el hierro, un corazón; delante, vapor
    partes.push(`<path d="M0 14C-26 -6 -16 -24 0 -10C16 -24 26 -6 0 14Z" transform="translate(${x + 22} ${y + 38})" class="tapa"/>`);
    for (const dx of [-124, -98]) partes.push(`<path d="M${x + dx} ${y + 12}c-16 -20 14 -30 0 -52c-12 -20 12 -28 2 -46" stroke-width="3"/>`);
    return partes;
  },

  /** Veleta con su gallo, como el primer poema (Libro de poemas). */
  veleta() {
    const { x, y } = CENTRO_ADORNO;
    const partes = [];
    partes.push(`<path d="M${x - 3} ${y + 150}V${y - 14}H${x + 3}V${y + 150}Z" class="lleno"/><circle cx="${x}" cy="${y + 112}" r="10" class="lleno"/><circle cx="${x}" cy="${y + 4}" r="7" class="lleno"/>`);
    // Rosa de los vientos
    partes.push(`<path d="M${x - 104} ${y + 62}H${x + 104}" stroke-width="4"/><path d="M${x - 46} ${y + 78}L${x + 46} ${y + 46}" stroke-width="3"/><path d="M${x - 4} ${y + 62}C${x - 10} ${y + 34} ${x - 42} ${y + 36} ${x - 36} ${y + 52}M${x + 4} ${y + 62}C${x + 10} ${y + 90} ${x + 42} ${y + 88} ${x + 36} ${y + 72}"/>`);
    for (const [letra, dx, dy] of [['O', -124, 62], ['E', 124, 62], ['S', -60, 86], ['N', 60, 38]]) {
      // Letras dibujadas con trazos, para no depender de ninguna fuente
      const trazos = { N: 'M-7 10V-10L7 10V-10', S: 'M7 -7C3 -12 -7 -11 -6 -4C-5 2 7 -1 7 5C7 12 -4 12 -7 7', E: 'M7 -10H-6V10H7M-6 0H4', O: 'M0 -10A9 10 0 1 0 0.1 -10Z' };
      partes.push(`<path d="${trazos[letra]}" transform="translate(${x + dx} ${y + dy})" stroke-width="3.5"/>`);
    }
    // Flecha y gallo
    partes.push(`<path d="M${x - 118} ${y - 14}H${x + 96}" stroke-width="5"/><path d="M${x + 126} ${y - 14}L${x + 90} ${y - 30}V${y + 2}Z" class="lleno"/><path d="M${x - 106} ${y - 14}L${x - 132} ${y - 32}H${x - 112}L${x - 92} ${y - 14}L${x - 112} ${y + 4}H${x - 132}Z" class="lleno"/>`);
    partes.push(`<path d="M${x - 8} ${y - 16}L${x - 12} ${y - 42}C${x - 44} ${y - 44} ${x - 58} ${y - 62} ${x - 60} ${y - 80}C${x - 76} ${y - 70} ${x - 92} ${y - 74} ${x - 98} ${y - 90}C${x - 88} ${y - 86} ${x - 84} ${y - 92} ${x - 88} ${y - 108}C${x - 92} ${y - 130} ${x - 62} ${y - 140} ${x - 46} ${y - 118}C${x - 34} ${y - 100} ${x - 22} ${y - 92} ${x - 4} ${y - 94}C${x + 18} ${y - 98} ${x + 20} ${y - 118} ${x + 28} ${y - 132}C${x + 34} ${y - 144} ${x + 56} ${y - 144} ${x + 60} ${y - 128}L${x + 76} ${y - 120}L${x + 60} ${y - 114}C${x + 58} ${y - 84} ${x + 46} ${y - 50} ${x + 8} ${y - 42}L${x + 8} ${y - 16}Z" class="lleno"/>`);
    partes.push(`<path d="M${x + 30} ${y - 140}C${x + 24} ${y - 154} ${x + 34} ${y - 160} ${x + 38} ${y - 150}C${x + 42} ${y - 164} ${x + 52} ${y - 160} ${x + 50} ${y - 148}C${x + 60} ${y - 154} ${x + 64} ${y - 144} ${x + 58} ${y - 136}Z" class="lleno"/><circle cx="${x + 46}" cy="${y - 126}" r="3.6" class="tapa"/><path d="M${x - 34} ${y - 78}Q${x - 8} ${y - 56} ${x + 22} ${y - 78}Q${x - 4} ${y - 84} ${x - 34} ${y - 78}Z" class="tapa"/>`);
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
  const colores = COLORES_POR_AUTOR[obra.autores[0]?.nombre] ?? COLORES[obra.tematicas?.[0]] ?? COLORES_HORROR;
  const { lineas, tamano } = ajustarTitulo(obra.titulo);
  const interlineado = tamano * TITULO.interlineado;
  const primeraLinea = TITULO.centroY - ((lineas.length - 1) * interlineado) / 2 + tamano * 0.35;
  const titulo = lineas
    .map((linea, i) => `<text x="300" y="${n(primeraLinea + i * interlineado)}" font-size="${tamano}" font-weight="600">${escaparXml(linea)}</text>`)
    .join('\n    ');

  const autores = (obra.autores.map((autor) => nombreParaPortada(autor.nombre)).join(' · ') || 'Anónimo').toUpperCase();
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
    ${ADORNOS[adorno](crearAzar(obra.id)).join('\n    ').replaceAll('var(--fondo)', colores.fondo)}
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
