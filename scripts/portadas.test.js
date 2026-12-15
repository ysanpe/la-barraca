// Pruebas de portadas.js. Uso: node --test

const test = require('node:test');
const assert = require('node:assert/strict');
const { nombreParaPortada, ajustarTitulo, crearPortada } = require('./portadas.js');

const obra = (titulo, id = 1) => ({ id, titulo, autores: [{ nombre: 'Lovecraft, H. P. (Howard Phillips)' }] });

test('El nombre del autor se escribe en orden natural', () => {
  assert.equal(nombreParaPortada('Lovecraft, H. P. (Howard Phillips)'), 'H. P. Lovecraft');
  assert.equal(nombreParaPortada('García Lorca, Federico'), 'Federico García Lorca');
  assert.equal(nombreParaPortada('Virgil'), 'Virgil');
  assert.equal(nombreParaPortada('Pardo Bazán, Emilia, condesa de'), 'Emilia Pardo Bazán');
  assert.equal(nombreParaPortada('Eichendorff, Joseph, Freiherr von'), 'Joseph von Eichendorff');
});

test('El título conserva todas sus palabras y un título largo usa letra más pequeña', () => {
  const corto = ajustarTitulo('The festival');
  const largo = ajustarTitulo('The extraordinary and terrible adventures of a very unfortunate antiquarian');
  assert.equal(corto.lineas.join(' '), 'THE FESTIVAL');
  assert.ok(largo.tamano < corto.tamano);
});

test('Un título de muchas líneas no llega hasta el adorno', () => {
  const { lineas, tamano } = ajustarTitulo('The case of Charles Dexter Ward');
  assert.ok(lineas.length * tamano * 1.18 <= 290);
});

test('Los caracteres especiales no rompen el SVG', () => {
  const svg = crearPortada(obra('Ángeles & <demonios>'), '');
  assert.match(svg, /&amp;/);
  assert.doesNotMatch(svg, /<DEMONIOS>/i);
});

test('Cada colección tiene sus colores', () => {
  const horror = crearPortada({ ...obra('Prueba'), tematicas: ['Horror cósmico'] }, '');
  const hispanica = crearPortada({ ...obra('Prueba'), tematicas: ['Literatura hispánica'] }, '');
  assert.notEqual(horror, hispanica);
  assert.equal(crearPortada(obra('Prueba'), ''), horror); // sin temática, los colores normales
});

test('La misma obra da siempre la misma portada', () => {
  assert.equal(crearPortada(obra('Prueba', 7), ''), crearPortada(obra('Prueba', 7), ''));
});
