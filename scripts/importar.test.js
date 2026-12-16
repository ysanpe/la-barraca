// Pruebas de importar.js (derechos, resúmenes y recortes). Uso: node --test

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  libroDesdeCsv,
  esTraduccion,
  leerCopyrightRdf,
  leerResumenRdf,
  libroPropio,
  reunirObras,
  conservarObras,
  crearEntradaCatalogo,
} = require('./importar.js');
const { aplicarRecortes, vieneDeGutenbergDE } = require('./limpiar.js');

/** Crea un libro a partir de una fila del CSV con la columna "Authors" indicada. */
function libroCon(autores) {
  return libroDesdeCsv({
    'Text#': '1', Type: 'Text', Title: 'Prueba', Language: 'en',
    Authors: autores, Subjects: '', Bookshelves: '',
  });
}

test('Una obra con traductor es una traducción, y el traductor no cuenta como autor', () => {
  const libro = libroCon('Verne, Jules, 1828-1905; Mercier, Lewis, 1820-1875 [Translator]');
  assert.equal(esTraduccion(libro), true);
  assert.deepEqual(libro.authors.map((autor) => autor.name), ['Verne, Jules']);
  assert.deepEqual(libro.translators, [{ name: 'Mercier, Lewis', birth_year: 1820, death_year: 1875 }]);
});

test('Una obra con ilustrador, pero sin traductor, es original', () => {
  assert.equal(esTraduccion(libroCon('Lovecraft, H. P., 1890-1937; Bok, Hannes, 1914-1964 [Illustrator]')), false);
});

test('Los derechos en EE. UU. se leen de la ficha RDF', () => {
  const ficha = (texto) => `<pgterms:ebook><dcterms:rights>${texto}</dcterms:rights></pgterms:ebook>`;
  assert.equal(leerCopyrightRdf(ficha('Public domain in the USA.')), false);
  assert.equal(leerCopyrightRdf(ficha('Copyrighted. Read the copyright notice inside this book for details.')), true);
  assert.equal(leerCopyrightRdf('<otra-cosa/>'), null);
});

test('Al reimportar se conservan "copyright" y "derechos"', () => {
  const anterior = { copyright: false, derechos: { revisarAMano: false }, fechaImportacion: 'F' };
  const entrada = crearEntradaCatalogo(libroCon('Lovecraft, H. P., 1890-1937'), anterior);
  assert.equal(entrada.copyright, false);
  assert.deepEqual(entrada.derechos, anterior.derechos);
});

test('El resumen se lee de la ficha RDF y se decodifica', () => {
  assert.equal(leerResumenRdf('<pgterms:marc520>Terror &amp; misterio</pgterms:marc520>'), 'Terror & misterio');
  assert.equal(leerResumenRdf('<otra-cosa/>'), null);
});

test('Una obra que solo está en Wikisource lleva sus datos en la colección', () => {
  const ajustes = {
    titulo: 'Decameron', publicada: 1927, textos: ['wikisource-900001-it'],
    libro: { autores: [{ nombre: 'Boccaccio, Giovanni', nacimiento: 1313, muerte: 1375 }], idiomas: ['it'], temas: [] },
    wikisource: { idioma: 'it', obra: 'Decameron', paginas: ['Decameron/Proemio'] },
  };
  const entrada = crearEntradaCatalogo(libroPropio(900001, ajustes), undefined, ajustes);
  assert.deepEqual(entrada.autores, ajustes.libro.autores);
  assert.deepEqual(entrada.idiomas, ['it']);
  assert.equal(entrada.copyright, false);
  assert.equal(entrada.fuente, 'https://it.wikisource.org/wiki/Decameron');
});

test('Los argumentos en mayúsculas se copian del índice o se pasan a minúsculas', () => {
  const texto = 'I. _Ana of York dieth_ 5\n\nI\n\n     ANA OF\n     YORK DIETH.\n\nOne.\n\n     HERE BEGINNETH THE DECAMERON\n\nTwo.\n';
  assert.equal(
    aplicarRecortes(texto, [{ argumentos: ['Decameron'] }]),
    'I. _Ana of York dieth_ 5\n\nI\n\n_Ana of York dieth._\n\nOne.\n\n_Here beginneth the Decameron._\n\nTwo.\n'
  );
});

test('Los recortes quitan la presentación y respetan el resto', () => {
  const texto = 'Título\n\n   _Una gran\n  historia._\n\n\n  Sangrado\nFin\n';
  const recortado = aplicarRecortes(texto, [{ desde: '_Una gran', hasta: 'historia._' }]);
  assert.equal(recortado, 'Título\n\n  Sangrado\nFin\n');
});

test('Un recorte sin "desde" quita el principio, y sin "hasta", el final', () => {
  const texto = 'Prólogo ajeno\nOBRA\n\nTexto.\n\nÍNDICE\n1\n';
  assert.equal(aplicarRecortes(texto, [{ hasta: 'OBRA\n' }, { desde: 'ÍNDICE' }]), 'Texto.\n');
});

test('Las notas ajenas se quitan con su llamada, y las del autor se vuelven a numerar', () => {
  const texto = 'Uno[1] y dos[2].\n\n[Nota 1: Del editor.]\n\n[Nota 2: Del autor.]\n';
  assert.equal(aplicarRecortes(texto, [{ nota: 1 }]), 'Uno y dos[1].\n\n[Nota 1: Del autor.]\n');
  assert.equal(aplicarRecortes('  Verso[1]\n\n  [1] Nota\n  larga.\n\nFin\n', [{ nota: 1 }]), '  Verso\n\nFin\n');
});

test('Los títulos señalados se marcan, y se pueden quitar todas las notas', () => {
  const texto = 'EL FARDO\n\nUno[1].\n\n[Footnote 1: Ajena.]\n\nPRIMAVERA\n\nDos.\n';
  const recortes = [{ titulo: 'EL FARDO', como: 'El fardo' }, { subtitulo: 'PRIMAVERA', como: 'Primavera' }, { notas: true }];
  assert.equal(aplicarRecortes(texto, recortes).replace(/\n+/g, ' '), '## El fardo Uno. ### Primavera Dos. ');
});

test('Las ilustraciones se quitan enteras, aunque el pie lleve corchetes', () => {
  const texto = 'Uno.\n\n[Illustration:\n\n“Pie”\n\n[_Copyright 1894._]]\n\nDos.\n';
  assert.equal(aplicarRecortes(texto, [{ ilustraciones: true }]).replace(/\n+/g, ' '), 'Uno. Dos. ');
});

test('Reconoce los textos de Projekt Gutenberg-DE', () => {
  assert.ok(vieneDeGutenbergDE('derived from HTML files at "Projekt Gutenberg DE"'));
  assert.ok(vieneDeGutenbergDE('a source file at Project Gutenberg of DE'));
  assert.ok(!vieneDeGutenbergDE('The Project Gutenberg eBook of Der Prozess'));
});

test('Las erratas se corrigen solo si aparecen una vez', () => {
  const recortes = [{ errata: 'variolaban', correcta: 'bariolaban' }];
  assert.equal(aplicarRecortes('variolaban\n', recortes), 'bariolaban\n');
  assert.equal(aplicarRecortes('variolaban variolaban\n', recortes), 'variolaban variolaban\n');
});

test('Cada obra recibe las temáticas y los ajustes de sus colecciones', () => {
  const obras = reunirObras([
    { nombre: 'A', ids: [1, 2] },
    { nombre: 'B', ids: [2], ajustes: { 2: { titulo: 'Dos', formato: 'teatro' } } },
  ]);
  assert.deepEqual(obras.get(1), { tematicas: ['A'] });
  assert.deepEqual(obras.get(2), { titulo: 'Dos', formato: 'teatro', tematicas: ['A', 'B'] });
  const entrada = crearEntradaCatalogo(libroCon('Anónimo'), undefined, obras.get(2));
  assert.deepEqual([entrada.titulo, entrada.formato, entrada.tematicas], ['Dos', 'teatro', ['A', 'B']]);
  assert.equal(crearEntradaCatalogo(libroCon('Anónimo')).formato, 'prosa');
});

test('Si no se encuentra el fragmento, el texto no cambia', () => {
  assert.equal(aplicarRecortes('Hola\n', [{ desde: 'Hola', hasta: 'no está' }]), 'Hola\n');
  assert.equal(aplicarRecortes('Hola\n'), 'Hola\n');
});

test('Un resumen propio no se pierde al reimportar', () => {
  const libro = { ...libroCon('Lovecraft, H. P., 1890-1937'), summaries: ['De Gutenberg'] };
  assert.equal(crearEntradaCatalogo(libro).resumen, 'De Gutenberg');
  assert.equal(crearEntradaCatalogo(libro, { resumen: 'Propio' }).resumen, 'Propio');
});

test('No se usan las portadas de Gutenberg, aunque vengan en los datos', () => {
  const libro = { ...libroCon('Lovecraft, H. P., 1890-1937'), formats: { 'image/jpeg': 'https://ejemplo.test/x.jpg' } };
  assert.equal(crearEntradaCatalogo(libro).portada, null);
  // En cambio, la portada propia se conserva al reimportar
  const anterior = { portada: 'datos/portadas/1.svg', notaPrejuicios: true };
  assert.equal(crearEntradaCatalogo(libro, anterior).portada, 'datos/portadas/1.svg');
  assert.equal(crearEntradaCatalogo(libro, anterior).notaPrejuicios, true);
});

test('Si la fuente retira una obra que ya teníamos, se conserva en su sitio', () => {
  const ajustes = reunirObras([{ nombre: 'Novela', ids: [1, 2, 3] }]);
  const anterior = new Map([[1, { id: 1, resumen: 'viejo' }], [2, { id: 2, resumen: 'mío' }]]);
  const obras = conservarObras([{ id: 1, resumen: 'nuevo' }], anterior, ajustes);
  assert.deepEqual(obras, [{ id: 1, resumen: 'nuevo' }, { id: 2, resumen: 'mío', tematicas: ['Novela'] }]);
});

test('Un original de Wikisource enlaza a su página y es libre en EE. UU. a los 95 años', () => {
  const libro = { ...libroCon('Rojas, Fernando de, -1541'), copyright: true };
  const ajustes = { publicada: 1913, textos: ['wikisource-1-es'], wikisource: { idioma: 'es', obra: 'La Celestina (1913)', paginas: [] } };
  const entrada = crearEntradaCatalogo(libro, undefined, ajustes);
  assert.equal(entrada.fuente, 'https://es.wikisource.org/wiki/La_Celestina_(1913)');
  assert.equal(entrada.copyright, false);
  assert.equal(crearEntradaCatalogo(libro, undefined, { ...ajustes, publicada: new Date().getFullYear() - 10 }).copyright, true);
});
