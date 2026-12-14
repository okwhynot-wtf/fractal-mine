# Fractal Mine: recursive spatial discovery

Start with [Roundabout](https://okwhynot-wtf.github.io/fractal-mine/#graph-423). Choose **Isolate links** and hide one frame to see the necklace open into a chain. The [graph atlas](https://okwhynot-wtf.github.io/fractal-mine/#atlas) contains 8,646 layouts from 18,810 attempts. Compare [three layouts at Fourfold's scale](https://okwhynot-wtf.github.io/fractal-mine/#atlas?maps=sixty), read the [graph study](public/research/loom-graphs.md) or choose **Mine new graphs** to grow new combinations of linked frames.

Open [Three planes → Five-link chain](https://okwhynot-wtf.github.io/fractal-mine/#loom-14) and choose **Recursive journey**. The [Hopf Loom field guide](public/research/loom-study.md) introduces the 12 linked layouts, 20 starting recipes and 11,478 browsable trials. **Isolate links** reveals a three-way link. **Bottlenecks** traces the parts of the spine shared by every route. Run `node scripts/loom-study.mjs` to regenerate the selection.

A browser playground and research laboratory for recursive spatial forms. Start with woven edges, polyhedral chambers or threaded scales, or revisit necklaces, crowns, sculptures, braids, cages, networks, links and alternating motifs. Explore their smaller copies, mine variations, and save or share the results. The application uses Three.js; the mathematical engine and novelty search also run independently in Node.

The library now offers **12 families and 65 starting recipes** alongside 24 preserved earlier recipes. The previous three construction mechanisms contributed nine of those starting recipes. Read the [new construction guide](public/research/broader-construction-rules.md) or open the [59-recipe comparison sheet](public/research/construction-campaign.html). The sheet combines nine presets, eighteen systematic variations/controls and 32 accepted finds from a reproducible 36-attempt search. Exact recipes and bounded local evidence are included; no historical novelty is claimed.

## Integrated discovery journey

The homepage combines the visual families, research catalogue, novelty mining, saved variations and recursive animation. **Prefer symmetry** is the default, including for alternating motifs; **Unrestricted** remains available. Choose a family, change its shape and connection controls, **Save variation**, then play its **Recursive journey**. **Share** creates a compressed, versioned URL containing the recipe and camera settings. **Save GIF** creates a portrait animation entirely in the browser, without uploading a video. See the [original family guide](public/families.md) and [new construction guide](public/research/broader-construction-rules.md) for forms, source recipes and limits.

- **Discover:** twelve new graph picks and twenty earlier Hopf Loom presets, three presets for each of eleven other families, the 24 earlier recipes, twenty selected research candidates, the full 631-entry survey and bounded novelty searches (36 or 72 attempts). Every accepted find is available, with twelve recommendations first and controls to reveal the rest.
- **Explore:** family-specific shape controls, alternate camera routes, portrait framing and component/generation inspection. The camera reaches the actual selected child placement at every generation, including intermediate stages of alternating recipes.
- **Workspace:** Shape, Journey, Inspect and Recipe tabs sit beneath the viewer. Controls scroll independently so the fractal stays visible on desktop and phone layouts; fullscreen remains available. Short landscape windows use a scrollable layout.
- **Quick curation:** heart a card to save its exact recipe and mark it as a favourite. The Favourites filter collects those picks; removing a heart keeps the saved recipe in My finds. The × on mined cards dismisses them from results, with Undo, Show dismissed and Restore dismissed. Preferences persist in this browser and never remove source recipes or alter the search archive. Collection exports preserve recipes; favourite/dismissal flags are separate browser preferences.
- **Alternate:** choose two motifs, such as cage → braid. A produces B, then B produces A; the rules contain no same-type shortcut. Complete rotational map orbits and shared endpoint ports connect the stages. These retained-seed recipes keep both motifs and their ancestors.
- **My finds:** immutable validated recipes in localStorage, with JSON collection export/import. Browser storage is local to this origin; keep exports for backups. Saved entries are not automatically published to the curated catalogue.
- **Mining:** search within one family, around the current find, across the original eight or across all twelve families. **New construction rules → Explore new construction rules** enables discrete motif, subdivision, attachment and recurrence mutations and switches between the three new mechanisms. **Stay within the starting family** keeps its mechanism. Archive-distance selection rewards structural difference, not just more detail. The score does not certify historical novelty. Custom recipes retain the general grammar search. Version 2 batches replay through the preserved search implementation; version 3 receipts include the rule mode.
- **Mining sessions:** named, browser-local searches preserve every completed batch, exact inputs, lineage, rejected attempts and the working archive. Reload and continue, browse an earlier batch, or export/import a complete session. Each completed batch advances the search seed. Repeating an earlier batch opens a separate session. Interrupted searches preserve their inputs without pretending to resume a half-finished worker. See the [session guide](public/research/mining-sessions.md).
- **Current novelty scoring:** the separately versioned `spatial-mining-v2` evaluator distinguishes retained-seed and replacement equations, checks bounded polygonal seed linking, and uses geometric measurements insensitive to path packing and generic rigid motion. Changing a symmetry label or a replacement display seed does not create novelty. Unknown linking stays unknown; similar descriptor scores never establish equality. New finds explain their strongest measured differences in the Recipe tab. The original 631-entry survey and its old scores are preserved.
- **Sharing:** versioned compressed recipes with exact matrices, seeds, lineage and journey settings. A link can reopen without access to the sender's local collection. Oversized recipes use JSON instead.
- **GIF:** 360×640, 120 frames, 12 seconds, fixed first-frame palette, infinite playback. Colour quantization and 10fps are preview compromises; interactive playback is preferable for inspection. Export can be cancelled and restores the previous view.

The original eight families use version 2 symmetry-aware constructions, with rings, shared ribs, braces and branch bridges. Version 3 adds subdivided edge replacement, retained polyhedral attachment orbits, and retained parent–child threading. Independent numerical checks compare actual seed segments, typed maps and initial placements under the declared rotation group. The original necklace and Sixfold source reconstructions remain under **Earlier recipes** with their version 1 maps intact. Family names are visual categories, not claims of mathematical novelty. Sculptures display a finite sampled envelope: its thickness is a display choice, and visible holes are not a topology certificate. Sculpture journeys currently support replacement recipes; retained-seed recipes use tubes so ancestor motifs remain visible. See the [symmetry and connection audit](public/research/family-guide.md) for the earlier families' proof scope and limits.

The advanced laboratory remains at `lab.html`, and the local MP4 film tool at `film.html`. The original engine and 631-entry research survey are preserved separately from the new visual presets. A recipe without a suitable recursive camera route still supports free 3D exploration and sharing, with an explicit reason shown. Geometry and precision limits can reduce journey depth.

Automated family checks cover the 24 version 2 presets, all nine new construction presets, all 36 alternating motif selections, and preservation of all 24 earlier recipes through save/import. Actual journey preparation succeeds for every current preset under the tested default budgets. Browser release checks additionally cover sharing, mining and GIF export; see the verification receipt for the tested release.

Static GitHub Pages deployment uses `.github/workflows/pages.yml`, with a relative asset base for project subpaths. No hosted database, account, secret or rendering server is needed for the integrated site. Mining history uses compressed IndexedDB storage on the visitor's device.

## Start exploring

Requires Node.js 20.19+ or 22.12+ (Vite requirement).

```powershell
npm ci
npm run dev
```

Open the local address printed by Vite. Choose a construction family or open a catalogue candidate. Drag to orbit, scroll to zoom, and right-drag to pan. All computation runs on the device; no API key or database is needed.

For detailed mathematical inspection, open `lab.html`. Its tools include:

- **Explore:** change recursion depth, seed geometry, enabled family parameters and construction semantics. Toggle solid tubes/wireframe, colour by generation or component, and isolate component types. Exact reference/scaffold systems and graph-mutated hybrids expose their full rules through the JSON editor rather than silently rebuilding a different family.
- **Evidence:** inspect contraction bounds, dimension conditions, model connectivity certificates, and bounded finite contact/linking checks. Download the complete measurements, including coverage limits.
- **Rules:** inspect affine matrices and translations, edit arbitrary valid configurations, or export JSON. Matrices are row-major; each rule places a child type in its parent's coordinates.
- **Catalogue:** browse the twenty selected candidates, the novelty archive, or all evaluated records. Filter by family and rank by structural novelty, seed/graph complexity, geometry, declared symmetry, or geometric distinctiveness.
- **Research:** read the reports and load the exact public reference reconstructions.
- **Run novelty search:** use a seeded background worker. Parameter and graph mutations compete on archive distance. The existing research archive participates in the comparison; selected results are retained in the browser's Local search archive.
- **Save configuration:** browser-local persistence. Export JSON for a portable, durable copy; different browsers/origins do not share local storage.
- **Export PNG:** 3,200-pixel-wide image of the current view. It records the displayed finite geometry, including any explicit budget cap.

For a static production build:

```powershell
npm run build
npm run preview
```

The `dist` directory is self-contained apart from optional web fonts, which have system-font fallbacks. Serve it over HTTP; JavaScript modules and workers cannot be opened reliably using `file://`.

## Recursive portrait films

Run `npm run film`, then open `http://127.0.0.1:5174/film.html`. The separate authoring page follows a proper-similarity return cycle through the selected structure. It supports three initial studies, a deterministic out-and-back camera path, fixed adaptive geometry, and soft translucent ancestor context. The advanced laboratory is at `/lab.html`; the integrated Fractal Mine is at `/`.

MP4 export needs FFmpeg. The local server locates the installed Python `imageio-ffmpeg` package; alternatively set `LOOP_FILM_FFMPEG` to the encoder executable. Export evaluates every frame at an exact time and writes a 720×1280, 24 fps silent H.264 film. Files go to `.local/films/<capture-id>/`, together with all PNG frames, a complete recipe, source snapshots/hashes, encoding log and receipt. Those generated files are ignored by Git. Rendering can be slower in a background browser; keeping the studio visible is recommended.

This separate film studio retains its original whole-return-cycle interpolation around a fixed point. At integer cycle depths it has the same relative pose around the selected descendant as around its ancestor. A multi-type cycle can span several recursive rule steps. The integrated site's newer journey instead passes through each actual child placement, showing intermediate types such as A → B → A. Neither promises identical pixels: other branches, finite approximation, material and lighting remain visible. Deep magnifications can reach browser floating-point precision limits; start with three cycles.

The public catalogue can keep its pages, descriptions, tags, posters and recipes on GitHub Pages while referencing videos stored separately as release assets or on a media host. Film metadata should use a `videoUrl` so changing storage does not require redesigning the catalogue. The 1 GB Pages publication limit does not force the whole video collection to fit in that space. See [GitHub release asset limits](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases).

## Research deliverables

| Deliverable | Location |
|---|---|
| Eight visual families, presets and source limits | [Family guide](public/families.md) |
| Symmetry, endpoint connections and finite-display scope | [Family mathematical audit](public/research/family-guide.md) |
| Reference reconstruction and literature | [Research report](public/research/research-report.md) |
| Systematic experiments, shortlist, generating rules | [Discovery report](public/discovery-report.md) |
| Candidate-specific prior-art assessment | [Novelty assessment](public/research/novelty-assessment.md) |
| Full persistent catalogue and raw descriptors | [catalogue.json](public/catalogue.json) |
| Equal-budget random-search comparison | [benchmark.json](public/benchmark.json) |
| Standalone candidate configurations | [public/configurations](public/configurations) |
| Actual finite-geometry preview images | [public/previews](public/previews) |
| Reconstructed reference rules | [reference-configs](public/research/reference-configs) |
| Exact rational reference audit | [exact-reference-audit.py](public/research/exact-reference-audit.py) |
| Engine specification and mathematical assumptions | [Engine API](public/engine-api.md) |
| Validation receipt | [Verification](public/verification.md) |

The catalogue includes source hashes, search seeds, budgets, ancestry, archive history, per-candidate mathematical evidence, and preview/configuration links. Counts and the final shortlist are in the generated discovery report; avoid treating an old screenshot or an intermediate catalogue as the authoritative run.

## Repeat or extend the survey

```powershell
npm run discover -- --seed=20261206 --rounds=8 --population=40
npm test
node public/research/reconstruct-references.mjs
python public/research/exact-reference-audit.py
```

The discovery command writes a new catalogue, previews, configuration files, and discovery report under `public`. Preserve a copy of a run before replacing it if you want a historical snapshot. Run metadata records the exact sources used. Additional analysis scripts and their usage are described in the reports.

`src/discovery/experiments.js` defines the original twelve research experiments, symmetry controls, and connected scaffold survey. `src/discovery/novelty.js` implements fixed descriptor normalization, nearest-neighbour novelty, archive diversity, seeded mutation and shortlist selection. `src/discovery/benchmark.js` compares an equal mutation budget with random parent selection on independent held-out probes. One such comparison is exploratory evidence, not a universal claim that novelty search performs better.

The visual registry is separate: `src/families/catalogue.js` exports the unchanged original `families` and `familyEntries()`, plus `createFamily(id, parameters, {version})` and `familyOf(config)` which also dispatch version 3 recipes. Version 2 remains the default for the original eight IDs; `{version:'v1'}` reproduces their earlier compiler. `src/families/experimental-catalogue.js` exports the three new `constructionFamilies`, `constructionEntries()` and `createConstruction()`. Recipes include complete seeds, affine rules and presentation defaults. Family-aware browser mining lives in `src/mine/search.js`; historical replay uses `search-v2.js`. The per-generation camera path is in `src/mine/stage-path.js`. Editing mathematical rules invalidates family controls unless the rules still match the declared version and parameters.

For an entirely different grammar, supply a JSON configuration directly or call the pure engine:

```js
import { generate, analyzeConfig, compileScaffold } from './src/engine/index.js';
import { makeExperiment } from './src/discovery/experiments.js';

const config = makeExperiment('linked-pair-inside', {
  scale: 0.36, twist: Math.PI / 3, offset: 0.72
});
const analysis = analyzeConfig(config);
const finite = generate(config, {
  depth: 3, generations: 'all', samples: 64,
  maxCurves: 12000, maxPoints: 1000000
});
```

Supported seeds include circles, ellipses, polygons, splines, sampled custom curves, Fourier parametric curves, torus knots, Hopf pairs, groups, and spatial graphs. Matrices support rotations, translations, reflections, screw similarities and anisotropic affine contraction. Root placements and component-specific type transitions are separate from the recursive maps.

## The mathematical distinction

Replacement uses `K_i = union f_e(K_j)`. Retained-seed (condensation) mode uses `K_i = C_i union union f_e(K_j)`. They need not have the same topology. Closed finite approximations can shrink to a point in replacement mode. Retained seed copies are present by definition, but their presence does not prove disjointness of all recursive copies or classify the topology of the whole set.

The general engine establishes contraction using a conservative Euclidean norm bound and supplies a boundedness argument. It reports a similarity/pressure exponent with its assumptions, not an unconditional Hausdorff dimension. A common-anchor family and concentric controls give exact dimension-one examples. The endpoint-matched scaffold compiler gives an explicit connected replacement construction, with a theorem for the ideal parametric maps; floating representations are labelled separately.

Finite Betti numbers concern a sampled, tolerance-welded graph. Pairwise polygonal linking is tested only within a declared budget and cannot detect all higher-order links. Rendered tube thickness has no role in curve intersection validation. In anisotropic systems the visible tube radius uses an RMS scale proxy, not a transformed physical cross-section.

## Novelty and remaining questions

The shortlist contains promising explicit recipes and known controls, not twenty proven new fractals. Structural novelty is distance within a chosen descriptor archive. Equivalent type equations, seed symmetries, different presentations of the same attractor, and numerical resolution can influence that distance. The reports discuss these limitations and compare the families to prior work.

Unresolved work includes separation proofs, ambient isotopy, higher-order linking, complete infinite homology, and systematic certification of topology-changing parameter thresholds. The initial survey did not have the Gold Threaded Loops video recipe; its 29-map Open Counterflow comparison is a different baseline. On 7 December 2026, the user supplied the local original archive. The Gold recipe, adaptive scene and master film there match the publication's SHA-256 provenance record. Those original files remain reference material; the new film workflow uses Three.js.

Reference source and recipe licences are preserved in [ATTRIBUTION.md](public/research/ATTRIBUTION.md). This project does not redistribute the original reference films or images.
