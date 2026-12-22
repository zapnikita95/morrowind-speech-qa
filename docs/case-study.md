# Engineering case study: Russian dialogue at production scale

## The problem

A large voice-over project mixes similar source texts, shared voice profiles, recurring proper names, ambiguous Russian stress and many forms of player-conditioned dialogue. Treating every generated file as an independent line wastes credits and creates a review backlog. Treating every identical spelling as the same spoken context produces pronunciation and acting mistakes.

The working project evolved through three feedback loops: source and linguistic admission before dispatch, provider and audio identity reconciliation after dispatch, and precise auditory review followed by bounded correction. The public toolkit isolates algorithms from those loops using synthetic input.

## Case 1 — A wrong syllable despite a correct stress map

Initial investigation found a divergence between the stored selected annotation and the actual synthesis request. The corrective design treats the compiled text and final serialized request as independently checkable artifacts, including the selected dictionary version when a real provider uses a pronunciation dictionary. The source remains reversible even when a specific occurrence of е must be spoken as ё.

The text boundary is only the first test: a model can preserve the written marks but produce the wrong sound. Human-reviewed observations are therefore scoped to voice, reference, model, source and exact waveform. Orthographic recognition and acoustic checks retain separate status.

## Case 2 — Logical focus requires acting context

Let a speaker ask the synthetic question “Какие ещё письма?” One context asks for additional letters; another expresses surprise at the existence of letters. The words can remain identical while the target focus differs. Earlier controls that emphasized tokens in text produced inconsistent acting or exaggerated delivery. A short accepted performance gave a candidate for the existing Voice Changer path, and the same method was then qualified with a complete utterance.

The measured full-source rollout covered 52 eligible NPCs through 25 physical voices. Two exact reference recordings were already accepted. The remaining 23 distinct voices were generated with source-bound performance transfer. All 23 had matching complete ASR lexical text in the strict CUDA route; the final particle duration was 0.16–0.22 seconds and shorter than both neighboring word regions in the aligned measurements. Four candidates received descriptive listening cues for energy or envelope deviations. The new transfers still required human judgment of semantic focus and voice identity.

This is the distinction between *measurable signal* and *the listener's desired delivery*. The project uses measurements to prioritize listening rather than presenting them as an automatic naturalness verdict.

## Case 3 — Recovery without paying twice

The rollout used exact request descriptors and a once-only attempt record before provider dispatch. A response timeout is not evidence that synthesis did not take place. A pre-dispatch failure and a post-dispatch uncertainty are distinct terminal conditions; the latter remains fenced until reconciled with provider history.

Two interruptions occurred in the same rollout. One was proven to have issued no paid request before continuation; the other recovered the original response through a read-only history/quota path. Each confirmed artifact had one request identity, one newly joined provider history item, an exact audio hash and reconciled usage. The 23 operations consumed 1,472 credits in that specific run. There were zero repeated paid requests. Provider pricing and charged units are not fixed guarantees for other runs.

## Case 4 — Repair and review reach

The review UI initially retained old excerpts even after full-source corrections became available. A version lineage audit found 224 unreviewed fragments covered by current whole-source variants. The ordinary queue was corrected while preserving old files and ratings. Pending whole-source corrections with unresolved names remained available for interactive text review, rather than recreating the entire audio blindly.

The same audit found a UI-level alias defect: new audio was individually published, but five shared-voice groups lacked 27 of their NPC mappings. The validated source/voice alias map was connected to both review surfaces. The final API and UI verification counted 25 unique physical voices and 52 eligible NPCs. Separate roles for generated assets and game applicability make these discrepancies visible.

## What the numbers establish

| Metric | Result | Interpretation |
| --- | ---: | --- |
| Ledger asset inventory | 3,406 | Versioned operational assets, not unique approved game lines |
| Full-context cohort | 25 voices / 52 NPCs | Verified source eligibility and physical audio fanout |
| New full-utterance transfers | 23 | Two accepted reference variants retained |
| ASR lexical completeness | 23/23 | Complete recognized words, not phonetic acceptance |
| Duplicate paid calls | 0 | Within this specific cohort and reconciled history |
| Old fragments hidden from active review | 224 | Exact whole-source replacements already present |

The snapshot is from December 22, 2026. These figures are internal operational evidence, not a public benchmark, model comparison leaderboard or claim of universal speech quality. Earlier CPU diagnostics were replaced for the final cohort by the strict GPU execution path; the final claim uses actual CUDA execution. The public edition does not contain these private recordings or runtime logs.

## Further integration

The production system includes provider-specific adapters, stress dictionary evidence, payment and quota guards, waveform QA and a mobile review interface. The portable public edition intentionally exercises their most reusable reliability contracts. An actual game dialogue bridge and dynamic synthesis release require additional source, latency, speaker qualification and playback safety testing. The included planning endpoint never dispatches a model.
