# Loop Lab: recursive spatial discovery

A browser laboratory and reproducible computational survey of recursive closed curves and spatial graphs. The application uses Three.js; the mathematical engine and novelty search are independent ES modules that also run in Node.

## Start exploring

Requires Node.js 20.19+ or 22.12+ (Vite requirement).

```powershell
npm ci
npm run dev
```

Open the local address printed by Vite. Choose a construction family or open a catalogue candidate. Drag to orbit, scroll to zoom, and right-drag to pan. All computation runs on the device; no API key or database is needed.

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

Run `npm run film`, then open `http://127.0.0.1:5174/film.html`. The separate authoring page follows a proper-similarity return cycle through the selected structure. It supports three initial studies, a deterministic out-and-back camera path, fixed adaptive geometry, and soft translucent ancestor context. The original laboratory is still at `/`.

MP4 export needs FFmpeg. The local server locates the installed Python `imageio-ffmpeg` package; alternatively set `LOOP_FILM_FFMPEG` to the encoder executable. Export evaluates every frame at an exact time and writes a 720×1280, 24 fps silent H.264 film. Files go to `.local/films/<capture-id>/`, together with all PNG frames, a complete recipe, source snapshots/hashes, encoding log and receipt. Those generated files are ignored by Git. Rendering can be slower in a background browser; keeping the studio visible is recommended.

The camera interpolates a return similarity around its fixed point. At integer cycle depths it has the same relative pose around the selected child as around its parent. This does not promise identical pixels: other branches, finite approximation, material and lighting remain visible. A multi-type cycle can span several recursive rule steps. Deep magnifications can reach browser floating-point precision limits; start with three cycles.

The public catalogue can keep its pages, descriptions, tags, posters and recipes on GitHub Pages while referencing videos stored separately as release assets or on a media host. Film metadata should use a `videoUrl` so changing storage does not require redesigning the catalogue. The 1 GB Pages publication limit does not force the whole video collection to fit in that space. See [GitHub release asset limits](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases).

## Research deliverables

| Deliverable | Location |
|---|---|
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

`src/discovery/experiments.js` defines the initial twelve experiment families, symmetry controls, and connected scaffold survey. `src/discovery/novelty.js` implements fixed descriptor normalization, nearest-neighbour novelty, archive diversity, seeded mutation and shortlist selection. `src/discovery/benchmark.js` compares an equal mutation budget with random parent selection on independent held-out probes. One such comparison is exploratory evidence, not a universal claim that novelty search performs better.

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
