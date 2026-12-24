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

### Optional local WebKit checks

To check the editor, storage, links, QR codes and downloads in mobile WebKit,
run these commands locally after the Pages build.

```sh
mise exec -- pnpm exec playwright install webkit
SITE_BASE=/spaetierei/ mise exec -- pnpm run test:webkit
```

On Linux add `--with-deps` to the install command if system dependencies
are missing. GitHub Actions and `pnpm run ci` use Chrome only. The WebKit
suite and Chrome suite use the same preview port, so run them in sequence.
Both suites use jsQR only in tests to decode the actual downloadable postcards.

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

### Sharing checklist

- Check `git status --short` before publishing. Include new assets, source files,
  configuration, tests and the lockfile. Verify the frozen install in a clean checkout.
- Open a shared link from a messenger on a real phone. Change a color, save a
  favorite, shuffle, then reopen the favorite. Check that the copied link works
  in a private tab. Scan the QR after the messenger has compressed the image.
- Check one two-color print, one four-color print and one keychain in the slicer.
  Verify the layer heights, the assembly, the filament order and the top three layers.
- Ask a few friends to make an animal for someone, save a version and share
  their favorite. Ask what was confusing. [Feedback on GitHub](https://github.com/spaetierei/spaetierei/issues/new)
  is public. Omit private details and share a design link only if you want to.
- Check the campaign in PostHog after publishing. Automated tests intercept
  analytics requests and never publish test events.

### Link previews

The workshop uses `src/assets/share.png` and poel uses `src/assets/poel-share.png`.
Replace the source PNG to update a preview. Astro adds content hashes to the
built filenames and generates the URLs for Open Graph and Twitter. The logo
and favicon share one versioned file from `src/assets/shop.svg`.

The URL fragment opens the design in the editor. It stays in the browser,
so social previews show the same Berlin animal lineup for every design.

## Launch analytics

Open [Web Analytics](https://eu.posthog.com/project/413218/web) for traffic and
[Poel · Social launch](https://eu.posthog.com/project/413218/dashboard/1238630)
for animal rankings, campaign results and daily event volume over 30 days.
Check billing separately for the project's monthly quota. The dashboard does
not enforce a spending limit.

For each social post, put campaign tags **before** the optional design hash.
Use letters (ASCII), digits, underscores, dots or hyphens, up to 64 characters
per tag. Only the four tags in this example are collected.

```text
https://spaetierei.github.io/spaetierei/poel/?utm_source=instagram&utm_medium=social&utm_campaign=launch&utm_content=reel_01
```

[Analytics](src/analytics.ts) runs only on the two production GitHub Pages URLs.
Development, local previews, Do Not Track and Global Privacy Control disable it.
Browser tests intercept ingestion requests. The public PostHog EU project token
allows event submission. Keep personal API keys out of the site.

| Event                  | Counted per page load                                        |
| ---------------------- | ------------------------------------------------------------ |
| `$pageview`            | Once on the workshop, gallery or direct design landing       |
| `poel_opened`          | Once per animal, with the first source and pattern           |
| `poel_link_copied`     | First successful clipboard copy per animal and pattern       |
| `poel_3mf_downloaded`  | First 3MF download started per animal and pattern            |
| `poel_postcard_action` | First successful share or PNG download start for each method |

Postcard events include the format (`square` or `story`) and the method
(`share_file`, `share_link` or `download_png`). Cancellations cost no events.
A resolved system share request does not confirm delivery.

Use gallery picks to measure choice separately from shared links and arrow
navigation. Saved and recent picks use the `library` source. Changing sliders, switching modes and refreshing the gallery cost
no events. A download cannot confirm a completed print.

Keep [cookieless tracking](https://posthog.com/tutorials/cookieless-tracking)
enabled in PostHog. Visitor counts are estimates and the same visitor can count
again on another day. Analytics stores no browser identifier and sends no
design hash, print settings, full referrer path or arbitrary query string.
Copied links omit campaign tags. PostHog needs `$host` and `$raw_user_agent`
in the event properties to calculate cookieless IDs. The service supplies
the IP and strips the IP and raw user agent during cookieless processing.

After changing analytics, open the published gallery and pick an animal.
Check [Activity → Events](https://eu.posthog.com/project/413218/activity/events)
for both `$pageview` and `poel_opened`, then refresh Web Analytics and the
launch dashboard. HTTP 200 and Live events only confirm receipt. If Events
is empty, check [cookieless ingestion warnings](https://github.com/PostHog/posthog/blob/master/products/ingestion/skills/resolving-ingestion-warnings/references/fixing-cookieless-warnings.md).

## Using poel

Choose **poel** from the project list, then choose an animal.
Use the arrows or the animal menu to switch between
18 designs across 14 species, including three dogs, two pigeons and two frogs.
Each design has its own short, fictional Berlin food story. Edit the English
captions in `src/projects/poel/stories.ts`.
Each character has a fixed
spot in the gallery, in the same order as the editor menu. **Shuffle** or
reload the gallery to randomize colors and patterns. Going back from the
editor preserves the current designs.

In **Design**, press **Randomize** to try a different pattern and skin color
on the same animal. Shuffle just the pattern or colors with the smaller
buttons. Lock individual colors to keep them through a shuffle. Manual edits
and presets can override locks. Changing inventory clears locks.

Undo and redo up to 20 design changes with the arrows or **Ctrl/Cmd+Z**
and **Ctrl/Cmd+Shift+Z**. **Reset** returns to the opening design. These
actions keep the current print settings. Use **Save** on the drawing to keep
this version in the current browser. Press **Saved** to remove it. In the gallery,
**My poels** appears once a design is saved or visited. **Saved** uses local
storage and updates across tabs. **Recent** keeps the last 20 distinct designs
in this tab. The clock on the drawing opens Recent. Both lists store only design
hashes. If storage is unavailable, favorites last until the page closes or reloads.

### Printing poels together

Open **Print plate** next to **Design** and **3D print**. Tap **Add** beside
the current design. Close the dialog, make another poel and repeat.
The button counts selected designs. Opening the plate leaves your selection
unchanged. Open **Add from Saved** to pick favorites individually or add them
all. Designs already in the queue appear only once.

Tap the copy count and width under a poel to adjust copies (1–25), body
width (10–240 mm) and keychain position. **Remove** takes that design and all
its copies out of the queue. **Clear** empties the queue. **Undo** restores
removed designs with their settings until you add another design, switch tabs
in My poels or close the dialog. The queue stays in this browser. Removing
poels from it leaves your favorites in **Saved**.

The gallery uses the standard print settings. Opening Print from the editor
applies its current thickness, layer height, top layers and outline to all
selected designs. New selections also start with the editor’s width and
keychain settings. Check the preview after resizing small patterned poels.

Each **Download 3MF** saves one 256 × 256 mm plate. Open each file as a
separate project in OrcaSlicer. Each copy is a movable object, and the plate
has one shared palette of up to four distinct RGB colors. The layout groups
compatible colors, using the full bounds including keychains. It starts a new
plate when another color or more space is needed. It uses rows with 4 mm
gaps, 8 mm margins and 32 mm reserved at the rear. This is a conservative
layout. Check your printer's usable area and prime tower in the slicer.

### Sharing a design

**Copy design link** shares the animal, colors and active pattern settings.
For example, [this panda](https://spaetierei.github.io/spaetierei/poel/#2DQMAAAAqXAEoHi4iLA)
wears white daisies on green. The link works without an account or a URL service.
It always uses the current artwork and pattern algorithms.

**Share** generates a square (1080 × 1080) or story (1080 × 1920) PNG
locally, with the animal, its food story and a QR code for the design.
Save it or use the system share sheet where supported. Devices that can't
share the file can still share the link. The QR encoder loads on demand.
The preview in a chat uses the common project image. Send the PNG to show your
specific design. **Share PNG** includes the image and link, while **Share link**
sends just the URL. The QR in either format leads to the same design.

**Design** uses a fixed 30 mm reference width. With the automatic outline,
**3D print** keeps dots, hearts and daisies in the same positions and scales
them with the body from 30 mm upwards. Below 30 mm or with a custom outline,
the layout can change to preserve printable sizes and gaps. Switching modes
keeps your print settings. Reloading the page opens **Design** and resets
print settings to their defaults.

Older `#v=1&…` links still load their print settings. The editor replaces the
address with a short design link. Reloading that link resets print settings.
Old links without an animal select the original frog.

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

The darkest selected spool stays on the outline, eyes and backing through
every shuffle. Black or Charcoal wins whenever selected. Include at least one
dark spool to use the inventory. Presets vary the skin and motif colors.
Manual colors, locks and shared links keep their explicit choices.
A warning flags neighboring colors that
look similar in OKLCH. This is a screen estimate. You can still print.

The print list shows the 3MF slot number for each color used. Matching RGB values share a slot,
so selecting Matte black or white also updates any matching Basic parts.
The link preserves the selected finishes. The 3MF contains
color assignments. Select the corresponding filament profiles in your slicer.

### 3D print

Choose a pattern and colors in **Design**. Switch to **3D print** to adjust the
size, outline and keychain. Both modes show the same flat SVG. **Download 3MF**
builds the meshes and saves the file locally. **Body width** excludes the
keychain. The preview reports the full bounding dimensions including the
keychain. Expand **How to print** for slicer instructions and **Advanced settings** for
OrcaSlicer overrides. If the thickness does not fit a whole number of layers,
use the suggested thickness next to the field. The model reflects your chosen
layer height. Set both layer heights in the slicer yourself.

The default body is 40 mm wide and 1.4 mm thick. At 0.2 mm per layer, the first
4 layers form the backing (0.8 mm) and the final 3 hold the design (0.6 mm). The backing and
sides use the outline color. The pattern is flush with the face. Pick 1, 2 or
3 color layers and a total thickness that leaves at least one backing layer.

In OrcaSlicer, keep the parts together as one object, face up. Use the same
layer height for the first and subsequent layers as in the editor. The file
stores the exact RGB values in both the 3MF materials and OrcaSlicer filament settings.
Check the part names and filament mapping against the spools in your AMS.

If combining separate downloads manually, select the same **2–4 colors** in **My filaments**
before downloading each file. Open the first 3MF **as a project** and import
the others as models. OrcaSlicer uses the current project's filament numbers
when adding models. Each export reserves the selected colors in RGB order,
including any unused colors, so the print list can skip numbers.
With a larger inventory, presets, or a color outside the selection, the file
uses only the design's distinct colors in RGB order. Check the mapping again
if the files have different palettes.

Open the 3MF **as a project** in OrcaSlicer 2.5 or later to apply the
[published settings](https://github.com/OrcaSlicer/OrcaSlicer/wiki/publish_3mf).
The defaults in **Process → Global → Quality** are **Wall generator → Arachne**,
**Scarf joint seam → Contour and hole** and **Seam gap → 0%**.
They apply to the whole project, including any models you add later.
You can change them in Global without clearing any object overrides.

**Arc fitting** requests G2/G3 moves across the project. Clear its checkbox
to keep your profile’s arc policy, especially for firmware without G2/G3 support.
The slicer decides which paths are suitable for arcs.

To keep your own process settings, uncheck the OrcaSlicer option before
downloading. Geometry, colors and filament assignments stay the same.
The file contains no printer preset or G-code. Importing geometry alone
can skip the process settings.

## Project layout

- `src/layouts/Workshop.astro` holds the shared workshop header and base styles.
- `src/icons/` holds decorative SVGs. Register new files in `Icon.astro` and use
  `<Icon name="Dice" />` to inline the markup at build time.
- `src/pages/index.astro` lists the workshop projects. Add a project to the array there.
- `src/pages/poel/` contains the animal gallery and editor.
- `src/projects/poel/model.ts` defines the configuration and seeded generator.
- `links.ts` encodes and decodes designs. `legacy.ts` reads v1 links on demand.
- `geometry/`, `patterns/` and `modifiers/` inside the project define the animals,
  their markings and the optional keychain. `svg.ts` renders the preview.
- `editor.ts` handles navigation and rendering. `history.ts` manages undo, redo
  and design URLs. `library.ts` manages favorites and recent picks.
- `gallery.ts` draws cards near the viewport. `share.ts` captures the design
  and link when opening Share. `postcard.ts` draws PNGs on demand.
- `print.ts` defines the backing and face. `print-controls.ts` loads the exporter
  on demand. `src/printing/` contains shared mesh and 3MF code.

### Updating the font

The site includes a Latin subset of Bricolage Grotesque with the full weight axis.
The [OFL license](public/bricolage-OFL.txt) ships with the site. No font tooling is
required for normal builds. To regenerate the asset, run from the project root
with npm and uv installed.

```sh
work=$(mktemp -d)
npm pack @fontsource-variable/bricolage-grotesque@5.3.2 --ignore-scripts --pack-destination "$work"
tar -xzf "$work"/*.tgz -C "$work" package/files/bricolage-grotesque-latin-wght-normal.woff2 package/LICENSE
uvx --from 'fonttools[woff]==4.69.1' pyftsubset "$work/package/files/bricolage-grotesque-latin-wght-normal.woff2" \
  --flavor=woff2 --unicodes=U+0020-007E,U+00A0-00FF,U+0152-0153,U+0178,U+1E9E,U+2000-206F,U+20AC,U+2190-2199,U+2212 \
  --output-file=src/assets/bricolage.woff2
cp "$work/package/LICENSE" public/bricolage-OFL.txt
```

### Extending design links

`#2` identifies the format. The rest is unpadded Base64URL. The first two bytes
select the animal and pattern. Patterned designs add a big-endian 32-bit seed,
scale, layout and one byte per active pattern control. Colors follow in role
order. Each color is a permanent catalog code or byte 255 followed by RGB.

Append animals and patterns to the ID lists in `links.ts`. Assign new color codes
in `filaments.ts`. Never reuse codes or reorder existing fields. For new controls
on existing patterns, append data after the colors and define the fallback for
links without that data. Update the length checks and add a fixed example in
`tests/links.test.ts`. Keep old decoders for incompatible format changes.

### Size and patterns

The width refers to the body including the outline, excluding the eyelet.
The slider moves in 1 mm steps up to 100 mm, then 10 mm up to 500 mm and
50 mm up to 2000 mm. Type any whole width from 10 to 2000 mm for precise sizing.
Click a mark to try the approximate width of a coin, egg, palm, plate or door.
The optional eyelet has a 4 mm hole and a 2 mm wall. Position defaults to
310° clockwise from the top.

Open **Outline** to set the rim thickness in 0.4 mm steps. **Auto** rounds 4%
of the body width down to an even number of lines, with a minimum of two.
At 40 mm the rim is four lines (1.6 mm). The 8.5% upper bound protects the face.
The slider is disabled when only two lines fit. Old links with a thickness
in millimeters use the nearest available line count.

With OrcaSlicer settings enabled, the 3MF sets the inner and outer wall line
widths to 0.4 mm on the Outline part only. The wall loop count is half the
line count, rounded up, since Orca builds walls from both edges of the rim.
Arachne can vary extrusion widths
and path counts around curves and details. Check the toolpaths in Preview.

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
Waves can taper. Each isolated pattern patch must fit a 2 mm disk. **Scale** uses the 30 mm design minimum
even when printing larger. Existing links with lower scales still open. Smaller
prints can apply a higher minimum without changing the saved design. Dots, hearts and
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

### Geometry and export

`geometry/design.ts` builds the closed color regions in palette order.
The drawing uses 200 units per body width. The SVG preview uses the same
geometry and reserves a fixed margin for the full rotation of the eyelet.
While dragging a slider on a continuous pattern wider than 40 mm, the editor
uses a coarser grid. At 100 mm and above it also defers print cleanup.
Releasing the slider restores full precision before enabling the 3MF download.
The curve approximation targets 0.01 mm in physical units. Bézier subdivision
follows curvature, and ellipse segment counts depend on the physical radius.
Stripes use a sampled field with a finer grid at larger widths. The tolerance
is a design target for curves, not a guarantee of printer accuracy.
The 3MF export has been tested in OrcaSlicer and on a physical print.
