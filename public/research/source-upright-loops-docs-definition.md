# The exact construction

Upright Loops is the compact attractor of sixteen fixed, orientation-preserving similarities in three-dimensional space. Its defining unit follows two eight-edge loops sharing one central vertex. Every smaller cylinder is an exact similar image of the entire attractor, so the construction continues indefinitely.

The authoritative data is [upright-loops.json](../data/upright-loops.json). The rational vertices and edge directions define the mathematics; the decimal matrices in that file are convenient display exports.

## Vertices and directed edges

The reference endpoints are A=(-1,0,0) and B=(1,0,0), two units apart. Vertex indices are zero-based.

| Index | x | y | z |
|---:|---:|---:|---:|
| 0 | -1 | 0 | 0 |
| 1 | -4/5 | -2/5 | -1/20 |
| 2 | -1/2 | -1/2 | 1/20 |
| 3 | -1/5 | -2/5 | -1/20 |
| 4 | 0 | 0 | 0 |
| 5 | -1/5 | 2/5 | -1/20 |
| 6 | -1/2 | 1/2 | 1/20 |
| 7 | -4/5 | 2/5 | -1/20 |
| 8 | 1/5 | -2/5 | 1/20 |
| 9 | 1/2 | -1/2 | -1/20 |
| 10 | 4/5 | -2/5 | 1/20 |
| 11 | 1 | 0 | 0 |
| 12 | 4/5 | 2/5 | 1/20 |
| 13 | 1/2 | 1/2 | -1/20 |
| 14 | 1/5 | 2/5 | 1/20 |

Maps 0–7 follow the left cycle:

`0→1→2→3→4→5→6→7→0`.

Maps 8–15 follow the right cycle:

`4→8→9→10→11→12→13→14→4`.

## The similarity on an edge

For an edge U→V, set e=V−U, L=|e| and v=e/L. Define

```text
w = (-v_y, v_x, 0) / sqrt(v_x²+v_y²)
n = v × w
R = [v, n, -w]                 # columns, not rows
r = L/2
t = (U+V)/2
f(x) = r R x + t
```

No edge has zero horizontal projection. This is a fixed positive 90-degree local roll about each directed edge: the stored half-angle tangent is q=tan(90°/2)=1 for every map. It gives f(A)=U and f(B)=V exactly.

Eight contractions are 9/40 and eight are sqrt(11)/20. All are less than one, so the standard contraction theorem supplies a unique nonempty compact set

```text
K = f_0(K) ∪ f_1(K) ∪ ... ∪ f_15(K).
```

The rational construction and square roots place every coefficient in Q(sqrt2,sqrt5,sqrt11). [The exact checker](../research/upright/intersections/independent_certificate.py) reconstructs the maps directly from the vertices and checks orthogonality, orientation, scales and endpoint matching.

## What an infinite zoom means

For a finite address w=(i₁,…,iₙ), write f_w=f_i₁∘…∘f_iₙ, with the first letter outermost. The cylinder K_w=f_w(K) contains a complete smaller copy. Its diameter is the diameter of K multiplied by the product of its contraction factors, tending to zero along every infinite address.

The endpoint graph guarantees that K is connected and retains all fifteen vertices. Four of those vertices are noncoplanar, so the attractor has full three-dimensional affine span. The two root loops can be realized as continuous paths in K; their straight polygonal construction edges should not be mistaken for material in K.

A rendered point cloud, mesh, bead or tube has finite resolution and thickness. It illustrates K and does not define it. Changing glyph size or lighting leaves the similarities fixed; changing edge rolls creates a different member of the broader construction family. The results on this site concern the fixed Upright recipe unless explicitly stated otherwise.

See [results and proof status](results.md), [related work](related.md), and [reproduction](reproduce.md).
