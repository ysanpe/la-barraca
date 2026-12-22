// Pruebas de web.js. Uso: node --test

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { calcularDerechos } = require('./derechos.js');
const IDIOMAS = require('./idiomas.js');
const { crearLibro, edicionesDe } = require('./libros.js');
const { mapaDelSitio, ROBOTS, esPublicable, nombreArchivo, nombreObra, direccion, autoresConFechas, paginaInicio, paginaFicha, paginaLector, paginaAcerca, paginaContacto, paginaCuaderno, paginaNoEncontrada } = require('./web.js');

const LOVECRAFT = { nombre: 'Lovecraft, H. P.', nacimiento: 1890, muerte: 1937 };
const BISHOP = { nombre: 'Bishop, Zealia', nacimiento: 1897, muerte: 1968 };

const crearObra = (cambios = {}) => ({
  id: 1,
  titulo: 'Prueba',
  tematicas: ['Literatura estadounidense'],
  autores: [LOVECRAFT],
  idiomas: ['en'],
  temas: ['Horror tales -- Fiction'],
  resumen: 'Resumen',
  portada: null,
  audio: null,
  fuente: 'https://www.gutenberg.org/ebooks/1',
  copyright: false,
  publicada: 1928,
  ...cambios,
});

/** Lector de una obra con un texto corto. */
const lector = (obra, texto, idioma) => paginaLector(obra, crearLibro(obra, texto), idioma);

test('Solo se publica lo que es libre en los tres territorios y sin dudas', () => {
  const publicable = (cambios, anio = 2026) => esPublicable(calcularDerechos(crearObra(cambios), anio));
  assert.equal(publicable({}), true);
  assert.equal(publicable({ autores: [LOVECRAFT, BISHOP] }), false);
  // En 2040 ya es libre en la UE, pero en España no lo será hasta 2049
  assert.equal(publicable({ autores: [LOVECRAFT, BISHOP] }, 2040), false);
  assert.equal(publicable({ autores: [LOVECRAFT, BISHOP] }, 2049), true);
  assert.equal(publicable({ copyright: true }), false);
  assert.equal(publicable({ publicada: null }), false); // sin año, EE. UU. no se sabe
  assert.equal(publicable({ publicada: 1931 }), false); // en 2026, aún protegida en EE. UU.
  assert.equal(publicable({ autores: [] }), false);
});

test('El nombre del archivo no lleva tildes ni signos', () => {
  assert.equal(nombreArchivo({ id: 79401, titulo: "Pickman's model" }), '79401-pickmans-model.html');
  assert.equal(nombreArchivo({ id: 2, titulo: 'Canción: ¡Año ñ!' }), '2-cancion-ano-n.html');
  assert.equal(nombreArchivo({ id: 3, titulo: '道德經' }), '3.html');
  assert.equal(nombreObra({ id: 43, titulo: 'Strange Case' }, 'es'), '43-strange-case-es');
});

test('Las direcciones no llevan ".html" y parten de la raíz', () => {
  assert.equal(direccion('es'), '/');
  assert.equal(direccion('en'), '/en/');
  assert.equal(direccion('es', 'acerca.html'), '/acerca');
  assert.equal(direccion('en', 'obras/43-strange-case.html'), '/en/obras/43-strange-case');
  assert.equal(direccion('en', '404.html'), '/en/404');
});

test('Las fechas del autor toleran datos que faltan y años antes de Cristo', () => {
  assert.equal(autoresConFechas(crearObra()), 'H. P. Lovecraft (1890–1937)');
  const conAutor = (autor) => autoresConFechas({ autores: [autor] });
  assert.equal(conAutor({ nombre: 'Virgil', nacimiento: -71, muerte: -20 }), 'Virgil (71 a. C.–20 a. C.)');
  assert.equal(conAutor({ nombre: 'X', nacimiento: null, muerte: 1900 }), 'X (?–1900)');
});

test('Los datos del catálogo no pueden colar HTML en las páginas', () => {
  const obra = crearObra({ titulo: '<script>malo</script>', tematicas: ['<b>', '<i>'], resumen: '<img src=x>' });
  const paginas = [
    paginaInicio([obra]),
    paginaFicha(obra, calcularDerechos(obra, 2026)),
    lector(obra, 'Uno.'),
  ];
  for (const html of paginas) assert.doesNotMatch(html, /<script>malo|<img src=x>|<b>|<i>/);
});

test('El botón "Escuchar" solo aparece si la obra tiene audio', () => {
  const ficha = (obra) => paginaFicha(obra, calcularDerechos(obra, 2026));
  assert.doesNotMatch(ficha(crearObra()), /Escuchar/);
  assert.match(ficha(crearObra({ audio: 'https://ejemplo.test/audio.mp3' })), /Escuchar/);
});

test('El lector no comparte clase con la página "Sobre el proyecto", que va en dos columnas', () => {
  const clase = (html, etiqueta) => html.match(new RegExp(`<${etiqueta}[^>]* class="([^"]+)"`))[1];
  const articulo = clase(lector(crearObra({ formato: 'prosa' }), 'Uno.'), 'article');
  assert.notEqual(articulo, clase(paginaAcerca(), 'main'));
});

test('Hay un título y un resumen en cada idioma de lectura y al principio se ve el del original', () => {
  const obra = crearObra({ idiomas: ['fr'], traducciones: [{ idioma: 'de', titulo: 'Probe', resumen: 'Inhalt', traductor: { nombre: 'X' }, textos: [2] }] });
  const html = paginaFicha(obra, calcularDerechos(obra, 2026));
  assert.match(html, /<h1 class="titulo" lang="fr">Prueba<\/h1>\n<h1 class="titulo" lang="de" hidden>Probe<\/h1>/);
  assert.match(html, /<p class="resumen" lang="fr">Resumen<\/p>/);
  assert.match(html, /<p class="resumen" lang="de" hidden>Inhalt<\/p>/);
});

test('Todas las obras y traducciones del catálogo tienen su propio resumen', () => {
  for (const obra of require('../datos/catalogo.json').obras) {
    const resumenes = [obra, ...(obra.traducciones ?? [])].map(({ resumen }) => resumen);
    assert.ok(resumenes.every(Boolean), obra.titulo);
    assert.equal(new Set(resumenes).size, resumenes.length, obra.titulo);
  }
});

test('La nota sobre prejuicios solo aparece en las obras marcadas, en cada idioma de lectura', () => {
  const ficha = (obra, idioma) => paginaFicha(obra, calcularDerechos(obra, 2026), idioma);
  const marcada = crearObra({ notaPrejuicios: true, traducciones: [{ idioma: 'fr', titulo: 'Essai', traductor: { nombre: 'X' }, textos: [2] }] });
  assert.doesNotMatch(ficha(crearObra(), 'es'), /prejuicios/);
  assert.match(ficha(marcada, 'es'), /<p class="prejuicios" lang="en">This work reflects the prejudices/);
  assert.match(ficha(marcada, 'es'), /<p class="prejuicios" lang="fr" hidden>Cette œuvre reflète des préjugés/);
  // Ninguna obra marcada se queda sin aviso en alguno de sus idiomas
  for (const obra of require('../datos/catalogo.json').obras.filter(({ notaPrejuicios }) => notaPrejuicios)) {
    const html = ficha(obra, 'es');
    for (const { idiomas } of edicionesDe(obra)) assert.ok(html.includes(`class="prejuicios" lang="${idiomas[0]}"`), obra.titulo);
  }
});

test('Los datos de la ficha dicen en qué idiomas se puede leer la obra, con el original primero', () => {
  const ficha = (obra, idioma) => paginaFicha(obra, calcularDerechos(obra, 2026), idioma);
  assert.match(ficha(TRADUCIDA), /<dt>Disponible en<\/dt><dd>Inglés \(original\) · Español · Francés<\/dd>/);
  assert.match(ficha(TRADUCIDA, 'en'), /<dt>Available in<\/dt><dd>English \(original\) · French · Spanish<\/dd>/);
  assert.match(ficha(crearObra()), /<dt>Disponible en<\/dt><dd>[^<·]+ \(original\)<\/dd>/);
});

test('La ficha dice de dónde viene el texto: Project Gutenberg o Wikisource', () => {
  const fuente = (obra) => paginaFicha(obra, calcularDerechos(obra, 2026), 'es').match(/<dt>Fuente<\/dt><dd>(.*?)<\/dd>/)[1];
  assert.match(fuente(crearObra({ id: 5, fuente: 'https://www.gutenberg.org/ebooks/5' })), />Project Gutenberg, libro 5</);
  assert.equal(fuente(crearObra({ fuente: 'https://es.wikisource.org/wiki/X' })), '<a href="https://es.wikisource.org/wiki/X">Wikisource</a>');
});

test('El inicio presenta el proyecto y ofrece cada temática una sola vez', () => {
  const obras = [crearObra(), crearObra({ id: 2, idiomas: ['es'], tematicas: ['Teatro'] }), crearObra({ id: 3 })];
  const html = paginaInicio(obras);
  assert.match(html, /La Barraca reúne clásicos de dominio público, en su idioma original y con traducciones libres/);
  const opciones = [...html.split('id="genero"')[0].matchAll(/<option value="([^"]+)">([^<]+)</g)].map((m) => m.slice(1).join(':'));
  assert.deepEqual(opciones, ['Estadounidense:Estadounidense', 'Teatro:Teatro']);
});

test('Se puede filtrar por género, y solo se ofrecen los que hay', () => {
  const obras = [crearObra(), crearObra({ id: 2, formato: 'teatro' }), crearObra({ id: 3, formato: 'prosa' })];
  const generos = (html) => [...html.match(/<select id="genero">(.*?)<\/select>/)[1].matchAll(/<option value="([^"]*)">([^<]+)</g)].map((m) => m.slice(1).join(':'));
  assert.deepEqual(generos(paginaInicio(obras)), [':Todos', 'prosa:Prosa', 'teatro:Teatro']);
  assert.deepEqual(generos(paginaInicio(obras, 'en')), [':All', 'prosa:Prose', 'teatro:Drama']);
  assert.deepEqual([...paginaInicio(obras).matchAll(/data-genero="(\w+)"/g)].map((m) => m[1]), ['prosa', 'teatro', 'prosa']);
  const ficha = paginaFicha(obras[1], calcularDerechos(obras[1], 2026));
  assert.match(ficha, /<dt>Género<\/dt><dd>Teatro<\/dd>/);
});

const TRADUCIDA = crearObra({
  traducciones: [
    { idioma: 'fr', titulo: 'Épreuve', traductor: { nombre: 'Dupont, Anne', nacimiento: 1800, muerte: 1870 }, textos: [2, 3], fuente: 'https://www.gutenberg.org/ebooks/2', copyright: false },
    { idioma: 'es', titulo: 'Ensayo', traductor: { nombre: 'Pérez, Ana', nacimiento: 1850, muerte: 1920 }, textos: [4], fuente: 'https://www.gutenberg.org/ebooks/4', copyright: false },
  ],
});

test('La ficha deja elegir idioma solo si hay traducciones, con el original primero', () => {
  const ficha = (obra, idioma) => paginaFicha(obra, calcularDerechos(obra, 2026), idioma);
  assert.doesNotMatch(ficha(crearObra()), /elegir-idioma/);
  const opciones = (html) => [...html.matchAll(/<option value="(..)" data-enlace="([^"]+)" data-libro="([^"]+)">([^<]+)</g)].map((m) => m.slice(1).join(' '));
  assert.deepEqual(opciones(ficha(TRADUCIDA)), [
    'en /leer/1-prueba 1 Inglés (original)', 'es /leer/1-prueba-es 1-es Español', 'fr /leer/1-prueba-fr 1-fr Francés',
  ]);
  assert.match(ficha(TRADUCIDA, 'en'), />English \(original\)</);
  assert.match(ficha(TRADUCIDA, 'en'), /data-enlace="\/en\/leer\/1-prueba-fr"/);
});

test('El lector de una traducción dice quién la hizo, de dónde sale y guarda su propio punto', () => {
  const [original, francesa] = edicionesDe(TRADUCIDA);
  const html = paginaLector(TRADUCIDA, crearLibro(francesa, 'Un.'), 'es', francesa);
  assert.match(html, /data-obra="1-fr"/);
  assert.match(html, /<article lang="fr"/);
  assert.match(html, /<h1 lang="fr">Épreuve<\/h1><p>H\. P\. Lovecraft<\/p><p class="traductor">Traducción de Anne Dupont<\/p>/);
  assert.match(html, /ebooks\/2">Project Gutenberg<\/a>, <a href="[^"]+ebooks\/3">tomo 2</);
  assert.match(html, /Traducción de Anne Dupont, de dominio público/);
  assert.match(html, /href="\/en\/leer\/1-prueba-fr" lang="en"/);
  assert.doesNotMatch(html, /Se salta/);
  const anonima = { ...francesa, traductor: null };
  assert.match(paginaLector(TRADUCIDA, crearLibro(anonima, 'Un.'), 'es', anonima), /<p class="traductor">Traducción anónima<\/p>/);
  const incompleta = { ...francesa, incompleta: true };
  assert.match(paginaLector(TRADUCIDA, crearLibro(incompleta, 'Un.'), 'es', incompleta), /Traducción de Anne Dupont\. Se salta algunos pasajes/);
  // El original sigue como siempre: los puntos ya guardados valen
  assert.match(paginaLector(TRADUCIDA, crearLibro(original, 'One.')), /data-obra="1" /);
});

test('En el inicio, una obra traducida sale una vez y se encuentra por todos sus idiomas y títulos', () => {
  const html = paginaInicio([TRADUCIDA, crearObra({ id: 2 })]);
  assert.equal(html.match(/<li [^>]*data-texto/g).length, 2);
  assert.match(html, /data-texto="Prueba Épreuve Ensayo H\. P\. Lovecraft"[^>]* data-idiomas="inglés\|francés\|español"/);
  assert.match(html, /id="idioma"><option value="">Todos<\/option><option value="español" data-codigo="es">Español<\/option><option value="francés" data-codigo="fr">Francés<\/option><option value="inglés" data-codigo="en">Inglés</);
});

test('Los dos idiomas tienen los mismos textos, y ninguno está vacío', () => {
  const claves = (objeto) => Object.entries(objeto).flatMap(([clave, valor]) => {
    assert.ok(valor, `falta el texto de "${clave}"`);
    return typeof valor === 'object' ? [clave, ...claves(valor).map((hija) => `${clave}.${hija}`)] : [clave];
  });
  assert.deepEqual(claves(IDIOMAS.en).sort(), claves(IDIOMAS.es).sort());
});

test('Las páginas en inglés no tienen textos en español y enlazan con su versión', () => {
  const obra = crearObra();
  const paginas = {
    'index.html': paginaInicio([obra], 'en'),
    'obras/1-prueba.html': paginaFicha(obra, calcularDerechos(obra, 2026), 'en'),
    'leer/1-prueba.html': lector(obra, 'One.\n\n    II.\n\nTwo.', 'en'),
    'acerca.html': paginaAcerca('en'),
    'contacto.html': paginaContacto('en'),
    'cuaderno.html': paginaCuaderno('en'),
    '404.html': paginaNoEncontrada('en'),
  };
  for (const [ruta, html] of Object.entries(paginas)) {
    assert.match(html, /<html lang="en">/);
    assert.ok(html.includes(`href="${direccion('es', ruta)}" lang="es"`), `${ruta} no enlaza con la versión en español`);
    // Quitamos los nombres propios españoles, que no se traducen
    const visible = html.replace(/<script>.*?<\/script>/gs, '').replace(/<[^>]+>/g, ' ').replace(/Español|García|Lope de Vega|Calderón|Gymnopédie/g, '');
    assert.doesNotMatch(visible, /[áéíóúñ¿¡]|\b(de|los|para|obras|Leer|Tema|Idioma)\b/, ruta);
  }
});

test('Al compartir una página salen su título y su imagen, con direcciones completas', () => {
  const etiqueta = (html, nombre) => html.match(new RegExp(`<meta property="og:${nombre}" content="([^"]*)">`))[1];
  const obra = crearObra({ portada: 'datos/portadas/1.svg' });
  assert.equal(etiqueta(paginaInicio([obra]), 'url'), 'https://barracabooks.org/');
  assert.equal(etiqueta(paginaInicio([obra], 'en'), 'url'), 'https://barracabooks.org/en/');
  assert.equal(etiqueta(paginaInicio([obra], 'en'), 'image'), 'https://barracabooks.org/tarjetas/inicio-en.png');
  const ficha = paginaFicha(obra, calcularDerechos(obra, 2026), 'en');
  assert.equal(etiqueta(ficha, 'url'), 'https://barracabooks.org/en/obras/1-prueba');
  assert.equal(etiqueta(ficha, 'image'), 'https://barracabooks.org/tarjetas/1.png');
  assert.match(etiqueta(ficha, 'title'), /^Prueba, by H\. P\. Lovecraft/);
  // Sin portada, la imagen general
  assert.equal(etiqueta(lector(crearObra(), 'Uno.'), 'image'), 'https://barracabooks.org/tarjetas/inicio-es.png');
});

test('Cada página dice a los buscadores cuál es su dirección y cuál la del otro idioma', () => {
  const obra = crearObra();
  for (const idioma of ['es', 'en']) {
    const html = paginaFicha(obra, calcularDerechos(obra, 2026), idioma);
    assert.match(html, new RegExp(`<link rel="canonical" href="https://barracabooks.org/${idioma === 'en' ? 'en/' : ''}obras/1-prueba">`));
    assert.match(html, /<link rel="alternate" hreflang="es" href="https:\/\/barracabooks\.org\/obras\/1-prueba">/);
    assert.match(html, /<link rel="alternate" hreflang="en" href="https:\/\/barracabooks\.org\/en\/obras\/1-prueba">/);
    assert.match(html, /hreflang="x-default" href="https:\/\/barracabooks\.org\/obras/);
  }
  assert.doesNotMatch(paginaNoEncontrada(), /canonical|rel="alternate"/);
});

test('Todas las imágenes para compartir miden 1200 × 630', () => {
  const carpeta = path.join(__dirname, '..', 'datos', 'tarjetas');
  const { obras } = require('../datos/catalogo.json');
  for (const nombre of ['inicio-es', 'inicio-en', ...obras.filter(({ portada }) => portada).map(({ id }) => id)]) {
    const png = fs.readFileSync(path.join(carpeta, `${nombre}.png`));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630], nombre);
  }
});

test('La página de direcciones que no existen funciona desde cualquier carpeta', () => {
  const html = paginaNoEncontrada();
  for (const [, enlace] of html.matchAll(/(?:href|src)="([^"]*)"/g)) assert.match(enlace, /^(https:|\/|#)/);
  // Cada idioma tiene la suya, y la española lleva a la inglesa si hace falta
  assert.match(html, /Te has perdido entre versos/);
  assert.doesNotMatch(html, /Lost between/);
  assert.match(html, /location\.replace\('\/en\/404'\)/);
  assert.doesNotMatch(paginaNoEncontrada('en'), /location\.replace|entre versos/);
});


test('Cada obra del catálogo tiene tres temas en español y en inglés', () => {
  const temas = require('../colecciones/temas.json');
  for (const obra of require('../datos/catalogo.json').obras) {
    for (const idioma of ['es', 'en']) assert.equal(temas[obra.id]?.[idioma]?.length, 3, `${obra.titulo} (${idioma})`);
  }
});

test('La ficha enseña los temas en el idioma de la web', () => {
  const obra = crearObra({ id: 1342 });
  assert.match(paginaFicha(obra, calcularDerechos(obra, 2026), 'es'), /<dd lang="es">Amor · Matrimonio · Ironía<\/dd>/);
  assert.match(paginaFicha(obra, calcularDerechos(obra, 2026), 'en'), /<dd lang="en">Love · Marriage · Irony<\/dd>/);
});

test('La ficha avisa si la obra solo se lee en un idioma y no es el de la web', () => {
  const traduccion = (idioma) => ({ idioma, titulo: idioma, resumen: idioma, traductor: { nombre: 'X' }, textos: [2] });
  const aviso = (idiomas, idioma) => {
    const [original, ...otros] = idiomas;
    const obra = crearObra({ idiomas: [original], traducciones: otros.map(traduccion) });
    return paginaFicha(obra, calcularDerechos(obra, 2026), idioma).match(/<p class="nota disponible"[^>]*>([^<]*)/)?.[1];
  };
  assert.equal(aviso(['de'], 'en'), 'Available in German only.');
  assert.equal(aviso(['it'], 'es'), 'Disponible solo en italiano.');
  // Con varios idiomas no hace falta: ya están en el selector «Leer en» y en los datos
  assert.equal(aviso(['es', 'fr', 'it'], 'en'), undefined);
  assert.equal(aviso(['en', 'fr', 'it'], 'es'), undefined);
  assert.equal(aviso(['es', 'en'], 'en'), undefined);
});

test('Los resúmenes admiten cursiva y nada más', () => {
  const obra = crearObra({ resumen: '<i>Moby-Dick</i> <b>no</b>' });
  assert.match(paginaFicha(obra, calcularDerechos(obra, 2026)), /<i>Moby-Dick<\/i> &lt;b&gt;no/);
});

test('El inicio propone el primer libro en su propio apartado, en el idioma de la web si se puede', () => {
  const obra = crearObra({ traducciones: [{ idioma: 'es', titulo: 'Prueba', resumen: 'Resumen en español', traductor: { nombre: 'X' }, textos: [2] }] });
  const html = paginaInicio([obra, crearObra({ id: 2 })]);
  assert.equal(html.match(/class="destacado"/g).length, 1);
  assert.match(html, /<h2 id="destacado-titulo" class="etiqueta">Para empezar<\/h2>/);
  assert.match(html, /class="resumen-corto" lang="es">Resumen en español</);
  assert.match(html, /<a class="boton principal" href="\/leer\/1-prueba-es">Empezar a leer<\/a>/);
});

test('El índice solo aparece en obras con varios capítulos', () => {
  assert.doesNotMatch(lector(crearObra(), 'Uno.'), /class="indice"/);
  assert.match(lector(crearObra(), 'Uno.\n\n    II.\n\nDos.'), /href="#capitulo-2">Capítulo II</);
});

test('El teatro usa los nombres de los actos como títulos, sin número', () => {
  const obra = crearObra({ formato: 'teatro', idiomas: ['es'] });
  const html = lector(obra, 'ACTO PRIMERO.\n\nRITA. Sí.\n\nACTO SEGUNDO.\n\nRITA. No.');
  assert.match(html, /<h2>Acto primero<\/h2>/);
  assert.match(html, /<a href="#capitulo-2" lang="es">Acto segundo<\/a>/);
});

test('En las obras muy antiguas no se da un año de entrada en el dominio público', () => {
  const ficha = (muerte, publicada = 1928) => {
    const obra = crearObra({ autores: [{ nombre: 'X', nacimiento: null, muerte }], publicada });
    return paginaFicha(obra, calcularDerechos(obra, 2026));
  };
  assert.match(ficha(1920), /Dominio público desde 1991/);
  assert.doesNotMatch(ficha(1681, 1636), /Dominio público desde/);
});

test('Cada pieza de música existe y tiene su procedencia anotada', () => {
  const procedencia = fs.readFileSync(path.join(__dirname, '..', 'musica', 'procedencia.txt'), 'utf-8');
  const piezas = JSON.parse(paginaInicio([crearObra()]).match(/data-piezas="([^"]+)"/)[1].replaceAll('&quot;', '"'));
  assert.equal(piezas.length, 3);
  for (const { archivo, desde, hasta, volumen } of piezas) {
    const nombre = archivo.split('/').pop();
    assert.ok(fs.existsSync(path.join(__dirname, '..', 'musica', nombre)), `falta ${nombre}`);
    assert.ok(procedencia.includes(nombre), `${nombre} no tiene su procedencia`);
    // Y la copia de la ficha de Commons, con la licencia que tenía el día de la descarga
    const prueba = fs.readFileSync(path.join(__dirname, '..', 'musica', 'licencias', `${nombre.replace(/\.mp3$/, '')}.txt`), 'utf-8');
    assert.match(prueba, /Licencia según Commons: (Public domain|CC0)/);
    assert.ok(desde < hasta && volumen > 0 && volumen <= 1);
  }
});

test('El lector tiene marcapáginas y música, ocultos si no hay JavaScript', () => {
  const html = lector(crearObra(), 'Uno.');
  assert.match(html, /<button class="cinta" id="abrir-marcas" type="button" aria-label="Marcas" title="Marcas" aria-expanded="false" aria-controls="panel-marcas" hidden>/);
  assert.match(html, /<div class="panel-marcas" id="panel-marcas" hidden><button class="boton" id="marcar"[^>]*>Marcar esta página</);
  assert.match(html, /<label class="lista" hidden><span>Música<\/span><select id="musica"[^>]*><option value="">Ninguna<\/option><option value="\/musica\/satie-gymnopedie-1\.mp3">Satie, Gymnopédie n\.º 1</);
  assert.match(html, /<button class="icono" id="boton-musica" type="button" aria-expanded="false" aria-controls="menu-musica" aria-label="Música de fondo"[^>]*hidden>/);
  assert.match(html, /<span class="menu-musica" id="menu-musica"[^>]*hidden><button type="button" aria-pressed="false" data-archivo="\/musica\/satie-gymnopedie-1\.mp3">Satie, Gymnopédie n\.º 1<\/button>.*<button type="button" class="parar" data-archivo="">Parar la música<\/button>/);
  const ingles = lector(crearObra(), 'One.', 'en');
  assert.match(ingles, /aria-label="Bookmarks"/);
  assert.match(ingles, />Satie, Gymnopédie No\. 1<\/option>/);
  assert.match(html, /<option value="\/musica\/chopin-nocturno-op9-2\.mp3">Chopin, Nocturno op\. 9 n\.º 2<\/option><option value="\/musica\/chopin-nocturno-op72-1\.mp3">Chopin, Nocturno op\. 72 n\.º 1</);
  // La negra de la música está también en la cabecera de las demás páginas
  for (const pagina of [paginaInicio([crearObra()]), paginaFicha(crearObra(), calcularDerechos(crearObra(), 2026)), paginaAcerca()]) {
    assert.match(pagina, /<header class="cabecera">.*id="boton-musica"[^>]*data-piezas="\[\{&quot;archivo&quot;:&quot;\/musica\/satie-gymnopedie-1\.mp3&quot;/s);
  }
});

test('El lector tiene una casilla para ver la página e ir a otra, oculta si no hay JavaScript', () => {
  assert.match(lector(crearObra(), 'Uno.'), /<form class="paginas" hidden><label for="pagina">Página<\/label><input id="pagina"/);
  assert.match(lector(crearObra(), 'One.', 'en'), />Page<\/label>/);
});

test('La barra del lector lleva al resumen y abre los ajustes de lectura', () => {
  const html = lector(crearObra(), 'Uno.');
  assert.match(html, /<a class="boton" href="\/obras\/1-prueba">.*Volver al resumen/);
  assert.match(html, /id="abrir-ajustes".*Ajustes de lectura/);
});

test('El inicio tiene modo noche, datos para el libro que se lee y abre el último idioma elegido', () => {
  const obra = { ...crearObra(), id: 43, traducciones: [{ idioma: 'fr', titulo: 'Essai', traductor: { nombre: 'X, Y', nacimiento: 1800, muerte: 1850 }, textos: ['2'], fuente: 'https://ejemplo.test' }] };
  for (const [idioma, otro, destino] of [['es', 'en', '/en/'], ['en', 'es', '/']]) {
    const html = paginaInicio([obra], idioma);
    assert.match(html, /<button class="noche" [^>]*aria-pressed="false" [^>]*hidden>/);
    assert.match(html, /<li data-obra="43" data-traducciones="fr"/);
    assert.match(html, /data-progreso="[^"]*\{porcentaje\}[^"]*"/);
    assert.ok(html.includes(`i==='${otro}'`) && html.includes(`location.replace('${destino}')`));
  }
});

test('Fuera del lector, cada obra lleva su título en el idioma de la web, y la portada conserva el original', () => {
  const obra = crearObra({ id: 22367, titulo: 'Die Verwandlung', idiomas: ['de'], portada: 'x' });
  for (const [idioma, titulo] of [['es', 'La metamorfosis'], ['en', 'The Metamorphosis']]) {
    const inicio = paginaInicio([obra], idioma);
    assert.ok(inicio.includes(`alt="Die Verwandlung" lang="de"`) && inicio.includes(`<span class="titulo" lang="${idioma}">${titulo}</span>`));
    assert.match(inicio, /data-texto="Die Verwandlung La metamorfosis The Metamorphosis /); // se busca por todos
    assert.ok(paginaFicha(obra, calcularDerechos(obra, 2026), idioma).includes(`<h1 lang="${idioma}">${titulo}</h1>`));
    assert.match(lector(obra, 'I\n\nAls Gregor Samsa.', idioma), /<h1 lang="de">Die Verwandlung<\/h1>/);
  }
  // Sin título asentado en ese idioma se queda el original
  assert.ok(paginaInicio([crearObra({ id: 0 })]).includes('<span class="titulo" lang="en">Prueba</span>'));
});

test('El selector de idioma marca el de la página y enlaza el otro', () => {
  for (const [idioma, otro] of [['es', 'en'], ['en', 'es']]) {
    const html = paginaInicio([crearObra()], idioma);
    assert.match(html, new RegExp(`<span [^>]*aria-current="true" lang="${idioma}"[^>]*>${idioma.toUpperCase()}</span>`));
    assert.ok(html.includes(`<a href="${direccion(otro)}" lang="${otro}"`));
  }
});

test('Los títulos traducidos son de obras del catálogo y solo a otro idioma', () => {
  const titulos = require('../colecciones/titulos.json');
  for (const [id, traducidos] of Object.entries(titulos)) {
    const obra = require('../datos/catalogo.json').obras.find((una) => String(una.id) === id);
    assert.ok(obra, id);
    for (const [idioma, titulo] of Object.entries(traducidos)) {
      if (idioma === 'buscar') continue;
      assert.ok(['es', 'en'].includes(idioma) && idioma !== obra.idiomas[0] && titulo && titulo !== obra.titulo, titulo);
    }
  }
});

test('El tiempo de lectura se calcula por palabras y se redondea sin precisiones falsas', () => {
  const { contarPalabras, minutosDeLectura } = require('./web.js');
  const IDIOMAS = require('./idiomas.js');
  const libro = { idioma: 'es', capitulos: [{ bloques: [{ tipo: 'parrafo', texto: 'Era una noche — oscura, muy oscura.' }, { tipo: 'separador' }, { tipo: 'personaje', texto: 'DON JUAN' }] }] };
  assert.equal(contarPalabras(libro), 8);
  assert.equal(Math.round(minutosDeLectura({ ...libro, capitulos: Array(218).fill({ bloques: [{ tipo: 'parrafo', texto: 'palabra' }] }) })), 1);
  const { duracion } = IDIOMAS.es;
  assert.equal(duracion(3), 'unos 10 minutos');
  assert.equal(duracion(44), 'unos 50 minutos');
  assert.equal(duracion(58), 'una hora');
  assert.equal(duracion(61), 'unas 2 horas');
  assert.equal(duracion(200), 'unas 4 horas');
  assert.equal(IDIOMAS.en.duracion(100), 'about 2 hours');
  assert.equal(IDIOMAS.en.duracion(60), 'about 1 hour');
});

test('El código de la web se puede leer, sin errores de escritura', () => {
  const vm = require('node:vm');
  // Un error así deja todas las páginas sin botones, y las demás pruebas no lo notan
  assert.doesNotThrow(() => new vm.Script(fs.readFileSync(path.join(__dirname, '..', 'sitio', 'sitio.js'), 'utf-8')));
});

test('Mi cuaderno tiene su página, no sale en los buscadores y se enlaza desde la cabecera', () => {
  const html = paginaCuaderno();
  assert.match(html, /<meta name="robots" content="noindex">/);
  assert.match(html, /<h1>Mi cuaderno<\/h1>/);
  assert.match(html, /<div id="libros-cuaderno"[^>]*data-subrayados="Subrayados"/);
  assert.match(html, /<a class="icono" id="enlace-cuaderno" href="\/cuaderno" aria-label="Mi cuaderno"[^>]*aria-current="page">/);
  assert.match(paginaInicio([crearObra()]), /id="enlace-cuaderno" href="\/cuaderno"/);
  assert.match(lector(crearObra(), 'Uno.'), /data-subrayar="Subrayar" data-quitar-subrayado="Quitar el subrayado" data-palabra="Palabra" data-frase="Frase" data-parrafo="Párrafo"/);
});

// Google solo muestra en los resultados iconos cuadrados de un múltiplo de 48 píxeles
test('Cada página declara iconos que Google acepta y existen en sitio/', () => {
  const html = paginaAcerca('es');
  assert.match(html, /<link rel="icon" href="\/favicon\.ico\?v=[0-9a-f]+" sizes="48x48">/);
  assert.match(html, /<link rel="icon" href="\/icono-192\.png\?v=[0-9a-f]+" type="image\/png" sizes="192x192">/);
  assert.match(html, /<link rel="icon" href="\/icono\.svg\?v=[0-9a-f]+" type="image\/svg\+xml" sizes="any">/);
  const png = fs.readFileSync(path.join(__dirname, '..', 'sitio', 'icono-192.png'));
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [192, 192]);
  const ico = fs.readFileSync(path.join(__dirname, '..', 'sitio', 'favicon.ico'));
  assert.deepEqual([ico.readUInt16LE(2), ico.readUInt16LE(4)], [1, 3]);
  // Tamaños de las tres imágenes del .ico: 16, 32 y 48
  assert.deepEqual([0, 1, 2].map((i) => ico[6 + 16 * i]), [16, 32, 48]);
});

test('El mapa del sitio lleva cada página con sus idiomas y deja fuera las que no se indexan', () => {
  const obra = crearObra();
  const paginas = ['es', 'en'].flatMap((idioma) => [paginaFicha(obra, calcularDerechos(obra), idioma), paginaAcerca(idioma), paginaCuaderno(idioma), paginaNoEncontrada(idioma)]);
  const mapa = mapaDelSitio(paginas);
  assert.match(mapa, /^<\?xml version="1\.0" encoding="UTF-8"\?>\n<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9" xmlns:xhtml="http:\/\/www\.w3\.org\/1999\/xhtml">/);
  const direcciones = [...mapa.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, enlace]) => enlace);
  assert.deepEqual(direcciones, [
    'https://barracabooks.org/acerca',
    'https://barracabooks.org/en/acerca',
    'https://barracabooks.org/en/obras/1-prueba',
    'https://barracabooks.org/obras/1-prueba',
  ]);
  assert.match(mapa, /<loc>https:\/\/barracabooks\.org\/obras\/1-prueba<\/loc>\n    <xhtml:link rel="alternate" hreflang="es" href="https:\/\/barracabooks\.org\/obras\/1-prueba"\/>\n    <xhtml:link rel="alternate" hreflang="en" href="https:\/\/barracabooks\.org\/en\/obras\/1-prueba"\/>/);
  assert.doesNotMatch(mapa, /cuaderno|404/);
});

test('robots.txt deja pasar a todos y señala el mapa del sitio', () => {
  assert.match(ROBOTS, /^User-agent: \*\nAllow: \/\n/);
  assert.match(ROBOTS, /\nSitemap: https:\/\/barracabooks\.org\/sitemap\.xml\n$/);
});
