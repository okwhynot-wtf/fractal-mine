# Recursive Spatial Loop Lab — mathematical engine

The dependency-free ES module entry point is `src/engine/index.js`. The same generator runs in the browser and Node. Matrices are **row-major**, vectors are columns, and angles are radians. No JavaScript expression strings are evaluated when importing a configuration.

## The set equation is part of the configuration

For each type `v`, let `C_v` be its compact seed and let an edge `e: v → w` carry the affine map

`f_e(x) = A_e x + t_e`.

The two supported constructions are different mathematical objects:

* **Replacement**: `K_v = ⋃_(e:v→w) f_e(K_w)`. Finite generation `n` is the image of the seeds along words of exactly length `n`. Closed paths at finite stages can collapse to points in this limit.
* **Condensation / retained seeds**: `K_v = C_v ∪ ⋃_(e:v→w) f_e(K_w)`. Finite approximants retain words of lengths `0…n`. Every seed copy is a subset of the invariant set. This definition guarantees retained paths; it does not by itself guarantee that different paths touch, that linked copies are mutually disjoint, or that the entire set is path-connected.

The scene is the union of the configured initial affine placements of these typed sets. An initial placement is not another recursive map and need not be contractive.

```js
import {generate, analyzeConfig, rotation, scaleMatrix, matMul}
  from './src/engine/index.js';

const configuration = {
  id: 'anchored-two-type',
  name: 'Anchored mutual loops',
  constructionMode: 'condensation',
  components: [
    {id:'a', label:'Horizontal', seed:{type:'circle', center:[1,0,0], radius:1}},
    {id:'b', label:'Upright', seed:{type:'circle', center:[1,0,0], radius:1, normal:[0,1,0]}}
  ],
  rules: [
    {id:'ab', from:'a', to:'b', matrix:matMul(rotation('x', Math.PI/3),scaleMatrix(.42)), translation:[0,0,0]},
    {id:'ba', from:'b', to:'a', matrix:matMul(rotation('y', Math.PI/5),scaleMatrix(.53)), translation:[0,0,0]}
  ],
  initial:[{type:'a'},{type:'b'}],
  depth:5
};
const {curves,stats} = generate(configuration,{samples:64,maxCurves:12000});
const analysis = analyzeConfig(configuration);
```

## Seed vocabulary

`createSeed(seed, samples=64)` returns an array of `{points,closed,label}` paths. Every closed path repeats its first point **exactly** at the end. The renderer should connect these polygonal vertices without interpolating across corners. The continuous analytic seed and its finite polygonal rendering are distinct where appropriate.

| Type | Parameters |
|---|---|
| `circle` | `radius=1`, `center=[0,0,0]`, `normal=[0,0,1]` |
| `ellipse` | `radii=[1,.65]`, `center`, `normal` |
| `polygon` | explicit `vertices:[[x,y,z],…]`, or `sides=5`, `radius=1`, `center`, `normal` |
| `sampled` / `polyline` | `points:[[x,y,z],…]`, `closed=true`; the mathematical seed is the supplied polyline |
| `spline` | `points` control vertices, `closed=true`; uniform Catmull–Rom interpolation |
| `torus-knot` | integer `p=2,q=3`, `majorRadius=1,minorRadius=.35`, `center`, `normal`; coprimality and an embedded torus are the caller's responsibility if interpreting this as a knot |
| `hopf-link` | `radius=1`, `center`, `normal`; two circles `(r cos t,r sin t,0)` and `(r+r cos t,0,r sin t)` before orientation |
| `graph` | `vertices`, `edges:[[vertexIndex,…],…]`; a polyline edge can reference several vertices, and shared indices preserve intended junctions |
| `group` | `seeds:[seed,…]`; one recursive type can carry a whole linked or interconnected motif |
| `parametric` | JSON-safe finite Fourier coefficient arrays `x,y,z`, entries `{frequency,cos,sin}`, optional `offset:[x,y,z]`; alternatively a programmatic `curve(t)` callback on `[0,1]` |

All seeds may also have an outer `matrix` and `translation`. A programmatic parametric callback cannot be persisted in JSON. To persist an arbitrary curve, sample it explicitly and use `sampled`; neither analyticity nor topology between sample points is inferred. Callback-defined curves have no generic rectifiability or analytic bounding certificate.

## Recursive transformations and symmetry

Exports include `rotation(axis,angle)`, `reflection(normal)`, `scaleMatrix(number|[sx,sy,sz])`, `matMul(a,b)`, `applyAffine(map,point)`, `compose(parent,child)`, `screw(axis,angle,pitch,scale)`, and the vector operations in `math.js`.

`compose(parent,child)` means **parent after child**, so a word `e1…en` maps its seed by `f_e1 ∘ … ∘ f_en`. `screw` combines rotation about an axis through the origin with translation `pitch × unitAxis` and uniform scaling. A pure screw motion has scale 1 and is not a Euclidean contraction; recursive screw similarities need a smaller scale.

`symmetryDirections(kind, order)` supplies vertex-direction arrangements for cyclic orders 2 through 12, dihedral arrangements, tetrahedral, octahedral, and icosahedral vertices, or an asymmetric set. A symmetric placement of centres **does not prove** symmetry of the oriented seeds, labels, transition graph, or full attractor. `analysis.symmetry.verified` is therefore false unless an independent argument is supplied outside this generic engine.

## Generation and work budgets

```js
generate(config, {
  depth: 4,                      // integer 0…16
  generations: 'all',            // 'last', 'all', or [0,2,4]
  samples: 64,                   // 8…2048 for generated smooth seeds
  maxCurves: 12000,
  maxPoints: 1200000,
  maxNodes: 120000
});
```

The default generation selection is `last` for replacement and `all` for condensation. Every output curve includes `generation`, `component`, `address`, `pathIndex`, `root`, and `worldScale`. Addresses identify recursion words rather than hashes of geometry; coincident copies can have different addresses. `worldScale` is the Frobenius norm of the accumulated matrix divided by √3: the uniform scale for similarities, and the root-mean-square singular value otherwise. It is a visual tube-radius proxy under anisotropy, not a definition of a mathematical tube neighbourhood.

`stats` reports `curveCount`, `pointCount`, `nodeCount`, `depth`, `generations`, `countsByGeneration`, `mode`, `truncated`, and `limitReason`. A truncated picture is a prefix of the traversal and must not be mistaken for a complete recursion level. A component without outgoing rules has no deeper replacement descendants; its retained seed still remains in condensation mode.

## Convergence and boundedness

If every active map has Euclidean operator norm at most `q<1`, the graph-directed set operator is a contraction in the maximum Hausdorff metric. For replacement this statement on nonempty compact sets requires an infinite outgoing continuation for every relevant type; for condensation nonempty compact seeds supply nonempty sets even at dead ends. The Banach fixed-point theorem then yields the corresponding unique compact invariant sets.

The engine computes singular values by a 3×3 Jacobi diagonalization and independently uses a conservative Gershgorin bound on `AᵀA` for its sufficient contraction test. A failed Euclidean certificate does not prove divergence: the bound may be loose, another norm may work, or grouped iterates may contract.

Let `S` bound every seed about the origin and let `T=max ||t_e||`. The ball

`R = max(S, T/(1-q))`

contains the seeds and is mapped into itself, since `||A_e x+t_e|| ≤ qR+T ≤ R`. Initial placements receive their own `||A_initial|| R + ||t_initial||` bound. Built-in seeds have analytic conservative bounds; arbitrary callback-defined curves do not. All numeric certificates use floating arithmetic with a roundoff margin, **not formal interval arithmetic**.

## Dimension: useful bounds, conditional equalities, and a special exact family

For similarity maps with ratios `r_e`, form the graph matrix

`M(s)[v,w] = Σ_(e:v→w) r_e^s`.

The candidate similarity exponent solves `ρ(M(s))=1` on the part reachable from the initial types. The implementation handles periodic and reducible graphs by strongly connected blocks and Perron iteration. `spectralRadiusBounds` preserves the Collatz lower and upper bounds if iteration has not fully converged; the Lipschitz dimension bound uses the upper endpoint and conservative norm bounds. A numerical similarity-tolerance test is not a symbolic proof of similarity. The exponent is reported separately from any dimension claim. Coincident maps and overlapping images can make the actual Hausdorff dimension much smaller. Equality needs exact similarities and an appropriate graph-directed open set condition, which this engine **does not verify**. An exponent greater than 3 is incompatible with that separation condition in `R³`.

For anisotropic maps, replacing `r_e` by conservative Lipschitz bounds gives an upper-bound exponent, not the affinity dimension. No singular-value-pressure formula or lower bound is claimed. The ambient upper bound is 3.

The retained attractor consists of a countable union of finite seed images plus the homogeneous attractor. With nondegenerate rectifiable seeds and invertible initial placements, its Hausdorff dimension is

`max(1, dim_H(homogeneous attractor))`.

**Common-anchor family.** Suppose every connected rectifiable seed contains `a`, and all recursive maps fix `a`. Every homogeneous coding limit is `a`, since distances shrink at most as `q^n`. The retained set is the union of its seed images and `a`; every seed image is path-connected to `a`. With a nondegenerate seed and nonsingular initial placements sharing the anchor, the retained set is path-connected and has Hausdorff dimension exactly **1**, even when it contains infinitely many geometrically distinct loops. This is an exact mathematical implication of the assumptions. The engine reserves the exact-dimension label for genuine origin/zero-translation algebra and direct analytic seed-origin identities (for example, a radius-1 circle centred at `(1,0,0)` in a plane containing the x-axis). Other floating anchor matches remain numerical witnesses. It does not imply that loop count or first Betti number is automatically infinite: coincident copies can coincide as sets, and extra intersections must be analysed separately.

## Connected port-aligned replacement scaffolds

This construction generalizes the endpoint-fitting principle of Upright Loops without retaining every seed curve.

```js
import {compileScaffold, scaffoldSurvey} from './src/engine/index.js';
const diamond = compileScaffold({
  id:'diamond-scaffold',
  vertices:[[-1,0,0],[1,0,0],[0,.6,.3],[0,-.6,-.3]],
  edges:[[0,2,1,3,0]],
  ports:[0,1],
  roll:Math.PI/3
});
const systematicVariants = scaffoldSurvey(); // 36 reproducible configurations
```

`compileScaffold` requires a connected polygonal graph, two distinct source port vertices `A,B`, and each edge shorter than `|B−A|`. Edge paths may have several vertices; they are split into straight segments for map creation but retained as paths for efficient rendering. For every directed target edge `U→V`, let `r=|V−U|/|B−A|`, choose a rotation `R` taking the source port direction to the edge direction with the specified roll, and define

`f_e(x) = r R(x−A) + U`.

Then `f_e(A)=U` and `f_e(B)=V` **by the construction formula**. `portSimilarity(A,B,U,V,roll)` implements this for arbitrary port axes, including vertical edges; it does not assume horizontal target projections. Optional `rolls` supplies a separate roll per flattened edge.

Let `C` be the connected seed graph and `F` the resulting one-state IFS. Every seed vertex belongs to `F(C)`, because it is an endpoint of an incident edge. Inductively, the source ports belong to every `Fⁿ(C)`. If `Fⁿ(C)` is connected, its images under two maps incident at a seed vertex intersect at that vertex, so the connected incidence graph makes `Fⁿ⁺¹(C)` connected. Thus every finite replacement is connected. Strict contraction gives a compact Hausdorff limit `K`, which is connected because it is a Hausdorff limit of connected compact sets.

A connected attractor of a finite contracting IFS is path-connected. One route is its finite connected covers of arbitrarily small mesh (property S), local connectedness, and the Hahn–Mazurkiewicz theorem. A primary quantitative reference is [Badger and Vellis, *Hölder parameterization of iterated function systems and a self-affine phenomenon*](https://arxiv.org/abs/1910.08850), Theorem 1.1. This claim concerns the one-state compiler family; it is not blindly transferred to arbitrary typed grammars.

The theorem certifies connectedness and path-connectedness of the ideal parametric family. It does **not** show that each seed cycle survives as an embedded circle, determine limit Betti numbers, prove a knot type, verify an open set condition, or turn the similarity exponent into an exact dimension. The stored JSON matrices are floating evaluations of the endpoint formulas; independent arbitrary rounded maps need not satisfy exact identities. `validateScaffold` rechecks that current rules match their construction formulas numerically and invalidates the theorem label after incompatible edits. Configurations explicitly keep this proof scope in metadata.

The survey has 18 theta-graph variants and 18 shared-junction bouquet variants: two, three, or four abstract seed cycles; three heights; and two choices of braid/roll. Theta variants have several paths between common ports, with optional half-turn spatial braiding. Bouquets contain diamond loops in different planes sharing one junction. Seed symmetry does not automatically make the port-frame choices equivariant; no full symmetry claim is made. These are explorations within a known endpoint-aligned IFS paradigm, not claims of mathematical novelty.

`estimateBoxDimension(curves,{resolutions:[4,8,16,32,64]})` gives a descriptive log–log occupancy slope and fit `rSquared` for the **finite sampled point cloud**. It is sampling-, depth-, scale-, and grid-dependent. Its limiting box dimension is zero, so this is a finite-scale descriptor, not a proven attractor dimension. Look for stability across depth and sampling before interpreting it.

## Finite topology and linking

`analyzeFinite(curves, options)` builds a graph from input polygonal segments, splits detected interior contacts, welds vertices within `tolerance`, and computes

`β₀ = number of graph components`, `β₁ = E − V + β₀`.

These are invariants of a **tolerance-welded sampled graph**, not of the analytic curves, solid rendering tubes, or the infinite set. A contact at floating tolerance is a numerical contact candidate, not an exact intersection proof. Collinear overlap candidates make the graph provisional. A projection crossing without spatial contact is not an intersection.

Default budgets are `maxCurves=100`, `maxSegments=12000`, `maxComparisons=1000000` segment-pair examinations, `maxSegmentPairs=250000` expensive distance calculations, `maxPairs=1000` closed-curve pairs, and `maxLinkTotalSegmentPairs=250000` linking pair work. Each linking pair also has `maxLinkSegmentPairs=50000`. The result reports all coverage limits; partial graphs are explicitly provisional. Tube thickness can create apparent contacts and voids absent from the centreline graph.

`linkingNumber(curveA,curveB,{tolerance,maxSegmentPairs})` first checks pairwise polygonal separation, then sums oriented crossings in several generic projections. The reported integer is reliable only when multiple nondegenerate projections agree and the two cycles are separated at the selected tolerance. An axis-aligned separating plane immediately certifies zero linking. Reversing one curve or reflecting ambient space flips the sign. The built-in Hopf orientation has linking number −1; its absolute value is 1.

Nonzero linking is evidence for a linked pair of the sampled cycles. Zero pairwise linking **does not imply unlinking** and cannot detect Borromean, Brunnian, or higher-order linking. No knot-polynomial, Milnor-invariant, ambient-isotopy, complement-homology, or persistent-homology solver is implemented. The engine does not certify tunnel counts of an infinite attractor.

## Validation

Run `node --test tests/engine.test.js`. Tests check composition order, anisotropic singular values and noncontractive shear, closed path handling, graph junctions, shrinking replacement circles, retained generations, common-anchor dimension, work-budget reporting, periodic/reducible spectral matrices, graph-directed exponents, invariant bounds, Hopf linking and orientation/reflection behavior, interior contact splitting, and finite graph Betti numbers.
