# Recursive spatial loop discovery: research and reconstruction

Research snapshot: 6 December 2026, Australia/Sydney. This is a computational research notebook, not a claim of mathematical priority. The catalogue explores explicit parameter families inside established mathematical frameworks. Historical novelty, topology of a limit set, and distance from an internal novelty archive are separate questions.

## Findings that govern the engine

The references are more specific than “smaller loops inside larger loops.” They use exact affine similarities placed along a connected spatial scaffold, together with endpoint or interval-cover conditions that make paths survive infinite replacement. A generic cloud of transformed closed curves does not inherit those conditions.

The important design distinction is between:

1. **Replacement:** `K_i = ⋃_{e:i→j} f_e(K_j)`. The initial drawing is an approximation, and its loops may disappear in the limit.
2. **Retained seed / condensation:** `K_i = C_i ∪ ⋃_{e:i→j} f_e(K_j)`. Every generated copy of each seed curve remains present. The result is an inhomogeneous graph-directed attractor.
3. **A finite display:** tubes or line segments generated to a chosen depth. Its topology can differ from either infinite object; tube radius can create additional intersections.

These models should remain explicitly selectable and separately labelled. In particular, if `f(x)=rx`, `0<r<1`, and the starting seed is a circle, replacement converges to the single point `{0}`. Closed finite loops do not prove an infinite loop.

## Reference reconstruction: Upright Loops

Authoritative inputs: [definition](https://okwhynot-wtf.github.io/upright-loops/definition.html), [rational/radical recipe](https://github.com/okwhynot-wtf/upright-loops/blob/3e66787ca1862fbe2f1d1a9a937dd705618ad8b8/data/upright-loops.json), and [results and evidence boundaries](https://okwhynot-wtf.github.io/upright-loops/results.html). The local [runnable reconstruction](reference-configs/reference-upright-loops.json) converts the original data to the engine schema without changing the rule.

### Scaffold

The source ports are `A=(-1,0,0)` and `B=(1,0,0)`. Fifteen vertices support sixteen directed edges, arranged as two eight-edge cycles sharing vertex 4:

| Vertex | Coordinates |
|---|---|
| 0 | `(-1,0,0)` |
| 1 | `(-4/5,-2/5,-1/20)` |
| 2 | `(-1/2,-1/2,1/20)` |
| 3 | `(-1/5,-2/5,-1/20)` |
| 4 | `(0,0,0)` |
| 5 | `(-1/5,2/5,-1/20)` |
| 6 | `(-1/2,1/2,1/20)` |
| 7 | `(-4/5,2/5,-1/20)` |
| 8 | `(1/5,-2/5,1/20)` |
| 9 | `(1/2,-1/2,-1/20)` |
| 10 | `(4/5,-2/5,1/20)` |
| 11 | `(1,0,0)` |
| 12 | `(4/5,2/5,1/20)` |
| 13 | `(1/2,1/2,-1/20)` |
| 14 | `(1/5,2/5,1/20)` |

The directed cycles are `0→1→2→3→4→5→6→7→0` and `4→8→9→10→11→12→13→14→4`. As an abstract finite graph this has `β₀=1`, `β₁=16−15+1=2`. These are scaffold invariants, not a computation of the infinite attractor's homology.

### Similarities

For each directed edge `U→V`, put

```text
e = V-U;   L = ||e||;   v = e/L
w = (-v_y,v_x,0) / sqrt(v_x²+v_y²)
n = v × w
R = [v | n | -w]                 (columns)
r = L/2
t = (U+V)/2
f(x) = r R x + t.
```

This supplies all sixteen rotation matrices and translations unambiguously, rather than fitting a rendering. Each map sends A and B to its assigned edge endpoints. All rotations have determinant +1. The transverse roll is +90°; its half-angle tangent is 1. Eight edges give `r=9/40`, and eight give `r=√11/20`. No uniform single scale describes the entire rule.

Our independent reconstruction from vertices agrees with the stored decimal matrices to less than `5×10⁻¹⁶`; the endpoint and rotation checks are recorded in [reference-verification.json](reference-verification.json). The ratios are strictly below one analytically, so existence, uniqueness and boundedness follow from the contraction theorem.

### What follows, and what remains open

The graph supplies an A-to-B walk. Replacing each traversed edge by an appropriately oriented similarity image of a continuous A-to-B path defines a contraction on the complete space of such paths. Its fixed path lies in K; concatenating edge paths around either graph cycle yields a closed continuous path. An address-path construction connects these paths to every point of K. This establishes path-connectedness from endpoint matching and contraction, not from a thickened image. It does **not** establish that the two closed paths are simple embedded circles.

The reference reports stronger original arguments: Hausdorff dimension `1.706651480477436…`, two excluded axial bores of radius `1793/10000`, nontrivial loop winding, Assouad dimension 3, and failure of open-set/weak-separation conditions. Those all-scale claims rely on the source's arithmetic, homological and separation arguments. We have not independently reproduced those complete proofs. The independently computed similarity equation is

```text
8(9/40)^s + 8(√11/20)^s = 1.
```

Without the additional proof, its root is an upper bound, not automatically the Hausdorff dimension. The source itself leaves additional first-level contact points unresolved, despite classifying which pairs meet. Neither apparent weaving nor close numerical points settles that issue. The straight polygonal edges of the scaffold are not asserted to lie literally in K.

The full spatial symmetry group is unclassified here. The visible balance between the two loops must not be called a rotation group without checking the maps or the attractor. An attempted half-turn about the z-axis fails to permute the maps. A search among all 48 signed-coordinate permutation matrices found only identity conjugacy for this presentation; that does not rule out other symmetries or another IFS presentation of the same set.

## Reference reconstruction: Three Rings

Authoritative inputs: [definition](https://okwhynot-wtf.github.io/rotational-seed-fractals/definition.html), [exact rational recipe](https://github.com/okwhynot-wtf/rotational-seed-fractals/blob/5f8a65b87122c38e260ed74f982fb73a94ba4f3a/survey/open-center-m3-q1_2.json), and [paper](https://okwhynot-wtf.github.io/rotational-seed-fractals/paper.html). The [runnable configuration](reference-configs/reference-three-rings.json) preserves all 117 maps.

Let

```text
G = [[0,0,1], [1,0,0], [0,1,0]],    G(x,y,z)=(z,x,y).
P0=(-2,-1,0), P1=(2,-1,0), P2=(2,1,0), P3=(-2,1,0).
R0 = polygon(P0,P1,P2,P3);  Rj=G^j R0, j=0,1,2.
b0 = segment((0,-1,0),(0,-1,-1));  bj=G^j b0.
Γ = union of the three rectangles and the three bridges.
```

The selected rectangle triple has Borromean geometry: the three loops collectively form a nonsplit link although every pair is unlinked. Bridges are part of the connected graph, not part of that selected link. Splitting long edges at bridge endpoints gives **18 vertices and 21 edges**, so the seed graph's cycle rank is **4**, not 3. The additional graph cycle comes from the cyclic connection of the three rings.

For a coordinate-axis direction d, select the first standard basis vector h perpendicular to d. Form `w=d×h` and `F(d)=[d | w | d×w]`. Define

```text
T = [[1,0,0], [0,3/5,-4/5], [0,4/5,3/5]]
Q(d) = F(d) T F(e1)^T
c0 = (0,-1,0).
```

The roll angle has `tan(θ/2)=1/2`, hence `cos θ=3/5`, `sin θ=4/5`. Divide each base rectangle edge and b0 into segments of length 1/3: respectively `12,6,12,6,3` pieces. If p and q are the endpoints of one piece, the base map is

```text
f(x) = (1/12) Q(d)(x-c0) + (p+q)/2.
```

Include `G^j f G^(-j)` for j=0,1,2. There are `3×39=117` distinct maps, all of ratio 1/12. The first is

```text
A0 = [[1/12,0,0], [0,1/20,-1/15], [0,1/15,1/20]]
t0 = (-11/6,-19/20,1/15).
```

This is exact C3 invariance; the full symmetry group is not determined. All affine coefficients are rational. Our independent [Fraction-based audit](exact-reference-audit.py), which does not import the upstream constructor, verifies all 117 proper rotations, 234 endpoint images, map distinctness, C3 conjugacy, exact interval coverage and the finite seed geometry. See [the receipt](exact-reference-verification.json).

### An independent explanation of the main guarantees

Every map sends a source interval contained in Γ onto an assigned subinterval of Γ. These target intervals cover Γ. Therefore `Γ⊆F(Γ)` and the iterates form an increasing sequence whose closure is K. Consequently the original closed rectangles remain literally in K. Each child graph attaches to Γ along its target interval. For a point with an infinite address, connect successive address ports using the scaled finite graph; lengths are bounded by a geometric series with ratio 1/12. Thus K is path-connected. The exact interval-cover checks verify the finite premises of this argument.

Our exact audit also finds that Γ is at distance 1 from the origin, distance `1/√2` from the diagonal axis, and at most `√10` from each relevant source interval. If X lies within δ of Γ, every image `f_i(X)` lies within `(δ+√10)/12` of Γ. Choosing `δ=√10/11` makes that neighbourhood invariant. This proves the empty origin ball and axial cylinder bounds

```text
dist(0,K) ≥ 1-√10/11 = 0.7125202127…
dist(K,{(t,t,t)}) ≥ 1/√2-√10/11 = 0.4196269939… .
```

It proves an opening in the infinite set, not merely in a render. Other branches can enter the transformed opening of a smaller copy, so it does not establish that every nested opening is globally empty.

For dimension, 117 equal-ratio covers give `dim_H K ≤ log(117)/log(12)`. A radius-3 invariant ball exists because all affine translation norms are at most 11/4. The audit verifies a chosen 36-map subsystem whose radius-1/4 child balls have centre distances squared at least `81/200 > 1/4`; these balls are disjoint. The strong separation condition therefore yields

```text
1.4421141087… = log(36)/log(12)
             ≤ dim_H K
             ≤ log(117)/log(12) = 1.9164397726… .
```

This reasoning does not assume the open set condition for all 117 maps. We did not independently rerun the source's Fox-colouring certificate for the Borromean triple; that particular link classification is sourced to its [link verifier and report](https://github.com/okwhynot-wtf/rotational-seed-fractals/blob/main/research/LINK_CHECK.md). The dimension bounds and axial opening were independently checked as described above.

## Threaded Loops in gold, Open Counterflow, and Nested Infinities

The [gold study documentation](https://okwhynot-wtf.github.io/upright-loops/media.html#threaded-loops-in-gold) identifies a **separate 29-similarity construction**, visualized as finite opaque capsules. Its public [media receipt](https://github.com/okwhynot-wtf/upright-loops/blob/main/verification/media-gold.json) gives recipe SHA-256 `f004d213fa0466e1bd1b5fc367a113a4a6010c7619875874163a8f243eeea173`. The exact generating recipe was not located in the inspected public tree or release. Map count and loop/connector structure are known, but a complete mathematical reconstruction of the gold film is unavailable from those public materials.

A related public recipe, **Open Counterflow**, has hash `11c8fd39e96d622c10fdc61d5463c30d1fc4c8d2b7abaa8963856c93ca899638`. This is different; it must not be labelled the gold film's exact recipe. Its [configuration](reference-configs/reference-open-counterflow.json) is nevertheless an especially relevant comparison object. Two disjoint 14-edge polygon loops in perpendicular planes are joined by one bridge of length 2/15. The coordinates, edge list and frame axes are preserved in the export. For each edge use

```text
v=(V-U)/||V-U||, w=(a×v)/||a×v||, n=v×w
c=(1-q²)/(1+q²), s=2q/(1+q²)
R=[v | cw+sn | -sw+cn], r=||V-U||/2, t=(U+V)/2.
```

Its fourteen left-loop rolls have q=2/3, the fourteen right-loop rolls q=−2/3, and its bridge q=0. The observed contraction range is approximately 0.03486509 to 0.20308728. Its one-state similarity root is approximately 1.65986551; this alone is not an exact Hausdorff-dimension claim.

The reference site now also links **[Nested Infinities](https://okwhynot-wtf.github.io/upright-loops/nested-infinities/)**. It couples those 29 maps F with a separate 42-map rope family G:

```text
L = ⋃ F_i(R),       R = ⋃ G_j(L).
```

Two steps give 1218 similarities in either state, with composed matrices `A_F A_G` and translations `t_F+A_F t_G`. Its [engine configuration](reference-configs/reference-nested-infinities.json) retains the typed one-step representation. The source proves path-connectedness using common ports and a coupled path operator, and protects disjoint closed-path witnesses with cylinder-ball separation. Source-reported loop linking is −1; rope pair linking is +1 under specified auxiliary closures. Simplicity of the closed paths and a complete braid classification are not established. Its dimension upper bound uses `(Σr_F^s)(Σr_G^s)=1`, giving approximately 1.65627495. **Mutual recursion alone is already present in the supplied reference corpus.** [Construction argument](https://github.com/okwhynot-wtf/upright-loops/blob/main/research/nested-infinities/construction/CONSTRUCTION.md).

## Literature and computational precedents

The following are primary papers, authors' repositories, or official project sources. They establish meaningful comparison families; the search was not an exhaustive bibliographic or equivalence classification.

| Work | Relevance and boundary |
|---|---|
| Hutchinson, *Fractals and Self Similarity* (1981), [author-hosted paper](https://maths-people.anu.edu.au/~john/Assets/Research%20Papers/fractals_self-similarity.pdf) | Contracting set operators, unique compact attractors and similarity dimension. This supplies convergence, not automatic connectivity or knot persistence. |
| Mauldin–Williams, *Hausdorff Dimension in Graph Directed Constructions* (1988), [author-hosted paper](https://sites.math.unt.edu/~mauldin/papers/no67.pdf) | Multiple mutually recursive types and spectral-radius dimension equations. Separation hypotheses matter. |
| Fraser, *Inhomogeneous self-similar sets and box dimensions* (2012), [paper](https://arxiv.org/abs/1301.1881) | Retaining seed geometry is an established condensation-set mechanism. Upper and lower box dimensions need care. |
| Fraser, *Inhomogeneous attractors and box dimension* (2024), [paper](https://arxiv.org/abs/2407.08404) | Overview of condensation orbits and unresolved dimension behaviour; directly relevant to preserved-loop mode. |
| Fletcher–Stoertz, *Genus 2 Cantor sets* (2022), [paper](https://arxiv.org/abs/2009.12427) | Recursive double-torus / figure-eight arrangements are prior art. Their limit is a Cantor set, unlike a path-connected loop network. |
| Wen, *Fractal necklaces with no cut points* (2022), [paper](https://arxiv.org/abs/2105.00407) | Connected necklace IFSs and criteria excluding cut points. A necklace appearance is insufficient to assert these hypotheses. |
| Tetenov–Kamalutdinov–Vaulin, *Self-Similar Jordan Arcs Which Do Not Satisfy OSC* (2016 preprint), [paper](https://arxiv.org/abs/1512.00290) | Spatial endpoint matching can coexist with singleton intersections and failure of OSC. OSC failure does not imply extra crossings. |
| Dai–Rao–Zhang, *Space-filling curves of self-similar sets (II): Edge-to-trail substitution rule*, [paper](https://arxiv.org/abs/1511.05411) | Graph skeletons and edge substitutions provide established methods for continuous parametrizations. |
| Fathauer, *Fractal Knots Created by Iterative Substitution* (2007), [paper](https://archive.bridgesmathart.org/2007/bridges2007-335.pdf) | Whole-knot copies replacing subregions, with symmetry and repeated crossings. Recursive knot imagery and substitution are established. |
| Fathauer, *Some Three-dimensional Self-similar Knots* (2010), [paper](https://archive.bridgesmathart.org/2010/bridges2010-103.pdf) | Truly spatial recursive knot designs using nested surfaces and connector strands. These need not be finite homogeneous similarity IFSs. |
| Burkholder, *Brunnian Weavings* (2010), [paper](https://archive.bridgesmathart.org/2010/bridges2010-263.pdf) | Iterative Borromean/Brunnian weavings already exist. Three-component higher-order linking is a critical baseline. |
| Hinojosa–Verjovsky, *Homogeneity of Dynamically Defined Wild Knots* (2005/2006), [paper](https://arxiv.org/abs/math/0508540) | Pearl-necklace reflection/Kleinian constructions produce wild knots. Sphere inversions differ from Euclidean affine reflections in this engine. |
| Hinojosa et al., *Wild knots embedded in the Menger Sponge* (2026 preprint), [paper](https://arxiv.org/abs/2602.20384) | Even wild knot containment is not by itself a new phenomenon. Preprint status and the specific embedding mechanism should be preserved. |
| Meilhan, *Linking number and Milnor invariants* (2018), [author's exposition](https://arxiv.org/abs/1812.03319) | Pairwise Gauss linking numbers miss Borromean linking; higher-order invariants are needed. |
| Ruan–Xiao, *The connectedness of Sierpiński sponges with rotational and reflectional components and associated graph-directed systems* (2025), [paper](https://arxiv.org/abs/2204.09219) | Rotated/reflected spatial IFS families and finite intersection criteria are established under their hypotheses. |
| Bandt–Mekhontsev, *New relatives of the Sierpinski gasket* (2018), [paper](https://arxiv.org/abs/1801.08325) | Computational search, contact structure and local geometry distinguish examples beyond their common dimension. |
| Bandt, *Elementary Fractal Geometry 7* (2025), [paper](https://www.mdpi.com/2504-3110/9/12/762) | Magnification-flow algorithms and an invitation to spatial exploration. This supports an experimental atlas, not priority for a particular recipe. |
| IFStile, [official project](https://ifstile.com/), [source/examples](https://github.com/mekhontsev/ifstile) | Existing affine graph-IFS discovery, analysis and 3D viewing tool. Its examples are a comparison corpus. Its catalogue has not been exhaustively imported or matched here. |
| Lehman–Stanley, *Abandoning Objectives: Evolution Through the Search for Novelty Alone* (2011), [primary publication](https://doi.org/10.1162/EVCO_a_00025) | Archive-relative behavioural novelty via neighbour distances; inspiration for the search method, not a measure of mathematical originality. |
| Fathauer's [Fractal Knot Compendium and references](https://mathartfun.com/FractalKnots/Refs.html) | Existing artistic examples and additional substitution literature. Compare exact replacement rules rather than only thumbnails. |
| Segerman, *Fractal graphs by iterated substitution*, [author manuscript](https://math.okstate.edu/people/segerman/papers/fractal_graphs.pdf) | Embedded graph substitution allows junction degrees above two. It is a direct comparison for the graph-seed and connected-scaffold experiments; higher connectivity is not a new ingredient by itself. |
| Tetenov, *Self-similar Jordan arcs and the graph directed systems of similarities* (2006), [primary publication record](https://www.mathnet.ru/eng/smj921) | Multizippers supply an established endpoint-matching framework. A general connected graph scaffold need not satisfy the stronger Jordan-arc hypotheses. |

Antoine's necklace is a mandatory conceptual control: finite stages contain linked solid tori while the limiting set is totally disconnected. The distinction between the topology of nested neighbourhoods and the topology of their intersection is central. The genus-2 paper above supplies a modern primary construction in this tradition. “Recursive toroidal” should not be used as a synonym for “connected loops in the limit.”

## Mathematical framework for the search

Use a finite directed type graph. An edge e from i to j means that type i contains a transformed copy of type j. Store `f_e(x)=A_e x+t_e`, with the complete row-major 3×3 matrix and vector, not only Euler-angle controls. This supports proper rotations, reflections, anisotropic scales, shears and screw-plus-contraction transformations. A screw with nonzero pitch and no contraction is not a contracting IFS map.

Let `q=max_e ||A_e||₂`. If q<1, the graph-directed operator is a contraction in the maximum Hausdorff metric, provided every replacement type has an outgoing rule. It has a unique compact fixed tuple. A simple global radius is `R≥T/(1−q)`, where `T=max ||t_e||`; condensation additionally needs R to contain all seed sets. Matrix determinant magnitude or eigenvalue radius alone is **not** a sufficient Euclidean contraction test for a general anisotropic/sheared matrix. The largest singular value is the relevant quantity.

For similarities, define `M(s)_{ij}=Σ_{e:i→j} r_e^s`. The spectral equation `ρ(M(s))=1` gives a similarity-dimension candidate, with relevant reachable strongly connected components considered separately when the graph is reducible. It is an upper-bound calculation unless appropriate separation assumptions or another theorem justify equality. Nonuniform affine maps require singular-value pressure bounds or conservative Lipschitz bounds; a single effective radius should not be passed off as a similarity ratio.

For a finite smooth/polygonal condensation seed C in a one-state system, the inhomogeneous attractor is the union of the homogeneous attractor and all finite-word copies of C. Therefore its Hausdorff dimension is `max(dim_H K_hom, dim_H C)`, by countable stability, even where box dimensions behave differently. This statement does not establish the unknown homogeneous dimension. Typed systems require the reachable seed types and homogeneous states to be included.

If all maps fix a common point p, every homogeneous attractor state collapses to p. If all retained seed loops pass through p, their generated union remains path-connected and has Hausdorff dimension one for smooth/polygonal seeds. This can be visually rich and topologically interesting, but does not demonstrate a new noninteger-dimensional family. A Hawaiian-earring resemblance is not a homeomorphism classification without intersection control.

Typed syntax can also conceal a simpler geometric system. If all types have the same condensation seed C and the same multiset of outgoing affine maps, with only their target labels differing, the diagonal tuple `(K,...,K)` obtained from the corresponding one-state equation is a fixed tuple. Uniqueness then forces every type attractor to equal K. Distinct initial placements can still give a visually rich union of copies. Type count, recurrence period and graph signatures must therefore be read as **grammar descriptors**, not proofs of distinct geometric components. A practical next normalization is a partition refinement using exact seed descriptions and map-target blocks; complete affine-conjugacy or topological-equivalence testing is much harder.

### Connected port-scaffold family implemented in the engine

The added scaffold compiler takes a connected finite graph Γ, two distinct vertices A and B, and one similarity for every oriented segment U→V. It uses `f(x)=U+r R(x−A)`, where `r=|V−U|/|B−A|<1`, R sends the source-port direction to the target-edge direction, and an optional roll is about that target direction. Thus f(A)=U and f(B)=V by construction. Every vertex of Γ persists in F(Γ). Inductively, the copies of Fⁿ(Γ) meet according to the connected edge-incidence graph, so every Fⁿ(Γ) is connected. Their compact Hausdorff limit is connected. A connected attractor of a finite contracting IFS is path-connected; a modern primary treatment is [Badger–Vellis, *Hölder parameterization of iterated function systems and a self-affine phenomenon*](https://arxiv.org/abs/1910.08850).

This proves the property of the **ideal parametric formulas**. Exported floating matrices are numerical evaluations, and the engine checks their agreement with those formulas; it does not provide interval certification of every imported decimal matrix. The theorem does not imply simple closed loops, fixed Betti numbers, separation, or knottedness of the limit. These are stronger requirements than path-connectedness.

### Additional direct comparison cases

The concentric-circle control has an exact published family-level match: [Lapidus–Radunović–Žubrinić, *Zeta functions and complex dimensions of relative fractal drums*, Example 4.26](https://arxiv.org/abs/1603.00946) studies circles with radii aᵏ. Closing that union adds the origin. This is an established self-similar nest, regardless of decorative rotations of its circular seed.

The reference author's [Counterwound Helical Lace construction report](https://github.com/okwhynot-wtf/counterwound-helical-lace/blob/codex/helical-lace/counterwound-helical-lace/REPORT.txt) is another close mechanism-level baseline: an eight-map spatial endpoint zipper with four proper and four reflected similarities, and two contraction ratios `sqrt(33−16sqrt(3))/10` and `sqrt(73)/20`. The report gives a path-connected nonplanar construction and a similarity-dimension upper bound, without claiming its exact dimension. Thus screw-like arrangement, reflection, unequal scaling and endpoint attachment are already combined in a public construction. Our recipes require comparison of their actual maps and contacts, not novelty credit for those ingredients alone.

## Validation and interpretation rules

- **Closedness:** an affine image of a closed parametrized curve is closed at every finite word. Invertible affine maps preserve embeddedness of an individual simple curve. Distinct copies can still meet.
- **Connectivity:** compute finite graph connectivity only after splitting genuine intersections. Near-point merging is a tolerance-dependent approximation. For the limit, seek endpoint-matched path operators, retained connected scaffolds, invariant disjoint enclosures, or a theorem whose assumptions have been checked.
- **Betti numbers:** `β₁=E−V+β₀` is valid for the specified finite graph. A tube or voxel complex has radius- and resolution-dependent homology. Neither is automatically the singular homology of the attractor.
- **Linking:** calculate an integer invariant only for disjoint closed components. Reject or mark uncertain when separation is near numerical tolerance. A robust nonzero linking number proves nontrivial linking; zero does not prove an unlink. Reflections reverse the sign of oriented linking when component orientations are transported.
- **Persistence across scales:** for a nonintersecting seed link retained in condensation mode, every invertible affine image carries the same link type (or its mirror for orientation reversal). It does not follow that different address copies are disjoint or mutually linked. Replacement mode needs a separate limit-path/separation argument.
- **Tunnels and voids:** an excluded ball/cylinder bound proves clearance. A visible dark region or void in a tube mesh is insufficient. Homology of the complement can matter even when the set itself is totally disconnected.
- **Symmetry:** group-orbit placement is not sufficient if type rules or initial states break equivariance. Establish map conjugacy plus seed/type compatibility, or label symmetry as a prescribed arrangement. Full spatial symmetry may exceed or fall below a nominal construction label.
- **Finite dimension fits:** box-counting on sampled curves depends on sample spacing, depth, tube radius and fit window. Report the scales and fit quality. Never label that number “the Hausdorff dimension.”

## Novelty assessment by experiment family

| Requested experiment | Closest established mechanism | What could distinguish a serious candidate |
|---|---|---|
| Two mutually recursive loops | Graph-directed IFS; Nested Infinities | Protected cross-state linking with an independently verified contact structure. |
| Three mutually recursive loops | Multi-type Mauldin–Williams systems; Brunnian weavings | A verified higher-order link invariant surviving type transitions. |
| Four tetrahedral loops | Polyhedral group orbits and recursive link substitution | Interaction between exact tetrahedral equivariance and different link classes. |
| Five pentagonal loops | Cyclic similarity systems and necklace constructions | A contact/link pattern not explained solely by C5 placement. |
| Nested loops sharing a vertex | Condensation sets; Hawaiian-earring-like constructions | A classified family of limit contacts or complement invariants, with collapse controls. |
| Nested loops without shared vertices | Inhomogeneous IFS; Antoine-type visual motifs | Rigorous distinction between separated closed components and a connected replacement limit. |
| Alternating orientations | Typed substitution and orientation groups | A type-dependent persistent chirality or link-sign phenomenon. |
| Screw recursion | Contracting similarities with axial translation | Proven contact transitions or linking stability over a parameter interval. |
| A loop generating a linked pair | Knot/link substitution and condensation | Whether parent/descendant linking differs from the seed-internal linking. |
| Linked pair generating opposite types | Coupled graph-directed link systems | A certified cross-state invariant or structural transition. |
| Unequal component scaling | Graph-directed weighted dimension matrices | Stable topology while dimension or separation changes in a controlled way. |
| Broken rotational symmetry | General affine graph IFS | New structural behaviour that persists away from a symmetric special case. |

These rows identify searches and comparisons, not proof that any combination is unstudied. For an individual candidate, the first reasonable status is **variation of established mechanisms; exact recipe not located; historical novelty unresolved**. A high internal novelty score should never upgrade that status automatically.

## Novelty search design and further proof targets

Archive novelty should measure behavioural descriptors such as type-graph structure, cycle rank, linking distribution, scale heterogeneity, reflection fraction, anisotropy, occupied-volume distribution and multi-scale contact statistics. Standardize descriptor ranges and use distances to a permanent archive plus the current population. Deduplicate exact recipes and obvious global similarity transforms before rewarding distance. Maintain separate visual and topological descriptors so adding more curves is not a shortcut to success. Store the PRNG seed, mutation ancestry, descriptor definition and search parameters for every run.

The archive cannot certify novelty in literature. It can still reveal promising **families**: an open parameter region with stable linking, a boundary where connectedness changes, a transition between chiral and achiral behaviour, or type cycles with distinct dimension bounds. Follow such findings with interval arithmetic, exact endpoint constraints and persistent separating tubes before increasing the recursion depth.

The strongest next mathematical projects are (i) a graph compiler enforcing common-port/retained-interval hypotheses, (ii) exact or outward-rounded cylinder intersection bounds, (iii) higher-order link certification for Brunnian candidates, and (iv) similarity/conjugacy reduction of recipes before novelty comparison. Broad random imagery is a weaker outcome than one small family with a verified structural transition.

## Reproducibility and scope

Run these from the project directory:

```text
node public/research/reconstruct-references.mjs
python public/research/exact-reference-audit.py
node public/research/reduce-types.mjs
node public/research/assess-shortlist.mjs
```

The first recreates four baseline configurations and checks exported matrices numerically. The second uses only Python's standard library and exact rational arithmetic for the Three Rings finite premises. The last two analyze the saved catalogue's current shortlist and produce the [candidate-specific novelty assessment](novelty-assessment.md) and sufficient type-equivalence audit. All have been executed successfully. The snapshots, source commit IDs and SHA-256 hashes are retained; original licence notices are in [ATTRIBUTION.md](ATTRIBUTION.md).

Search routes included arXiv, author-hosted papers, Bridges proceedings, GitHub source trees, IFStile and the two reference projects' own research bibliographies. Queries covered graph-directed IFS dimension, fractal necklaces, recursive knots, linked-loop fractals, Brunnian weaving, higher-order linking, inhomogeneous attractors and novelty search. No exhaustive theorem-equivalence solver, complete IFStile corpus comparison, exact Gold film recipe, or independent review of all upstream all-scale proofs was obtained. These are explicit boundaries of this initial research pass.
