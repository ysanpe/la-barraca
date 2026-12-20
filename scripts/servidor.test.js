// Pruebas de servidor.js y de los enlaces de la web creada. Uso: node --test

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { buscarArchivo, redireccion, atender } = require('./servidor.js');
const http = require('node:http');

const CARPETA_WEB = path.join(__dirname, '..', 'web');
const DIRECCION = 'https://barracabooks.org/';

test('Las direcciones con ".html" redirigen a la misma sin él, como en Vercel', () => {
  assert.equal(redireccion('/acerca.html'), '/acerca');
  assert.equal(redireccion('/index.html'), '/');
  assert.equal(redireccion('/en/index.html'), '/en');
  assert.equal(redireccion('/en/obras/43-strange-case.html'), '/en/obras/43-strange-case');
  assert.equal(redireccion('/acerca'), null);
  assert.equal(redireccion('/estilos.css'), null);
});

test('El servidor no enseña archivos de fuera de la web', () => {
  assert.equal(buscarArchivo('/../package.json'), null);
  assert.equal(buscarArchivo('/../../README.md'), null);
});

test('El servidor da trozos de un archivo, para poder saltar dentro de la música', { skip: !fs.existsSync(path.join(CARPETA_WEB, 'estilos.css')) && 'falta crear la web' }, async () => {
  const servidor = http.createServer(atender).listen(0, '127.0.0.1');
  await new Promise((listo) => servidor.once('listening', listo));
  try {
    const respuesta = await fetch(`http://127.0.0.1:${servidor.address().port}/estilos.css`, { headers: { Range: 'bytes=0-9' } });
    assert.equal(respuesta.status, 206);
    assert.equal((await respuesta.arrayBuffer()).byteLength, 10);
    assert.match(respuesta.headers.get('content-range'), /^bytes 0-9\/\d+$/);
  } finally {
    servidor.close();
  }
});

/** Todas las páginas de la web creada, con su camino dentro de ella. */
function paginasDe(carpeta, relativa = '') {
  return fs.readdirSync(path.join(carpeta, relativa), { withFileTypes: true }).flatMap((entrada) => {
    const ruta = path.posix.join(relativa, entrada.name);
    if (entrada.isDirectory()) return paginasDe(carpeta, ruta);
    return entrada.name.endsWith('.html') ? [ruta] : [];
  });
}

// Comprueba la web que hay en web/. Si no está creada (node scripts/web.js), se salta
test('Ningún enlace interno acaba en ".html" y todos llevan a un archivo que existe', { skip: !fs.existsSync(path.join(CARPETA_WEB, 'index.html')) && 'falta crear la web' }, () => {
  const paginas = paginasDe(CARPETA_WEB);
  assert.ok(paginas.length > 100, 'la web parece incompleta');
  const contenido = new Map();
  const leer = (archivo) => {
    if (!contenido.has(archivo)) contenido.set(archivo, fs.readFileSync(archivo, 'utf-8'));
    return contenido.get(archivo);
  };
  for (const pagina of paginas) {
    const html = leer(path.join(CARPETA_WEB, pagina));
    for (const [, atributo, valor] of html.matchAll(/ (href|src|data-enlace)="([^"]*)"/g)) {
      // Los de fuera, los del correo y los de la misma página no se comprueban
      if (valor.startsWith('#') || valor.startsWith('mailto:') || (/^https?:/.test(valor) && !valor.startsWith(DIRECCION))) continue;
      const enlace = valor.startsWith(DIRECCION) ? `/${valor.slice(DIRECCION.length)}` : valor;
      const donde = `${pagina}: ${atributo}="${valor}"`;
      assert.ok(enlace.startsWith('/'), `no parte de la raíz: ${donde}`);
      const [, ruta, ancla] = enlace.match(/^([^?#]*)(?:\?[^#]*)?(?:#(.*))?$/);
      assert.ok(!ruta.endsWith('.html'), `acaba en .html: ${donde}`);
      const archivo = buscarArchivo(decodeURIComponent(ruta), CARPETA_WEB);
      assert.ok(archivo, `no lleva a ningún archivo: ${donde}`);
      // Los enlaces con ancla, como "acerca#derechos", llevan a un sitio que existe en la otra página
      if (ancla) assert.ok(leer(archivo).includes(`id="${ancla}"`), `no existe el ancla: ${donde}`);
    }
  }
});
