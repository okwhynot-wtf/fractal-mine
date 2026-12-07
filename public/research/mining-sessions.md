# Keep an expedition going

Mining now remembers its search. A **session** contains all its completed batches, their exact generating recipes, the settings used to make them, and the working archive against which the next batch is compared.

1. Open **Start mining**. Use the current session or choose **New session**.
2. Choose a starting family and symmetry preference, then mine 36 or 72 attempts.
3. Browse every accepted find. Hearts save favourite recipes; × hides uninteresting results without changing the search archive.
4. Choose **Mine another batch** to continue. The search seed advances automatically, and the previous archive carries forward.
5. Open **Session history & backup** to name the session, browse a particular batch, or export it.

Reloading restores the last active session. Changing the starting-point menu deliberately changes the parents of the next batch. A resumed search around a particular find uses its saved parent recipe; **Mine around this** explicitly switches to the recipe currently in the viewer.

**Export session** is the portable backup. Importing it restores recipes, history, settings and the archive. If that session already exists, the import gets a separate identity instead of overwriting it. **Repeat in a new session** reruns an earlier batch from its recorded inputs and leaves the original expedition intact. Reproduction requires the same evaluator and search version; future versions must explicitly re-evaluate old recipes rather than silently trusting old scores.

Sessions live on your device, not in the public GitHub catalogue, and do not consume the site's hosting allowance. Browser storage can still fill up or be cleared. Keep downloaded backups. My finds, hearts and dismissals remain separate browser data; export My finds separately to preserve your collection notes and viewing settings. Session backups preserve the mined recipes regardless of those flags.

Stopped or interrupted batches remain in the history with their inputs. They do not replace the last completed archive. If a completed batch cannot be saved, the page keeps it in memory and offers a recovery download, retry, or recovery into a new session. It never silently drops old finds to make room.

History is compressed in browser storage, and new session backups use a versioned gzip format inside a JSON file. Import still accepts the earlier uncompressed session backups. Compression preserves the exact JSON recipes, results and replay inputs; it does not simplify geometry or round numerical parameters. A checksum detects accidental changes to the expanded backup, and decompression stops if its declared or permitted size is exceeded. A checksum is an integrity check, not proof of who created a file.

Each session has a **256 MiB expanded-history budget**, at most **50,000 recipe occurrences** and **1,000 batch attempts**. A portable backup is limited to **64 MiB compressed**, including its JSON/base64 envelope. The recipe limit counts repeated recipes in results, archive snapshots and exact replay inputs, so it is not a limit on 50,000 distinct finds. The number of batches that fit depends on their recipes and archive size. Storage fails explicitly at a limit; it never truncates history. Start another named session when necessary and keep both backups. Browser quota can impose a lower device-specific limit.

## What the new score means

A high score means **different from the other measured recipes in this search**. It does not mean beautiful, more complex, topologically unique, or previously unknown to mathematics. Compare scores within the same search context and evaluator version.

The current evaluator measures the recursive equations, copy sizes and stretching, recurrence, and finite spatial distributions. Where the seed curves are retained at every level, it also measures their graph structure and checks selected disjoint polygonal cycles for linking. Initial placed seeds are checked separately. Missing or inconclusive measurements are excluded from a comparison, rather than counted as evidence of no linking.

For replacement fractals, the displayed seed is only a starting approximation. The new evaluator therefore measures map-derived samples and ignores the arbitrary display seed. For retained-seed fractals, the seed is part of the defining equation and remains relevant.

Declared symmetry labels no longer affect the difference score. Changing path order, type names, or how the same graph edges are packaged into drawing paths does not create structural novelty. Geometric moments are independent of rigid camera orientation. Numerical equation normalization recognizes many rotated or reordered duplicates, with conservative fallbacks when a unique frame cannot be determined. It is not a complete test of equality between arbitrary attractors.

Two different recipes can have identical measurements. Such recipes remain eligible: a low distance changes their rank, not their right to exist in the results. Duplicate removal uses normalized generating equations instead of descriptor similarity.

The Recipe tab explains the strongest differences from the nearest measured starting recipe or archive member. The main novelty rank averages several neighbours and includes the new batch, so it is not the same number as that nearest-neighbour explanation.

## Scope and evidence

These are bounded computational measurements. Graph cycle counts concern endpoint-connected polygonal seed graphs, not the infinite attractor. Edges crossing away from their endpoints are not automatically welded. Linking checks concern selected finite cycles; zero pairwise linking does not exclude higher-order links. No general knot classifier, Hausdorff dimension proof or limit-topology certificate is implied.

The original laboratory, research catalogue and historical scores remain unchanged. The new evaluator is separately versioned. See the [matched mining benchmark](mining-benchmark-v2.md) for the current comparison with uniform parent selection and its limits.
