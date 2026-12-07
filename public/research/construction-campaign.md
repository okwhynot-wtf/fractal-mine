# Construction-rule campaign

[Open the visual comparison sheet](construction-campaign.html). [Inspect the complete numerical evidence](construction-campaign.json).

The survey records nine public presets, eighteen deliberate parameter variations and a bounded 36-attempt novelty search. All explicit seed graphs and affine maps are saved as individual recipe JSON files. This report adds construction mechanisms; it does not claim mathematical novelty. The existing evaluator remains spatial-mining-v2.

## What changed structurally

- **Woven edges:** real edge subdivision changes the number and placement of replacement maps. One, two and three distinct types can follow a directed stage cycle. Children align their ports with each stored subdivided edge.
- **Polyhedral chambers:** tetrahedral or octahedral rotations act on vertex, edge-centre or face-centre attachment sites. Retained connected frames and optional nested frames are part of the defining condensation equation.
- **Threaded rings:** the seed is one closed polygon per type. Linking is generated between successive generations by meridian placements, rather than being inserted as a linked-pair seed. An explicitly separated outside-placement mode is the control.

These use established graph-directed IFS, spatial-graph substitution, polyhedral symmetry and Hopf-link ingredients. See the [earlier literature review](research-report.md) for the research context; absence of an identified equivalent is not evidence of priority.

## Finite cross-scale evidence

The full stored polygon graphs were generated at depths 0, 1 and 2 with budgets of 12000 paths, 250000 points and 50000 addressed nodes per level. The report marks any cap explicitly. Endpoint welding uses tolerance 1e-8; interior edge crossings are not welded. 18/18 non-threaded survey recipes have one endpoint-connected component at every inspected level. This is a numerical finite-graph observation, not an exact connected-attractor proof.

All symmetric chamber survey recipes also have independently checked child-vertex/parent-vertex identities. Unrestricted mined variations may deliberately break these attachments; their failed witnesses remain explicit in the evidence. Woven replacement witnesses check every stored edge is covered by the appropriate child port image. For exact ideal equations, these identities support an induction on connected finite approximants; the report's rounded coefficients remain floating-point witnesses.

For threaded recipes, every local parent/child pair is independently tested when within the verifier budget, and up to nine actual generation-one/generation-two pairs are checked after composing their address maps. 7 survey recipes pass the local threaded-pair check; 2 are independently verified separated controls. Inspect reliable flags, pair counts and sibling-clearance coverage. Nonzero linking of a particular disjoint pair does not establish global disjointness from other branches, limit-set homology or higher-order linking. Invertible affine maps preserve the local linking relation up to orientation, conditional on the checked ideal pair; the finite calculations here do not establish a globally embedded infinite link.

## Search results and limits

The search uses seed 104729, three rounds of twelve attempts and ruleMode=explore. It accepted 32 variations and recommends 12. 8 accepted results switch registered mechanisms; 30 make an explicit discrete rule change. All acceptance/rejection counts and lineage are recorded, including unsuccessful switches. Selection uses descriptor novelty tournaments and measured diversity; it does not reward sheer map count, symmetry or visual complexity.

Mechanism switches are a seeded 25% choice only for validated v3 recipes when the user opts in. A destination control is changed in the same attempt to avoid merely rediscovering its default preset. Within a mechanism, a declared structural control receives first priority in 60% of mutation attempts. The independent Prefer symmetry branch remains a seeded 90% choice. These are mutation probabilities, not guaranteed accepted proportions.

The twelve recommendations represent source families and successful mechanisms where possible. They are a visual inspection set, not a mathematical novelty shortlist. Nearest-survey distances compare finite descriptors against the 27 explicit starting/survey recipes, not against all known mathematics. The linking witnesses are separate evidence and do not silently change the frozen descriptor or its scores.

## Reproduction

Run `node scripts/construction-campaign.mjs`. The JSON includes source hashes, exact evaluation settings, parent/archive identifiers, search input/context fingerprints, and individual recipe file hashes. This compact report is not the application's portable session bundle: it avoids duplicating full records, checkpoints and receipts. Existing v2 receipts still dispatch to the frozen search-v2.js implementation. New runs record persistent-mining-v3 receipts with explicit ruleMode.

Source hashes use SHA-256 of UTF-8 text after normalizing CRLF or lone CR line endings to LF (`sha256-utf8-lf-v1`). No other whitespace or byte-order mark is removed. The manifest now includes the catalogue dispatcher, compiler/evaluator helpers and dependency lockfiles. Individual recipe hashes still check the exact saved file bytes.

A provenance-only maintenance pass updated this source-hash metadata after Git line-ending normalization was identified. It did not rerun the campaign or change its recipes, previews, finite measurements, search outcomes, receipt fingerprints or original evidence timestamp. The JSON records the maintenance separately and includes a digest of the unchanged evidence payload.
