// Comportamiento de la web. Sin este archivo, todo se puede leer igual:
// solo se pierden el buscador, los ajustes y el recordar por dónde ibas.
// Lo que se guarda se queda en el navegador de cada persona; no se envía nada.

(function () {
  'use strict';

  // --- Guardar datos: puede fallar (p. ej. si está bloqueado), y no pasa nada ---
  function leer(clave) {
    try {
      return localStorage.getItem('barraca-' + clave);
    } catch {
      return null;
    }
  }
  function guardar(clave, valor) {
    try {
      localStorage.setItem('barraca-' + clave, valor);
    } catch {
      // Sin almacenamiento, los ajustes duran lo que dure la página
    }
  }

  function borrar(clave) {
    try {
      localStorage.removeItem('barraca-' + clave);
    } catch {
      // Si no se puede guardar, tampoco hay nada que borrar
    }
  }

  const $ = (selector) => document.querySelector(selector);

  // --- Idioma de la web: al entrar por el inicio se abre en el último elegido (ver web.js) ---
  const otroIdioma = $('.idioma a');
  otroIdioma.addEventListener('click', () => guardar('web', otroIdioma.lang));

  // --- Modo noche. Es el mismo ajuste que el tema del lector: al quitarlo, vuelve el de antes ---
  const esDeNoche = (tema) => tema === 'oscuro' || tema === 'negro';
  const botonNoche = $('.noche');
  if (botonNoche) {
    const pintar = () => {
      const noche = esDeNoche(leer('tema'));
      if (noche) document.documentElement.dataset.tema = 'oscuro';
      else delete document.documentElement.dataset.tema;
      botonNoche.setAttribute('aria-pressed', String(noche));
    };
    botonNoche.hidden = false;
    botonNoche.addEventListener('click', () => {
      const tema = leer('tema') || 'crema';
      const noche = !esDeNoche(tema);
      guardar(noche ? 'tema-dia' : 'tema-noche', tema);
      guardar('tema', leer(noche ? 'tema-noche' : 'tema-dia') || (noche ? 'oscuro' : 'crema'));
      pintar();
    });
    pintar();
    // Al volver atrás, el navegador puede enseñar la página tal como estaba: la ponemos al día
    const leyendo = leer('leyendo');
    window.addEventListener('pageshow', ({ persisted }) => {
      if (!persisted) return;
      if (leer('leyendo') === leyendo) pintar();
      else location.reload();
    });
  }

  // --- Música de fondo, en todas las páginas ---
  // Se descarga solo si se pide. Sigue sonando al cambiar de página mientras dure la visita
  // (en esta pestaña); en otra visita no empieza sola. Si el navegador no deja que arranque
  // sin tocar nada, la negra sale tachada y basta con pulsarla
  const botonMusica = $('#boton-musica');
  const selectorMusica = $('#musica'); // en los ajustes del lector
  const pieza = new Audio();
  pieza.preload = 'none';
  let fundido = null;
  const sesion = (clave, valor) => {
    try {
      if (valor === undefined) return sessionStorage.getItem('barraca-' + clave);
      if (valor === null) sessionStorage.removeItem('barraca-' + clave);
      else sessionStorage.setItem('barraca-' + clave, valor);
    } catch {
      // Sin almacenamiento, la música dura lo que dure la página
    }
    return null;
  };
  /** Sube o baja el volumen poco a poco; al llegar a cero, se para. */
  function fundir(hasta, segundos) {
    clearInterval(fundido);
    const paso = (hasta - pieza.volume) / (segundos * 20);
    fundido = setInterval(() => {
      const volumen = pieza.volume + paso;
      if ((paso > 0 && volumen >= hasta) || (paso <= 0 && volumen <= hasta)) {
        clearInterval(fundido);
        pieza.volume = hasta;
        if (hasta === 0) pieza.pause();
      } else pieza.volume = volumen;
    }, 50);
  }
  const menuMusica = $('#menu-musica');
  /** Marca la pieza que suena (o ninguna) en la negra, en su menú y en los ajustes del lector. */
  function pintarMusica(archivo) {
    botonMusica.classList.toggle('sonando', Boolean(archivo));
    for (const opcion of menuMusica.querySelectorAll('[data-archivo]')) {
      if (opcion.dataset.archivo) opcion.setAttribute('aria-pressed', String(opcion.dataset.archivo === archivo));
      else opcion.hidden = !archivo; // «Parar la música», solo si suena algo
    }
    if (selectorMusica) selectorMusica.value = archivo;
  }
  // La pieza elegida se repite hasta que se cambia o se para
  const piezas = JSON.parse(botonMusica?.dataset.piezas || '[]');
  let actual = piezas[0];
  // Volumen a gusto del lector, de 0,05 a 1, sobre el de cada pieza. Se recuerda en este navegador
  const volumenGuardado = leer('volumen');
  let gusto = volumenGuardado === null ? 1 : Number(volumenGuardado) || 1;
  /**
   * Pone una pieza desde el segundo indicado (o desde donde empieza la música) y la hace sonar,
   * subiendo el volumen en "entrada" segundos.
   */
  function tocar(archivo, segundo = 0, entrada = 0.6) {
    sesion('musica', archivo || null);
    if (!archivo) {
      pintarMusica('');
      return fundir(0, 0.8);
    }
    actual = piezas.find((otra) => otra.archivo === archivo) ?? piezas[0];
    if (!pieza.src.endsWith(actual.archivo)) pieza.src = actual.archivo;
    pieza.currentTime = Math.max(segundo, actual.desde);
    pieza.volume = 0;
    pieza
      .play()
      .then(() => {
        pintarMusica(actual.archivo);
        fundir(actual.volumen * gusto, entrada);
      })
      .catch(() => pintarMusica(''));
  }
  const repetir = () => {
    pieza.currentTime = actual.desde;
    pieza.play().catch(() => pintarMusica(''));
  };
  pieza.addEventListener('timeupdate', () => {
    if (pieza.currentTime >= actual.hasta && !pieza.paused) repetir();
  });
  pieza.addEventListener('ended', repetir);
  if (botonMusica) {
    botonMusica.hidden = false;
    const abrirMenu = (abierto) => {
      menuMusica.hidden = !abierto;
      botonMusica.setAttribute('aria-expanded', String(abierto));
    };
    botonMusica.addEventListener('click', () => abrirMenu(menuMusica.hidden));
    menuMusica.addEventListener('click', (evento) => {
      const opcion = evento.target.closest('[data-archivo]');
      if (!opcion) return;
      tocar(opcion.dataset.archivo);
      abrirMenu(false);
    });
    // Se cierra al tocar fuera o con Escape
    document.addEventListener('click', (evento) => {
      if (!menuMusica.hidden && !evento.target.closest('.musica')) abrirMenu(false);
    });
    document.addEventListener('keydown', (evento) => {
      if (evento.key === 'Escape' && !menuMusica.hidden) {
        abrirMenu(false);
        botonMusica.focus();
      }
    });
    if (selectorMusica) {
      selectorMusica.parentElement.hidden = false;
      selectorMusica.addEventListener('change', () => tocar(selectorMusica.value));
    }
    // En el iPhone y el iPad el volumen solo lo cambian los botones del aparato: allí no se ofrece
    const volumen = $('#volumen-musica');
    const prueba = new Audio();
    prueba.volume = 0.5;
    if (prueba.volume === 0.5) {
      volumen.parentElement.hidden = false;
      volumen.value = gusto;
      volumen.addEventListener('input', () => {
        gusto = Number(volumen.value);
        guardar('volumen', gusto);
        if (!pieza.paused) {
          clearInterval(fundido);
          pieza.volume = actual.volumen * gusto;
        }
      });
    }
    pintarMusica('');
    // Al irse de la página, se apunta por dónde iba para seguir en la siguiente
    window.addEventListener('pagehide', () => sesion('musica-segundo', pieza.paused ? null : pieza.currentTime.toFixed(1)));
    const sonaba = sesion('musica');
    // Casi sin fundido, para que el corte entre una página y otra se note lo menos posible
    if (sonaba) tocar(sonaba, Number(sesion('musica-segundo')) || 0, 0.15);
  }

  // --- Inicio: si hay un libro a medias, el apartado destacado lo propone para seguir ---
  const destacado = $('.destacado');
  if (destacado) {
    let leyendo = null;
    try {
      leyendo = JSON.parse(leer('leyendo'));
    } catch {
      // Dato estropeado: como si no hubiera ninguno
    }
    const [obra, idioma] = String(leyendo?.libro).split('-'); // "43" o "43-es"
    const tarjeta = $(`.obras > li[data-obra="${obra}"]`);
    if (tarjeta && (!idioma || tarjeta.dataset.traducciones.split(' ').includes(idioma))) {
      const ficha = tarjeta.querySelector('a').getAttribute('href');
      const punto = leer('punto-' + leyendo.libro);
      // De la ficha al lector: "/obras/43-…" → "/leer/43-…", o "/leer/43-…-es" en una traducción
      const lector = ficha.replace('obras/', 'leer/') + (idioma ? '-' + idioma : '') + (punto ? '#' + punto : '');
      const porcentaje = Math.min(100, Math.max(1, Math.round((leyendo.pagina / leyendo.total) * 100)));
      const titulo = destacado.querySelector('.titulo a');
      destacado.querySelector('.etiqueta').textContent = destacado.dataset.seguir;
      destacado.querySelector('.portada').replaceChildren(tarjeta.querySelector('.tapa').cloneNode(true));
      destacado.querySelector('.portada img').loading = 'eager';
      titulo.textContent = tarjeta.querySelector('.titulo').textContent;
      titulo.lang = tarjeta.querySelector('.titulo').lang;
      titulo.href = ficha;
      destacado.querySelector('.autor').textContent = tarjeta.querySelector('.autor').textContent;
      destacado.querySelector('.resumen-corto').hidden = true;
      destacado.querySelector('.progreso').hidden = false;
      destacado.querySelector('.barra-progreso > span').style.width = porcentaje + '%';
      destacado.querySelector('.texto-progreso').textContent = destacado.dataset.progreso.replace('{porcentaje}', porcentaje);
      const [principal, secundario] = destacado.querySelectorAll('.acciones a');
      principal.textContent = destacado.dataset.retomar;
      principal.href = destacado.querySelector('.portada').href = lector;
      secundario.href = ficha;
    }
    destacado.classList.add('listo');
  }

  // --- Inicio: buscador y filtros por temática, género e idioma ---
  const filtros = $('.filtros');
  if (filtros) {
    const buscador = $('#buscar');
    const tematica = $('#tematica');
    const genero = $('#genero');
    const idioma = $('#idioma');
    const obras = [...document.querySelectorAll('.obras > li')];
    // "Pickman's" y "pickmans" deben encontrar lo mismo: sin tildes ni signos
    const simplificar = (texto) =>
      texto.normalize('NFD').replace(/[^\p{L}\p{N}\s]/gu, '').toLowerCase().trim();

    const filtrar = () => {
      const palabras = simplificar(buscador.value).split(/\s+/);
      const codigo = idioma.selectedOptions[0].dataset.codigo; // "de"; sin filtro, nada
      let visibles = 0;
      for (const obra of obras) {
        const texto = simplificar(obra.dataset.texto);
        const coincide =
          palabras.every((palabra) => texto.includes(palabra)) &&
          (!tematica.value || obra.dataset.tematicas.split('|').includes(tematica.value)) &&
          (!genero.value || obra.dataset.genero === genero.value) &&
          (!idioma.value || obra.dataset.idiomas.split('|').includes(idioma.value));
        obra.hidden = !coincide;
        if (!coincide) continue;
        visibles++;
        // La ficha se abre en el idioma filtrado
        const { ficha, traducciones } = obra.dataset;
        obra.firstElementChild.href = ficha + (codigo && traducciones ? '?idioma=' + codigo : '');
      }
      // Con todas a la vista, la primera sale en grande; al filtrar, todas iguales
      $('.obras').classList.toggle('filtradas', visibles < obras.length);
      // El aviso viene en la página, en el idioma de cada una
      $('.aviso-filtros').textContent = visibles === 0 ? filtros.dataset.ninguna : '';
      $('.quitar-filtros').hidden = visibles > 0;
    };
    for (const { dataset, firstElementChild } of obras) dataset.ficha = firstElementChild.getAttribute('href');
    filtros.hidden = false;
    $('.quitar-filtros button').addEventListener('click', () => {
      filtros.reset();
      filtrar();
      buscador.focus();
    });
    filtros.addEventListener('input', filtrar);
    filtros.addEventListener('submit', (evento) => evento.preventDefault());
    filtrar();
  }

  // --- Ficha: si la obra está empezada, el botón lleva a ese punto ---
  const botonLeer = $('[data-leer]');
  if (botonLeer) {
    const textoLeer = botonLeer.textContent;
    const prepararBoton = (libro, enlace) => {
      const punto = leer('punto-' + libro);
      botonLeer.textContent = punto ? botonLeer.dataset.seguir : textoLeer;
      botonLeer.href = enlace + (punto ? '#' + punto : '');
    };

    // Cada idioma tiene su propio punto, su título, su resumen y su aviso de prejuicios. Se propone el que se ha
    // filtrado en el inicio (viene en la dirección); si no, el último elegido, y si tampoco, el
    // de la web. Si no está en ninguno de ellos, el original
    const selector = $('.elegir-idioma');
    if (selector) {
      const elegir = () => {
        const { libro, enlace } = selector.selectedOptions[0].dataset;
        prepararBoton(libro, enlace);
        for (const texto of document.querySelectorAll('.ficha h1, .resumen, .prejuicios')) texto.hidden = texto.lang !== selector.value;
        for (const duracion of document.querySelectorAll('.duracion [data-codigo]')) duracion.hidden = duracion.dataset.codigo !== selector.value;
      };
      const clave = 'idioma-' + botonLeer.dataset.leer;
      const filtrado = new URLSearchParams(location.search).get('idioma');
      const propuesto = [filtrado, leer(clave), document.documentElement.lang].find((codigo) => [...selector.options].some(({ value }) => value === codigo));
      if (propuesto) selector.value = propuesto;
      otroIdioma.href += location.search; // al cambiar el idioma de la web, sigue el mismo
      selector.parentElement.hidden = false; // con su etiqueta, «Leer en»
      selector.addEventListener('change', () => {
        guardar(clave, selector.value);
        // Lo elegido a mano manda sobre el filtro, también al volver a esta página
        otroIdioma.search = '';
        if (filtrado) history.replaceState(null, '', location.pathname);
        elegir();
      });
      elegir();
    } else {
      prepararBoton(botonLeer.dataset.leer, botonLeer.getAttribute('href'));
    }
  }

  // --- Mi cuaderno: los subrayados y las marcas de todos los libros, guardados en este navegador ---
  const librosCuaderno = $('#libros-cuaderno');
  if (librosCuaderno) {
    const textos = librosCuaderno.dataset;
    const leerLista = (clave) => {
      try {
        return JSON.parse(leer(clave) || '[]');
      } catch {
        return [];
      }
    };
    const [abre, cierra] = document.documentElement.lang === 'es' ? ['«', '»'] : ['“', '”'];
    const enOrden = (a, b) => Number(a.p.slice(2)) - Number(b.p.slice(2)) || (a.desde ?? a.parte) - (b.desde ?? b.parte);
    /** Los libros con algo subrayado o marcado, del último que se tocó al primero. */
    function librosGuardados() {
      let claves = [];
      try {
        claves = Object.keys(localStorage).filter((clave) => clave.startsWith('barraca-libro-'));
      } catch {
        // Sin almacenamiento no hay cuaderno
      }
      return claves
        .map((clave) => {
          const idLibro = clave.slice('barraca-libro-'.length);
          const libro = leerLista('libro-' + idLibro);
          return { ...libro, idLibro, subrayados: leerLista('subrayados-' + idLibro).sort(enOrden), marcas: leerLista('marcas-' + idLibro).sort(enOrden) };
        })
        .filter((libro) => libro.enlace && (libro.subrayados.length || libro.marcas.length))
        .sort((a, b) => (b.cuando || 0) - (a.cuando || 0));
    }
    const crear = (etiqueta, propiedades = {}, ...hijos) => {
      const elemento = Object.assign(document.createElement(etiqueta), propiedades);
      elemento.append(...hijos);
      return elemento;
    };
    /** Una lista de citas: cada una lleva a su sitio del libro y se puede quitar. */
    function listaDe(libro, tipo, quitar) {
      return crear(
        'ul',
        { className: 'citas' },
        ...libro[tipo].map((elemento) => {
          const cita = tipo === 'subrayados' ? abre + elemento.texto + cierra : elemento.cita || textos.paginaMarcada;
          const boton = crear('button', { type: 'button', className: 'quitar', textContent: '×', title: quitar });
          boton.setAttribute('aria-label', quitar);
          boton.addEventListener('click', () => {
            const quedan = libro[tipo].filter((otro) => otro !== elemento);
            if (quedan.length) guardar(`${tipo}-${libro.idLibro}`, JSON.stringify(quedan));
            else borrar(`${tipo}-${libro.idLibro}`);
            pintarCuaderno();
          });
          return crear('li', {}, crear('a', { href: `${libro.enlace}#${elemento.p}`, lang: libro.idioma, textContent: cita }), boton);
        })
      );
    }
    function pintarCuaderno() {
      const libros = librosGuardados();
      librosCuaderno.replaceChildren(
        ...libros.map((libro) =>
          crear(
            'section',
            { className: 'libro-cuaderno' },
            crear('h2', { lang: libro.idioma }, crear('a', { href: libro.enlace, textContent: libro.titulo })),
            crear('p', { className: 'autor', textContent: libro.autor }),
            ...(libro.subrayados.length ? [crear('h3', { textContent: textos.subrayados }), listaDe(libro, 'subrayados', textos.quitarSubrayado)] : []),
            ...(libro.marcas.length ? [crear('h3', { textContent: textos.marcas }), listaDe(libro, 'marcas', textos.quitarMarca)] : [])
          )
        )
      );
      $('.cuaderno .vacio').hidden = libros.length > 0;
      $('#copiar-cuaderno').hidden = libros.length === 0;
    }
    pintarCuaderno();
    // Todo en texto, para pegarlo en las notas o enviárselo
    const copiar = $('#copiar-cuaderno');
    copiar.addEventListener('click', async () => {
      const texto = librosGuardados()
        .map((libro) =>
          [
            `${libro.titulo}${libro.autor ? ' — ' + libro.autor : ''}`,
            ...libro.subrayados.map((subrayado) => abre + subrayado.texto + cierra),
            ...(libro.marcas.length ? ['', textos.marcas + ':', ...libro.marcas.map((marca) => '· ' + (marca.cita || textos.paginaMarcada))] : []),
          ].join('\n')
        )
        .join('\n\n');
      try {
        await navigator.clipboard.writeText(texto);
        const antes = copiar.textContent;
        copiar.textContent = copiar.dataset.copiado;
        setTimeout(() => (copiar.textContent = antes), 2000);
      } catch {
        // Sin permiso para copiar, no pasa nada
      }
    });
  }

  // --- Lector ---
  const lectura = $('.lectura');
  if (!lectura) return;
  const raiz = document.documentElement;
  const id = lectura.dataset.obra; // "43" en el idioma original y "43-es" en una traducción
  guardar('idioma-' + id.split('-')[0], $('article').lang);

  const botonAjustes = $('#abrir-ajustes');
  const ajustes = $('#ajustes');
  botonAjustes.hidden = false;
  botonAjustes.addEventListener('click', () => {
    ajustes.hidden = !ajustes.hidden;
    botonAjustes.setAttribute('aria-expanded', String(!ajustes.hidden));
  });

  // Tema
  const temaActual = raiz.dataset.tema || 'crema';
  for (const opcion of document.querySelectorAll('[name="tema"]')) {
    opcion.checked = opcion.value === temaActual;
    opcion.addEventListener('change', () => {
      raiz.dataset.tema = opcion.value;
      guardar('tema', opcion.value);
    });
  }

  const enPaginas = () => raiz.dataset.modo === 'paginas';

  // Primer párrafo que se ve: debajo de la barra o, en páginas, en la pantalla actual
  const parrafos = [...lectura.querySelectorAll('article [id^="p-"]')];
  function parrafoActual() {
    const limite = enPaginas() ? 1 : $('.barra').getBoundingClientRect().bottom + 4;
    const lado = enPaginas() ? 'right' : 'bottom';
    // Búsqueda binaria: en las obras largas hay cientos de párrafos
    let desde = 0;
    let hasta = parrafos.length - 1;
    while (desde < hasta) {
      const medio = (desde + hasta) >> 1;
      if (parrafos[medio].getBoundingClientRect()[lado] > limite) hasta = medio;
      else desde = medio + 1;
    }
    return parrafos[desde];
  }

  // Parte del párrafo que ya se ha leído, de 0 a 1
  function parteLeida(parrafo) {
    let leido;
    if (enPaginas()) {
      // Un párrafo repartido en varias pantallas tiene un trozo en cada una
      const trozos = [...parrafo.getClientRects()];
      const altura = (lista) => lista.reduce((suma, { height }) => suma + height, 0);
      leido = altura(trozos.filter(({ right }) => right <= 1)) / altura(trozos);
    } else {
      const { top, height } = parrafo.getBoundingClientRect();
      leido = ($('.barra').getBoundingClientRect().bottom + 12 - top) / height;
    }
    return Math.min(1, Math.max(0, leido || 0));
  }

  // Estado del lector en páginas (las funciones están al final)
  const texto = $('.texto');
  const marcas = document.createElement('div');
  marcas.className = 'marcas';
  marcas.setAttribute('aria-hidden', 'true');
  const sinMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)');
  let listo = false; // hasta preparar todo lo demás no se reparte el texto
  let pantallas = 1; // cuántas ocupa el libro
  let ancho = 1; // el de cada pantalla
  let paso = 1; // de una pantalla a la siguiente: el ancho y la franja que las separa
  const FRANJA = 16;
  // En el ordenador, si caben, cada pantalla son dos páginas abiertas como un libro
  const conRaton = window.matchMedia('(hover: hover) and (pointer: fine)');
  let hojas = 1; // páginas por pantalla
  let paginasEnTotal = 1;
  let punto = null; // { parrafo, parte }: lo que se está leyendo, para volver tras un cambio
  let asentada = 0; // pantalla a la que corresponde ese punto
  let objetivo = null; // pantalla a la que vamos, mientras dura el movimiento

  // Números de página. En páginas, cada pantalla es una, y el total depende del aparato
  // y de la letra. Al desplazarse no hay pantallas: cada página son 1500 letras
  const LETRAS_POR_PAGINA = 1500;
  const inicios = []; // letras que hay antes de cada párrafo
  const posiciones = new Map(parrafos.map((parrafo, i) => [parrafo, i])); // más rápido que buscarlo en la lista
  let letras = 0;
  for (const parrafo of parrafos) {
    inicios.push(letras);
    letras += parrafo.textContent.length;
  }
  const totalPaginas = () => (enPaginas() ? paginasEnTotal : Math.max(1, Math.ceil(letras / LETRAS_POR_PAGINA)));
  const casilla = $('#pagina');
  const numero = document.createElement('p'); // en páginas, se ve cuando las barras están escondidas
  numero.className = 'numero';
  numero.setAttribute('aria-hidden', 'true');
  document.body.append(numero);

  function paginaActual() {
    if (enPaginas()) return pantalla() * hojas + 1;
    if (raiz.scrollHeight - window.innerHeight - window.scrollY < 2) return totalPaginas();
    const parrafo = parrafoActual();
    // Si el párrafo está a medias, contamos solo la parte ya leída
    const posicion = inicios[posiciones.get(parrafo)] + parteLeida(parrafo) * parrafo.textContent.length;
    return Math.min(totalPaginas(), Math.floor(posicion / LETRAS_POR_PAGINA) + 1);
  }
  function textoNumero(pagina = paginaActual()) {
    const ultima = Math.min(totalPaginas(), pagina + hojas - 1);
    return pagina + (enPaginas() && ultima > pagina ? '–' + ultima : '') + ' / ' + totalPaginas();
  }
  // Solo se toca el texto si cambia: cada cambio obliga al navegador a volver a medir la página
  const poner = (elemento, texto) => elemento.textContent !== String(texto) && (elemento.textContent = texto);
  function mostrarPagina() {
    if (!parrafos.length) return;
    const pagina = paginaActual();
    poner($('#total-paginas'), totalPaginas());
    poner(numero, textoNumero(pagina));
    // Mientras se escribe en la casilla, no la cambiamos
    if (document.activeElement !== casilla && casilla.value !== String(pagina)) casilla.value = pagina;
    marcarSiHay();
  }
  function irAPagina(pagina) {
    if (enPaginas()) return irAPantalla(Math.floor((pagina - 1) / hojas));
    const destino = (pagina - 1) * LETRAS_POR_PAGINA;
    let i = inicios.length - 1;
    while (inicios[i] > destino) i--;
    const parte = (destino - inicios[i]) / parrafos[i].textContent.length;
    const { top, height } = parrafos[i].getBoundingClientRect();
    const barra = $('.barra').getBoundingClientRect().height;
    window.scrollTo({ top: pagina === 1 ? 0 : window.scrollY + top + parte * height - barra - 10, behavior: 'instant' });
  }
  if (parrafos.length) {
    const formulario = $('.paginas');
    formulario.hidden = false;
    casilla.addEventListener('focus', () => casilla.select());
    casilla.addEventListener('blur', mostrarPagina);
    const irALaEscrita = () => {
      const pagina = Math.round(Number(casilla.value));
      if (pagina > 0) irAPagina(Math.min(pagina, totalPaginas()));
    };
    // El teclado numérico del iPhone no tiene Intro: basta con salir de la casilla
    casilla.addEventListener('change', irALaEscrita);
    formulario.addEventListener('submit', (evento) => {
      evento.preventDefault();
      irALaEscrita();
      casilla.blur(); // en el móvil, cierra el teclado
      if (enPaginas()) esconderBarras(true); // para que no tapen la primera línea
      mostrarPagina();
    });

    // Si el teclado del móvil tapa el pie, lo subimos mientras se escribe
    const vista = window.visualViewport;
    const subirPie = () => {
      const tapado = document.activeElement === casilla ? window.innerHeight - vista.height - vista.offsetTop : 0;
      const mover = tapado > 1 ? 'translateY(-' + tapado + 'px)' : '';
      if ($('.pie-lector').style.transform !== mover) $('.pie-lector').style.transform = mover;
    };
    if (vista) {
      vista.addEventListener('resize', subirPie);
      vista.addEventListener('scroll', subirPie);
      casilla.addEventListener('blur', subirPie);
    }
  }

  // --- Marcapáginas ---
  // Cada marca es un punto del libro, como el de lectura: { p: id del párrafo, parte: de 0 a 1 }.
  // Se guardan en este navegador, una lista por edición
  const panelMarcas = $('#panel-marcas');
  const botonMarcas = $('#abrir-marcas');
  const botonMarcar = $('#marcar');
  const listaMarcas = $('.lista-marcas');
  let marcasLibro = [];
  try {
    marcasLibro = JSON.parse(leer('marcas-' + id) || '[]').filter((marca) => document.getElementById(marca.p));
  } catch {
    // Si lo guardado está roto, se empieza sin marcas
  }
  /** Dónde cae una marca: la pantalla en páginas; al desplazarse, la altura en la ventana. */
  function lugarDe(marca) {
    const parrafo = document.getElementById(marca.p);
    if (enPaginas()) return pantallaDe(parrafo, marca.parte);
    const { top, height } = parrafo.getBoundingClientRect();
    return top + marca.parte * height;
  }
  /** Las marcas que caen en lo que se ve ahora. */
  function marcasAqui() {
    if (enPaginas()) return marcasLibro.filter((marca) => lugarDe(marca) === pantalla());
    const arriba = $('.barra').getBoundingClientRect().bottom;
    const abajo = $('.pie-lector').getBoundingClientRect().top;
    return marcasLibro.filter((marca) => {
      const altura = lugarDe(marca);
      return altura >= arriba - 2 && altura < abajo;
    });
  }
  function paginaDe(marca) {
    const parrafo = document.getElementById(marca.p);
    if (enPaginas()) return lugarDe(marca) * hojas + 1;
    const posicion = inicios[posiciones.get(parrafo)] + marca.parte * parrafo.textContent.length;
    return Math.min(totalPaginas(), Math.floor(posicion / LETRAS_POR_PAGINA) + 1);
  }
  /** Las primeras palabras de la página marcada, para reconocerla en la lista. */
  function citaDe(marca) {
    const frase = document.getElementById(marca.p).textContent.replace(/\s+/g, ' ').trim();
    let desde = Math.floor(marca.parte * frase.length);
    if (desde > 0) desde = frase.indexOf(' ', desde) + 1; // sin cortar una palabra
    const resto = frase.slice(desde);
    return resto.length > 80 ? resto.slice(0, 80).replace(/\s\S*$/, '') + '…' : resto;
  }
  function guardarMarcas() {
    if (marcasLibro.length) guardar('marcas-' + id, JSON.stringify(marcasLibro));
    else borrar('marcas-' + id);
    apuntarLibro();
  }
  /** La cinta, naranja si lo que se ve tiene marca. */
  function marcarSiHay() {
    if (!botonMarcas) return;
    const hay = marcasAqui().length > 0;
    botonMarcas.classList.toggle('marcada', hay);
    botonMarcar.textContent = hay ? botonMarcar.dataset.quitar : botonMarcar.dataset.marcar;
  }
  function pintarMarcas() {
    // En el orden del libro
    marcasLibro.sort((a, b) => posiciones.get(document.getElementById(a.p)) - posiciones.get(document.getElementById(b.p)) || a.parte - b.parte);
    $('.sin-marcas').hidden = marcasLibro.length > 0;
    listaMarcas.replaceChildren(
      ...marcasLibro.map((marca) => {
        const fila = document.createElement('li');
        const ir = document.createElement('button');
        ir.type = 'button';
        ir.className = 'ir';
        const pagina = document.createElement('span');
        pagina.textContent = listaMarcas.dataset.pagina + ' ' + paginaDe(marca);
        ir.append(pagina, citaDe(marca));
        ir.addEventListener('click', () => irAMarca(marca));
        const quitar = document.createElement('button');
        quitar.type = 'button';
        quitar.className = 'quitar';
        quitar.textContent = '×';
        quitar.setAttribute('aria-label', listaMarcas.dataset.quitar);
        quitar.addEventListener('click', () => {
          marcasLibro = marcasLibro.filter((otra) => otra !== marca);
          guardarMarcas();
          pintarMarcas();
          marcarSiHay();
          (listaMarcas.querySelector('.ir') || botonMarcar).focus();
        });
        fila.append(ir, quitar);
        return fila;
      })
    );
  }
  function abrirMarcas(abrir) {
    panelMarcas.hidden = !abrir;
    botonMarcas.setAttribute('aria-expanded', String(abrir));
    if (abrir) pintarMarcas();
  }
  function irAMarca(marca) {
    const parrafo = document.getElementById(marca.p);
    abrirMarcas(false);
    if (enPaginas()) {
      punto = { parrafo, parte: marca.parte };
      asentada = pantallaDe(parrafo, marca.parte);
      irAPantalla(asentada);
      esconderBarras(true);
    } else desplazarAlPunto({ parrafo, parte: marca.parte });
    marcarSiHay();
  }
  if (parrafos.length) {
    // La cinta cuelga justo bajo la barra, que mide distinto según la pantalla; la lista sale sobre el pie
    const medirBarra = () => {
      raiz.style.setProperty('--alto-barra', $('.barra').offsetHeight + 'px');
      raiz.style.setProperty('--alto-pie', $('.pie-lector').offsetHeight + 'px');
    };
    medirBarra();
    window.addEventListener('resize', medirBarra);
    // En pantallas estrechas arriba taparía el final de los renglones: baja al pie, a la izquierda
    const estrecha = matchMedia('(max-width: 47.99rem)');
    const colocarCinta = () => (estrecha.matches ? $('.pie-fila').prepend(botonMarcas) : panelMarcas.before(botonMarcas));
    colocarCinta();
    estrecha.addEventListener('change', colocarCinta);
    botonMarcas.hidden = false;
    botonMarcas.addEventListener('click', () => abrirMarcas(panelMarcas.hidden));
    botonMarcar.addEventListener('click', () => {
      const aqui = marcasAqui();
      if (aqui.length) marcasLibro = marcasLibro.filter((marca) => !aqui.includes(marca));
      else {
        const parrafo = parrafoActual();
        const marca = { p: parrafo.id, parte: Number(parteLeida(parrafo).toFixed(5)) };
        marca.cita = citaDe(marca); // para reconocerla en «Mi cuaderno»
        marcasLibro.push(marca);
      }
      guardarMarcas();
      pintarMarcas();
      marcarSiHay();
    });
    document.addEventListener('keydown', (evento) => {
      if (evento.key === 'Escape' && !panelMarcas.hidden) {
        abrirMarcas(false);
        botonMarcas.focus();
      }
    });
  }

  // --- Subrayados ---
  // Cada uno es un trozo de un párrafo: { p: id del párrafo, desde, hasta (letras desde su principio),
  // texto }. Se guardan en este navegador, una lista por edición, y se reúnen en «Mi cuaderno»
  let subrayados = [];
  try {
    subrayados = JSON.parse(leer('subrayados-' + id) || '[]').filter((subrayado) => document.getElementById(subrayado.p));
  } catch {
    // Si lo guardado está roto, se empieza sin subrayados
  }
  /** Apunta el libro para el cuaderno: título, autor, dirección y cuándo se tocó por última vez. */
  function apuntarLibro() {
    const { titulo, autor, enlace } = lectura.dataset;
    guardar('libro-' + id, JSON.stringify({ titulo, autor, enlace, idioma: $('article').lang, cuando: Date.now() }));
  }
  function guardarSubrayados() {
    if (subrayados.length) guardar('subrayados-' + id, JSON.stringify(subrayados));
    else borrar('subrayados-' + id);
    apuntarLibro();
  }
  /** Letras desde el principio del párrafo hasta un punto de dentro. */
  function letrasHasta(parrafo, nodo, desplazamiento) {
    const rango = document.createRange();
    rango.setStart(parrafo, 0);
    rango.setEnd(nodo, desplazamiento);
    return rango.toString().length;
  }
  const claveDe = (subrayado) => `${subrayado.p}:${subrayado.desde}`;
  /** Envuelve en <mark> las letras de un subrayado, aunque crucen cursivas o llamadas a notas. */
  function pintarSubrayado(subrayado) {
    const parrafo = document.getElementById(subrayado.p);
    const recorrido = document.createTreeWalker(parrafo, NodeFilter.SHOW_TEXT);
    const trozos = [];
    let cuenta = 0;
    for (let nodo; (nodo = recorrido.nextNode()); cuenta += nodo.length) {
      if (cuenta + nodo.length > subrayado.desde && cuenta < subrayado.hasta) trozos.push([nodo, Math.max(0, subrayado.desde - cuenta), Math.min(nodo.length, subrayado.hasta - cuenta)]);
    }
    for (const [nodo, desde, hasta] of trozos) {
      const rango = document.createRange();
      rango.setStart(nodo, desde);
      rango.setEnd(nodo, hasta);
      const marca = document.createElement('mark');
      marca.className = 'subrayado';
      marca.dataset.subrayado = claveDe(subrayado);
      rango.surroundContents(marca);
    }
  }
  function despintarSubrayado(subrayado) {
    for (const marca of document.querySelectorAll(`mark[data-subrayado="${claveDe(subrayado)}"]`)) marca.replaceWith(...marca.childNodes);
    document.getElementById(subrayado.p).normalize();
  }
  /** Subraya un trozo; si toca otros subrayados del mismo párrafo, se juntan en uno. */
  function subrayar({ p, desde, hasta }) {
    const tocados = subrayados.filter((otro) => otro.p === p && otro.desde <= hasta && otro.hasta >= desde);
    for (const otro of tocados) despintarSubrayado(otro);
    desde = Math.min(desde, ...tocados.map((otro) => otro.desde));
    hasta = Math.max(hasta, ...tocados.map((otro) => otro.hasta));
    const nuevo = { p, desde, hasta, texto: document.getElementById(p).textContent.slice(desde, hasta).replace(/\s+/g, ' ').trim() };
    subrayados = subrayados.filter((otro) => !tocados.includes(otro)).concat(nuevo);
    pintarSubrayado(nuevo);
    guardarSubrayados();
  }
  function quitarSubrayado(subrayado) {
    despintarSubrayado(subrayado);
    subrayados = subrayados.filter((otro) => otro !== subrayado);
    guardarSubrayados();
  }
  for (const subrayado of subrayados) pintarSubrayado(subrayado);

  // Unos botones que flotan junto a lo elegido. Al seleccionar texto: ampliar a la palabra,
  // la frase o el párrafo, y «Subrayar». Al tocar un subrayado: «Quitar el subrayado»
  const flotante = Object.assign(document.createElement('div'), { className: 'flotante', hidden: true });
  const botonFlotante = (texto, accion, clase = '') =>
    Object.assign(document.createElement('button'), { type: 'button', textContent: texto, className: clase, onpointerdown: usar(accion), onclick: (evento) => evento.detail === 0 && usar(accion)(evento) });
  document.body.append(flotante);
  let propuesta = null;
  function mostrarFlotante(caja, accion) {
    propuesta = accion;
    const { subrayar: subrayarTexto, quitarSubrayado: quitarTexto, palabra, frase, parrafo } = lectura.dataset;
    flotante.replaceChildren(
      ...(accion.subrayar
        ? [botonFlotante(palabra, 'palabra'), botonFlotante(frase, 'frase'), botonFlotante(parrafo, 'parrafo'), botonFlotante(subrayarTexto, 'subrayar', 'principal')]
        : [botonFlotante(quitarTexto, 'quitar', 'principal')])
    );
    flotante.hidden = false;
    // Debajo de lo elegido, donde no estorba el menú del móvil; si no cabe, encima
    const alto = flotante.offsetHeight;
    const arriba = caja.bottom + 12 + alto < innerHeight - 8 ? caja.bottom + 12 : Math.max(8, caja.top - alto - 12);
    const mitad = Math.min(innerWidth - flotante.offsetWidth / 2 - 8, Math.max(flotante.offsetWidth / 2 + 8, caja.left + caja.width / 2));
    flotante.style.top = arriba + 'px';
    flotante.style.left = mitad + 'px';
  }
  function esconderFlotante() {
    propuesta = null;
    flotante.hidden = true;
  }
  const esLetra = (letra) => /[\p{L}\p{N}]/u.test(letra ?? '');
  /** Desde y hasta, sin espacios en los bordes. */
  function recortar(letras, desde, hasta) {
    while (desde < hasta && /\s/.test(letras[desde])) desde++;
    while (hasta > desde && /\s/.test(letras[hasta - 1])) hasta--;
    return [desde, hasta];
  }
  /** Amplía un trozo del párrafo a la palabra, la frase o el párrafo entero. */
  function ampliar(parrafo, desde, hasta, hastaDonde) {
    const letras = parrafo.textContent;
    if (hastaDonde === 'parrafo') return recortar(letras, 0, letras.length);
    if (hastaDonde === 'palabra') {
      // La palabra en la que empieza lo elegido
      while (desde < letras.length && !esLetra(letras[desde])) desde++;
      hasta = desde;
      while (desde > 0 && esLetra(letras[desde - 1])) desde--;
      while (hasta < letras.length && esLetra(letras[hasta])) hasta++;
      return [desde, hasta];
    }
    // Las frases las corta el navegador, con las reglas de cada idioma («¿…?», «¡…!»). No siempre
    // sabe que «Sr.», «Dr.» o «Mr.» no cierran la frase, así que esos cortes se deshacen
    const idioma = parrafo.closest('[lang]')?.lang || 'es';
    let inicio = 0;
    let fin = letras.length;
    if (typeof Intl.Segmenter === 'function') {
      const cortes = [];
      for (const { index } of new Intl.Segmenter(idioma, { granularity: 'sentence' }).segment(letras)) {
        if (index > 0 && /(^|[^\p{L}])(\p{Lu}\p{Ll}{0,2}|\p{Lu})\.\s*$/u.test(letras.slice(Math.max(0, index - 6), index))) continue;
        cortes.push(index);
      }
      cortes.push(letras.length);
      inicio = cortes.findLast((corte) => corte <= desde) ?? 0;
      fin = cortes.find((corte) => corte >= hasta && corte > inicio) ?? letras.length;
    }
    return recortar(letras, inicio, fin);
  }
  /** Pone la selección del navegador sobre unas letras del párrafo. */
  function seleccionar(parrafo, desde, hasta) {
    const recorrido = document.createTreeWalker(parrafo, NodeFilter.SHOW_TEXT);
    const rango = document.createRange();
    let cuenta = 0;
    let empezado = false;
    for (let nodo; (nodo = recorrido.nextNode()); cuenta += nodo.length) {
      if (!empezado && cuenta + nodo.length >= desde) {
        rango.setStart(nodo, desde - cuenta);
        empezado = true;
      }
      if (empezado && cuenta + nodo.length >= hasta) {
        rango.setEnd(nodo, hasta - cuenta);
        break;
      }
    }
    const seleccion = window.getSelection();
    seleccion.removeAllRanges();
    seleccion.addRange(rango);
  }
  /** Si hay texto seleccionado en un párrafo del libro, ofrece subrayarlo (solo dentro de ese párrafo). */
  function revisarSeleccion() {
    const seleccion = window.getSelection();
    if (seleccion.isCollapsed || !seleccion.rangeCount) {
      if (propuesta?.subrayar) esconderFlotante();
      return;
    }
    const rango = seleccion.getRangeAt(0);
    const inicio = rango.startContainer.nodeType === Node.ELEMENT_NODE ? rango.startContainer : rango.startContainer.parentElement;
    const parrafo = inicio.closest('[id^="p-"]');
    if (!parrafo || !texto.contains(parrafo)) return esconderFlotante();
    const letras = parrafo.textContent;
    let [desde, hasta] = recortar(
      letras,
      letrasHasta(parrafo, rango.startContainer, rango.startOffset),
      parrafo.contains(rango.endContainer) ? letrasHasta(parrafo, rango.endContainer, rango.endOffset) : letras.length
    );
    // Sin palabras cortadas: si la selección empieza o acaba a media palabra, se completa
    while (desde > 0 && esLetra(letras[desde - 1]) && esLetra(letras[desde])) desde--;
    while (hasta < letras.length && esLetra(letras[hasta]) && esLetra(letras[hasta - 1])) hasta++;
    if (hasta - desde < 2) return esconderFlotante();
    // Lo que eligió la persona, para ampliar siempre desde ahí (y no desde la última ampliación)
    const puesta = ampliado && ampliado.p === parrafo.id && ampliado.desde === desde && ampliado.hasta === hasta;
    if (!puesta) semilla = { p: parrafo.id, desde, hasta };
    mostrarFlotante(rango.getBoundingClientRect(), { subrayar: { p: parrafo.id, desde, hasta } });
  }
  let semilla = null;
  let ampliado = null;
  let esperaSeleccion;
  document.addEventListener('selectionchange', () => {
    fijarPagina();
    clearTimeout(esperaSeleccion);
    esperaSeleccion = setTimeout(revisarSeleccion, 250);
  });
  texto.addEventListener('click', (evento) => {
    const marca = evento.target.closest('mark.subrayado');
    if (!marca || !window.getSelection().isCollapsed) return;
    const subrayado = subrayados.find((otro) => claveDe(otro) === marca.dataset.subrayado);
    if (subrayado) mostrarFlotante(marca.getBoundingClientRect(), { quitar: subrayado });
  });
  // Se actúa al apretar, antes de que el navegador quite la selección (con el teclado, al pulsar)
  function usar(accion) {
    return (evento) => {
      evento.preventDefault();
      if (!propuesta) return;
      if (accion === 'quitar') {
        quitarSubrayado(propuesta.quitar);
        return esconderFlotante();
      }
      const { p, desde, hasta } = propuesta.subrayar;
      if (accion === 'subrayar') {
        subrayar(propuesta.subrayar);
        window.getSelection().removeAllRanges();
        return esconderFlotante();
      }
      const origen = semilla?.p === p ? semilla : { p, desde, hasta };
      const parrafo = document.getElementById(p);
      const [nuevoDesde, nuevoHasta] = ampliar(parrafo, origen.desde, origen.hasta, accion);
      ampliado = { p, desde: nuevoDesde, hasta: nuevoHasta };
      seleccionar(parrafo, nuevoDesde, nuevoHasta);
      clearTimeout(esperaSeleccion);
      revisarSeleccion();
    };
  }
  document.addEventListener('click', (evento) => {
    if (propuesta?.quitar && !evento.target.closest('mark.subrayado, .flotante')) esconderFlotante();
  });
  document.addEventListener('keydown', (evento) => evento.key === 'Escape' && esconderFlotante());
  window.addEventListener('scroll', () => propuesta?.quitar && esconderFlotante(), { passive: true });

  // Hace un cambio que mueve el texto, sin perder el punto de lectura
  function sinPerderElPunto(cambiar) {
    if (enPaginas()) {
      cambiar();
      return repartir();
    }
    const ancla = window.scrollY > 200 ? parrafoActual() : null;
    // Parte del párrafo que ya ha pasado por debajo de la barra
    const limite = $('.barra').getBoundingClientRect().bottom + 12;
    const antes = ancla && ancla.getBoundingClientRect();
    const leido = ancla && (limite - antes.top) / antes.height;
    cambiar();
    if (ancla) {
      const { top, height } = ancla.getBoundingClientRect();
      window.scrollBy(0, leido > 0 ? top + leido * height - limite : top - antes.top);
    }
  }

  // Tamaño de letra
  let escala = Number(leer('escala')) || 1;
  function cambiarEscala(cambio) {
    escala = Math.min(1.8, Math.max(0.8, Math.round((escala + cambio) * 10) / 10));
    sinPerderElPunto(() => raiz.style.setProperty('--escala', escala));
    // "100 %" en español y "100%" en inglés: cambiamos solo el número
    $('#tamano').textContent = $('#tamano').textContent.replace(/\d+/, Math.round(escala * 100));
    if (cambio) guardar('escala', escala);
  }
  cambiarEscala(0);
  $('#menor').addEventListener('click', () => cambiarEscala(-0.1));
  $('#mayor').addEventListener('click', () => cambiarEscala(0.1));

  // Fuente y espacios. Los nombres son los de data-fuente, data-lineas y data-letras
  for (const lista of document.querySelectorAll('.ajustes select[name]')) {
    const ajuste = lista.name;
    const guardado = raiz.dataset[ajuste];
    if ([...lista.options].some(({ value }) => value === guardado)) lista.value = guardado;
    lista.addEventListener('change', async () => {
      const valor = lista.value;
      guardar(ajuste, valor);
      if (ajuste === 'modo') return cambiarModo(valor);
      if (ajuste === 'fuente') await descargarFuente(valor);
      // Mientras se descargaba, puede que se haya elegido otra
      if (lista.value === valor) sinPerderElPunto(() => (raiz.dataset[ajuste] = valor));
    });
  }
  /** Descarga la fuente antes de usarla, para que el texto se mueva una sola vez. */
  async function descargarFuente(valor) {
    const familia = { literata: 'Literata', 'source-serif': 'Source Serif', opendyslexic: 'OpenDyslexic' }[valor];
    if (!familia) return;
    try {
      await Promise.all(['', 'italic ', '700 '].map((estilo) => document.fonts.load(estilo + '1em "' + familia + '"')));
    } catch {
      // Sin conexión se verá la letra de reserva
    }
  }

  // Al volver a abrir el libro se sigue donde se dejó, salvo que el enlace lleve a otro sitio
  const guardado = !location.hash && document.getElementById(leer('punto-' + id) || '');
  // La fuente puede llegar después y mover el texto: entonces volvemos a colocarlo
  const destino = location.hash ? document.getElementById(location.hash.slice(1)) : guardado;
  const irAlDestino = () => (guardado ? desplazarAlPunto({ parrafo: guardado, parte: Number(leer('parte-' + id)) || 0 }) : destino.scrollIntoView({ behavior: 'instant' }));
  if (destino && !enPaginas()) {
    if (guardado) irAlDestino();
    let haTocado = false;
    const alTocar = () => (haTocado = true);
    for (const gesto of ['wheel', 'touchstart', 'keydown', 'pointerdown']) window.addEventListener(gesto, alTocar, { once: true, passive: true });
    document.fonts?.ready.then(() => haTocado || irAlDestino());
  }

  // Al desplazarse: barra de avance y punto de lectura
  mostrarPagina();
  let pendiente = false;
  function alDesplazarse() {
    pendiente = false;
    if (enPaginas()) return;
    const total = raiz.scrollHeight - window.innerHeight;
    const avance = total > 0 ? Math.min(1, window.scrollY / total) : 0;
    $('.avance').style.transform = 'scaleX(' + avance + ')';
    mostrarPagina();
    // El punto se guarda al pararse, no a cada movimiento: guardar es lento en el móvil y daba tirones
    clearTimeout(guardarAlParar);
    guardarAlParar = setTimeout(guardarDondeVa, 300);
  }
  let guardarAlParar;
  function guardarDondeVa() {
    if (enPaginas()) return;
    // En la primera pantalla no hay punto que guardar: quien vuelve al principio, empieza de nuevo
    if (window.scrollY > window.innerHeight) guardarPunto({ parrafo: parrafoActual(), parte: parteLeida(parrafoActual()) });
    else borrarPunto();
  }
  // Si se cierra justo después de desplazarse, se guarda sin esperar
  window.addEventListener('pagehide', () => {
    clearTimeout(guardarAlParar);
    guardarDondeVa();
  });
  function borrarPunto() {
    borrar('punto-' + id);
    borrar('parte-' + id);
    if (leer('leyendo')?.includes('"libro":"' + id + '"')) borrar('leyendo');
  }
  function desplazarAlPunto({ parrafo, parte }) {
    const { top, height } = parrafo.getBoundingClientRect();
    window.scrollTo({ top: window.scrollY + top + parte * height - $('.barra').getBoundingClientRect().height - 10, behavior: 'instant' });
  }
  function guardarPunto({ parrafo, parte }) {
    guardar('punto-' + id, parrafo.id);
    guardar('parte-' + id, parte.toFixed(5));
    // Para el inicio: este es el libro que se está leyendo, hasta llegar a la última página
    const [pagina, total] = [paginaActual(), totalPaginas()];
    if (pagina + (enPaginas() ? hojas - 1 : 0) < total) guardar('leyendo', JSON.stringify({ libro: id, idioma: $('article').lang, pagina, total }));
    else if (leer('leyendo')?.includes('"libro":"' + id + '"')) borrar('leyendo');
  }
  window.addEventListener(
    'scroll',
    () => {
      if (pendiente) return;
      pendiente = true;
      requestAnimationFrame(alDesplazarse);
    },
    { passive: true }
  );

  // --- Lector en páginas ---
  // El texto va en columnas del ancho de la pantalla (ver estilos.css). Aquí medimos
  // cuántas hay, ponemos las marcas donde encajan y vamos a la que toque.
  function pantalla() {
    return Math.round(lectura.scrollLeft / paso);
  }
  // Mientras hay texto elegido, la página no se mueve: al llevar las bolitas de la selección
  // hacia el borde, el navegador desplazaba el libro él solo y saltaba a otra página
  let fija = null;
  function fijarPagina() {
    const seleccion = window.getSelection();
    if (!enPaginas() || seleccion.isCollapsed || !seleccion.rangeCount || !texto.contains(seleccion.anchorNode)) fija = null;
    else if (fija === null) fija = objetivo ?? pantalla();
  }
  /** Pantalla donde está un elemento; si ocupa varias, la de la parte indicada (de 0 a 1). */
  function pantallaDe(elemento, parte = 0) {
    const trozos = [...elemento.getClientRects()];
    if (trozos.length === 0) return 0;
    let falta = parte * trozos.reduce((suma, { height }) => suma + height, 0) + 1; // 1 px de margen, por los redondeos
    const trozo = trozos.find(({ height }) => (falta -= height) < 0) || trozos.at(-1);
    return Math.floor((trozo.left + lectura.scrollLeft) / paso);
  }
  function irAPantalla(cual, suave = false) {
    const destino = Math.min(pantallas - 1, Math.max(0, cual));
    objetivo = destino;
    fija = null;
    lectura.scrollTo({ left: destino * paso, behavior: suave && !sinMovimiento.matches ? 'smooth' : 'instant' });
    if (!suave) alParar();
  }
  function pasar(cuantas) {
    esconderBarras(true);
    if (hojas === 2 && Math.abs(cuantas) === 1 && !sinMovimiento.matches) return girarHoja(cuantas);
    irAPantalla((objetivo ?? pantalla()) + cuantas, true);
  }

  // Giro de la hoja, con dos páginas a la vista. El libro salta enseguida a las páginas
  // nuevas y encima se ponen copias de las tres que hacen falta: la que aún no se ha
  // tapado y las dos caras de la hoja. Solo se copia lo que se ve, no el libro entero
  const bloques = [...texto.querySelectorAll('header, .indice, article section > *, .final')];
  let acabarGiro = null;
  /** Lo que se ve en la página izquierda (0) o derecha (1), con su sitio exacto. */
  function mirarPagina(lado) {
    const [desde, hasta] = [(lado * ancho) / 2, ((lado + 1) * ancho) / 2];
    let i = 0;
    for (let fin = bloques.length; i < fin; ) {
      const medio = (i + fin) >> 1;
      if (bloques[medio].getBoundingClientRect().right > desde) fin = medio;
      else i = medio + 1;
    }
    const vistos = [];
    for (; i < bloques.length; i++) {
      const trozos = [...bloques[i].getClientRects()];
      if (trozos.length && trozos[0].left >= hasta) break;
      const trozo = trozos.find(({ left, width }) => left + width / 2 > desde && left + width / 2 < hasta);
      if (!trozo) continue;
      const visto = { bloque: bloques[i], x: trozo.left - desde, y: trozo.top, ancho: trozo.width, alto: trozo.height };
      if (trozos.length > 1) {
        // Está repartido entre páginas: anotamos qué renglones caen en esta
        const renglones = renglonesDe(bloques[i]);
        const aqui = renglones.filter(({ left, width }) => left + width / 2 > desde && left + width / 2 < hasta);
        if (!aqui.length) continue;
        visto.renglon = renglones.indexOf(aqui[0]);
        visto.altura = aqui[0].top - trozo.top;
        visto.alto = Math.max(...aqui.map(({ bottom }) => bottom)) - trozo.top + 1;
      }
      vistos.push(visto);
    }
    return vistos;
  }
  function renglonesDe(bloque) {
    const rango = document.createRange();
    rango.selectNodeContents(bloque);
    return [...rango.getClientRects()];
  }
  function copiarPagina(vistos, clase) {
    const cara = document.createElement('div');
    cara.className = 'cara ' + clase;
    const articulo = $('article').cloneNode(false);
    cara.append(articulo);
    for (const visto of vistos) {
      const trozo = document.createElement('div');
      trozo.className = 'trozo';
      trozo.style.cssText = `left:${visto.x}px;top:${visto.y}px;width:${visto.ancho}px;height:${visto.alto}px`;
      visto.copia = visto.bloque.cloneNode(true);
      for (const conId of [visto.copia, ...visto.copia.querySelectorAll('[id]')]) conId.removeAttribute('id');
      trozo.append(visto.copia);
      (visto.bloque.closest('article') ? articulo : cara).append(trozo);
    }
    return cara;
  }
  function girarHoja(sentido) {
    acabarGiro?.();
    const hasta = pantalla() + sentido;
    if (hasta < 0 || hasta >= pantallas) return;
    const antes = [mirarPagina(0), mirarPagina(1)];
    irAPantalla(hasta);
    const adelante = sentido > 0;
    const nueva = mirarPagina(adelante ? 0 : 1);
    const [delante, detras, quieta] = adelante ? [antes[1], nueva, antes[0]] : [nueva, antes[0], antes[1]];

    const giro = document.createElement('div');
    giro.className = 'giro';
    giro.setAttribute('aria-hidden', 'true');
    giro.inert = true;
    const hoja = document.createElement('div');
    hoja.className = 'hoja';
    hoja.append(copiarPagina(delante, 'derecha'), copiarPagina(detras, 'izquierda detras'));
    giro.append(copiarPagina(quieta, adelante ? 'izquierda' : 'derecha'), hoja);
    lectura.append(giro);
    // Los párrafos que vienen de otra página se suben hasta su primer renglón de aquí.
    // Medimos antes de girar nada, cuando las copias aún están planas
    const partidos = [...delante, ...detras, ...quieta].filter(({ renglon }) => renglon > 0);
    const subidas = partidos.map(({ copia, renglon, altura }) => altura - (renglonesDe(copia)[renglon].top - copia.getBoundingClientRect().top));
    partidos.forEach(({ copia }, i) => (copia.style.setProperty('margin-top', subidas[i] + 'px', 'important')));
    giro.classList.add('en-marcha');

    const opciones = { duration: 850, easing: 'cubic-bezier(0.45, 0.05, 0.35, 1)', fill: 'both' };
    const angulos = ['rotateY(0deg)', 'rotateY(-180deg)'];
    const animacion = hoja.animate({ transform: adelante ? angulos : angulos.reverse() }, opciones);
    for (const cara of hoja.children) cara.lastChild.after(Object.assign(document.createElement('div'), { className: 'sombra' }));
    for (const sombra of hoja.querySelectorAll('.sombra')) sombra.animate({ opacity: [0, 1, 0] }, opciones);
    acabarGiro = () => {
      acabarGiro = null;
      animacion.cancel();
      giro.remove();
    };
    animacion.onfinish = () => acabarGiro?.();
  }
  function esconderBarras(si) {
    if (si && !ajustes.hidden) botonAjustes.click();
    if (si && !panelMarcas.hidden) abrirMarcas(false);
    raiz.classList.toggle('sin-barras', si);
  }

  // Con las barras escondidas, los ajustes siguen a mano junto al número de página.
  // Los lectores de pantalla y el teclado ya llegan al botón de la barra
  const ajustesAbajo = document.createElement('button');
  ajustesAbajo.type = 'button';
  ajustesAbajo.className = 'ajustes-abajo';
  ajustesAbajo.textContent = $('#abrir-ajustes .corto').textContent;
  ajustesAbajo.tabIndex = -1;
  ajustesAbajo.setAttribute('aria-hidden', 'true');
  ajustesAbajo.addEventListener('click', () => {
    esconderBarras(false);
    if (ajustes.hidden) botonAjustes.click();
  });
  document.body.append(ajustesAbajo);

  /** Reparte el texto en pantallas y vuelve a lo que se estaba leyendo. */
  function repartir() {
    if (!listo || !enPaginas()) return;
    ancho = Math.floor(raiz.clientWidth);
    acabarGiro?.();
    hojas = conRaton.matches && ancho >= 1100 ? 2 : 1;
    raiz.classList.toggle('doble', hojas === 2);
    // Con dos páginas, el hueco del medio mide dos márgenes y la franja (ver estilos.css)
    const columna = Math.min(620, Math.floor((ancho - FRANJA) / 2) - 128);
    const margen = hojas === 2 ? (ancho - FRANJA - 2 * columna) / 4 : Math.max(20, Math.round((ancho - 680) / 2));
    if (hojas === 2) raiz.style.setProperty('--columna', columna + 'px');
    else raiz.style.removeProperty('--columna');
    paso = ancho + FRANJA;
    raiz.style.setProperty('--ancho', ancho + 'px');
    raiz.style.setProperty('--franja', FRANJA + 'px');
    raiz.style.setProperty('--margen', margen + 'px');
    pantallas = Math.max(1, Math.ceil((texto.scrollWidth - 1) / paso));
    paginasEnTotal = Math.max(1, Math.ceil((texto.scrollWidth - 1) / (paso / hojas)));
    while (marcas.childElementCount > pantallas) marcas.lastChild.remove();
    for (let i = marcas.childElementCount; i < pantallas; i++) marcas.append(document.createElement('i'));
    [...marcas.children].forEach((marca, i) => (marca.style.left = i * paso + 'px'));
    // Mientras no se pase página, el punto es el mismo aunque caiga a media pantalla:
    // si no, cada cambio de letra retrocedería un poco
    asentada = punto ? Math.min(pantallas - 1, pantallaDe(punto.parrafo, punto.parte)) : 0;
    irAPantalla(asentada);
  }

  /** Al terminar de moverse: número de página, avance y punto de lectura. */
  function alParar() {
    objetivo = null;
    if (!parrafos.length) return;
    const actual = pantalla();
    if (actual !== asentada) {
      const parrafo = parrafoActual();
      punto = actual === 0 ? null : { parrafo, parte: parteLeida(parrafo) };
      asentada = actual;
      if (!punto) borrarPunto();
      // Al pasar página, quitamos de la dirección el punto por el que se entró: si el
      // navegador recarga (en el iPhone, a menudo), debe seguir por la página actual
      if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    }
    $('.avance').style.transform = 'scaleX(' + (pantallas > 1 ? actual / (pantallas - 1) : 0) + ')';
    mostrarPagina();
    if (punto) guardarPunto(punto);
  }

  function cambiarModo(modo) {
    // Leemos el punto antes de cambiar, y después vamos a él
    const parrafo = parrafoActual();
    const aqui = enPaginas() ? punto : window.scrollY < 200 || !parrafo ? null : { parrafo, parte: parteLeida(parrafo) };
    raiz.dataset.modo = modo;
    punto = aqui;
    if (modo === 'paginas') return repartir();
    raiz.classList.remove('sin-barras', 'doble'); // sin la sombra del lomo de la doble página
    requestAnimationFrame(mostrarPagina); // los números se cuentan de otra manera
    if (!aqui) return window.scrollTo(0, 0);
    desplazarAlPunto(aqui);
  }

  lectura.append(marcas);
  let parada;
  lectura.addEventListener(
    'scroll',
    () => {
      if (!enPaginas()) return;
      if (fija !== null && Math.abs(lectura.scrollLeft - fija * paso) > 1) {
        lectura.scrollLeft = fija * paso;
        return;
      }
      // Aquí, lo mínimo: si durante el gesto cambia algo más que el número, a veces no pasa
      const texto = textoNumero();
      if (numero.textContent !== texto) numero.textContent = texto;
      clearTimeout(parada);
      parada = setTimeout(alParar, objetivo === null || enObjetivo() ? 120 : 600);
    },
    { passive: true }
  );
  const enObjetivo = () => Math.abs(lectura.scrollLeft - objetivo * paso) < 2;
  // Al arrastrar manda el dedo, y se esconden las barras
  lectura.addEventListener(
    'touchmove',
    () => {
      if (!enPaginas()) return;
      objetivo = null;
      esconderBarras(true);
    },
    { passive: true }
  );

  // Tocar a los lados pasa página; en el centro, muestra o esconde las barras
  lectura.addEventListener('click', (evento) => {
    if (!enPaginas() || evento.target.closest('a, button, summary, input, select, mark')) return;
    if (!window.getSelection().isCollapsed) return;
    if (evento.clientX < ancho * 0.25) pasar(-1);
    else if (evento.clientX > ancho * 0.75) pasar(1);
    else esconderBarras(!raiz.classList.contains('sin-barras'));
  });
  document.addEventListener('keydown', (evento) => {
    if (!enPaginas() || evento.ctrlKey || evento.altKey || evento.metaKey) return;
    if (evento.key === 'Tab' || evento.key === 'Escape') return esconderBarras(false);
    if (evento.target.closest('a, button, summary, input, select')) return;
    const atras = evento.key === ' ' && evento.shiftKey;
    const cuantas = { ArrowRight: 1, PageDown: 1, ' ': atras ? -1 : 1, ArrowLeft: -1, PageUp: -1, Home: -Infinity, End: Infinity }[evento.key];
    if (!cuantas) return;
    evento.preventDefault();
    if (Number.isFinite(cuantas)) pasar(cuantas);
    else irAPantalla(cuantas > 0 ? pantallas - 1 : 0);
  });
  // La rueda del ratón también pasa página, de una en una
  let ultimaRueda = 0;
  let ultimoGesto = 0;
  lectura.addEventListener(
    'wheel',
    (evento) => {
      if (!enPaginas() || evento.ctrlKey) return;
      if (hojas === 2) {
        // El panel táctil sigue mandando avisos por inercia: una página por gesto
        evento.preventDefault();
        const cuanto = Math.abs(evento.deltaX) > Math.abs(evento.deltaY) ? evento.deltaX : evento.deltaY;
        const seguido = evento.timeStamp - ultimoGesto < 120 && Math.abs(cuanto) < 100;
        ultimoGesto = evento.timeStamp;
        if (seguido || Math.abs(cuanto) < 4 || evento.timeStamp - ultimaRueda < 350) return;
        ultimaRueda = evento.timeStamp;
        return pasar(Math.sign(cuanto));
      }
      if (Math.abs(evento.deltaX) > Math.abs(evento.deltaY)) return;
      evento.preventDefault();
      if (Math.abs(evento.deltaY) < 4 || evento.timeStamp - ultimaRueda < 350) return;
      ultimaRueda = evento.timeStamp;
      pasar(Math.sign(evento.deltaY));
    },
    { passive: false }
  );

  /** Va a lo que señala la dirección: un capítulo del índice o el punto guardado. */
  function irAlEnlace() {
    const elemento = enPaginas() && location.hash && document.getElementById(location.hash.slice(1));
    if (!elemento || !texto.contains(elemento)) return false;
    const parrafo = elemento.matches('[id^="p-"]') ? elemento : elemento.querySelector('[id^="p-"]');
    if (parrafo) irAlParrafo(parrafo);
    else irAPantalla(pantallaDe(elemento.firstElementChild || elemento)); // un título suelto
    esconderBarras(true);
    return true;
  }
  /** Va a un párrafo; si es el punto guardado, a la parte exacta. */
  function irAlParrafo(parrafo) {
    const parte = parrafo.id === leer('punto-' + id) ? Number(leer('parte-' + id)) || 0 : 0;
    punto = { parrafo, parte }; // se fija antes, para que no lo mueva la fuente al llegar
    asentada = pantallaDe(parrafo, parte);
    irAPantalla(asentada);
  }
  texto.addEventListener('click', (evento) => {
    const enlace = evento.target.closest('a[href^="#"]');
    if (!enPaginas() || !enlace) return;
    evento.preventDefault();
    history.pushState(null, '', enlace.hash);
    irAlEnlace();
  });
  window.addEventListener('popstate', () => enPaginas() && (irAlEnlace() || irAPantalla(0)));

  // Al girar el móvil, abrir el índice o llegar la fuente, hay que volver a repartir
  let espera;
  new ResizeObserver(() => {
    clearTimeout(espera);
    espera = setTimeout(repartir, 80);
  }).observe(document.body);
  for (const detalles of texto.querySelectorAll('details')) detalles.addEventListener('toggle', repartir);

  // Si se cierra justo después de pasar página, guardamos sin esperar a que se pare
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && enPaginas() && pantalla() !== asentada) alParar();
  });

  listo = true;
  if (enPaginas()) {
    repartir();
    if (!irAlEnlace() && guardado) {
      irAlParrafo(guardado);
      esconderBarras(pantalla() > 0);
    }
    if (document.fonts) document.fonts.ready.then(repartir);
  }
})();
