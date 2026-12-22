# Design and integration

## Public code provenance

The extracted context detector, speaker resolver, stress-token primitives, exact source join and bounded HTTP handler originate in the running dialogue planning and pronunciation boundary modules. Project-specific source literals, disk paths, registry/dictionary contents and production configuration were excluded. The small public adapters connect these routines to a synthetic registry and deterministic tests. Attempt-ledger and review modules reproduce the immutable identity, history matching and exact-review semantics in a standalone form.

## Data contracts

1. Register a trusted source JSON file and hash in `registry.source_pins`. A row has an actor ID, source text and INFO identifier, selected by an explicit JSON pointer. A request cannot choose arbitrary source files through the planning API.
2. Register voice profiles with speaker sex, allowed actors and optional native reference hashes. Unmapped actors and profile conflicts produce a HOLD. A new native reference needs its own qualification.
3. Give each utterance a contextual pronunciation annotation whose source hash matches the original text. Each reviewed edit includes a token index, exact prior word, marked output and authority string. Changing е/ё requires explicit approval. The ledger can restore the source byte-for-byte; unseen multisyllables and unreviewed homographs are held.
4. Describe the speech act and preceding context. The focus detector marks questions with an ambiguous or incredulous reading for a guide or context review. Context is part of the render identity.
5. Check the actual request against the expected descriptor. Voice, model, settings and compiled text all participate in identity. The public `assertOutgoing` returns a proof and keeps dispatch disabled.
6. Track payment/inference attempts under immutable request identities. Before a provider integration, derive a real credit bound, a complete prior-history snapshot and qualified request authority. Reconcile the original request with a unique history item and exact audio bytes. The sample ledger assumes a trusted history adapter and single local filesystem; a distributed service would need an atomic shared store and provider-specific settlement semantics.

## Review contract

`exactWholeAcceptance` requires identical audio and request hashes, whole-source scope and no holds. The review queue hides excerpts only when a current whole version covers the same original parent, actor, voice and source. Old versions can remain accessible as history. `repairRanges` identifies adjacent defective sentences; the actual seam checks and full-source audio assembly belong to the production audio adapter.

## Test surface

The Node test suite covers reversible context decisions, source mutation rejection, unknown and conflicting speaker profiles, logical focus classifications, actual outgoing request mismatch, paid attempt history/credit invariants, review scope and the real bounded HTTP handler. Fixtures contain no claims of real acoustic approval. The sample ASR comparison normalizes е/ё and acute marks for lexical alignment; acoustic distinctions require a different calibrated test or listening.
