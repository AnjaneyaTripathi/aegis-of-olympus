## [2026-10-23] Use integer arithmetic for coin refunds
Context: Pop Patrol tower sales and whole-coin percentages.
Signal: Selling a 180-coin Scout returned 125 coins instead of the advertised 70% (126).
Root cause: `Math.floor(180 * 0.7)` rounds down a binary floating-point value just below 126; a test repeating the formula concealed the bug.
Fix: Calculate `Math.floor(invested * 7 / 10)` in both the simulation and the displayed sale price. Assert explicit currency examples in tests.
Verification: Regression failed before the fix and passed afterward; all 12 engine tests pass.
Reuse hint: Use integer ratios for whole-coin percentages and independent expected values in economy tests.

## [2026-10-23] Keep map checkpoints independent from browser storage
Context: Pop Patrol map switching and save compatibility.
Signal: Switching maps discarded the current patrol when localStorage writes were blocked or exhausted; new routes also invalidate old tower positions.
Root cause: Map switching depended entirely on persistent storage, and saved tower coordinates belong to a particular map layout.
Fix: Cache checkpoints in memory before writing map-specific saves. Validate historical geometry and investment amounts before migrating placements. Version 3 retains legal version 2 towers and fully refunds only those displaced by the new routes; version 1 still receives a full redeployment refund. Preserve wave/life/pop progress and read older storage keys only when the current key is absent. The Aegis of Olympus rebrand intentionally retains the original pop-patrol storage namespace; changing a display name must not discard player saves.
Verification: Browser checks covered independent map reloads, switching during waves, blocked storage writes, one-time legacy refunds, and old round-30 victories continuing. The 33-test suite covers selective version 2 refunds, malformed saves, all five maps, and valid patrols with 230 placed towers. Save capacity must cover the legal board capacity, especially for endless play.
Reuse hint: Treat persistence as a fallback for session state, and version geometry-dependent saves whenever map routes change.

## [2026-10-23] Keep flight positions on simulation time
Context: Pop Patrol aircraft rendering, targeting, and animation.
Signal: Using one clock for every animation changes cosmetic motion at fast-forward speed and can break aircraft targeting under reduced motion.
Root cause: Decorative animation and gameplay movement have different timing requirements.
Fix: Use the shared getTowerPosition(tower, game.time) calculation for aircraft rendering, shots, orbit previews, and hit testing. Use view.time for decorative balloon movement and tower effects.
Verification: Engine orbit/airborne attack tests and browser aircraft selection, upgrading, and combat checks pass.
Reuse hint: Never freeze or independently animate the rendered position of a moving attacker; keep cosmetic motion separate from gameplay movement.

## [2026-10-23] Validate saved discriminator types before looking up definitions
Context: Pop Patrol checkpoint validation and JavaScript object membership.
Signal: A corrupted saved tower with type ['dart'] passed an object-key membership check.
Root cause: JavaScript coerces array keys to strings in Object.hasOwn and property access.
Fix: Require string discriminators and reject array objects before looking up tower or map definitions. Validate the complete historical checkpoint before crediting migration refunds.
Verification: Restore rejects malformed discriminator fixtures; valid historical checkpoints preserve exact investment accounting.
Reuse hint: Object-key membership checks do not replace type validation for persisted or external input.

## [2026-10-23] Recheck resistance at every armor stage
Context: Aegis of Olympus multi-stage enemy armor, damage overflow, and burn rewards.
Signal: A powerful attack can break an outer clay stage and reach an inner bronze stage in the same hit.
Root cause: Resistance belongs to the active armor material, not the original enemy family or the hit's initial target state.
Fix: Consume damage one stage at a time, recheck resistance after every transition, award only completed stages, and split Trojan Constructs only after the final plate. Keep curse HP separate from fixed coin and Renown rewards.
Verification: Tests cover exact overflow into bronze, fire crossing several stages, one-time rewards, and final-stage reinforcements.
Reuse hint: When adding stacked defenses, validate the damage transition as well as each material in isolation.

## [2026-10-23] Balance difficulty against an unchanged strategy
Context: Aegis of Olympus wave tuning and area damage economy.
Signal: Higher enemy counts and density barely challenged a defense that already cleared wave 31 without losses.
Root cause: Area attacks gain efficiency against crowds, while extra enemies fund more upgrades; both can offset the intended difficulty increase.
Fix: Scale curse-layer HP without increasing the reward per curse, add armor counters, and compare the unchanged traceCampaign policy with a separately improved earned-income strategy.
Verification: The old policy now leaks on wave 4 and loses on wave 25; the counter strategy reaches Meadow wave 31 with 96 lives and all maps through wave 20.
Reuse hint: Measure challenge and attainable counterplay independently; do not weaken the game merely to preserve a formerly effortless test strategy.
