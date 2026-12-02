# Task brief: Config replay (first pass)

Status: **open**, for Codex (cloud). Written by Claude for the repo owner.
Read [AGENTS.md](../../AGENTS.md), [docs/DESIGN.md](../DESIGN.md), [docs/ASSETS.md](../ASSETS.md)
and [config-view.md](config-view.md) first. This builds on the static Config view (PR #3).

**Workflow:** Claude starts your tasks with "@codex" comments in this PR and reviews your pushes
on a schedule. Reply in this PR when you are done, or when something here is unclear. Don't
guess a new design. Write "Claude" as a plain word, with no @.

## Goal

Load a **traffic recording** next to the config and play it back on the Config map. Bands and
kittens then show the traffic the user really had, over time. It is still display only: local
files, parsed in memory, no network.

## The one rule: traffic is recorded, paths are estimated

- **Recorded:** traffic. Band width and kitten size come from the recording, with the v0.5
  encodings (linear, stacked, `bandWidth()`, `kittenSize()`).
- **Estimated:** paths. Rule, group pick and dialer hops come from the YAML plus the offline
  evaluator, exactly as in the static Config view.
- Say this once, as one pill in the card head: `Paths estimated from config`.
- Kitten **speed** is constant, because no latency is recorded. Use `kittenSpeed(60)`. The legend
  says `Speed: not recorded`.

## Recording format v1

```json
{
  "format": "meow-clash-recording",
  "version": 1,
  "bucketSeconds": 5,
  "samples": [
    { "t": 0, "host": "www.example.com", "down": 52000, "up": 4100 },
    { "t": 5, "host": "video.example.net", "down": 1250000, "up": 9000 }
  ]
}
```

- `t`: seconds since the start of the recording (relative only).
- `host`: lowercase host name. `down` and `up`: bytes per second, averaged over the bucket that
  starts at `t`.
- A host with no sample in a bucket has 0 B in that bucket.
- **Allowlist:** keep only `format`, `version`, `bucketSeconds` and `samples[].{t, host, down, up}`.
  Drop other fields (absolute times, IPs, URLs, paths, process names, notes). Lowercase host names
  and skip malformed samples. Report the skipped count. Reject invalid headers and recordings
  with no valid samples.
- Traffic in KB/s for the encodings = `(down + up) / 1024`.

## Map in replay mode

- **Loading:** after a YAML is loaded, the Config page offers "Add recording" (Choose file) and
  "Try sample recording". After a recording loads, show its name, duration and a "Change" button.
  "Close" clears both files.
- **Gates:** the baseline rule blocks, filtered to blocks that catch any host **anywhere in the
  recording**. Compute this once and keep it fixed for the whole playback, in rule order.
  - A block with no traffic at time *t* stays in place at 0.5 opacity, with no band.
  - More than 14 blocks: keep the 13 with the most total bytes (still in rule order) plus one last
    gate `+N quiet rules`, which opens the Rules panel.
  - The Rules panel keeps the full list; rules that never match show `0 B`.
- **Baskets:** destinations that receive any traffic in the recording, fixed for the whole
  playback, in first-use order as in the static view.
- **Pills:** group hosts by **registrable domain (eTLD+1) + route** (rule block and destination).
  - Hosts with the same registrable domain and the same route become one pill. Hosts on
    different routes are never merged.
  - Evaluate the route per exact host; grouping only changes what is drawn.
  - eTLD+1 offline: the last two labels, plus a small built-in list of multi-part suffixes (`co.uk`,
    `com.cn`, `com.hk`, `co.jp`, `github.io`, …).
  - **Pin positions once**, by total bytes over the whole recording: the top 3 groups per
    destination, then the existing `+N more` bundle (expanding it shows exact hosts and rates).
  - A pill with 0 B at time *t* dims to 0.5, with no band and no kitten.
  - Details for a grouped pill lists its exact hosts and their matching rules.
- **Chains (`dialer-proxy`):** a 24 px rim-style `<Cat mini>` chip on the incoming band, just left
  of the front cat (around x = 596, centred on the band), so kittens pass through it.
  - Dashed ring when the hop is an automatic pick; a `?` chip when it can't be resolved (provider,
    missing name, loop).
  - The entry chip identifies the hop in its tooltip and accessible name. Static Config shows it too.
  - Details shows the full chain with types. The map shows the first hop only; Details adds
    `+N hops`. Stop at loops (`loop` in Details).
- **Timeline** in the map card head: play/pause (`mc-btn`), a scrubber (`<input type="range">` with
  an `aria-label`), `mm:ss / mm:ss`, and speed `1× / 10× / 60×` (`mc-segmented`). One bucket per
  `bucketSeconds` at 1×. The existing 0.9 s width transition smooths the steps.
- **Reduced motion:** the timeline still updates the bands; no kittens.
- **Performance:** precompute everything per bucket at load time. A 30-minute, 200-host recording
  loads in under 1 s, and scrubbing stays smooth.

## Fixtures (synthetic only)

- Add `fixtures/sample-recording.json`: about 20 hosts over 10 minutes (`bucketSeconds: 5`),
  generated deterministically and routed with `fixtures/sample-config.yaml`. Include:
  - `google.example.com` (rule 14 → 🚀 节点选择) and `www.example.com` (rule 20 → 🐟 漏网之鱼):
    same registrable domain, different routes;
  - a host that only appears in the last minute;
  - an extra field `"note": "FAKE-PRIVATE-NOTE"` on some samples (for the privacy test).
- In `fixtures/sample-config.yaml`, give 🇺🇸 美国 01 `dialer-proxy: "🇯🇵 日本节点"` (node via an
  automatic group). Don't add or move rules: the existing rule-number tests depend on them.
- **Never commit a real recording or config.** This repository is public.

## Out of scope

Making recordings, live mode, latency, editing the config, saving anything.

## Done when

- [x] `npm test` and `npm run build` pass.
- [x] Tests:
  - the gate set and the pill positions are identical at every bucket;
  - at every bucket, in = out at every cat, and the trunk equals the sum of the pill bands;
  - `google.example.com` and `www.example.com` never share a pill;
  - the top 3 per destination are chosen by total bytes, and the rest are in `+N more`;
  - chains: node via node, node via an automatic group (dashed), via a provider (`?`), and a loop;
  - privacy: `FAKE-PRIVATE-NOTE` never appears in the parsed recording;
  - the recording parser rejects absolute or non-numeric `t` with a friendly error.
- [x] `grep -rnE "fetch\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|localStorage" src/`
  finds nothing new.
- [x] `npm run preview:html` was run and committed. Replay works from `preview/index.html` with
  both sample files, with zero network requests.
- [x] The demo Routing page looks unchanged. The static Config map also shows the dialer entry chip.
- [x] DESIGN.md: a short "Config replay" section (recorded vs estimated). ASSETS.md: the new
  pieces (entry chip, muted "samples skipped" pill, timeline).

## When you reply

List what you built, what you reused, anything new you added (tokens, coats, icons), and
anything you could not do. Synthetic examples only in this public thread.
