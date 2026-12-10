# Chaos-to-Convoy product requirements

> Locked v2.0 for the Chennai citizen-to-responder milestone.

Chennai is the first exercise city. A flood report starts with a citizen who needs help and wants to know what will happen next. Road access and relief stock determine what a coordinator can safely assign. Drivers need compact instructions when mobile data drops.

## Citizen

- Open a mobile-friendly Request Help form. Write in Tamil, English, or Tanglish and provide a landmark, map pin, or both.
- Receive a reference and private tracking link after the report is saved. Staff assessment runs independently.
- Follow received, under review, awaiting clearance or supplies, assigned, on the way, and delivered states. If a load is partial, track what is assigned and what remains pending.
- When an assessment blocks dispatch, show whether road clearance, supplies, severe weather, or further review is needed.
- Only departure confirmation changes the status to on the way. Delivery records the assigned load and preserves any unmet need.

## Coordinator

- Sign in to the incident queue. Read the original report, pin, triage, candidate roads, warehouse stock, and four-agent audit trail.
- Add or revise road reports, correct AI triage, and assess a new plan. The server accepts only cleared, non-vetoed routes and enforces stock limits.
- Confirm a proposed load or place the request on hold. Confirmation reserves shared stock and releases the driver SMS together, even when retried. Share the confirmed route and record departure and delivery.

## Driver

- Open the driver decoder before leaving coverage. Paste the checksummed, single-segment SMS and read the route, priority, cargo, and warnings offline.

## Stage exercise and scope

A separate demo exercise provides a Tamil SOS from Velachery, a simulated blocked road and alternate, and a warehouse with one fewer insulin pack than requested. It runs without Gemini, Open-Meteo, map tiles, or routing services. Each exercise has its own incident and stock.

The milestone covers a single Chennai hub, one convoy per incident, and a private status link. It uses one shared persistent database file and manual SMS handoff. A gateway, staff roster, live vehicle tracking, and additional deliveries against the same request are outside the milestone.

## Reliability acceptance criteria

- All live warehouse reads and reservations refer to the same SQLite ledger. Standalone live assessments are read-only. The batch exercise uses separate synthetic stock.
- An unassigned incident exposes a proposal without a driver packet. A confirmed assignment stores its packet atomically with the reservation. The driver follows the confirmed road instructions.
- After a process restart on the same durable volume, the original private tracking link, confirmed packet, and remaining stock still work. Public exercise installations use demo-only mode to accept synthetic incidents.
- A reviewer can independently exercise the Chennai workflow using the steps and observable outcomes in the pitch guide.

A coordinator can confirm only the reviewed road and triage values. New edits require another assessment. Citizens and drivers must be able to identify form errors and status changes with a keyboard or a screen reader.
