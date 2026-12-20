// Pruebas de derechos.js. Uso: node --test

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { calcularDerechos, calcularDerechosTraduccion, registro, PUBLICACION, RUTA_REGISTRO } = require('./derechos.js');

// Fijamos el año para que las pruebas den lo mismo dentro de 20 años
const ANIO = 2026;

const LOVECRAFT = { nombre: 'Lovecraft, H. P.', nacimiento: 1890, muerte: 1937 };
const BISHOP = { nombre: 'Bishop, Zealia', nacimiento: 1897, muerte: 1968 };
const PRICE = { nombre: 'Price, E. Hoffmann', nacimiento: 1898, muerte: 1988 };
const LORCA = { nombre: 'García Lorca, Federico', nacimiento: 1898, muerte: 1936 };

/** Crea una obra mínima con los autores indicados, publicada en 1928 salvo que se diga otra cosa. */
function obra(autores, copyright = false, publicada = 1928) {
  return { autores, copyright, publicada };
}

test('Lovecraft (†1937): libre en la UE desde 2008 y en España desde 2018', () => {
  const derechos = calcularDerechos(obra([LOVECRAFT]), ANIO);
  assert.deepEqual(derechos, {
    revisarAMano: false,
    ue: { libre: true, desde: 2008 },
    espana: { libre: true, desde: 2018 },
    eeuu: { libre: true, desde: 2024, motivo: 'publicacion' },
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

test('EE. UU.: libre a los 95 años de publicarse, el 1 de enero siguiente', () => {
  assert.deepEqual(calcularDerechos(obra([LOVECRAFT], false, 1930), ANIO).eeuu, { libre: true, desde: 2026, motivo: 'publicacion' });
  assert.deepEqual(calcularDerechos(obra([LOVECRAFT], false, 1931), ANIO).eeuu, { libre: false, desde: 2027, motivo: 'publicacion' });
  assert.equal(calcularDerechos(obra([LOVECRAFT], false, 1931), 2027).eeuu.libre, true);
});

test('EE. UU.: una obra de 1931 a 1963 sin renovar es libre; si Gutenberg dice que está protegida, manda eso', () => {
  assert.deepEqual(calcularDerechos({ ...obra([LOVECRAFT], false, 1936), origen: 'EE. UU.', eeuu: 'sin-renovar' }, ANIO).eeuu, { libre: true, desde: 1965, motivo: 'sin-renovar' });
  assert.equal(calcularDerechos(obra([LOVECRAFT], true, 1900), ANIO).eeuu.libre, false);
});

test('EE. UU. (URAA): a una obra extranjera no le vale no haber renovado los derechos', () => {
  const extranjera = { ...obra([LORCA], false, 1936), eeuu: 'sin-renovar' };
  assert.deepEqual(calcularDerechos(extranjera, ANIO).eeuu, { libre: false, desde: 2032, motivo: 'publicacion' });
  // Y en los datos, toda obra marcada "sin-renovar" tiene que ser estadounidense
  const marcadas = Object.entries({ ...PUBLICACION.obras, ...PUBLICACION.traducciones }).filter(([, datos]) => datos.eeuu === 'sin-renovar');
  assert.ok(marcadas.length > 0);
  for (const [id, datos] of marcadas) assert.equal(datos.origen, 'EE. UU.', `${id} no es estadounidense`);
});

test('En el registro, una traducción anónima dice el año de muerte que se supone', () => {
  const catalogo = { obras: [{ ...obra([LORCA]), id: 1, titulo: 'X', fuente: 'f', traducciones: [{ titulo: 'Y', idioma: 'en', traductor: { nombre: null, nacimiento: null, muerte: null }, publicada: 1834, copyright: false, textos: [2] }] }] };
  const texto = registro(catalogo, '2026-12-20');
  assert.match(texto, /Trad\.: Traducción anónima \(muerte supuesta como muy tarde en 1914\)/);
  assert.doesNotMatch(texto, /null/);
});

test('EE. UU.: sin año de publicación no se sabe, y se revisa a mano', () => {
  const sinDato = calcularDerechos(obra([LOVECRAFT], false, null), ANIO);
  assert.equal(sinDato.eeuu.libre, null);
  assert.equal(sinDato.revisarAMano, true);
});

test('EE. UU.: una traducción reciente no es libre aunque la obra lo sea', () => {
  const traductor = { nombre: 'Antiguo', nacimiento: 1850, muerte: 1900 };
  assert.deepEqual(calcularDerechosTraduccion(obra([LORCA]), { traductor, publicada: 1931 }, ANIO).eeuu, { libre: false, desde: 2027, motivo: 'publicacion' });
  assert.equal(calcularDerechosTraduccion(obra([LORCA]), { traductor, publicada: 1899 }, ANIO).eeuu.libre, true);
});

test('Cada obra y traducción del catálogo dice cuándo se publicó y en qué se basa', () => {
  const catalogo = JSON.parse(fs.readFileSync(require.resolve('../datos/catalogo.json'), 'utf-8'));
  const faltan = [];
  for (const unaObra of catalogo.obras) {
    const datos = PUBLICACION.obras[unaObra.id];
    if (!Number.isInteger(datos?.publicada) || !datos.prueba) faltan.push(unaObra.titulo);
    for (const traduccion of unaObra.traducciones ?? []) {
      const suyos = PUBLICACION.traducciones[`${unaObra.id}-${traduccion.idioma}`];
      if (!Number.isInteger(suyos?.publicada) || !suyos.prueba) faltan.push(traduccion.titulo);
    }
  }
  assert.deepEqual(faltan, []);
});

test('El README da el mismo número de obras y traducciones que el registro publica', () => {
  const texto = fs.readFileSync(RUTA_REGISTRO, 'utf-8');
  const [, obras, traducciones] = texto.match(/Se publican (?:las )?(\d+)[^.]*? obras y (?:las )?(\d+)/);
  for (const [archivo, patron] of [['README.md', /\*\*(\d+) obras y (\d+) traducciones\*\*/], ['README.en.md', /\*\*(\d+) works and (\d+) translations\*\*/]]) {
    const [, enReadme, traduccionesReadme] = fs.readFileSync(require.resolve(`../${archivo}`), 'utf-8').match(patron);
    assert.deepEqual([enReadme, traduccionesReadme], [obras, traducciones], archivo);
  }
});

test('docs/derechos.md está al día con el catálogo', () => {
  const catalogo = JSON.parse(fs.readFileSync(require.resolve('../datos/catalogo.json'), 'utf-8'));
  assert.ok(catalogo.derechosComprobados, 'falta ejecutar node scripts/derechos.js');
  // Sin fijarse en los saltos de línea: en Windows, git puede guardarlo con CRLF
  assert.equal(fs.readFileSync(RUTA_REGISTRO, 'utf-8').replace(/\r\n/g, '\n'), registro(catalogo, catalogo.derechosComprobados), 'ejecuta node scripts/derechos.js');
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
