# La Barraca

**Free classics for everyone** · [barracabooks.org](https://barracabooks.org/en/) · [Leer en español](README.md)

An online library of public-domain classics in their original languages, alongside translations. Free to read, with no sign-up, no cookies and no ads.

![La Barraca home page](docs/capturas/inicio.png)

## What it offers

- **96 works and 48 translations** in seven languages: Spanish, English, French, Italian, German, Galician and Basque.
- **A reader built into the site**, for novels, poetry and drama. It remembers your place, and everyone can adjust it to their taste:
  - **Typeface:** four fonts, most notably OpenDyslexic, designed for people with dyslexia. Text size can be changed too.
  - **Spacing:** adjustable between lines and between letters.
  - **Colours:** five themes, from cream to black, for comfortable reading that is easier on the eyes.
- **Two ways to read:**
  - **In pages.** On a computer you see two pages, like an open book, and the leaf turns as you move on. On a phone you see one, which follows your finger as you swipe.
  - **By scrolling down**, as on any web page.
- **Bookmarks and highlights.** A ribbon between the two pages marks the page you are on. Select a sentence and a Highlight button appears.
- **My notebook** gathers the highlighted sentences and bookmarked pages from every book. Each one takes you back to its place in the book, and you can copy them all at once. Everything is kept in your browser only, with no account.
- **Reading time** on every book page, based on the average reading speed in each language from the IReST study (2012). It helps if long books put you off.
- **Optional background music:** three piano pieces by Satie and Chopin, in public-domain or CC0 recordings. You choose the piece and the volume.
- **A site in Spanish and English**, independent of the language you read each book in.
- **Copyright checked by territory**: only works that are free in the European Union, Spain and the United States at the same time are published.

![Two-page reader, with a highlighted sentence and the page bookmarked](docs/capturas/lector.jpg)

![Home page, book page with the reading time and reader on a phone](docs/capturas/movil.jpg)

![On a phone: the highlight button, My notebook and the music menu](docs/capturas/funciones.jpg)

## How it works

It is a static site generated with Node.js, with **zero dependencies**. There is no server and no database.

```mermaid
flowchart LR
  A[Project Gutenberg] --> C[Untouched original]
  B[Wikisource] --> C
  C --> D[Cleaning and corrections]
  D --> E[JSON in a single format]
  E --> F[Copyright calculation]
  F --> G[Site in Spanish and English]
```

1. **Import.** Texts are downloaded and each original is stored exactly as it arrived, compressed and with its SHA-256 hash.
2. **Conversion.** Every source marks chapters, verse and speakers in its own way. Everything is turned into [a single format](datos/LEEME.md) (documented in Spanish) shared by prose, poetry and drama.
3. **Copyright.** It is worked out from the death dates of authors and translators and the rules of each territory. If it is not known who made a text or when they died, it is only published if it came out before 1860. In the United States the publication date is what counts. The result for every book and translation, with its dates and their sources, is kept in [the rights register](docs/derechos.md) (in Spanish).
4. **Publishing.** The pages, the SVG covers and the sharing images are generated. I review every change before approving it, and it is then published on Vercel.

## Localisation

The site is not translated word for word. On the Spanish error page, readers meet a *ratón de biblioteca* (a “library mouse”, the Spanish bookworm) who has got lost among verses: “Te has perdido entre versos”. In English the drawing becomes an actual bookworm and the pun changes to “Lost between the lines”.

![Error page in Spanish, with a library mouse, and in English, with a bookworm](docs/capturas/404.png)

- **The site’s language and the book’s are independent.** Every text carries its own `lang` attribute, so screen readers pronounce it correctly. The two versions of each page are linked with `hreflang`.
- **Interface strings live in a single file**, [`scripts/idiomas.js`](scripts/idiomas.js). A test warns if one is missing in either language.

## Technical decisions

- **Books are never edited by hand.** Corrections live in [`colecciones/recortes.json`](colecciones/recortes.json) and are applied to the original. Everything can be rebuilt offline, and every change can be traced.
- **Paragraphs have permanent numbers.** They do not change when a book is corrected, so readers keep their place.
- **It works without JavaScript.** Books can still be read. JavaScript adds filters, settings and pages.

## Run it locally

You need a recent version of Node.js (tested with 26). There is nothing else to install.

```bash
git clone https://github.com/ysanpe/la-barraca.git
cd la-barraca
node scripts/web.js
node scripts/servidor.js
```

Then open http://localhost:8123. Addresses have no `.html`, and links do not work if you open the files directly. That is why you need this small server. If the port is busy, choose another one, for example `node scripts/servidor.js 8124`.

To run the tests:

```bash
node --test
```

Among other things, they check the copyright calculation, the text conversion, that no book loses words and that pages do not mix languages.

## Folders

Code, comments and folder names are in Spanish.

| Folder | Contents |
|---|---|
| `colecciones/` | The list of works, their translations and the corrections |
| `datos/` | Originals, converted books, covers and catalogue |
| `scripts/` | Import, conversion, copyright, site generation and tests |
| `sitio/` | Styles, browser JavaScript and drawings |
| `fuentes/` | Free typefaces |
| `musica/` | The background music recordings and where they come from |

## Licences

The code is under the [MIT licence](LICENSE). The texts are in the public domain in the three territories above. The typefaces are under the SIL Open Font License. The music recordings are in the public domain or under CC0, and their sources are listed in [`musica/procedencia.txt`](musica/procedencia.txt). My photo, `sitio/yaisa.jpg`, may not be reused.

## Author

Made by **Yaisa Sanz**, using artificial intelligence as a support tool · [LinkedIn](https://www.linkedin.com/in/ysanpe/)

Many thanks to [Mike Lloyd-Green](https://www.linkedin.com/in/mikelloydgreen/) for reviewing the English version of the website.

The name is a tribute to La Barraca, the student theatre company directed by Federico García Lorca, which took the classics to the villages of Spain.
