// Pruebas de texto.js. Uso: node --test

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { aplicarRecortes } = require('./limpiar.js');
const { crearLibro, leerTextoLimpio, pintarLibro } = require('./libros.js');

/** Convierte un texto a nuestro formato y, de ahí, al HTML del lector. */
function convertirTexto(texto, formato = 'prosa') {
  const obra = { id: 1, titulo: 'Prueba', autores: [], idiomas: ['es'], formato, fuente: 'https://ejemplo.test' };
  const { capitulos, notas } = pintarLibro(crearLibro(obra, texto));
  return { notas, capitulos: capitulos.map(({ titulo, primerVerso, ...resto }) => ({ ...resto, nombre: titulo, entrada: primerVerso })) };
}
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
  assert.equal(html('Uno.\n\n       *       *       *\n\nDos.'), '<p id="p-1">Uno.</p>\n<hr>\n<p id="p-2">Dos.</p>');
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

/** Convierte un texto en otro formato y devuelve el resultado con todo su HTML junto. */
function convertir(texto, formato) {
  const { capitulos } = convertirTexto(texto, formato);
  return { titulos: capitulos.map((c) => [c.numero, c.nombre]), html: capitulos.map((c) => c.html).join('\n') };
}

test('Prosa en español: capítulos entre guiones, con o sin título', () => {
  const larga = 'palabra '.repeat(12).trim();
  const { titulos } = convertir(`-I-\n\nPerdido\n\n${larga}\n\n-II-\n\n${larga}`, 'prosa');
  assert.deepEqual(titulos, [['I', 'Perdido'], ['II', null]]);
});

test('Teatro en verso: actos, escenas, personajes, acotaciones y versos partidos', () => {
  const { titulos, html } = convertir(
    'PERSONAS.\n\n  ROSAURA, _dama_.\n\nJORNADA PRIMERA.\n\nESCENA II.\n\nROSAURA, CLARIN.\n\n_(Salen.)_\n\n' +
      'ROSAURA.\n\n  Me parece que veo\n  Un edificio.\n\nCLARIN.\n\n              O miente mi deseo,\n  O termino las señas.',
    'teatro'
  );
  assert.deepEqual(titulos, [[null, 'Personas'], [null, 'Jornada primera']]);
  assert.match(html, /<li>ROSAURA, <em>dama<\/em>\.<\/li>/);
  assert.match(html, /<h3>Escena II<\/h3>\n<p id="p-1" class="presentes">ROSAURA, CLARIN\.<\/p>/);
  assert.match(html, /class="acotacion"><em>\(Salen\.\)<\/em>/);
  assert.match(html, /class="personaje">ROSAURA\.<\/p>\n<p id="p-4" class="verso">Me parece que veo\nUn edificio\.</);
  assert.match(html, /<span class="partido" style="--hueco:12">O miente mi deseo,<\/span>\nO termino/);
});

test('Teatro en prosa: el nombre va en la misma línea que el texto', () => {
  const { html } = convertir('ACTO PRIMERO.\n\nD.ª FCA. (_Aparte._) Sí,\nseñor.\n\nD. DIE. Bien.', 'teatro');
  assert.match(html, /<span class="nombre">D\.ª FCA\.<\/span> \(<em>Aparte\.<\/em>\) Sí, señor\./);
  assert.match(html, /<span class="nombre">D\. DIE\.<\/span> Bien\./);
});

test('Teatro: el nombre señalado a mano pasa a mayúsculas, pero no su acotación', () => {
  const { html } = convertir('## Atto I\n\n@: Il padre _(piano)_. | Sì,\nsignore.\n\n(_Enter_ LULU _with bag._)\n\n(MRS. BETT _sits._)', 'teatro');
  assert.match(html, /<span class="nombre">IL PADRE <em>\(piano\)<\/em>\.<\/span> Sì, signore\./);
  assert.match(html, /class="acotacion">\(<em>Enter<\/em> LULU <em>with bag\.<\/em>\)/);
  assert.match(html, /class="acotacion">\(MRS\. BETT <em>sits\.<\/em>\)/);
});

test('Una cursiva de varios versos se cierra y se abre en cada uno', () => {
  const { html } = convertir('ACTO PRIMERO.\n\nVOZ.\n\n  _Uno\n  dos_ tres', 'teatro');
  assert.match(html, /<em>Uno<\/em>\n<em>dos<\/em> tres/);
});

test('El reparto en dos columnas se lee columna a columna', () => {
  const { html } = convertir('PERSONAS.\n\n  El Duque.  Autor.   Casandra.     Autora.\n  Albano.             Lucrecia.   Gerónima.', 'teatro');
  assert.deepEqual([...html.matchAll(/<li>(.*?)<\/li>/g)].map((m) => m[1]), [
    'El Duque. — Autor.', 'Albano.', 'Casandra. — Autora.', 'Lucrecia. — Gerónima.',
  ]);
});

test('Poesía: poemas numerados, título repetido, dedicatoria y estrofas', () => {
  const { titulos, html } = convertir('1\n\nLA LUNA\n\n_A Conchita._\n\nLA LUNA\n\n      Uno\n    dos\n    tres\n\n    •\n\n    Cuatro', 'poesia');
  assert.deepEqual(titulos, [['1', 'La luna']]);
  assert.match(html, /class="dedicatoria"><em>A Conchita\.<\/em><\/p>\n<p id="p-2" class="verso"> {2}Uno\ndos\ntres<\/p>\n<hr>/);
});

test('Un esquema dibujado con letras conserva sus espacios', () => {
  const { html } = convertir('-I-\n\n     +--+\n     |A |\nSur  | B|\n     +--+', 'prosa');
  assert.equal(html, '<pre tabindex="0">     +--+\n     |A |\nSur  | B|\n     +--+</pre>');
});

test('Poesía: títulos centrados, partes numeradas y primer verso para el índice', () => {
  const centro = (texto) => ' '.repeat(30) + texto;
  const { capitulos } = convertirTexto(
    [centro('SOLEDADES'), centro('I') + '\n' + centro('EL VIAJERO'), '      Está\n      sombría.', centro('I'), '      Parte.',
      centro('II'), '      He andado muchos caminos,\n      he abierto.', centro('_Soria, 1912._')].join('\n\n'),
    'poesia'
  );
  assert.deepEqual(capitulos.map((c) => [c.numero, c.nombre, c.entrada]), [
    [null, 'Soledades', undefined], ['I', 'El viajero', undefined], ['II', null, 'He andado muchos caminos'],
  ]);
  assert.match(capitulos[1].html, /<h3>I<\/h3>/);
  assert.match(capitulos[2].html, /class="firma"><em>Soria, 1912\.<\/em>/);
});

test('Alemán: capítulos con nombre, títulos sueltos y otra marca de énfasis', () => {
  assert.deepEqual(convertir('Erstes Kapitel\n\nEins.\n\nZWEITE VIGILIE.\n\nZwei.').titulos, [[null, 'Erstes Kapitel'], [null, 'Zweite Vigilie']]);
  assert.deepEqual(convertir('ERSTES KAPITEL\n\nVerhaftung\n\nJemand.').titulos, [['Erstes Kapitel', 'Verhaftung']]);
  const suelto = (titulo) => `\n\n\n\n\n${titulo}\n\n\nUn párrafo.`;
  assert.deepEqual(convertir(['Der Partner', 'Terzett', 'Angriff'].map(suelto).join('')).titulos, [[null, 'Der Partner'], [null, 'Terzett'], [null, 'Angriff']]);
  assert.match(convertir('Hast =du= sie bezahlt?').html, /Hast <em>du<\/em> sie/);
});

test('Francés: partes, capítulos con nombre y notas al pie', () => {
  const texto = "PREMIERE PARTIE\n\nCHAPITRE PREMIER\n\nLE BOHÉMIEN A L'ÉCOLE.\n\nUn pied[1].\n\n  [1] Environ 30\n  centimètres.\n\nCHAPITRE II\n\nNED LAND\n\nDeux.\n\nFIN DE LA PREMIÈRE PARTIE.";
  const { titulos, html } = convertir(texto);
  assert.deepEqual(titulos, [[null, 'Première partie'], ['I', "Le bohémien à l'école"], ['II', 'Ned Land']]);
  assert.deepEqual(convertirTexto(texto).notas, ['[1] Environ 30 centimètres.']);
  assert.match(html, /class="centrado">Fin de la première partie</);
});

test('Títulos señalados: los números romanos pasan a ser subtítulos', () => {
  const { titulos, html } = convertir('## El fardo\n\nCRÓNICA DE UN PUERTO\n\nI\n\nUno.\n\n### Primavera\n\nDos.\n\n## La ninfa\n\nTres.');
  assert.deepEqual(titulos, [[null, 'El fardo'], [null, 'La ninfa']]);
  assert.match(html, /class="centrado">CRÓNICA.*\n<h3>I<\/h3>[\s\S]*<h3>Primavera<\/h3>/);
});

test('Una estrofa señalada con barras es un verso, aunque sea larga', () => {
  assert.match(convertir('Uno.\n\n| que esperaba a su amante, bajo el techo de su camarín,\n| o que, llevada en hombros,').html, /class="verso">que esperaba[^|]*\no que/);
});

test('Español: partes y capítulos', () => {
  assert.deepEqual(convertir('PRIMERA PARTE\n\nCAPITULO I\n\nUno.\n\nCONCLUSIÓN\n\nDos.').titulos, [[null, 'Primera parte'], ['I', null], [null, 'Conclusión']]);
});

test('Inglés: partes, cartas y capítulos con nombre', () => {
  const { titulos } = convertir('PART FIRST\n\n                    I.\n\n            THE P. C. AND P. O.\n\nUno.\n\nCHAPTER II\n\nTHE ROAD: THE INN\n\nDos.\n\nLETTER I.\n\nTres.\n\nCHAPTER III—CONCLUSION\n\nFin.');
  assert.deepEqual(titulos, [[null, 'Part First'], ['I', 'The P. C. and P. O.'], ['II', 'The Road: The Inn'], [null, 'Letter I'], ['III', 'Conclusion']]);
});

test('Poesía: cantos con estrofas numeradas', () => {
  const { titulos, html } = convertir('I - Cantor y Gaucho.\n\n1\nAquí me pongo\na cantar', 'poesia');
  assert.deepEqual(titulos, [['I', 'Cantor y Gaucho']]);
  assert.match(html, /<span class="estrofa">1<\/span>Aquí me pongo\na cantar/);
});

test('La u y la v antiguas quedan cada una donde suena', () => {
  const pasar = (texto) => aplicarRecortes(texto, [{ uveAntigua: true }]);
  assert.equal(pasar('Vn cauallo enuejece avnque auía prueua'), 'Un cavallo envejece aunque avía prueva');
  assert.equal(pasar('boluer, siruiente, aduersidad, desuentura, inuierno'), 'bolver, sirviente, adversidad, desventura, invierno');
  const igual = 'luego cruel continuo nuestro ruega truenos abuelo neciuelo sensuales denuesto diminuyendo que guía llueve vuestra';
  assert.equal(pasar(igual), igual);
});

// La prueba importante: en los libros reales no se pierde ni se añade nada
/** En el Romancero gitano, cada título aparece dos veces, y solo mostramos uno. */
function titulosRepetidos(original, obra) {
  if (obra.formato !== 'poesia') return '';
  const bloques = original.split(/\n\s*\n/).map((bloque) => bloque.trim().replace(/\s+/g, ' ')).filter(Boolean);
  const repetidos = bloques.filter((bloque, i) => {
    const titulo = [3, 2].map((n) => /^\d+$/.test(bloques[i - n - 1 + 1] ?? '') && bloques[i - n + 1]).find(Boolean);
    return titulo && /^[^a-z]+$/.test(bloque) && titulo.replace('DON', 'D.').startsWith(bloque);
  });
  return [...repetidos, repetidos.some((bloque) => bloque.startsWith('BURLA')) ? 'ROMANCE CON LAGUNAS' : ''].join(' ');
}

const CATALOGO = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'datos', 'catalogo.json'), 'utf-8'));
// Los originales de Wikisource se comprueban en wikisource.test.js
for (const obra of CATALOGO.obras.filter(({ textos }) => !String(textos?.[0]).startsWith('wikisource-'))) {
  test(`No se pierde ninguna palabra: ${obra.titulo} (${obra.id})`, () => {
    const original = leerTextoLimpio(String(obra.textos?.[0]).includes('#') ? obra.textos[0] : obra.id);
    const { capitulos, notas } = convertirTexto(original, obra.formato);
    // Sin distinguir mayúsculas: los títulos del teatro y la poesía pasan a minúsculas.
    // En los franceses, además, añadimos las tildes que faltan y quitamos "CHAPITRE"
    const frances = obra.idiomas[0] === 'fr';
    const sinTildes = (texto) => (frances ? texto.normalize('NFD').replace(/\p{M}/gu, '').replace(/^CHAPITRE (?=[IVXL]+$)/gm, '').replace(/^CHAPITRE PREMIER$/gm, 'I') : texto.replace(/^(?:CHAPTER|CAPITULO) (?=[IVXL]+(\.?|—\p{Lu}+)$)/gmu, ''));
    const palabras = (texto) => sinTildes(texto).toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

    const convertido = capitulos
      .map((c) => `${c.numero ?? ''} ${c.nombre ?? ''} ${c.html.replace(/ (id|class|style|tabindex|lang|dir)="[^"]*"/g, '')}`)
      .concat(notas)
      .join(' ')
      .replace(/<br>|<\/?(span|li|p|h3)>/g, ' ')
      .replace(/<[^>]+>/g, '')
      .replace(/&(amp|lt|gt|quot);/g, ' ');

    // Contamos cuántas veces aparece cada palabra en uno y otro
    const cuenta = new Map();
    for (const palabra of palabras(original.replace(/[_=]/g, ''))) cuenta.set(palabra, (cuenta.get(palabra) ?? 0) + 1);
    for (const palabra of palabras(convertido)) cuenta.set(palabra, (cuenta.get(palabra) ?? 0) - 1);

    // Solo puede faltar el título, el autor y los pies de ilustración
    const esperado = new Map();
    const pies = (original.match(/\[Illustration(?!:[ ]*\n\s*\n)[^\]]*\](\[\d+\])?|\[Illustration:/g) ?? []).join(' ');
    const encabezado = !/^Author of|^\s*by (?!those )/im.test(original.slice(0, 400)) ? titulosRepetidos(original, obra) : original.replace(/^\[[^\]]*\]/, '').split(/\n\s*\n/).filter((b) => b.trim()).slice(0, 2).join(' ');
    const autorDe = original.match(/^Author of .*$/m)?.[0] ?? '';
    for (const palabra of palabras(`${pies} ${encabezado} ${autorDe}`.replace(/_/g, ''))) {
      esperado.set(palabra, (esperado.get(palabra) ?? 0) + 1);
    }
    const diferencias = [...cuenta]
      .map(([palabra, n]) => [palabra, n - (esperado.get(palabra) ?? 0)])
      // Cuando el primer capítulo no lleva número en el original, lo añadimos
      .filter(([palabra, n]) => n !== 0 && !(n === -1 && ['1', 'i'].includes(palabra)));
    assert.deepEqual(diferencias, []);
    assert.doesNotMatch(convertido, /_|=\p{L}/u, 'queda alguna marca de cursiva sin convertir');
  });
}

test('En los poemas y el teatro, los títulos también se pueden señalar a mano', () => {
  const poemas = convertirTexto('## Veleta\n\nJulio de 1920 (Granada)\n\nA María Luisa.\n\n    Viento del Sur.\n    Moreno, ardiente,\n\n          YO.\n\n    Una rosa.\n\n## Sueño\n\n1919\n\nMi corazón reposa.', 'poesia').capitulos;
  assert.deepEqual(poemas.map(({ nombre }) => nombre), ['Veleta', 'Sueño']);
  assert.match(poemas[0].html, /dedicatoria">Julio de 1920 \(Granada\)<[\s\S]*dedicatoria">A María Luisa\.<[\s\S]*verso">Viento[\s\S]*personaje">YO\./);
  assert.match(poemas[1].html, /verso">Mi corazón reposa\./);

  const escenas = convertirTexto('## Dramatis personæ\n\n  MAX ESTRELLA\n\n  UN PRESO\n\n## Escena primera\n\n_HORA CREPUSCULAR._\n\nMAX\n\nLee.', 'teatro').capitulos;
  assert.equal(escenas[0].html, '<ul class="reparto"><li>MAX ESTRELLA</li><li>UN PRESO</li></ul>');
  assert.match(escenas[1].html, /acotacion[\s\S]*personaje">MAX<\/p>\n<p id="p-3">Lee\./);
});

test('Los versos que empiezan en el margen se reconocen porque cambian de línea antes de tiempo', () => {
  const prosa = 'Esta es una línea de prosa que ocupa todo el ancho de la página y sigue\nen la siguiente, que también es larga y llega casi hasta el mismo sitio,\ny acaba.';
  const corta = 'Esto es prosa.';
  const texto = `${prosa}\n\nNunca fuera caballero\nde damas tan bien servido\n\n${corta}\n\n${prosa}\n`;
  assert.equal(aplicarRecortes(texto, [{ versosSinSangria: true }]), `${prosa}\n\n| Nunca fuera caballero\n| de damas tan bien servido\n\n${corta}\n\n${prosa}\n`);
});

test('Los títulos en mayúsculas pasan a minúsculas según el idioma', () => {
  const pasar = (texto, mayusculas) => aplicarRecortes(texto, [{ mayusculas }]);
  assert.equal(pasar('#: I | DE LO QUE LE PASÓ A DON JUAN', 'es'), '#: I | De lo que le pasó a Don Juan');
  assert.equal(pasar('#: II | LOUIS XVIII AND THE RUE DE L’HOMME ARMÉ', 'en'), '#: II | Louis XVIII and the Rue De L’Homme Armé');
  assert.equal(pasar('#: III | Ya estaba bien', 'es'), '#: III | Ya estaba bien');
});

test('Los poemas señalados a mano pueden no tener título, y llevan prosa, partes y notas', () => {
  const texto = '#: | Prólogo\n\nUna línea\nen prosa.\n\n#: |\n\n      Grilos e ralos,\n    sapos.[1]\n\n***\n\n    Outra.\n\n  [1] Nota.\n\n#: II | Adiós\n\n> A Ana.\n\n### I\n\n    Adiós, ríos.';
  const { capitulos, notas } = convertirTexto(texto, 'poesia');
  assert.deepEqual(capitulos.map(({ numero, nombre, entrada }) => [numero, nombre, entrada]), [[null, 'Prólogo', undefined], [null, null, 'Grilos e ralos'], ['II', 'Adiós', undefined]]);
  assert.match(capitulos[0].html, /<p[^>]*>Una línea en prosa\.<\/p>/);
  assert.match(capitulos[1].html, /class="verso"> {2}Grilos e ralos,\nsapos/);
  assert.match(capitulos[2].html, /class="dedicatoria"[\s\S]*<h3[^>]*>I<\/h3>[\s\S]*class="verso"/);
  assert.equal(notas.length, 1);
});

test('Cada edición de teatro marca los personajes a su manera, y se leen todas', () => {
  const tipos = (texto, recorte) =>
    convertirTexto(aplicarRecortes(texto, [recorte]), 'teatro').capitulos.flatMap(({ html }) => [...html.matchAll(/(?:<p id="[^"]*"(?: class="(\w+)")?|<(h3))>([\s\S]*?)<\/(?:p|h3)>/g)].map(([, tipo, titulo, dentro]) => `${tipo ?? titulo ?? 'prosa'}: ${dentro}`));

  const ingles = 'ACT I\n\nSCENE I. A street.\n\n Enter Romeo.\n\nROMEO.\nBut soft, what light through yonder window breaks?\nIt is the east, and Juliet is the sun!\n\n [_Exit._]\n\nGREGORY.\nTo move is to stir; and to be valiant is to stand: therefore, if thou\nart moved, thou runn’st away.\n';
  assert.deepEqual(tipos(ingles, { guion: 'ingles' }), [
    'h3: Scene I. A street', 'acotacion: <em>Enter Romeo.</em>', 'personaje: ROMEO.',
    'verso: But soft, what light through yonder window breaks?\nIt is the east, and Juliet is the sun!',
    'acotacion: <em>[Exit.]</em>', 'personaje: GREGORY.',
    'prosa: To move is to stir; and to be valiant is to stand: therefore, if thou art moved, thou runn’st away.',
  ]);

  const lineas = '## Acto I\n\n### Escena I\n\n=Campamento.=\n\nMACBETH, ROSS.\n\nMACBETH.\n\n¿Quién va?\n\n### Escena II\n\nROSS.\n\nYo.\n\n  (_Vase._)\n';
  assert.deepEqual(tipos(lineas, { guion: 'lineas' }), [
    'h3: Escena I', 'acotacion: <em>Campamento.</em>', 'presentes: MACBETH, ROSS.', 'personaje: MACBETH.', 'prosa: ¿Quién va?',
    'h3: Escena II', 'personaje: ROSS.', 'prosa: Yo.', 'acotacion: (<em>Vase.</em>)',
  ]);
  assert.deepEqual(tipos('## Acto I\n\n### Escena I\n\nOFELIA sola\n\nOfelia\n\nAbajito está\n\ncubierto de flores\n', { guion: 'lineas', nombres: ['Ofelia'] }).slice(1), [
    'presentes: OFELIA sola', 'personaje: OFELIA', 'verso: Abajito está\ncubierto de flores',
  ]);

  const rayas = 'JORNADA PRIMERA.\n\n    _Celia._--[_Ap._] ¡Qué buenas\n    nuevas me dan!\n    _D. Cár._--Calla, necio.\n\n    [_Dent._]--La justicia.\n';
  assert.deepEqual(tipos(rayas, { guion: 'rayas' }), [
    'personaje: Celia. <em>[Ap.]</em>', 'verso: ¡Qué buenas\nnuevas me dan!', 'personaje: D. Cár.', 'verso: Calla, necio.', 'acotacion: <em>[Dent.]</em>', 'verso: La justicia.',
  ]);

  const sangria = 'ACTO PRIMERO.\n\n(_Sale_ FLORES.)\n\n  FLORES\n\n  Señor, tuyos ser queremos.\n  Rey nuestro eres natural.\n';
  assert.deepEqual(tipos(sangria, { guion: 'sangria' }), ['acotacion: <em>(Sale FLORES.)</em>', 'personaje: FLORES', 'verso: Señor, tuyos ser queremos.\nRey nuestro eres natural.']);
});
