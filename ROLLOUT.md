# Fleet rollout: every app's AI on c0mpute

Started 2026-11-02. OpenAI answers 429 "no credits", Anthropic answers 400 "credit balance too low", and neither gets topped up. c0mpute is the default for all text and JSON generation from now on. OpenAI and Anthropic remain only as alternating fallbacks for when credit comes back.

Inventory: [FLEET-INVENTORY.md](FLEET-INVENTORY.md) (115 repos hit, 25 skipped as scratch copies, 90 surveyed, **82 need work**: 61 S, 20 M, 1 L).

## Per-app recipe

1. `bun add @profullstack/ai-providers@<exact>` (pin exact; bun can resolve a stale `latest`).
2. Route the app's text calls through it:
   - **No helper yet:** `generateText` / `generateObject` straight from the package.
   - **Has its own Anthropic/OpenAI code worth keeping** (structured outputs, caching, spend rows): keep it as the paid tier and wrap it with `getAi().run(p => ...)`, the way crawlproof does (`lib/lx/backendAi.ts`).
   - **Already a provider chain** (nixamp, mynaposter, agenticjobs, advis0r, OutreachGraph): put c0mpute at the head of the chain.
3. Any "is a paid key set?" gate also counts c0mpute (`C0MPUTE_DISABLED` is the only off switch).
4. Embeddings and images stay on their vendor and must not be fatal. crawlproof articles failed outright on an embedding 429.
5. Use the fleet **account** key, not a trusted-client key — see "What a key has to be now" below. One `ik_live_` key already exists (`ik_live__9e2Hb`, "fleet apps (ai-providers) 2026-11-05") on dev2 at `~/.c0mpute-fleet.env` and in `~/.config/myna/ai.env` on bonita.
6. Put `C0MPUTE_API_KEY` (and `C0MPUTE_TIMEOUT_MS` for long outputs) in the app's `app.env` and its logicsrc vault.
7. Test, merge, deploy, then trigger one real generation in prod and check that `provider` is `c0mpute`.

Fan-out is 3 repos at a time (STANDING, dev2 OOM 2026-10-19).

## Order

| Wave | What | Why first |
|---|---|---|
| 0 | **Done 2026-11-02:** package 0.1.0, crawlproof.com (#424), stack.md AI row (profullstack-web #181) | crawlproof was the one failing loudly |
| 1 | **Done 2026-11-05:** `@profullstack/autoblog` `scoreQuality` ([#2](https://github.com/profullstack/autoblog/pull/2), published `0.5.0`) | one release fixes 7 apps: crawlproof, coinpayportal, bl0ggers, d0rz, logicsrc, media-streamer, niche-db — they each still need a `@profullstack/autoblog@^0.5.0` bump |
| 2 | Shared npm libs: social-poster, lead-generator, summary-forge-module, link-directories (`directories`), neon-builder, therapy, viral-video (script step only) | consumers inherit the change by bumping |
| 3 | Live dev2 apps with a provider chain: nixamp, mynaposter, agenticjobs, advis0r, demo.movie, rssamplifier.com (needs streaming), qaaas.dev, ringhuman, reeleel, pwamart, smshub auto-reply, profullstack-web motd, brisk.news, bittorrented | revenue and traffic |
| 3a | **Done 2026-11-30** (shared Anthropic key retired, Anthony: "use c0mpute for all that"): advis0r.com ([#65](https://github.com/profullstack/advis0r.com/pull/65)), agenticjobs ([#348](https://github.com/profullstack/agenticjobs/pull/348), lockfile fix [#350](https://github.com/profullstack/agenticjobs/pull/350)), qaaas.dev ([#46](https://github.com/profullstack/qaaas.dev/pull/46); its Actions are disabled, deployed with `deploy-app.sh`), c0upons ([#114](https://github.com/profullstack/c0upons/pull/114), prompt sizing [#116](https://github.com/profullstack/c0upons/pull/116); reveal tool loop stays Anthropic-only via `getAi().run`). Every dev2 app that held the shared key now routes c0mpute first. Verified in prod, all `provider: c0mpute` on `huihui_ai/qwen3.5-abliterated:4b`: 17 to 140 s per answer. Env: `C0MPUTE_TIMEOUT_MS=300000` and `C0MPUTE_MODELS=huihui_ai/qwen3.5-abliterated:4b,qwen3:4b,eriktonon/qwen3.8-uncensored:9b` (the 9B/7B house models had no node and answer `network_busy`, which ends the call without trying the next model, so live models go first). Keep prompts under about 6000 characters: a 16k-character page truncated the 4B model's JSON. | dead key |
| 4 | Remaining live dev2 apps (29 in total with wave 3; see the inventory) | |
| 5 | Off-dev2 and undeployed repos (parklookup, summaryforge-pwa, qaai, propozio, launchpadder, tutorlinkup, commenting, ethereumweekly, networking bots, day-trading, amazon-affiliate) | lower value; convert when touched |
| 6 | 22 legacy primate `-web` repos carrying the same `bin/utils/blog.js` | one scripted sweep, or archive them |

Not conversions:
- **sh1pt** gets a `packages/ai/c0mpute` provider (the product is a provider catalogue).
- **tronbrowser.dev**: c0mpute becomes the default option next to BYO user keys.
- **cli-tools** Perplexity/NIM and **smshub**'s CI review bot stay as they are.
- **@profullstack/ai** (the old CLI wrapper) gets ported onto this package or deprecated.

## Package gaps the rollout needs

| Need | Who | Plan |
|---|---|---|
| Streaming text | rssamplifier translate, parklookup trip generator | **Done in 0.2.0:** `streamText()` over the same SSE reader, paid fallbacks stream too |
| Tool calling | c0upons agent loop | JSON-schema tool emulation on c0mpute, real tools on paid fallbacks |
| Vision | aiornot, imageroster, mediaanalyzer, linkedin-networking-bot | stays on vendor until a c0mpute vision model is a house model |
| OpenAI-compatible endpoint | any non-JS (e.g. Python) repo | Infernet `/v1/chat/completions` shim over `/api/chat` |
| Deprecate `@profullstack/ai` | | `npm deprecate` pointing here |

## What a key has to be now (measured 2026-11-05)

Interactive metering went live on 2026-11-05 and the subsidy was stopped the same day, so the economics this plan was written against are gone. Measured against production:

| Caller | What happens |
|---|---|
| No key (anonymous) | **10 free queries a day**, then `429`. Was 20/hour per IP. |
| Trusted-client key (`ifc_`), no end-user subject | resolves `trusted_unlinked` -> the same 10/day free tier. **Buys nothing.** |
| Account key (`ik_live_`) on a funded account | `mode: "balance"`, charged per job, no daily cap |

So a trusted-client key is the wrong instrument for a fleet app: it identifies the *app*, and billing needs an *account*. Apps carry an `ik_live_` key; the package already sends it as `Authorization: Bearer`, which `billingCaller` resolves, so no package change was needed.

`free_tier_when_empty` is `true`, so an account key on an empty balance degrades to the 10/day free tier rather than `402`. A key is therefore always safe to wire up.

### Funding: already paid for

`interactive_billing.spend_earned` is `true`, and `spendableMicro` counts `earned_spendable_micro`. Our nodes have **$15.23 of confirmed earnings** (`billing_funding_preview`), which is spendable for interactive inference *as it stands* — no `fund-from-earnings` call, which is one-way and would only write those dollars out of `provider_available_usd` for nothing.

A short JSON generation charges **5 micro-USD**, so $15.23 is roughly **3 million calls**. Fleet inference is effectively prepaid. Nothing here needs Anthony.

## Risk: the frontier fallback is not a fallback

Checked 2026-11-05, both paid keys in `~/.config/myna/ai.env`:

- `OPENAI_API_KEY` -> **`401 Incorrect API key provided`**. The key is dead, not merely out of credit.
- `ANTHROPIC_API_KEY` -> **`credit balance too low`**.

The router rotates to them, gets a `billing` failure, and parks them. That is correct behaviour and it keeps apps up, but it means **c0mpute is not the default with a safety net — it is the only working provider.** Until one paid key is replaced or topped up, every converted app is single-sourced on the peer network. Treat c0mpute supply as a production dependency, not a cost optimisation.

(This is also why the rollout matters: before it, apps calling Anthropic directly were not degrading, they were failing.)

## Risk: c0mpute supply

On 2026-11-02 `qwen2.5:7b`, `qwen3:4b` and `gemma3:4b` were listed but had no live node, and accepted jobs sat unanswered for 150 s. Only the house model `huihui_ai/qwen3.5-abliterated:9b` answered (24 to 41 s per short JSON). That is why it leads the default model list and why `C0MPUTE_STALL_MS` drops a silent job after 90 s.

Every app moved here adds load to a handful of CPU and iGPU nodes. Before wave 3:
- check `/api/nodes` for live capacity
- consider a non-abliterated 7-9B house model for customer-facing copy
- watch Infernet's no_provider rate per trusted key
