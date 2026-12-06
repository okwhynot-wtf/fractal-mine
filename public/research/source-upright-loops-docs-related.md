# Related work and provenance

Upright Loops is an explicit construction developed through a computational and mathematical search. Exact self-similarity, graph-based endpoint matching, spatial rotations, overlapping copies and infinite loop topology all have substantial precedents. The inspected sources did not reveal the identical sixteen-map recipe; that is **not a proof of originality**.

## Closest construction precedents

Fletcher and Stoertz's [*Genus 2 Cantor sets*](https://arxiv.org/abs/2009.12427) is a close visual predecessor: smaller double-loop shapes are arranged around a larger figure-eight, including a central four-way arrangement. Their limit is a totally disconnected Cantor set; Upright is connected and carries essential loops. The distinction is topological, while the recursive double-loop motif is clearly established prior art.

Wen's [*Fractal necklaces with no cut points*](https://arxiv.org/abs/2105.00407) studies connected self-similar necklace systems. Its defining cyclic singleton-contact pattern differs from Upright's supplied presentation, whose central pieces form a four-clique. That presentation-level difference does not classify every possible alternative presentation or homeomorphism type.

Kamalutdinov, Tetenov and Vaulin's [*Self-Similar Jordan Arcs Which Do Not Satisfy OSC*](https://arxiv.org/abs/1512.00290) gives a spatial endpoint-matched construction with one-point intersections and failure of the open set condition. It is especially relevant to the ongoing contact question: failure of OSC in R³ does not by itself force extra contact points.

Dai, Rao and Zhang's [edge-to-trail substitution framework](https://arxiv.org/abs/1511.05411) supplies established language for finite skeletons and graph-based self-similar constructions. Badger and Vellis prove broader connected-attractor parameterization results in [*Hölder Parameterization of Iterated Function Systems and a Self-Affine Phenomenon*](https://doi.org/10.1515/agms-2020-0125). The general organizing ideas are not claimed as new.

## Theorems used in the analysis

| Primary source | Role and scope |
|---|---|
| Hutchinson, [*Fractals and Self Similarity*](https://maths-people.anu.edu.au/~john/Assets/Research%20Papers/fractals_self-similarity.pdf) | Existence and uniqueness of the compact similarity attractor and standard dimension bounds. |
| Hochman, [*On self-similar sets with overlaps and inverse theorems for entropy in R^d*](https://arxiv.org/abs/1503.09043), Corollary 1.7 | Algebraic, linearly irreducible similarities without exact overlaps attain the similarity dimension, capped by ambient dimension. Upright-specific freeness and irreducibility are separate work. |
| García, [*Assouad dimension and local structure of self-similar sets with overlaps in R^d*](https://arxiv.org/abs/1909.03148), Corollary 1.6(1) | Gives full Assouad dimension after the verified weak-separation failure and dense-rotation premises. |
| Fraser, Henderson, Olson and Robinson, [*On the Assouad dimension of self-similar sets with overlaps*](https://arxiv.org/abs/1404.1016), Theorem 1.4 | Weak separation forces equality of Hausdorff and Assouad dimensions in the applicable full-span setting. |
| Eda, [*Singular homology groups of one-dimensional Peano continua*](https://doi.org/10.4064/fm232-2-1), 2016, Lemma 4.8 and Theorem 1.1 | Inclusion-induced first-homology injection and the abstract Hawaiian-earring homology classification after the hypotheses are checked. This does not classify the embedding or the space itself. |
| Nassiri and Zareh Bidaki, [*Cantor sets in higher dimensions I: Criterion for stable intersections*](https://arxiv.org/abs/2502.02906) | Relevant recurrent-covering method. Its regular-Cantor hypotheses are not automatically satisfied by connected Upright; no stable-intersection theorem is asserted here. |

The construction-specific contribution is the fixed spatial recipe and the accompanying arguments, bounds, code and visual exploration. Its value and relationship to other examples need assessment by researchers familiar with the field. No claim of “the first spatial loop fractal”, “a new kind of fractal” or a new general homology phenomenon is intended.

The repository contains original research notes and verification code. Third-party papers remain at their authors' or publishers' sites and are not redistributed. Code and data use the [MIT license](../LICENSE); original writing, images and films use [CC BY 4.0](../CONTENT-LICENSE.md).
