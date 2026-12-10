# Chaos-to-Convoy · Chennai walkthrough

## 90-second demo

Open `/?demo=1`, the coordinator exercise link, and `/driver` before presenting. Keep the citizen tracker visible in a separate window. Use the synthetic exercise and spare both live stock and Gemini quota.

| Time | Action | What the reviewer should see |
| --- | --- | --- |
| 0:00–0:15 | Submit the Tamil Velachery SOS. Open its private tracking link. | A reference and **Received** before any assessment. |
| 0:15–0:40 | Open the scoped coordinator exercise and run the assessment. | The flooded underpass is vetoed. Velachery Main Road is the proposed alternate. One insulin pack is pending. The driver packet is withheld. |
| 0:40–1:00 | Confirm the dispatch once and copy the packet. | The assigned cargo is one insulin pack, one boat, and two food crates. Citizen tracking shows **Help Assigned**. Stock is reserved and the SMS is now available. |
| 1:00–1:15 | Turn off network access on the driver’s already loaded decoder and paste the packet. | The brief shows the confirmed road, cargo, priority, and warnings without making a network request. |
| 1:15–1:30 | Confirm departure, then record delivery. | The citizen sees **On the Way** only after departure. The delivered load and pending insulin pack remain visible. |

Close with the result the citizen can see. They know what arrived and what still needs attention.

## Independent reviewer check

Give one person who has never used the app the role goals below and the demo URL. Keep the expected results above out of sight until they finish. Use two devices or browser profiles and only synthetic reports.

- Citizen goal. Request help for the Velachery report and find a way to reopen its status later.
- Coordinator goal. Work out which road to use, what fits in the load, and how to send it to the driver. Try copying driver instructions before confirming.
- Driver goal. Open the decoder, turn off its network access, and tell the coordinator which road to use and what is in the load.
- Ask the citizen whether help has departed before and after you confirm departure. After delivery, ask which item is still pending.

Record the build or commit, device and browser, total time, whether help was needed, where each person got stuck, and what they understood. Test coverage and the automated restart smoke do not count as an independent walkthrough.

## Reproduce the blocked-road and restart checks

After the production build, run `node scripts/smoke-restart.mjs`. It first assesses the flooded underpass alone and verifies the citizen's clearance hold. It then assesses a cleared alternate, confirms the reservation, and uses a fresh Node process to reopen the same tracking link and finish the delivery. The script uses an isolated SQLite file and synthetic reports.
