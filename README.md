# La Barraca

**Clásicos libres para todos** · [barracabooks.org](https://barracabooks.org) · [Read this in English](README.en.md)

Una biblioteca web de clásicos de dominio público, en su idioma original y con traducciones libres. Lectura gratuita, sin registro, sin cookies y sin anuncios.

![Lector a dos páginas, con una frase subrayada y la página marcada](docs/capturas/lector.jpg)

## Qué tiene

- **96 obras y 48 traducciones** en siete idiomas: español, inglés, francés, italiano, alemán, gallego y euskera.
- **Lector integrado en la web**, para novela, poesía y teatro. Recuerda por dónde vas y cada persona lo ajusta a su gusto:
  - **Tipografía:** cuatro fuentes, entre las que destaca OpenDyslexic, pensada para personas con dislexia. También se cambia el tamaño de la letra.
  - **Espaciado** adaptable, entre líneas y entre letras.
  - **Colores:** cinco temas, del crema al negro, para leer con comodidad y cansar menos la vista.
- **Dos formas de leer:**
  - **Por páginas.** En el ordenador se ven dos páginas, como en un libro abierto, y la hoja gira al pasarla. En el móvil se ve una, que sigue al dedo al deslizarla.
  - **Con desplazamiento vertical**, como en cualquier página web.
- **Marcapáginas y subrayados.** Una cinta entre las dos páginas marca la página en la que estás. Al seleccionar una frase aparece el botón «Subrayar».
- **Mi cuaderno** reúne las frases subrayadas y las páginas marcadas de todos los libros. Cada una lleva de vuelta a su sitio en el libro y se pueden copiar todas de una vez. Se guarda solo en el navegador, sin cuenta.
- **Tiempo de lectura** en cada ficha, calculado con la velocidad media de lectura en cada idioma según el estudio IReST (2012). Ayuda a elegir si te agobian los libros largos.
- **Música de fondo opcional:** tres piezas para piano de Satie y Chopin, en grabaciones de dominio público o con licencia CC0. Eliges la pieza y el volumen.
- **Web en español e inglés**, independiente del idioma en que se lee cada libro.
- **Derechos comprobados por territorio**: solo se publica lo que es libre en la Unión Europea, España y Estados Unidos a la vez.

![Página de inicio de La Barraca](docs/capturas/inicio.png)

![Inicio, ficha con el tiempo de lectura y lector en el móvil](docs/capturas/movil.jpg)

![En el móvil: el botón para subrayar, Mi cuaderno y el menú de la música](docs/capturas/funciones.jpg)

## Cómo funciona

Es una web estática que se genera con Node.js, **sin ninguna dependencia**. No hay servidor ni base de datos.

```mermaid
flowchart LR
  A[Project Gutenberg] --> C[Original sin tocar]
  B[Wikisource] --> C
  C --> D[Limpieza y correcciones]
  D --> E[JSON con formato único]
  E --> F[Cálculo de derechos]
  F --> G[Web en español e inglés]
```

1. **Importación.** Se descargan los textos y se guarda cada original tal como llegó, comprimido y con su huella SHA-256.
2. **Conversión.** Cada fuente marca a su manera los capítulos, los versos o quién habla en una escena. Todo pasa a [un formato único](datos/LEEME.md), igual para prosa, poesía y teatro.
3. **Derechos.** Se calculan con las fechas de muerte de quien escribió y de quien tradujo, y con las reglas de cada territorio. Si no se sabe quién hizo un texto o cuándo murió, solo se publica si salió antes de 1860. En EE. UU. cuenta la fecha de publicación. El resultado de cada libro y cada traducción, con sus fechas y de dónde salen, queda en [el registro de derechos](docs/derechos.md).
4. **Publicación.** Se generan las páginas, las portadas en SVG y las imágenes para compartir. Reviso cada cambio antes de aprobarlo y entonces se publica en Vercel.

## Localización

La web no se traduce palabra por palabra. En la página de error, quien lee en español se encuentra con un ratón de biblioteca que se ha perdido entre versos. En inglés la expresión es *bookworm*, así que el dibujo es un gusano y el juego de palabras cambia a «Lost between the lines».

![Página de error en español, con un ratón de biblioteca, y en inglés, con un gusano](docs/capturas/404.png)

- **El idioma de la web y el del libro son independientes.** Cada texto lleva su atributo `lang`, para que los lectores de pantalla lo pronuncien bien. Las dos versiones de cada página se enlazan con `hreflang`.
- **Los textos de la interfaz están en un solo archivo**, [`scripts/idiomas.js`](scripts/idiomas.js). Una prueba avisa si falta alguno en uno de los idiomas.

## Decisiones técnicas

- **Los libros no se corrigen a mano.** Las correcciones están en [`colecciones/recortes.json`](colecciones/recortes.json) y se aplican sobre el original. Así se puede volver a crear todo, sin internet, y se sabe qué se ha cambiado.
- **Los párrafos tienen un número fijo.** No cambia aunque se corrija el libro, y así no se pierde el punto de lectura.
- **Funciona sin JavaScript.** Los libros se pueden leer igual. El JavaScript añade los filtros, los ajustes y las páginas.

## Ejecutarlo en tu ordenador

Hace falta una versión reciente de Node.js (probado con la 26). No hay que instalar nada más.

```bash
git clone https://github.com/ysanpe/la-barraca.git
cd la-barraca
node scripts/web.js
node scripts/servidor.js
```

Después, abre http://localhost:8123. Las direcciones no llevan `.html` y, si abres los archivos directamente, los enlaces no funcionan. Por eso hace falta este pequeño servidor. Si el puerto está ocupado, indica otro, por ejemplo `node scripts/servidor.js 8124`.

Para pasar las pruebas:

```bash
node --test
```

Comprueban, entre otras cosas, el cálculo de derechos, la conversión de los textos, que ningún libro pierda palabras y que las páginas no mezclen idiomas.

## Qué hay en cada carpeta

| Carpeta | Contenido |
|---|---|
| `colecciones/` | Qué obras hay, sus traducciones y las correcciones |
| `datos/` | Originales, libros convertidos, portadas y catálogo |
| `scripts/` | Importación, conversión, derechos, generación de la web y pruebas |
| `sitio/` | Estilos, JavaScript del navegador y dibujos |
| `fuentes/` | Tipografías libres |
| `musica/` | Las grabaciones de la música de fondo y su procedencia |

Para añadir una obra o corregir un libro, sigue los pasos de [datos/LEEME.md](datos/LEEME.md).

## Licencias

El código tiene [licencia MIT](LICENSE). Los textos son de dominio público en los tres territorios indicados. Las tipografías tienen licencia SIL Open Font. Las grabaciones de la música son de dominio público o tienen licencia CC0, y su procedencia está en [`musica/procedencia.txt`](musica/procedencia.txt). Mi foto, `sitio/yaisa.jpg`, no se puede reutilizar.

## Autoría

Hecho por **Yaisa Sanz**, con inteligencia artificial como herramienta de apoyo · [LinkedIn](https://www.linkedin.com/in/ysanpe/)

Gracias a [Mike Lloyd-Green](https://www.linkedin.com/in/mikelloydgreen/) por revisar la versión en inglés de la web.

El nombre es un homenaje a La Barraca, el grupo de teatro universitario que dirigió Federico García Lorca y que llevó a los clásicos por los pueblos de España.
