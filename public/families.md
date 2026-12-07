# Eight ways into Fractal Mine

Start with **24 current presets: three in each of eight families**. **Prefer symmetry** is selected by default, including for alternating motifs. Change the rotational order, shape and connections, inspect the smaller copies, then mine, save or share a find. **Unrestricted** remains available for asymmetric arrangements.

The **Earlier recipes** collection preserves the original 24 presets, including the supplied necklace and Sixfold reconstructions. Older saved configurations reopen with their original rules.

| Family | What to look for | Current starting presets |
|---|---|---|
| **Necklaces** | A closed ring joins ribs that share two tips; the complete graph repeats along its edges. | Joined necklace, Open necklace, Sixfold necklace |
| **Crowns** | Raised polygonal crowns meet at shared tips. Height and child roll change their nested form. | Fivefold crown, Low crown, Six-point crown |
| **Sculptures** | Tilted copies form a balanced, lobed distribution. A finite envelope makes its shape easier to inspect. | Balanced sculpture, Open sculpture, Fourfold sculpture |
| **Braids** | Rotating strands share two end points. Every strand segment receives a smaller copy of the whole graph. | Three-strand braid, Four-strand braid, Tight weave |
| **Cages** | Ring chambers connect through ribs and optional crossing braces. | Ring chamber, Braced chamber, Tall cage |
| **Networks** | Junction branches repeat around a spine; ring bridges add connections between branches. | Bridged network, Branching junctions, Fivefold web |
| **Links** | Polygonal linked ring pairs attach to a connected scaffold and recur at smaller scales. | Joined Hopf clusters, Fourfold links, Tilted links |
| **Alternating** | Two different motifs exchange descendants through compatible endpoint placements. | Cage → necklace, Crown → braid, Network → links |

## Symmetry and connections

The current symmetric recipes use complete rotational arrangements of both the seed and recursive rules. The checks examine actual coordinates and matrices, rather than trusting a symmetry label. Choose 2-, 3-, 4-, 5-, 6- or 12-fold rotation. Increasing the order or adding braces can require a shallower preview to keep every copy visible.

**Prefer symmetry** guides mining toward symmetric alternatives while allowing occasional asymmetric exploration. **Strict symmetry** accepts only newly mined candidates that pass the independent symmetry check. **Unrestricted** removes that constraint. In the current compiler, the first two options use the same symmetric generating construction; their mining policies differ.

For suitable current families, Prefer symmetry uses 90% symmetry-preserving mutation choices and 10% deliberate unrestricted attempts. Its shortlist aims for at least 80% checked symmetry while preserving family coverage; an accepted unrestricted alternative can occupy one place. It reports when the available candidates cannot meet that balance. The selection score is still distance from the descriptor archive: symmetry receives no novelty-score bonus. Earlier or custom recipes without a supported symmetry witness may yield unrestricted results under Prefer symmetry or no new result under Strict symmetry.

Shared endpoint ports make graph copies meet. Replacement recipes cover every edge; retained-seed linked motifs may also keep ring segments that do not receive their own child copies. These are different construction rules. Neither visible thickness nor a small numerical residual is an exact topology proof. The [mathematical family note](./research/family-guide.md) explains the ideal construction arguments and their limits.

## Make two motifs alternate

Choose **Alternating**, then select Stage A and Stage B from necklace, crown, braid, cage, network and link. A cage → braid recipe has cage → braid and braid → cage rules, with no same-type shortcut. Selecting the same category twice still gives two geometrically different stage variants.

Both stages use compatible ports and complete rotational placement orbits. These recipes retain the seed at each visited address, so their ancestors remain visible. In a link-containing stage, extra ring curves remain part of the connected seed rather than being replaced edge by edge. The rule list and construction mode travel with saved and shared configurations.

## Follow the actual children

The **Recursive journey** reaches the selected child's actual position, orientation and scale at every generation. In an alternating construction, it visits A, then B, then A again. Larger context fades as the view moves inward, then the journey returns.

The scene is a finite adaptive approximation. Expanding a parent includes all its children, but the selected branch receives deeper detail than remote context. This unequal resolution can make the finite display look less symmetric than the generating recipe. Geometry and precision limits may reduce cycle count or local detail, with an explanation shown. Unsupported routes still permit free 3D exploration. The separate local MP4 studio at `film.html` keeps its earlier whole-return-cycle camera path.

Sculptures display a **finite sampled envelope**. Thickness and the surface grid change visible openings and can join nearby samples; they do not prove mathematical tunnels or exact connectivity. Sculpture journeys support replacement recipes. Retained-seed recipes use tubes so their ancestor motifs remain visible.

## Source recipes and exploratory combinations

The current version 2 presets are symmetry-aware constructions. They do not claim to reproduce the archived source maps. Under **Earlier recipes**, the central **Eightfold necklace** and **Copper sixfold** preserve their supplied version 1 formulas and provenance. An eight-piece necklace does not automatically have eightfold rotational symmetry: the archived radial-halfturn necklace guarantees central inversion.

Changing spacing or twist can leave the necklace source construction. Sixfold's source contact parameters couple scale and tilt at a specified height; independently changing them does not retain its contact certificate. Browser arithmetic and thick rendered surfaces do not replace the source arguments. None of the current combinations, earlier presets or mined variations is claimed to be mathematically new merely because it looks unfamiliar.

## Keep and share

**My finds** saves the complete recipe and view in this browser. Export JSON for a backup. **Share** puts the recipe and journey settings in a link; **Save GIF** exports a 120-frame portrait preview. These actions do not publish a find to the curated catalogue. The original 631-entry research survey remains available alongside the current and earlier visual presets.

For assumptions and audit evidence, see the [family mathematical note](./research/family-guide.md), [engine specification](./engine-api.md), [research report](./research/research-report.md), [candidate assessments](./research/novelty-assessment.md) and [symmetry verification receipt](./symmetry-verification.json).

Search size means **36 or 72 attempts**, not a guaranteed number of images. Duplicate, invalid, noncontractive or over-budget variations are filtered out. All accepted finds are available, with up to twelve recommendations first. The gallery initially shows 24; use **Show all finds** at the top or **Show next** below the cards. The result message distinguishes attempts, accepted finds and recommendations. This tab retains the latest 120 finds until reload; save favourites to My finds.
