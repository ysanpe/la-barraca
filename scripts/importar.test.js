// Pruebas de importar.js (solo la parte de derechos). Uso: node --test

const test = require('node:test');
const assert = require('node:assert/strict');
const { libroDesdeCsv, esTraduccion, leerCopyrightRdf, crearEntradaCatalogo } = require('./importar.js');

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
