// =============================================================================
// tarjetas.js — Imágenes que salen al compartir la web en LinkedIn, WhatsApp, etc.
//
// Hace una por obra, con su portada, y dos para las demás páginas, una en cada idioma.
// Las redes sociales no admiten SVG, así que se fotografían con Chrome o Edge, sin
// abrir ninguna ventana. Quedan en datos/tarjetas/ y web.js las copia.
//
// Uso:  node scripts/tarjetas.js            (solo las que faltan)
//       node scripts/tarjetas.js 43 inicio-es   (rehace esas)
// =============================================================================

const { execFile } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { promisify } = require('node:util');
const IDIOMAS = require('./idiomas.js');
const { escaparHtml } = require('./marcas.js');
const { nombreParaPortada } = require('./portadas.js');

const RAIZ = path.join(__dirname, '..');
const CARPETA = path.join(RAIZ, 'datos', 'tarjetas');
const [ANCHO, ALTO] = [1200, 630]; // el tamaño que piden las redes

const NAVEGADORES = [
  process.env.NAVEGADOR,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
];

const enlace = (...ruta) => pathToFileURL(path.join(RAIZ, ...ruta)).href;

function pagina(contenido) {
  return `<!DOCTYPE html><meta charset="utf-8"><style>
@font-face { font-family: Cinzel; font-weight: 400 700; src: url(${enlace('fuentes', 'cinzel', 'Cinzel-latin.woff2')}); }
@font-face { font-family: Atkinson; src: url(${enlace('fuentes', 'atkinson', 'Atkinson-normal.woff2')}); }
* { box-sizing: border-box; margin: 0; }
body { width: ${ANCHO}px; height: ${ALTO}px; overflow: hidden; background: #111; color: #fbf4e2; font: 30px/1.35 Atkinson; display: flex; align-items: center; }
h1 { font: 600 var(--letra, 64px)/1.08 Cinzel; text-wrap: balance; }
.obra { padding: 45px 70px 45px 60px; gap: 64px; }
.obra img { width: 360px; height: 540px; flex: none; }
.obra div { height: 540px; flex: 1; display: flex; flex-direction: column; justify-content: center; }
.obra .autor { margin-top: 24px; color: #d6cdb6; }
.obra .marca { margin-top: 44px; padding-top: 24px; border-top: 2px solid #f08a3c; font: 600 30px Cinzel; }
.inicio { padding: 0 70px; justify-content: space-between; }
.inicio h1 { --letra: 110px; line-height: 0.95; }
.inicio p { margin-top: 32px; color: #d6cdb6; white-space: nowrap; }
.inicio svg { width: 510px; flex: none; }
</style>${contenido}`;
}

/** Cuanto más largo es el título, o su palabra más larga, más pequeña va la letra. */
function tamanoTitulo(titulo) {
  const masLarga = Math.max(...titulo.split(/\s+/).map((palabra) => palabra.length));
  const porLargo = titulo.length > 60 ? 44 : titulo.length > 32 ? 54 : 66;
  return Math.min(porLargo, Math.floor(640 / (masLarga * 0.82)));
}

function tarjetaObra({ id, titulo, autores }) {
  const nombres = autores.map(({ nombre }) => nombreParaPortada(nombre)).join(', ');
  return pagina(`<body class="obra"><img src="${enlace('datos', 'portadas', `${id}.svg`)}" alt=""><div>
<h1 style="--letra:${tamanoTitulo(titulo)}px">${escaparHtml(titulo)}</h1>${nombres ? `<p class="autor">${escaparHtml(nombres)}</p>` : ''}<p class="marca">La Barraca</p></div>`);
}

function tarjetaInicio(idioma) {
  const escenario = fs.readFileSync(path.join(RAIZ, 'sitio', 'escenario.svg'), 'utf-8');
  return pagina(`<body class="inicio"><div><h1>La<br>Barraca</h1><p>${IDIOMAS[idioma].lema}</p></div>${escenario}`);
}

async function main() {
  const navegador = NAVEGADORES.find((ruta) => ruta && fs.existsSync(ruta));
  if (!navegador) throw new Error('hace falta Chrome o Edge. Si está en otro sitio, indica dónde en la variable NAVEGADOR.');
  const { obras } = JSON.parse(fs.readFileSync(path.join(RAIZ, 'datos', 'catalogo.json'), 'utf-8'));
  const tarjetas = new Map([
    ...Object.keys(IDIOMAS).map((idioma) => [`inicio-${idioma}`, () => tarjetaInicio(idioma)]),
    ...obras.filter(({ portada }) => portada).map((obra) => [String(obra.id), () => tarjetaObra(obra)]),
  ]);

  fs.mkdirSync(CARPETA, { recursive: true });
  const pedidas = process.argv.slice(2);
  const nombres = pedidas.length > 0 ? pedidas : [...tarjetas.keys()].filter((nombre) => !fs.existsSync(path.join(CARPETA, `${nombre}.png`)));
  const temporal = fs.mkdtempSync(path.join(os.tmpdir(), 'tarjetas-'));
  try {
    for (const nombre of nombres) {
      if (!tarjetas.has(nombre)) throw new Error(`no hay ninguna obra "${nombre}"`);
      const origen = path.join(temporal, 'tarjeta.html');
      const destino = path.join(CARPETA, `${nombre}.png`);
      fs.writeFileSync(origen, tarjetas.get(nombre)());
      fs.rmSync(destino, { force: true });
      await promisify(execFile)(navegador, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', '--no-first-run', '--force-device-scale-factor=1',
        `--user-data-dir=${path.join(temporal, 'perfil')}`, `--window-size=${ANCHO},${ALTO}`, '--virtual-time-budget=3000', `--screenshot=${destino}`, pathToFileURL(origen).href]);
      if (!fs.existsSync(destino)) throw new Error(`el navegador no ha creado la de "${nombre}"`);
      console.log(`✓ ${nombre}.png`);
    }
  } finally {
    fs.rmSync(temporal, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(`✗ No se han podido crear las tarjetas: ${error.message}`);
    process.exit(1);
  });
}
