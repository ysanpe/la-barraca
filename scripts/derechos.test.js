// Pruebas de derechos.js. Uso: node --test

const test = require('node:test');
const assert = require('node:assert/strict');
const { calcularDerechos, calcularDerechosTraduccion } = require('./derechos.js');

// Fijamos el año para que las pruebas den lo mismo dentro de 20 años
const ANIO = 2026;

const LOVECRAFT = { nombre: 'Lovecraft, H. P.', nacimiento: 1890, muerte: 1937 };
const BISHOP = { nombre: 'Bishop, Zealia', nacimiento: 1897, muerte: 1968 };
const PRICE = { nombre: 'Price, E. Hoffmann', nacimiento: 1898, muerte: 1988 };
const LORCA = { nombre: 'García Lorca, Federico', nacimiento: 1898, muerte: 1936 };

/** Crea una obra mínima con los autores indicados. */
function obra(autores, copyright = false) {
  return { autores, copyright };
}

test('Lovecraft (†1937): libre en la UE desde 2008 y en España desde 2018', () => {
  const derechos = calcularDerechos(obra([LOVECRAFT]), ANIO);
  assert.deepEqual(derechos, {
    revisarAMano: false,
    ue: { libre: true, desde: 2008 },
    espana: { libre: true, desde: 2018 },
    eeuu: { libre: true, desde: null },
  });
});

test('Lovecraft con Zealia Bishop (†1968): UE en 2039, España en 2049', () => {
  const derechos = calcularDerechos(obra([LOVECRAFT, BISHOP]), ANIO);
  assert.deepEqual(derechos.ue, { libre: false, desde: 2039 });
  assert.deepEqual(derechos.espana, { libre: false, desde: 2049 });
});

test('Lovecraft con E. Hoffmann Price (†1988): 2059 en la UE y en España', () => {
  const derechos = calcularDerechos(obra([LOVECRAFT, PRICE]), ANIO);
  assert.deepEqual(derechos.ue, { libre: false, desde: 2059 });
  assert.deepEqual(derechos.espana, { libre: false, desde: 2059 });
});

test('García Lorca (†1936): UE desde 2007, España desde 2017', () => {
  const derechos = calcularDerechos(obra([LORCA]), ANIO);
  assert.deepEqual(derechos.ue, { libre: true, desde: 2007 });
  assert.deepEqual(derechos.espana, { libre: true, desde: 2017 });
});

test('El orden de los autores no influye', () => {
  assert.deepEqual(
    calcularDerechos(obra([BISHOP, LOVECRAFT]), ANIO),
    calcularDerechos(obra([LOVECRAFT, BISHOP]), ANIO)
  );
});

test('La obra pasa a ser libre justo el año indicado, no antes', () => {
  const autores = [LOVECRAFT, BISHOP];
  assert.equal(calcularDerechos(obra(autores), 2038).ue.libre, false);
  assert.equal(calcularDerechos(obra(autores), 2039).ue.libre, true);
});

test('Si falta la muerte de algún autor (o no hay autores), se revisa a mano', () => {
  const desconocido = { nombre: 'Desconocido', nacimiento: null, muerte: null };
  for (const autores of [[LOVECRAFT, desconocido], []]) {
    const derechos = calcularDerechos(obra(autores), ANIO);
    assert.equal(derechos.revisarAMano, true);
    assert.deepEqual(derechos.ue, { libre: null, desde: null });
    assert.deepEqual(derechos.espana, { libre: null, desde: null });
  }
});

test('Muerte en 1987: España usa 80 años por prudencia y se revisa a mano', () => {
  const derechos = calcularDerechos(obra([{ nombre: 'X', nacimiento: 1900, muerte: 1987 }]), ANIO);
  assert.equal(derechos.revisarAMano, true);
  assert.equal(derechos.ue.desde, 2058);
  assert.equal(derechos.espana.desde, 2068);
});

test('Una traducción no es libre hasta que lo son la obra y el trabajo de quien traduce', () => {
  const traducir = (traductor, copyright = false, original = obra([LORCA])) => calcularDerechosTraduccion(original, { traductor, copyright }, ANIO);
  const antiguo = { nombre: 'Antiguo', nacimiento: 1850, muerte: 1900 };
  const moderno = { nombre: 'Moderno', nacimiento: 1880, muerte: 1946 };
  assert.deepEqual(traducir(antiguo).ue, { libre: true, desde: 2007 }); // manda Lorca
  assert.deepEqual(traducir(moderno).espana, { libre: false, desde: 2027 }); // manda quien traduce
  assert.equal(traducir({ nombre: 'X', nacimiento: null, muerte: null }).revisarAMano, true);
  assert.equal(traducir(antiguo, true).eeuu.libre, false);
  assert.equal(traducir(antiguo, false, obra([LORCA], true)).eeuu.libre, false);
  assert.equal(traducir(antiguo, null).eeuu.libre, null);
});

test('EE. UU. depende del campo "copyright" de Gutenberg', () => {
  assert.equal(calcularDerechos(obra([LOVECRAFT], false), ANIO).eeuu.libre, true);
  assert.equal(calcularDerechos(obra([LOVECRAFT], true), ANIO).eeuu.libre, false);

  const sinDato = calcularDerechos(obra([LOVECRAFT], null), ANIO);
  assert.equal(sinDato.eeuu.libre, null);
  assert.equal(sinDato.revisarAMano, true);
});

test('Si no se sabe cuándo murió alguien, solo se acepta lo publicado antes de 1860', () => {
  const desconocido = { nombre: 'Anónimo', nacimiento: null, muerte: null };
  const traducir = (publicada) => calcularDerechosTraduccion(obra([LORCA]), { traductor: desconocido, copyright: false, publicada }, ANIO);
  assert.equal(traducir(1858).revisarAMano, false);
  assert.equal(traducir(1858).espana.libre, true);
  assert.equal(traducir(1860).revisarAMano, true);
  assert.equal(traducir(undefined).revisarAMano, true);

  // Una obra anónima, como el Lazarillo
  assert.equal(calcularDerechos({ ...obra([], false), publicada: 1554 }, ANIO).ue.libre, true);
  assert.equal(calcularDerechos(obra([], false), ANIO).revisarAMano, true);
});
