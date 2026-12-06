# Recursive Spatial Loop Lab: discovery record

This is a reproducible first exploration, not a claim of new mathematics. The catalogue contains **631 evaluated configurations**, **311 systematic cells**, **320 novelty-search offspring**, and **160 archive members**. All twelve requested experiments are represented. The shortlist contains twenty configurations selected for family coverage and descriptor separation, not only curve count.

## Construction semantics

For each type v, the retained-seed equation is K_v = C_v ∪ ⋃_{e:v→w}(A_e K_w + t_e). The root object is the union of the configured affine root placements of these type sets. The homogeneous replacement counterpart omits C_v. This distinction matters: affine images of a closed seed are closed at every finite generation, but the homogeneous limit may contain no loop at all. The twelve initial families use retained-seed (condensation) semantics; the endpoint-matched scaffold family explicitly uses homogeneous replacement semantics. The viewer can display either convention.

For q = max ||A_e|| < 1, the graph-directed operator is a contraction on a product of compact-set spaces in the maximum Hausdorff metric. Its fixed set is unique. An invariant-ball bound is R = max(seed radius, max ||t_e||/(1−q)), propagated through the initial placements. The implementation computes a conservative matrix-norm bound with a roundoff margin. This is an analytic sufficient condition evaluated numerically, not an interval-arithmetic formal proof.

## Search method and reproducibility

Run `npm run discover -- --seed=20261206 --rounds=8 --population=40` from the project directory. The base survey contains 240 cells: twelve families × four scales × five motif bundles. Within each bundle, twist, offset, and seed type change together; this grid does not isolate their individual causal effects. A further 35 controls cover C2–C12, tetrahedral/octahedral/icosahedral vertex arrangements, reflection partners, and a spatial graph seed. There are also 36 endpoint-matched replacement graph configurations, built by mapping an ordered source-port pair onto every scaffold edge. These are closer to the supplied Upright Loops mechanism; their connectivity certificate is checked against the actual matrices. The search uses seeded pseudo-random mutations of parameters and seed type.

Novelty is the average distance to the eight nearest descriptors in the archive and current cohort. Distances use fixed normalization and fixed weights, avoiding rescaling the objective as the population changes. Tournament selection uses novelty only. Archive insertion requires a minimum descriptor distance of 0.025, with capacity 160. At capacity, a newcomer can replace a member of the closest archive pair when doing so improves minimum spacing. Scores displayed in the catalogue are recomputed against the final archive. This is an archive-based novelty search, not a visual-complexity objective. At each offspring there is a 35% attempt to change the grammar: rewire a target, add or remove an edge, add a reachable type, or replace one seed. Edited graphs survive in descendants. The run contains 177 graph-mutated configurations and 131 distinct coloured graph signatures. Canonicalization is exact up to seven types; above seven a Weisfeiler–Lehman invariant can collide. This is bounded graph exploration, not an exhaustive grammar synthesizer.

Before constructing novelty descriptors, exact syntactic bisimulation merges type equations with identical serialized seeds and identical affine-map/target-class sets. Repeated union maps are removed. No rounding is used, and unrecognized equivalences remain separate. Thus duplicated type names do not earn structural novelty. Root placements remain part of the geometric object. Candidate notes and quotient metrics expose each reduction. The 24 descriptors describe quotient seed cycles/junctions/knotted and linked motifs, the directed type graph (including strongly connected components and recurrence period), singular-value anisotropy, reflections, offsets, and coarse sampled geometry. Seed and grammar invariants are **not** Betti numbers of the infinite set. No descriptor proves historical novelty or topological inequivalence. Geometry descriptors are resolution-dependent.

Random seed: 20261206. All source SHA-256 hashes, finite geometry budgets, per-round archive history, raw candidate records, ancestry, final archive IDs, and selected IDs are in `catalogue.json`. Configuration files are standalone and contain every matrix and translation. SVG previews are actual orthographic projections of generated finite polylines, with visible caps labelled.

## Validation summary

631 of 631 configurations pass the sufficient contraction test. 0 evaluations reached a geometry budget; such candidates are excluded from shortlist selection. Finite validation for shortlisted configurations uses depth 1, 32 samples per analytic loop, and explicit pair/segment caps. A partial check cannot certify the absence of other contacts or links. Discrete linking estimates are accepted only when the polygon pair is disjoint and the numerical method reports reliability. The smooth original curve requires additional approximation-error control.

For similarity maps, the reported pressure exponent solves ρ(M(s)) = 1, where M_vw(s) sums r_e^s over edges v→w. Equality with Hausdorff dimension requires appropriate separation; no generic open set condition is established here. The reported value is an upper-bound parameter, not a measured Hausdorff dimension. For anisotropic maps only the Lipschitz-norm upper bound is used. For rectifiable retained seeds, dimension is max(1, dimension of homogeneous counterpart).

Two exact controls deliberately expose the difference. The anchored bouquet has homogeneous attractor {0}; its retained countable union of shrinking loops is path-connected and has Hausdorff dimension 1. Concentric shells also have homogeneous attractor {0}; their retained set has dimension 1 and countably infinitely many connected components. More maps do not make these controls higher-dimensional. The linked nursery retains a Hopf pair inside every nonsingular affine image of its pair seed, but global embedding and inter-copy disjointness remain unproved.

## Equal-budget random baseline

The comparison gives each search the same systematic starting records, mutation operator, finite-evaluation settings, and 320 offspring evaluations. A uniform-parent random baseline is compared against novelty tournament selection. 96 independent held-out probes follow one to three mutation steps and never influence search. Lower nearest-descriptor distance means better coverage under this project's metric.

Mean held-out distance: systematic only 0.043, novelty 0.037, random 0.035. Outcome: **uniform-parent random search had lower mean probe distance**. This is one seeded comparison, not a statistical superiority claim. The result depends on the hand-designed descriptor and probe distribution. Full raw baseline descriptors, probe distances, seeds, ancestry, budgets, and caveats are in [benchmark.json](benchmark.json).

## Twenty selected configurations

| ID | Family | Quotient types / maps | Max norm | Pressure exponent | Archive novelty |
|---|---|---:|---:|---:|---:|
| [RSL-01-001](configurations/RSL-01-001.json) | Mutual dipole 1 | 1 / 2 | 0.260 | 0.499 | 0.130 |
| [RSL-02-016](configurations/RSL-02-016.json) | Triadic relay 16 | 1 / 2 | 0.580 | 1.184 | 0.075 |
| [RSL-03-005](configurations/RSL-03-005.json) | Tetrahedral relay 5 | 1 / 4 | 0.260 | 1.029 | 0.141 |
| [RSL-04-016](configurations/RSL-04-016.json) | Pentagonal crown 16 | 1 / 2 | 0.580 | 1.272 | 0.099 |
| [SYM-D12](configurations/SYM-D12.json) | Reflected bouquet · 12 | 1 / 24 | 0.370 | 3.196 | 0.181 |
| [RSL-06-019](configurations/RSL-06-019.json) | Concentric shells 19 | 1 / 1 | 0.580 | 0.000 | 0.130 |
| [RSL-07-001](configurations/RSL-07-001.json) | Alternating meridians 1 | 1 / 2 | 0.260 | 0.515 | 0.129 |
| [NOV-20261206-01-011](configurations/NOV-20261206-01-011.json) | Screw cascade · 01.011 | 1 / 2 | 0.642 | 1.564 | 0.134 |
| [RSL-09-001](configurations/RSL-09-001.json) | Linked nursery 1 | 2 / 3 | 0.260 | 0.240 | 0.108 |
| [RSL-10-001](configurations/RSL-10-001.json) | Linked exchange 1 | 2 / 4 | 0.260 | 0.486 | 0.074 |
| [RSL-11-020](configurations/RSL-11-020.json) | Unequal-scale relay 20 | 3 / 6 | 0.568 | 0.769 | 0.120 |
| [RSL-12-005](configurations/RSL-12-005.json) | Broken orbit 5 | 4 / 8 | 0.260 | 0.472 | 0.126 |
| [SC-017](configurations/SC-017.json) | Braided theta 4 · aligned 0.85 | 1 / 20 | 0.391 | 2.802 | 0.119 |
| [SC-035](configurations/SC-035.json) | Junction bouquet 4 · aligned 0.85 | 1 / 16 | 0.493 | 3.921 | 0.134 |
| [NOV-20261206-05-007](configurations/NOV-20261206-05-007.json) | Hybrid Anchored bouquet · 05.007 | 2 / 14 | 0.367 | 2.483 | 0.230 |
| [NOV-20261206-07-032](configurations/NOV-20261206-07-032.json) | Hybrid Anchored bouquet · 07.032 | 2 / 13 | 0.343 | 2.246 | 0.185 |
| [NOV-20261206-08-029](configurations/NOV-20261206-08-029.json) | Hybrid Broken orbit · 08.029 | 6 / 12 | 0.634 | 1.351 | 0.186 |
| [RSL-01-020](configurations/RSL-01-020.json) | Mutual dipole 20 | 1 / 2 | 0.580 | 1.184 | 0.179 |
| [NOV-20261206-08-010](configurations/NOV-20261206-08-010.json) | Hybrid Alternating meridians · 08.010 | 2 / 2 | 0.516 | 0.000 | 0.102 |
| [NOV-20261206-06-026](configurations/NOV-20261206-06-026.json) | Hybrid Pentagonal crown · 06.026 | 7 / 14 | 0.552 | 1.228 | 0.199 |

### RSL-01-001: Mutual dipole 1

![Finite preview](previews/RSL-01-001.svg)

**Rule.** 1 types, 2 edges. Actual seed types: circle. Scale parameter 0.260, twist 0.000 radians, offset 0.380. These scalar parameters describe the ancestral family; explicit matrices define graph-mutated hybrids. Symmetry statement: No global symmetry certified; not certified. Full affine matrices and root placements: [configuration](configurations/RSL-01-001.json).

**Why retained.** The initial pair is a standard Hopf link only for the circular seed; substituted ellipses, splines, polygons and knots require a fresh linking check. Mutual type recursion is established prior art. Topology statements about retained seeds do not automatically apply to the homogeneous replacement attractor. 2 declared grammar states reduce to 1 geometrically equivalent type equations by exact syntactic bisimulation. Novelty features use this quotient; differently placed roots remain separate geometric copies.

**Validation.** Maximum contraction norm 0.260; bounded radius ≤ 2.000. Infinite-set connectedness, Betti numbers, and embedding remain unresolved. The formal pressure exponent is 0.499; it is not a proven dimension unless an explicit property above supplies one. Finite topology output and its coverage are stored in the catalogue.

**Novelty assessment.** Unverified combination of established constructions; confidence **low**. Closest established mechanism: Graph-directed / condensation IFS and the reference mutual-loop constructions. Distinguishing rule: 2 declared types, 4 directed maps; semantic quotient 1 types and 2 maps. Actual seeds circle, contraction range 0.239–0.260; explicit matrices in configuration. A descriptor distance is not a mathematical novelty proof. Targeted exact-equivalence and isotopy checks remain open.

### RSL-02-016: Triadic relay 16

![Finite preview](previews/RSL-02-016.svg)

**Rule.** 1 types, 2 edges. Actual seed types: circle. Scale parameter 0.580, twist 0.000 radians, offset 0.380. These scalar parameters describe the ancestral family; explicit matrices define graph-mutated hybrids. Symmetry statement: No global symmetry certified; not certified. Full affine matrices and root placements: [configuration](configurations/RSL-02-016.json).

**Why retained.** Topology statements about retained seeds do not automatically apply to the homogeneous replacement attractor. 3 declared grammar states reduce to 1 geometrically equivalent type equations by exact syntactic bisimulation. Novelty features use this quotient; differently placed roots remain separate geometric copies.

**Validation.** Maximum contraction norm 0.580; bounded radius ≤ 1.409. Infinite-set connectedness, Betti numbers, and embedding remain unresolved. The formal pressure exponent is 1.184; it is not a proven dimension unless an explicit property above supplies one. Finite topology output and its coverage are stored in the catalogue.

**Novelty assessment.** Unverified combination of established constructions; confidence **low**. Closest established mechanism: Graph-directed / condensation IFS and the reference mutual-loop constructions. Distinguishing rule: 3 declared types, 6 directed maps; semantic quotient 1 types and 2 maps. Actual seeds circle, contraction range 0.534–0.580; explicit matrices in configuration. A descriptor distance is not a mathematical novelty proof. Targeted exact-equivalence and isotopy checks remain open.

### RSL-03-005: Tetrahedral relay 5

![Finite preview](previews/RSL-03-005.svg)

**Rule.** 1 types, 4 edges. Actual seed types: torus-knot. Scale parameter 0.260, twist 2.094 radians, offset 1.080. These scalar parameters describe the ancestral family; explicit matrices define graph-mutated hybrids. Symmetry statement: tetrahedral root directions; arrangement only; frame covariance not certified. Full affine matrices and root placements: [configuration](configurations/RSL-03-005.json).

**Why retained.** The roots occupy a Platonic vertex orbit. This is an arrangement statement, not a proof that the full recursive attractor has the corresponding rotation group. Topology statements about retained seeds do not automatically apply to the homogeneous replacement attractor. 4 declared grammar states reduce to 1 geometrically equivalent type equations by exact syntactic bisimulation. Novelty features use this quotient; differently placed roots remain separate geometric copies.

**Validation.** Maximum contraction norm 0.260; bounded radius ≤ 2.080. Infinite-set connectedness, Betti numbers, and embedding remain unresolved. The formal pressure exponent is 1.029; it is not a proven dimension unless an explicit property above supplies one. Finite topology output and its coverage are stored in the catalogue.

**Novelty assessment.** Unverified combination of established constructions; confidence **low**. Closest established mechanism: Graph-directed / condensation IFS and the reference mutual-loop constructions. Distinguishing rule: 4 declared types, 16 directed maps; semantic quotient 1 types and 4 maps. Actual seeds torus-knot, contraction range 0.260–0.260; explicit matrices in configuration. A descriptor distance is not a mathematical novelty proof. Targeted exact-equivalence and isotopy checks remain open.

### RSL-04-016: Pentagonal crown 16

![Finite preview](previews/RSL-04-016.svg)

**Rule.** 1 types, 2 edges. Actual seed types: circle. Scale parameter 0.580, twist 0.000 radians, offset 0.380. These scalar parameters describe the ancestral family; explicit matrices define graph-mutated hybrids. Symmetry statement: C5; proved cyclic root orbit; identical geometric type equations. Full affine matrices and root placements: [configuration](configurations/RSL-04-016.json).

**Why retained.** All type equations have the same geometry. The root placements form one complete cyclic orbit, so the retained root union has at least C_n symmetry. Additional symmetry is not excluded. Topology statements about retained seeds do not automatically apply to the homogeneous replacement attractor. 5 declared grammar states reduce to 1 geometrically equivalent type equations by exact syntactic bisimulation. Novelty features use this quotient; differently placed roots remain separate geometric copies.

**Validation.** Maximum contraction norm 0.580; bounded radius ≤ 1.380. Infinite-set connectedness, Betti numbers, and embedding remain unresolved. The formal pressure exponent is 1.272; it is not a proven dimension unless an explicit property above supplies one. Finite topology output and its coverage are stored in the catalogue.

**Novelty assessment.** Unverified combination of established constructions; confidence **low**. Closest established mechanism: Graph-directed / condensation IFS and the reference mutual-loop constructions. Distinguishing rule: 5 declared types, 10 directed maps; semantic quotient 1 types and 2 maps. Actual seeds circle, contraction range 0.580–0.580; explicit matrices in configuration. A descriptor distance is not a mathematical novelty proof. Targeted exact-equivalence and isotopy checks remain open.

### SYM-D12: Reflected bouquet · 12

![Finite preview](previews/SYM-D12.svg)

**Rule.** 1 types, 24 edges. Actual seed types: circle. Scale parameter 0.370, twist 0.000 radians, offset 0.720. These scalar parameters describe the ancestral family; explicit matrices define graph-mutated hybrids. Symmetry statement: D12 map arrangement; arrangement only. Full affine matrices and root placements: [configuration](configurations/SYM-D12.json).

**Why retained.** All maps fix 0; all seed circles contain 0. The homogeneous attractor is the single point 0; the retained-seed set is a connected bouquet of shrinking circles. Its Hausdorff dimension is exactly 1. This is a proof-friendly control family, closely related to shrinking bouquets/Hawaiian earrings; it is not claimed to be a new topological space. Topology statements about retained seeds do not automatically apply to the homogeneous replacement attractor.

**Validation.** Maximum contraction norm 0.370; bounded radius ≤ 2.000. {"homogeneousAttractor":"common fixed anchor","retainedHausdorffDimension":1,"retainedPathConnected":true,"justification":"Checked common-anchor sufficient condition: all active seed paths are connected and contain the common fixed anchor; finite images plus the anchor give the retained set."} The formal pressure exponent is 3.196; it is not a proven dimension unless an explicit property above supplies one. Finite topology output and its coverage are stored in the catalogue.

**Novelty assessment.** Known-family control / parameter variation; confidence **low**. Closest established mechanism: Shrinking bouquet / Hawaiian-earring mechanism. Distinguishing rule: 1 declared types, 24 directed maps; semantic quotient 1 types and 24 maps. Actual seeds circle, contraction range 0.370–0.370; explicit matrices in configuration. A descriptor distance is not a mathematical novelty proof. Targeted exact-equivalence and isotopy checks remain open.

### RSL-06-019: Concentric shells 19

![Finite preview](previews/RSL-06-019.svg)

**Rule.** 1 types, 1 edges. Actual seed types: circle. Scale parameter 0.580, twist 1.571 radians, offset 0.900. These scalar parameters describe the ancestral family; explicit matrices define graph-mutated hybrids. Symmetry statement: SO(2) axial symmetry; proved from circular seed and axial map. Full affine matrices and root placements: [configuration](configurations/RSL-06-019.json).

**Why retained.** The retained set is the union of circles of radii s^n and their limiting origin. It has countably infinitely many connected components, Hausdorff dimension 1, and no inter-circle linking. The homogeneous attractor is only the origin. A baseline known concentric-loop accumulation, retained to calibrate discovery rather than to claim novelty. Topology statements about retained seeds do not automatically apply to the homogeneous replacement attractor.

**Validation.** Maximum contraction norm 0.580; bounded radius ≤ 1.000. {"homogeneousAttractor":"{0}","retainedHausdorffDimension":1,"retainedPathConnected":false,"retainedConnectedComponents":"countably infinite","justification":"A single axial similarity maps the centered circle to a concentric circle of strictly smaller radius. Radii form a geometric sequence plus 0; each positive-radius fibre is one circle."} The formal pressure exponent is 0.000; it is not a proven dimension unless an explicit property above supplies one. Finite topology output and its coverage are stored in the catalogue.

**Novelty assessment.** Known-family control / parameter variation; confidence **low**. Closest established mechanism: Concentric circle accumulation. Distinguishing rule: 1 declared types, 1 directed maps; semantic quotient 1 types and 1 maps. Actual seeds circle, contraction range 0.580–0.580; explicit matrices in configuration. A descriptor distance is not a mathematical novelty proof. Targeted exact-equivalence and isotopy checks remain open.

### RSL-07-001: Alternating meridians 1

![Finite preview](previews/RSL-07-001.svg)

**Rule.** 1 types, 2 edges. Actual seed types: circle. Scale parameter 0.260, twist 0.000 radians, offset 0.380. These scalar parameters describe the ancestral family; explicit matrices define graph-mutated hybrids. Symmetry statement: No global symmetry certified; not certified. Full affine matrices and root placements: [configuration](configurations/RSL-07-001.json).

**Why retained.** Topology statements about retained seeds do not automatically apply to the homogeneous replacement attractor. 2 declared grammar states reduce to 1 geometrically equivalent type equations by exact syntactic bisimulation. Novelty features use this quotient; differently placed roots remain separate geometric copies.

**Validation.** Maximum contraction norm 0.260; bounded radius ≤ 1.409. Infinite-set connectedness, Betti numbers, and embedding remain unresolved. The formal pressure exponent is 0.515; it is not a proven dimension unless an explicit property above supplies one. Finite topology output and its coverage are stored in the catalogue.

**Novelty assessment.** Unverified combination of established constructions; confidence **low**. Closest established mechanism: Graph-directed / condensation IFS and the reference mutual-loop constructions. Distinguishing rule: 2 declared types, 4 directed maps; semantic quotient 1 types and 2 maps. Actual seeds circle, contraction range 0.260–0.260; explicit matrices in configuration. A descriptor distance is not a mathematical novelty proof. Targeted exact-equivalence and isotopy checks remain open.

### NOV-20261206-01-011: Screw cascade · 01.011

![Finite preview](previews/NOV-20261206-01-011.svg)

**Rule.** 1 types, 2 edges. Actual seed types: torus-knot. Scale parameter 0.642, twist 2.532 radians, offset 1.193. These scalar parameters describe the ancestral family; explicit matrices define graph-mutated hybrids. Symmetry statement: Screw-similarity recurrence; not a global Euclidean screw symmetry. Full affine matrices and root placements: [configuration](configurations/NOV-20261206-01-011.json).

**Why retained.** A bounded nonempty set cannot have a nonzero translation as an exact symmetry. Here “screw” names the rotation-plus-axial-translation maps followed by contraction. Topology statements about retained seeds do not automatically apply to the homogeneous replacement attractor.

**Validation.** Maximum contraction norm 0.642; bounded radius ≤ 3.416. Infinite-set connectedness, Betti numbers, and embedding remain unresolved. The formal pressure exponent is 1.564; it is not a proven dimension unless an explicit property above supplies one. Finite topology output and its coverage are stored in the catalogue.

**Novelty assessment.** Unverified combination of established constructions; confidence **low**. Closest established mechanism: Graph-directed / condensation IFS and the reference mutual-loop constructions. Distinguishing rule: 1 declared types, 2 directed maps; semantic quotient 1 types and 2 maps. Actual seeds torus-knot, contraction range 0.642–0.642; explicit matrices in configuration. A descriptor distance is not a mathematical novelty proof. Targeted exact-equivalence and isotopy checks remain open.

### RSL-09-001: Linked nursery 1

![Finite preview](previews/RSL-09-001.svg)

**Rule.** 2 types, 3 edges. Actual seed types: circle + hopf-link. Scale parameter 0.260, twist 0.000 radians, offset 0.380. These scalar parameters describe the ancestral family; explicit matrices define graph-mutated hybrids. Symmetry statement: Uncertified; arrangement only. Full affine matrices and root placements: [configuration](configurations/RSL-09-001.json).

**Why retained.** Each retained image of the Hopf-pair seed carries a nonzero pairwise linking number under its own nonsingular affine map. This does not establish that different recursive copies avoid one another. Containment refers to relative visual scale, not containment inside a solid torus; this construction is not certified as an Antoine necklace. Topology statements about retained seeds do not automatically apply to the homogeneous replacement attractor.

**Validation.** Maximum contraction norm 0.260; bounded radius ≤ 1.650. {"retainedLinkCopies":true,"linkingMagnitudeWithinSeedCopy":1,"justification":"An active seed contains a Hopf pair. Every recursive matrix and root placement in this generated survey is nonsingular, so every retained affine image of that pair has linking number magnitude 1. Intersections with other copies are a separate unresolved question."} The formal pressure exponent is 0.240; it is not a proven dimension unless an explicit property above supplies one. Finite topology output and its coverage are stored in the catalogue.

**Novelty assessment.** Unverified combination of established constructions; confidence **low**. Closest established mechanism: Hopf-link seed, graph-directed or condensation IFS; compare Antoine-type linked constructions without asserting equivalence. Distinguishing rule: 2 declared types, 3 directed maps; semantic quotient 2 types and 3 maps. Actual seeds circle + hopf-link, contraction range 0.213–0.260; explicit matrices in configuration. A descriptor distance is not a mathematical novelty proof. Targeted exact-equivalence and isotopy checks remain open.

### RSL-10-001: Linked exchange 1

![Finite preview](previews/RSL-10-001.svg)

**Rule.** 2 types, 4 edges. Actual seed types: circle. Scale parameter 0.260, twist 0.000 radians, offset 0.380. These scalar parameters describe the ancestral family; explicit matrices define graph-mutated hybrids. Symmetry statement: No global symmetry certified; not certified. Full affine matrices and root placements: [configuration](configurations/RSL-10-001.json).

**Why retained.** The initial pair is a standard Hopf link only for the circular seed; substituted ellipses, splines, polygons and knots require a fresh linking check. Mutual type recursion is established prior art. Topology statements about retained seeds do not automatically apply to the homogeneous replacement attractor.

**Validation.** Maximum contraction norm 0.260; bounded radius ≤ 2.000. Infinite-set connectedness, Betti numbers, and embedding remain unresolved. The formal pressure exponent is 0.486; it is not a proven dimension unless an explicit property above supplies one. Finite topology output and its coverage are stored in the catalogue.

**Novelty assessment.** Unverified combination of established constructions; confidence **low**. Closest established mechanism: Hopf-link seed, graph-directed or condensation IFS; compare Antoine-type linked constructions without asserting equivalence. Distinguishing rule: 2 declared types, 4 directed maps; semantic quotient 2 types and 4 maps. Actual seeds circle, contraction range 0.221–0.260; explicit matrices in configuration. A descriptor distance is not a mathematical novelty proof. Targeted exact-equivalence and isotopy checks remain open.

### RSL-11-020: Unequal-scale relay 20

![Finite preview](previews/RSL-11-020.svg)

**Rule.** 3 types, 6 edges. Actual seed types: torus-knot. Scale parameter 0.580, twist 2.094 radians, offset 1.080. These scalar parameters describe the ancestral family; explicit matrices define graph-mutated hybrids. Symmetry statement: No global symmetry certified; not certified. Full affine matrices and root placements: [configuration](configurations/RSL-11-020.json).

**Why retained.** Topology statements about retained seeds do not automatically apply to the homogeneous replacement attractor.

**Validation.** Maximum contraction norm 0.568; bounded radius ≤ 3.593. Infinite-set connectedness, Betti numbers, and embedding remain unresolved. The formal pressure exponent is 0.769; it is not a proven dimension unless an explicit property above supplies one. Finite topology output and its coverage are stored in the catalogue.

**Novelty assessment.** Unverified combination of established constructions; confidence **low**. Closest established mechanism: Graph-directed / condensation IFS and the reference mutual-loop constructions. Distinguishing rule: 3 declared types, 6 directed maps; semantic quotient 3 types and 6 maps. Actual seeds torus-knot, contraction range 0.302–0.568; explicit matrices in configuration. A descriptor distance is not a mathematical novelty proof. Targeted exact-equivalence and isotopy checks remain open.

### RSL-12-005: Broken orbit 5

![Finite preview](previews/RSL-12-005.svg)

**Rule.** 4 types, 8 edges. Actual seed types: torus-knot. Scale parameter 0.260, twist 2.094 radians, offset 1.080. These scalar parameters describe the ancestral family; explicit matrices define graph-mutated hybrids. Symmetry statement: Intentionally asymmetric; not certified. Full affine matrices and root placements: [configuration](configurations/RSL-12-005.json).

**Why retained.** Topology statements about retained seeds do not automatically apply to the homogeneous replacement attractor.

**Validation.** Maximum contraction norm 0.260; bounded radius ≤ 2.802. Infinite-set connectedness, Betti numbers, and embedding remain unresolved. The formal pressure exponent is 0.472; it is not a proven dimension unless an explicit property above supplies one. Finite topology output and its coverage are stored in the catalogue.

**Novelty assessment.** Unverified combination of established constructions; confidence **low**. Closest established mechanism: Graph-directed / condensation IFS and the reference mutual-loop constructions. Distinguishing rule: 4 declared types, 8 directed maps; semantic quotient 4 types and 8 maps. Actual seeds torus-knot, contraction range 0.203–0.260; explicit matrices in configuration. A descriptor distance is not a mathematical novelty proof. Targeted exact-equivalence and isotopy checks remain open.

### SC-017: Braided theta 4 · aligned 0.85

![Finite preview](previews/SC-017.svg)

**Rule.** 1 types, 20 edges. Actual seed types: graph. Scale parameter 0.391, twist 0.000 radians, offset 0.850. These scalar parameters describe the ancestral family; explicit matrices define graph-mutated hybrids. Symmetry statement: undefined; undefined. Full affine matrices and root placements: [configuration](configurations/SC-017.json).

**Why retained.** 4   i n d e p e n d e n t   c y c l e s   i n   t h e   a b s t r a c t   s e e d   g r a p h .   S e v e r a l   s p a t i a l   p a t h s   s h a r e   t w o   p o r t s ,   w i t h   o p t i o n a l   h a l f - t u r n   b r a i d i n g .   R e c u r s i v e   m a p s   r e p l a c e   e a c h   e d g e   b y   t h e   c o m p l e t e   p o r t - a l i g n e d   g r a p h .   C o n n e c t e d n e s s   a n d   p a t h - c o n n e c t e d n e s s   f o l l o w   f o r   t h e   i d e a l   c o n s t r u c t i o n ;   i n d i v i d u a l   s e e d - l o o p   p e r s i s t e n c e ,   k n o t t i n g ,   l i m i t   B e t t i   n u m b e r s   a n d   s e p a r a t i o n   r e m a i n   o p e n .

**Validation.** Maximum contraction norm 0.391; bounded radius ≤ 1.327. Infinite-set connectedness, Betti numbers, and embedding remain unresolved. The formal pressure exponent is 2.802; it is not a proven dimension unless an explicit property above supplies one. Finite topology output and its coverage are stored in the catalogue.

**Novelty assessment.** Unverified combination of established constructions; confidence **low**. Closest established mechanism: Graph-directed condensation IFS with mutated type transitions and heterogeneous seeds; ancestral family is context only. Distinguishing rule: 1 declared types, 20 directed maps; semantic quotient 1 types and 20 maps. Actual seeds graph, contraction range 0.279–0.391; explicit matrices in configuration. A descriptor distance is not a mathematical novelty proof. Targeted exact-equivalence and isotopy checks remain open.

### SC-035: Junction bouquet 4 · aligned 0.85

![Finite preview](previews/SC-035.svg)

**Rule.** 1 types, 16 edges. Actual seed types: graph. Scale parameter 0.493, twist 0.000 radians, offset 0.850. These scalar parameters describe the ancestral family; explicit matrices define graph-mutated hybrids. Symmetry statement: undefined; undefined. Full affine matrices and root placements: [configuration](configurations/SC-035.json).

**Why retained.** 4   i n d e p e n d e n t   c y c l e s   i n   t h e   a b s t r a c t   s e e d   g r a p h .   D i a m o n d   l o o p s   m e e t   a t   o n e   v e r t e x   i n   d i f f e r e n t   p l a n e s .   R e c u r s i v e   m a p s   r e p l a c e   e a c h   e d g e   b y   t h e   c o m p l e t e   p o r t - a l i g n e d   g r a p h .   C o n n e c t e d n e s s   a n d   p a t h - c o n n e c t e d n e s s   f o l l o w   f o r   t h e   i d e a l   c o n s t r u c t i o n ;   i n d i v i d u a l   s e e d - l o o p   p e r s i s t e n c e ,   k n o t t i n g ,   l i m i t   B e t t i   n u m b e r s   a n d   s e p a r a t i o n   r e m a i n   o p e n .

**Validation.** Maximum contraction norm 0.493; bounded radius ≤ 1.701. Infinite-set connectedness, Betti numbers, and embedding remain unresolved. The formal pressure exponent is 3.921; it is not a proven dimension unless an explicit property above supplies one. Finite topology output and its coverage are stored in the catalogue.

**Novelty assessment.** Unverified combination of established constructions; confidence **low**. Closest established mechanism: Graph-directed condensation IFS with mutated type transitions and heterogeneous seeds; ancestral family is context only. Distinguishing rule: 1 declared types, 16 directed maps; semantic quotient 1 types and 16 maps. Actual seeds graph, contraction range 0.493–0.493; explicit matrices in configuration. A descriptor distance is not a mathematical novelty proof. Targeted exact-equivalence and isotopy checks remain open.

### NOV-20261206-05-007: Hybrid Anchored bouquet · 05.007

![Finite preview](previews/NOV-20261206-05-007.svg)

**Rule.** 2 types, 14 edges. Actual seed types: circle + graph. Scale parameter 0.367, twist -0.225 radians, offset 0.882. These scalar parameters describe the ancestral family; explicit matrices define graph-mutated hybrids. Symmetry statement: No global symmetry certified after graph mutation; unresolved. Full affine matrices and root placements: [configuration](configurations/NOV-20261206-05-007.json).

**Why retained.** A graph-mutated descendant of shared-vertex; its current type equations are authoritative. Added, removed or redirected maps and heterogeneous seeds can invalidate properties of the original family. Convergence and topology must be checked on this configuration. Affine maps retain their strict contraction; no global embedding or inter-copy separation is inferred.

**Validation.** Maximum contraction norm 0.367; bounded radius ≤ 2.000. {"homogeneousAttractor":"common fixed anchor","retainedHausdorffDimension":1,"retainedPathConnected":true,"justification":"Checked common-anchor sufficient condition: all active seed paths are connected and contain the common fixed anchor; finite images plus the anchor give the retained set."} The formal pressure exponent is 2.483; it is not a proven dimension unless an explicit property above supplies one. Finite topology output and its coverage are stored in the catalogue.

**Novelty assessment.** Unverified combination of established constructions; confidence **low**. Closest established mechanism: Graph-directed condensation IFS with mutated type transitions and heterogeneous seeds; ancestral family is context only. Distinguishing rule: 2 declared types, 14 directed maps; semantic quotient 2 types and 14 maps. Actual seeds circle + graph, contraction range 0.367–0.367; explicit matrices in configuration. A descriptor distance is not a mathematical novelty proof. Targeted exact-equivalence and isotopy checks remain open.

### NOV-20261206-07-032: Hybrid Anchored bouquet · 07.032

![Finite preview](previews/NOV-20261206-07-032.svg)

**Rule.** 2 types, 13 edges. Actual seed types: circle + hopf-link. Scale parameter 0.343, twist -0.467 radians, offset 0.787. These scalar parameters describe the ancestral family; explicit matrices define graph-mutated hybrids. Symmetry statement: No global symmetry certified after graph mutation; unresolved. Full affine matrices and root placements: [configuration](configurations/NOV-20261206-07-032.json).

**Why retained.** A graph-mutated descendant of shared-vertex; its current type equations are authoritative. Added, removed or redirected maps and heterogeneous seeds can invalidate properties of the original family. Convergence and topology must be checked on this configuration. Affine maps retain their strict contraction; no global embedding or inter-copy separation is inferred.

**Validation.** Maximum contraction norm 0.343; bounded radius ≤ 2.000. {"retainedLinkCopies":true,"linkingMagnitudeWithinSeedCopy":1,"justification":"An active seed contains a Hopf pair. Every recursive matrix and root placement in this generated survey is nonsingular, so every retained affine image of that pair has linking number magnitude 1. Intersections with other copies are a separate unresolved question."} The formal pressure exponent is 2.246; it is not a proven dimension unless an explicit property above supplies one. Finite topology output and its coverage are stored in the catalogue.

**Novelty assessment.** Unverified combination of established constructions; confidence **low**. Closest established mechanism: Graph-directed condensation IFS with mutated type transitions and heterogeneous seeds; ancestral family is context only. Distinguishing rule: 2 declared types, 13 directed maps; semantic quotient 2 types and 13 maps. Actual seeds circle + hopf-link, contraction range 0.343–0.343; explicit matrices in configuration. A descriptor distance is not a mathematical novelty proof. Targeted exact-equivalence and isotopy checks remain open.

### NOV-20261206-08-029: Hybrid Broken orbit · 08.029

![Finite preview](previews/NOV-20261206-08-029.svg)

**Rule.** 6 types, 12 edges. Actual seed types: torus-knot + graph. Scale parameter 0.545, twist 1.037 radians, offset 1.086. These scalar parameters describe the ancestral family; explicit matrices define graph-mutated hybrids. Symmetry statement: No global symmetry certified after graph mutation; unresolved. Full affine matrices and root placements: [configuration](configurations/NOV-20261206-08-029.json).

**Why retained.** A graph-mutated descendant of broken-symmetry; its current type equations are authoritative. Added, removed or redirected maps and heterogeneous seeds can invalidate properties of the original family. Convergence and topology must be checked on this configuration. Affine maps retain their strict contraction; no global embedding or inter-copy separation is inferred.

**Validation.** Maximum contraction norm 0.634; bounded radius ≤ 5.413. Infinite-set connectedness, Betti numbers, and embedding remain unresolved. The formal pressure exponent is 1.351; it is not a proven dimension unless an explicit property above supplies one. Finite topology output and its coverage are stored in the catalogue.

**Novelty assessment.** Unverified combination of established constructions; confidence **low**. Closest established mechanism: Graph-directed condensation IFS with mutated type transitions and heterogeneous seeds; ancestral family is context only. Distinguishing rule: 6 declared types, 12 directed maps; semantic quotient 6 types and 12 maps. Actual seeds torus-knot + graph, contraction range 0.495–0.634; explicit matrices in configuration. A descriptor distance is not a mathematical novelty proof. Targeted exact-equivalence and isotopy checks remain open.

### RSL-01-020: Mutual dipole 20

![Finite preview](previews/RSL-01-020.svg)

**Rule.** 1 types, 2 edges. Actual seed types: torus-knot. Scale parameter 0.580, twist 2.094 radians, offset 1.080. These scalar parameters describe the ancestral family; explicit matrices define graph-mutated hybrids. Symmetry statement: No global symmetry certified; not certified. Full affine matrices and root placements: [configuration](configurations/RSL-01-020.json).

**Why retained.** The initial pair is a standard Hopf link only for the circular seed; substituted ellipses, splines, polygons and knots require a fresh linking check. Mutual type recursion is established prior art. Topology statements about retained seeds do not automatically apply to the homogeneous replacement attractor. 2 declared grammar states reduce to 1 geometrically equivalent type equations by exact syntactic bisimulation. Novelty features use this quotient; differently placed roots remain separate geometric copies.

**Validation.** Maximum contraction norm 0.580; bounded radius ≤ 2.601. Infinite-set connectedness, Betti numbers, and embedding remain unresolved. The formal pressure exponent is 1.184; it is not a proven dimension unless an explicit property above supplies one. Finite topology output and its coverage are stored in the catalogue.

**Novelty assessment.** Unverified combination of established constructions; confidence **low**. Closest established mechanism: Graph-directed / condensation IFS and the reference mutual-loop constructions. Distinguishing rule: 2 declared types, 4 directed maps; semantic quotient 1 types and 2 maps. Actual seeds torus-knot, contraction range 0.534–0.580; explicit matrices in configuration. A descriptor distance is not a mathematical novelty proof. Targeted exact-equivalence and isotopy checks remain open.

### NOV-20261206-08-010: Hybrid Alternating meridians · 08.010

![Finite preview](previews/NOV-20261206-08-010.svg)

**Rule.** 2 types, 2 edges. Actual seed types: graph. Scale parameter 0.589, twist 0.423 radians, offset 0.637. These scalar parameters describe the ancestral family; explicit matrices define graph-mutated hybrids. Symmetry statement: No global symmetry certified after graph mutation; unresolved. Full affine matrices and root placements: [configuration](configurations/NOV-20261206-08-010.json).

**Why retained.** A graph-mutated descendant of alternating; its current type equations are authoritative. Added, removed or redirected maps and heterogeneous seeds can invalidate properties of the original family. Convergence and topology must be checked on this configuration. Affine maps retain their strict contraction; no global embedding or inter-copy separation is inferred.

**Validation.** Maximum contraction norm 0.516; bounded radius ≤ 2.053. Infinite-set connectedness, Betti numbers, and embedding remain unresolved. The formal pressure exponent is 0.000; it is not a proven dimension unless an explicit property above supplies one. Finite topology output and its coverage are stored in the catalogue.

**Novelty assessment.** Unverified combination of established constructions; confidence **low**. Closest established mechanism: Graph-directed condensation IFS with mutated type transitions and heterogeneous seeds; ancestral family is context only. Distinguishing rule: 2 declared types, 2 directed maps; semantic quotient 2 types and 2 maps. Actual seeds graph, contraction range 0.492–0.516; explicit matrices in configuration. A descriptor distance is not a mathematical novelty proof. Targeted exact-equivalence and isotopy checks remain open.

### NOV-20261206-06-026: Hybrid Pentagonal crown · 06.026

![Finite preview](previews/NOV-20261206-06-026.svg)

**Rule.** 7 types, 14 edges. Actual seed types: spline + graph. Scale parameter 0.552, twist 1.779 radians, offset 0.791. These scalar parameters describe the ancestral family; explicit matrices define graph-mutated hybrids. Symmetry statement: No global symmetry certified after graph mutation; unresolved. Full affine matrices and root placements: [configuration](configurations/NOV-20261206-06-026.json).

**Why retained.** A graph-mutated descendant of pentagonal; its current type equations are authoritative. Added, removed or redirected maps and heterogeneous seeds can invalidate properties of the original family. Convergence and topology must be checked on this configuration. Affine maps retain their strict contraction; no global embedding or inter-copy separation is inferred.

**Validation.** Maximum contraction norm 0.552; bounded radius ≤ 5.431. Infinite-set connectedness, Betti numbers, and embedding remain unresolved. The formal pressure exponent is 1.228; it is not a proven dimension unless an explicit property above supplies one. Finite topology output and its coverage are stored in the catalogue.

**Novelty assessment.** Unverified combination of established constructions; confidence **low**. Closest established mechanism: Graph-directed condensation IFS with mutated type transitions and heterogeneous seeds; ancestral family is context only. Distinguishing rule: 7 declared types, 14 directed maps; semantic quotient 7 types and 14 maps. Actual seeds spline + graph, contraction range 0.552–0.552; explicit matrices in configuration. A descriptor distance is not a mathematical novelty proof. Targeted exact-equivalence and isotopy checks remain open.

## Next experiments with high information value

1. Replace heuristic contacts with exact port-matching constraints, then prove finite union connectivity and extend it to the limit with a graph-directed connectivity criterion.
2. Enclose linked seeds in explicit disjoint solid tori and verify child-torus containment. This would test persistence of linking beyond the guaranteed retained Hopf seed pair.
3. Vary one parameter at a time around contact thresholds; use certified segment/curve separation bounds to identify topological transition loci.
4. Extend bounded graph mutation with exact larger-graph canonicalization, port constraints, and multi-objective archive stratification; investigate which graph mutations change provable topology.
5. Use higher-order link invariants for pairwise-zero links; pairwise linking numbers alone cannot detect Borromean linking.
6. Improve novelty descriptors with certified incidence graphs, knot invariants, persistence across levels, and a reference-object archive.

## Literature and novelty scope

See [the reference and literature report](research/research-report.md) for source-level reconstruction and primary citations. The two supplied reference sites are comparison baselines; mutual recursion and spatial loops themselves are established mechanisms. No shortlisted item is asserted to be historically new. The archive is intended to expose families worth proving or rejecting, and to keep unproved possibilities distinct from known controls.
