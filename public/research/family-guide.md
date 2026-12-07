# Symmetric connected families: mathematical scope

This note describes the version 2 visual-family compiler. The original research catalogue and saved version 1 recipes retain their original generating maps. Family names describe visual starting points; they are not mathematical novelty claims.

## What “Prefer symmetry” checks

The default uses a cyclic rotation group about the vertical axis. The compiler constructs complete orbits of seed segments and recursive maps. For a group element represented by the orthogonal matrix `G` and a map `f(x)=Mx+t`, the corresponding map is

```text
G f G^(-1)(x) = (G M G^T)x + Gt.
```

The group fixes the two common axial ports `(0,0,-1)` and `(0,0,1)`. Applying the same action to the whole rule system preserves its type transitions. In an alternating family, all rules remain A → B or B → A.

An independent check compares the actual stored graph segments, typed affine maps and initial placements under every declared group element. It also checks orthogonality, group closure, identity, distinct spatial actions and compatible type permutations. Matching is bijective: several source maps cannot all use one surviving target map as evidence for a complete orbit. Changing a matrix, removing an orbit member or moving an initial placement can invalidate the check even if the configuration still says “symmetric.”

This is a numerical residual check on floating coefficients, not a formal exact-arithmetic certificate. The exact complete-orbit formulas provide the mathematical equivariance argument. A successful check establishes compatibility with the declared subgroup; it does **not** establish that this is the full symmetry group. Additional symmetries may exist. A permutation of identical type labels alone is not a nontrivial spatial rotation.

**Unrestricted** permits constructions without this guarantee. It is useful for asymmetric arrangements and for comparing what changes when equivariance is broken. Failure of the declared-action check does not prove that a structure has no other symmetry.

## Why the graph replacements meet

Each port-aligned connected graph seed has two named ports. For an oriented parent edge from `U` to `V`, the child similarity maps its first port to `U` and its second port to `V`. Both alternating types use the same port coordinates, so exchanging the type does not lose the endpoint identities. In graph **replacement** recipes every parent edge is covered; selecting an arbitrary subset of those rules would invalidate the following replacement argument. Generic sculpture maps do not receive this endpoint-connectedness claim.

The exact construction has a simple induction:

1. Each type's initial graph is connected and contains its two ports.
2. Every child copy is connected. Copies on incident parent edges share the corresponding parent vertex because they contain the mapped ports.
3. Covering every edge of the connected parent graph makes the next replacement connected and preserves all parent vertices, including its ports.
4. Strict contraction gives convergence in the Hausdorff metric. A compact Hausdorff limit of connected compact sets is connected.

For a single-type replacement IFS, connectedness also implies local connectedness and path-connectedness; see [Badger and Vellis, reporting and strengthening Hata's theorem](https://arxiv.org/abs/1910.08850). For a strictly alternating replacement system, composing every A → B map with every B → A map gives an ordinary finite IFS for A; the analogous construction applies to B. The same conclusion then follows for each type.

Retained-seed mode needs its own argument: it retains the parent graph as well as the child copies. The finite union stays connected when each child meets that graph at its ports, and its compact limit is connected. The linked motifs keep additional closed seed curves and connectors without placing a child on every one of those segments. Their endpoint witness can therefore be valid while `allEdgesCovered` is false; complete edge coverage is required only for replacement. One should not cite the homogeneous IFS theorem alone as a proof about an arbitrary retained-seed construction. In these port-attached finite graph constructions, a path to an infinite address can be assembled from paths through successive child ports: their lengths are bounded by a convergent geometric series because the maximum contraction is less than one. This supplies path-connectedness for the ideal port-attached construction, separately from the floating endpoint check.

The independent endpoint validator checks connected seed graphs, all edge coverage and actual child-port images. Convergence is checked separately from the norms of the affine maps. A small endpoint residual is not an exact intersection theorem for arbitrary decimal input. The claim applies to the ideal formulas that generated the coefficients.

## Properties that these arguments do not establish

Connectedness does not imply that every visible seed loop survives as an embedded circle in the attractor. It does not classify knots, tunnels, complementary components, Betti numbers or ambient isotopy. Added graph connections can alter a link's topology; a graph containing linked cycles is not simply a disjoint link. Pairwise linking numbers apply only to selected disjoint closed cycles and do not classify the surrounding connected graph.

The sum of similarity ratios raised to an exponent is a similarity-dimension equation, not an unconditional Hausdorff-dimension formula. Overlap and duplicated geometric pieces can change its relation to actual dimension. No open set condition is asserted merely because a preview looks separated.

Sculptural views are finite sampled envelopes. Ball radius, grid resolution and surface interpolation can create apparent contacts or close gaps. Even a precisely symmetric generating system can have small grid-induced asymmetries in its extracted surface. These display effects do not change its affine maps and are not used as topology evidence.

## Source recipes and saved configurations

The supplied eight-map radial-halfturn necklace and the six-map Sixfold construction remain available among the 24 version 1 **Earlier recipes**. They are not silently replaced when an older saved configuration is reopened. Version 2 defaults use the symmetry-aware builders, with port-aligned connections for graph motifs and general similarity orbits for sculptures; similar names do not mean their maps equal the archived source recipes.

The eight-map source necklace has ratio `1/3`, radical vertex formulas and the source's exact cyclic tangent-contact argument. Its guaranteed central inversion is not the same assertion as a proper eightfold rotation. Sixfold's source contact parameters are a coupled root in scale and tilt at a specified height; arbitrary nearby parameter changes do not inherit that contact certificate. Browser doubles and thick envelopes do not replace either source's exact argument. Adapter provenance and caveats are stored with the source configurations.

`familyOf` recompiles the declared version and compares the generating geometry. A user title can change without changing the family; edited seeds or matrices cannot keep family controls merely by retaining a label. Saved-record import treats cached verification labels as untrusted and checks the explicit geometry again when a symmetry or connection result is needed.

## Finite viewing and journey limits

Static graph previews lower the **whole recursion depth** until a complete generation fits. They do not display an arbitrary prefix of the last generation, which could erase some members of a rotation orbit. The requested and effective depths remain distinct.

Journeys use a complete adaptive forest cut: an expanded parent is replaced by all its children. The selected route is intentionally refined more deeply than remote context, so the finite adaptive display need not itself have the global symmetry of the infinite recipe. This is a deliberate difference in resolution, not missing maps. Retained-seed journeys also keep ancestor motifs.

The camera passes through each selected child transform, including A → B → A stages. Geometry or floating-point precision limits may reduce the number of cycles or local detail. A failed route gives an explicit unsupported result rather than substituting an unrelated orbit animation. Sculptural journeys support replacement mode; a retained-seed recipe uses tubes so its ancestors remain visible.

The 7 December 2026 audit prepared real journeys for all 24 current presets using the actual geometry pipeline and a mock display surface. Every preparation completed without a truncated adaptive neighbourhood. The largest results used 92,016 line segments, 3,052 adaptive leaves and 81,648 sculptural triangles; these maxima come from different presets. Six preparations used fewer cycles or less local detail than a request for three cycles and two local levels, including the sculpture renderer's intentional one-level local detail. This is a bounded computation check, not a frame-rate measurement on every device.

Automated audits are in `tests/symmetry-integration.test.js`, `tests/family-journey.test.js`, the version 2 family tests and the preserved version 1 family tests. The checks include hostile edits, save/import roundtrips for all 48 earlier/current presets, all 36 alternating motif pairs, endpoint coverage, contraction, complete previews and bounded journey preparation. Historical novelty, complete topology and exact arithmetic remain separate research questions.
