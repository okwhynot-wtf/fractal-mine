# Exact definition

The open-centre three-ring fractal is the unique nonempty compact set \(K\subset\mathbb R^3\) satisfying

\[
K=\bigcup_{i=0}^{116}f_i(K).
\]

There are **117 distinct contracting similarities**, each with ratio \(1/12\). Every affine coefficient is rational. The following construction completely specifies the maps, including their rotations and ordering. The [exact recipe](../survey/open-center-m3-q1_2.json) and [generator](../survey/open_center.py) implement this definition.

## Rectangles, source edges and connections

Let

\[
G(x,y,z)=(z,x,y),\qquad
G=\begin{pmatrix}0&0&1\\1&0&0\\0&1&0\end{pmatrix}.
\]

This is a rotation through \(120^\circ\) about the line

\[
L=\{(t,t,t):t\in\mathbb R\}.
\]

The first rectangular loop \(R_0\) traverses these vertices in the stated order:

\[
P_0=(-2,-1,0),\quad P_1=(2,-1,0),\quad
P_2=(2,1,0),\quad P_3=(-2,1,0).
\]

Write \(R_j=G^jR_0\) for \(j=0,1,2\). The source interval and its midpoint are

\[
S_0=[P_0,P_1],\qquad c_0=(0,-1,0),
\qquad S_j=G^jS_0,\quad c_j=G^jc_0.
\]

The three connections are

\[
b_0=[(0,-1,0),(0,-1,-1)],\qquad b_j=G^jb_0.
\]

Each has length one and joins \(R_j\) to \(R_{j+1}\), with indices taken modulo three. They meet the rings only at their endpoints. Define the connected seed graph

\[
\Gamma=\bigcup_{j=0}^{2}(R_j\cup b_j).
\]

The rectangles are disjoint, with distance one between each pair. As a selected three-loop subset, they have the Borromean property: every pair is an unlink, while the triple is nonsplittable. The connecting segments belong to \(\Gamma\); they are not part of the selected link.

## The rotation convention

Let \(e_1,e_2,e_3\) be the standard basis. Every oriented seed edge is parallel to a coordinate axis. For its unit direction \(d\in\{\pm e_1,\pm e_2,\pm e_3\}\), choose

\[
\ell(d)=\min\{k:|d_k|=\min_h|d_h|\},\qquad h(d)=e_{\ell(d)}.
\]

The minimum uses the coordinate order \(1,2,3\). Put

\[
w(d)=d\times h(d),\qquad
F(d)=\big[d\ \ w(d)\ \ d\times w(d)\big],
\]

where the bracket lists **columns**. These are right-handed orthonormal frames with integer entries.

The roll in source-frame coordinates is

\[
T=\begin{pmatrix}
1&0&0\\
0&3/5&-4/5\\
0&4/5&3/5
\end{pmatrix}.
\]

Equivalently, its angle \(\theta\) has \(\tan(\theta/2)=1/2\), \(\cos\theta=3/5\) and \(\sin\theta=4/5\). For an edge with direction \(d\), use

\[
Q(d)=F(d)\,T\,F(e_1)^{\mathsf T}.
\]

Thus \(Q(d)e_1=d\), \(Q(d)^{\mathsf T}Q(d)=I\), and \(\det Q(d)=1\). This fixes the transverse orientation as well as the edge direction.

## All 117 maps

Use the following five oriented base edges, in order:

| Index \(a\) | Oriented edge \([U_a,V_a]\) | Length \(\lambda_a\) | Pieces \(n_a=3\lambda_a\) |
|---|---|---:|---:|
| 0 | \([P_0,P_1]\) | 4 | 12 |
| 1 | \([P_1,P_2]\) | 2 | 6 |
| 2 | \([P_2,P_3]\) | 4 | 12 |
| 3 | \([P_3,P_0]\) | 2 | 6 |
| 4 | \([(0,-1,0),(0,-1,-1)]\) | 1 | 3 |

For \(0\leq k\leq n_a\), define

\[
p_{a,k}=U_a+\frac{k}{n_a}(V_a-U_a),
\qquad d_a=\frac{V_a-U_a}{\lambda_a}.
\]

Each target piece has length \(1/3\). For \(0\leq k<n_a\), its map is

\[
f_{a,k}(x)=\frac1{12}Q(d_a)(x-c_0)
                 +\frac{p_{a,k}+p_{a,k+1}}2.
\]

Include its complete rotational orbit:

\[
f_{a,k,j}=G^j\circ f_{a,k}\circ G^{-j},
\qquad j=0,1,2.
\]

There are \(3(12+6+12+6+3)=117\) maps: 108 assigned to ring pieces and nine to connection pieces. The map \(f_{a,k,j}\) sends \(S_j\) exactly onto \([G^jp_{a,k},G^jp_{a,k+1}]\).

For the zero-based indices in the recipe, let

\[
(\sigma_0,\sigma_1,\sigma_2,\sigma_3,\sigma_4)=(0,12,18,30,36),
\qquad i=39j+\sigma_a+k.
\]

For example, map \(i=0\) is

\[
f_0(x)=
\begin{pmatrix}
1/12&0&0\\
0&1/20&-1/15\\
0&1/15&1/20
\end{pmatrix}x+
\begin{pmatrix}-11/6\\-19/20\\1/15\end{pmatrix}.
\]

All coordinates, frames, roll coefficients and scale factors in these formulas are rational. The recipe's **exact_maps** list stores fraction strings; its **maps** list supplies decimal exports for numerical rendering.

## The whole inside each part

Existence and uniqueness of \(K\) follow from the contraction theorem for finite IFSs. The standard reference is [Hutchinson, *Fractals and Self Similarity* (1981), §3](https://maths-people.anu.edu.au/~john/Assets/Research%20Papers/fractals_self-similarity.pdf).

For a finite word \(w=i_1\cdots i_n\), composition is outermost first:

\[
f_w=f_{i_1}\circ\cdots\circ f_{i_n}.
\]

Then \(f_w(K)\subseteq K\) is an exact copy of the entire fractal at scale \(12^{-n}\). The retained seed satisfies \(\Gamma\subseteq K\), so every such copy contains all three linked rectangles and their connections. Conjugation by \(G\) permutes the maps, giving \(G(K)=K\).

The [results](results.md) summarize the proved geometry and dimension bounds. The [paper](paper.md) supplies their proofs.
