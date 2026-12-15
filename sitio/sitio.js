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

  const $ = (selector) => document.querySelector(selector);

  // --- Inicio: buscador y filtro por temática ---
  const filtros = $('.filtros');
  if (filtros) {
    const buscador = $('#buscar');
    const tematica = $('#tematica');
    const obras = [...document.querySelectorAll('.obras > li')];
    // "Pickman's" y "pickmans" deben encontrar lo mismo: sin tildes ni signos
    const simplificar = (texto) =>
      texto.normalize('NFD').replace(/[^\p{L}\p{N}\s]/gu, '').toLowerCase().trim();

    const filtrar = () => {
      const palabras = simplificar(buscador.value).split(/\s+/);
      let visibles = 0;
      const idiomas = new Set(); // los de las obras que se ven
      for (const obra of obras) {
        const texto = simplificar(obra.dataset.texto);
        const coincide =
          palabras.every((palabra) => texto.includes(palabra)) &&
          (!tematica.value || obra.dataset.tematicas.split('|').includes(tematica.value));
        obra.hidden = !coincide;
        if (!coincide) continue;
        visibles++;
        obra.dataset.idiomas.split('|').forEach((idioma) => idiomas.add(idioma));
      }
      // Con todas a la vista, la primera sale en grande; al filtrar, todas iguales
      $('.obras').classList.toggle('filtradas', visibles < obras.length);
      // Los mensajes vienen en la página, cada una en su idioma
      const { ninguna, unIdioma, variosIdiomas } = filtros.dataset;
      let mensaje = idiomas.size === 1 ? unIdioma : variosIdiomas;
      if (visibles === 0) mensaje = ninguna;
      const { lang } = document.documentElement;
      const lista = [...idiomas].sort((a, b) => a.localeCompare(b, lang));
      $('.idiomas').textContent = mensaje.replace('{idiomas}', new Intl.ListFormat(lang).format(lista));
    };
    filtros.hidden = false;
    filtros.addEventListener('input', filtrar);
    filtros.addEventListener('submit', (evento) => evento.preventDefault());
    filtrar();
  }

  // --- Ficha: si la obra está empezada, el botón lleva a ese punto ---
  const botonLeer = $('[data-leer]');
  if (botonLeer) {
    const punto = leer('punto-' + botonLeer.dataset.leer);
    if (punto) {
      botonLeer.textContent = botonLeer.dataset.seguir;
      botonLeer.href += '#' + punto;
    }
  }

  // --- Lector ---
  const lectura = $('.lectura');
  if (!lectura) return;
  const raiz = document.documentElement;
  const id = lectura.dataset.obra;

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

  // Primer párrafo que se ve debajo de la barra
  const parrafos = [...lectura.querySelectorAll('article [id^="p-"]')];
  function parrafoActual() {
    const limite = $('.barra').getBoundingClientRect().bottom + 4;
    // Búsqueda binaria: en las obras largas hay cientos de párrafos
    let desde = 0;
    let hasta = parrafos.length - 1;
    while (desde < hasta) {
      const medio = (desde + hasta) >> 1;
      if (parrafos[medio].getBoundingClientRect().bottom > limite) hasta = medio;
      else desde = medio + 1;
    }
    return parrafos[desde];
  }

  // Páginas: cada una son 1500 letras. No dependen de la pantalla ni del tamaño
  // de letra, para que la página 34 sea la misma en cualquier aparato
  const LETRAS_POR_PAGINA = 1500;
  const inicios = []; // letras que hay antes de cada párrafo
  let letras = 0;
  for (const parrafo of parrafos) {
    inicios.push(letras);
    letras += parrafo.textContent.length;
  }
  const totalPaginas = Math.max(1, Math.ceil(letras / LETRAS_POR_PAGINA));
  const casilla = $('#pagina');

  function paginaActual() {
    if (raiz.scrollHeight - window.innerHeight - window.scrollY < 2) return totalPaginas;
    const parrafo = parrafoActual();
    const { top, height } = parrafo.getBoundingClientRect();
    // Si el párrafo está a medias, contamos solo la parte ya leída
    const leido = Math.min(1, Math.max(0, ($('.barra').getBoundingClientRect().bottom + 12 - top) / height));
    const posicion = inicios[parrafos.indexOf(parrafo)] + leido * parrafo.textContent.length;
    return Math.min(totalPaginas, Math.floor(posicion / LETRAS_POR_PAGINA) + 1);
  }
  function mostrarPagina() {
    // Mientras se escribe en la casilla, no la cambiamos
    if (parrafos.length && document.activeElement !== casilla) casilla.value = paginaActual();
  }
  function irAPagina(pagina) {
    const destino = (pagina - 1) * LETRAS_POR_PAGINA;
    let i = inicios.length - 1;
    while (inicios[i] > destino) i--;
    const { top, height } = parrafos[i].getBoundingClientRect();
    const parte = (destino - inicios[i]) / parrafos[i].textContent.length;
    const barra = $('.barra').getBoundingClientRect().height;
    window.scrollTo({ top: pagina === 1 ? 0 : window.scrollY + top + parte * height - barra - 10, behavior: 'instant' });
  }
  if (parrafos.length) {
    const formulario = $('.paginas');
    formulario.hidden = false;
    $('#total-paginas').textContent = totalPaginas;
    casilla.addEventListener('focus', () => casilla.select());
    casilla.addEventListener('blur', mostrarPagina);
    const irALaEscrita = () => {
      const pagina = Math.round(Number(casilla.value));
      if (pagina > 0) irAPagina(Math.min(pagina, totalPaginas));
    };
    // El teclado numérico del iPhone no tiene Intro: basta con salir de la casilla
    casilla.addEventListener('change', irALaEscrita);
    formulario.addEventListener('submit', (evento) => {
      evento.preventDefault();
      irALaEscrita();
      casilla.blur(); // en el móvil, cierra el teclado
      mostrarPagina();
    });

    // Si el teclado del móvil tapa el pie, lo subimos mientras se escribe
    const vista = window.visualViewport;
    const subirPie = () => {
      const tapado = document.activeElement === casilla ? window.innerHeight - vista.height - vista.offsetTop : 0;
      $('.pie-lector').style.transform = tapado > 1 ? 'translateY(-' + tapado + 'px)' : '';
    };
    if (vista) {
      vista.addEventListener('resize', subirPie);
      vista.addEventListener('scroll', subirPie);
      casilla.addEventListener('blur', subirPie);
    }
  }

  // Hace un cambio que mueve el texto, sin perder el punto de lectura
  function sinPerderElPunto(cambiar) {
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
    $('#tamano').textContent = Math.round(escala * 100) + ' %';
    if (cambio) guardar('escala', escala);
  }
  cambiarEscala(0);
  $('#menor').addEventListener('click', () => cambiarEscala(-0.1));
  $('#mayor').addEventListener('click', () => cambiarEscala(0.1));

  // Fuente y espacios. Los nombres son los de data-fuente, data-lineas y data-letras
  for (const lista of document.querySelectorAll('.ajustes select')) {
    const ajuste = lista.name;
    const guardado = raiz.dataset[ajuste];
    if ([...lista.options].some(({ value }) => value === guardado)) lista.value = guardado;
    lista.addEventListener('change', async () => {
      const valor = lista.value;
      guardar(ajuste, valor);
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

  // Al entrar por un enlace a un párrafo, la fuente puede llegar después y moverlo
  const destino = location.hash && document.getElementById(location.hash.slice(1));
  if (destino && document.fonts) {
    let haTocado = false;
    const alTocar = () => (haTocado = true);
    for (const gesto of ['wheel', 'touchstart', 'keydown', 'pointerdown']) window.addEventListener(gesto, alTocar, { once: true, passive: true });
    document.fonts.ready.then(() => haTocado || destino.scrollIntoView({ behavior: 'instant' }));
  }

  // Aviso para seguir donde se dejó
  const guardado = leer('punto-' + id);
  if (guardado && !location.hash && document.getElementById(guardado)) {
    $('.seguir').hidden = false;
    $('.seguir a').href = '#' + guardado;
  }

  // Al desplazarse: barra de avance y punto de lectura
  mostrarPagina();
  let pendiente = false;
  function alDesplazarse() {
    pendiente = false;
    const total = raiz.scrollHeight - window.innerHeight;
    const avance = total > 0 ? Math.min(1, window.scrollY / total) : 0;
    $('.avance').style.transform = 'scaleX(' + avance + ')';
    mostrarPagina();
    // Al principio no guardamos nada, para no borrar el punto anterior
    if (window.scrollY > window.innerHeight) guardar('punto-' + id, parrafoActual().id);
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
})();
