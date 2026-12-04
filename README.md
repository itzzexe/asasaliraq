# أساس العراق — Iraq Foundation

An interactive, cinematic 3D website for Asas Al-Iraq (Iraq Foundation for Real Estate Investments).
The whole site is one live, real-time 3D model. Scrolling plays a film that rides a lift through one tower,
storey by storey; each storey is a section of the site. At any moment the visitor can leave the film,
step inside and look around in every direction. In the final shot the three towers and a ring of light
form the company's mark.

| Scroll | Storey | Section | 360° tour |
| --- | --- | --- | --- |
| 0 | The towers before dawn | Title | Orbit the towers |
| 1 | Foundation: steel sheet piles, raft, rebar cage | The Karbala sheet-pile milestone | Walk the basement |
| 2 | Lobby | About | Walk the lobby, look out to the forecourt |
| 3 | Design studio | Services | Walk the studio |
| 4 | Engineering & site office | Team, equipment, standards | Walk the office |
| 5 | Projects gallery | The three projects, real photographs in the frames | Walk the gallery |
| 6 | The ascent along the façade | Transition | Orbit while the lift climbs |
| 7 | Sky terrace | Contact | Walk the terrace |
| 8 | Night | The mark + footer | Orbit the mark |

## Three ways to experience it

- **The film** — scroll. The camera follows directed shots (`SHOTS` in `src/gl/camera.js`); the sky moves
  from night through dawn and noon to dusk as the visitor climbs.
- **The 360° tour** — press the "360° tour" button, or simply drag the scene with the mouse. Inside a storey:
  drag to look around, click the floor or a gold ring to walk there, `W A S D` / arrows to walk, wheel or pinch
  to zoom, the arrows in the tour bar to take the lift up or down a storey, `Esc` to return to the film.
  Outside (title, ascent, finale) the same gestures orbit the towers. Zones, standing points and obstacles are
  the `ZONES` table in `src/gl/tour.js`.
- **Pick things up** — points marked in the scene open an object (the mark, the scale model, drafting table,
  total station, helmet, test cubes, plotter, rebar cage, sheet pile, generator, cement bag, sledgehammer) in a
  viewer where it can be turned through 360° and zoomed (`ITEMS` in `src/gl/inspect.js`).

## Engineering challenges

Three playable challenges live on the floors (launch them from the chapter panel or from a gold point in the
scene; the header chip shows progress and jumps to the next one):

| Challenge | Floor | What you do |
| --- | --- | --- |
| Pile driver | Foundation | Time each hammer strike to drive three sheet piles to the design toe level, within ±20 cm |
| The engineer's eye | Design studio | Draw lines of a stated length judging only by a 5 m scale bar |
| Tower crane | Engineering office | Slew, trolley and hoist three swinging loads from the yard onto marks on the top slab |

Keyboard: `Space` to strike / hook, `A D` slew, `W S` trolley, `Q E` hoist, `Esc` to leave. Touch controls appear on screen.
Best scores are kept in the browser (`localStorage`).

## Run

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # static output in dist/
npm run preview   # serves dist/ on http://localhost:4173
```

`dist/` is a plain static site (about 28 MB, most of it 3D models): upload its contents to the
root of the domain on any host (asset paths are root-absolute, so it must not sit in a sub-folder).
`vercel.json` gives the models, surfaces, skies, photographs and fonts a one-week browser cache on Vercel;
on another host set the same `Cache-Control` for those folders.

## What a first visit downloads

The loading screen waits for under 1 MB: the script, the typefaces, the night sky and a small preview of
every surface. The site then opens, and the rest arrives behind it: the other skies, the full surfaces, the project photographs
and the scanned objects (14 MB), a few files at a time and nearest to the camera first, so each storey is
furnished before the visitor reaches it. `node tools/net.mjs <url> [mbps]` measures both halves.

Phones, visitors with data-saving on, and connections on which those first files arrived at under 2.5 Mbit/s
are given a lighter set instead: the same objects with 512 px textures (`public/models/lite/`, 9 MB against 16)
and 512 px surfaces (0.6 MB against 3). `?lite` and `?full` in the address force either set.

## How the picture is made

- **Geometry**: the towers, storeys, plaza and city are built in code (`src/gl/towers.js`, `floors.js`,
  `plaza.js`, `city.js`, `props.js`); furniture, tools and site equipment are scanned real objects from
  Poly Haven (`public/models/*.glb`, meshopt + WebP).
- **Sky and light**: seven photographic HDRI skies (`public/sky/`) are blended along the story, turned so the
  photographed sun matches the scene's sun, and the same sky lights and reflects in every material
  (`src/gl/sky.js`).
- **Lens**: ambient occlusion, depth of field that focuses where the camera looks, bloom, film grade
  (`src/gl/post.js` and the composer in `src/gl/App.js`). Ambient occlusion and depth of field run only on
  capable GPUs; phones and weak devices get the same scene without them.
- **Front façade**: the film looks into the building through a cut-away; the glazed front and the entrance
  canopy appear only once the visitor is standing inside.

## Editing content

- **Copy, both languages, project facts, hotspot and object texts:** `src/content.js`
- **Project photos:** `public/projects/<id>/NN.webp` (+ `NN-t.webp` thumbnails)
- **Contact details:** `index.html` (search for `tel:` / `mailto:`)
- **Film shots:** `SHOTS` in `src/gl/camera.js` · **Tour zones and hotspots:** `ZONES` in `src/gl/tour.js`
- **What furnishes each storey:** `src/gl/floors.js`
- **Adding a scanned model or a sky:** `node tools/fetch-polyhaven.mjs <rawDir> models <id>…` /
  `skies <id>…`, then place the model with `A.place('<id>', …)` in `src/gl/floors.js` or list the sky in `SKIES` (`src/gl/sky.js`).
  After adding a model or a surface, run `node tools/make-lite.mjs` (previews and the lighter set, see below)

## Structure

```
index.html              markup: header, level gauge, chapters, tour bar, object viewer, loader, challenge HUD, project viewer
src/main.js             scroll ⇄ story time, chapter choreography, language, tour / viewer / challenge wiring
src/content.js          Arabic / English copy and project data
src/styles/main.css     interface
src/gl/App.js           renderer, lights, post chain, frame loop
src/gl/camera.js        the film: shots and camera rig
src/gl/tour.js          the 360° tour: look, walk, orbit, hotspots
src/gl/inspect.js       the 360° object viewer
src/gl/sky.js           photographic skies and time of day
src/gl/post.js          depth pass, lens (depth of field), dimmer
src/gl/…                towers, floors, plaza, city, props, materials, assets
src/games/              the three challenges and their manager
tools/                  asset pipeline (Poly Haven fetch, skies, logo tracing) and visual-QA scripts (shot*.mjs, perf.mjs)
assets-src/             originals; legacy-photo-layer/ is an earlier image-based version, not used by the site
```

## Behaviour worth knowing

- Arabic (RTL) is the default; the header button switches to English and mirrors the layout.
- The site is silent: there is no music or sound, and nothing to choose at the start. The loader draws the mark while the first frame is prepared, then opens the site by itself.
- `prefers-reduced-motion` disables smooth scrolling, entrance animation and the viewer's auto-rotation.
- Without WebGL the site falls back to a readable static page over the company's cover photograph.
- On touch screens the tour starts from its button (a drag scrolls the page, as visitors expect).
- **Phones**: the picture sits above the copy. Every size is a `rem` and the `rem` follows the height of the visible screen, so proportions hold from a small phone with the browser bars showing (375×553) to a tall one (430×932). Points of interest never sit under the copy, the header or each other. A phone held sideways gets its own layout with the copy beside the picture. The rules are the three `max-width: 860px` blocks and the "phone held sideways" block in `src/styles/main.css`.
- The QA scripts drive headless Chrome: `node tools/shot.mjs <outDir> <t,t,…> <w> <h> <url>` (film),
  `shot-tour.mjs`, `shot-interact.mjs`, `shot-games.mjs`, `shot-fallback.mjs`, and
  `node tools/shot-phone.mjs <outDir> <url> 360x640,390x664,780x360 [ar|en]` for the phone layouts (it also reports anything wider than the screen).

## Sources and licences

- Logo, colours, copy, contact details and all project photographs: asasaliraq.iq. The logo was vectorised from the site's raster with `tools/trace-logo.mjs`.
- The tower is a 3D model that embodies the brand, not an existing building; the footer of the site says so.
- Arabic typeface: **SST Arabic Medium** (`public/fonts/`), supplied by the site owner. It is a commercial Monotype font: its embedded licence text says it may not be copied or distributed without a licence. Publishing this site serves the font file to every visitor, so a Monotype web-font licence is needed before going live. To swap it, change the `@font-face` at the top of `src/styles/main.css`.
- Latin / technical typefaces: IBM Plex Mono, Saira Condensed — SIL Open Font License.
- Scanned 3D models, PBR surfaces and HDRI skies: [Poly Haven](https://polyhaven.com), CC0.
