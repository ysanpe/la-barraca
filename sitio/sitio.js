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

  // Tamaño de letra, sin perder el punto de lectura
  let escala = Number(leer('escala')) || 1;
  function cambiarEscala(cambio) {
    const ancla = window.scrollY > 200 ? parrafoActual() : null;
    const antes = ancla && ancla.getBoundingClientRect().top;
    escala = Math.min(1.8, Math.max(0.8, Math.round((escala + cambio) * 10) / 10));
    raiz.style.setProperty('--escala', escala);
    $('#tamano').textContent = Math.round(escala * 100) + ' %';
    if (cambio) guardar('escala', escala);
    if (ancla) window.scrollBy(0, ancla.getBoundingClientRect().top - antes);
  }
  cambiarEscala(0);
  $('#menor').addEventListener('click', () => cambiarEscala(-0.1));
  $('#mayor').addEventListener('click', () => cambiarEscala(0.1));

  // Aviso para seguir donde se dejó
  const guardado = leer('punto-' + id);
  if (guardado && !location.hash && document.getElementById(guardado)) {
    $('.seguir').hidden = false;
    $('.seguir a').href = '#' + guardado;
  }

  // Al desplazarse: barra de avance y punto de lectura
  let pendiente = false;
  function alDesplazarse() {
    pendiente = false;
    const total = raiz.scrollHeight - window.innerHeight;
    const avance = total > 0 ? Math.min(1, window.scrollY / total) : 0;
    $('.avance').style.transform = 'scaleX(' + avance + ')';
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
