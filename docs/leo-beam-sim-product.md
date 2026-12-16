# Product Definition (DRAFT for Product Definition ceremony)

**Project:** leo-beam-sim (Ka-band Phased-Array Constellation Simulator)
**Date:** 2026-12-15
**Owner:** Frank McGuire (Moderator / Product Owner)

> Draft seed for the product definition step of a personal AI-assisted workflow. Iterate it with your Product Owner tools before approval. No real commercial product names are used. This is a personal learning project, and no affiliation is implied.

---

## Problem Statement

A frontend engineer preparing to work in satellite communications needs a working mental model of how an electronically steered (phased-array) payload on LEO satellites serves moving user terminals: orbits and passes, beam steering and its limits, link budgets, and the real-time resource decisions a network manager makes. Reading about these concepts does not build intuition. A browser-based, agent-based simulation with an operator console does, and also demonstrates real-time Angular UI skills relevant to payload/ground-segment software.

---

## Target Users

| User | Context | Goal |
| ---- | ------- | ---- |
| Learner (Frank) | Preparing for conversations with a satcom payload company | Build and explain the domain end to end |
| Interviewer / reviewer | Looks at the repo or live demo | See domain fluency plus production-grade Angular |
| Network operator (persona) | Watches a constellation serve terminals | Spot link margin problems, handovers and beam saturation at a glance |

---

## Goals

1. Simulate a small LEO constellation whose satellites carry a multi-beam Ka-band phased-array payload serving moving user terminals (on aircraft and ships).
2. Make the physics visible: beam steering, scan loss, array factor/grating lobes, link budget and margin, Doppler, handovers.
3. Model the network manager (beam scheduler) and the satellite/terminal message flow behind a swappable bus port (in-memory first, MQTT/WebSocket later), mirroring the agv-fleet-management-sim architecture.
4. Deliver an operator console with real-time, cadenced read-models (signals) that stays smooth at high message rates.

---

## Non-Goals

1. Accurate RF engineering or certified link analysis (simplified, documented models only).
2. Real hardware, real vendor APIs, or proprietary data.
3. Backend persistence or multi-user features.

---

## High-Level Requirements

| ID  | Requirement | Priority |
| --- | ----------- | -------- |
| R1  | Propagate satellite positions from TLEs (bundled snapshot; optional CelesTrak fetch) on a discrete simulation clock with play/pause/step/speed | Must have |
| R2  | Model user terminals as agents (fixed, aircraft and ship) with position, velocity and required throughput | Must have |
| R3  | Compute per satellite/terminal geometry: elevation, azimuth, slant range, scan angle off boresight, visibility mask | Must have |
| R4  | Link budget per active beam: EIRP, free-space path loss, scan loss (cos^n), atmospheric/rain loss at Ka, G/T, C/N0, Eb/N0, link margin | Must have |
| R5  | Beam scheduler (network manager) assigns a limited number of beams per satellite to terminals each tick, with handover when margin or visibility drops | Must have |
| R6  | 2D map view (equirectangular canvas) of ground tracks, footprints, terminals and active beams | Must have |
| R7  | Phased-array inspector: element grid, phase progression and live array-factor plot for a selected beam, with grating-lobe warning | Must have |
| R8  | Operator console: per-terminal link margin tiles, handover log, beam utilization per satellite, alarms when margin < threshold | Must have |
| R9  | Command/telemetry message flow (BeamAssignment, TerminalReport, PayloadTelemetry) over a bus port with in-memory adapter | Should have |
| R10 | MQTT/WebSocket bus adapters, as in agv-fleet-management-sim | Nice to have |
| R11 | Lazy-loaded 3D globe view (for example Three.js) | Nice to have |
| R12 | Scenario presets (e.g. "Transatlantic flight", "Rain fade over Austin", "Beam saturation") | Should have |
| R13 | Two-model architecture: a declared `LinkModel` (what the network manager predicts: clear-sky link budget, SGP4 from the current TLE, commanded beam pointing) runs alongside a separate truth simulator that produces Observed Truth (rain fade, pointing error, failed array elements, TLE aging) | Must have |
| R14 | Alignment engine computes a normalized `ModelDeviation` (0 to 1) per terminal link and per satellite for three dimensions: link margin, orbit position error and beam pointing error | Must have |
| R15 | Declared `AlignmentEnvelope` per dimension (e.g. margin ±1.5 dB, position ±1 km, pointing ±0.5°) with `AlertSeverity` OK/WARN/CRIT bands | Must have |
| R16 | Variation is not divergence: a breach becomes a `DeviationAlert` only after a sustain window of consecutive ticks, and clears only after a clear window | Must have |
| R17 | `DriftRate` per dimension (GROWING / STABLE / CONVERGING) over a recent window, shown next to each deviation | Must have |
| R18 | Identity slices: deviations are grouped by satellite, terminal, beam, and terminal type (aircraft/ship/fixed), so one diverging cohort is visible even when the constellation average looks healthy | Should have |
| R19 | `LinkHealthScore` (0 to 100) per satellite and for the constellation, as a weighted mean of (1 − ModelDeviation) with weights declared in the baseline; an append-only `DeviationRecord` with evidence (what diverged, slice, observed vs declared, start time, peak, duration) | Must have |

---

## Alignment Model

This project applies a personal data deviation methodology to a satcom network. The question it keeps asking is: is the constellation still doing what the network manager believes it is doing?

| Methodology concept | leo-beam-sim meaning |
| ----------- | -------------------- |
| Declared Intention | `LinkModel`: predicted clear-sky link budget, SGP4 propagation from the last TLE, commanded beam steering angles, plus declared `AlignmentEnvelope`s |
| Observed Truth | Truth simulator output: margin with rain/atmosphere, reference trajectory, achieved pointing with phase-shifter error and element failures |
| Alignment delta | `ModelDeviation` per dimension (margin, orbit position, pointing) |
| Identity slices | Satellite, terminal, beam, terminal type |
| Drift velocity | `DriftRate`: GROWING / STABLE / CONVERGING |
| Convergence | Corrective actions (TLE refresh, beam handover, MODCOD step-down, beam recalibration) followed by verification that deviation returns to OK |

Target maturity: methodology level 4 (formal deltas and envelopes) with level 5 drift-rate tracking, and a level 6-style demo where the scheduler's corrective action is verified to restore alignment. Attribution (why it diverged) stays out of scope; the UI shows context such as "rain active at terminal" but does not claim causation.

Disturbance controls (inject and clear): rain cell over a location, stale TLE (stop refreshing), phase-shifter error on a satellite, failed element block.

---

## Key User Scenarios

1. Operator starts the "Transatlantic flight" scenario, so an aircraft terminal moves across the map, beams follow it, a handover is logged when the serving satellite sets, and margin stays positive.
2. Operator selects a beam, so the array inspector shows the phase gradient and the steered main lobe; steering past the scan limit shows rising scan loss and a grating-lobe warning.
3. Operator enables heavy rain at a terminal location, so Ka-band margin drops, an alarm fires, and the scheduler moves the terminal to a higher-elevation satellite or a lower MODCOD.
4. Operator adds more terminals than beams available, so beam utilization saturates and the scheduler's priority rule determines who is served.
5. Operator stops TLE refreshes, so orbit position error grows slowly, `DriftRate` shows GROWING, WARN then CRIT is raised after the sustain window; a TLE refresh brings it back, shown as CONVERGING then OK, and the `DeviationRecord` keeps the full episode.
6. Operator injects a phase-shifter error on one satellite, so only beams from that satellite diverge in pointing and margin; the constellation `LinkHealthScore` barely moves, but the satellite identity slice clearly shows the divergence.

---

## Acceptance Criteria (Product-Level)

- [ ] All Must-have requirements implemented
- [ ] Physics functions unit-tested against worked examples (FSPL, C/N0, array factor)
- [ ] Alignment engine unit-tested: severity bands, sustain/clear windows, drift rate, health score
- [ ] Every injected disturbance scenario produces the expected DeviationAlert, and clearing it shows CONVERGING then OK
- [ ] No unresolved critical risks
- [ ] qa.md completed
- [ ] review.md approved
- [ ] Moderator sign-off

---

## Risks

| Risk | Impact | Likelihood | Mitigation |
| ---- | ------ | ---------- | ---------- |
| Truth simulator and declared model accidentally share code, so they never diverge | High | Medium | Separate domains (`truth`, `alignment`) with an architecture test that forbids imports between the declared model and the truth simulator |
| Alert fatigue from noisy deviations | Medium | Medium | Sustain/clear windows and envelopes declared in the baseline, tuned per dimension |
| RF/orbital math errors produce misleading intuition | High | Medium | Pure functions with tests against published worked examples; cite sources in domain-language.md |
| Scope creep into a full ground-segment product | Medium | High | Strict step briefs; R10/R11 stay nice-to-have |
| Render performance with many agents and beams | Medium | Medium | Cadenced read-models (auditTime), canvas layering, lazy 3D |

---

## Assumptions and Constraints

- Angular 21+, standalone components, signals, built-in control flow, Vitest, Playwright; DDD folder layout (domains/<x>/domain|application|infrastructure, ui/).
- satellite.js for SGP4 propagation; TLE snapshot bundled so the demo works offline.
- Simplified models: ideal uniform linear/planar array, cos^n scan loss, ITU-style rain attenuation approximation.

---

## Open Questions

| Question | Owner | Due |
| -------- | ----- | --- |
| Reuse an existing alignment engine as a shared library, or reimplement it per domain? | Tech Lead | Architecture |
| Which methodology level to claim for v1 (recommended: level 4 with level 5 drift rate)? | Moderator | Kickoff |
| Run the Prototype Ceremony? (recommended: yes, visualization-heavy) | Moderator | Kickoff |
| Single-beam first, or multi-beam from Step 1? | Product Owner | Kickoff |
| Include an SDR reconfiguration panel (frequency/bandwidth profile) as a later step? | Product Owner | After v1 |

---

## Sources / References

- Reference architecture: https://github.com/fpmcguire/agv-fleet-management-sim

## Change Log

| Date | Change | Affected R-IDs | Source |
| ---- | ------ | -------------- | ------ |
| 2026-12-15 | Initial draft | R1-R12 | Claude |
| 2026-12-15 | Added alignment model (declared model vs truth simulator, envelopes, sustained deviation, drift rate, health score) | R13-R19 | Frank (request), Claude |
