// =============================================================================
// servidor.js — Enseña en tu ordenador la web creada por scripts/web.js
//
// Imita a Vercel con "cleanUrls" (ver vercel.json):
//   - /acerca enseña web/acerca.html, y /en/ o /en, web/en/index.html
//   - Las direcciones con ".html" redirigen a la misma sin él: /acerca.html → /acerca,
//     /index.html → / y /en/index.html → /en
//   - Lo que no existe enseña web/404.html, que lleva a en/404.html si la dirección era inglesa
//
// Uso:  node scripts/servidor.js         (y abre http://localhost:8123)
//       node scripts/servidor.js 8124    (si ese puerto está ocupado, otro)
//
// No necesita instalar nada.
// =============================================================================

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const CARPETA_WEB = path.join(__dirname, '..', 'web');

const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.xml': 'application/xml; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.otf': 'font/otf',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.mp3': 'audio/mpeg',
};

/** Si es un archivo dentro de la web (y no fuera de ella), su camino completo. */
function archivoDe(carpeta, relativo) {
  const completo = path.join(carpeta, relativo);
  if (!completo.startsWith(carpeta + path.sep)) return null;
  return fs.statSync(completo, { throwIfNoEntry: false })?.isFile() ? completo : null;
}

/**
 * Archivo que corresponde a una dirección, como hace Vercel: "/acerca" → acerca.html,
 * "/en/" → en/index.html. Si no hay ninguno, null.
 */
function buscarArchivo(ruta, carpeta = CARPETA_WEB) {
  const limpia = ruta.replace(/\/+$/, '');
  return archivoDe(carpeta, limpia) ?? archivoDe(carpeta, `${limpia}.html`) ?? archivoDe(carpeta, `${limpia}/index.html`);
}

/** Dirección a la que hay que redirigir una que acaba en ".html": "/en/index.html" → "/en". Si no, null. */
function redireccion(ruta) {
  if (!ruta.endsWith('.html')) return null;
  return ruta.replace(/(^|\/)index\.html$/, '$1').replace(/\.html$/, '').replace(/(.)\/$/, '$1') || '/';
}

function atender(peticion, respuesta) {
  const url = new URL(peticion.url, 'http://localhost');
  let ruta;
  try {
    ruta = decodeURIComponent(url.pathname);
  } catch {
    ruta = url.pathname;
  }

  const destino = redireccion(ruta);
  if (destino) {
    respuesta.writeHead(308, { Location: destino + url.search });
    respuesta.end();
    return;
  }

  const archivo = buscarArchivo(ruta);
  const estado = archivo ? 200 : 404;
  const enviado = archivo ?? path.join(CARPETA_WEB, '404.html');
  const cabeceras = { 'Content-Type': TIPOS[path.extname(enviado)] ?? 'application/octet-stream', 'Cache-Control': 'no-store', 'Accept-Ranges': 'bytes' };
  // La música pide trozos del archivo para poder saltar a un punto, como permite Vercel
  const trozo = archivo && /^bytes=(\d*)-(\d*)$/.exec(peticion.headers.range ?? '');
  let tramo = {};
  if (trozo) {
    const tamano = fs.statSync(archivo).size;
    const inicio = trozo[1] ? Number(trozo[1]) : Math.max(0, tamano - Number(trozo[2]));
    const fin = trozo[1] && trozo[2] ? Math.min(Number(trozo[2]), tamano - 1) : tamano - 1;
    if (inicio > fin || inicio >= tamano) {
      respuesta.writeHead(416, { 'Content-Range': `bytes */${tamano}` });
      respuesta.end();
      return;
    }
    tramo = { start: inicio, end: fin };
    respuesta.writeHead(206, { ...cabeceras, 'Content-Range': `bytes ${inicio}-${fin}/${tamano}`, 'Content-Length': fin - inicio + 1 });
  } else respuesta.writeHead(estado, cabeceras);
  // Si el archivo desaparece entre tanto (web.js está creando la web otra vez), se avisa sin cerrar el servidor
  fs.createReadStream(enviado, tramo)
    .on('error', () => {
      if (!respuesta.headersSent) respuesta.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
      respuesta.end('La web se está creando. Vuelve a cargar la página en un momento.');
    })
    .pipe(respuesta);
}

if (require.main === module) {
  if (!fs.existsSync(path.join(CARPETA_WEB, 'index.html'))) {
    console.error('✗ Aún no hay web. Créala antes con: node scripts/web.js');
    process.exit(1);
  }
  const puerto = Number(process.argv[2]) || 8123;
  http
    .createServer(atender)
    .on('error', (error) => {
      console.error(error.code === 'EADDRINUSE' ? `✗ El puerto ${puerto} está ocupado. Prueba con otro: node scripts/servidor.js ${puerto + 1}` : `✗ ${error.message}`);
      process.exit(1);
    })
    .listen(puerto, () => console.log(`✓ La web está en http://localhost:${puerto} (para pararla, Ctrl+C)`));
}

module.exports = { buscarArchivo, redireccion, atender };
