# Hopf Loom · growing linked graphs

Open [Roundabout](https://okwhynot-wtf.github.io/fractal-mine/#graph-423) and choose **Isolate links**. Rotate the four frames until you can see daylight between them. Each coloured dot in the little diagram stands for one frame. A line joins two dots when one frame threads the other. Hide any colour. The closed necklace opens into a chain. Restore it, then press **Recursive journey** to follow a strand into the next necklace.

## The same scale can hide different routes

[Compare three graphs](https://okwhynot-wtf.github.io/fractal-mine/#atlas?maps=sixty) with the original Fourfold. Each uses quarter turns, 60 copies at one eighth scale and a 70° child roll. Each has dimension log(60) / log(8) ≈ 1.969. Try **Bottlenecks** at steps 1, 2 and 3.

| Layout | Independent cycles | Linked pairs of marked frames | Spine edges every route must use at step 1 |
| --- | ---: | ---: | ---: |
| [Fourfold](https://okwhynot-wtf.github.io/fractal-mine/#loom-1) | 16 | 4 | 4 of 8 |
| [Twin crowns](https://okwhynot-wtf.github.io/fractal-mine/#graph-1333) | 12 | 8 | 8 of 8 |
| [Crossweave](https://okwhynot-wtf.github.io/fractal-mine/#graph-1972) | 16 | 12 | 6 of 8 |
| [Double fan](https://okwhynot-wtf.github.io/fractal-mine/#graph-2974) | 20 | 6 | 5 of 8 |

Twin crowns has twice as many marked links as Fourfold, yet there's no way around any part of its spine. By step three all 512 little spine intervals are compulsory. Fourfold has only 64. The cycles count independent ways to go around the entire first graph, including its junctions and connectors. Linked pairs count a different thing, how the designated rectangles pass through one another.

## Where to go next

- **Start small.** [Small clasp](https://okwhynot-wtf.github.io/fractal-mine/#graph-1359) uses 23 maps, the fewest found here. [Lattice shuttle](https://okwhynot-wtf.github.io/fractal-mine/#graph-685) gives twelve independent cycles and quarter turns with just 36 maps.
- **Look for an uneven partnership.** In [Pendant](https://okwhynot-wtf.github.io/fractal-mine/#graph-4791) three frames link each other. A fourth hangs from only one of them. Try hiding that partner.
- **Go above two.** [Star chamber](https://okwhynot-wtf.github.io/fractal-mine/#graph-8299) fits 76 copies at one eighth scale, giving dimension ≈ 2.083. This describes how detail grows with magnification. It doesn't imply a solid or a smooth surface. [Browse the ten examples](https://okwhynot-wtf.github.io/fractal-mine/#atlas?maps=over).
- **Explore the [graph atlas](https://okwhynot-wtf.github.io/fractal-mine/#atlas).** Choose separate frames to exclude contact between any two marked rectangles. Elsewhere, the two members of each reported link are disjoint but other frames may share vertices or edges. The spine and spokes keep the network connected in either case. The diagram records pairwise links only. It cannot detect every way a group of loops might interlock.

## How a layout grows

1. Begin with a rectangle on the integer grid. Pass a second rectangle through its interior and back outside, in a perpendicular plane. Grow two to four frames this way. A new frame can accidentally thread several earlier ones. That's how a chain can close into a ring.
2. Connect each frame to the x-axis by a shortest grid path. Keep the group as it is or repeat it around the axis by half or quarter turns. Merge coincident unit edges. Keep the directed edge orientations consistent across each rotation.
3. Fit the shortest even spine of length **m** ≥ 6 that passes the [round cone checks](loom-study.md). Keep at most 80 unit edges in the initial layout. A longer spine can be chosen later.
4. For each of the **N** edges beginning at **a**, insert a copy using **S(p) = (a + Q Rₓ(θ) p) / m**. Here **Q** turns the x-axis to follow the edge. The roll **θ** is fixed at 70° across the atlas to make comparisons easier. Repeat on every edge. The cone separation gives dimension **log(N) / log(m)** for these single-stage rules. The rolls and an optional second layout can be changed in the viewer.

The recipe itself stores the generating frames. In `g12_242655355526` the first two characters specify version 1, then 2 means a half turn. Read six digits per frame in low/high x, y, z order, subtracting four from each digit. Roundabout starts with the boxes (−2, 0, −2, 2, 1, 1) and (−1, 1, 1, 1, −2, 2).

## What was searched

We tried 810 systematic placements of two crossing rectangles and 18,000 growth attempts with seed 19331. Of these, 175 failed to grow, 6,804 exceeded the edge budget and 3,185 repeated a layout. Comparison includes the original twelve layouts. It ignores spine padding, axial translation, mirrors, spine reversal and quarter turns, comparing the off-axis unit edges.

The 8,646 retained layouts include 331 built with quarter turns, 2,772 with half turns and 5,543 with no imposed turn. In 2,560 the marked frames are all mutually disjoint. The twelve starting points highlight different arrangements, including the matched comparison above. Sorting by distance compares a graph with the closest of the original twelve. Different layouts can still be equivalent as spatial structures. Historical novelty remains open.

**Mine new graphs** grows fresh layouts in the browser. It normally favours symmetry. Each search compares up to five fresh layouts per slot against the original layouts, the current working archive and earlier selections in the batch. It rewards differences in routes, junctions and links, with a small preference for shorter rules. The atlas is a separate survey, so a live search can rediscover an atlas entry. Use **Mine around this** to vary a favourite's roll or spine. Switch to **Grow new lattice graphs** to change the frames themselves.

In four matched runs (seeds 104729–104732), each method scored 180 layouts and kept 36 per run. Novelty selection averaged **35.25 distinct structural profiles** per batch versus **27.75** with random selection. Both averaged about 62 maps per layout. A profile summarises cycles, junctions, degree, link partners, frame contact and bridges. These are the kinds of features used in the search itself. This small comparison measures diversity on those features, leaving visual judgement to the viewer.

### Reproducing the survey

From the [source repository](https://github.com/okwhynot-wtf/fractal-mine), run `node scripts/loom-graphs.mjs --index` to rebuild the [compact atlas](loom-index.csv). Add `--table` to save a local table of measurements. Run `node scripts/check-loom-graphs.mjs` to reconstruct every entry, test prescribed rotations and independently check both directions of each marked link by signed intersections with rectangular disks. Add `--benchmark` to run the random comparison instead. The earlier [roll study](loom-study.md) is still available under **Original 20** and **Roll sweep**.
