# Results and open questions

The research notes derive the results below for the fixed Upright Loops recipe and supply reproducible exact or outward-interval checks. They have been cross-checked within the development process. **The original mathematical arguments await independent mathematical review; they are not peer reviewed or proof-assistant formalized.** No historical novelty claim is made.

## Exact Hausdorff dimension

The derivation gives

```text
dim_H K = s = 1.706651480477435992805207868585662745171374...
8(9/40)^s + 8(sqrt(11)/20)^s = 1.
```

This is not obtained by fitting a rendered image. An all-length argument proves that distinct finite words never define the same full affine map. One finite-field test distinguishes the half containing the final letter; a second test separates different letters within each half in an auxiliary inverse attractor. Right cancellation then proves freeness at every finite length. Algebraicity and an exact irreducibility check allow application of Hochman's Corollary 1.7. An outward interval calculation brackets s to width 10^-40.

Read the [full dimension proof](../research/upright/intersections/arithmetic/ALL_LENGTH_FREENESS.md). A [separate implementation](../research/upright/intersections/independent_certificate.py) reconstructs the finite premises from the rational edge formula. The analytical induction and theorem application remain part of the written argument; passing finite checks alone is not an all-length proof.

## Spatial loops and separation

The construction is a connected, locally connected continuum with full affine span in R³. Two vertical cylinders, centred on (x,y)=(-1/2,0) and (1/2,0), with radius 1793/10000 avoid the whole infinite attractor. Two continuous loops in K have independent winding numbers about those axes.

The [topology note](../research/proofs/topology.md) explains why copied loop classes survive inside the full set, even where other copies overlap. Applying Eda's published theorem identifies the abstract first singular homology with that of the Hawaiian earring. This does not identify the spaces themselves: Upright has essential loops in every neighbourhood of every point.

The specified similarities fail both the open set condition and weak separation. The rotation and separation argument gives Assouad dimension 3, using García's theorem. The gap between Hausdorff and Assouad dimensions also excludes an alternative finite similarity presentation satisfying weak separation. These are applications of established theorems to this example; see the [separation note](../research/proofs/separation.md) and [related work](related.md).

## Copy intersections: still unresolved

The first-level contact graph is completely classified: **20 pairs meet and 100 pairs are disjoint**. Every meeting pair contains its retained shared vertex. Whether any of these pairs share additional points remains open; no first-level contact has been proved to be a singleton.

The exact-dimension argument does give all-scale restrictions: no intersection of incomparable generated cylinders contains an entire generated cylinder; those contacts are nowhere dense in K and in each incident copy. Uniquely addressed points form a dense residual subset. These statements do not bound the Hausdorff dimension or cardinality of a contact.

The retained vertices have complete infinite address automata. Exact finite checks find no additional generated-endpoint coincidence through depth seven. Three pairs of actual fractal points in different first-level copies are less than 10^-44 apart away from their known vertex, but exact arithmetic proves the nominated points are distinct. They are evidence motivating the search, **not additional intersection points**.

For the 4–15 pair, an all-length arithmetic argument rules out repetition of exact relative rotation states along any refining path. This prevents a finite graph of exact states from closing; a validated recurrence among regions of configurations could still work. Short periodic-tail searches have not supplied a common point. [Current continuation report](../research/upright/intersections/arithmetic/continuation/REPORT.md)

## Evidence boundaries

| Item | What it establishes |
|---|---|
| Exact rational/radical checks | Finite algebraic identities and strict inequalities |
| Outward intervals | Enclosures of specified quantities, including complete cylinder bounds |
| Written induction and compactness arguments | The stated all-length conclusions, conditional on their checked premises |
| Finite near-contact addresses | Very close, distinct points; no infinite continuation theorem |
| Images and films | Visualizations at finite resolution |

The [reproduction guide](reproduce.md) identifies the commands and their scope. The complete homeomorphism type, fundamental group, contact cardinalities and contact dimensions remain unclassified here.
