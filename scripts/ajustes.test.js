// Pruebas de los ajustes de lectura: colores, fuentes y espacios. Uso: node --test

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const IDIOMAS = require('./idiomas.js');
const { crearLibro } = require('./libros.js');
const { paginaLector } = require('./web.js');

const RAIZ = path.join(__dirname, '..');
const CSS = fs.readFileSync(path.join(RAIZ, 'sitio', 'estilos.css'), 'utf-8');

/** Variables de una regla: leerVariables(":root") → { fondo: "#fbf4e2", ... } */
function leerVariables(selector) {
  const inicio = CSS.indexOf(`\n${selector} {`);
  assert.notEqual(inicio, -1, `falta la regla ${selector}`);
  return Object.fromEntries([...CSS.slice(inicio, CSS.indexOf('}', inicio)).matchAll(/--([a-z]+): ([^;]+);/g)].map(([, nombre, valor]) => [nombre, valor]));
}

/** Contraste entre dos colores según las normas de accesibilidad: de 1 (iguales) a 21. */
function contraste(uno, otro) {
  const luz = (color) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [clara, oscura] = [luz(uno), luz(otro)].sort((a, b) => b - a);
  return (clara + 0.05) / (oscura + 0.05);
}

const html = (idioma) => {
  const obra = { id: 1, titulo: 'Prueba', autores: [], idiomas: ['es'], tematicas: [], fuente: 'https://ejemplo.test' };
  return paginaLector(obra, crearLibro(obra, 'Uno.'), idioma);
};

for (const tema of Object.keys(IDIOMAS.es.nombresTemas)) {
  test(`El tema "${tema}" se lee bien`, () => {
    const colores = { ...leerVariables(':root'), ...(tema === 'crema' ? {} : leerVariables(`[data-tema='${tema}']`)) };
    assert.ok(contraste(colores.fondo, colores.texto) >= 7, 'el texto contrasta poco');
    assert.ok(contraste(colores.fondo, colores.suave) >= 4.5, 'el texto secundario contrasta poco');
    assert.ok(contraste(colores.fondo, colores.acento) >= 4.5, 'los enlaces contrastan poco');
  });
}

test('Cada opción de los ajustes tiene su regla en los estilos, y la normal sale elegida', () => {
  for (const idioma of Object.keys(IDIOMAS)) {
    const normales = {};
    for (const [, ajuste, opciones] of html(idioma).matchAll(/<select name="(\w+)"[^>]*>(.*?)<\/select>/g)) {
      for (const [, valor, elegida] of opciones.matchAll(/<option value="([^"]+)"( selected)?>/g)) {
        if (elegida) normales[ajuste] = valor;
        // Desplazarse es la página sin más: los estilos solo cambian al pasar páginas
        else if (!(ajuste === 'modo' && valor === 'desplazar')) assert.ok(CSS.includes(`[data-${ajuste}='${valor}']`), `falta [data-${ajuste}='${valor}']`);
      }
    }
    assert.deepEqual(normales, { fuente: 'atkinson', lineas: 'normal', letras: 'normal', modo: 'paginas' });
  }
});

test('Las fuentes de los estilos existen y todas llevan su licencia', () => {
  const carpetas = fs.readdirSync(path.join(RAIZ, 'fuentes'));
  const archivos = carpetas.flatMap((carpeta) => fs.readdirSync(path.join(RAIZ, 'fuentes', carpeta)));
  for (const [, archivo] of CSS.matchAll(/url\('fuentes\/([^']+)'\)/g)) assert.ok(archivos.includes(archivo), `falta ${archivo}`);
  for (const carpeta of carpetas) {
    assert.match(fs.readFileSync(path.join(RAIZ, 'fuentes', carpeta, 'OFL.txt'), 'utf-8'), /SIL Open Font License/i);
    assert.ok(IDIOMAS.es.acerca('').includes(`licencia-${carpeta}.txt`), `"Sobre el proyecto" no enlaza la licencia de ${carpeta}`);
  }
});
