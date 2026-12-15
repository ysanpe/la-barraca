// Controles de formato de los libros reales. Uso: node --test
//
// Un libro no debería publicarse si no los pasa. Que no se pierdan palabras lo
// comprueba texto.test.js; aquí miramos que el texto esté bien repartido y limpio.
//
// Si un control avisa de algo que está bien así en el libro, se añade a EXCEPCIONES.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { convertirTexto } = require('./texto.js');

const DATOS = path.join(__dirname, '..', 'datos');

/** Avisos revisados a mano: principio del párrafo que está bien aunque lo parezca. */
const EXCEPCIONES = {
  48359: ["Le curé s'émerveillait"], // los asteriscos de "M. de ***" ocultan un nombre
};

/** Quita las etiquetas y deja el texto como se lee. */
function comoSeLee(html) {
  return html
    .replace(/<br>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&');
}

/** Párrafos de un capítulo: { tipo, html, texto }. Los normales no tienen tipo. */
function leerParrafos(capitulo) {
  return [...capitulo.html.matchAll(/<p id="p-\d+"(?: class="([^"]*)")?>([\s\S]*?)<\/p>/g)].map(([, tipo, html]) => ({
    tipo,
    html,
    texto: comoSeLee(html),
  }));
}

/** Frase cortada: el párrafo acaba sin puntuación y el siguiente sigue en minúscula. */
function buscarPartidos(parrafos) {
  return parrafos.filter(({ tipo, texto }, i) => {
    const siguiente = parrafos[i + 1];
    if (tipo || !siguiente || siguiente.tipo) return false;
    const esCita = /^<em>[^<]*<\/em>$/.test(siguiente.html); // versos citados en una línea
    return !esCita && /[\p{L}\p{N},-]$/u.test(texto) && /^\p{Ll}/u.test(siguiente.texto);
  });
}

/** Título que se ha quedado como texto: en mayúsculas y al empezar el capítulo, o un epílogo. */
function buscarTitulosPerdidos(parrafos) {
  return parrafos.filter(
    ({ tipo, texto }, i) =>
      !tipo &&
      texto.length < 70 &&
      ((i === 0 && /\p{Lu}{3}/u.test(texto) && !/\p{Ll}/u.test(texto) && !texto.endsWith(':')) ||
        /^(PR[ÓO]LOGO|PROLOGUE|[EÉ]P[IÍ]LOGO|[EÉ]PILOGUE|EPILOG|CONCLUSI[OÓ]N)\.?$/i.test(texto))
  );
}

/** Letras rotas por leer el archivo con otra codificación: "Ã¤" en vez de "ä". */
const LETRAS_ROTAS = /\uFFFD|[ÃÂ][\u0080-\u00BF]|â€/;

/** Restos del archivo original que no son parte de la obra. */
const RESTOS = /\[(Illustration|Ilustración|Footnote|Sidenote|Transcriber)|\*{3}|={3}|^#{2,3} |^\| |Project Gutenberg/im;

/** Revisa un texto y devuelve la lista de avisos. */
function revisar(texto, formato) {
  const avisos = [];
  const avisar = (control, parrafos) => avisos.push(...parrafos.map((parrafo) => `${control}: ${parrafo.texto.slice(0, 60)}`));
  for (const capitulo of convertirTexto(texto, formato).capitulos) {
    const parrafos = leerParrafos(capitulo);
    avisar('letras rotas', parrafos.filter((parrafo) => LETRAS_ROTAS.test(parrafo.texto)));
    avisar('restos del original', parrafos.filter((parrafo) => RESTOS.test(parrafo.texto)));
    if (formato !== 'prosa') continue; // en el teatro y la poesía, los cortes y las mayúsculas son normales
    avisar('frase partida', buscarPartidos(parrafos));
    avisar('título sin reconocer', buscarTitulosPerdidos(parrafos));
  }
  return avisos;
}

test('Los controles detectan cada tipo de fallo', () => {
  const avisos = (texto) => revisar(texto, 'prosa').map((aviso) => aviso.split(':')[0]);
  assert.deepEqual(avisos('Empezó hablando de su\n\nviaje a Londres.'), ['frase partida']);
  assert.deepEqual(avisos('I\n\nUno.\n\nII\n\nMI HISTORIA\n\nDos.'), ['título sin reconocer']);
  assert.deepEqual(avisos('Uno.\n\nEPÍLOGO\n\nDos.'), ['título sin reconocer']);
  assert.deepEqual(avisos('Las figuras de WidmÃ¤n.'), ['letras rotas']);
  assert.deepEqual(avisos('Uno.\n\n    *******\n    * Dos *\n    *******'), ['restos del original']);
  assert.deepEqual(avisos('Uno dijo:\n\n—Dos.\n\nY acabó,\n\n_como dice el verso._'), []);
});

const { obras } = JSON.parse(fs.readFileSync(path.join(DATOS, 'catalogo.json'), 'utf-8'));
for (const { id, titulo, formato } of obras) {
  test(`Formato correcto: ${titulo} (${id})`, () => {
    const texto = fs.readFileSync(path.join(DATOS, 'libros', `${id}.txt`), 'utf-8');
    const permitidos = EXCEPCIONES[id] ?? [];
    const avisos = revisar(texto, formato).filter((aviso) => !permitidos.some((principio) => aviso.includes(`: ${principio}`)));
    assert.deepEqual(avisos, []);
  });
}
