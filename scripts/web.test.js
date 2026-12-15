// Pruebas de web.js. Uso: node --test

const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularDerechos } = require('./derechos.js');
const IDIOMAS = require('./idiomas.js');
const { esPublicable, nombreArchivo, autoresConFechas, paginaInicio, paginaFicha, paginaLector, paginaAcerca } = require('./web.js');

const LOVECRAFT = { nombre: 'Lovecraft, H. P.', nacimiento: 1890, muerte: 1937 };
const BISHOP = { nombre: 'Bishop, Zealia', nacimiento: 1897, muerte: 1968 };

const crearObra = (cambios = {}) => ({
  id: 1,
  titulo: 'Prueba',
  tematicas: ['Horror cósmico'],
  autores: [LOVECRAFT],
  idiomas: ['en'],
  temas: ['Horror tales -- Fiction'],
  resumen: 'Resumen',
  portada: null,
  audio: null,
  fuente: 'https://www.gutenberg.org/ebooks/1',
  copyright: false,
  ...cambios,
});

test('Solo se publica lo que es libre en los tres territorios y sin dudas', () => {
  const publicable = (cambios, anio = 2026) => esPublicable(calcularDerechos(crearObra(cambios), anio));
  assert.equal(publicable({}), true);
  assert.equal(publicable({ autores: [LOVECRAFT, BISHOP] }), false);
  // En 2040 ya es libre en la UE, pero en España no lo será hasta 2049
  assert.equal(publicable({ autores: [LOVECRAFT, BISHOP] }, 2040), false);
  assert.equal(publicable({ autores: [LOVECRAFT, BISHOP] }, 2049), true);
  assert.equal(publicable({ copyright: true }), false);
  assert.equal(publicable({ copyright: null }), false);
  assert.equal(publicable({ autores: [] }), false);
});

test('El nombre del archivo no lleva tildes ni signos', () => {
  assert.equal(nombreArchivo({ id: 79401, titulo: "Pickman's model" }), '79401-pickmans-model.html');
  assert.equal(nombreArchivo({ id: 2, titulo: 'Canción: ¡Año ñ!' }), '2-cancion-ano-n.html');
  assert.equal(nombreArchivo({ id: 3, titulo: '道德經' }), '3.html');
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
    paginaLector(obra, 'Uno.'),
  ];
  for (const html of paginas) assert.doesNotMatch(html, /<script>malo|<img src=x>|<b>|<i>/);
});

test('El botón "Escuchar" solo aparece si la obra tiene audio', () => {
  const ficha = (obra) => paginaFicha(obra, calcularDerechos(obra, 2026));
  assert.doesNotMatch(ficha(crearObra()), /Escuchar/);
  assert.match(ficha(crearObra({ audio: 'https://ejemplo.test/audio.mp3' })), /Escuchar/);
});

test('La nota sobre prejuicios solo aparece en las obras marcadas, en cada idioma', () => {
  const ficha = (obra, idioma) => paginaFicha(obra, calcularDerechos(obra, 2026), idioma);
  const marcada = crearObra({ notaPrejuicios: true });
  assert.doesNotMatch(ficha(crearObra(), 'es'), /prejuicios/);
  assert.match(ficha(marcada, 'es'), /refleja prejuicios de su época/);
  assert.match(ficha(marcada, 'en'), /reflects prejudices of its time/);
});

test('El inicio presenta el proyecto y ofrece cada temática e idioma una sola vez', () => {
  const obras = [crearObra(), crearObra({ id: 2, idiomas: ['es'], tematicas: ['Teatro'] }), crearObra({ id: 3 })];
  const html = paginaInicio(obras);
  assert.match(html, /La Barraca reúne clásicos de dominio público/);
  const opciones = [...html.matchAll(/<option value="([^"]+)">([^<]+)</g)].map((m) => m.slice(1).join(':'));
  assert.deepEqual(opciones, ['Horror cósmico:Horror cósmico', 'Teatro:Teatro', 'es:Español', 'en:Inglés']);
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
    'leer/1-prueba.html': paginaLector(obra, 'One.\n\n    II.\n\nTwo.', 'en'),
    'acerca.html': paginaAcerca('en'),
  };
  for (const [ruta, html] of Object.entries(paginas)) {
    assert.match(html, /<html lang="en">/);
    const subir = '../'.repeat(ruta.split('/').length);
    assert.ok(html.includes(`href="${subir}${ruta}" lang="es"`), `${ruta} no enlaza con la versión en español`);
    // Quitamos los nombres propios españoles, que no se traducen
    const visible = html.replace(/<script>.*?<\/script>/gs, '').replace(/<[^>]+>/g, ' ').replace(/Español|García|Lope de Vega|Calderón/g, '');
    assert.doesNotMatch(visible, /[áéíóúñ¿¡]|\b(de|los|para|obras|Leer|Tema|Idioma)\b/, ruta);
  }
});

test('El índice solo aparece en obras con varios capítulos', () => {
  assert.doesNotMatch(paginaLector(crearObra(), 'Uno.'), /class="indice"/);
  assert.match(paginaLector(crearObra(), 'Uno.\n\n    II.\n\nDos.'), /href="#capitulo-2">Capítulo II</);
});

test('El teatro usa los nombres de los actos como títulos, sin número', () => {
  const obra = crearObra({ formato: 'teatro', idiomas: ['es'] });
  const html = paginaLector(obra, 'ACTO PRIMERO.\n\nRITA. Sí.\n\nACTO SEGUNDO.\n\nRITA. No.');
  assert.match(html, /<h2>Acto primero<\/h2>/);
  assert.match(html, /<a href="#capitulo-2" lang="es">Acto segundo<\/a>/);
});

test('En las obras muy antiguas no se da un año de entrada en el dominio público', () => {
  const ficha = (muerte) => {
    const obra = crearObra({ autores: [{ nombre: 'X', nacimiento: null, muerte }] });
    return paginaFicha(obra, calcularDerechos(obra, 2026));
  };
  assert.match(ficha(1920), /Dominio público desde 1991/);
  assert.doesNotMatch(ficha(1681), /Dominio público desde/);
});
