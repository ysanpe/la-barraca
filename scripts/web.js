// =============================================================================
// web.js — Genera la web de "La Barraca" en la carpeta web/
//
// Qué hace:
//   1. Lee datos/catalogo.json y los libros de datos/libros/
//   2. Elige las obras que se pueden publicar (ver esPublicable)
//   3. Crea la página de inicio, una ficha por obra, un lector por cada idioma en que está, "Sobre el proyecto" y "Contacto"
//   4. Copia los estilos, el JavaScript, la tipografía, las portadas y las imágenes para compartir
//
// Cada página se crea en los dos idiomas de la web: en español en web/ y en inglés en web/en/
//
// Uso:  node scripts/web.js   (después, para verla: node scripts/servidor.js)
//
// La carpeta web/ se borra y se vuelve a crear cada vez: no la edites a mano.
// El aspecto se cambia en sitio/estilos.css, y los textos, en scripts/idiomas.js.
// Los títulos en español e inglés de las obras, en colecciones/titulos.json. "buscar" es
// otro título por el que también se encuentran.
// =============================================================================

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { calcularDerechos, calcularDerechosTraduccion } = require('./derechos.js');
const IDIOMAS = require('./idiomas.js');
const { nombreParaPortada } = require('./portadas.js');
const { edicionesDe, leerLibro, nombreFuente, pintarLibro } = require('./libros.js');
const { escaparHtml } = require('./marcas.js');
const TITULOS = require('../colecciones/titulos.json');
const TEMAS = require('../colecciones/temas.json');

const RAIZ = path.join(__dirname, '..');
const CARPETA_WEB = path.join(RAIZ, 'web');

/** Dirección pública. La necesitan las redes sociales y los buscadores, que no usan enlaces relativos. */
const DIRECCION = 'https://barracabooks.org/';

/**
 * Añade a un archivo de sitio/ una versión que depende de su contenido:
 * "estilos.css?v=1a2b3c4d". Al cambiarlo, los navegadores piden el nuevo en vez
 * de usar la copia antigua que tenían guardada.
 */
function conVersion(archivo) {
  const contenido = fs.readFileSync(path.join(RAIZ, 'sitio', archivo));
  return `${archivo}?v=${crypto.createHash('sha256').update(contenido).digest('hex').slice(0, 8)}`;
}

/** Dibujo del inicio. Va dentro de la página, para que no haya que descargarlo aparte. */
// Música de fondo: grabaciones en dominio público (ver musica/procedencia.txt y «Sobre el proyecto»).
// Se elige una en el menú de la negra y se repite hasta que se cambia o se para. «desde» y «hasta»
// saltan el silencio del principio y del final de cada grabación; «volumen» iguala unas con otras,
// que vienen grabadas más fuertes o más flojas
const PIEZAS = [
  { archivo: '/musica/satie-gymnopedie-1.mp3', nombre: 'gymnopedie', desde: 2.2, hasta: 182.3, volumen: 0.8 },
  { archivo: '/musica/chopin-nocturno-op9-2.mp3', nombre: 'nocturnoOp9', desde: 0, hasta: 259.2, volumen: 0.16 },
  { archivo: '/musica/chopin-nocturno-op72-1.mp3', nombre: 'nocturnoOp72', desde: 1.3, hasta: 270.3, volumen: 0.43 },
];
/** Un cuaderno abierto, para el enlace a «Mi cuaderno». */
const CUADERNO = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M9 4v16"/><path d="M12 9h4M12 12.5h4"/></svg>';

/** Botón de la música, en la cabecera y en la barra del lector: una negra, tachada mientras no suena. Abre un menú para elegir la pieza. */
const botonMusica = (t) =>
  `<span class="musica"><button class="icono" id="boton-musica" type="button" aria-expanded="false" aria-controls="menu-musica" aria-label="${t.musicaFondo}" title="${t.musicaFondo}" data-piezas="${escaparHtml(JSON.stringify(PIEZAS.map(({ nombre, ...pieza }) => pieza)))}" hidden>` +
  '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><ellipse cx="9" cy="17.5" rx="4.2" ry="3.1" transform="rotate(-22 9 17.5)"/><path d="M12.9 16.4V3"/><path class="tachado" d="M3.5 3.5l17 17"/></svg></button>' +
  `<span class="menu-musica" id="menu-musica" role="group" aria-label="${t.musicaFondo}" hidden>${PIEZAS.map(({ archivo, nombre }) => `<button type="button" aria-pressed="false" data-archivo="${archivo}">${t[nombre]}</button>`).join('')}<label class="volumen" hidden><span>${t.volumen}</span><input type="range" id="volumen-musica" min="0.05" max="1" step="0.05" value="1" autocomplete="off"></label><button type="button" class="parar" data-archivo="">${t.pararMusica}</button></span></span>`;

const ESCENARIO = fs.readFileSync(path.join(RAIZ, 'sitio', 'escenario.svg'), 'utf-8').trim();

/** Luna y sol: botón del modo noche */
const LUNA_Y_SOL =
  '<svg class="luna" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 14.5A9 9 0 0 1 9.5 3.5a9 9 0 1 0 11 11z"/></svg>' +
  '<svg class="sol" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8"/></svg>';

// -----------------------------------------------------------------------------
// Datos
// -----------------------------------------------------------------------------

/**
 * Solo publicamos obras libres en los tres territorios y sin dudas pendientes.
 * Una web estática no puede impedir el acceso desde un país concreto, así que
 * una obra protegida en cualquiera de ellos se queda fuera.
 */
function esPublicable(derechos) {
  return !derechos.revisarAMano && [derechos.ue, derechos.espana, derechos.eeuu].every(({ libre }) => libre === true);
}

/**
 * Nombre de la obra en su dirección: "68283-the-call-of-cthulhu".
 * El de una traducción acaba en su idioma: "43-strange-case-of-dr-jekyll-and-mr-hyde-es"
 */
function nombreObra(obra, idiomaTraduccion = null) {
  const titulo = obra.titulo
    .normalize('NFD')
    .replace(/[̀-ͯ'’]/g, '') // tildes y apóstrofos
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 60)
    .replace(/^-|-$/g, '');
  return [obra.id, titulo, idiomaTraduccion].filter(Boolean).join('-');
}

/** Nombre del archivo de la obra: el de su dirección acabado en ".html". */
const nombreArchivo = (obra, idiomaTraduccion = null) => `${nombreObra(obra, idiomaTraduccion)}.html`;

/**
 * Título con el que se conoce la obra en el idioma de la web, y el idioma en que está.
 * Si no hay uno asentado, o es igual, el original, que siempre se ve en la portada.
 */
function tituloDe(obra, idioma) {
  const traducido = TITULOS[obra.id]?.[idioma];
  return traducido ? { titulo: traducido, lang: idioma } : { titulo: obra.titulo, lang: obra.idiomas[0] };
}

/** Portada. Si debajo va el título traducido, los lectores de pantalla también dicen el original. */
function imagenPortada(obra, raiz, idioma, extra = '') {
  if (!obra.portada) return '';
  const alt = tituloDe(obra, idioma).titulo === obra.titulo ? 'alt=""' : `alt="${escaparHtml(obra.titulo)}" lang="${escaparHtml(obra.idiomas[0])}"`;
  // La envoltura le da el aspecto de una tapa dura: sombra, lomo y brillo (ver estilos.css)
  return `<span class="tapa"><img src="${raiz}portadas/${obra.id}.svg" ${alt} width="600" height="900"${extra}></span>`;
}

/** Imagen para compartir la obra. Si no tiene portada, la general. */
const tarjetaDe = (obra, idioma) => (obra.portada ? obra.id : `inicio-${idioma}`);

/** Aviso de la ficha en las obras con prejuicios, en cada idioma en que se puede leer. */
const NOTA_PREJUICIOS = {
  es: 'Esta obra refleja prejuicios de su época. Se publica íntegra por su valor histórico y literario.',
  en: 'This work reflects the prejudices of its time. It is published unabridged for its historical and literary value.',
  fr: 'Cette œuvre reflète des préjugés de son époque. Elle est publiée dans son intégralité pour sa valeur historique et littéraire.',
  de: 'Dieses Werk spiegelt Vorurteile seiner Zeit wider. Es wird wegen seines historischen und literarischen Wertes ungekürzt veröffentlicht.',
  it: 'Quest’opera riflette pregiudizi del suo tempo. È pubblicata integralmente per il suo valore storico e letterario.',
};

/** El aviso de una edición. No dice que esté íntegra si la traducción se salta pasajes. */
const notaPrejuiciosDe = ({ idiomas: [codigo], incompleta }) =>
  incompleta ? NOTA_PREJUICIOS[codigo].replace(' unabridged', '') : NOTA_PREJUICIOS[codigo];

/** Nombre de un idioma escrito en otro: ("en", "es") → "Inglés" */
function nombreIdioma(codigo, idioma) {
  const nombre = idiomaEnFrase(codigo, idioma);
  return nombre[0].toUpperCase() + nombre.slice(1);
}

/** Los resúmenes pueden llevar títulos en cursiva, con <i>. Lo demás se escapa. */
const conCursiva = (texto) => escaparHtml(texto).replace(/&lt;(\/?)i&gt;/g, '<$1i>');

/** Nombre de un idioma dentro de una frase: ("en", "es") → "inglés", pero ("es", "en") → "Spanish" */
function idiomaEnFrase(codigo, idioma) {
  return new Intl.DisplayNames([idioma], { type: 'language' }).of(codigo);
}

/** Temáticas de una obra (los nombres de sus colecciones), para el filtro del inicio. */
/** Los tres temas de la obra en el idioma de la web, elegidos a mano (colecciones/temas.json). */
const temasDe = (obra, idioma) => TEMAS[obra.id]?.[idioma] ?? [];

/** El género de una obra es el formato de su texto: prosa, poesía o teatro. */
const generoDe = (obra) => obra.formato ?? 'prosa';

function tematicasDe(obra, idioma) {
  return obra.tematicas.map((tematica) => IDIOMAS[idioma].tematicas[tematica] ?? tematica);
}

/** Ordena por orden alfabético y quita los repetidos. */
function ordenar(valores, idioma) {
  return [...new Set(valores)].sort((a, b) => a.localeCompare(b, idioma));
}

function autoresDe(obra, idioma) {
  return obra.autores.map((autor) => nombreParaPortada(autor.nombre)).join(', ') || IDIOMAS[idioma].autorDesconocido;
}

/** "H. P. Lovecraft (1890–1937)" */
function autoresConFechas(obra, idioma = 'es') {
  const anio = (numero) => {
    if (numero === null) return '?';
    return numero < 0 ? `${-numero} ${IDIOMAS[idioma].antesDeCristo}` : numero;
  };
  return obra.autores
    .map(({ nombre, nacimiento, muerte }) => {
      const fechas = nacimiento === null && muerte === null ? '' : ` (${anio(nacimiento)}–${anio(muerte)})`;
      return nombreParaPortada(nombre) + fechas;
    })
    .join(', ');
}

// -----------------------------------------------------------------------------
// Páginas
// -----------------------------------------------------------------------------

/**
 * Dirección de una página, sin ".html" y desde la raíz de la web:
 * ("en", "obras/1-prueba.html") → "/en/obras/1-prueba", y ("es", "index.html") → "/"
 */
function direccion(idioma, ruta = 'index.html') {
  return `/${idioma === 'es' ? '' : `${idioma}/`}${ruta.replace(/(^|\/)index\.html$/, '$1').replace(/\.html$/, '')}`;
}

/**
 * Caminos hasta la portada de cada idioma ("/" o "/en/") y hasta la raíz de la web.
 * Parten de la raíz para que valgan en cualquier dirección: también en "/en", sin barra al final.
 */
const caminos = (idioma) => ({ base: direccion(idioma), raiz: '/' });

/**
 * Estructura común de todas las páginas.
 * "ruta" es la del archivo de la página dentro de su idioma, como "obras/68283-....html".
 * Los enlaces no llevan ".html" y parten de la raíz: para verla hace falta un servidor (scripts/servidor.js).
 * "tarjeta" es la imagen que sale al compartirla (ver tarjetas.js), y "tipo", si es una web o un libro.
 */
function pagina({ idioma, ruta, titulo, descripcion, contenido, barra, conMarca = true, enHead = '', tarjeta = `inicio-${idioma}`, tipo = 'website' }) {
  // Antes de pintar la página, para que no parpadee. El lector tiene su propia lista de temas
  const noche = "<script>try{if(/oscuro|negro/.test(localStorage.getItem('barraca-tema')))document.documentElement.dataset.tema='oscuro'}catch{}</script>\n";
  const t = IDIOMAS[idioma];
  const { base, raiz } = caminos(idioma);

  // Las siglas de los dos idiomas: el de esta página, subrayado, y el otro, con un enlace a
  // ella. El nombre completo lo leen los lectores de pantalla y sale al pasar el ratón
  const otro = idioma === 'es' ? 'en' : 'es';
  const rutaOtro = direccion(otro, ruta);
  const siglas = ['es', 'en'].map((codigo) => {
    const nombre = IDIOMAS[codigo].nombreIdioma;
    const datos = `lang="${codigo}" title="${nombre}" aria-label="${nombre} (${codigo.toUpperCase()})"`;
    return codigo === otro
      ? `<a href="${rutaOtro}" ${datos} hreflang="${codigo}">${codigo.toUpperCase()}</a>`
      : `<span role="link" aria-disabled="true" aria-current="true" ${datos}>${codigo.toUpperCase()}</span>`;
  });
  const cambiarIdioma = `<span class="idioma" role="group" aria-label="${t.idiomaWeb}">${siglas.join('')}</span>`;
  const cabecera = `<header class="cabecera"><div>${conMarca ? `<a class="marca" href="${base}">La Barraca</a>` : ''}<nav><a class="icono" id="enlace-cuaderno" href="${base}cuaderno" aria-label="${t.cuaderno}" title="${t.cuaderno}"${ruta === 'cuaderno.html' ? ' aria-current="page"' : ''}>${CUADERNO}</a>${botonMusica(t)}<a class="boton" href="${base}acerca"${ruta === 'acerca.html' ? ' aria-current="page"' : ''}><span class="largo">${t.acercaDe}</span><span class="corto">${t.acercaDeCorto}</span></a><a class="boton contactar" href="${base}contacto"${ruta === 'contacto.html' ? ' aria-current="page"' : ''}>${t.contacto}</a>${cambiarIdioma}<button class="noche" type="button" aria-pressed="false" aria-label="${t.modoNoche}" title="${t.modoNoche}" hidden>${LUNA_Y_SOL}</button></nav></div></header>`;

  const direccionEn = (codigo) => `${DIRECCION}${direccion(codigo, ruta).slice(1)}`;
  // Para que los buscadores sepan que las dos versiones son la misma página en dos idiomas
  const versiones = ruta === '404.html' ? [] : [
    `<link rel="canonical" href="${direccionEn(idioma)}">`,
    ...Object.keys(IDIOMAS).map((codigo) => `<link rel="alternate" hreflang="${codigo}" href="${direccionEn(codigo)}">`),
    `<link rel="alternate" hreflang="x-default" href="${direccionEn('es')}">`,
  ];
  const compartir = {
    'og:site_name': 'La Barraca',
    'og:type': tipo,
    'og:locale': idioma === 'es' ? 'es_ES' : 'en_GB',
    'og:url': direccionEn(idioma),
    'og:title': titulo,
    'og:description': descripcion,
    'og:image': `${DIRECCION}tarjetas/${tarjeta}.png`,
    'og:image:width': 1200,
    'og:image:height': 630,
    'og:image:alt': titulo,
  };
  const etiquetas = Object.entries(compartir).map(([nombre, valor]) => `<meta property="${nombre}" content="${escaparHtml(String(valor))}">`);

  return `<!DOCTYPE html>
<html lang="${idioma}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escaparHtml(titulo)}</title>
<meta name="description" content="${escaparHtml(descripcion)}">
${[...versiones, ...etiquetas].join('\n')}
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${raiz}${conVersion('favicon.ico')}" sizes="48x48">
<link rel="icon" href="${raiz}${conVersion('icono-192.png')}" type="image/png" sizes="192x192">
<link rel="icon" href="${raiz}${conVersion('icono.svg')}" type="image/svg+xml" sizes="any">
<link rel="apple-touch-icon" href="${raiz}${conVersion('icono.png')}">
<link rel="preload" href="${raiz}fuentes/Cinzel-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${raiz}${conVersion('estilos.css')}">
${barra ? '' : noche}${enHead}</head>
<body>
<a class="saltar" href="#contenido">${t.saltar}</a>
${barra ? barra(cambiarIdioma) : cabecera}
${contenido}
<footer class="pie"><div><span>La Barraca · ${t.lema}</span><nav><a class="boton" href="${base}contacto">${t.contacto}</a><a class="boton" href="${base}acerca#textos">${t.pieDerechos}</a></nav></div></footer>
<script src="${raiz}${conVersion('sitio.js')}"></script>
</body>
</html>
`;
}

/**
 * Apartado del inicio que propone un libro: el primero del catálogo, en la edición del idioma de
 * la web si la hay. Si hay uno a medias, sitio.js lo cambia por ese, con lo que se lleva leído.
 */
function destacado(obra, base, raiz, idioma) {
  const t = IDIOMAS[idioma];
  const { titulo, lang } = tituloDe(obra, idioma);
  const edicion = edicionesDe(obra).find(({ idiomas: [codigo] }) => codigo === idioma) ?? edicionesDe(obra)[0];
  const [codigo] = edicion.idiomas;
  const lector = `${base}leer/${nombreObra(obra, codigo === obra.idiomas[0] ? null : codigo)}`;
  const ficha = `${base}obras/${nombreObra(obra)}`;
  return `<section class="destacado" aria-labelledby="destacado-titulo" data-seguir="${t.sigueLeyendo}" data-retomar="${t.retomar}" data-progreso="${escaparHtml(t.progreso('{porcentaje}'))}">
<a class="portada" href="${lector}" tabindex="-1" aria-hidden="true">${imagenPortada(obra, raiz, idioma)}</a>
<div>
<h2 id="destacado-titulo" class="etiqueta">${t.paraEmpezar}</h2>
<p class="titulo"><a href="${ficha}" lang="${escaparHtml(lang)}">${escaparHtml(titulo)}</a></p>
<p class="autor">${escaparHtml(autoresDe(obra, idioma))}</p>
<p class="resumen-corto" lang="${escaparHtml(codigo)}">${conCursiva(edicion.resumen ?? '')}</p>
<p class="progreso" hidden><span class="barra-progreso" aria-hidden="true"><span></span></span><span class="texto-progreso"></span></p>
<p class="acciones"><a class="boton principal" href="${lector}">${t.empezarALeer}</a><a class="boton" href="${ficha}">${t.verFicha}</a></p>
</div>
</section>`;
}

function paginaInicio(obras, idioma = 'es') {
  const t = IDIOMAS[idioma];
  const ruta = 'index.html';
  const { base, raiz } = caminos(idioma);
  const tematicas = ordenar(obras.flatMap((obra) => tematicasDe(obra, idioma)), idioma)
    .map((tematica) => `<option value="${escaparHtml(tematica)}">${escaparHtml(tematica)}</option>`)
    .join('');
  const generos = Object.entries(t.generos)
    .filter(([genero]) => obras.some((obra) => generoDe(obra) === genero))
    .map(([genero, nombre]) => `<option value="${genero}">${nombre}</option>`)
    .join('');
  const idiomasDe = (obra) => edicionesDe(obra).flatMap(({ idiomas }) => idiomas).map((codigo) => idiomaEnFrase(codigo, idioma));
  const idiomas = ordenar(obras.flatMap(idiomasDe), idioma);
  const codigos = new Map(obras.flatMap((obra) => edicionesDe(obra).flatMap((edicion) => edicion.idiomas)).map((codigo) => [idiomaEnFrase(codigo, idioma), codigo]));

  const opcionesIdioma = idiomas.map((nombre) => `<option value="${escaparHtml(nombre)}" data-codigo="${codigos.get(nombre)}">${escaparHtml(nombre[0].toUpperCase() + nombre.slice(1))}</option>`).join('');

  const tarjetas = obras.map((obra) => {
    const { titulo, lang } = tituloDe(obra, idioma);
    const autores = escaparHtml(autoresDe(obra, idioma));
    const imagen = imagenPortada(obra, raiz, idioma, ' loading="lazy"');
    // Se encuentra por su título en cualquier idioma: el original, los traducidos y el de sus traducciones
    const titulos = escaparHtml([...new Set([...edicionesDe(obra).map((edicion) => edicion.titulo), ...Object.values(TITULOS[obra.id] ?? {})])].join(' '));
    const traducciones = edicionesDe(obra).slice(1).map(({ idiomas: [codigo] }) => codigo).join(' ');
    return `<li data-obra="${obra.id}" data-traducciones="${escaparHtml(traducciones)}" data-texto="${titulos} ${autores}" data-tematicas="${escaparHtml(tematicasDe(obra, idioma).join('|'))}" data-genero="${generoDe(obra)}" data-idiomas="${escaparHtml(idiomasDe(obra).join('|'))}">
<a href="${base}obras/${nombreObra(obra)}">${imagen}<span class="titulo" lang="${escaparHtml(lang)}">${escaparHtml(titulo)}</span><span class="autor">${autores}</span></a>
</li>`;
  });

  return pagina({
    idioma,
    ruta,
    titulo: `La Barraca — ${t.lema}`,
    descripcion: t.presentacion,
    conMarca: false, // el nombre ya está en grande en el cartel
    // Al llegar de fuera, abrimos la web en el último idioma elegido. Al moverse por ella, no
    enHead: `<script>try{if(localStorage.getItem('barraca-leyendo'))document.documentElement.classList.add('con-lectura');const i=localStorage.getItem('barraca-web'),[v]=performance.getEntriesByType('navigation');if(i==='${idioma === 'es' ? 'en' : 'es'}'&&v?.type==='navigate'&&!(document.referrer&&new URL(document.referrer).origin===location.origin))location.replace('${direccion(idioma === 'es' ? 'en' : 'es')}')}catch{}</script>\n`,
    contenido: `<main id="contenido" class="inicio">
<div class="cartel"><div>
<div><h1>La <span>Barraca</span></h1>
<p>${t.presentacion}</p></div>
${ESCENARIO}
</div></div>
<div class="catalogo">
${destacado(obras[0], base, raiz, idioma)}
<form class="filtros" role="search" data-ninguna="${t.ningunaObra}" hidden>
<label>${t.buscar}<input type="search" id="buscar" autocomplete="off"></label>
<label>${t.tematica}<select id="tematica"><option value="">${t.todas}</option>${tematicas}</select></label>
<label>${t.genero}<select id="genero"><option value="">${t.todosIdiomas}</option>${generos}</select></label>
<label>${t.leerEn}<select id="idioma"><option value="">${t.todosIdiomas}</option>${opcionesIdioma}</select></label>
</form>
<p class="aviso-filtros" role="status"></p>
<p class="quitar-filtros" hidden><button class="boton" type="button">${t.quitarFiltros}</button></p>
<ul class="obras">
${tarjetas.join('\n')}
</ul>
</div>
</main>`,
  });
}

/**
 * Para elegir en qué idioma leer, si la obra tiene traducciones. sitio.js lo
 * muestra y cambia el enlace del botón; sin JavaScript quedan los enlaces.
 */
/** Idiomas en que se puede leer la obra en la web: el original primero y luego las traducciones. */
function idiomasDisponibles(obra, idioma) {
  const t = IDIOMAS[idioma];
  const [original, ...traducciones] = edicionesDe(obra);
  const otros = traducciones.map(({ idiomas: [codigo] }) => nombreIdioma(codigo, idioma)).sort((a, b) => a.localeCompare(b, idioma));
  return [t.idiomaOriginal(nombreIdioma(original.idiomas[0], idioma)), ...otros].join(' · ');
}

function selectorIdioma(obra, base, idioma) {
  const t = IDIOMAS[idioma];
  const [original, ...traducciones] = edicionesDe(obra);
  if (traducciones.length === 0) return '';
  const opciones = traducciones
    .map(({ idiomas: [codigo] }) => ({ codigo, nombre: nombreIdioma(codigo, idioma), enlace: `${base}leer/${nombreObra(obra, codigo)}`, libro: `${obra.id}-${codigo}` }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, idioma));
  const [codigo] = original.idiomas;
  const todas = [{ codigo, nombre: t.idiomaOriginal(nombreIdioma(codigo, idioma)), enlace: `${base}leer/${nombreObra(obra)}`, libro: obra.id }, ...opciones];
  return `<label class="leer-en" hidden><span>${t.leerEn}</span><select class="elegir-idioma" aria-label="${t.idiomaLectura}" autocomplete="off">${todas
    .map((opcion) => `<option value="${opcion.codigo}" data-enlace="${opcion.enlace}" data-libro="${opcion.libro}">${escaparHtml(opcion.nombre)}</option>`)
    .join('')}</select></label><noscript>${opciones.map((opcion) => `<a class="boton" href="${opcion.enlace}">${escaparHtml(opcion.nombre)}</a>`).join('')}</noscript>`;
}

// Palabras por minuto en lectura silenciosa, según el idioma (Trauzettel-Klosinski y Dietz,
// «Standardized assessment of reading performance: the IReST», 2012). El gallego no está en el
// estudio y se toma como el español; el euskera, con palabras más largas, como el finés y el turco
const PALABRAS_POR_MINUTO = { es: 218, en: 228, fr: 195, de: 179, it: 188, gl: 218, eu: 165 };

/** Palabras de un libro guardado: las de todos sus textos. */
function contarPalabras(libro) {
  let palabras = 0;
  for (const { bloques } of libro.capitulos) {
    for (const { texto = '', nombre = '' } of bloques) palabras += `${nombre} ${texto}`.split(/\s+/).filter((trozo) => /\p{L}/u.test(trozo)).length;
  }
  return palabras;
}

/** Minutos que se tarda en leer un libro, más o menos. */
const minutosDeLectura = (libro) => contarPalabras(libro) / (PALABRAS_POR_MINUTO[libro.idioma] ?? 200);

/** Cuánto se tarda en leer cada edición de una obra, por idioma. Sin libros guardados, nada. */
function lecturaDe(obra) {
  const minutos = {};
  for (const { idiomas: [codigo] } of edicionesDe(obra)) {
    const libro = leerLibro(obra.id, codigo);
    if (libro) minutos[codigo] = minutosDeLectura(libro);
  }
  return minutos;
}

function paginaFicha(obra, derechos, idioma = 'es') {
  // Tiempo de lectura de cada edición, encima del resumen: se ve el del idioma que se elige en «Leer en»
  const minutos = Object.entries(lecturaDe(obra));
  const lectura = minutos.length
    ? `<p class="nota duracion">${minutos.map(([codigo, cuantos], i) => `<span data-codigo="${codigo}"${i ? ' hidden' : ''}>${IDIOMAS[idioma].lectura(IDIOMAS[idioma].duracion(cuantos))}</span>`).join('')}</p>\n`
    : '';
  const t = IDIOMAS[idioma];
  const ruta = `obras/${nombreArchivo(obra)}`;
  const { base, raiz } = caminos(idioma);
  const autores = autoresDe(obra, idioma);
  // En las obras muy antiguas el año no dice nada: aún no existían estas leyes
  const estado = ({ desde }) => (desde === null || desde < 1900 ? t.libre : t.libreDesde(desde));
  const temas = temasDe(obra, idioma).join(' · ');
  const portada = imagenPortada(obra, raiz, idioma);
  const { titulo, lang } = tituloDe(obra, idioma);
  // El título, el resumen y el aviso de prejuicios van en cada idioma en que se puede leer. Se ve el
  // del original, y sitio.js enseña el elegido. "lang" se lo indica a los lectores de pantalla.
  const enCadaIdioma = (clase, textoDe, etiqueta = 'p') =>
    edicionesDe(obra)
      .map((edicion, i) => ({ codigo: edicion.idiomas[0], texto: textoDe(edicion), oculto: i > 0 ? ' hidden' : '' }))
      .filter(({ texto }) => texto)
      .map(({ codigo, texto, oculto }) => `<${etiqueta} class="${clase}" lang="${escaparHtml(codigo)}"${oculto}>${conCursiva(texto)}</${etiqueta}>`)
      .join('\n');
  const resumen = enCadaIdioma('resumen', (edicion) => edicion.resumen);
  const notaPrejuicios = enCadaIdioma('prejuicios', (edicion) => edicion.notaPrejuicios && notaPrejuiciosDe(edicion));
  // Quien no encuentra el libro en el idioma de la web sabe así en cuáles está
  const legibles = edicionesDe(obra).map(({ idiomas: [codigo] }) => codigo);
  // Solo si la obra se lee en un único idioma y no es el de la web: con varios ya está el selector «Leer en»
  const disponible = legibles.length > 1 || legibles.includes(idioma) ? '' : `<p class="nota disponible" lang="${idioma}">${t.disponibleSolo(idiomaEnFrase(legibles[0], idioma))}</p>\n`;
  // Si no hay traducciones que elegir, el título va en el idioma de la web, como en el inicio
  const encabezado = edicionesDe(obra).length > 1
    ? enCadaIdioma('titulo', (edicion) => edicion.titulo, 'h1')
    : `<h1 lang="${escaparHtml(lang)}">${escaparHtml(titulo)}</h1>`;
  const escuchar = obra.audio ? `<a class="boton" href="${escaparHtml(obra.audio)}">${t.escuchar}</a>` : '';

  return pagina({
    idioma,
    ruta,
    titulo: `${t.tituloFicha(titulo, autores)} — La Barraca`,
    descripcion: t.descripcionFicha(titulo, autores),
    tarjeta: tarjetaDe(obra, idioma),
    tipo: 'book',
    contenido: `<main id="contenido" class="ficha">
<header>
${encabezado}
<p>${escaparHtml(autoresConFechas(obra, idioma) || t.autorDesconocido)}</p>
</header>
${portada}
<div class="presentacion">
${lectura}${disponible}${resumen}
${notaPrejuicios}
<p class="acciones"><a class="boton principal" href="${base}leer/${nombreObra(obra)}" data-leer="${obra.id}" data-seguir="${t.seguirLeyendo}">${t.leer}</a>${selectorIdioma(obra, base, idioma)}${escuchar}</p>
</div>
<div class="detalles">
<h2>${t.derechos}</h2>
<table>
<tr><th scope="row">${t.ue}</th><td>${estado(derechos.ue)}</td></tr>
<tr><th scope="row">${t.espana}</th><td>${estado(derechos.espana)}</td></tr>
<tr><th scope="row">${t.eeuu}</th><td>${estado(derechos.eeuu)}</td></tr>
</table>
<p class="nota">${t.otrosPaises} <a href="${base}acerca#derechos">${t.comoLoCalculamos}</a></p>
<h2>${t.datos}</h2>
<dl class="datos">
<dt>${t.tematica}</dt><dd>${escaparHtml(tematicasDe(obra, idioma).join(', '))}</dd>
<dt>${t.genero}</dt><dd>${t.generos[generoDe(obra)]}</dd>
<dt>${t.disponibleEn}</dt><dd>${escaparHtml(idiomasDisponibles(obra, idioma))}</dd>
${temas ? `<dt>${t.temas}</dt><dd lang="${idioma === 'es' ? 'es' : 'en'}">${escaparHtml(temas)}</dd>` : ''}
<dt>${t.fuente}</dt><dd><a href="${escaparHtml(obra.fuente)}">${nombreFuente(obra.fuente) === 'Wikisource' ? 'Wikisource' : t.libroDeGutenberg(obra.id)}</a></dd>
</dl>
</div>
</main>`,
  });
}

/** Lector de una obra. "traduccion" es la edición que se lee (ver edicionesDe), si no es la original. */
function paginaLector(obra, libro, idioma = 'es', traduccion = null) {
  const t = IDIOMAS[idioma];
  const edicion = traduccion ?? obra;
  const ruta = `leer/${nombreArchivo(obra, traduccion?.idiomas[0])}`;
  const { base } = caminos(idioma);
  const { capitulos, notas } = pintarLibro(libro);
  const idiomaObra = escaparHtml(edicion.idiomas[0]);
  const titulo = escaparHtml(edicion.titulo);
  const autores = autoresDe(obra, idioma);
  // Sin nombre si la traducción es anónima
  const traductor = traduccion?.traductor ? escaparHtml(nombreParaPortada(traduccion.traductor)) : null;
  // Algunas ediciones vienen en varios tomos, cada uno en su página
  const tomos = (edicion.textos ?? []).slice(1).map((id, i) => `, <a href="https://www.gutenberg.org/ebooks/${id}">${t.tomo(i + 2)}</a>`).join('');
  const ficha = `${base}obras/${nombreObra(obra)}`;

  // Cada capítulo va en su propia sección. Puede tener número, nombre ("Acto
  // primero") o las dos cosas. La primera puede no tener nada, si es una cita
  // inicial o si la obra no está dividida en capítulos.
  const secciones = [];
  const indice = [];
  // Las partes y libros que agrupan capítulos no tienen texto propio. En las obras con dos
  // niveles (partes y, dentro, libros) el de fuera es el que tiene otro grupo justo detrás
  const esGrupo = (i) => capitulos[i] !== undefined && capitulos[i].html === '';
  for (const [i, { numero, titulo: nombre, primerVerso, html }] of capitulos.entries()) {
    if (numero === null && nombre === null && !primerVerso) {
      secciones.push(`<section>\n${html}\n</section>`);
      continue;
    }
    const ancla = `capitulo-${indice.length + 1}`;
    const encabezado = escaparHtml([numero, nombre].filter(Boolean).join('. '));
    // Un poema sin número ni título empieza tras una línea de asteriscos, como en el libro
    secciones.push(`<section id="${ancla}">\n${encabezado ? `<h2>${encabezado}</h2>` : `<h2 class="sin-titulo" aria-label="${escaparHtml(primerVerso)}">* * *</h2>`}\n${html}\n</section>`);
    // En el índice, un poema sin título se reconoce por su primer verso
    const enIndice = primerVerso ? escaparHtml([numero, primerVerso].filter(Boolean).join('. ')) : encabezado;
    const clase = esGrupo(i) ? ` class="grupo${esGrupo(i + 1) ? ' mayor' : ''}"` : '';
    indice.push(`<li${clase}><a href="#${ancla}"${nombre || primerVerso ? ` lang="${idiomaObra}"` : ''}>${nombre || primerVerso ? enIndice : t.capitulo(numero)}</a></li>`);
  }

  const temas = Object.entries(t.nombresTemas).map(
    ([tema, nombre]) => `<label><input type="radio" name="tema" value="${tema}">${nombre}</label>`
  );

  // Listas desplegables de los ajustes
  const lista = (ajuste, nombre, opciones, elegida) =>
    `<label class="lista"><span>${nombre}</span><select name="${ajuste}" autocomplete="off">${Object.entries(opciones)
      .map(([valor, texto]) => `<option value="${valor}"${valor === elegida ? ' selected' : ''}>${texto}</option>`)
      .join('')}</select></label>`;

  return pagina({
    idioma,
    ruta,
    titulo: t.tituloLector(edicion.titulo),
    descripcion: t.descripcionLector(edicion.titulo, autores),
    tarjeta: tarjetaDe(obra, idioma),
    tipo: 'book',
    // Aplicamos los ajustes antes de pintar la página, para que no parpadee
    // Lo normal es pasar páginas, en cualquier pantalla; quien prefiera desplazarse lo elige en los ajustes
    enHead: "<script>try{for(const a of ['tema','fuente','lineas','letras','modo']){const v=localStorage.getItem('barraca-'+a);if(v)document.documentElement.dataset[a]=v}}catch{}" +
      "document.documentElement.dataset.modo||='paginas'</script>\n",
    barra: (cambiarIdioma) => `<div class="barra">
<div><a class="boton" href="${ficha}"><span class="largo">${t.volverALaFicha}</span><span class="corto">${t.volverCorto}</span></a><span class="obra" lang="${idiomaObra}">${titulo}</span><span class="derecha">${botonMusica(t)}${cambiarIdioma}<button class="boton relleno" id="abrir-ajustes" type="button" aria-expanded="false" aria-controls="ajustes" hidden><span class="largo">${t.ajustes}</span><span class="corto">${t.ajustesCorto}</span></button></span></div>
<div class="ajustes" id="ajustes" hidden>
<fieldset><legend>${t.letra}</legend><button class="boton" id="menor" type="button" aria-label="${t.letraMenor}">A−</button><span id="tamano" role="status">${t.porcentaje(100)}</span><button class="boton" id="mayor" type="button" aria-label="${t.letraMayor}">A+</button></fieldset>
${lista('fuente', t.fuenteLetra, t.nombresFuentes, 'atkinson')}
${lista('lineas', t.entreLineas, t.nombresLineas, 'normal')}
${lista('letras', t.entreLetras, t.nombresEspacios, 'normal')}
${lista('modo', t.modoLectura, t.nombresModos, 'paginas')}
<label class="lista" hidden><span>${t.musica}</span><select id="musica" autocomplete="off"><option value="">${t.sinMusica}</option>${PIEZAS.map(({ archivo, nombre }) => `<option value="${archivo}">${t[nombre]}</option>`).join('')}</select></label>
<fieldset><legend>${t.tema}</legend><div class="temas">${temas.join('')}</div></fieldset>
</div>
</div>`,
    contenido: `<main id="contenido" class="lectura" data-obra="${obra.id}${traduccion ? `-${idiomaObra}` : ''}" data-titulo="${titulo}" data-autor="${escaparHtml(autores)}" data-enlace="${base}${ruta.replace(/\.html$/, '')}" data-subrayar="${t.subrayar}" data-quitar-subrayado="${t.quitarSubrayado}" data-palabra="${t.palabra}" data-frase="${t.frase}" data-parrafo="${t.parrafo}">
<div class="texto">
<header><h1 lang="${idiomaObra}">${titulo}</h1><p>${escaparHtml(autores)}</p>${traduccion ? `<p class="traductor">${t.traduccionDe(traductor)}${traduccion.incompleta ? `. ${t.traduccionIncompleta}` : ''}</p>` : ''}</header>
${indice.length > 1 ? `<details class="indice"><summary>${t.indice}</summary><ul>\n${indice.join('\n')}\n</ul></details>` : ''}
<article lang="${idiomaObra}" class="${escaparHtml(edicion.formato ?? 'prosa')}">
${secciones.join('\n')}
</article>
<div class="final">
${notas.map((nota) => `<p lang="${idiomaObra}">${nota}</p>`).join('\n')}
${traduccion ? `<p>${t.derechosTraduccion(traductor)}</p>\n` : ''}<p>${t.procedencia} <a href="${escaparHtml(edicion.fuente)}">${nombreFuente(edicion.fuente)}</a>${tomos}. <a href="${ficha}">${t.volverALaFicha}</a></p>
</div>
</div>
</main>
<div class="pie-lector">
<span class="avance" aria-hidden="true"></span>
<div class="pie-fila">
<form class="paginas" hidden><label for="pagina">${t.pagina}</label><input id="pagina" type="text" inputmode="numeric" autocomplete="off" enterkeyhint="go" aria-label="${t.irAPagina}"><span>${t.dePaginas} <span id="total-paginas"></span></span></form></div>
</div>
<button class="cinta" id="abrir-marcas" type="button" aria-label="${t.marcas}" title="${t.marcas}" aria-expanded="false" aria-controls="panel-marcas" hidden></button>
<div class="panel-marcas" id="panel-marcas" hidden><button class="boton" id="marcar" type="button" data-marcar="${t.marcarPagina}" data-quitar="${t.quitarMarcaPagina}">${t.marcarPagina}</button><p class="sin-marcas">${t.sinMarcas}</p><ol class="lista-marcas" data-pagina="${t.paginaCorta}" data-quitar="${t.quitarMarca}"></ol><p class="ir-cuaderno"><a href="${base}cuaderno">${t.verCuaderno}</a></p></div>`,
  });
}

function paginaAcerca(idioma = 'es') {
  const t = IDIOMAS[idioma];
  const ruta = 'acerca.html';
  return pagina({
    idioma,
    ruta,
    titulo: `${t.acercaDe} — La Barraca`,
    descripcion: t.descripcionAcerca,
    contenido: `<main id="contenido" class="acerca">\n${t.acerca(caminos(idioma).raiz)}\n</main>`,
  });
}

/** Mi cuaderno: los subrayados y las marcas de este navegador, que pinta sitio.js. */
function paginaCuaderno(idioma = 'es') {
  const t = IDIOMAS[idioma];
  return pagina({
    idioma,
    ruta: 'cuaderno.html',
    titulo: `${t.cuaderno} — La Barraca`,
    descripcion: t.descripcionCuaderno,
    // Cada cuaderno es de quien lo lee: no tiene sentido que salga en los buscadores
    enHead: '<meta name="robots" content="noindex">\n',
    contenido: `<main id="contenido" class="suelta cuaderno">
<h1>${t.cuaderno}</h1>
<p>${t.introCuaderno}</p>
<p class="nota">${t.privacidadCuaderno}</p>
<p class="acciones"><button class="boton" id="copiar-cuaderno" type="button" data-copiado="${t.copiado}" hidden>${t.copiarCuaderno}</button></p>
<div id="libros-cuaderno" data-subrayados="${t.subrayados}" data-marcas="${t.marcas}" data-pagina-marcada="${t.paginaMarcada}" data-quitar-subrayado="${t.quitarSubrayado}" data-quitar-marca="${t.quitarMarca}"></div>
<p class="vacio" hidden>${t.cuadernoVacio}</p>
<noscript><p>${t.cuadernoSinJs}</p></noscript>
</main>`,
  });
}

function paginaContacto(idioma = 'es') {
  const t = IDIOMAS[idioma];
  const ruta = 'contacto.html';
  return pagina({
    idioma,
    ruta,
    titulo: `${t.contacto} — La Barraca`,
    descripcion: t.descripcionContacto,
    contenido: `<main id="contenido" class="suelta contacto">\n${t.textoContacto(caminos(idioma).raiz)}\n</main>`,
  });
}

/**
 * Página para las direcciones que no existen. El servidor enseña siempre 404.html, la española:
 * si la dirección era de la parte inglesa, esta lleva a en/404.html antes de pintarse.
 * Puede salir en cualquier carpeta: como todos, sus enlaces parten de la raíz de la web.
 */
function paginaNoEncontrada(idioma = 'es') {
  const t = IDIOMAS[idioma];
  return pagina({
    idioma,
    ruta: '404.html',
    titulo: `${t.noEncontrada} — La Barraca`,
    descripcion: t.textoNoEncontrada,
    enHead: `<meta name="robots" content="noindex">\n${idioma === 'es' ? "<script>if(location.pathname.startsWith('/en/'))location.replace('/en/404')</script>\n" : ''}`,
    contenido: `<main id="contenido" class="suelta no-encontrada">
<div>
<h1>${t.perdido}</h1>
<p>${t.textoNoEncontrada}</p>
<p class="acciones"><a class="boton principal" href="${caminos(idioma).base}">${t.irAlInicio}</a></p>
</div>
${fs.readFileSync(path.join(RAIZ, 'sitio', `perdido-${idioma}.svg`), 'utf-8')}</main>`,
  });
}

// -----------------------------------------------------------------------------
// Programa principal
// -----------------------------------------------------------------------------

function main() {
  const catalogo = JSON.parse(fs.readFileSync(path.join(RAIZ, 'datos', 'catalogo.json'), 'utf-8'));

  const publicadas = [];
  for (const obra of catalogo.obras) {
    // Recalculamos los derechos: así valen aunque haya cambiado el año
    const derechos = calcularDerechos(obra);
    const libro = leerLibro(obra.id, obra.idiomas[0]);
    if (!esPublicable(derechos)) {
      console.warn(`⚠ No se publica "${obra.titulo}": no consta como libre en la UE, España y EE. UU.`);
    } else if (!libro) {
      console.warn(`⚠ No se publica "${obra.titulo}": falta su texto, datos/libros/${obra.id}.${obra.idiomas[0]}.json`);
    } else {
      // Cada traducción se publica solo si también es libre en los tres territorios
      const traducciones = (obra.traducciones ?? []).filter((traduccion) => {
        const libre = esPublicable(calcularDerechosTraduccion(obra, traduccion));
        if (!libre) console.warn(`⚠ No se publica la traducción "${traduccion.titulo}" (${traduccion.idioma}): no consta como libre en la UE, España y EE. UU.`);
        return libre;
      });
      publicadas.push({ obra: { ...obra, traducciones }, derechos, libro });
    }
  }

  // Empezamos de cero para que no queden páginas de obras retiradas
  fs.rmSync(CARPETA_WEB, { recursive: true, force: true });
  for (const carpeta of ['obras', 'leer', 'en/obras', 'en/leer', 'portadas', 'tarjetas', 'fuentes']) {
    fs.mkdirSync(path.join(CARPETA_WEB, carpeta), { recursive: true });
  }
  // Las páginas escritas se guardan también para hacer después el mapa del sitio
  const paginas = [];
  const escribir = (ruta, contenido) => {
    if (ruta.endsWith('.html')) paginas.push(contenido);
    fs.writeFileSync(path.join(CARPETA_WEB, ruta), contenido, 'utf-8');
  };
  const copiar = (origen, destino) => fs.copyFileSync(path.join(RAIZ, origen), path.join(CARPETA_WEB, destino));

  for (const idioma of Object.keys(IDIOMAS)) {
    const carpeta = idioma === 'es' ? '' : `${idioma}/`;
    for (const { obra, derechos, libro } of publicadas) {
      escribir(`${carpeta}obras/${nombreArchivo(obra)}`, paginaFicha(obra, derechos, idioma));
      escribir(`${carpeta}leer/${nombreArchivo(obra)}`, paginaLector(obra, libro, idioma));
      for (const traduccion of edicionesDe(obra).slice(1)) {
        const [codigo] = traduccion.idiomas;
        escribir(`${carpeta}leer/${nombreArchivo(obra, codigo)}`, paginaLector(obra, leerLibro(obra.id, codigo), idioma, traduccion));
      }
    }
    escribir(`${carpeta}index.html`, paginaInicio(publicadas.map(({ obra }) => obra), idioma));
    escribir(`${carpeta}acerca.html`, paginaAcerca(idioma));
    escribir(`${carpeta}contacto.html`, paginaContacto(idioma));
    escribir(`${carpeta}cuaderno.html`, paginaCuaderno(idioma));
    escribir(`${carpeta}404.html`, paginaNoEncontrada(idioma));
  }

  escribir('sitemap.xml', mapaDelSitio(paginas));
  escribir('robots.txt', ROBOTS);

  // Archivos comunes a los dos idiomas
  for (const nombre of [...Object.keys(IDIOMAS).map((idioma) => `inicio-${idioma}`), ...publicadas.filter(({ obra }) => obra.portada).map(({ obra }) => obra.id)]) {
    const tarjeta = `datos/tarjetas/${nombre}.png`;
    if (!fs.existsSync(path.join(RAIZ, tarjeta))) throw new Error(`falta ${tarjeta}. Créala con: node scripts/tarjetas.js`);
    copiar(tarjeta, `tarjetas/${nombre}.png`);
  }
  for (const { obra } of publicadas) {
    if (obra.portada) copiar(obra.portada, `portadas/${obra.id}.svg`);
  }
  // favicon.ico va en la raíz porque muchos buscadores y programas lo piden ahí sin mirar la cabecera
  for (const archivo of ['estilos.css', 'sitio.js', 'icono.svg', 'icono.png', 'icono-192.png', 'favicon.ico', 'yaisa.jpg']) copiar(`sitio/${archivo}`, archivo);
  fs.mkdirSync(path.join(CARPETA_WEB, 'musica'));
  // Solo los archivos sueltos: las pruebas de las licencias (musica/licencias/) se quedan en GitHub
  for (const archivo of fs.readdirSync(path.join(RAIZ, 'musica'), { withFileTypes: true })) if (archivo.isFile()) copiar(`musica/${archivo.name}`, `musica/${archivo.name}`);
  for (const familia of ['cinzel', 'atkinson', 'literata', 'source-serif', 'opendyslexic']) {
    for (const archivo of fs.readdirSync(path.join(RAIZ, 'fuentes', familia))) {
      copiar(`fuentes/${familia}/${archivo}`, `fuentes/${archivo === 'OFL.txt' ? `licencia-${familia}.txt` : archivo}`);
    }
  }

  const traducciones = publicadas.flatMap(({ obra }) => obra.traducciones).length;
  console.log(`✓ Web creada con ${publicadas.length} obras y ${traducciones} traducciones, en español e inglés. Para verla: node scripts/servidor.js`);
}

const ROBOTS = 'User-agent: *\nAllow: /\n\nSitemap: https://barracabooks.org/sitemap.xml\n';

/**
 * Mapa del sitio para los buscadores (sitemap.xml). Se saca de las propias páginas: cada una
 * entra con su dirección canónica y sus versiones en otros idiomas (hreflang), así que siempre
 * coincide con lo publicado. Las que piden no indexarse (Mi cuaderno, la 404) se quedan fuera.
 */
function mapaDelSitio(paginas) {
  const entradas = paginas
    .filter((html) => !/<meta name="robots" content="[^"]*noindex/.test(html))
    .map((html) => ({
      canonica: html.match(/<link rel="canonical" href="([^"]+)">/)?.[1],
      versiones: [...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map(([, idioma, enlace]) => ({ idioma, enlace })),
    }))
    .filter(({ canonica }) => canonica)
    .sort((a, b) => a.canonica.localeCompare(b.canonica));
  const urls = entradas.map(({ canonica, versiones }) => [
    '  <url>',
    `    <loc>${escaparHtml(canonica)}</loc>`,
    ...versiones.map(({ idioma, enlace }) => `    <xhtml:link rel="alternate" hreflang="${escaparHtml(idioma)}" href="${escaparHtml(enlace)}"/>`),
    '  </url>',
  ].join('\n'));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`;
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error(`✗ No se ha podido crear la web: ${error.message}`);
    process.exit(1);
  }
}

module.exports = { mapaDelSitio, ROBOTS, contarPalabras, minutosDeLectura, esPublicable, nombreArchivo, nombreObra, direccion, autoresConFechas, paginaInicio, paginaFicha, paginaLector, paginaAcerca, paginaContacto, paginaCuaderno, paginaNoEncontrada };
