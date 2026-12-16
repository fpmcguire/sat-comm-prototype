# Product Definition (DRAFT for Product Definition ceremony)

**Project:** sdr-payload-console (Software-Defined Radio Payload Operator Console)
**Date:** 2026-12-15
**Owner:** Frank McGuire (Moderator / Product Owner)

> Draft seed for the product definition step of a personal AI-assisted workflow. Iterate it with your Product Owner tools before approval. Device behavior is modeled on publicly described space-grade SDRs (600 MHz to 12 GHz, space and airborne), used only as a domain reference for a personal learning project; no affiliation implied. All device behavior is simulated.

---

## Problem Statement

Software-defined radios let a payload change its frequency, bandwidth, waveform and gain in orbit instead of being fixed at launch. That reconfigurability is the selling point, but it also creates operational risk: a bad configuration can drop a link, exceed thermal or power limits, or interfere with another channel. Operators need a console that shows what the radio is doing (spectrum, telemetry, health), lets them prepare configuration changes safely, and keeps a human approval step before anything is commanded. Building this console with a simulated SDR is a compact way to learn SDR, RF and payload-operations vocabulary while showing real-time Angular UI skills.

---

## Target Users

| User | Context | Goal |
| ---- | ------- | ---- |
| Learner (Frank) | Preparing for conversations with a satcom payload company | Understand SDR reconfiguration, spectrum and payload telemetry |
| Payload operator (persona) | Monitors one or more SDRs on a spacecraft or aircraft | See radio state and health at a glance; change configuration safely |
| Approver / flight director (persona) | Reviews risky commands before uplink | Approve or reject a queued configuration change with clear diffs |
| Interviewer / reviewer | Looks at the repo or live demo | See domain fluency plus production-grade Angular |

---

## Goals

1. Simulate an SDR payload (space-grade, multi-channel) with configurable channels and realistic, simplified behavior: tuning, bandwidth, gain, modulation, signal and noise.
2. Visualize the RF picture in real time: spectrum plot and waterfall, constellation diagram and key link metrics (SNR, Eb/N0, BER estimate).
3. Show payload health telemetry (temperature, power draw, voltage rails, FPGA load) with limits and alarms.
4. Provide a safe command workflow: edit a configuration profile, validate it against constraints, queue it, require human approval, then "uplink" it and verify the result.

---

## Non-Goals

1. Real signal processing of real RF samples, or control of real hardware.
2. Accurate modelling of any vendor's firmware or interfaces.
3. Backend persistence, authentication or multi-user collaboration (approval is a simulated second role in the same UI).

---

## High-Level Requirements

| ID  | Requirement | Priority |
| --- | ----------- | -------- |
| R1  | Simulated SDR with N channels (default 2: one RX, one TX), each with center frequency (600 MHz to 12 GHz), bandwidth, gain, modulation (BPSK, QPSK, 8PSK, 16APSK) and enabled state, advanced on a discrete simulation clock | Must have |
| R2  | Spectrum view: live power spectral density plot (canvas) around the tuned channel, showing the signal, noise floor and optional interferers | Must have |
| R3  | Waterfall view: scrolling time/frequency history for the selected channel | Must have |
| R4  | Link metrics per channel: SNR, Eb/N0, estimated BER for the chosen modulation, lock status | Must have |
| R5  | Health telemetry: board temperature, power draw, rail voltages and FPGA utilization, with configurable yellow and red limits and an alarm list | Must have |
| R6  | Configuration profiles: create, edit, clone and delete named profiles (e.g. "S-band TT&C", "X-band downlink", "UHF lunar relay") | Must have |
| R7  | Validation: profiles are checked against device constraints (frequency range, max bandwidth, power and thermal budget, channel overlap) before they can be queued | Must have |
| R8  | Command queue with HITL approval: queued commands show a diff against the current config; an approver must approve or reject; approved commands execute and are verified against the next telemetry frame | Must have |
| R9  | Command and event log with timestamps, author, approver and outcome | Should have |
| R10 | Constellation diagram for the RX channel, degrading visibly as SNR drops | Should have |
| R11 | Scenario presets: "Interferer appears", "Thermal runaway during high-power TX", "Rain fade on X-band" | Should have |
| R12 | Telemetry and command flow over a bus port with an in-memory adapter; MQTT/WebSocket adapters as in agv-fleet-management-sim | Nice to have |
| R13 | Two-model architecture: the approved `RadioProfile` plus a declared `PerformanceModel` (expected SNR, Eb/N0, BER, temperature and power for that profile) run alongside a separate device truth simulator that produces Observed Truth (reported config, measured metrics, LO and gain drift with temperature, interferers) | Must have |
| R14 | Alignment engine computes a normalized `ModelDeviation` (0 to 1) per channel for four dimensions: configuration (approved vs reported), frequency calibration (LO offset), gain calibration, and link performance (predicted vs measured SNR/BER) | Must have |
| R15 | Declared `AlignmentEnvelope` per dimension (e.g. LO offset ±2 ppm, gain ±0.5 dB, SNR ±2 dB; configuration has zero tolerance) with `AlertSeverity` OK/WARN/CRIT bands | Must have |
| R16 | Variation is not divergence: a breach becomes a `DeviationAlert` only after a sustain window of consecutive telemetry frames, and clears only after a clear window. Configuration drift is the exception and alerts on the first mismatched frame | Must have |
| R17 | `DriftRate` per dimension (GROWING / STABLE / CONVERGING) over a recent window, shown next to each deviation | Must have |
| R18 | Identity slices: deviations are grouped by SDR unit, channel, active profile and firmware version, so a cohort that diverges after a firmware or profile change is visible | Should have |
| R19 | `PayloadHealthScore` (0 to 100) as a weighted mean of (1 − ModelDeviation), and an append-only `DeviationRecord` with evidence (what diverged, slice, observed vs declared, start time, peak, duration, linked command if any) | Must have |

---

## Alignment Model

This project applies a personal data deviation methodology to a software-defined radio payload. The question it keeps asking is: is the radio still doing what the approved configuration says it should?

It also models the methodology's original failure mode from MQTT pipelines: everything looks healthy (radio up, telemetry flowing, command acknowledged), yet the reported configuration or behavior has quietly diverged from what was approved.

| Methodology concept | SDR console meaning |
| ----------- | ------------------- |
| Declared Intention | Approved `RadioProfile` and its `PerformanceModel`, the calibration table, and declared `AlignmentEnvelope`s |
| Observed Truth | Telemetry from the device truth simulator: reported config, measured SNR/BER, LO offset, gain, temperature, power |
| Alignment delta | `ModelDeviation` per dimension (configuration, frequency calibration, gain calibration, performance) |
| Identity slices | SDR unit, channel, profile, firmware version |
| Drift velocity | `DriftRate`: GROWING / STABLE / CONVERGING |
| Convergence | Corrective commands (recalibrate, re-send profile, retune, lower gain), approved through the HITL queue, then verified against later telemetry frames |

Target maturity: methodology level 4 (formal deltas and envelopes) with level 5 drift-rate tracking, and level 6-style convergence: every approved corrective command must be followed by verified return to OK, or the record shows that it failed. Attribution stays out of scope; the console links a deviation to the most recent command as context, not as a claimed cause.

Disturbance controls (inject and clear): silent config mismatch (command acknowledged but a different frequency reported), thermal LO drift, gain calibration drift, interferer.

---

## Key User Scenarios

1. Operator opens the console, so the spectrum, waterfall and link metrics for the RX channel update live and the health panel shows all values within limits.
2. Operator clones "X-band downlink", widens the bandwidth beyond the device limit, so validation blocks queuing and explains which constraint failed.
3. Operator queues a valid retune, so the approver sees a diff (old vs new frequency and bandwidth) and approves; the simulated SDR retunes, the spectrum moves, and the log records a verified command.
4. An interferer appears near the RX channel, so SNR falls, BER rises, an alarm fires, and the operator queues a retune to a clear frequency that restores lock.
5. During a high-power TX scenario, the board temperature crosses its yellow limit, so the console warns, and the operator queues a lower-gain profile before the red limit is reached.
6. Operator injects a silent config mismatch, so the command log shows the retune as acknowledged, but configuration deviation goes straight to CRIT because the reported frequency differs from the approved profile; the console shows observed vs declared side by side.
7. During a long high-power TX scenario, LO offset drifts with temperature, `DriftRate` shows GROWING and WARN is raised after the sustain window; the operator queues a recalibration, the approver approves it, and the deviation is shown CONVERGING then OK, with the whole episode kept in the `DeviationRecord`.

---

## Acceptance Criteria (Product-Level)

- [ ] All Must-have requirements implemented
- [ ] Signal and constraint functions unit-tested (SNR to Eb/N0, BER per modulation, constraint checks)
- [ ] No command executes without an approval in the UI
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
| Truth simulator and declared model accidentally share code, so they never diverge | High | Medium | Separate domains (`device-truth`, `alignment`) with an architecture test that forbids imports between them |
| Alert fatigue from noisy deviations | Medium | Medium | Sustain/clear windows and envelopes declared per dimension |
| Simplified RF math gives misleading intuition | Medium | Medium | Pure, tested functions; document every simplification in domain-language.md |
| Spectrum and waterfall rendering is too slow at high frame rates | Medium | Medium | Canvas with ImageData row shifting for the waterfall; cadenced signal read-models (auditTime) for UI |
| Approval flow feels artificial with one user | Low | High | Explicit operator/approver role toggle; log shows both identities |
| Scope creep into a full ground-segment product | Medium | Medium | Strict step briefs; R12 stays nice-to-have |

---

## Assumptions and Constraints

- Angular 21+, standalone components, signals, built-in control flow, Vitest, Playwright; DDD folder layout (domains/<x>/domain|application|infrastructure, ui/).
- Suggested domains: `radio` (device, channels, profiles, constraints), `signal` (spectrum generation, SNR, BER), `telemetry` (health frames, limits, alarms), `command` (queue, approval, execution, verification), `communication` (bus port and adapters), `ui`.
- Spectrum is synthesized (signal shape plus noise floor plus interferers), not computed from real IQ samples. An optional later step could run an FFT over synthetic IQ in a Web Worker.
- Device limits are illustrative, loosely based on publicly described space-grade SDR specs.

---

## Open Questions

| Question | Owner | Due |
| -------- | ----- | --- |
| Reuse an existing alignment engine as a shared library, or reimplement it per domain? | Tech Lead | Architecture |
| Which methodology level to claim for v1 (recommended: level 4 with level 5 drift rate and level 6-style verified convergence)? | Moderator | Kickoff |
| Run the Prototype Ceremony? (recommended: yes, spectrum and waterfall are central) | Moderator | Kickoff |
| Single SDR, or several SDRs on one spacecraft from the start? | Product Owner | Kickoff |
| Later integrate with leo-beam-sim, so the SDR console becomes one panel of the constellation operator view? | Product Owner | After v1 |

---

## Suggested Roadmap Outline (for the Tech Lead to refine)

1. Simulated SDR device, channels and sim clock; read-only status panel
2. Spectrum plot plus waterfall for the selected channel
3. Link metrics (SNR, Eb/N0, BER) and constellation diagram
4. Health telemetry with limits and alarms
5. Configuration profiles with validation, then command queue with HITL approval, execution and verification
6. Device truth simulator plus alignment engine (deviation per dimension, envelopes, sustain/clear windows, drift rate)
7. Deviation record, health score and verified convergence after corrective commands
8. Stretch: scenario presets and bus adapters (in-memory, then MQTT/WS)

---

## Sources / References

- Reference architecture: https://github.com/fpmcguire/agv-fleet-management-sim

## Change Log

| Date | Change | Affected R-IDs | Source |
| ---- | ------ | -------------- | ------ |
| 2026-12-15 | Initial draft | R1-R12 | Claude |
| 2026-12-15 | Added alignment model (declared model vs truth simulator, envelopes, sustained deviation, drift rate, health score) | R13-R19 | Frank (request), Claude |
