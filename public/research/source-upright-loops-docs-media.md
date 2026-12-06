# Films and TouchDesigner

The main film follows five nested copies of Upright Loops, reaching about **1,734× magnification**, then returns smoothly. It lasts 110 seconds at 1280×720 and 24 fps. The camera continues orbiting through the zoom turnaround; there are no holds at generation boundaries.

The shorter 60-second copy study shows the whole, the central junction and one complete child. Both films use the same fixed recipe in [data/upright-loops.json](../data/upright-loops.json). The website's compressed versions preserve the original dimensions, duration and frame count. The original-quality descent film and portable TouchDesigner files are available in the [visuals release](https://github.com/okwhynot-wtf/upright-loops/releases/tag/visuals-2026-11-19).

## Open locally

Open [UprightLoopsDescent.toe](../touchdesigner/UprightLoopsDescent.toe) in TouchDesigner for the standalone presentation. It opens the animation window and starts playback. Alternatively, import [UprightLoopsDescent.tox](../touchdesigner/UprightLoopsDescent.tox), select its **Film** page and pulse **Open animation window**.

The controls provide play/pause, time scrubbing, speed, chapter selection and restart. Scrubbing or selecting a chapter pauses playback. **Save still and recipe** writes a PNG and a JSON containing the recipe and view settings. Exports default to an `exports` directory beside the opened project; change the export folder to use another location.

Playback is self-contained: the files embed the recipe, source, shaders and points. The readable [TouchDesigner sources](../touchdesigner/README.md) explain modification and reproduction. The original tested build used TouchDesigner 2025.33230 on Windows.

## What the pictures establish

Each step follows branch 3, whose contraction ratio is 9/40. Five entries along address `3 3 3 3 3` magnify by `(40/9)^5`. The renderer uses one deterministic 360,000-point cloud, drawn in seven nested frames. It evaluates each frame directly about the similarity's fixed point, avoiding subtraction of very small world coordinates. Ancestor context remains present and dim, while more distant future detail fades in smoothly. There is no scene replacement at integer generations.

The recipe defines exact self-similarity at arbitrarily small scales. These images have finite samples and display five entered generations. Round, shaded glyphs are a display treatment, not solid tubes. A crop is not an isolated copy, and an apparent crossing is not an intersection proof. See [results and qualifications](results.md).

## Verification and portability

Native checks covered continuous play, pause, scrubbing, chapter jumps, snapshots, and import under another component name at the root and fifth generation. Source point and colour buffers, shader text and material uniforms were checked separately from raster pixels. Map uniforms are read from full-precision embedded storage because TouchDesigner rounds some constant parameters when serializing components.

For publication, the native expand/collapse utilities removed machine-specific folder defaults, stored build diagnostics and test DATs from copies of the tested packages. The geometry buffers, recipe, shaders and animation source were verified unchanged through a fresh offline roundtrip. No running project was opened or modified for this publication step. [Media verification](../verification/media.json) records hashes, frame counts, encoding settings and this distinction between native testing and offline packaging checks.

The still gallery uses existing mathematical renders without altering their geometry or removing context.

## Threaded Loops in gold

The gold film presents a related, separate construction: two threaded loops with a small connecting junction, repeated through a fixed recipe of 29 similarities. It is a finite solid visualisation, with polished gold surfaces and lighting that reveals each incoming child. The definitions and mathematical results elsewhere on this site concern Upright Loops and do not transfer to this different construction.

The camera moves throughout the 66-second portrait film, entering five generations and then pulling back to the whole. The opening orbit lasts 2.2 seconds. There are no title captions; the generation ticker remains at the bottom.

The [gold film release](https://github.com/okwhynot-wtf/upright-loops/releases/tag/gold-lighting-2026-11-23) includes the [original 810×1440 film](https://github.com/okwhynot-wtf/upright-loops/releases/download/gold-lighting-2026-11-23/Threaded-Loops-Gold-Lighting-9x16.mp4) and a [720×1280 web version](https://github.com/okwhynot-wtf/upright-loops/releases/download/gold-lighting-2026-11-23/Threaded-Loops-Gold-Lighting-web.mp4). Both are silent, run at 24 fps and contain 1,584 frames. [Gold media verification](../verification/media-gold.json) records their hashes, encoding and full decode checks. The existing TouchDesigner downloads above are the Upright Loops project.

Code and data are MIT licensed; original writing, images and films are [CC BY 4.0](../CONTENT-LICENSE.md).
