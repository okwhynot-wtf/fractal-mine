# Three new ways for space to repeat

These additions broaden the construction rules in Fractal Mine. They are explorations of established mathematical ingredients, not certified discoveries of previously unknown fractals.

Start with **New rule families** on the homepage. There are nine starting recipes across three mechanisms. All eight previous families and their earlier recipes remain available.

## Woven edges

A connected motif is divided into short edge intervals. A smaller motif replaces every interval, meeting its actual endpoints. Changing **Copies along each edge** changes the number and size of the copies; changing **Different recursive stages** allows A → B → C → A.

Try **Three-stage woven strands**, then change the motif or subdivision count. Wireframe is the default because fine tubes can become smaller than a screen pixel. All generations can be shown for context, but this is a replacement construction: the infinite set does not retain the drawn ancestor scaffolds by definition.

For an edge from u to v divided into m intervals, interval j runs from u + j(v − u)/m to u + (j + 1)(v − u)/m. A similarity sends the child's two ports to those endpoints; its scale is the interval length divided by the port separation. The roll around that interval changes how the next motif opens into space.

## Polyhedral chambers

A retained tetrahedral or octahedral frame grows smaller chambers at its **vertices, edge centres or face centres**. These are different attachment rules, not just different viewing angles. A second inner chamber adds another connected layer.

Try **Nested face chambers** and compare the attachment choices. The placement maps have the form f(x) = sRx + (p − sRa), where a is a child attachment point and p is its parent site. Matching placements follow the solid's rotation group. The attachment checker tests the actual affine images against the stored frame. Unrestricted mutations may lose that attachment; the interface reports this rather than assuming connectivity from a family name.

## Threaded scales

A ring generates smaller rings passing through its circumference. Those rings generate their own smaller rings. One, two or three changing stages produce different sequences of orientations and sizes.

Try **Counterturned threading**, then play the recursive journey. The **Outside — unlinked control** moves the children out of the parent ring and gives a useful comparison. The local check computes linking and clearance from the actual closed polygons. A verified nonzero linking number establishes linking for those checked parent–child pairs. It does not establish that all descendants are mutually disjoint, or classify the infinite set.

Rotating a prototype child placement around the parent generates the complete ring of copies. Applying the same invertible similarity to a checked pair preserves that pair's linking at a deeper address; other loops at that address may still interact with it.

## Searching across the new rules

Choose **New construction rules** as the mining starting point and **Explore new construction rules** as the search mode. The miner can change discrete choices such as motif, attachment site and stage count, and switch between these three mechanisms. **Stay within the starting family** keeps the mechanism while still exploring its structural controls. Prefer symmetry remains the default; unrestricted and strict options remain available.

This is a finite, editable construction vocabulary, not an unrestricted theorem or formula inventor. The existing novelty score still rewards measured difference from the archive. Its current evaluator does not yet include the new parent–child linking witness; that evidence is reported separately. A larger score is not evidence of historical novelty or beauty.

The [comparison sheet](construction-campaign.html) contains actual finite previews, editable recipes, systematic controls and a seeded mining batch. Its [machine-readable evidence](construction-campaign.json) and [run notes](construction-campaign.md) record coverage and limitations.

## Reproduction and compatibility

**Recipe → Download exact recipe** includes the seeds and every affine matrix and translation. Save variation and Share preserve those rules and the selected journey settings. Woven edges use Kᵢ = ⋃ fᵢⱼ(Kⱼ). Retained chambers and threaded rings use Kᵢ = Cᵢ ∪ ⋃ fᵢⱼ(Kⱼ), where Cᵢ is the seed graph or loop. Every accepted compiler configuration is checked for contraction.

The three compilers are version 3. Earlier version 1 and 2 families retain their definitions. Search receipts now record `persistent-mining-v3` and the rule mode; version 2 search remains available for replay of older session batches. The scoring evaluator remains `spatial-mining-v2`, so historical scores have not silently changed meaning. Published compilers are versioned together with their metadata and presentation defaults.

## Related constructions

Endpoint substitutions belong to the established graph-directed IFS framework; Rao and Zhang discuss ordered graph-directed systems and chain conditions in [Space-filling curves of self-similar sets (I)](https://arxiv.org/abs/1509.06276). Our discrete vocabulary and visual search are a design exploration within that broader setting.

[Antoine's necklace](https://www.math.brown.edu/reschwar/MathNotes/antoine.pdf) is an important related use of linked structures across scales. It uses nested linked solid tori and has a Cantor-set limit. The retained parent loops here define a different construction; visual resemblance does not establish topological equivalence.
