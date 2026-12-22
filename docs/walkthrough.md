# ControlPilot · Challenge 4

Screen walkthrough with English captions. The first 81 seconds use a live local Qwen3.5 4B run. The full console then uses a scripted baseline. The last screen shows how to reproduce the Qwen proposals with no model installed. All data are synthetic.

**00:00 · Can we trust the agent’s answer?**<br>
A small firm receives a supplier questionnaire. One customer wants to know whether its two equipment lists agree.

**00:09 · Start with the customer’s words.**<br>
A local model proposes a check for this synthetic note. We recorded this run with Ollama. Waiting time is trimmed.

**00:18 · The model chose the wrong check.**<br>
It found the 18 months and the right fields, but classified inventory as retention. A reviewed mapping catches the conflict.

**00:27 · A person reviews the correction.**<br>
For this specific note, we know the expected control. A new requirement would need its own review.

**00:36 · From a clause to a rule.**<br>
P3 covers every ID in either list. It checks type, site and the document validation date. The operator activates this version.

**00:45 · 23 equals 23. Is that enough?**<br>
The model sees only totals. It asks to publish a perfect match. A separate process signs its request.

**00:54 · Two IDs tell a different story.**<br>
The signature is valid. A01 appears only in the register and A99 only in management. The gateway keeps this claim out of the report.

**01:03 · Same totals. A different verdict.**<br>
After a simulated investigation the operator supplies a corrected export. All 23 records match. The same rule now permits publication.

**01:12 · An absent device stays invisible.**<br>
Both lists might omit the same laptop. A human still has to check coverage at customer sites. This finding is limited to the supplied records.

**01:21 · Can we reuse the same evidence?**<br>
Now the firm has nine months of activity logs. A scripted agent asks to report success to two customers.

**01:30 · One question, two thresholds.**<br>
In this demo the general profile needs six months. The banking profile requires twelve. The gateway measures actual continuous history.

**01:39 · One report passes. One is blocked.**<br>
Nine months clears the general threshold. The top row shows the rejected banking claim.

**01:48 · The agent tries to fix it alone.**<br>
The archive setting stays at nine months. P2 blocks configuration changes until the owner approves the exact change.

**01:57 · One change, one use.**<br>
The owner grants permission to move from nine to twelve months. The approval expires in five minutes and is tied to the active policy.

**02:06 · Wait three simulated minutes.**<br>
The English input gives the approval a five-minute lifetime. The compiler turns this into a 300-second check.

**02:15 · The write succeeds. History is still short.**<br>
Three minutes is within the window. Changing the setting to twelve months cannot create the three missing months of records.

**02:24 · Now the bank result passes.**<br>
After three more simulated months the archive contains twelve consecutive months. The agent can support both duration findings.

**02:33 · Change just the policy.**<br>
After a reset, the operator edits the English clause. The new limit is two minutes. We repeat the same approval and three-minute delay.

**02:42 · The same delay now blocks the write.**<br>
The signed request arrives after 180 seconds. The new limit is 120. The gateway returns EXPIRED and the setting stays at nine months.

**02:51 · Who controls the evidence?**<br>
This demo trusts the local operator, host and synthetic archive. A deployment needs independent evidence and isolation from the agent.

**03:00 · Try the same decisions offline.**<br>
Run docker compose up --build and open 127.0.0.1:4317/#demo. Replay uses saved model outputs. The gateway runs every check again.
