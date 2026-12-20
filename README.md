# spaetierei

A personal, non-commercial workshop for browser-based projects. In **poel**,
you can design a colorful animal, share a link to it and export a multicolor
3MF for printing. The frogs are inspired by [@frog.ur](https://www.instagram.com/frog.ur/)
and the street art of Friedrichshain, Berlin.

[Run locally](#run-locally) · [Checks](#checks) · [Production builds](#production-builds) · [GitHub Pages](#github-pages) · [Using poel](#using-poel) · [Project layout](#project-layout)

## Run locally

Install [mise](https://mise.jdx.dev/) to manage Node.js and pnpm. If you
already have the source, open the repository root. For a fresh checkout, run

```sh
git clone https://github.com/spaetierei/spaetierei.git
cd spaetierei
```

Review the tool versions pinned in [mise.toml](mise.toml), then run

```sh
mise trust
mise install
mise exec -- pnpm install --frozen-lockfile
mise exec -- pnpm dev
```

Open the URL printed by Astro and choose **poel**, or open
[the editor gallery](http://localhost:4321/poel/) if Astro uses its default port.
Press Ctrl+C to stop the server. All design and 3MF generation runs in the
browser. Local development needs no database, API keys or `.env` file.

The commands below assume mise is active in your shell. Otherwise prefix
each pnpm command with `mise exec --`, as in `mise exec -- pnpm run lint`.

## Checks

**Run `pnpm run ci` before pushing.** With pnpm 12, `pnpm ci` does a clean
dependency install from the frozen lockfile. The extra `run` selects the
project's full verification script in [package.json](package.json).

| Task                                                | Command                           |
| --------------------------------------------------- | --------------------------------- |
| Check formatting with Oxfmt                         | `pnpm run format:check`           |
| Apply formatting                                    | `pnpm run format`                 |
| Check Astro and TypeScript                          | `pnpm run check`                  |
| Run type-aware Oxlint                               | `pnpm run lint`                   |
| Apply available lint fixes                          | `pnpm run lint:fix`               |
| Test geometry, links and 3MF generation with Vitest | `pnpm test`                       |
| Test the built site with Playwright                 | `pnpm build && pnpm run test:e2e` |
| Check gzip budgets and font size                    | `pnpm build && pnpm run size`     |
| Check for duplicate dependency versions             | `pnpm dedupe --check`             |
| Audit dependencies including development tools      | `pnpm audit`                      |

The browser tests and full CI run require **Google Chrome**. Playwright
starts its own preview server on `127.0.0.1:4397` and tests desktop and
mobile layouts in fresh profiles. If the port is busy, stop the other
preview first. Astro and Oxlint warnings fail CI.

## Production builds

Astro writes a static site to `dist/`. Each build replaces the previous
output. Choose the row that matches the hosting path, then open the URL
printed by the preview command.

| Hosting path                | Build                  | Local preview                      |
| --------------------------- | ---------------------- | ---------------------------------- |
| Domain root `/`             | `pnpm build`           | `pnpm preview`                     |
| GitHub Pages `/spaetierei/` | `pnpm run build:pages` | `pnpm preview --base /spaetierei/` |

For another static host, serve the contents of `dist/`. Set `site` in
[astro.config.ts](astro.config.ts) to the public origin for canonical and
social links. If hosting under a subdirectory, use the same `SITE_BASE`
for the build and preview, including the leading and trailing slashes.

## GitHub Pages

> **The repository is public.** A push to `main` publishes the site after
> checks pass. Review [the artwork notice](NOTICE.md) before the first push.

1. In the repository, select **Settings → Pages → Build and deployment → Source → GitHub Actions**. This is already configured for `spaetierei/spaetierei`.
2. Reproduce the Pages build and checks locally from the repository root.

   ```sh
   mise exec -- pnpm ci
   SITE_BASE=/spaetierei/ mise exec -- pnpm run ci
   ```

3. When ready to publish, run `git push -u origin main` from your local `main` branch with the source committed. Keep `dist/` out of Git.
4. Follow **Actions → Quality and Pages → deploy**. Check [the workshop](https://spaetierei.github.io/spaetierei/) and [poel](https://spaetierei.github.io/spaetierei/poel/) after the job succeeds.

The [workflow](.github/workflows/ci.yml) uploads the exact `dist/` tested
by Chrome. It uses GitHub's built-in token and the `github-pages` environment.
To redeploy, choose **Actions → Quality and Pages → Run workflow** on `main`.
Pull requests, other branches and Monday checks only run verification.

### Search visibility

The shared layout asks search engines to skip every page. On hosts that
support `_headers`, the static files also carry an `X-Robots-Tag` directive.
Keep crawlers able to read these directives. A blanket `robots.txt` block
can prevent them from seeing `noindex`.

These settings do not restrict access. For a closed test, require sign-in
on every deployment URL, including preview URLs and direct asset links.
Before a public launch, review [NOTICE.md](NOTICE.md), the robots tag in
[the shared layout](src/layouts/Workshop.astro), [the headers file](public/_headers) and
[the preview test](e2e/preview.spec.ts).

### Link previews

The workshop uses `public/share.png` and poel uses `public/poel/share.png`.
The URL fragment opens the exact design in the editor. It stays in the browser,
so social previews show the same three frogs for every design.

## Using poel

Choose **poel** from the project list, then choose an animal.
Use the arrows or the animal menu to switch between
18 designs across 14 species, including three dogs, two pigeons and two frogs.
Each design has its own short, fictional Berlin food story. Edit the English
captions in `src/projects/poel/stories.ts`.
Links without an animal still open the original frog. Each link stores
the animal, pattern, colors, seed, editor mode and print settings in the URL fragment.
Reloading a shared link reproduces the drawing. Each character has a fixed
spot in the gallery, in the same order as the editor menu. **Refresh** or
reload the gallery to randomize colors and patterns. Going back from the
editor preserves the current designs.

### Filaments

Pick one of 12 palettes, then tap **Outline**, **Skin**, **Pattern** or **Center**
to change a color. The swatches use Bambu Lab’s
[PLA Basic](https://cdn.shopify.com/s/files/1/0584/7236/6216/files/Bambu_PLA_Basic_Hex_Code.pdf?v=1745293825)
and [PLA Matte](https://cdn.shopify.com/s/files/1/0584/7236/6216/files/Bambu_PLA_Matte_Hex_Code.pdf?v=1745547424)
HEX charts. **Custom** opens the system color picker. Screen colors are approximate,
especially when printing a thin, light face over a dark backing.

**My filaments** saves a selection in this browser. Pick two or more distinct
colors and choose **Use selected** to limit the gallery and presets. In the
editor, this also recolors the current design if needed. You can still override
individual colors or open someone else’s link unchanged. **Use all colors**
restores the full gallery and keeps the selection for later.

The print list follows the 3MF slot order. Matching RGB values share a slot,
so selecting Matte black or white also updates any matching Basic parts.
The link records these finishes in the optional `matte` field. The 3MF contains
color assignments. Select the corresponding filament profiles in your slicer.

### 3D print

Choose a pattern and colors in **Design**. Switch to **3D print** to adjust the
size, outline and keychain. Both modes show the same flat SVG. **Download 3MF**
builds the meshes and saves the file locally.

The default body is 30 mm wide and 3 mm thick. At 0.2 mm per layer, the first
13 layers form the backing and the final 2 hold the design. The backing and
sides use the outline color. The pattern is flush with the face. Pick 1, 2 or
3 color layers and a total thickness that leaves at least one backing layer.

In OrcaSlicer, keep the parts together as one object, face up. Use the same
layer height for the first and subsequent layers as in the editor. The file
includes colors and filament assignments, with one slot per distinct color.
Check the part names and filament mapping against the spools in your AMS.
By default, the export requests Arachne walls, contour scarf seams and a
zero seam gap for this object in OrcaSlicer. Uncheck the OrcaSlicer option
before downloading to omit these overrides. Geometry, colors and filament
assignments stay the same. The file contains no printer preset or G-code.

**Arc fitting** requests G2/G3 moves across the entire OrcaSlicer project.
Open the 3MF as a project to use the setting. Clear the checkbox to keep
your profile's own arc policy, especially for firmware without G2/G3 support.
The slicer decides which paths are suitable for arcs.

## Project layout

- `src/layouts/Workshop.astro` holds the shared workshop header and base styles.
- `src/pages/index.astro` lists the workshop projects. Add a project to the array there.
- `src/pages/poel/` contains the animal gallery and editor.
- `src/projects/poel/model.ts` defines the configuration and v1 URL format.
- `geometry/`, `patterns/` and `modifiers/` inside the project define the animals,
  their markings and the optional keychain. `svg.ts` renders the preview.
- `editor.ts` handles browser events and history. `gallery.ts` draws cards as they approach the viewport.
- `print.ts` defines the backing and face. `print-controls.ts` loads the exporter
  on demand. `src/printing/` contains shared mesh and 3MF code.

### Size and patterns

The width refers to the body including the outline, excluding the eyelet.
The slider moves in 1 mm steps up to 100 mm, then 10 mm up to 500 mm and
50 mm up to 2000 mm. Type any whole width from 10 to 2000 mm for precise sizing.
Click a mark to try the approximate width of a coin, egg, palm, plate or door.
The optional eyelet has a 4 mm hole and a 2 mm wall. Position defaults to
310° clockwise from the top.
The outline defaults to 4% of body width with a 0.85 mm minimum.
Open **Outline thickness** for a manual override, or choose **Auto** to reset it.
The 8.5% upper bound protects the face. At 10 mm the two limits coincide.

**Layout** selects one of 100 arrangements for the current seed, including
different waves and patches for stripes. **Size variation** goes from equal
sizes at 0% to a mix of small and large dots, hearts or daisies at 100%.
Both controls are saved in the link.

The pattern scales with the body. Dots and hearts span at least 2 mm.
The smallest daisies fit a 3.4 mm circle with a 1.2 mm center and at least
0.6 mm of petal around it. **Layout** alternates between medium, dense and
loose arrangements. Sparse designs get up to four more attempts to fit
flowers into narrow spaces. The number of flowers depends on the available
space and their sizes. The same seed and settings reproduce the same layout.
Straight stripes use a minimum period of 4.8 mm (about 2 mm of color).
Waves can taper. Each isolated pattern patch must fit a 2 mm disk. **Scale** stops at the limit for the current width.
The requested scale returns when the animal is wide enough. Dots, hearts and
daisies stay at least 0.8 mm away from the ink and each other. Small animals
can fit fewer motifs. A warning appears if there is no space for even one.
For stripes, **Bend** changes the wave and **Breakup** blends it into
organic patches.

Three more patterns use the same contour and print filters as stripes.
**Lava** merges nearby spots with **Merge** and warps them with **Flow**.
**Cells** uses Voronoi regions with adjustable **Roundness** and **Gap**.
**Topo** draws contour lines around hills. **Bands** controls line density
and **Twist** rotates the center of the pattern. At small print sizes the
editor limits the band density and keeps cell borders wide enough to print.

Existing v1 links still load, but the revised silhouette
and placement algorithm can change the appearance of an older design.

### Geometry and export

`geometry/design.ts` builds the closed color regions in palette order.
The drawing uses 200 units per body width. The SVG preview uses the same
geometry and reserves a fixed margin for the full rotation of the eyelet.
While dragging a slider on a continuous pattern wider than 40 mm, the editor
uses a coarser grid. At 100 mm and above it also defers print cleanup.
Releasing the slider restores full precision before updating the link and
enabling the 3MF download.
The curve approximation targets 0.01 mm in physical units. Bézier subdivision
follows curvature, and ellipse segment counts depend on the physical radius.
Stripes use a sampled field with a finer grid at larger widths. The tolerance
is a design target for curves, not a guarantee of printer accuracy.
The 3MF export has been tested in OrcaSlicer and on a physical print.
