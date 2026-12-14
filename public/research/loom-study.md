# Hopf Loom · a field guide

[Open Fractal Mine](https://okwhynot-wtf.github.io/fractal-mine/)

## Three ways in

- **Watch the handover.** Open [Three planes → Five-link chain](https://okwhynot-wtf.github.io/fractal-mine/#loom-14) and press **Recursive journey**. Inside every edge of the three-plane structure is a smaller chain. Inside every edge of the chain the three planes return. Two steps bring back the whole design at 1/192 size. Try [the opposite order](https://okwhynot-wtf.github.io/fractal-mine/#loom-15).
- **Find the hidden link.** In [Three planes](https://okwhynot-wtf.github.io/fractal-mine/#loom-2), choose **Isolate links**. Hide any one coloured frame. The two left behind can separate. Together the three are interlocked. [See the argument](loom-triple.md).
- **Find the routes without a detour.** In [Simple](https://okwhynot-wtf.github.io/fractal-mine/#trial-993), choose **Bottlenecks**, then **1**, **2**, **3**. Compare [Tall centre](https://okwhynot-wtf.github.io/fractal-mine/#trial-1985). The gold intervals identify the edges that every path between the two ends must cross at that step.

For a quieter comparison, open [Fourfold at 0°](https://okwhynot-wtf.github.io/fractal-mine/#loom-9) and [Fourfold at 70°](https://okwhynot-wtf.github.io/fractal-mine/#loom-1). Look at **1 · Layout** and then **2 · Copies**. The turn only becomes visible inside the copies. The layout, links and dimension stay the same. On the first end branch, nine turns of 70° come to seven quarter turns, bringing the uncoloured copy back to its original orientation by symmetry.

## Mining

**Mine around this** can keep both starting layouts and vary their turns, roll patterns and spine lengths. **Mix layouts and alternate** can also change the links themselves. Prefer symmetry guides the search towards common rotations of both stages. Strict checks the actual transformation rules. Unrestricted allows the full range.

Heart a card to keep it in **My finds**. Use **Save variation** after editing. A numbered trial link always refers to the original recipe. **Share** carries edits and journey settings. Session history, hearts and variations stay in the current browser. Export session history as a backup and save individual recipe files to move your favourite variations between devices. The link and bottleneck views are temporary inspection tools. Starting a journey restores the complete network.

The static viewer shows up to three complete replacements. A journey follows one branch, refining nearby copies while keeping the surroundings at finite detail. The zoom number measures the inverse scale along the route. Tube thickness and highlighting are visual aids. A screen crossing alone says little about a link.

## One short rule

Start with a straight line from 0 to 1 along the x-axis. Choose a layout on an integer grid with a spine of length m and N unit edges. Replace the line by the layout, and then each edge by the next layout. For an edge starting at a, choose a rotation Q that aligns the x-axis with its direction. Each replacement uses

**S(p) = (a + Q Rₓ(θ) p) / m.**

The child first rolls around its own spine. This keeps both attachment points fixed. The four patterns use a constant angle, opposite angles on and off the spine, an angle multiplied by one plus the edge's smaller x-coordinate, or alternating signs on successive groups of rotated edges. The return roll acts on the second stage of an alternating recipe.

The Simple and Fourfold layouts follow the *Hopf Loom* reference v0.1.0 and *A general axis-grid construction with prescribed links*. The round containment region allows any child roll. The shape sliders sample angles in half-degree steps. Each recipe exports the actual matrices and translations.

For a single stage the dimension is log(N) / log(m). For alternating stages use the products of both edge counts and both spine lengths. In pick 14 those give 70 × 68 = 4,760 copies at scale 1/(12 × 16), with dimension about 1.6107. The first stage uses Over and under at 45°, the second 0°, with both spines at minimum length.

Each child fits inside a double cone of radius 0.9 min(x, 1−x) in its own frame. The generator checks containment using integer inequalities at both tips and around the waist of each off-axis cell. Rotating a round cone about its axis leaves it unchanged. Nonincident unit lattice cells are separated, and incident cells meet only at their common tip because the taper is less than one. Thus the child interiors are disjoint, also after a full two-stage return. This gives the open set condition used in the dimension formula. The spine survives at every step, so all the original closed rectangles remain in the limiting network, as do their smaller copies. Every layout includes a witnessed linked pair.

## A second dimension hiding on the spine

All five controls under **Same dimension** have 28 edges, three independent cycles, one marked Hopf pair and dimension log(28)/log(8) ≈ 1.6025. The routes through them differ.

| Layout | Required edges at steps 1, 2, 3 | Dimension of the points required by every route |
| --- | --- | --- |
| Simple | 4, 16, 64 | 0.6667 |
| Tall centre | 6, 36, 216 | 0.8617 |
| Offset left and Offset right | 5, 25, 125 | 0.7740 |
| Uneven arms | 6, 36, 216 | 0.8617 |

Here is why. Since the straight spine is itself a route, all compulsory points lie on it. Remove a spine edge from the finite graph and look for a detour. In Simple, four of the eight edges have no detour. Their positions counting from zero are 0, 1, 6 and 7. In Tall centre the positions are 0, 1, 2, 5, 6 and 7.

At each further step, keep just the compulsory subintervals of the previously compulsory intervals. The copies attach only at their endpoints. A detour at any step avoids the interior of that interval and survives forever. Conversely, any path between the ends must visit each compulsory cell, however small. A path has compact image, so it contains the limit of every such nested sequence. Apart from the countable set of subdivision endpoints, this describes exactly the points required by every route.

If b intervals are compulsory, the resulting set therefore has dimension log(b) / log(m), by the disjoint interval interiors. For two stages multiply the two values of b and the two values of m. The viewer checks an edge-deletion calculation against an independent bridge count. The separate circuit measurements treat every unit edge as a one-ohm resistor. They help distinguish how traffic can divide even when the compulsory counts agree.

## Scope of the sweep

Twelve layouts, four turn patterns, eight roll angles and nine even extensions give 3,456 single-layout trials. All 132 ordered pairs of different layouts with the same patterns and angles, extensions 0 and 8, and return angle 45° minus the first angle give 8,448 alternating trials.

Of 11,904 trials, 426 repeated an earlier layout and turn sequence after reducing angles by the shared rotation symmetry. The **Roll sweep** retains 3,078 single and 8,400 alternating recipes. Of those, 1,065 carry a fourfold action and 2,319 a twofold action in the construction. Other equivalences and extra symmetries can remain. The grid is a finite sample of the family.

The first thirteen picks introduce all layouts and both reference controls. The remaining seven use farthest-first selection among nonzero-roll pairs with unextended spines. Each layout gets at most one turn in each role in those seven. The distance compares wiring, division of current, loop partners, a particular three-way link and the distribution of child turns. The first and second stages count for 60% and 40%. Mining uses a related nearest-neighbour score against the evolving archive. A low score cannot prove equivalence. Historical novelty remains open.

Run `node scripts/loom-study.mjs` to regenerate the selection and the list of skipped trial numbers. The [source](https://github.com/okwhynot-wtf/fractal-mine/tree/main/src/families) includes every layout and its directed edge frames.
