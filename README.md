# Morrowind Speech QA

**A source-bound Russian dialogue synthesis and repair toolkit.**

An engineering case study in multilingual text normalization, expressive speech control, audio lineage, and cost-aware inference. Developed during an independent Russian voice-over project for Morrowind, the workflow addresses the failure modes that appear when thousands of NPC lines must sound natural, remain faithful to their source, and receive targeted corrections.

This public edition contains selected algorithms extracted from the working system, portable adapters, an offline demonstration and regression tests. Its fixture dialogue and speaker registry are synthetic. The original game corpus, character audio, provider credentials and production review data are excluded.

## Results from the working project

| Observed operational result | Scope |
| --- | --- |
| **3,406** audio assets in the reconciled operation ledger | Snapshot, December 22, 2026; includes multiple generations and repair candidates |
| **25** physical voices mapped to **52** eligible NPCs | One context-sensitive, full-utterance correction; two accepted reference versions retained, 23 new transfers |
| **23/23** new transfers matched the complete utterance in CUDA ASR | Lexical completeness, not a pronunciation or acting-quality score |
| **0** repeated paid requests in that rollout | Two uncertain transport outcomes resolved using original request and provider-history evidence |
| **224** obsolete unreviewed excerpts removed from the current queue | Historical versions and exact-recording ratings were preserved |

These are internal operational counts from one real workflow snapshot. They are disclosed with their denominators and limitations in [the engineering case study](docs/case-study.md). The offline demo does not reproduce those paid operations or generate audio.

## Architecture

```mermaid
flowchart TD
  S[Dialogue source and NPC metadata] --> J[Exact actor / INFO / source join]
  J --> P[Contextual pronunciation compiler]
  P --> F[Logical focus and speaker routing]
  F -->|Unresolved| H[Interactive text or voice review]
  F -->|Qualified| K[Physical render identity]
  K --> R[Exact request boundary]
  R --> L[Once-claim and provider adapter]
  L -->|Uncertain response| X[Read-only history reconciliation]
  L --> A[Exact audio and receipt]
  X --> A
  A --> Q[GPU ASR and descriptive acoustic checks]
  Q --> U[Human review of exact recording]
  U -->|Specific defect| D[Bounded sentence or full-context repair]
  D --> P
  U -->|Accepted| V[Versioned audio and NPC fanout]
```

The production workflow joins the original text to an eligible speaker before synthesis. A reversible compiler applies occurrence-specific stress and е/ё decisions. The same voice, normalized text and acting context can share one physical recording, while source conditions and actor bindings remain separate. Provider output is joined to its receipt, history item and exact bytes. Review decisions attach to those bytes, so a new render starts with a new quality decision.

The public implementation exercises the planning, exact request, identity, reconciliation and review contracts. Real provider dispatch and the game integration are outside this edition.

## Run locally

Requirements: Node.js 20 or later, Git. There are no npm dependencies, accounts, API keys or GPU requirements for the fixture demo.

```bash
git clone https://github.com/zapnikita95/morrowind-speech-qa.git
cd morrowind-speech-qa
npm test
npm run demo
```

The demo admits three synthetic actor/source rows, groups them into two physical renders, and holds two rows for contextual focus or unresolved speaker evidence. It simulates an uncertain provider response, blocks a duplicate submission, and recovers the original fixture receipt through a uniquely matched history item. Actual provider calls and credits remain zero.

Run the local planning interface with `npm run serve`, then open `http://127.0.0.1:8000/health`. In a second terminal, submit an example plan using the registered fixture:

```bash
node --input-type=module -e "import { requestFor } from './demo/fixtures.mjs'; const r = await fetch('http://127.0.0.1:8000/plan', {method:'POST', body:JSON.stringify(requestFor(0))}); console.log(await r.json());"
```

The bounded `POST /plan` route is covered by the HTTP integration test. The server binds to loopback, uses a registered source manifest and offers no synthesis endpoint. A [CI workflow example](docs/ci-example.yml) runs the same commands across the three major desktop operating systems.

## Engineering components

| Component | Purpose |
| --- | --- |
| [`src/source-join.mjs`](src/source-join.mjs) | Hash-pinned dialogue rows, exact speaker and INFO tuples, source binding |
| [`src/stress-core.mjs`](src/stress-core.mjs), [`src/pronunciation.mjs`](src/pronunciation.mjs) | UTF-16 occurrence positions, reversible text edits, reviewed accent and ё projection |
| [`src/focus.mjs`](src/focus.mjs) | Distinguishes additional-information questions from incredulous questions; ambiguous context requires review |
| [`src/speaker.mjs`](src/speaker.mjs) | Source-backed speaker profiles, sex and race conflicts, native-reference matches, explicit unbound-family holds |
| [`src/planner.mjs`](src/planner.mjs) | Deterministic render identity, actor fanout, exact outgoing request comparison |
| [`src/attempt-ledger.mjs`](src/attempt-ledger.mjs) | Exclusive local attempt claims, unknown transport outcomes, exact receipt/history reconciliation and credit limits |
| [`src/review.mjs`](src/review.mjs) | Exact-audio review, full/fragment version lineage, targeted repair ranges and descriptive ASR checks |
| [`src/plan-server.mjs`](src/plan-server.mjs) | Local, bounded planning service |

## Failure modes examined

- Russian homographs such as **до́ма / дома́** and **все / всё** require occurrence-level context, even when a spelling-only ASR transcript matches.
- Combining acute marks can be present in a compiler record and missing at the synthesis boundary. Request-body validation exposes the discrepancy before a paid call.
- A semantic question accent can remain wrong even when every word is pronounced correctly. Reference-performance transfer is useful after a bounded listening qualification.
- Paid TTS and speech-to-speech operations can time out after the provider consumes a request. The immutable attempt claim remains consumed until reconciled with history.
- Speaker identity, generated file, source applicability and human approval are different contracts. They must survive repairs and deduplication independently.

Read [the case study](docs/case-study.md) for experiments, limitations and the production integration boundaries. [Implementation notes](docs/design.md) describe the public extraction and how to use it with a new corpus.

## Scope and rights

This is an independently developed technical toolkit, unaffiliated with Bethesda or the maintainers of Morrowind Fullrest. It does not redistribute game content, voice samples or model weights. The repository's synthetic fixtures are provided for local contract testing. Connect a synthesis or ASR backend only with appropriate rights, credentials and a qualified production adapter. The published code is available under the [MIT license](LICENSE).
