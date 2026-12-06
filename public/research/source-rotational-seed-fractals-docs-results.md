# Results

The open-centre three-ring fractal is an exactly self-similar, path-connected subset of three-dimensional space. Its complete linked motif occurs in every finite-word copy, while a quantified opening runs through its centre.

All statements here concern the **117-map, ratio-\(1/12\) attractor** in the [exact definition](definition.md). The [paper](paper.md) gives the proofs.

| Property | Established result |
|---|---|
| Defining similarities | 117 distinct maps, all with rational affine coefficients |
| Scale per generation | \(1/12\) |
| Rotational symmetry | Invariant under \(G(x,y,z)=(z,x,y)\), a \(120^\circ\) rotation |
| Connectedness | Any point can be joined to the retained seed by a rectifiable path |
| Linked motif | Three pairwise-unlinked but collectively nonsplittable rectangular loops |
| Repetition | Every \(f_w(K)\) contains the complete transformed linked triple |
| Seed connections | Three unit-length peripheral segments |
| Guaranteed empty central ball | Radius \(1-\sqrt{10}/11\approx0.7125202\) |
| Guaranteed empty axial cylinder | Radius \(1/\sqrt2-\sqrt{10}/11\approx0.4196270\) |
| Hausdorff dimension | \(1.4421141\ldots\leq\dim_HK\leq1.9164398\ldots\) |
| Topological dimension | Exactly one |
| Ordinary three-dimensional volume | Zero |

Distances use the coordinates of the \(4\times2\) seed rectangles.

## Connected linked triples at arbitrarily small scales

The three rectangles and their connections form a finite graph \(\Gamma\) retained literally inside \(K\). A map assigned to an edge piece sends an entire source interval onto that piece. Those images cover \(\Gamma\), and the image of the connected seed under each map remains attached to it.

This gives connectedness. A stronger address-path argument joins any fixed point of \(\Gamma\) to any point of \(K\) with length at most

\[
\frac{507}{11}\approx46.09091.
\]

The bound is conservative. Its significance is that the limit paths have finite length.

For every word \(w\),

\[
f_w(\Gamma)\subseteq f_w(K)\subseteq K.
\]

The whole three-ring motif therefore survives at every generation. Every neighbourhood of a point of \(K\) contains an arbitrarily small exact copy of the entire attractor.

The selected three-loop subset has a separate link certificate. Exact projection and Fox three-colouring checks distinguish the triple from the three-component unlink, while explicit spanning-disk separation proves each pair is unlinked. See the [link calculation](../research/verify_link.py) and [certificate](../research/link_certificate.json).

## A certified opening

Let \(L=\{(t,t,t):t\in\mathbb R\}\) and set

\[
\delta=\frac{\sqrt{10}}{11}.
\]

The closed \(\delta\)-neighbourhood of \(\Gamma\) is invariant under the defining maps and contains \(K\). Since

\[
\operatorname{dist}(0,\Gamma)=1,\qquad
\operatorname{dist}(\Gamma,L)=\frac1{\sqrt2},
\]

it follows that

\[
\operatorname{dist}(0,K)\geq1-\delta,\qquad
\operatorname{dist}(K,L)\geq\frac1{\sqrt2}-\delta.
\]

Thus the corresponding open ball and infinite open cylinder are disjoint from the true attractor. The proof bounds the clearance of the infinite set.

An individual smaller copy inherits a scaled opening. Other copies may enter that transformed region, so the root opening does not establish global clearance for every nested hole.

## Dimension bounds

The dimension satisfies

\[
\boxed{\frac{\log36}{\log12}\leq\dim_HK
\leq\frac{\log117}{\log12}}.
\]

The upper bound comes from covering \(K\) by its 117 children at each generation. The lower bound comes from a selected 36-map subsystem whose image balls are strictly separated. The open set condition determines that subsystem's dimension; it is not assumed for the full 117-map system.

Exact integer inequalities also give the convenient strict bounds

\[
\frac75<\dim_HK<\frac{23}{12}.
\]

Indeed,

\[
36^5=60466176>35831808=12^7,
\]
\[
117^{12}=6580067382037190942729361
<6624737266949237011120128=12^{23}.
\]

The nontrivial connectedness of \(K\), together with \(\dim_HK<2\), gives topological dimension one. Its three-dimensional volume is zero.

## What has been verified

The checks combine analytic proofs with independently implemented exact arithmetic:

- The [constructor](../survey/open_center.py) checks rational rotations, determinant one, source endpoints, interval covers and rotational conjugacy.
- The [saved-recipe audit](../research/open_center_audit.py) reads the exported rational maps without importing the constructor. It checks all 117 distinct maps, complete edge coverage, connection geometry, the opening constants and the separated 36-map subsystem.
- The [seed verifier](../research/open_center_exact_verify.py) independently reconstructs the finite geometry and verifies the distance and dimension inequalities with rational arithmetic.

After splitting edges at the connection points, the seed has 18 vertices, 21 edges and one connected component. The selected subsystem's actual minimum squared separation between affine centres is \(81/200>1/4\), sufficient for its radius-\(1/4\) image balls to be disjoint.

The [saved-recipe audit report](assets/map-audit.json) and [exact seed certificate](../research/open_center_exact_certificate.json) record these checks. They are internal reproducibility evidence, not external peer review.

## Scope

The exact Hausdorff dimension and full symmetry group remain undetermined. The three connections are shortest direct straight bridges between their respective rings, and form a minimal nonempty peripheral \(C_3\) orbit; no global optimum over all connecting networks is asserted.

Rendered surfaces have finite thickness and resolution. They illustrate the attractor without defining its topology or volume. The project makes no claim of established historical priority.
