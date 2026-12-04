# Editing and auditing thing definitions

`src/data/data_static.js` contains the sole authored `THING_STATS` table: units
first, followed by buildings. Each entry includes identity, role/strength/weakness,
flags, and `stats`. Runtime `BASE_UNIT_STATS`, `BASE_CARD_TYPES`, descriptions,
names and spawn timing are derived compatibility views. They are not balance
inputs or exported editor tables.

```js
attackRange: {
    base: 1,
    level: { factor: 1.06, max: 4.6 },
    researchable: true,
    research: { factor: 1.08, direction: "increase" },
    softCap: 4,
    min: 0
}
```

`level.factor` multiplies by `factor ** (level - 1)`. `linear` multiplies by
`1 + (level - 1) * linear`; `power` multiplies by `level ** power`; `add` adds
`(level - 1) * add`. These operations run in that order. `offset` changes the
exponential starting level, where needed. Optional `round`, `min`, and `max`
inside `level` apply before research. The two exceptional level models are
`population` (house capacity) and `farm` (polynomial/logarithmic production).

`researchable: false` hides research and prevents bonuses, including from old
saved research levels. Research multiplies or divides by `research.factor ** r`.
`softCap: null` means unbounded; a number sets the endpoint at the configured
maximum level and research, using the existing logarithmic interpolation.
It is an endpoint remapping, not a conventional asymptotic cap. Top-level
`round`, `min`, and `max` apply to final values. No hard maximum is assumed when
`max` is absent. House capacity can use `{model: "populationLimit"}` as its cap.

`from: "norm.trainingTime"` links producer cooldowns to the unit's training stat.
An empty level rule inherits that stat's level rule; an explicit level rule
replaces it. Producer prices similarly refer to the unit's `price`. `spawns`
defines the producer's unit type. Cyclic/missing references are rejected when
applying editor configurations. Export/transport contains the unified table.
Old base-stat/scaling tables can still be imported into the new definitions.

## Initial balance audit

All 69 things have explicit strengths and weaknesses in their definitions.
Combat units keep distinct roles: cheap frontline infantry; fragile fast raiders;
slow durable tanks/bosses; fragile flying raiders; turret-immune but fragile moles;
resistance/range specialists; costly snakes; fragile long-range scouts. Workers
remain unarmed. Moles retain turret immunity and are vulnerable to ground hazards
and defending units; flying units retain building traversal without gaining
frontline durability. Turrets retain cost, reach, cooldown, status/resistance and
placement tradeoffs. This is a numerical/role audit, not a completed matchup study.

Clear outliers adjusted in this pass:

| Thing | Change | Reason |
| --- | --- | --- |
| Fast | Attack 3 → 4 | Dangerous when it closes; still half infantry health and melee-only |
| SMG | Damage 5 → 6 | 20% more direct throughput than Pistol; shorter reach, less health, higher cost |
| Poison tower | Poison DPS 28 → 12 | Old duration/cooldown combination greatly outperformed similarly priced sustained fire; retains strong poison damage and immunity counters |
| Boss | Health growth 1.36 → 1.28; researched cooldown endpoint 0.025 → 0.05 seconds | Prevents health growth from overwhelming other melee roles and preserves a heavy-attack fire-rate weakness after maximum research |
| Ranged towers | Range explicitly researchable | The previous research menu omitted attack range despite having a range matrix |

## Role pass (2026-12-04)

Towers were too alike (most reached 1a, the Sniper's 1.6 too: ranges are whole area steps), and Ice out-damaged
everything per tile. Each tower now has one clear job (L1, no research):

| Tower | Damage / cooldown | Reach | Role |
| --- | --- | --- | --- |
| Pistol | 8 / 1.6 s (5/s), 40 Energy | 1a, sees 1a | Steady cheap all-rounder |
| SMG | 3 / 0.6 s (5/s), cooldown grows faster with level | 1a | Many small hits, no overkill; fragile |
| Water | 6 / 1.25 s + wet | 1a | Wet setup for freeze |
| Poison | 2 / 2.5 s + 12/s poison | 2a, sees 2a | Lobbed damage over time from the back |
| Fire | 35 + 15 blast / 4.5 s + burn | 1a | Slow splash against groups |
| Sand Gun | 5 / 7.5 s + sand | 2a, sees 2a | Long-range slowing (its text said so; it reached 1a) |
| Ice | 18 / 2.5 s + freeze, price 700 → 450 | 1a | Freeze control, no longer the top damage (was 65 / 2 s) |
| Sniper | 220 / 9 s, 300 Energy, price 1500 → 900 | 3a, sees 3a | Very long reach, heavy slow single hits, fragile |

Units: Fast 3 / 0.7 s (quick light hits, was 4 / 1 s); Tank 6 (soaks rather than kills, was 8).

The evaluator only runs while rebuilding shared stat rows; movement, acquisition,
and combat continue reading the same precomputed WASM-facing arrays. No per-unit
descriptor evaluation or additional environment scans were added.

Attack range displays use the canonical `attackRangeArea` value, including in
unit groups, barracks and tower panels. Tower range matrices open `attackRange`,
not `visionRange`. Area values retain two decimal places where needed; only
tile-valued visibility fields pass through the tile-to-area conversion.

Validation: `node tests/thing-stats.test.cjs`, `node tests/combat-reach.test.cjs`,
`node tests/shared-stat-rows.test.cjs`. Multiplayer worker startup, combat orders,
worker walk/work, and helper determinism tests cover the derived runtime views.
