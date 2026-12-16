// =============================================================================
// guiones.js — Prepara las obras de teatro que marcan los personajes a su manera
//
// Lo usa limpiar.js, con { "guion": "..." } en colecciones/recortes.json. Cada edición
// escribe los diálogos de una forma. Aquí se dejan todas como las entiende teatro.js:
//   - "@ HAMLET.": quién habla
//   - "@@ HORACIO, MARCELO y dichos.": quiénes están en escena
//   - "    Con sangría": versos; sin sangría: prosa
//   - "_[Exit.]_" o "(_Vase._)": acotaciones
// =============================================================================

const { esMayusculas, sangria, separarBloques, unirLineas } = require('./marcas.js');

const enVerso = (lineas) => {
  const minima = Math.min(...lineas.map(sangria));
  return lineas.map((linea) => `    ${linea.slice(minima)}`).join('\n');
};

// -----------------------------------------------------------------------------
// "ingles": el nombre ocupa la primera línea, y lo que dice va debajo, sin sangría
// -----------------------------------------------------------------------------

const NOMBRE_INGLES = /^(?:\p{Lu}[\p{Lu}’]+(?:,? (?:and )?\p{Lu}[\p{Lu}’]+)*|All|Both|Danes)\.?$/u;
const NOMBRE_Y_TEXTO = /^(\p{Lu}{4,}(?: \p{Lu}{4,})*\.) (?=\p{Lu}\p{Ll})/u;
const ACOTACION_INGLESA = /^(Enter|Re-enter|Thunder|Alarums?|Flourish|Hautboys|Sennet|Retreat|Danish march|Trumpets sound|A banquet|Ghost rises|The Ghost of|The King rises|The Duke and Senators sitting|Musicians waiting|\p{L}+ appears above|Desdemona in bed)\b/u;

/** La prosa llena cada línea: la palabra siguiente ya no cabía. En los versos, sí. */
function esProsa(lineas) {
  return lineas.slice(1).every((linea, i) => lineas[i].length + 1 + linea.split(' ')[0].length > 66);
}

/** Cada personaje del reparto, en una línea: los largos ocupan dos. */
function unirReparto(lineas) {
  const conPunto = lineas.filter((linea) => linea.endsWith('.')).length > lineas.length / 2;
  const personas = [];
  for (const linea of lineas) {
    if (conPunto && personas.length > 0 && !personas.at(-1).endsWith('.')) personas[personas.length - 1] += ` ${linea}`;
    else personas.push(linea);
  }
  return personas.map((persona) => `  ${persona}`).join('\n');
}

function guionIngles(texto) {
  let enReparto = false;
  let enProsa = false; // cómo era lo último que se ha dicho: una línea suelta no lo aclara
  return separarBloques(texto)
    .flatMap((bloque) => {
      const lineas = bloque.split('\n').map((linea) => linea.trimEnd());
      const linea = bloque.trim();
      if (/^Dramatis Personæ$/.test(linea)) {
        enReparto = true;
        return [`## ${linea}`];
      }
      const titulo = linea.match(/^(?:(ACT [IVX]+)|THE (PROLOGUE))$/);
      if (titulo) {
        enReparto = false;
        return [`## ${titulo[1]?.replace('ACT', 'Act') ?? 'Prologue'}`];
      }
      if (enReparto) return [/^SCENE\b/.test(linea) ? unirLineas(lineas) : unirReparto(lineas.map((otra) => otra.trim()))];
      if (/^SCENE [IVX]+\./.test(linea)) {
        enProsa = false;
        return [`### ${unirLineas(lineas).replace('SCENE', 'Scene').replace(/\.$/, '')}`];
      }
      // "[_Exit._]" → "_[Exit.]_"
      if (/^\[_[^\]]*\]$/.test(linea)) return [`_${unirLineas(lineas).replace(/_/g, '')}_`];
      if (ACOTACION_INGLESA.test(linea)) return [`_${unirLineas(lineas).replace(/_/g, '')}_`];
      if (/^_Enter /.test(linea)) return [unirLineas(lineas)];
      if (sangria(bloque) > 1) return [enVerso(lineas)];

      const salida = [];
      let dicho = lineas.map((otra) => otra.trim());
      if (NOMBRE_INGLES.test(dicho[0]) && dicho.length > 1) {
        salida.push(`@ ${dicho[0].toUpperCase().replace(/ AND /g, ' and ').replace(/\.?$/, '.')}`);
        dicho = dicho.slice(1);
      } else if (NOMBRE_Y_TEXTO.test(dicho[0])) {
        const [todo, nombre] = dicho[0].match(NOMBRE_Y_TEXTO);
        salida.push(`@ ${nombre}`);
        dicho[0] = dicho[0].slice(todo.length);
      }
      if (dicho.length > 1) enProsa = esProsa(dicho);
      else if (dicho[0].length > 62) enProsa = true;
      salida.push(enProsa ? unirLineas(dicho) : enVerso(dicho));
      return salida;
    })
    .join('\n\n');
}

// -----------------------------------------------------------------------------
// "lineas": prosa con el nombre solo en su línea
// -----------------------------------------------------------------------------

/**
 * Tras "ESCENA II.", el lugar ("=Campamento.=") y los personajes que están en escena.
 * "nombres" hace falta si los personajes que hablan no van en mayúsculas ("Horacio"), y
 * "prosa" son las frases cortas que van junto a unos versos sin serlo ("Oíd, oíd.").
 */
function guionLineas(texto, nombres, prosa = []) {
  const bloques = separarBloques(texto);
  const habla = (bloque = '') =>
    nombres ? nombres.includes(bloque) : /^\p{Lu}[^\n]*(\.|[ªº]|\))$/u.test(bloque) && esMayusculas(bloque.replace(/ ?\(_[^)]*\)\.?/g, '').replace(/[ªº]/g, ''));
  let trasEscena = false;
  let empezada = false;
  const salida = [];
  for (let i = 0; i < bloques.length; i++) {
    const bloque = bloques[i];
    const seguido = unirLineas(bloque.split('\n'));
    if (bloque.startsWith('#')) {
      trasEscena = bloque.startsWith('### ');
      empezada ||= trasEscena;
      salida.push(bloque);
    } else if (!empezada) {
      salida.push(habla(bloque) ? `@ ${bloque}` : bloque);
    } else if (/^=[^=]+=$/.test(seguido)) {
      salida.push(`_${seguido.slice(1, -1)}_`);
    } else if (habla(bloque) && !(trasEscena && habla(bloques[i + 1]))) {
      trasEscena = false;
      salida.push(`@ ${nombres ? bloque.toUpperCase() : bloque}`);
    } else if (trasEscena) {
      salida.push(/\p{Lu}{3}/u.test(seguido) ? `@@ ${seguido}` : `_${seguido}_`);
    } else if (/^ +\(_/.test(bloque)) {
      salida.push(...bloque.trim().split(/\n *(?=\()/).map((acotacion) => unirLineas(acotacion.split('\n'))));
    } else if (nombres && bloque.length < 52 && !prosa.includes(bloque)) {
      // En estas ediciones, cada verso es un bloque: dos o más líneas cortas seguidas son versos
      let fin = i + 1;
      while (bloques[fin] && bloques[fin].length < 52 && !bloques[fin].startsWith('#') && !habla(bloques[fin]) && !prosa.includes(bloques[fin])) fin++;
      if (fin - i > 1) {
        salida.push(enVerso(bloques.slice(i, fin)));
        i = fin - 1;
      } else salida.push(bloque);
    } else salida.push(bloque);
  }
  return salida.join('\n\n');
}

// -----------------------------------------------------------------------------
// Verso del Siglo de Oro
// -----------------------------------------------------------------------------

/** "rayas": "    _Celia._--Pues eso será velar," y debajo, los demás versos. */
function guionRayas(texto) {
  return texto
    .replace(/^ {4}(?:_([^_\n]+)_|\[_([^_\n]+)_\])( ?\[_[^_\n]+_\])?--(?:([[(])_([^_\n]+)_([\])]) ?)?(.*)$/gm, (_, nombre, voz, aparte = '', abre, modo, cierra, verso) => {
      // "[_Ap._]--" y "_A Celia._--" no son personajes: sigue hablando el mismo
      if (voz || /^(Ap\.|A) /.test(`${nombre}. `)) return `\n_[${voz ?? nombre}]_\n\n    ${verso}`;
      const dicho = aparte ? aparte.replace(/[_ ]/g, '') : modo ? `${abre}${modo}${cierra}` : '';
      return `\n@ ${nombre ?? voz}${dicho && ` _${dicho}_`}\n${verso.trim() && `\n    ${verso}`}`;
    });
}

/** "sangria": el nombre va solo, con la misma sangría que los versos ("  LAURENCIA"). */
function guionSangria(texto) {
  return separarBloques(texto)
    .map((bloque) => (/^[([]/.test(bloque) ? `_${unirLineas(bloque.split('\n')).replace(/_/g, '')}_` : bloque))
    .map((bloque) => (/^ {2}\p{Lu}[^\n]*$/u.test(bloque) && esMayusculas(bloque) && !/[,;:!?]$/.test(bloque) ? `@ ${bloque.trim()}` : bloque))
    .join('\n\n');
}

const GUIONES = { ingles: guionIngles, lineas: guionLineas, rayas: guionRayas, sangria: guionSangria };

function prepararGuion(texto, { guion, nombres, prosa }) {
  return `${GUIONES[guion](texto, nombres, prosa)}\n`;
}

module.exports = { prepararGuion };
