// =============================================================================
// idiomas.js — Textos de la web en cada idioma
//
// Lo usa web.js. Para cambiar un texto, edítalo aquí en los dos idiomas.
// Las claves de "es" y "en" tienen que ser las mismas (lo comprueba una prueba).
// =============================================================================

const REPOSITORIO = 'https://github.com/ysanpe/la-barraca';
// Revisó como hablante nativo los textos en inglés de la portada, «Sobre el proyecto» y contacto
const REVISOR = { nombre: 'Mike Lloyd-Green', enlace: 'https://www.linkedin.com/in/mikelloydgreen/' };
// En EE. UU. es libre lo publicado antes de este año: cada 1 de enero avanza uno
const ANIO_EEUU = new Date().getFullYear() - 95;
const OFICINA_EEUU = 'https://www.copyright.gov/help/faq/faq-duration.html';
const ENLACES = `<p class="acciones"><a class="boton principal" href="https://www.linkedin.com/in/ysanpe/">LinkedIn</a><a class="boton principal" href="${REPOSITORIO}">GitHub</a></p>`;

const es = {
  nombreIdioma: 'Español',
  idiomaWeb: 'Idioma de la web',
  lema: 'Clásicos libres para todos',
  saltar: 'Saltar al contenido',
  acercaDe: 'Sobre el proyecto',
  acercaDeCorto: 'Proyecto',
  pieDerechos: 'Procedencia y derechos',
  modoNoche: 'Modo noche',

  // Página para las direcciones que no existen. El dibujo es un ratón de biblioteca; en inglés, un "bookworm"
  noEncontrada: 'Página no encontrada',
  perdido: 'Te has perdido entre versos',
  textoNoEncontrada: 'Hasta los ratones de biblioteca se despistan alguna vez. Esta página no existe o ha cambiado de sitio, pero los libros siguen donde siempre.',
  irAlInicio: 'Volver a los libros',

  // Inicio
  presentacion: 'La Barraca reúne clásicos de dominio público, en su idioma original y con traducciones libres, para leerlos gratis y sin registrarse.',
  buscar: 'Buscar por título o autor',
  tematica: 'Literatura',
  genero: 'Género',
  generos: { prosa: 'Prosa', poesia: 'Poesía', teatro: 'Teatro' },
  todas: 'Todas',
  disponibleEn: 'Disponible en',
  lectura: (duracion) => `${duracion[0].toUpperCase()}${duracion.slice(1)} de lectura`,
  // Más o menos, siempre redondeado hacia arriba: hasta 50 minutos, de diez en diez; después, en horas enteras
  duracion: (minutos) => {
    if (minutos <= 50) return `unos ${Math.max(10, Math.ceil(minutos / 10) * 10)} minutos`;
    const horas = Math.ceil(minutos / 60);
    return horas === 1 ? 'una hora' : `unas ${horas} horas`;
  },
  todosIdiomas: 'Todos',
  // Encima de las portadas. {idiomas} son los de las obras que se ven: "español e inglés"
  // Encima de la primera portada: en la primera visita y con un libro a medias
  paraEmpezar: 'Para empezar',
  sigueLeyendo: 'Sigue leyendo',
  progreso: (porcentaje) => `Llevas el ${porcentaje} %`,
  empezarALeer: 'Empezar a leer',
  retomar: 'Seguir leyendo',
  verFicha: 'Ver ficha',
  ningunaObra: 'No hay obras que coincidan. Prueba con otra búsqueda o cambia los filtros.',
  quitarFiltros: 'Quitar filtros',
  // Nombre corto de cada temática, que en la web sale tras la palabra «Literatura». Si falta alguna, se muestra el del catálogo
  tematicas: { 'Literatura hispanoamericana': 'Hispánica', 'Literatura en alemán': 'Germana', 'Literatura en francés': 'Francesa',
    'Literatura estadounidense': 'Estadounidense', 'Literatura británica': 'Británica',
    'Literatura italiana': 'Italiana', 'Literatura gallega': 'Gallega', 'Literatura vasca': 'Vasca' },

  // Ficha
  tituloFicha: (obra, autor) => `${obra}, de ${autor}`,
  descripcionFicha: (obra, autor) => `Lee gratis ${obra}, de ${autor}.`,
  autorDesconocido: 'Anónimo',
  // Cuando la obra no está en el idioma de la web
  disponibleSolo: (idiomas) => `Disponible solo en ${idiomas}.`,
  antesDeCristo: 'a. C.',
  leer: 'Leer',
  seguirLeyendo: 'Seguir leyendo',
  idiomaLectura: 'Idioma de lectura',
  leerEn: 'Leer en',
  idiomaOriginal: (nombre) => `${nombre} (original)`,
  escuchar: 'Escuchar',
  derechos: 'Derechos de autor',
  ue: 'Unión Europea',
  espana: 'España',
  eeuu: 'Estados Unidos',
  libre: 'Dominio público',
  libreDesde: (anio) => `Dominio público desde ${anio}`,
  otrosPaises: 'En otros países los plazos pueden ser distintos. Si entras desde fuera de estos territorios, comprueba la ley de tu país.',
  comoLoCalculamos: 'Cómo se calcula',
  datos: 'Datos',
  temas: 'Temas',
  fuente: 'Fuente',
  libroDeGutenberg: (id) => `Project Gutenberg, libro ${id}`,

  // Lector
  tituloLector: (obra) => `${obra} — Leer en La Barraca`,
  descripcionLector: (obra, autor) => `Texto completo de ${obra}, de ${autor}.`,
  ajustes: 'Ajustes de lectura',
  ajustesCorto: 'Ajustes', // en el móvil
  letra: 'Letra',
  letraMenor: 'Letra más pequeña',
  letraMayor: 'Letra más grande',
  fuenteLetra: 'Fuente',
  nombresFuentes: { atkinson: 'Atkinson', literata: 'Literata', 'source-serif': 'Source Serif', opendyslexic: 'OpenDyslexic' },
  entreLineas: 'Entre líneas',
  entreLetras: 'Entre letras',
  nombresLineas: { compacto: 'Compacto', normal: 'Normal', amplio: 'Amplio' },
  nombresEspacios: { compacto: 'Compacto', normal: 'Normal', amplio: 'Amplio' },
  porcentaje: (numero) => `${numero} %`,
  modoLectura: 'Pasar',
  nombresModos: { paginas: 'Páginas', desplazar: 'Desplazar' },
  tema: 'Tema',
  nombresTemas: { crema: 'Crema', blanco: 'Blanco', sepia: 'Sepia', oscuro: 'Oscuro', negro: 'Negro' },
  pagina: 'Página',
  irAPagina: 'Página actual. Escribe otra para ir a ella',
  // Marcapáginas y música
  marcas: 'Marcas',
  marcarPagina: 'Marcar esta página',
  quitarMarcaPagina: 'Quitar la marca de esta página',
  sinMarcas: 'Aún no has marcado ninguna página de este libro.',
  quitarMarca: 'Quitar marca',
  paginaCorta: 'Pág.',
  musica: 'Música',
  sinMusica: 'Ninguna',
  gymnopedie: 'Satie, Gymnopédie n.º 1',
  nocturnoOp9: 'Chopin, Nocturno op. 9 n.º 2',
  nocturnoOp72: 'Chopin, Nocturno op. 72 n.º 1',
  pararMusica: 'Parar la música',
  musicaFondo: 'Música de fondo',
  subrayar: 'Subrayar',
  palabra: 'Palabra',
  frase: 'Frase',
  parrafo: 'Párrafo',
  quitarSubrayado: 'Quitar el subrayado',
  subrayados: 'Subrayados',
  paginaMarcada: 'Página marcada',
  cuaderno: 'Mi cuaderno',
  verCuaderno: 'Ir a mi cuaderno',
  descripcionCuaderno: 'Las frases que has subrayado y las páginas que has marcado en La Barraca.',
  introCuaderno: 'Aquí tienes las frases que has subrayado y las páginas que has marcado, ordenadas por libro. Pulsa cualquiera para volver a ese punto.',
  privacidadCuaderno: 'Se guardan solo en este navegador, sin cuenta. Por eso no pasan a otros aparatos y se pierden si borras los datos de navegación.',
  cuadernoVacio: 'Todavía no hay nada. Para subrayar, selecciona una frase mientras lees y pulsa «Subrayar». Para marcar una página, pulsa la cinta de arriba.',
  cuadernoSinJs: 'El cuaderno necesita JavaScript, porque se guarda en tu navegador.',
  copiarCuaderno: 'Copiar todo',
  copiado: 'Copiado',
  volumen: 'Volumen',
  dePaginas: 'de',
  indice: 'Índice',
  capitulo: (numero) => `Capítulo ${numero}`,
  procedencia: 'Texto procedente de',
  tomo: (numero) => `tomo ${numero}`,
  // Sin nombre: no se sabe quién la tradujo
  traduccionDe: (nombre) => (nombre ? `Traducción de ${nombre}` : 'Traducción anónima'),
  traduccionIncompleta: 'Se salta algunos pasajes del original.',
  derechosTraduccion: (nombre) => `${nombre ? `Traducción de ${nombre}` : 'Traducción anónima'}, de dominio público en la Unión Europea, España y Estados Unidos.`,
  volverALaFicha: 'Volver al resumen',
  volverCorto: 'Resumen', // en el móvil

  // Contacto. "raiz" es el camino hasta la carpeta principal de la web. La foto no entra en la licencia del código
  contacto: 'Contacto',
  descripcionContacto: 'Quién hace La Barraca y cómo ponerse en contacto.',
  textoContacto: (raiz) => `<h1>Contacto</h1>
<figure class="retrato"><span>Yaisa Sanz</span><img src="${raiz}yaisa.jpg" alt="Foto de Yaisa Sanz" width="1000" height="1000"><span>La Barraca</span></figure>
<p>La literatura me llevó a estudiar Traducción e Interpretación y durante casi doce años he gestionado proyectos de traducción y localización, codo con codo con lingüistas y en coordinación con distintos departamentos. También me encantan los videojuegos y de ahí viene mi interés por el mundo IT.</p>
<p>La Barraca es mi proyecto personal. En ella se juntan los libros, los idiomas y el código.</p>
<p>Si quieres comentarme algo o proponerme una colaboración, escríbeme por LinkedIn. El código está en GitHub, y allí también puedes avisarme si ves un error.</p>
${ENLACES}`,

  // Acerca de. "raiz" es el camino hasta la carpeta principal de la web
  descripcionAcerca: 'De dónde salen los textos de La Barraca y cómo se calculan los derechos.',
  acerca: (raiz) => `<h1>Sobre el proyecto</h1>
<h2>Por qué se llama así</h2>
<p>El nombre es un homenaje a Federico García Lorca y a La Barraca, el grupo de teatro universitario que dirigió junto a Eduardo Ugarte durante la Segunda República. Desde 1932, sus estudiantes recorrieron España representando a Cervantes, Lope de Vega o Calderón en las plazas de los pueblos, para gente que apenas tenía acceso al teatro.</p>
<p>Esta web comparte esa idea: que los clásicos estén al alcance de cualquiera.</p>
<h2>Cómo surgió</h2>
<p>La Barraca es un proyecto personal. Nace de mi pasión por la literatura y de mi vocación de seguir aprendiendo sobre desarrollo web e inteligencia artificial, la herramienta que he usado de apoyo para crearla.</p>
<p>Entre las obras escogidas hay algunas que me apasionaron la primera vez que las leí y otras que siempre he querido leer y aún no he tenido la oportunidad.</p>
<h2 id="textos">De dónde salen los textos</h2>
<p>Los textos proceden de <a href="https://www.gutenberg.org/">Project Gutenberg</a>, y algunas obras y traducciones, de <a href="https://wikisource.org/">Wikisource</a>. Los preparan sus comunidades de voluntarios. Aquí se maquetan para que se lean con comodidad y se quitan los pies de las ilustraciones y lo que añadieron otras personas, como presentaciones, prólogos ajenos, índices y notas de editores. También quedan fuera algunos apéndices. No cambio las palabras del autor ni las del traductor. Solo corrijo erratas claras o que la propia edición reconoce, y las correcciones se pueden consultar <a href="${REPOSITORIO}/blob/main/colecciones/recortes.json">en GitHub</a>. La ortografía es la de la edición que usaron: unas conservan la antigua y otras la modernizan. Solo en <cite>La Celestina</cite> separo la u y la v, para facilitar la lectura. La web no tiene relación con Project Gutenberg ni con Wikisource.</p>
<h2 id="derechos">Cómo se calculan los derechos</h2>
<p>Solo se publican obras que, según mis cálculos, son de dominio público en estos tres territorios a la vez:</p>
<ul>
<li><strong>Unión Europea:</strong> desde el 1 de enero siguiente a los 70 años de la muerte del autor.</li>
<li><strong>España:</strong> igual, salvo que el autor muriera antes del 7 de diciembre de 1987. En ese caso son 80 años.</li>
<li><strong>Estados Unidos:</strong> se cuenta desde la publicación y no desde la muerte del autor. Es libre lo publicado antes de ${ANIO_EEUU}, y cada 1 de enero se suma un año. Algunas obras estadounidenses de 1931 a 1963 también lo son, porque nadie renovó sus derechos. Así lo explica la <a href="${OFICINA_EEUU}">Oficina de Derechos de Autor de EE. UU.</a></li>
</ul>
<p>Si una obra tiene varios autores, se cuenta desde la muerte del último. El traductor también tiene derechos. Una traducción solo se publica si han pasado los mismos plazos desde su muerte. Si no se sabe quién escribió o tradujo un texto, o cuándo murió, solo se publica si salió antes de 1860. Las traducciones son antiguas, hechas por personas, y alguna puede apartarse del original.</p>
<p>En <a href="${REPOSITORIO}/blob/main/docs/derechos.md">el registro de derechos</a> está cada libro y cada traducción, con las fechas que se han usado y de dónde salen.</p>
<p>En otros países los plazos pueden ser distintos. Esta información es orientativa y no es asesoramiento legal.</p>
<h2>Portadas, resúmenes y música</h2>
<p>Las portadas son propias y se dibujan por código. Los resúmenes están redactados con ayuda de inteligencia artificial y los reviso yo. Las tipografías son libres, con licencia SIL Open Font: <a href="${raiz}fuentes/licencia-cinzel.txt">Cinzel</a> en los títulos y <a href="${raiz}fuentes/licencia-atkinson.txt">Atkinson Hyperlegible</a>, del Braille Institute, en el resto. Para leer también se pueden elegir <a href="${raiz}fuentes/licencia-literata.txt">Literata</a>, <a href="${raiz}fuentes/licencia-source-serif.txt">Source Serif</a> y <a href="${raiz}fuentes/licencia-opendyslexic.txt">OpenDyslexic</a>, pensada para personas con dislexia.</p>
<p>En cualquier página puedes poner música de fondo con la nota de arriba y elegir entre la <a href="https://commons.wikimedia.org/wiki/File:Erik_Satie_-_gymnopedies_-_la_1_ere._lent_et_douloureux.ogg"><i>Gymnopédie n.º 1</i></a> de Erik Satie, tocada por Robin Alciatore, y dos nocturnos de Chopin, el <a href="https://commons.wikimedia.org/wiki/File:Chopin_Nocturne_No._2_in_E_Flat_Major,_Op._9.ogg">op. 9 n.º 2</a>, tocado por Peter Johnston, y el <a href="https://commons.wikimedia.org/wiki/File:Chopin_-_Nocturne_No._19_in_E_minor,_Op._72_No._1_(Luke_Faulkner).flac">op. 72 n.º 1</a>, tocado por Luke Faulkner. Las grabaciones son de <a href="https://musopen.org/">Musopen</a>, que las cedió al dominio público, y proceden de Wikimedia Commons. Gracias a Musopen por compartirlas.</p>
<h2>Privacidad</h2>
<p>La web no usa cookies, anuncios ni estadísticas. El modo noche, el idioma, los ajustes de lectura y el libro y el punto por el que vas se guardan solo en tu navegador. Si borras tus datos de navegación, se pierden.</p>
<h2>Los números de página</h2>
<p>Si lees por páginas, los números cambian según el tamaño de la pantalla y de la letra. Si lees desplazándote, son los mismos en todos los aparatos.</p>
<h2>Agradecimientos</h2>
<p>Gracias a <a href="${REVISOR.enlace}">${REVISOR.nombre}</a> por revisar la versión en inglés de esta web.</p>
<h2>¿Has visto un error?</h2>
<p>Si encuentras un fallo o crees que una obra no debería estar aquí, <a href="${REPOSITORIO}/issues">avísame en GitHub</a>.</p>`,
};

const en = {
  nombreIdioma: 'English',
  idiomaWeb: 'Site language',
  lema: 'Free classics for everyone',
  saltar: 'Skip to content',
  acercaDe: 'About the project',
  acercaDeCorto: 'About',
  pieDerechos: 'Sources and rights',
  modoNoche: 'Night mode',
  noEncontrada: 'Page not found',
  perdido: 'Lost between the lines',
  textoNoEncontrada: 'Even bookworms lose their place sometimes. This page does not exist or has moved, but the books are right where you left them.',
  irAlInicio: 'Back to the books',

  presentacion: 'La Barraca gathers public-domain classics in their original languages, alongside translations, all free to read with no sign-up.',
  buscar: 'Search by title or author',
  tematica: 'Literature',
  genero: 'Genre',
  generos: { prosa: 'Prose', poesia: 'Poetry', teatro: 'Drama' },
  todas: 'All',
  disponibleEn: 'Available in',
  lectura: (duracion) => `${duracion[0].toUpperCase()}${duracion.slice(1)} to read`,
  duracion: (minutos) => {
    if (minutos <= 50) return `about ${Math.max(10, Math.ceil(minutos / 10) * 10)} minutes`;
    const horas = Math.ceil(minutos / 60);
    return `about ${horas} hour${horas > 1 ? 's' : ''}`;
  },
  todosIdiomas: 'All',
  paraEmpezar: 'A good place to start',
  sigueLeyendo: 'Continue reading',
  progreso: (porcentaje) => `${porcentaje}% read`,
  empezarALeer: 'Start reading',
  retomar: 'Keep reading',
  verFicha: 'Book details',
  ningunaObra: 'No books match your search. Try different words or change the filters.',
  quitarFiltros: 'Clear filters',
  tematicas: { 'Literatura hispanoamericana': 'Spanish & Latin American', 'Literatura en alemán': 'German', 'Literatura en francés': 'French',
    'Literatura estadounidense': 'American', 'Literatura británica': 'British',
    'Literatura italiana': 'Italian', 'Literatura gallega': 'Galician', 'Literatura vasca': 'Basque' },

  tituloFicha: (obra, autor) => `${obra}, by ${autor}`,
  descripcionFicha: (obra, autor) => `Read ${obra}, by ${autor}, for free.`,
  autorDesconocido: 'Anonymous',
  disponibleSolo: (idiomas) => `Available in ${idiomas} only.`,
  antesDeCristo: 'BC',
  leer: 'Read',
  seguirLeyendo: 'Continue reading',
  idiomaLectura: 'Reading language',
  leerEn: 'Read in',
  idiomaOriginal: (nombre) => `${nombre} (original)`,
  escuchar: 'Listen',
  derechos: 'Copyright status',
  ue: 'European Union',
  espana: 'Spain',
  eeuu: 'United States',
  libre: 'Public domain',
  libreDesde: (anio) => `Public domain since ${anio}`,
  otrosPaises: 'Copyright terms vary from country to country. If you are visiting from outside these territories, check the law where you live.',
  comoLoCalculamos: 'How we determine this',
  datos: 'Details',
  temas: 'Subjects',
  fuente: 'Source',
  libroDeGutenberg: (id) => `Project Gutenberg eBook #${id}`,

  tituloLector: (obra) => `${obra} — Read on La Barraca`,
  descripcionLector: (obra, autor) => `Full text of ${obra}, by ${autor}.`,
  ajustes: 'Reading settings',
  ajustesCorto: 'Settings',
  letra: 'Text',
  letraMenor: 'Smaller text',
  letraMayor: 'Larger text',
  fuenteLetra: 'Font',
  nombresFuentes: { atkinson: 'Atkinson', literata: 'Literata', 'source-serif': 'Source Serif', opendyslexic: 'OpenDyslexic' },
  entreLineas: 'Line spacing',
  entreLetras: 'Letter spacing',
  nombresLineas: { compacto: 'Tight', normal: 'Normal', amplio: 'Relaxed' },
  nombresEspacios: { compacto: 'Tight', normal: 'Normal', amplio: 'Wide' },
  porcentaje: (numero) => `${numero}%`,
  modoLectura: 'Layout',
  nombresModos: { paginas: 'Pages', desplazar: 'Scroll' },
  tema: 'Colours',
  nombresTemas: { crema: 'Cream', blanco: 'White', sepia: 'Sepia', oscuro: 'Dark', negro: 'Black' },
  pagina: 'Page',
  irAPagina: 'Current page. Enter a number to jump to it',
  // Bookmarks and music
  marcas: 'Bookmarks',
  marcarPagina: 'Bookmark this page',
  quitarMarcaPagina: 'Remove the bookmark from this page',
  sinMarcas: 'You haven’t bookmarked any pages in this book yet.',
  quitarMarca: 'Remove bookmark',
  paginaCorta: 'p.',
  musica: 'Music',
  sinMusica: 'None',
  gymnopedie: 'Satie, Gymnopédie No. 1',
  nocturnoOp9: 'Chopin, Nocturne Op. 9 No. 2',
  nocturnoOp72: 'Chopin, Nocturne Op. 72 No. 1',
  pararMusica: 'Stop the music',
  musicaFondo: 'Background music',
  subrayar: 'Highlight',
  palabra: 'Word',
  frase: 'Sentence',
  parrafo: 'Paragraph',
  quitarSubrayado: 'Remove highlight',
  subrayados: 'Highlights',
  paginaMarcada: 'Bookmarked page',
  cuaderno: 'My notebook',
  verCuaderno: 'Go to my notebook',
  descripcionCuaderno: 'The passages you have highlighted and the pages you have bookmarked on La Barraca.',
  introCuaderno: 'Here are the passages you have highlighted and the pages you have bookmarked, grouped by book. Select any of them to go back to that point.',
  privacidadCuaderno: 'They are saved only in this browser, with no account. That means they don’t carry over to other devices and are lost if you clear your browsing data.',
  cuadernoVacio: 'Nothing here yet. To highlight a passage, select it while reading and choose ‘Highlight’. To bookmark a page, tap the ribbon at the top.',
  cuadernoSinJs: 'The notebook needs JavaScript, because it is saved in your browser.',
  copiarCuaderno: 'Copy all',
  copiado: 'Copied',
  volumen: 'Volume',
  dePaginas: 'of',
  indice: 'Contents',
  capitulo: (numero) => `Chapter ${numero}`,
  procedencia: 'Text from',
  tomo: (numero) => `volume ${numero}`,
  traduccionDe: (nombre) => (nombre ? `Translated by ${nombre}` : 'Anonymous translation'),
  traduccionIncompleta: 'It leaves out some passages of the original.',
  derechosTraduccion: (nombre) => `${nombre ? `Translated by ${nombre}` : 'Anonymous translation'}. This translation is in the public domain in the European Union, Spain and the United States.`,
  volverALaFicha: 'Back to summary',
  volverCorto: 'Summary',

  contacto: 'Contact',
  descripcionContacto: 'Who makes La Barraca and how to get in touch.',
  textoContacto: (raiz) => `<h1>Contact</h1>
<figure class="retrato"><span>Yaisa Sanz</span><img src="${raiz}yaisa.jpg" alt="Photo of Yaisa Sanz" width="1000" height="1000"><span>La Barraca</span></figure>
<p>Literature led me to study Translation and Interpreting, and I spent almost twelve years managing translation and localisation projects, working side by side with linguists and coordinating with different departments. I also love video games, and that is where my interest in IT comes from.</p>
<p>La Barraca is my personal project. It brings together books, languages and code.</p>
<p>If you would like to get in touch or discuss working together, message me on LinkedIn. The code is on GitHub, where you can also let me know if you spot a mistake.</p>
${ENLACES}`,

  descripcionAcerca: 'Where the texts on La Barraca come from and how their copyright status is determined.',
  acerca: (raiz) => `<h1>About the project</h1>
<h2>Why the name</h2>
<p>The name is a tribute to the Spanish poet and playwright Federico García Lorca and to La Barraca, the student theatre company he directed with Eduardo Ugarte during the Second Spanish Republic. From 1932, its students toured Spain performing Cervantes, Lope de Vega and Calderón in town squares, for people who had little access to theatre.</p>
<p>This site shares that idea: classics within everyone’s reach.</p>
<h2>How it came about</h2>
<p>La Barraca is a personal project. It grew out of my passion for literature and my drive to keep learning about web development and artificial intelligence, which I relied on to help build it.</p>
<p>Some of the works I have chosen thrilled me the first time I read them. Others I have always wanted to read but have not yet had the chance to.</p>
<h2 id="textos">Where the texts come from</h2>
<p>The texts come from <a href="https://www.gutenberg.org/">Project Gutenberg</a>, and some works and translations from <a href="https://wikisource.org/">Wikisource</a>. They are prepared by volunteers. Here they are laid out for comfortable reading, without illustration captions or material added by later hands, such as introductions, prefaces by other people, indexes and editors’ notes. Some appendices are left out too. I do not change the words of the author or the translator. I only correct clear misprints, or those the edition itself acknowledges, and the corrections can be seen <a href="${REPOSITORIO}/blob/main/colecciones/recortes.json">on GitHub</a>. Spelling follows the source edition: some keep the old spelling and others modernise it. In <cite>La Celestina</cite> alone, I distinguish u and v to make it easier to read. The site is not affiliated with Project Gutenberg or Wikisource.</p>
<h2 id="derechos">How copyright status is determined</h2>
<p>Only works that, by my calculations, are in the public domain in all three of these territories are published here:</p>
<ul>
<li><strong>European Union:</strong> from 1 January of the year after the 70th anniversary of the author’s death.</li>
<li><strong>Spain:</strong> the same, unless the author died before 7 December 1987. In that case the term is 80 years.</li>
<li><strong>United States:</strong> counted from publication rather than from the author’s death. Works published before ${ANIO_EEUU} are free, and another year is added every 1 January. Some American works from 1931 to 1963 are free too, because nobody renewed their copyright. The <a href="${OFICINA_EEUU}">US Copyright Office</a> explains how this works.</li>
</ul>
<p>When a work has several authors, the term runs from the death of the last surviving author. Translators hold rights too. A translation is only published when the same period has elapsed since the translator’s death. If it is not known who wrote or translated a text, or when they died, it is only published if it came out before 1860. These are historical, human-made translations, and some take liberties with the original.</p>
<p>The <a href="${REPOSITORIO}/blob/main/docs/derechos.md">rights register</a> lists every book and translation, with the dates used and where they come from. It is in Spanish.</p>
<p>Copyright terms vary from country to country. This information is for guidance only and is not legal advice.</p>
<h2>Covers, summaries and music</h2>
<p>The covers are original and generated with code. The summaries are written with AI assistance and reviewed by me. The typefaces are free, under the SIL Open Font License: <a href="${raiz}fuentes/licencia-cinzel.txt">Cinzel</a> for headings and <a href="${raiz}fuentes/licencia-atkinson.txt">Atkinson Hyperlegible</a>, by the Braille Institute, for everything else. Books can also be read in <a href="${raiz}fuentes/licencia-literata.txt">Literata</a>, <a href="${raiz}fuentes/licencia-source-serif.txt">Source Serif</a> and <a href="${raiz}fuentes/licencia-opendyslexic.txt">OpenDyslexic</a>, a typeface designed for readers with dyslexia.</p>
<p>On any page you can play background music with the note at the top, choosing between Erik Satie’s <a href="https://commons.wikimedia.org/wiki/File:Erik_Satie_-_gymnopedies_-_la_1_ere._lent_et_douloureux.ogg"><i>Gymnopédie No. 1</i></a>, performed by Robin Alciatore, and two Chopin nocturnes, <a href="https://commons.wikimedia.org/wiki/File:Chopin_Nocturne_No._2_in_E_Flat_Major,_Op._9.ogg">Op. 9 No. 2</a>, performed by Peter Johnston, and <a href="https://commons.wikimedia.org/wiki/File:Chopin_-_Nocturne_No._19_in_E_minor,_Op._72_No._1_(Luke_Faulkner).flac">Op. 72 No. 1</a>, performed by Luke Faulkner. The recordings are by <a href="https://musopen.org/">Musopen</a>, which released them into the public domain, and come from Wikimedia Commons. Many thanks to Musopen for sharing them.</p>
<h2>Privacy</h2>
<p>This site uses no cookies, ads or analytics. Night mode, your language, your reading settings, and the book you are reading and your place in it are stored only in your browser. If you clear your browsing data, they are lost.</p>
<h2>Page numbers</h2>
<p>If you read in pages, the numbers depend on your screen and text size. If you scroll, they are the same on every device.</p>
<h2>Acknowledgements</h2>
<p>Many thanks to <a href="${REVISOR.enlace}">${REVISOR.nombre}</a> for reviewing the English version of this website.</p>
<h2>Found a mistake?</h2>
<p>If you spot an error or think a work should not be here, <a href="${REPOSITORIO}/issues">let me know on GitHub</a>.</p>`,
};

module.exports = { es, en };
