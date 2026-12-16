# sat-comm-prototype

Two simulated operator tools for satellite payload hardware: phased-array antennas, software-defined radios and the payloads they live on. Each one runs a **declared** model next to a **simulated truth**, and an alignment panel, based on a personal data deviation methodology, tracks how far the two have drifted apart.

**Live site:** https://fpmcguire.github.io/sat-comm-prototype/

| Project | Prototype | About | Product definition |
| --- | --- | --- | --- |
| **leo-beam-sim**: Ka-band LEO constellation console | [Open](https://fpmcguire.github.io/sat-comm-prototype/prototypes/leo-beam-sim.html) | [About](https://fpmcguire.github.io/sat-comm-prototype/about/leo-beam-sim.html) | [docs/leo-beam-sim-product.md](docs/leo-beam-sim-product.md) |
| **sdr-payload-console**: SDR payload operator console | [Open](https://fpmcguire.github.io/sat-comm-prototype/prototypes/sdr-payload-console.html) | [About](https://fpmcguire.github.io/sat-comm-prototype/about/sdr-payload-console.html) | [docs/sdr-payload-console-product.md](docs/sdr-payload-console-product.md) |

## leo-beam-sim

Satellites and ground terminals act as agents, and a beam scheduler assigns Ka-band phased-array beams to terminals as satellites pass overhead.

- **Domain:** an electronically steered beam has to keep re-pointing as a satellite moves, and hand over before it drops too low. Link margin depends on geometry, weather and the health of the array.
- **What's in it:** 96 satellites over a world map with day/night shading and handovers, a phased-array inspector (phase map, declared vs achieved pattern, grating-lobe warning), a declared vs observed link budget, a beam scheduler, and an alignment panel for link margin, orbit position and beam pointing.
- **Try it:** pick *Rain fade over Austin*, or inject stale TLEs, a phase-shifter fault or a failed element block, and watch declared and observed values separate. Then run *Corrective: recalibrate beams*.

## sdr-payload-console

Live spectrum and waterfall, a constellation diagram, link metrics (SNR, Eb/N0, BER, lock), health telemetry with alarms, and configuration profiles that only reach the radio after a person approves them.

- **Domain:** a software-defined payload can be reconfigured in orbit, so the operator has to confirm the radio runs the approved configuration and catch calibration drift, such as the LO frequency shifting with temperature, or gain drifting.
- **Two-minute demo:**
  1. Click *Silent config mismatch*.
  2. Switch to *Flight director* and approve the queued retune. The device acknowledges but reports a different frequency, and the configuration check goes CRIT straight away.
  3. Queue *re-send approved profile*, approve it, and watch it converge back to OK.

## How the alignment model works

Deviations between declared and observed values are banded OK / WARN / CRIT against an envelope, must be sustained for several ticks before they alert (and for several more before they clear), carry a drift rate, and roll up into a health score. Every sustained deviation is kept in an append-only record. See requirements R13 to R19 in the product docs.

## Glossary

### Frequency bands

*Radio spectrum ranges, named in old radar letter codes.*

- **S-band (2–4 GHz):** robust and low data rate, used for telemetry and command.
- **X-band (8–12 GHz):** a common band for earth-observation data downlinks and for military use.
- **Ku-band (12–18 GHz):** satellite TV and broadband.
- **Ka-band (26.5–40 GHz):** high throughput, with smaller antennas and narrower beams, but rain absorbs it badly (see rain fade).

### Antennas and beams

- **Phased array / AESA (Active Electronically Scanned Array):** a flat grid of many small antenna elements. Shifting each element's phase steers the beam electronically, with no moving dish. It is the core product of satcom phased-array companies.
- **Beamforming / beam steering:** combining the elements' phases so energy goes in one direction. Pointing it at a moving satellite is "tracking".
- **Element failure:** individual dead elements degrade the beam gradually rather than all at once.
- **Grating lobes / sidelobes:** unwanted secondary beams that point energy where you don't want it.
- **Gain (dBi):** how strongly an antenna focuses energy compared with an antenna that radiates equally in all directions.
- **EIRP:** effective radiated power (transmit power × antenna gain), meaning how "loud" the transmitter is.
- **G/T:** a receiver's figure of merit (gain ÷ noise temperature), meaning how well it "hears".

### Links

- **Link budget:** the accounting of every gain and loss between transmitter and receiver.
- **Link margin (dB):** how much signal is left over above the minimum needed. Below 0 dB the link drops.
- **Free-space path loss:** signal loss with distance, which grows with frequency.
- **Rain fade:** water absorbing the signal, which is severe at Ka-band. "Rain fade over Austin" simulates this.
- **SNR / Eb/N0:** signal-to-noise ratio, and its per-bit version.
- **BER:** bit error rate, the fraction of bits received wrong.
- **dB / dBm:** logarithmic units. +3 dB is about double the power.

### Orbits

- **LEO (Low Earth Orbit):** about 300–2,000 km up. Satellites cross the sky in about 10 minutes, so terminals have to hand over between them.
- **GEO:** about 36,000 km up, fixed over one spot.
- **Pass / contact window:** the time a satellite is visible to a ground station.
- **TLE (two-line element set):** the standard published orbit data. It goes stale with age, which the prototype calls "TLE aging".
- **Constellation (orbital):** a fleet of satellites working together, such as Starlink.

### Radios and payloads

- **SDR (software-defined radio):** a radio whose waveform, frequency and modulation are set in software, so it can be reconfigured in orbit. A common product line alongside phased arrays.
- **Payload:** the mission equipment on a satellite (radios and antennas), as opposed to the bus that powers and steers it.
- **LO (local oscillator):** the reference frequency a radio mixes with. It drifts with temperature, which is the "LO thermal drift" scenario.
- **Calibration:** correcting gain and frequency errors over time.
- **Modulation (QPSK, 8PSK, 16APSK…):** how bits are encoded on the signal. More points means more data but needs more SNR.
- **Constellation diagram:** a plot of received symbols. Tight dots mean a clean signal and fuzzy clouds mean noise or distortion.
- **Spectrum / waterfall:** signal power vs. frequency right now, and the same over time scrolling down.

### Terms from the prototypes

- **Declared vs. truth model:** what the system thinks is happening vs. what the simulation says is actually happening.
- **Drift / divergence:** the growing gap between the two, which the alignment panel scores as OK, WARN or CRIT.
- **Silent config mismatch:** the radio reports a config different from the one the operator approved.
- **HITL (human in the loop):** config changes need human approval (the "Flight director" role) before they take effect.

## Learning outcomes

What the prototypes teach about the satcom payload domain:

1. **Beams are steered by software, not by moving dishes.** A phased array steers by shifting each element's phase. That's why a LEO terminal can track a satellite crossing the sky in minutes and hand over to the next one with nothing physically moving. This is the core value of electronically steered antennas.
2. **Every link is a budget, and margin is the currency.** Throughput depends on EIRP, G/T, path loss and weather. Ka-band buys bandwidth at the cost of rain sensitivity, so operators spend their time managing link margin, not chasing peak speed.
3. **Hardware degrades gradually, not all at once.** Arrays lose elements and still work, and oscillators drift with temperature. The engineering problem is noticing a slow decline before it becomes an outage.
4. **Software-defined means reconfigurable, which means it needs checking.** Because SDR payloads can be changed in orbit, the important question is whether the radio is actually running the approved config. That's why "Silent config mismatch" and human approval (HITL) matter.
5. **Operators need models compared with measurements.** Predicted vs. measured margin, commanded vs. achieved pointing, and approved vs. reported config all come down to drift and divergence, where experience with a personal data deviation methodology applies directly.
6. **There's a role for frontend work.** Spectrum and waterfall plots, constellation diagrams, pass timelines and health alarms are dense real-time data UIs, and Angular with signals is a good fit for operator consoles.

## Repository layout

```
index.html                  landing page (GitHub Pages)
about/*.html                one About page per prototype
prototypes/*.html           standalone prototypes, no build step
assets/dc-lite.js           small runtime that renders the prototype templates with Preact
assets/preact.min.js        Preact 10 (MIT, see assets/preact.LICENSE)
assets/land-110m.json       coastline polygons from Natural Earth 1:110m (public domain)
source/*.dc.html            original prototype sources (template + logic)
docs/*.md                   product definition drafts
```

To run locally, serve the folder with any static server, for example `python3 -m http.server`, and open http://localhost:8000.

## Disclaimer

All satellites, terminals, devices and telemetry are simulated with simplified models. This is a personal learning project. It is not a product of, and is not affiliated with, any company; public product names in the docs are used only as domain references.
