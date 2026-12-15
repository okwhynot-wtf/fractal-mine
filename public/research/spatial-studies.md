# Mining six spatial families

In **Discover**, choose a family and start with **Explore the whole family**. Open a find, adjust **Shape**, then choose **Mine around this** for closer relatives. **Inspect** changes depth and isolates parts. Those display choices do not count as new shapes.

**Difference** is the average distance to up to five nearby designs from the same family. The search compares the batch with itself, starting recipes, saved finds and recent results from this session. It uses samples of the spatial distribution together with family-specific features such as relative spoke positions, tip contacts or occupied cells. Scores help compare siblings. They cannot establish mathematical novelty, and a similar score in another family has a different meaning.

**Sixfold Lace** offers symmetry preferences when exploring all placements. A close search fixes the starting placement. In the other five families the construction itself determines which symmetries are possible. A close search can exhaust a finite selection, such as the 37 heights of the original Sixfold contact curve. Switch back to the whole family for more options.

Start with [Sixfold Lace](../#study-sixfold). Turn it sideways, choose **Recursive journey** for a 42× zoom and watch a whole wheel emerge on a gold edge. Try Spokes next. In [Parallax](../#study-parallax) turn the two shapes, then press X, Y or Z in **Inspect** to compare their shadows.

**Share** keeps the study, settings, level and component selection in the URL. **Download exact recipe** saves those choices for Import recipe in Fractal Mine. **Download map data** gives numerical data for a separate implementation. The two short films show specific examples, Rim and seed 17. Zoom in the live viewer follows the current network.

## [Sixfold · alternating lobes](../#study-lobes)

Start with **Copper Sixfold**. Choose **Journey → Viewpoint → Twin passages** to look through two opposite lobes. **Recursive journey** follows the first map four times. At each step the camera undoes that map's scale, translation and rotation. The display fades neighbouring material and resamples the next copy to keep its details visible.

This sculpture and Sixfold Lace use different rules. The sculpture repeats the whole set around a ring. There is no input curve, solid ball or connecting mesh. The render places a lit sample at the centre of each selected finite address. The level and the apparent thickness of the samples are display settings. Use **Mark joins** to see one particular contact for each neighbouring pair. This need not be a complete list of contacts.

### Construction

For even n let φ = 2πk/n and σ = (−1)^k for k from 0 to n−1. Use the tangent a = (−sin φ, cos φ, 0) and let Q rotate by σα about a.

    G_k(x) = (cos φ, sin φ, σh) + r Qx
    K = union of G_k(K)

In a map download, t is the translation and Q is a row-major rotation. The limit is self-similar for every setting because these same shrinking maps repeat. For even n, a turn by one sector combined with reflection in z = 0 advances the pattern by one sector. A pure turn by two sectors also works. Six lobes need not mean sixfold rotation about the vertical axis.

- **Original** uses the supplied Phase 07 parameters. With n = 6 and h = 1/√2, r ≈ 0.4761783861615477 and α ≈ 29.965238°. The reference equations make the infinitely repeating addresses 01153513 and 10024204 reach the same point. The project's interval argument applies to the exact root. The browser uses rounded coefficients. The source's Phase 09 passage axes are parallel to (−1, 0, 1).
- **Vary height** follows that pair of addresses to 37 heights from 0.48 through 1.20. At each step a numerical solve varies r and α together to place the fixed point of 01153513 on the horizontal bisector. These are experimental continuations outside the source interval [0.7070, 0.7072]. The original passage claims do not carry over automatically.
- **Join tips** uses a shorter route to a shared point, described below. The 2,194 slider settings count parameter choices. Some give congruent forms, for instance by reflection.
- **Free settings** allows independent changes of even lobe count, tilt, height and scale. There is no guarantee of contact here.

### Making tips meet

Choose an even index j (2 or 4) smaller than n/2. Let P be the fixed point of map j. Set the scale and height so that G₀(P) lies on the horizontal bisector of sectors 0 and 1. The following formulas give one such family.

    β = π/n,  θ = 2πj/n,  A = cos θ,  B = sin θ / tan β
    c = cos α,  s = sin α
    r = 1 / (B + c(1 − A))
    ρ = 1 / (1 − rc + r²s²(1 − A))
    h = rsρ (A + rc(1 − A))

For the allowed settings 0 < r < 1. In the vertical plane of sector j, the radial and vertical coordinates of P are ρ and z = −rsρ(1 − A). Substituting in the fixed point equations gives ρ = 1 + r(cρ + sz) and z = h + r(−sρ + cz).

Now G₀(P) has vertical coordinate h + r(−sρA + cz) = 0. Its horizontal coordinates are ρ[1 − rc(1 − A)] and rρ sin θ, so it lies on the bisector at angle β. A half-turn about that bisector sends map k to map 1−k modulo n. It fixes this point. Thus the two addresses 0 followed forever by j, and 1 followed forever by 1−j modulo n, reach the same location. Symmetry supplies contacts all around the ring. Starting from a sufficiently large invariant ball, every successive union of copies stays connected through these shared points. The nested compact intersection is connected.

This argument concerns the ideal formulas. The viewer evaluates the two addresses separately in floating point. It does not establish uniqueness of the contacts, a count of tunnels or historical novelty.

## Three networks of straight edges

Begin with the unit segment from O = (0,0,0) to E = (1,0,0). At each level replace every segment with an oriented copy of the whole first graph. A map record gives a translation t, a positive scale r and a rotation Q in row-major order. Apply **F(x) = t + r Qx** to column vectors. Thus the endpoints of any image are t and t + rQE. Use the full map list at every level. The filters isolate descendants of selected outer edges.

### [Compass Lace](../#study-compass)

The following counts and dimensions refer to the reference designs. Compass Lace can use 3–10 spokes and a radius of 0.120–0.300. Child roll in degrees replaces Q by Q Rₓ(roll) on the spokes and rim. In Borromean Loom it acts on ring segments only. In Sixfold Lace it acts on each selected wheel edge before composition with the inserted Loom. Both endpoints on the local x axis stay fixed. This does not rule out new intersections elsewhere.

Divide the unit segment in half at C. On the perpendicular plane draw a regular pentagon around C with radius 1/5. Connect every corner to C and keep the rim. This gives twelve maps. For the spine halves use Q = I. For each other edge a → b, set t = a, r = |b − a|, d = (b − a)/r and use the three columns d, E and d × E for Q.

### [Borromean Loom](../#study-borromean)

Use a spine of even length m, initially 8. Centre the rectangle with corners (±2, ±1, 0) and its two cyclic coordinate permutations at (m/2, 0, 0). Join that centre to (m/2, 0, 1). Divide all lines into positive unit edges. For an edge starting at p use t = p/m, r = 1/m and one of these rotations.

- Along x use (x,y,z).
- Along y use (−y,x,z).
- Along z use (−z,y,x).

There are m + 37 maps. The three rings illustrate collective linking when considered on their own. The spine and bridge also connect the full graph.

### [Sixfold Lace](../#study-sixfold)

Change the Compass polygon to a hexagon of radius 5/21. All twelve non-axial edges now have the same length. Choose exactly six. On each chosen edge replace F by the 47 compositions F ∘ L, using the Loom above with m = 10. The numbers 0–5 denote spokes and 6–11 denote successive sides. Group 0 denotes the plain edges or spine, 1 the short bridge, and 2–4 the rectangles.

Each resulting wheel has 290 maps, with scales 1/2 twice, 5/21 six times and 1/42 another 282 times. Their squared scales sum to 1. The dimension 2 result uses separation as well as that equation. One can enclose the maps in a double cone of slope 4/7 about the spine. Its two ends taper to the endpoints. Neighbours at a wheel junction make angles of at least 60°, more than twice the half-angle of the cone. The ten-unit Loom also fits inside this cone along each edge.

The 924 possible placements reduce to 160 when rotations of the wheel are identified. This counts arrangements, with no claim that all 160 differ topologically. The first graph has 255 vertices and 36 independent cycles. The live viewer expands up to 84,100 edges at once. The zoom reveals the chosen child in more detail and fades its neighbours as the camera enters it.

## [Parallax](../#study-parallax)

The gold and teal structures differ in space but give identical counts along each coordinate axis. The viewer measures the number of unequal bins from integer positions before projecting the points to a screen. Colour, overlap and antialiasing can affect the display.

The map data contains two binary words. At level j the bit selects one of two shift lists. For each anchor g and each of the four shifts b in that list, form a digit d = g + b. Its map is **F(x) = (d + x) / 39**. Each bit chooses 612 maps.

- At level one plot the centres (d + 0.5)/39, adding 0.5 to every coordinate.
- At level two, for each first digit use the next bit to choose the shifts for a second digit e. Plot (39d + e + 0.5)/1521.
- When repeatRoot is true, use the same 153 anchors twice. Otherwise use childAnchors[i] for children of anchor i. The four shifted copies share the same child layout, even across different mask choices.

Original uses the fixed construction. Choose cycle count uses one fixed pair of rerouted paths per count, from 8 to 67. These are independent cycles of the first face-contact graph for each mask. A new cycle need not wind around the opposite colour. In this search the rank of the first-level linking matrix stays four.

[Matched tips](../#study-parallax?mode=tips) explores a different change. Move terminal cells on the two original masks together. Among the menus of 25 movable tips per colour, 480 joint choices preserve matching projections between the two colours. The projections can change from the original. Match 1 is the original pair. Every other choice gives an example of a 3D displacement with different ordered-pair counts. For example, match 2 contains nine pairs in mask 0 with displacement (3, −1, 2) and eight in mask 1. Here the download provides masks directly. Use the word bits to select a list of digits at each level.

Seeded routes use a coupled random variation. A reproducible draw uses SHA-256 of the UTF-8 decimal seed, a slash and the preceding anchor coordinates as bytes in order, with no shift or mask labels. Interpret the digest as a big-endian integer, reduce modulo the product of the two path counts (196190806422 and 87359641609), then take quotient and remainder by the second count. The path tables in the generator select the corresponding two monotone routes. A two-level map download already contains all resulting anchors.

Matching shadows do not settle the topology of an infinite component. In particular the distinction proved for the original binary sequences is not assumed to extend to rerouted examples.

## [Spatial Bloom](../#study-bloom)

For each of the twelve records reshape A as a 3 × 3 row-major matrix. Use

    F(x) = v + A(x + h |x|²) / (1 + 2 h·x + |h|² |x|²).

The scale varies within each image. Start from the origin and compose one map per level. The whole bloom has twelve separated lobes. Isolating lobe i adds its map to the outside of the composition, then frames that image. The renderer shows all addresses up to level four and a repeatable stratified sample of 180,000 beyond that. The working dimension estimate of about 2.291 comes from the varying contraction rates.

In Bloom variations, scale each h by the bend percentage and replace A by the copy size multiplier times Rᵥ(roll) A, rotating around the axis through v. At zero bend the maps are similarities. The dimension estimate above is specific to the original Bloom. Download map data for the adjusted matrices. Bloom and Parallax use turntable playback. The other four families also support zooming through a recursive copy when viewing the full design.
