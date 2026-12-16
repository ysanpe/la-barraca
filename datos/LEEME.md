# Los libros de La Barraca

Todo lo necesario para leer los libros está en esta carpeta. No hace falta internet
ni ninguna otra web.

| Carpeta | Qué hay |
|---|---|
| `originales/` | El archivo de cada libro tal como se descargó, comprimido: `.txt.gz` de Project Gutenberg y `.html.gz` de Wikisource |
| `originales/origenes.json` | De dónde y cuándo se descargó cada uno, y su huella SHA-256 |
| `libros/` | Los libros en nuestro formato, uno por idioma: `1342.en.json` |
| `portadas/` | Las portadas |
| `catalogo.json` | Los datos de cada obra: autores, resumen, derechos… |

Las traducciones están junto a las demás: `43.es.json` es la obra 43 en español. Sus originales
llevan el número que tienen en Project Gutenberg o, si son de Wikisource, un nombre como
`wikisource-1342-fr`. Se indica en `colecciones/traducciones.json` o, si es una obra
original, en los `ajustes` de su colección.

Los originales no se modifican nunca. Los de Project Gutenberg incluyen su licencia, y los de
Wikisource, el número de revisión de cada página.

## El formato (versión 1)

Es JSON en UTF-8, igual para novela, teatro y poesía:

```json
{
  "version": 1,
  "obra": 1342,
  "idioma": "en",
  "titulo": "Pride and Prejudice",
  "autores": ["Austen, Jane"],
  "traductor": null,
  "formato": "prosa",
  "fuente": { "nombre": "Project Gutenberg", "enlace": "https://…", "descargado": "2026-12-15" },
  "ultimoParrafo": 2,
  "capitulos": [
    { "numero": "I", "titulo": null, "bloques": [
      { "tipo": "parrafo", "texto": "Uno _dos_.", "id": "p-1" },
      { "tipo": "separador" },
      { "tipo": "verso", "texto": "Verso uno\n  verso dos", "id": "p-2" }
    ] }
  ],
  "notas": []
}
```

- **`formato`**: `prosa`, `teatro` o `poesia`.
- **`numero` y `titulo`** de un capítulo pueden ser `null`. Si un poema no tiene título,
  `primerVerso` sirve para nombrarlo en el índice.
- **`id`**: número del párrafo. No cambia nunca, aunque se corrija el libro, y no se
  reutiliza. Puede haber saltos. `ultimoParrafo` es el último que se ha dado.
- **En los textos**, `_así_` es cursiva y `\n`, un salto de línea. No hay HTML.

### Tipos de bloque

| Tipo | Qué es |
|---|---|
| `parrafo` | Párrafo normal. En el teatro puede llevar `nombre`: quién habla |
| `cita` | Cita, carta o recorte |
| `verso` | Versos, uno por línea. Los espacios del principio son la sangría. Puede llevar `estrofa`: su número |
| `firma`, `centrado`, `dedicatoria` | Firma o fecha, texto centrado y dedicatoria |
| `personaje`, `acotacion`, `presentes` | Teatro: quién habla, indicación para los actores y quién está en escena |
| `subtitulo` | Título dentro de un capítulo. Sin `id` |
| `separador` | Separación entre escenas. Sin `id` |
| `reparto` | Lista de `personas`. Sin `id` |
| `esquema` | Dibujo hecho con letras: se conservan todos sus espacios. Sin `id` |

## Añadir una traducción

1. Comprueba cuándo murió quien tradujo: sus derechos cuentan igual que los del autor.
2. Añádela a `colecciones/traducciones.json`, con un `resumen` en su idioma, y ejecuta `node scripts/traducciones.js`, que la descarga.
   Si es de Wikisource, pon también `publicada` (el año) y `wikisource` (las páginas).
3. Ejecuta `node scripts/derechos.js`. Si no es libre en los tres territorios, no se publicará.
4. Corrige lo que haga falta, como se explica a continuación.

## Corregir un libro

No edites los JSON a mano: se vuelven a crear a partir de los originales.

1. Añade la corrección en `colecciones/recortes.json`.
2. Ejecuta `node scripts/libros.js`. No necesita internet.
3. Ejecuta `node --test` y `node scripts/web.js`.
