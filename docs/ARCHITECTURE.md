# Chaos-to-Convoy architecture

> Locked v2.0 for the Chennai citizen-to-responder milestone.

## Entry points and access

- `/` is the citizen intake. `/?demo=1` creates a fresh synthetic exercise on submit. Citizen requests supply a landmark or pin, SOS text, and optional language.
- `/track/[token]` shows a sanitized status projection. The unguessable link is a bearer capability with no account requirement. Only its hash is stored. Tracking responses use no-store semantics and no referrer.
- `/coordinator` requires a server-checked session issued for the configured access key. The HttpOnly cookie contains a random token. SQLite stores its keyed digest and eight-hour expiry. Logout deletes the row, and rotating the coordinator key invalidates existing sessions. A separate per-exercise capability grants access only to its seeded incident and isolated stock. The exercise capability is absent from the tracking view.
- `/driver` uses the existing client-safe SMS codec and needs no network after page assets load.
- Intake, private tracking, and authenticated queue and action handlers separate citizen data from coordinator projections. The swarm endpoint can read live stock for an authenticated preview or use a demo fixture. Multi-hub batch assessments run only as a simulation. The warehouse endpoint reads the same SQLite stock as the coordinator. A confirmed assignment is the only live deduction.

## Data and consistency

The Node runtime uses SQLite on persistent disk, with WAL and immediate write transactions. Set `CONVOY_DB_PATH` when using a mounted volume. All serving processes must access the same local SQLite file. The live scope owns one shared stock row. Each demo creates a separate stock row. Incident rows contain intake, status, revision, reviewed routes, assessment, and confirmed assignment. Names and exact positions stay out of the tracking view. Capability and session secrets are server-side.

1. Intake commits the incident before any agent is called.
2. The coordinator starts a versioned assessment. The coordinator and standalone API use the same road and photo evidence validation. Starting a valid reassessment invalidates the previous proposal. It calls the existing four-agent pipeline with Chennai weather, verified operator road reports, triage corrections, and a stock snapshot. The result commits only if its version still matches. A blocked result immediately moves the citizen view to waiting with a structured hold reason.
3. Confirmation reloads the saved plan in an immediate transaction, checks version, eligible road and cargo, subtracts shared stock conditionally, and encodes the driver SMS from the cleared route and reserved cargo, and stores the assignment and SMS atomically. A repeat for an assigned incident returns the original assignment. A stale plan with insufficient stock requires reassessment. The stored proposal and all unassigned responses carry a null SMS packet.
4. Authorized transitions record holds, departure, and delivery. A partial assignment exposes its shortage throughout tracking, including after the assigned load arrives.

## Dependencies and degradation

Gemini stays server-side. Calls use structured JSON, timeouts, and Zod. Tamil and Tanglish join the existing supported inputs. Chennai Open-Meteo times out after 3 seconds. Road reports and hard vetoes constrain Gemini's recommendation. A lack of road clearance yields a hold. Landmark-only reports remain usable. The coordinator map shows the hub and reported pin when present and labels demo road geometry as schematic. OpenStreetMap tiles are optional. Stage Demo uses a local basemap and immutable synthetic evidence. The SMS codec retains its single GSM-7 segment and CRC-16 checksum.

## Durable and disposable deployments

Use the same named Docker volume at `/var/lib/convoy` across container replacements, or set `CONVOY_DB_PATH` to a writable file on persistent single-host storage. Keep the SQLite database and its WAL sidecar on that volume. The Cloud Run launcher and the default Vercel configuration use an ephemeral SQLite file. A shared API entry point on Vercel keeps routes together within a function instance, while a cold start, replacement, or separate instance can lose or isolate its state. Set `CONVOY_DEMO_ONLY=1` for a public exercise to disable live intake and coordinator sessions. A live cloud pilot requires a durable transactional datastore.

The coordinator editor compares its draft with the saved assessment before enabling confirmation. Citizen tracking reads only the fields in the public status projection. Public endpoint throttles run in tests and in production. Only an explicitly trusted reverse proxy may supply per-client addresses for those throttles.
