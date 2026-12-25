# Aurora Ridge Rescue

A browser flight game written in pure JavaScript (ES modules) with hand-written
2D Canvas rendering. No libraries, no network requests, no build step.

Fly a single-engine turboprop around a 100 x 100 km world with 20 landable
airports, spatial weather (rain, snow, storms, fog), a mission/contract system
(rescue, freight, charter, courier, medevac, supply), and a full ATC flow
(Delivery -> Ground -> Tower -> Departure -> Center -> Approach) with IFR
clearances, squawk codes, readbacks and violations.

## Run

Option 1: open `game/index.html` directly in a browser.

Option 2: serve it locally (Node 22+, standard library only):

```sh
node serve.ts
# then open http://localhost:8080
```

## Layout

- `game/index.html` - entry point
- `game/src/` - simulation, rendering, cockpit, instruments, ATC, missions, weather
- `serve.ts` - tiny local static server for `game/`
- `main.ts`, `vendor/`, `tools/` - entry harness and capture tooling

## License

MIT + NO CLAUDE License (MITNC-1.0). See [LICENSE](LICENSE).
SPDX-License-Identifier: LicenseRef-MITNC-1.0
