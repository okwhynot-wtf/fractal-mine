# Two nested states, one fixed rule

Let F_i be the 29 exact similarities of the selected Open Counterflow specimen
and G_j the 42 exact similarities of the protected rope. The new sets satisfy

    L = union_i F_i(R),       R = union_j G_j(L).

The maps are unchanged, but their target sets have changed. Thus the old
attractor proofs cannot be invoked unchanged. This document proves the
coupled result using freshly checked enclosures and two coupled path
operators. It does not assert identity with either original source attractor.

The result is a genuine fixed similarity construction: one step switches
state, while two steps give a whole copy of the same state. Both states
contain both kinds of structure at arbitrarily small scales. L contains two
linked closed continuous paths. R contains three disjoint open continuous
strand paths whose specified auxiliary closures have pairwise linking +1.
The auxiliary closures are not asserted to belong to either attractor.

## Exact data and fresh enclosures

The independent [checker](verify_coupled.py) reads the copied input recipes
and checks their hashes against the selected sources. Active maps, group
labels, vertices, edges, exact frame axes, rolls and closures must equal the
source geometry. Only the active construction's two explanatory prose fields
are changed. The checker imports no construction generator or old certificate.

For every directed edge U to V, the defining similarity has

    r = |V-U|/2,      t = (U+V)/2,      f(A)=U,      f(B)=V,
    A=(-1,0,0),       B=(1,0,0).

Rational frame identities and rational half-angle rolls prove proper
orthogonality of each factor. Decimal r/R/t values are audited separately as
numerical exports. Exact arithmetic independently establishes

    r_F <= 51/250,  |t_F| <= 47/50,
    r_G <= 7/50,    |t_G| <= 19/20.

The coupled invariant radii are

    a = 28345/24286 = 47/50 + (51/250)b,
    b = 13520/12143 = 19/20 + (7/50)a.

Both exceed 1. Write D_L=B(0,a), D_R=B(0,b). Then F_i(D_R) is contained in
D_L and G_j(D_L) in D_R. The correct full-cylinder balls are therefore

    B_i^L = B(t_Fi, r_Fi b),       B_j^R = B(t_Gj, r_Gj a).

In particular, the F comparisons use the radius of **R**, and the G
comparisons use the radius of **L**. No old separate-attractor radius is used.

For two such balls, the checker uses the exact inequalities

    g = distance(center_i,center_j)^2 / target_radius^2 - r_i^2-r_j^2 > 0,
    g^2 - 4 r_i^2 r_j^2 > 0.

These imply strict ball separation. Rational square-root brackets then give
explicit clearance lower bounds. Exact point-to-segment and segment-to-segment
minimization checks all closure comparisons. The fresh results include:

| Comparison | Count | Strict clearance lower bound |
|---|---:|---:|
| L left/right loop-group balls | 196 | 0.0514195079672 |
| R different strand-group balls | 432 | 0.0974661096067 |
| Rope closure segment / other strand-group ball | 216 | 0.2114922240595 |
| Different auxiliary closures | 27 segment pairs | positive exact squared distances |
| Rope collector ball / middle slab | 6 | 0.0243881587582 |

The last slab is |x|<=3/4. Every row of each comparison is recorded in the
[independent receipt](nested_01_independent_receipt.json), with the actual
candidate, factor and checker hashes.

## Existence, connectedness and the coupled paths

On pairs of nonempty compact subsets of R³, use the maximum of the two
Hausdorff metrics. The operator

    T(X,Y) = (union_i F_i(Y), union_j G_j(X))

is a contraction of factor at most 51/250. It therefore has a unique compact
fixed pair (L,R). Starting with (D_L,D_R) gives nested nonempty compact pairs.

Both components initially contain A and B. Each scaffold contains A and B
as its vertices, so applying T retains both endpoints in both components.
Every F-scaffold vertex is retained in L and every G-scaffold vertex in R.
The independently checked connected endpoint graphs show inductively that
both iterated components stay connected. Their nested intersections are
connected. Each contains four independently checked affinely independent
vertices, so both have full affine span in R³.

Use each scaffold's stored A-to-B walk. On pairs of continuous A-to-B paths
(gamma_L,gamma_R) in the two invariant balls, define an operator whose first
component concatenates F_i(gamma_R) along the F walk and whose second
component concatenates G_j(gamma_L) along the G walk. Reverse the path
parameter for a backwards edge. Endpoints match. Equal subintervals for the
walk steps give a contraction in the maximum uniform norm, again with factor
at most 51/250. Its unique fixed pair consists of continuous paths.

Starting with straight A-to-B segments, the nth path pair lies in the nth
iterated invariant set pair. Uniform limits therefore give gamma_L in L
and gamma_R in R. This supplies actual infinite-set paths, not just a
connected polygon approximation.

Let S_L be the union of all F_i(gamma_R) edge paths, and S_R the union of all
G_j(gamma_L). Each joins all vertices of its own endpoint graph. For a point
x with alternating address, write h_n for its length-n prefix and let
p_n=h_n(A). In the state reached after n steps, a path in S_L or S_R joins
A to the next edge's initial vertex. Its h_n image joins p_n to p_(n+1).
The diameters of these joining paths are at most
`2 max(a,b)(51/250)^n`. Concatenate them on shrinking time intervals; they
extend continuously to x. Thus both states are path connected.

The two states are also demonstrably distinct sets. Every G midpoint has
yz-radius at most 1/4, so every point of R has yz-radius at most
`1/4+(7/50)a`, approximately 0.413399. A retained L vertex has yz-radius
8/15, approximately 0.533333. That vertex lies in L and cannot lie in R.
This distinction is between the two coupled states; no comparison asserting
inequality with either old source attractor is needed.

## Linking inside L

Concatenate F_i(gamma_R) around each of the two 14-edge cycles. These are
closed paths alpha_0 and alpha_1 entirely inside L. Their images lie in the
two unions of balls B_i^L, whose positive separation was checked afresh.
The bridge path F_bridge(gamma_R) joins their surrounding groups; its full
copy lies in B(0,b/15).

Each edge path and its scaffold segment lie in the same convex ball. Linear
interpolation gives an endpoint-fixed homotopy inside that ball. The two
closed paths remain disjoint throughout the simultaneous homotopy. They
therefore have the scaffold linking number, independently recomputed as -1.
These witnesses need no auxiliary closures. Their parametrizations are not
proved simple.

## The specified-closure invariant inside R

Concatenate G_j(gamma_L) along each 12-edge strand. The resulting paths
beta_0,beta_1,beta_2 lie in the three respective unions of B_j^R. These
unions are mutually separated by the 432 fresh ball comparisons.

For radial phases p_0=(1,0), p_1=(-3/5,4/5), p_2=(-3/5,-4/5), close beta_g
by the fixed ambient path

    (7/8,p_g/4) -> (7/8,p_g) -> (-7/8,p_g) -> (-7/8,p_g/4).

Every closure avoids both other strand-group ball unions, by the 216 exact
comparisons; different closures avoid one another, by 27 exact segment
comparisons. Hence all three resulting closed path images are pairwise
disjoint. A closure is allowed to meet its own path; individual simplicity
is not a premise.

Homotope each G_j(gamma_L) to its scaffold edge in B_j^R and leave closures
fixed. Different closed component images remain disjoint throughout.
Independent rational projection gives linking numbers +1,+1,+1. The
scaffold's common radial polygon has winding +1 and never vanishes, as
checked directly from the exact circle samples, so it is the stated full
twist. The infinite paths share its specified-closure linking invariant;
they are not proved axially monotone or ambiently isotopic to simple strands.

For continuous maps of circles with disjoint images, linking can be defined
via the normalized displacement map and is homotopy invariant. Proper
similarities preserve it; see
[Goldstein and Hajłasz, arXiv:1812.11888v2, printed p.18 and Proposition 51](https://arxiv.org/pdf/1812.11888v2).
The checker uses the orientation-preserving shear
`(x,y,z)->(x+z/37,y+z/53,z)` and half the signed mixed-crossing sum. The
crossing formula is given in
[Ozsvath, Stipsicz and Szabo, Grid Homology for Knots and Links, Definition 2.1.12](https://web.math.princeton.edu/~petero/GridHomologyBook.pdf).
This projection differs from the generator's. All parameters, depth
differences and crossing signs in the receipt are rational.

The rope closures are not IFS maps or extra material. They need not avoid
other pieces of L or R. Their purpose is to specify an invariant for open
strand witnesses with these ports; no intrinsic linking of freely moving
open ends is asserted.

## Both whole structures recur forever

Substitution yields ordinary fixed IFS equations

    L = union_(i,j) (F_i composed with G_j)(L),
    R = union_(j,i) (G_j composed with F_i)(R).

Each contains 1,218 listed proper contracting compositions, with ratio at
most 357/12500. Their exact definitions are compositions of the checked
factor maps. The ordinary export files are additionally checked against
those factors by direct affine application on test points; this export
agreement is a numerical audit, separately labeled from the proof.

Every allowed alternating prefix h carries the complete set of its target
state. An even prefix returns to the starting state; an odd prefix switches
state. It transports the appropriate strand/loop witnesses and, when
applicable, their auxiliary closures. Proper similarities multiply
clearances by their contraction ratio and preserve linking.

For any x in either state, address cylinders contain x and have diameters
tending to zero. A sufficiently deep cylinder and one of its children
therefore place copies of both complete states in any neighborhood of x.
The transported auxiliary closures also fit once the prefix is sufficiently
long, because the original closure union is bounded. They still need not
belong to the attractor. This is exact fixed alternation, not a deformation
or a rule that changes at different refinement levels.

## Common dimension and limits

Hausdorff dimension is invariant under similarities and takes the maximum
over a finite union. The first equation alone therefore gives
`dim_H(L)=dim_H(R)`. Connectedness and the retained A/B endpoints give the
lower bound 1. The ordinary two-step cylinder cover gives the common upper
bound s defined by

    (sum_i r_Fi^s)(sum_j r_Gj^s) = 1.

At exponent 2 the exact product is

    (122063/219375)(34063/73984) = 4157831969/16230240000 < 1.

Consequently `1 <= dim_H(L)=dim_H(R) <= s < 2`, with s approximately
1.656274953576529. Equality with s is not proved.

The same endpoint/enclosure argument permits independently chosen fixed
rolls on either factor scaffold, but the present candidate fixes the
selected rolls once and for all. No exact-dimension, OSC, full contact,
simple-path, ambient-isotopy classification or novelty claim is made.
External mathematical review remains pending. Finite points and tubes are
visual approximations and are not used as evidence for these infinite-set
conclusions.
