// Pruebas de texto.js. Uso: node --test

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { convertirTexto } = require('./texto.js');

const CARPETA_LIBROS = path.join(__dirname, '..', 'datos', 'libros');
const ENCABEZADO = 'Título\n\n          By H. P. LOVECRAFT\n\n';

/** Convierte un texto corto y devuelve todo su HTML junto. */
const html = (texto) => convertirTexto(ENCABEZADO + texto).capitulos.map((capitulo) => capitulo.html).join('\n');

test('Párrafos: une las líneas, pone cursivas y rayas, y escapa el HTML', () => {
  assert.equal(html('Uno _dos\ntres_--<b>'), '<p id="p-1">Uno <em>dos tres</em>—&lt;b&gt;</p>');
});

test('Distingue citas, versos, firmas, centrados y separadores', () => {
  const larga = 'palabra '.repeat(9).trim();
  assert.match(html(`    ${larga}\n    ${larga}`), /class="cita"/);
  assert.match(html('    Verso uno\n      verso dos'), /class="verso">Verso uno\n {2}verso dos</);
  assert.match(html(`${' '.repeat(50)}Simon O.`), /class="firma"/);
  assert.match(html(`${' '.repeat(15)}TITULAR`), /class="centrado"/);
  assert.equal(html('       *       *       *'), '<hr>');
  assert.equal(html('Uno.\r\n\r\nDos.'), '<p id="p-1">Uno.</p>\n<p id="p-2">Dos.</p>'); // saltos de Windows
});

test('Capítulos: con número, con nombre y con el primero sin título', () => {
  const numeros = (texto) => convertirTexto(ENCABEZADO + texto).capitulos.map((c) => [c.numero, c.nombre]);
  assert.deepEqual(numeros('Uno.\n\n      II.\n\nDos.'), [['I', null], ['II', null]]);
  assert.deepEqual(numeros('Cita.\n\n1\n\nUno.'), [[null, null], ['1', null]]);
  assert.deepEqual(numeros('   _1. El barro._\n\nUno.'), [['1', 'El barro']]);
});

test('Quita los pies de ilustración, pero conserva el texto de la obra', () => {
  assert.equal(html('Uno.\n\n[Illustration: Un pie\nlargo.]\n\nDos.'), '<p id="p-1">Uno.</p>\n<p id="p-2">Dos.</p>');
  assert.match(html("[Illustration:\n\n    Y'AI\n    UAAAH\n]"), /Y'AI\nUAAAH/);
});

test('Las notas del transcriptor van aparte', () => {
  const { notas, capitulos } = convertirTexto(`${ENCABEZADO}[Transcriber's Note: De una\nrevista.]\n\nUno.`);
  assert.deepEqual(notas, ["Transcriber's Note: De una revista."]);
  assert.equal(capitulos[0].html, '<p id="p-1">Uno.</p>');
});

// La prueba importante: en los libros reales no se pierde ni se añade nada
for (const archivo of fs.readdirSync(CARPETA_LIBROS)) {
  test(`No se pierde ninguna palabra: ${archivo}`, () => {
    const original = fs.readFileSync(path.join(CARPETA_LIBROS, archivo), 'utf-8').replace(/\r\n/g, '\n');
    const { capitulos, notas } = convertirTexto(original);
    const palabras = (texto) => texto.match(/[\p{L}\p{N}]+/gu) ?? [];

    const convertido = capitulos
      .map((c) => `${c.numero ?? ''} ${c.nombre ?? ''} ${c.html.replace(/ id="[^"]*"| class="[^"]*"/g, '')}`)
      .concat(notas)
      .join(' ')
      .replace(/<br>/g, ' ')
      .replace(/<[^>]+>/g, '')
      .replace(/&(amp|lt|gt|quot);/g, ' ');

    // Contamos cuántas veces aparece cada palabra en uno y otro
    const cuenta = new Map();
    for (const palabra of palabras(original.replace(/_/g, ''))) cuenta.set(palabra, (cuenta.get(palabra) ?? 0) + 1);
    for (const palabra of palabras(convertido)) cuenta.set(palabra, (cuenta.get(palabra) ?? 0) - 1);

    // Solo puede faltar el título, el autor y los pies de ilustración
    const esperado = new Map();
    const pies = (original.match(/\[Illustration(?!:[ ]*\n\s*\n)[^\]]*\](\[\d+\])?|\[Illustration:/g) ?? []).join(' ');
    const encabezado = original.replace(/^\[[^\]]*\]/, '').split(/\n\s*\n/).filter((b) => b.trim()).slice(0, 2).join(' ');
    const autorDe = original.match(/^Author of .*$/m)?.[0] ?? '';
    for (const palabra of palabras(`${pies} ${encabezado} ${autorDe}`.replace(/_/g, ''))) {
      esperado.set(palabra, (esperado.get(palabra) ?? 0) + 1);
    }
    const diferencias = [...cuenta]
      .map(([palabra, n]) => [palabra, n - (esperado.get(palabra) ?? 0)])
      // Cuando el primer capítulo no lleva número en el original, lo añadimos
      .filter(([palabra, n]) => n !== 0 && !(n === -1 && ['1', 'I'].includes(palabra)));
    assert.deepEqual(diferencias, []);
    assert.doesNotMatch(convertido, /_/, 'queda alguna marca de cursiva sin convertir');
  });
}
