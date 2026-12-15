// Pruebas de importar.js (derechos, resúmenes y recortes). Uso: node --test

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  libroDesdeCsv,
  esTraduccion,
  leerCopyrightRdf,
  leerResumenRdf,
  aplicarRecortes,
  crearEntradaCatalogo,
} = require('./importar.js');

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

test('Los recortes quitan la presentación y respetan el resto', () => {
  const texto = 'Título\n\n   _Una gran\n  historia._\n\n\n  Sangrado\nFin\n';
  const recortado = aplicarRecortes(texto, [{ desde: '_Una gran', hasta: 'historia._' }]);
  assert.equal(recortado, 'Título\n\n  Sangrado\nFin\n');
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
