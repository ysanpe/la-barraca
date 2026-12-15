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

  const enPaginas = () => raiz.dataset.modo === 'paginas';

  // Primer párrafo que se ve: debajo de la barra o, en páginas, en la pantalla actual.
  // En páginas, "borde" es dónde empieza la pantalla que miramos: 0 la actual, ancho la siguiente
  const parrafos = [...lectura.querySelectorAll('article [id^="p-"]')];
  function parrafoActual(borde = 0) {
    const limite = enPaginas() ? borde + 1 : $('.barra').getBoundingClientRect().bottom + 4;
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
  function parteLeida(parrafo, borde = 0) {
    let leido;
    if (enPaginas()) {
      // Un párrafo repartido en varias pantallas tiene un trozo en cada una
      const trozos = [...parrafo.getClientRects()];
      const altura = (lista) => lista.reduce((suma, { height }) => suma + height, 0);
      leido = altura(trozos.filter(({ right }) => right <= borde + 1)) / altura(trozos);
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
  let punto = null; // { parrafo, parte }: lo que se está leyendo, para volver tras un cambio
  let asentada = 0; // pantalla a la que corresponde ese punto
  let objetivo = null; // pantalla a la que vamos, mientras dura el movimiento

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
  const numero = document.createElement('p'); // en páginas, se ve cuando las barras están escondidas
  numero.className = 'numero';
  numero.setAttribute('aria-hidden', 'true');
  document.body.append(numero);

  function paginaActual() {
    if (enPaginas() ? pantalla() === pantallas - 1 : raiz.scrollHeight - window.innerHeight - window.scrollY < 2) return totalPaginas;
    const posicion = letrasLeidas();
    let pagina = Math.floor(posicion / LETRAS_POR_PAGINA) + 1;
    // En páginas, si en esta pantalla empieza otra página, es esa: así, al escribir 100 sale 100
    const empieza = Math.ceil(posicion / LETRAS_POR_PAGINA);
    if (enPaginas() && empieza * LETRAS_POR_PAGINA < letrasLeidas(ancho)) pagina = empieza + 1;
    return Math.min(totalPaginas, pagina);
  }
  /** Letras que hay antes de lo que se ve. Si el párrafo está a medias, cuenta la parte ya leída. */
  function letrasLeidas(borde) {
    const parrafo = parrafoActual(borde);
    return inicios[parrafos.indexOf(parrafo)] + parteLeida(parrafo, borde) * parrafo.textContent.length;
  }
  function mostrarPagina() {
    // Mientras se escribe en la casilla, no la cambiamos
    if (!parrafos.length || document.activeElement === casilla) return;
    casilla.value = paginaActual();
    numero.textContent = casilla.value + ' / ' + totalPaginas;
  }
  function irAPagina(pagina) {
    const destino = (pagina - 1) * LETRAS_POR_PAGINA;
    let i = inicios.length - 1;
    while (inicios[i] > destino) i--;
    const parte = (destino - inicios[i]) / parrafos[i].textContent.length;
    if (enPaginas()) return irAPantalla(pagina === 1 ? 0 : pantallaDe(parrafos[i], parte));
    const { top, height } = parrafos[i].getBoundingClientRect();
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
      if (enPaginas()) esconderBarras(true); // para que no tapen la primera línea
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

  // Al entrar por un enlace a un párrafo, la fuente puede llegar después y moverlo
  const destino = location.hash && document.getElementById(location.hash.slice(1));
  if (destino && document.fonts && !enPaginas()) {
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
    if (enPaginas()) return;
    const total = raiz.scrollHeight - window.innerHeight;
    const avance = total > 0 ? Math.min(1, window.scrollY / total) : 0;
    $('.avance').style.transform = 'scaleX(' + avance + ')';
    mostrarPagina();
    // Al principio no guardamos nada, para no borrar el punto anterior
    if (window.scrollY > window.innerHeight) guardarPunto({ parrafo: parrafoActual(), parte: parteLeida(parrafoActual()) });
  }
  function guardarPunto({ parrafo, parte }) {
    guardar('punto-' + id, parrafo.id);
    guardar('parte-' + id, parte.toFixed(3));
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
  // "Pantalla" es lo que cabe en este aparato; "página", las 1500 letras de siempre.
  function pantalla() {
    return Math.round(lectura.scrollLeft / ancho);
  }
  /** Pantalla donde está un elemento; si ocupa varias, la de la parte indicada (de 0 a 1). */
  function pantallaDe(elemento, parte = 0) {
    const trozos = [...elemento.getClientRects()];
    if (trozos.length === 0) return 0;
    let falta = parte * trozos.reduce((suma, { height }) => suma + height, 0) + 0.5;
    const trozo = trozos.find(({ height }) => (falta -= height) < 0) || trozos.at(-1);
    return Math.floor((trozo.left + lectura.scrollLeft) / ancho);
  }
  function irAPantalla(cual, suave = false) {
    const destino = Math.min(pantallas - 1, Math.max(0, cual));
    objetivo = destino;
    lectura.scrollTo({ left: destino * ancho, behavior: suave && !sinMovimiento.matches ? 'smooth' : 'instant' });
    if (!suave) alParar();
  }
  function pasar(cuantas) {
    esconderBarras(true);
    irAPantalla((objetivo ?? pantalla()) + cuantas, true);
  }
  function esconderBarras(si) {
    if (si && !ajustes.hidden) botonAjustes.click();
    raiz.classList.toggle('sin-barras', si);
  }

  /** Reparte el texto en pantallas y vuelve a lo que se estaba leyendo. */
  function repartir() {
    if (!listo || !enPaginas()) return;
    ancho = Math.floor(raiz.clientWidth);
    const margen = Math.max(20, Math.round((ancho - 680) / 2));
    raiz.style.setProperty('--ancho', ancho + 'px');
    raiz.style.setProperty('--margen', margen + 'px');
    pantallas = Math.max(1, Math.ceil((texto.scrollWidth - 1) / ancho));
    while (marcas.childElementCount > pantallas) marcas.lastChild.remove();
    for (let i = marcas.childElementCount; i < pantallas; i++) marcas.append(document.createElement('i'));
    [...marcas.children].forEach((marca, i) => (marca.style.left = i * ancho + 'px'));
    // Mientras no se pase página, el punto es el mismo aunque caiga a media pantalla:
    // si no, cada cambio de letra retrocedería un poco
    asentada = punto ? Math.min(pantallas - 1, pantallaDe(punto.parrafo, punto.parte)) : 0;
    irAPantalla(asentada);
  }

  /** Al terminar de moverse: número de página, avance y punto de lectura. */
  function alParar() {
    objetivo = null;
    lectura.classList.remove('moviendo');
    if (!parrafos.length) return;
    const actual = pantalla();
    if (actual !== asentada) {
      const parrafo = parrafoActual();
      punto = actual === 0 ? null : { parrafo, parte: parteLeida(parrafo) };
      asentada = actual;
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
    raiz.classList.remove('sin-barras');
    if (!aqui) return window.scrollTo(0, 0);
    const { top, height } = aqui.parrafo.getBoundingClientRect();
    window.scrollTo({ top: window.scrollY + top + aqui.parte * height - $('.barra').getBoundingClientRect().height - 10, behavior: 'instant' });
  }

  lectura.append(marcas);
  let parada;
  lectura.addEventListener(
    'scroll',
    () => {
      if (!enPaginas()) return;
      if (Math.abs(lectura.scrollLeft - pantalla() * ancho) > 2) lectura.classList.add('moviendo');
      clearTimeout(parada);
      parada = setTimeout(alParar, objetivo === null || enObjetivo() ? 120 : 600);
    },
    { passive: true }
  );
  const enObjetivo = () => Math.abs(lectura.scrollLeft - objetivo * ancho) < 2;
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
    if (!enPaginas() || evento.target.closest('a, button, summary, input, select')) return;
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
  lectura.addEventListener(
    'wheel',
    (evento) => {
      if (!enPaginas() || evento.ctrlKey || Math.abs(evento.deltaX) > Math.abs(evento.deltaY)) return;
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
    const esElPunto = elemento.id === leer('punto-' + id);
    irAPantalla(pantallaDe(elemento.firstElementChild?.matches('h2') ? elemento.firstElementChild : elemento, esElPunto ? Number(leer('parte-' + id)) || 0 : 0));
    esconderBarras(true);
    return true;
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

  listo = true;
  if (enPaginas()) {
    repartir();
    const [visita] = performance.getEntriesByType('navigation');
    // Al recargar, seguimos en la misma pantalla
    if (!irAlEnlace() && guardado && visita && visita.type !== 'navigate') {
      const parrafo = document.getElementById(guardado);
      if (parrafo) irAPantalla(pantallaDe(parrafo, Number(leer('parte-' + id)) || 0));
      esconderBarras(pantalla() > 0);
    }
    if (document.fonts) document.fonts.ready.then(repartir);
  }
})();
