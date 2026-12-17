// Pruebas de libros.js: el formato único y los originales. Uso: node --test

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { convertirObra, crearLibro, edicionesDe, juntarTomos, leerLibro, leerOrigenes, leerOriginal, numeroOriginal, pintarLibro, validarLibro } = require('./libros.js');

const DATOS = path.join(__dirname, '..', 'datos');
const { obras } = JSON.parse(fs.readFileSync(path.join(DATOS, 'catalogo.json'), 'utf-8'));

const OBRA = { id: 1, titulo: 'Prueba', autores: [], idiomas: ['es'], formato: 'prosa', fuente: 'https://ejemplo.test' };
const bloquesDe = (libro) => libro.capitulos.flatMap(({ bloques }) => bloques);
const numeros = (libro) => bloquesDe(libro).map(({ id, texto }) => [id, texto]);

test('Guarda texto normal, sin HTML, con las cursivas entre guiones bajos', () => {
  const libro = crearLibro(OBRA, 'Uno _dos_ & <tres>.\n\n    Verso uno\n      verso dos');
  assert.deepEqual(bloquesDe(libro), [
    { tipo: 'parrafo', texto: 'Uno _dos_ & <tres>.', id: 'p-1' },
    { tipo: 'verso', texto: 'Verso uno\n  verso dos', id: 'p-2' },
  ]);
  assert.deepEqual(validarLibro(libro), []);
  assert.match(pintarLibro(libro).capitulos[0].html, /^<p id="p-1">Uno <em>dos<\/em> &amp; &lt;tres&gt;\.<\/p>/);
});

test('En el teatro, las estrofas seguidas se separan y los versos partidos no', () => {
  const pintar = (...textos) => pintarLibro({ formato: 'teatro', notas: [], capitulos: [{ bloques: textos.map((texto, i) => ({ tipo: 'verso', id: `p-${i}`, texto })) }] }).capitulos[0].html;
  assert.match(pintar('a\nb\nc', 'd\ne\nf'), /id="p-1" class="verso otra-estrofa"/);
  assert.doesNotMatch(pintar('a\nb\nc', '          d\ne\nf'), /otra-estrofa/);
  assert.doesNotMatch(pintar('a\nb\nc', 'd'), /otra-estrofa/);
});

test('En el teatro, el nombre va aparte y la sangría de un verso partido se conserva', () => {
  const teatro = { ...OBRA, formato: 'teatro' };
  assert.deepEqual(bloquesDe(crearLibro(teatro, 'ACTO PRIMERO.\n\nRITA. Sí.')), [{ tipo: 'parrafo', nombre: 'RITA.', texto: 'Sí.', id: 'p-1' }]);
  const libro = crearLibro(teatro, 'ACTO PRIMERO.\n\nANA.\n\n  Uno\n  dos\n            tres');
  assert.equal(bloquesDe(libro)[1].texto, 'Uno\ndos\n          tres');
  assert.match(pintarLibro(libro).capitulos[0].html, /<span class="partido" style="--hueco:10">tres<\/span>/);
});

test('Al corregir un libro, los párrafos conservan su número', () => {
  const antes = crearLibro(OBRA, 'Uno.\n\nEste párrafo estaba partido por la\n\nmitad.\n\nTres.\n\nCuatro.');
  const despues = crearLibro(OBRA, 'Uno.\n\nEste párrafo estaba partido por la mitad.\n\nTres.\n\nNuevo.\n\nCuatro.', antes);
  assert.deepEqual(numeros(despues), [
    ['p-1', 'Uno.'], ['p-2', 'Este párrafo estaba partido por la mitad.'], ['p-4', 'Tres.'], ['p-6', 'Nuevo.'], ['p-5', 'Cuatro.'],
  ]);
  // Un número que se deja de usar no se vuelve a dar
  const sinFinal = crearLibro(OBRA, 'Uno.', despues);
  assert.deepEqual(numeros(crearLibro(OBRA, 'Uno.\n\nOtro.', sinFinal)), [['p-1', 'Uno.'], ['p-7', 'Otro.']]);
});

test('Rechaza los libros que no cumplen el formato', () => {
  const problemas = (cambiar) => {
    const libro = crearLibro(OBRA, 'Uno.\n\nDos.');
    cambiar(libro, libro.capitulos[0].bloques);
    return validarLibro(libro).join('; ');
  };
  assert.equal(problemas(() => {}), '');
  assert.match(problemas((libro) => (libro.version = 2)), /versión desconocida/);
  assert.match(problemas((_, bloques) => (bloques[1].id = 'p-1')), /repetido/);
  assert.match(problemas((_, bloques) => (bloques[0].tipo = 'raro')), /desconocido/);
  assert.match(problemas((_, bloques) => (bloques[0].texto = 'Uno _dos')), /sin cerrar/);
  assert.match(problemas((_, bloques) => (bloques[0].texto = '<em>Uno</em>')), /marcas/);
  assert.match(problemas((libro) => (libro.capitulos = [])), /no tiene/);
});

const origenes = leerOrigenes();
for (const obra of obras.flatMap(edicionesDe)) {
  test(`Tenemos el original y el libro coincide con él: ${obra.titulo} (${obra.id}, ${obra.idiomas[0]})`, () => {
    for (const texto of obra.textos) {
      const numero = numeroOriginal(texto);
      assert.ok(origenes[numero], 'falta el original');
      assert.equal(leerOriginal(texto)?.sha256, origenes[numero].sha256, 'el original se ha estropeado');
    }
    const libro = leerLibro(obra.id, obra.idiomas[0]);
    assert.deepEqual(validarLibro(libro), []);
    assert.ok(JSON.stringify(convertirObra(obra)) === JSON.stringify(libro), 'ejecuta "node scripts/libros.js" para actualizarlo');
  });
}

test('Al juntar varios tomos, las notas siguen la cuenta del anterior', () => {
  assert.equal(juntarTomos(['Uno.[1]\n\n[1] Nota.', 'Dos.[1]\n\n[1] Otra.']).match(/\[\d+\]/g).join(''), '[1][1][2][2]');
});
