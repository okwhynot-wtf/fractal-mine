# Three planes

Imagine three closed frames. Remove any one and the other two slip apart. Leave all three in place and they hold one another captive.

In the **Three planes** layout, look at the three rectangles centred halfway along the spine. The long one lies flat, the next stands across it and the third stands lengthways. Follow just these three loops. The spine, spokes and two smaller loops to one side are extra parts of the network. Those smaller loops make ordinary Hopf links with the long frame.

The central three have a different relationship called a **Brunnian link**. Every pair has linking number zero. The arrangement only reveals itself when we consider all three together. This gives the miner a reason to look beyond pairwise counts.

## How to check it

Take the centre as the origin and measure in lattice steps. Each frame follows the boundary of the indicated rectangle.

| Frame | Plane | First interval | Second interval |
| --- | --- | --- | --- |
| A | z = 0 | −3 ≤ x ≤ 3 | −1 ≤ y ≤ 1 |
| B | x = 0 | −2 ≤ y ≤ 2 | −1 ≤ z ≤ 1 |
| C | y = 0 | −1 ≤ x ≤ 1 | −2 ≤ z ≤ 2 |

First fill in each rectangle with a flat sheet. The sheet of A misses the boundary of B, the sheet of B misses C and the sheet of C misses A. Each pair can therefore be separated when considered alone.

For the full triple, keep A's sheet flat. Bow B's sheet out to the side while keeping its boundary fixed, using this formula over the same y and z intervals.

**x = 4 min(1, 2 − |y|) (1 − |z|)**

The two sheets are now disjoint. Wherever B's sheet has z = 0 and |y| ≤ 1, its x-coordinate is 4, beyond the end of A.

Walk around C, going up its x = 1 side and down its x = −1 side. The four crossings in order are

1. B's bowed sheet at z = −¾.
2. A's flat sheet at z = 0.
3. B's bowed sheet at z = ¾, in the opposite direction.
4. A's flat sheet at z = 0, also in the opposite direction.

The order matters. Each sheet is crossed twice in opposite directions, but the crossings alternate. No adjacent pair cancels.

## Why the order proves a link

For a precise check, remove the two boundary curves A and B from space. Give each sheet a thin collar, tapering to zero thickness at its missing boundary. The collars can be disjoint because the two closed sheets have positive separation. Use the z direction for A and the x direction for B.

Map each collar across its thickness once around its own circle. Join the circles at a single base point and map everything outside the collars to that point. This gives a continuous map to a figure eight. The path of C reads **b a b⁻¹ a⁻¹** with suitable choices of direction. This reduced word in the two circle generators is nonempty, so the path cannot shrink to a point in the figure eight. Consequently C cannot shrink in the complement of A and B either.

This proves that the three selected loops together form a nontrivial link even though every proper sublink is trivial. The extra edges in the connected network leave those selected curves intact.

## What recurs

The complete port interval survives because its axis maps cover it. Every unit edge is a scaled image of that interval. The three rectangles therefore survive in the limiting set. Each return to the Three planes layout reproduces the triple at smaller scales, even if another layout alternates with it. Every neighbourhood of every point contains such a copy.

The miner looks for these specific rectangle boundaries in the integer graph, allowing translations, coordinate permutations and reflections. A missing match leaves other higher-order links open. The argument concerns ideal curves and makes no claim about contact between thick rendered tubes or historical novelty.
