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
const { crearLibro, edicionesDe, leerLibro } = require('./libros.js');

const DATOS = path.join(__dirname, '..', 'datos');

/** Avisos revisados a mano: principio del párrafo que está bien aunque lo parezca. */
const EXCEPCIONES = {
  1260: ['Désordonnée'], // el cartel que le ponen a Hélène
  48359: ['»Von nem Hausierer'], // la carta del padre de Emma, con sus faltas
  // Apellidos que Hugo oculta con asteriscos: "el marqués de Sass****"
  17489: ['Á estos fantasmas', 'Respecto á los clérigos', 'El señor cardenal de la Luzerne', 'El cardenal arzobispo', 'With these phantoms'],
};

/** Frase cortada: el párrafo acaba sin puntuación y el siguiente sigue en minúscula. */
function buscarPartidos(parrafos) {
  return parrafos.filter(({ tipo, texto }, i) => {
    const siguiente = parrafos[i + 1];
    if (tipo !== 'parrafo' || siguiente?.tipo !== 'parrafo') return false;
    const esCita = /^_[^_]*_$/.test(siguiente.texto); // versos citados en una línea
    return !esCita && /[\p{L}\p{N},-]$/u.test(texto) && /^_?\p{Ll}/u.test(siguiente.texto);
  });
}

/** Título que se ha quedado como texto: en mayúsculas y al empezar el capítulo, o un epílogo. */
function buscarTitulosPerdidos(parrafos) {
  return parrafos.filter(
    ({ tipo, texto }, i) =>
      tipo === 'parrafo' &&
      texto.length < 70 &&
      ((i === 0 && /\p{Lu}{3}/u.test(texto) && !/\p{Ll}/u.test(texto) && !texto.endsWith(':')) ||
        /^(PR[ÓO]LOGO|PROLOGUE|[EÉ]P[IÍ]LOGO|[EÉ]PILOGUE|EPILOG|CONCLUSI[OÓ]N)\.?$/i.test(texto))
  );
}

/** Letras rotas por leer el archivo con otra codificación: "Ã¤" en vez de "ä". */
const LETRAS_ROTAS = /\uFFFD|[ÃÂ][\u0080-\u00BF]|â€/;

/** Restos del archivo original que no son parte de la obra. Tres asteriscos suelen ocultar un nombre: "M. de ***". */
const RESTOS = /\[(Illustration|Ilustración|Footnote|Sidenote|Transcriber)|\*{4}|={3}|^#{2,3} |^#: |^\| |Project Gutenberg/im;

/** Revisa un libro y devuelve la lista de avisos. */
function revisar({ capitulos, formato }) {
  const avisos = [];
  const avisar = (control, parrafos) => avisos.push(...parrafos.map((parrafo) => `${control}: ${parrafo.texto.slice(0, 60)}`));
  for (const { bloques } of capitulos) {
    const parrafos = bloques.filter(({ id }) => id);
    avisar('letras rotas', parrafos.filter((parrafo) => LETRAS_ROTAS.test(parrafo.texto)));
    avisar('restos del original', parrafos.filter((parrafo) => RESTOS.test(parrafo.texto)));
    if (formato !== 'prosa') continue; // en el teatro y la poesía, los cortes y las mayúsculas son normales
    avisar('frase partida', buscarPartidos(parrafos));
    avisar('título sin reconocer', buscarTitulosPerdidos(parrafos));
  }
  return avisos;
}

test('Los controles detectan cada tipo de fallo', () => {
  const avisos = (texto) => revisar(crearLibro({ id: 1, titulo: 'Prueba', autores: [], idiomas: ['es'], fuente: 'x' }, texto)).map((aviso) => aviso.split(':')[0]);
  assert.deepEqual(avisos('Empezó hablando de su\n\nviaje a Londres.'), ['frase partida']);
  assert.deepEqual(avisos('I\n\nUno.\n\nII\n\nMI HISTORIA\n\nDos.'), ['título sin reconocer']);
  assert.deepEqual(avisos('Uno.\n\nEPÍLOGO\n\nDos.'), ['título sin reconocer']);
  assert.deepEqual(avisos('Las figuras de WidmÃ¤n.'), ['letras rotas']);
  assert.deepEqual(avisos('Uno.\n\n    *******\n    * Dos *\n    *******'), ['restos del original']);
  assert.deepEqual(avisos('Uno dijo:\n\n—Dos.\n\nY acabó,\n\n_como dice el verso._'), []);
});

const { obras } = JSON.parse(fs.readFileSync(path.join(DATOS, 'catalogo.json'), 'utf-8'));
for (const { id, titulo, idiomas } of obras.flatMap(edicionesDe)) {
  test(`Formato correcto: ${titulo} (${id}, ${idiomas[0]})`, () => {
    const permitidos = EXCEPCIONES[id] ?? [];
    const avisos = revisar(leerLibro(id, idiomas[0])).filter((aviso) => !permitidos.some((principio) => aviso.includes(`: ${principio}`)));
    assert.deepEqual(avisos, []);
  });
}
