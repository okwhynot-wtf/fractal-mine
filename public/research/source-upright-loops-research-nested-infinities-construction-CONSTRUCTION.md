# Open Counterflow coupled to the three-strand rope

This construction uses **unchanged fixed maps** from the selected Open
Counterflow specimen and the protected three-strand rope. It defines two new
coupled attractors, rather than using one original attractor as a decorative
replacement inside the other:

```
L = union_i F_i(R)       (29 maps)
R = union_j G_j(L)       (42 maps)
```

Every loop-state edge contains the entire new rope state; every rope-state edge
contains the entire new loop state. The rule is fixed and alternates indefinitely.
One step switches state. Two steps return to the same state and give an ordinary
IFS of **29*42=1218 exact Euclidean similarities**. There is no bending or
level-dependent change of a copy.

Fresh exact checks establish path connectedness of both states, two disjoint
linked closed-path witnesses in L, and three mutually disjoint port-to-port path
witnesses in R with specified closure linking. The paths need not be simple.

## Files and provenance

- `nested_01_coupled.json`: authoritative two-state specification and fixed route.
- `nested_01_loops_composed.json`: ordinary IFS for L, maps F_i composed with G_j.
- `nested_01_rope_composed.json`: ordinary IFS for R, maps G_j composed with F_i.
- `nested_01_construction_certificate.json`: fresh rational enclosure comparisons
  and polygon linking calculations, bound to the coupled recipe hash.
- `../source/provenance.json`: byte hashes and original paths of the two inputs.

Run `python construction/generate.py` from the study directory to reproduce all
four generated files, using only the bundled source copies and Python's standard
library. The generator checks source hashes before use. The source originals and
the factory collection are neither written nor required for regeneration.

The loop input is **Open Counterflow, factory-7835d4c2015e**. Its fourteen left
loop rolls have half-angle tangent 2/3, its fourteen right loop rolls have tangent
-2/3, and its connector roll has tangent 0. The rope input is the 42-map protected
full twist, with all half-angle tangents 1/2. Source recipe bytes are preserved
verbatim. Their original claims are archival; this report supplies new arguments
for the coupled sets.

Both map families have the common reference endpoints A=(-1,0,0), B=(1,0,0).
Rational vertices, directed edges, frame axes and roll tangents specify the exact
algebraic similarities. The numerical r/R/t fields are exports. No factor map,
scale, translation, endpoint, frame axis or roll has been changed.

## Existence and the fresh coupled enclosures

The set operator on pairs of nonempty compact sets,

```
T(X,Y) = (union F_i(Y), union G_j(X)),
```

is a contraction in the maximum of the two Hausdorff metrics, since all factor
ratios are at most 51/250<1. It has a unique fixed pair (L,R).

The exact source geometry independently gives

```
|t_F| <= 47/50,     r_F <= 51/250,
|t_G| <= 19/20,     r_G <= 7/50.
```

Solve the two coupled radius equations, rather than reuse the old separate
attractors' balls:

```
M_L = 47/50 + (51/250) M_R = 28345/24286,
M_R = 19/20 + (7/50) M_L  = 13520/12143.
```

Thus M_L is approximately 1.16713333 and M_R approximately 1.11339867. The pair of
closed origin-centered balls C_L and C_R of those radii is invariant. In
particular, the relevant first-level enclosures are

```
F_i(R) subset B(t_Fi, r_Fi M_R),
G_j(L) subset B(t_Gj, r_Gj M_L).
```

The target radius is crucial: F receives the rope state, while G receives the
loop state. Every separation comparison below uses this new radius.

## Retained endpoints and paths reaching every point

Both scaffold graphs contain edges beginning at A and edges ending at B. Starting
with the invariant ball pair, the coupled set operator therefore retains A and B
in both components at every iteration. Taking the nested intersection gives
A,B in both L and R. Every F-scaffold vertex lies in L, and every G-scaffold
vertex lies in R, since each is an image of A or B in the opposite state.

For each scaffold use its stored finite A-to-B graph walk. On a pair of continuous
paths gamma_L in C_L and gamma_R in C_R, both from A to B, define a path operator:

- replace gamma_L by the concatenation of F_i(gamma_R) along the F walk;
- replace gamma_R by the concatenation of G_j(gamma_L) along the G walk.

Reverse a segment's parameter when its walk direction is reversed. Equal time
intervals for the finitely many segments make the operator explicit. Endpoints
join exactly, and the operator is a contraction of factor at most 51/250 in the
maximum uniform metric. Its fixed pair is continuous. Iterates beginning with
the straight A-B segments lie in the corresponding iterated invariant enclosures;
hence the two limit paths lie in L and R respectively.

Let S_L be the union of all F_i(gamma_R) edge paths and S_R the union of all
G_j(gamma_L) edge paths. Their endpoint graphs are connected, so each S is path
connected and joins every retained vertex of its own state.

To reach an arbitrary point x of either attractor, choose an alternating address.
Write h_n for its prefix composition and p_n=h_n(A). In the current target
state, join A to the initial vertex of the next edge using that state's S; its
h_n image joins p_n to p_(n+1). Concatenate these paths on shrinking time
intervals. Their diameters are at most

```
2 max(M_L,M_R) (51/250)^n,
```

and p_n tends to x. The concatenation extends continuously to x. This proves
**both L and R are path connected**, not merely their retained vertices.

Each also has full affine span, because its retained scaffold includes four
affinely independent vertices, whose exact rational determinant is nonzero.

## The loop-state witnesses

Concatenate the fourteen paths F_i(gamma_R) around each of the two directed
polygon cycles. This gives two closed continuous paths in L. For every one of
the 14*14=196 cross-cycle pairs, the new full cylinder balls are disjoint. The
generator certifies a minimum clearance greater than 0.05141950.

Inside each convex cylinder ball, linearly homotope F_i(gamma_R) to its straight
scaffold edge, fixing the two endpoints. The two whole loop homotopies remain
disjoint because their supporting ball unions are disjoint. Their linking number
therefore equals that of the two polygon scaffold cycles. A fresh exact rational
projection calculation gives **-1** with their listed orientations.

No auxiliary closures are needed for these two witnesses: the paths are already
closed and lie in L. Their individual images may self-intersect. Linking of two
disjoint continuous closed-path images is defined by the degree of the Gauss
map; it does not require either path to be a simple circle.

## The rope-state witnesses and the specified closures

Concatenate G_j(gamma_L) along each twelve-edge strand. The resulting three paths
join the prescribed left and right ports in R. All 3*12*12=432 cross-strand
cylinder-ball comparisons pass with the new target radius M_L; the certified
minimum clearance is greater than 0.09746610. Their images are mutually disjoint.

For each radial phase p_g, use the stored auxiliary path from the right port
back to the left port:

```
(7/8,p_g/4) -> (7/8,p_g) -> (-7/8,p_g) -> (-7/8,p_g/4).
```

There are 216 comparisons between an auxiliary closure segment and an enclosing
ball of either other strand group. They are all checked afresh with radius
r_G M_L and pass strictly. The three closure paths are themselves mutually
disjoint: their end segments lie on distinct positive radial rays, their axial
segments have distinct unit radial coordinates, and an axial segment cannot
meet another phase's radial ray.

As before, homotope each G_j(gamma_L) to its straight edge inside its new convex
ball, keeping the closures fixed. The three closed component images remain
pairwise disjoint throughout. Fresh polygon calculations give pairwise linking
numbers **+1,+1,+1**. The independent checker uses a different rational projection.

The auxiliary closures are not part of the defining IFS. They need not avoid
other parts of either attractor, and their inclusion in R is not asserted.
This is a specified-closure invariant, not an ambient-isotopy classification of
three simple embedded strands. The collectors are part of the network; their
possible extra contacts are not excluded by the cross-strand checks.

## Nested whole copies and the ordinary IFS exports

Substituting either equation into the other gives

```
L = union_(i,j) (F_i composed with G_j)(L),
R = union_(j,i) (G_j composed with F_i)(R).
```

These are fixed finite IFSs, each with 1218 proper contracting similarities.
For f(x)=r_f R_f x+t_f and g(x)=r_g R_g x+t_g, composition has

```
r = r_f r_g,
R = R_f R_g,
t = t_f + r_f R_f t_g.
```

Each ordinary export records `pair_word` with the two factor indices. The exact
factor definitions and the bound coupled-recipe hash are authoritative; composed
decimal matrices are numerical exports. The L export orders F index first, G
second; the R export orders G index first, F second.

The chosen alternating zoom route is **F7, G5, F7, G5, ...**, beginning in L.
After one step the camera follows a rope-state copy, after two a loop-state copy,
then rope again. In the ordinary L export its first two-step map is index 299;
in the ordinary R export the analogous G5/F7 map is index 152.

Every prefix map transports the selected witnesses of its target state. Proper
similarities preserve their mutual separation up to the contraction ratio and
preserve the specified linking numbers. For a point in either state, its
containing address cylinders have diameters tending to zero. A sufficiently
small cylinder and one of its children therefore supply copies of **both**
states in any neighborhood of that point. Their bounded auxiliary closure paths
also fit after taking the address sufficiently deep, without becoming IFS pieces.

## Dimension and limits

Finite unions of similarity images imply dim_H(L)=dim_H(R). Connectedness and
the retained endpoints give the lower bound 1. The two-step similarity power
sum is

```
P(s) = (sum_i r_Fi^s)(sum_j r_Gj^s).
```

At s=2 its exact value is

```
4157831969 / 16230240000 < 1.
```

Thus the common Hausdorff dimension is at most the root of P(s)=1, approximately
1.65627495358, and is below2. Equality with this root is not established.

The enclosures and supported homotopies are independent of the fixed edge rolls
in either family, so the argument also certifies a parameter family of coupled
systems with the same factor scaffolds. The current candidate fixes every roll
once and for all; it does not change maps at successive levels.

Not established: simplicity of the path witnesses, complete contacts, an
embedded-braid ambient-isotopy classification, the open set condition, exact
Hausdorff dimension or novelty. Finite renderings and display thickness are not
used as proofs of the limit geometry.
