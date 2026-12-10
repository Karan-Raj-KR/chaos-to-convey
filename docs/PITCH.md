# 90-Second Live Demo Script — Chaos-to-Convoy

> **Goal:** Crisp, memorable, zero dead air. Keep total runtime under 90 seconds with 10 seconds buffer.

## 0:00 – 0:15 | The Hook (15s)

- **Opening Line:** *"During Bengaluru monsoon floods, control rooms get panicked English, Hinglish, and Kannada SOS messages while underpasses flood out, warehouses run dry, and driver phones lose 4G."*
- **The Pivot:** *"So we built Chaos-to-Convoy: an adversarial 4-agent swarm that verifies hazards and scarcity before dispatching a single 160-character offline SMS."*

## 0:15 – 0:55 | Live Demo (40s)

- **Step 1 (Intake & Map):** Point to the live Bengaluru OSM dark map, live Open-Meteo weather bar, and click **P-01 Kengeri Underpass Medical** (or use live Voice SOS).
- **Step 2 (Adversarial Debate):** Click **EXECUTE SWARM DISPATCH**. Walk through the 4 agents: `TriageAgent` parses P1 medical need, `HazardAgent` vetoes the flooded Mysore Rd underpass, `InventoryAgent` issues a `COUNTER_BID` on the 1 remaining insulin pack, and `DispatchAgent` routes the convoy along the cleared NICE Peripheral bypass on the map.
- **Step 3 (Offline 160-Char SMS + Repeated Scarcity):** Click **DECODE** in the bottom SMS terminal to show the CRC-16 verified driver brief, then hit dispatch again to show cumulative `BLR-RELIEF` depletion hitting `HOLD` when stock runs dry.

## 0:55 – 1:15 | Architecture Flex (20s)

- **Under the Hood:** *"Every agent runs server-side with strict Zod JSON schemas, explicit timeouts, and deterministic TypeScript safety vetoes—the model can never override a flooded road or invent non-existent stock."*
- **Resilience:** *"If Gemini or Open-Meteo drops mid-storm, the system degrades transparently to rule-based triage and offline SMS encoding instead of faking AI outputs or crashing."*

## 1:15 – 1:30 | Impact & Close (15s)

- **Who This Helps & Why Now:** *"Zero wasted truck runs into flooded choke points, hard scarcity accountability, and driver dispatch packets that fit inside one standard GSM-7 SMS."*
- **Closing Line:** *"That's Chaos-to-Convoy—verified relief from Victoria EOC to the field, even when the network goes dark. Thank you."*

---

### Stage Contingency Checklist

- [ ] Pre-load live URL in browser tab 1; pre-load `/?demo=1` (Stage Demo Mode) in tab 2
- [ ] Confirm `.env.local` has an active billed `GEMINI_API_KEY` if demonstrating `LIVE` mode
- [ ] Browser zoom at `110%` for projector readability; Do Not Disturb ON
