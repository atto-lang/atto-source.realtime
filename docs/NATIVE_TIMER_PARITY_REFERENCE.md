# Native bounded timer parity reference

Exact public LLVM #515 donor at bbb68f706a04c8a553c6e02032904509bd907678; original header and regression blob identities are pinned by CI. Preserve the namespace and coordinate fixes with the open donor rather than create incompatible semantics.

Fixed inline storage, single-owner CONTROL, bootstrap atomic domain mint. READY retains quota until cancellation, actor-incarnation revocation or start claim. Expiry is not guest start. Failed admission and stale claim do not corrupt the clock. Equality at the immutable lateness bound passes.

Independent two-timer matrix: 4,374 scenarios, 7,290 readiness events and 1,890 missed claims per configuration. Local exact-header C++17 O0, O2 and ASan+UBSan passed. Hosted tests pending. Reference only: no concurrent ingress, language lowering, allocator-interposition proof, WCET or hard-RT certification.
