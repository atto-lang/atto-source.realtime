> **AI agent instructions (organization-wide):** Before working on code, issues, or pull requests, read and follow the [organization `AGENTS.md`](https://github.com/atto-lang/.github/blob/main/AGENTS.md), including its **merge-first stealth-development policy**. Honor any repository-local `AGENTS.md`, explicit holds, and GitHub-enforced rules.

# atto-source.realtime

## Guest execution requirements

[Atto execution policy](https://github.com/atto-lang/atto-spec/pull/951) requires **full guest AOT** even during development and debugging. OresVM dispatches compiled entries. No Atto interpreter, first-use compilation or fallback is permitted. Reject unsupported paths before emitting executable code.

JIT may only optimize existing compiled paths or instrument authorized side effects such as logs and traces. Sealed images forbid both forms of JIT. Test the same artifact with JIT disabled first. Compare results, errors, application effects and cleanup after enabling and removing optional probes. Qualify guest and process zero-GC separately.

**Dependency linkage and call dispatch are independent.** Static linkage includes a dependency in the image. Dynamic linkage binds an authenticated, ABI-compatible precompiled module before its initializers run. Either can use a fixed call target or select among admitted compiled targets at runtime. For example, a shared library can export one fixed function, and a static executable can use a vtable. Mixed linkage chooses per dependency. Sealed builds require static guest linkage but still permit closed dynamic dispatch. Neither choice authorizes runtime compilation or live rebinding. Only actors may upgrade under the separate generation protocol. See [package linkage](https://github.com/atto-lang/atto-spec/blob/main/language/package-linkage-profiles-v1.md). Hard real-time profiles require static linkage and proven dispatch timing.

Require sealed images and precompiled bounded probes on hard real-time targets. No runtime JIT is permitted there. Measure worst-case behavior with admitted instrumentation active.


Planned AttoLang real-time compiler/backend project. **Repository bootstrap only:** no compiler, runtime or real-time certification is implied by this README.

## Canonical AttoLang naming and specification

This is the canonical [atto-source.realtime](https://github.com/atto-lang/atto-source.realtime) home. Use `.atto` source, `atto-*` names, and `https://github.com/atto-lang/atto-source.realtime.git` for Git remotes. Historical naming is not part of current usage documentation.

- **Normative contract:** [atto-spec](https://github.com/atto-lang/atto-spec), including the versioned ownership, borrowing, equality, lifetime, effects and module-constant contracts. New implementation work must use these specs, not old backend examples.
- **Guest parity:** [atto-platform-conformance](https://github.com/atto-lang/atto-platform-conformance) and [atto-compilers-parity-testing](https://github.com/atto-lang/atto-compilers-parity-testing). Pin the exact source/tree and toolchain; distinguish passed, failed, unsupported and not-executed outcomes.
- **Shared and target requirements:** [atto-common-source](https://github.com/atto-lang/atto-common-source) and [atto-target-profiles](https://github.com/atto-lang/atto-target-profiles). Parser-only acceptance and host-only tests do not prove guest execution.

## What belongs here

- Deterministic real-time compiler admission/lowering, bounded timing and memory-effect analyses, real-time target constraints and code-generation experiments.
- Explicit hard/soft real-time capability profiles, failure modes and compiled-guest reproducibility fixtures.

## What belongs in other repositories

- `atto-runtime.realtime-java`: Java actor-scheduler latency/arena research and Java host characterization.
- `atto-source.java`, `atto-source.llvm`, `atto-source.net`, `atto-runtime.wasm`, `atto-source.forge` and `atto-source.cranelift`: their own compiler/runtime implementations.
- `atto-spec`: canonical language semantics; `atto-target-profiles`: shared target capability declarations; `atto-platform-conformance`: portable execution receipts.

## Safety and verification

- No claim of bounded worst-case execution, zero GC, scheduler fairness, AOT support, or isolation without target-specific **executed** evidence.
- Use canonical AttoLang `.atto` source and fail closed on unsupported operations rather than silently changing their semantics.
- Any implementation must pin exact source/tree SHA, compiler/toolchain, target, guest execution steps, positive and negative deadline/overflow/cancellation tests and explicit `passed` / `failed` / `unsupported` / `not executed` status.
- An empty CI job-step list or source-free host canary does not establish AttoLang guest behavior.

## Development status

This repository was empty when this README was authored. Proposed code must be reviewed, integrated with shared contracts, and verified in real target environments before feature claims.
