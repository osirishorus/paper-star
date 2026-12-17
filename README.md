# Paper Star

![A sketchbook frees a train and a train frees a telescope](cover.png)

A holiday toy drive often has enough gifts in total and still cannot finish a particular bag. Paper Star finds the next useful donation, shows volunteers which approved substitutions to make, and keeps siblings together. The OpenClaw plugin reads synthetic stock through NVIDIA OpenShell. It never buys anything.

**Watch** [the 59-second demo](Paper-Star.mp4) or **try** [the offline planner](Paper-Star.html) in a browser. The offline file runs only the assignment engine. Run the live version to exercise OpenClaw, see the OpenShell decisions and persist changes. No login, cloud model, GPU or paid service is required.

## Reproduce the protected run

Tested on Debian 13 x86-64 with Node 24.24, npm 11, OpenSSL 3, OpenClaw 2026.10.35 and OpenShell 0.1.13. Use a recent glibc Linux x86-64 host, Node 24.22.1 or newer within 24.x, curl, tar, sha256sum and openssl. Initial setup needs the npm registry and GitHub Releases. Use a private working directory as an ordinary user. The app starts its own Gateway and needs no Docker daemon.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run setup
npm test
npm run check:live
npm run check:protected
npm start
```

Run these sequentially. Allow the Gateway to reach readiness. Open the private loopback URL printed after “Paper Star is ready”. Keep that link private. Use Ctrl+C to stop the demo. A new session creates fresh demo TLS materials. OpenClaw may perform its own background catalog checks. The warehouse fixture has no external service behind it.

1. Choose **Run protected intake**. Expect a 200 inventory read and two 403 decisions. Save the receipt JSON and compare each request ID to the launcher log.
2. Choose **See the plan**. Ten children already have gifts. Compare the telescope with a sketchbook. Each completes four more slots, at different cost.
3. Select the sketchbook and review it. Confirm receipt for this sample. Read the packing changes in Activity. Verify 14 of 14, then review and seal P-01. Refresh, or open the same drive ID through Drives. Version 3 preserves the seal.
4. Print slips. Use a new sample to try sealing P-01 *before* the donation. The cheapest solution changes from $6 to $24. Sealing P-02 as well takes it to $42.
5. To try other data, use **Drives → Create from JSON** with [the sample](examples/drive.json). Import is local and has no warehouse receipts. This demo has no purchasing, contact or shipping integration. Do not enter personal information.

## How the handoff works

The browser talks to an origin-checked loopback adapter. The adapter holds a fresh Gateway credential in memory. Its only application operations are the six declared plugin tools. OpenClaw loads the plugin, routes the calls through `POST /tools/invoke` and provides its per-plugin keyed store. The same tools have instructions for an optional chat agent in [SKILL.md](plugin/skills/paper-star/SKILL.md). The recording uses the tools directly, with no language model in the loop.

| OpenClaw tool | Effect |
| --- | --- |
| `star_intake` | Read synthetic inventory through the Supervisor, check two denied fixture requests, atomically create a new drive with receipts. |
| `star_board` | Reopen a saved board, evaluate one extra unit of each item and compute the minimum remaining spend. |
| `star_try` | Preview a donation against the current version without reserving it. |
| `star_receive` | Add one gift and recalculate all unsealed bags. |
| `star_seal` | Freeze a complete bag. Sealed gifts are removed from the pool for every later calculation. |
| `star_create` | Import a validated JSON roster under a fresh ID. |

The UI confirms physical changes. The Gateway's authorized operator can also call tools directly, so a UI confirmation is not an independent access control. Every receipt and seal must match the version reviewed. OpenClaw's `observe` and `compareAndApply` close the race between comparing the version and writing. A stale volunteer must refresh. A second independent receipt of the same physical item at a later version still requires human reconciliation.

## Two security checks with different jobs

**Before startup**, [guard.mjs](security/guard.mjs) lints the [active policy](security/warehouse.yaml) and runs the official OpenShell Policy Prover against an [operator ceiling](security/ceiling.yaml). The ceiling permits two read routes. The actual policy needs just one. Startup requires a successful proof with REST coverage. A [deliberately broader test policy](security/too-wide.yaml) must exceed that ceiling with `POST /orders` as the witness. It is never installed.

**During intake**, the plugin makes three HTTPS requests via `openshell-supervisor --role network-proxy`. The Supervisor terminates TLS and enforces REST method and path rules with the upstream Rego supplied in the repository. The fixture accepts all three operations if delivered. It logs the requests it actually sees. The negative controls are empty, harmless requests against that fixture only. Missing IDs, a non-policy failure or an unexpectedly allowed request abort the protected intake. The live test also stops the proxy and verifies the tool fails without a direct fallback.

| Same synthetic origin | OpenShell status | Warehouse application |
| --- | --- | --- |
| GET /inventory | 200 | Returns catalog and stock |
| GET /donors | 403, policy_denied | No application request |
| POST /orders | 403, policy_denied | No application request |

The HTTPS origin is a local fixture, reached through the Supervisor's upstream CONNECT transport. A reserved documentation IP labels the single permitted test destination. The fixture terminates the connection locally and opens no outbound socket. Its TLS certificates are generated at launch and used only for this demo. The app trusts the generated OpenShell CA for this connection only. A denied operation can still cause a TLS connection to the fixture. The ledger counts HTTP requests.

**Scope.** This is explicit network proxy mode. The runtime check applies to requests that use this proxy. It provides no process isolation, binary identity guarantee, filesystem confinement or host-wide egress control. Do not point the canaries at a real service. No genuine donor list or ordering endpoint exists here. For untrusted agent code, use an isolated workload and independently enforced egress. The [OpenShell implementation](https://github.com/ai-openshell/openshell/blob/v0.1.13/crates/openshell-supervisor/src/lib.rs) documents the role under `run_network_proxy`.

## Check the evidence

- [Trace](evidence/trace.txt) contains selected launcher lines from the filmed run. [Exported receipts](evidence/receipts.json) carry the matching IDs. Fresh runs generate different IDs. These are diagnostic records, not signed attestations.
- [Passing proof](evidence/allowed.json) and [negative control](evidence/rejected.json) contain the machine-readable Prover outputs. Reproduce both from `security/` with the commands below. The second command should return status 1.
- [Packing slips](evidence/slips.pdf) came from the browser print view at version 3. The video edits together actual UI states, highlights the clicked controls, and formats selected trace lines and proof output for legibility.

```sh
cd security
bin/openshell-prover check warehouse.yaml --boundary ceiling.yaml --output json
bin/openshell-prover check too-wide.yaml --boundary ceiling.yaml --output json
```

## Decisions the planner makes

Each catalog row contains a gift label, its assumed whole-dollar unit cost, and a nonnegative count. A family row contains an anonymous bag ID followed by a list of slots, one per child. Each slot lists coordinator-approved gifts in preference order. Gift suitability is supplied by people. No age or suitability assumptions are inferred.

The planner admits whole families in intake order when feasible and skips blocked ones. Previously covered families keep coverage. This prioritizes stable commitments and can cover fewer children than a global headcount objective. Each feasible plan uses integer min-cost flow. Residual edges let one donated item trigger a chain of swaps. For the complete basket, dollars dominate the cost, then changes to assigned slots, then preference rank. With at most 100 children and six choices each, a change weight of 600 dominates at most 500 rank points. A dollar weight of 100,000 dominates all changes and ranks combined. Snapshot prices assume unlimited availability at those prices. A cheapest basket is a planning estimate, not a quote.

One-item suggestions sort first by the additional children covered, then by price, then by changes. When no single item completes a bag, the shopping list still shows a way to finish. The drive limits are 32 bags, eight children per bag, 100 children total, 24 gift types and six choices per slot. The keyed store keeps up to 256 drives with a 20-event recent history each. The demo has no deletion UI. Treat the generated state directories as private.

## Tests and attribution

`npm test` includes a fixed-seed comparison of 600 small shopping problems with exhaustive enumeration, plus invariants for inventory, eligibility and seals. `check:live` tests concurrent receipt attempts through OpenClaw. `check:protected` checks the live Supervisor decisions, the independent fixture log, planning and behavior with a stopped proxy.

Created for the December 2026 [OpenClaw Challenge](https://dev.to/challenges/openclaw-2026-12-16) with OpenAI Codex assistance. [OpenClaw](https://github.com/openclaw/openclaw) is installed by npm. [OpenShell 0.1.13](https://github.com/ai-openshell/openshell/releases/tag/v0.1.13) executables are downloaded and SHA-256 checked by the setup script. The unmodified [upstream Rego](https://github.com/ai-openshell/openshell/blob/v0.1.13/crates/openshell-supervisor-network/data/sandbox-policy.rego) is included with its Apache 2.0 license. DM Sans and Fraunces carry their SIL Open Font Licenses in `web/type`. The demo uses Playwright, Chromium, FFmpeg and an original synthesized score. The drive, allocation logic, UI and fixtures were made for this entry.
