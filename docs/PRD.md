# Chaos-to-Convoy product requirements

> Locked v2.0 for the Chennai citizen-to-responder milestone.

Chennai is the first exercise city. A flood report starts with a citizen who needs help and wants to know what will happen next. Road access and relief stock determine what a coordinator can safely assign. Drivers need compact instructions when mobile data drops.

## Citizen

- Open a mobile-friendly Request Help form. Write in Tamil, English, or Tanglish and provide a landmark, map pin, or both.
- Receive a reference and private tracking link after the report is saved. Staff assessment runs independently.
- Follow received, under review, awaiting clearance or supplies, assigned, on the way, and delivered states. If a load is partial, track what is assigned and what remains pending.
- Only departure confirmation changes the status to on the way. Delivery records the assigned load and preserves any unmet need.

## Coordinator

- Sign in to the incident queue. Read the original report, pin, triage, candidate roads, warehouse stock, and four-agent audit trail.
- Add or revise road reports, correct AI triage, and assess a new plan. The server accepts only cleared, non-vetoed routes and enforces stock limits.
- Confirm a proposed load or place the request on hold. Confirmation reserves shared stock once, even when retried. Share the SMS and record departure and delivery.

## Driver

- Open the driver decoder before leaving coverage. Paste the checksummed, single-segment SMS and read the route, priority, cargo, and warnings offline.

## Stage exercise and scope

A separate demo exercise provides a Tamil SOS from Velachery, a simulated blocked road and alternate, and a warehouse with one fewer insulin pack than requested. It runs without Gemini, Open-Meteo, map tiles, or routing services. Each exercise has its own incident and stock.

The milestone covers a single Chennai hub, one convoy per incident, and a private status link. It uses one shared persistent database file and manual SMS handoff. A gateway, staff roster, live vehicle tracking, and additional deliveries against the same request are outside the milestone.
