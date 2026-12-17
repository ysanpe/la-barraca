// =============================================================================
// wikisource.js — Descarga obras de Wikisource y las pasa a texto plano
//
// Lo usan traducciones.js (para descargar) y libros.js (para convertir).
//
// Guardamos como original el HTML tal como lo da Wikisource, con el número de revisión
// de cada página. Al convertirlo lo dejamos como los textos de Project Gutenberg, que es
// lo que entiende texto.js: bloques separados por líneas en blanco, _cursivas_, versos con
// sangría, firmas muy a la derecha y "## " delante de los títulos.
// =============================================================================

const ESPERA_MS = 2500; // entre páginas, para no saturar el servidor
const ESPERA_SATURADO_MS = 30000; // si nos dice que vamos demasiado rápido
const INTENTOS = 8;

// -----------------------------------------------------------------------------
// Descarga
// -----------------------------------------------------------------------------

/** 34 → "XXXIV" */
function aRomano(numero) {
  const valores = [[100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let romano = '';
  for (const [valor, letras] of valores) {
    while (numero >= valor) {
      romano += letras;
      numero -= valor;
    }
  }
  return romano;
}

/**
 * "Los miserables/Capítulo {1-3}" → las tres páginas. Con una "R" delante, los
 * números van en romanos: "Capítulo {R1-3}" → "Capítulo I", "Capítulo II"…
 */
function ampliarPaginas(paginas) {
  return paginas.flatMap((pagina) => {
    const [serie, romanos, desde, hasta] = pagina.match(/\{(R?)(\d+)-(\d+)\}/) ?? [];
    if (!serie) return [pagina];
    return Array.from({ length: hasta - desde + 1 }, (_, i) => {
      const numero = Number(desde) + i;
      return pagina.replace(serie, romanos ? aRomano(numero) : numero);
    });
  });
}

const esperar = (ms) => new Promise((resolver) => setTimeout(resolver, ms));

async function descargarPagina(idioma, titulo) {
  const parametros = new URLSearchParams({ action: 'parse', page: titulo, prop: 'text|revid', redirects: '1', format: 'json', formatversion: '2' });
  for (let intento = 1; intento <= INTENTOS; intento++) {
    const respuesta = await fetch(`https://${idioma}.wikisource.org/w/api.php?${parametros}`, {
      headers: { 'User-Agent': 'LaBarraca-importador/1.0' },
      signal: AbortSignal.timeout(60000),
    });
    if (respuesta.status === 429 || respuesta.status >= 500) {
      const pedido = Number(respuesta.headers.get('retry-after')) * 1000;
      await esperar(pedido || ESPERA_SATURADO_MS);
      continue;
    }
    if (!respuesta.ok) throw new Error(`Wikisource respondió ${respuesta.status} al pedir "${titulo}"`);
    const { parse, error } = await respuesta.json();
    if (error) throw new Error(`Wikisource no tiene "${titulo}": ${error.info}`);
    return `<!-- ${parse.title} | revisión ${parse.revid} -->\n${parse.text}\n`;
  }
  throw new Error(`Wikisource no responde al pedir "${titulo}"`);
}

/** Descarga las páginas de una obra y las junta en un solo archivo. */
async function descargarWikisource({ idioma, paginas }) {
  let html = '';
  for (const titulo of ampliarPaginas(paginas)) {
    html += await descargarPagina(idioma, titulo);
    await esperar(ESPERA_MS);
  }
  return Buffer.from(html, 'utf-8');
}

/** Dirección de una obra en Wikisource. */
function enlaceWikisource({ idioma, obra }) {
  return `https://${idioma}.wikisource.org/wiki/${encodeURI(obra.replaceAll(' ', '_')).replaceAll('?', '%3F')}`;
}

// -----------------------------------------------------------------------------
// De HTML a texto plano
// -----------------------------------------------------------------------------

// Lo que añade Wikisource: cabeceras, índices, navegación, números de página y estilos
const AJENO = /\b(ws-noexport|noprint|headertemplate|pagenum|mw-editsection|mw-cite-backlink|mw-empty-elt|toc|Z3988)\b/;
const SIN_CIERRE = new Set(['br', 'hr', 'img', 'link', 'meta', 'wbr', 'input']);
const ENTIDADES = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: '\u00A0' };

function leerEntidades(texto) {
  return texto.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (todo, decimal, hexadecimal, nombre) => {
    if (nombre) return ENTIDADES[nombre] ?? todo;
    return String.fromCodePoint(decimal ? Number(decimal) : parseInt(hexadecimal, 16));
  });
}

/** Pasa el HTML a un árbol: { etiqueta, clase, estilo, hijos }. Los textos son cadenas. */
function leerArbol(html) {
  const raiz = { etiqueta: 'raiz', clase: '', estilo: '', hijos: [] };
  const abiertas = [raiz];
  const limpio = html
    // Notas del traductor en una página aparte: se quitan la lista y las llamadas a ella
    .replace(/<hr[^>]*>\s*<span style="font-size:90%"><div class="prp-pages-output"(?:(?!<!-- )[\s\S])*?#lien_(?:(?!<!-- [^\n]*\| revisión)[\s\S])*/g, '')
    .replace(/<a [^>]*href="#ancrage_[\s\S]*?<\/a>/g, '')
    .replace(/<!--[\s\S]*?-->|<style[\s\S]*?<\/style>/g, '');
  for (const [, cierre, etiqueta, atributos, texto] of limpio.matchAll(/<(\/?)([a-z][a-z0-9]*)((?:[^>"]|"[^"]*")*)>|([^<]+)/gi)) {
    if (texto !== undefined) {
      abiertas.at(-1).hijos.push(leerEntidades(texto));
    } else if (cierre) {
      const i = abiertas.findLastIndex((nodo) => nodo.etiqueta === etiqueta.toLowerCase());
      if (i > 0) abiertas.length = i;
    } else {
      const atributo = (nombre) => leerEntidades(atributos.match(new RegExp(`\\b${nombre}="([^"]*)"`))?.[1] ?? '');
      const nodo = { etiqueta: etiqueta.toLowerCase(), clase: atributo('class'), estilo: atributo('style'), hijos: [] };
      abiertas.at(-1).hijos.push(nodo);
      if (!SIN_CIERRE.has(nodo.etiqueta)) abiertas.push(nodo);
    }
  }
  return raiz;
}

// La Wikisource en euskera no separa los párrafos: cada uno es una línea que empieza con un
// hueco de 2em, y los versos, con uno de 6em. Los señalamos para separarlos después
const HUECO_PARRAFO = '\u0002';
const HUECO_VERSO = '\u0003';

/** Separa los párrafos y las estrofas de un texto con huecos. Los versos llevan sangría. */
function separarHuecos(texto) {
  const bloques = [[]];
  for (const linea of texto.split('\n')) {
    const esVerso = linea.trimStart().startsWith(HUECO_VERSO);
    const eraVerso = bloques.at(-1).at(-1)?.startsWith('    ');
    const limpia = linea.replaceAll(HUECO_PARRAFO, '').replaceAll(HUECO_VERSO, '').trim();
    if (linea.trimStart().startsWith(HUECO_PARRAFO) || esVerso !== Boolean(eraVerso) || !limpia) bloques.push([]);
    if (limpia) bloques.at(-1).push((esVerso ? '    ' : '') + limpia);
  }
  return bloques.filter(({ length }) => length > 0).map((lineas) => lineas.join('\n'));
}

const esAjeno = ({ etiqueta, clase }) => etiqueta === 'link' || AJENO.test(clase);

/** Texto de un elemento, en una o varias líneas (<br>), con las cursivas entre guiones bajos. */
function leerTexto(nodo, notas, enCursiva = false) {
  if (typeof nodo === 'string') return nodo.replace(/[ \t\r\n]+/g, ' ');
  if (esAjeno(nodo)) return '';
  if (nodo.etiqueta === 'br') return '\n';
  if (nodo.clase.split(' ').includes('reference')) {
    const numero = nodo.hijos.map((hijo) => leerTexto(hijo, notas)).join('').replace(/\D/g, '');
    return numero ? `[${Number(numero) + notas.anteriores}]` : '';
  }
  const ancho = nodo.hijos.length === 0 && nodo.estilo.match(/inline-size:\s*(\d+)em/)?.[1];
  if (ancho) return Number(ancho) > 3 ? HUECO_VERSO : HUECO_PARRAFO;
  // Un verso sangrado dentro de un poema: un hueco de ancho fijo (Wikisource en francés) o un margen
  const fijo = /inline-block/.test(nodo.estilo) && nodo.hijos.join('') === '\uFEFF' && nodo.estilo.match(/min-width:\s*(\d+)em/)?.[1];
  if (fijo) return ' '.repeat(2 * fijo);
  const hueco = /mw-poem-indented/.test(nodo.clase) ? ' '.repeat(2 * parseInt(nodo.estilo.match(/margin-inline-start:\s*(\d+)/)?.[1] ?? 1, 10)) : '';
  // Un hueco hecho con letras invisibles: el verso lo empezó el poema anterior
  if (/visibility:\s*hidden/.test(nodo.estilo)) return ' '.repeat(leerTexto(nodo.hijos[0] ?? '', notas).length);
  // Las acotaciones también pueden ir en letra pequeña
  const cursiva = !enCursiva && (nodo.etiqueta === 'i' || nodo.etiqueta === 'em' || /\bdidascalie\b/.test(nodo.clase) || /font-size:\s*83%/.test(nodo.estilo));
  let dentro = nodo.hijos.map((hijo) => leerTexto(hijo, notas, enCursiva || cursiva)).join('');
  // Las versalitas sin ninguna mayúscula se ven como mayúsculas: "basilio, rey" es "BASILIO, rey"
  if (/\b(sc|smallcaps)\b/.test(nodo.clase) && dentro === dentro.toLowerCase()) dentro = dentro.toUpperCase();
  // Los espacios quedan fuera de la cursiva, y las llamadas a notas del final también
  return hueco + (cursiva ? dentro.replace(/^(\s*)([\s\S]*?)((?:\[\d+\]|\s)*)$/, (_, antes, texto, despues) => (texto ? `${antes}_${texto}_${despues}` : antes + despues)) : dentro);
}

const DE_BLOQUE = /^(p|div|h\d|hr|ul|ol|li|dl|dd|dt|table|tbody|tr|td|blockquote|section|center|pre)$/;

/** Lista de bloques de texto plano de un elemento. */
function leerBloques(nodo, notas) {
  const bloques = [];
  let suelto = []; // texto que no está dentro de un párrafo
  // Recorta solo espacios normales: los espacios duros de «…» no están en los extremos
  const lineasDe = (texto) => texto.split('\n').map((linea) => linea.replace(/\s+$/, '')).filter((linea) => linea.trim());
  const comoVersos = (versos) => versos.map((verso) => (versos.length === 1 || versos.some(({ length }) => length >= 52) ? '| ' : '    ') + verso).join('\n');
  let poema = null; // versos de la última estrofa, si lo último que hay es un poema
  const agregar = (texto, margen = 0) => {
    // Una estrofa con algunos versos sangrados: los huecos no separan párrafos
    const conHueco = lineasDe(texto).filter((linea) => linea.trimStart().startsWith(HUECO_VERSO)).length;
    if (conHueco > 0 && conHueco < lineasDe(texto).length && !texto.includes(HUECO_PARRAFO)) {
      bloques.push(lineasDe(texto).map((linea) => `    ${linea.trim().replace(HUECO_VERSO, '    ')}`).join('\n'));
      return;
    }
    if (texto.includes(HUECO_PARRAFO) || texto.includes(HUECO_VERSO)) {
      bloques.push(...separarHuecos(texto));
      return;
    }
    const lineas = lineasDe(texto);
    if (lineas.length > 0) bloques.push(lineas.map((linea) => ' '.repeat(margen) + linea.trim()).join('\n'));
  };
  const cerrarSuelto = () => {
    agregar(suelto.map((hijo) => leerTexto(hijo, notas)).join(''));
    suelto = [];
  };
  const enLinea = (hijo) => typeof hijo === 'string' || !DE_BLOQUE.test(hijo.etiqueta);

  for (const hijo of nodo.hijos) {
    if (enLinea(hijo)) {
      suelto.push(hijo);
      continue;
    }
    cerrarSuelto();
    if (esAjeno(hijo)) continue;
    const texto = () => leerTexto(hijo, notas);
    const unaLinea = () => texto().replace(/\s*\n\s*/g, ' ').trim();
    if (hijo.clase.split(' ').includes('references')) {
      for (const nota of hijo.hijos.filter(({ etiqueta }) => etiqueta === 'li')) {
        notas.total++;
        notas.textos.push(`[${notas.total}] ${leerTexto(nota, notas).replace(/\s+/g, ' ').trim()}`);
      }
    } else if (/^h\d$/.test(hijo.etiqueta)) {
      if (unaLinea()) bloques.push(`${hijo.etiqueta === 'h3' ? '###' : '##'} ${unaLinea().replace(/_/g, '')}`);
    } else if (hijo.etiqueta === 'hr') {
      bloques.push('       *       *       *');
    } else if (hijo.etiqueta === 'pre') {
      // Versos con sus saltos de línea; una línea en blanco separa estrofas
      const crudo = hijo.hijos.map((parte) => (typeof parte === 'string' ? parte : leerTexto(parte, notas))).join('');
      for (const estrofa of crudo.split(/\n\s*\n/)) agregar(estrofa, 4);
    } else if (/\bpoem\b/.test(hijo.clase)) {
      // Cada párrafo es una estrofa, y una línea en blanco también las separa. Si el poema
      // sigue en otra página sin dejar una línea en blanco, la estrofa estaba a medias
      hijo.hijos.filter(({ etiqueta }) => etiqueta === 'p' || etiqueta === 'h4').forEach((parrafo, i) => {
        if (parrafo.etiqueta === 'h4') {
          bloques.push(`## ${leerTexto(parrafo, notas).replace(/\s+/g, ' ').trim()}`);
          return;
        }
        const crudo = leerTexto(parrafo, notas);
        crudo.split(/\n\s*?\n/).forEach((estrofa, j) => {
          let versos = lineasDe(estrofa).map((linea) => linea.replace(/^ (?! )/, ''));
          if (versos.length === 0) return;
          if (i === 0 && j === 0 && poema && poema.bloque === bloques.at(-1) && !/^\s*\n/.test(crudo)) {
            versos = [...poema.versos, ...versos];
            bloques.pop();
          }
          bloques.push(comoVersos(versos));
          poema = { versos, bloque: bloques.at(-1) };
        });
      });
    } else if (hijo.etiqueta === 'p' && hijo.hijos.some(({ clase }) => /\bpersonnage\b/.test(clase ?? '')) && hijo.hijos.some((parte) => typeof parte === 'string' && /\p{Ll}{2}/u.test(parte))) {
      // Teatro en prosa: "Célestine. Ô cruelle inquiétude !" → "CÉLESTINE. Ô cruelle inquiétude !"
      const partes = hijo.hijos.map((parte) => (/\bpersonnage\b/.test(parte.clase ?? '') ? leerTexto(parte, notas).toUpperCase() : leerTexto(parte, notas)));
      agregar(partes.join(''));
    } else if (hijo.hijos.some(({ clase }) => /\bpersonnage\b/.test(clase ?? '')) && !hijo.hijos.some(({ etiqueta }) => DE_BLOQUE.test(etiqueta ?? ''))) {
      // "clotaldo_, du dehors._" → "CLOTALDO _du dehors._"
      const [, nombre, modo] = unaLinea().match(/^([^_]*)(?:_,?\s*(.*))?$/);
      bloques.push(nombre.trim().toUpperCase() + (modo ? ` _${modo}` : ''));
    } else if (/\bdidascalie\b/.test(hijo.clase)) {
      if (unaLinea()) bloques.push(unaLinea());
    } else if (/text-align:\s*right/.test(hijo.estilo)) {
      agregar(texto(), 45);
    } else if (/text-align:\s*center/.test(hijo.estilo) || /\bwst-center\b/.test(hijo.clase) || hijo.etiqueta === 'center') {
      agregar(texto(), 8);
    } else if (hijo.etiqueta === 'p') {
      agregar(texto());
    } else {
      bloques.push(...leerBloques(hijo, notas));
    }
  }
  cerrarSuelto();
  return bloques;
}

/** Convierte el HTML guardado (una o varias páginas) en texto plano. */
function htmlATexto(html, conPaginas = false) {
  // Las notas se numeran seguidas aunque la obra ocupe varias páginas
  const notas = { anteriores: 0, total: 0, textos: [] };
  const bloques = html
    .split(/^(?=<!-- .* \| revisión \d+ -->$)/m)
    .flatMap((conTitulo) => {
      const [, titulo, pagina] = conTitulo.match(/^(?:<!-- (.*) \| revisión \d+ -->\n)?([^]*)$/);
      const deEstaPagina = leerBloques(leerArbol(pagina), notas);
      notas.anteriores = notas.total;
      return conPaginas && titulo ? [`@@${titulo}`, ...deEstaPagina] : deEstaPagina;
    });
  // Dos separaciones seguidas son una sola
  const sinRepetir = bloques.filter((bloque, i) => !(/^[\s*]+$/.test(bloque) && /^[\s*]+$/.test(bloques[i - 1] ?? '')));
  // En los poemas ya separados en estrofas, los huecos no hacen falta
  return ([...sinRepetir, ...notas.textos].join('\n\n') + '\n').replaceAll(HUECO_PARRAFO, '').replaceAll(HUECO_VERSO, '');
}

module.exports = { ampliarPaginas, descargarWikisource, enlaceWikisource, htmlATexto };
