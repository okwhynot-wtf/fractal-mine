# Current v2 mining comparison

The paired bootstrap interval includes zero; this comparison does not establish a coverage advantage.

This comparison tests the current versioned evaluator and symmetry-aware family search. It does not replace or reinterpret the historical benchmark.

- 10 paired search seeds, 72 attempts per algorithm per seed.
- 87/96 independent probes fit the stated finite-evaluation budget.
- Mean held-out distance: novelty **0.039306**, uniform-parent random **0.039361**; lower is better.
- Paired random-minus-novelty difference: **0.000054**, 95% bootstrap interval **[-0.000731, 0.000878]**.
- Accepted offspring: novelty **659/720**, random **659/720**.

Both methods use the same family allocation, mutation and symmetry draw schedules, initial inputs, finite budgets, and recommendation constraints. Parent choice is the treatment. All accepted offspring contribute to the coverage measurement. The numerical novelty score is not a historical novelty claim.

Run from the project root:

`node scripts/benchmark-mining.mjs`

The [JSON evidence](mining-benchmark-v2.json) contains source hashes, exact bootstrap inputs, starting recipes, held-out recipes, masks, descriptors, per-seed rejection counts, ancestry and uncertainty details.

## Limits

- Descriptor coverage is not historical novelty, topological inequivalence, or mathematical significance.
- The tested default preserves the fixed v2 family vocabulary; it is not a grammar-synthesis benchmark.
- Unknown feature pairs are masked; descriptor distance need not be a metric with the triangle inequality across different masks.
- Excluded or incomplete probes are reported; the probe distribution is conditional on finite evaluation budgets.
- Recommendation quotas are shared by both methods; coverage uses all accepted offspring, not only the twelve recommendations.
- Attempt budgets are matched. Actual evaluation counts and all rejection categories are reported; construction errors could make evaluation counts differ.
- Bootstrap uncertainty covers search-seed variation for one fixed probe set, not every possible probe distribution or compiler version.
- No result is forced to favor novelty search. The historical benchmark remains a separate unchanged artifact.
