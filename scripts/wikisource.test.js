// Pruebas de wikisource.js. Uso: node --test

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { ampliarPaginas, enlaceWikisource, htmlATexto } = require('./wikisource.js');
const { separarUves } = require('./limpiar.js');
const { leerLibro, leerOriginal } = require('./libros.js');

const pagina = (html, titulo = 'Prueba') => `<!-- ${titulo} | revisión 1 -->\n${html}\n`;
const convertir = (html) => htmlATexto(pagina(html)).trimEnd();

test('Quita lo que añade Wikisource y conserva el texto', () => {
  assert.equal(
    convertir('<style>.a{}</style><div class="ws-noexport">Menú</div><p><span class="pagenum">12</span>Uno <i>dos </i>&amp; M<sup>r</sup>&#160;X.</p><p><br/></p>'),
    'Uno _dos_ & Mr\u00A0X.'
  );
});

test('Distingue títulos, firmas, centrados, separadores y versos', () => {
  assert.equal(convertir('<h2>Uno</h2><h3>Dos</h3>'), '## Uno\n\n### Dos');
  assert.match(convertir('<div style="text-align:right;">Ana</div>'), /^ {45}Ana$/);
  assert.match(convertir('<div class="wst-center">Ana</div>'), /^ {8}Ana$/);
  assert.equal(convertir('<hr/><hr/>').split('\n\n').length, 1);
  assert.equal(convertir('<div class="poem"><p>Uno<br/>\ndos</p><p>Tres</p></div>'), '    Uno\n    dos\n\n| Tres');
  // Un verso suelto, o un poema de versos muy largos, se señala para que no parezca un título ni prosa
});

test('En los poemas, las estrofas se separan por las líneas en blanco, también entre páginas', () => {
  const poema = (html) => `<div class="poem"><p>${html}</p></div>`;
  assert.equal(convertir(poema('Uno<br/>\ndos<br/>\n<br/>\ntres<br/>\ncuatro')), '    Uno\n    dos\n\n    tres\n    cuatro');
  // La página siguiente continúa la estrofa, salvo que empiece con una línea en blanco
  assert.equal(convertir(poema('Uno<br/>\ndos') + poema('tres<br/>\ncuatro')), '    Uno\n    dos\n    tres\n    cuatro');
  assert.equal(convertir(poema('Uno<br/>\ndos') + poema('<br/>\ntres<br/>\ncuatro')), '    Uno\n    dos\n\n    tres\n    cuatro');
});

test('En euskera, cada hueco empieza un párrafo, y los anchos son versos', () => {
  const hueco = (ancho) => `<span style="display:inline-block; inline-size:${ancho}em"></span>`;
  assert.equal(
    convertir(`<p>${hueco(2)}Bat.<br/>\n${hueco(2)}Bi:<br/>\n${hueco(6)}Uno<br/>\n${hueco(6)}dos<br/>\n<br/>\n${hueco(6)}tres<br/>\n${hueco(2)}Hiru.</p>`),
    'Bat.\n\nBi:\n\n    Uno\n    dos\n\n    tres\n\nHiru.'
  );
  assert.equal(convertir(`<div class="poem"><p>${hueco(2)}Uno<br/>\ndos</p></div>`), '    Uno\n    dos');
});

test('Numera las notas seguidas aunque la obra tenga varias páginas', () => {
  const html =
    '<p>Sí<sup class="reference"><a>[1]</a></sup>.</p><ol class="references"><li><span class="mw-cite-backlink">↑</span><span class="reference-text">Nota.</span></li></ol>';
  assert.equal(htmlATexto(pagina(html) + pagina(html, 'Otra')), 'Sí[1].\n\nSí[2].\n\n[1] Nota.\n\n[2] Nota.\n');
});

test('En el teatro, pone los nombres en mayúsculas y las acotaciones en cursiva', () => {
  assert.equal(
    convertir('<div class="didascalie">Salen.</div><div><span class="personnage">clotaldo<span class="didascalie">, du dehors.</span></span></div><p>Hola.</p>'),
    '_Salen._\n\nCLOTALDO _du dehors._\n\nHola.'
  );
});

test('En el teatro en prosa, el nombre va delante de lo que dice', () => {
  assert.equal(convertir('<p><span class="personnage">Célestine</span>. Entre, ma fille.</p>'), 'CÉLESTINE. Entre, ma fille.');
  // Un nombre suelto entre párrafos no convierte toda la página en un nombre
  assert.equal(convertir('<div><p>Uno.</p><span class="personnage">Ana</span><p>Dos.</p></div>'), 'Uno.\n\nAna\n\nDos.');
});

test('Los versos de un <pre> conservan sus líneas', () => {
  assert.equal(convertir('<pre>Uno\ndos\n\nTres</pre>'), '    Uno\n    dos\n\n    Tres');
});

test('Quita las notas del traductor que van al final de cada página, y sus llamadas', () => {
  const html = '<p>Sí<a href="#ancrage_1"><sup>1</sup></a>.</p><hr/><span style="font-size:90%"><div class="prp-pages-output"><p><a href="#lien_1">1</a>, page 3. Nota.</p></div></span>';
  assert.equal(htmlATexto(pagina(html) + pagina('<p>Otra.</p>')), 'Sí.\n\nOtra.\n');
});

test('Las direcciones y las series de páginas son correctas', () => {
  assert.deepEqual(ampliarPaginas(['Obra/{9-11}', 'Fin']), ['Obra/9', 'Obra/10', 'Obra/11', 'Fin']);
  assert.deepEqual(ampliarPaginas(['Obra/{R39-41}', 'Obra/{R4-4}']), ['Obra/XXXIX', 'Obra/XL', 'Obra/XLI', 'Obra/IV']);
  assert.equal(enlaceWikisource({ idioma: 'fr', obra: 'Le Pot d’or' }), 'https://fr.wikisource.org/wiki/Le_Pot_d%E2%80%99or');
});

test('En los libros de Wikisource no se pierde ni se añade ninguna palabra, salvo las erratas', () => {
  const recortes = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'colecciones', 'recortes.json'), 'utf-8'));
  const enUnaLinea = (texto) => texto.replace(/_/g, '').replace(/\s+/g, ' ');
  const traducciones = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'colecciones', 'traducciones.json'), 'utf-8'));
  const palabras = (texto) => ` ${(texto.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).join(' ')} `;
  const { obras } = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'datos', 'catalogo.json'), 'utf-8'));
  const originales = obras.filter(({ textos }) => String(textos?.[0]).startsWith('wikisource-')).map(({ id, idiomas, textos, titulo }) => [id, [{ idioma: idiomas[0], textos, titulo, wikisource: true }]]);
  for (const [obra, lista] of [...Object.entries(traducciones), ...originales]) {
    for (const { idioma, textos, titulo } of lista.filter(({ wikisource }) => wikisource)) {
      // Leemos el HTML de otra manera, sin usar el conversor
      let sinEtiquetas = enUnaLinea(
        leerOriginal(textos[0]).texto
          .replace(/<!--[\s\S]*?-->|<style[\s\S]*?<\/style>|<sup[^>]*class="reference"[\s\S]*?<\/sup>/g, '')
          .replace(/<span class="pagenum[^>]*>(?:[^<]|<(?!\/span))*<\/span>(<\/span>)?/g, '')
          .replace(/<span class="numeropagina[\s\S]*?modifica<\/a><\/span>\]<\/span><\/span><\/span>/g, '') // en italiano
          .replace(/<div id="toc"[\s\S]*?<\/ul>\s*<\/div>/g, '') // índice de la página
          .replace(/<span class="mw-editsection">[\s\S]*?\]<\/span><\/span>/g, '') // «editar»
          .replace(/<span[^>]*visibility: ?hidden[^>]*>[^<]*<\/span>/g, '') // texto invisible que solo deja el hueco
          .replace(/<a [^>]*href="#ancrage_[\s\S]*?<\/a>/g, '') // llamadas a notas que no ponemos
          .replace(/<(br|p|div|h\d|li|dd|hr)\b[^>]*>|<\/(p|div|h\d|li|dd)>/g, ' ')
          .replace(/<[^>]+>/g, '')
          .replace(/&#(\d+);/g, (_, codigo) => String.fromCodePoint(codigo))
          .replace(/&\w+;/g, ' ')
      );
      // Las erratas corregidas a mano y los patrones que no dependen de las líneas
      for (const { errata, correcta, patron, por } of recortes[textos[0]] ?? []) {
        if (errata) sinEtiquetas = sinEtiquetas.replace(new RegExp(enUnaLinea(errata).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), () => enUnaLinea(correcta).replace(/\[\d+\]/g, ''));
        else if (patron && !/(^|[(|=])\^/.test(patron)) sinEtiquetas = sinEtiquetas.replace(new RegExp(patron, 'gu'), por);
      }
      if ((recortes[textos[0]] ?? []).some(({ uveAntigua }) => uveAntigua)) sinEtiquetas = separarUves(sinEtiquetas);
      const original = palabras(sinEtiquetas);
      let fin = null;
      for (const { bloques } of leerLibro(obra, idioma).capitulos) {
        bloques.forEach(({ tipo, nombre = '', texto }, i) => {
          if (!texto) return;
          const conPaginas = recortes[textos[0]]?.some(({ paginas }) => paginas);
          // Si cada escena es una página, su título no está en el texto: lo ponemos nosotros
          const tituloAnadido = (bloque) => conPaginas && bloque?.tipo === 'subtitulo' && /^Scene/.test(bloque.texto);
          if (tituloAnadido({ tipo, texto })) return;
          const parrafo = palabras(`${nombre} ${texto}`.replace(/\[\d+\]|(?<=\p{L})_(?=\p{L})/gu, ''));
          if (!parrafo.trim()) return;
          const lugar = original.indexOf(parrafo, fin ?? 0);
          assert.ok(lugar >= 0, `${titulo} (${idioma}): no está en el original "${texto.slice(0, 60)}"`);
          // Entre un capítulo y otro sí hay algo más: el título y las cabeceras
          // Igual que entre dos páginas: el encabezado de una jornada va en la suya, seguido del índice
          const otraPagina = conPaginas && (i === 1 || tituloAnadido(bloques[i - 1]));
          const trasReparto = bloques[i - 1]?.tipo === 'reparto'; // la lista de personajes no se compara
          if (i > 0 && !otraPagina && !trasReparto) assert.equal(original.slice(fin, lugar).trim(), '', `${titulo} (${idioma}): falta texto antes de "${texto.slice(0, 60)}"`);
          fin = lugar + parrafo.length - 1;
        });
      }
    }
  }
});
