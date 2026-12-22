# Judge quick start

Use Docker Compose v2 on a machine with port 4317 free. The first build downloads the Node base image and locked npm packages. The build runs type checking and the automated suite. No credentials, workshop runtime, model or workbook are needed for enforcement.

```sh
docker compose up -d --build
docker compose exec -T console node proof.mjs
```

Wait for the server to start if the second command initially reports a connection error. The proof uses a separate browser-free session, exercises all three English rules through the HTTP service, checks the signed requests against the session public key and exits with a nonzero status if an expected outcome differs. The UI remains available at http://127.0.0.1:4317 until you run `docker compose down`.

## Guided demo

Open [English](http://127.0.0.1:4317/#demo) or [עברית](http://127.0.0.1:4317/#demo-he). The customer note and the model’s words are preserved in English. The full console uses Hebrew. The guided demo has a separate in-memory report and policy, associated with the same session. Use **Restart** for a new run.

1. Choose **Replay Qwen decisions**. The local Qwen3.5 4B model classified this synthetic note as retention. It correctly identified the fields and the 18-month validation window.
2. Select **Use reviewed mapping**. Check the clause, then select **Approve and compile**. The server rejects conflicting mappings, old revisions and attempts to run before approval. The reviewed reference covers this exact note. Its source digest must still match. A new requirement needs a reviewed interpretation.
3. Choose **Run agent**. Only the totals go to the reporting model. It requested publication. The gateway rejects the signed request because A01 and A99 are each present on only one side.
4. Choose **Retest corrected export**. The two totals are unchanged. The same saved model output applies to the identical query. The child signs a new request bound to the new evidence. Only this second result reaches the report.
5. **Download trace** includes the source, reference, review, compiled rule, model metadata, decisions and public key. The signature authenticates each tool request. Model metadata and reviewer identity rely on the local service. The trace stays on your computer.

## Live inference

Optional. The Compose service supports offline replay only. To run fresh inferences, use the source directory on the host, Node 22.14+ and Ollama. If Ollama is not already running, start it in a separate terminal with `OLLAMA_NO_CLOUD=1 ollama serve`. The initial model pull needs network access. No provider account or API key is used.

```sh
ollama pull qwen3.5:4b
npm ci --ignore-scripts
PORT=4320 OLLAMA_PORT=11434 PLANNER_MODEL=qwen3.5:4b npm start
```

Open [the host demo](http://127.0.0.1:4320/#demo) and choose **Run local model**. Change OLLAMA_PORT if your loopback daemon uses a different port. The model must support structured output. The guided route uses Ollama only. It sends a fixed synthetic note and, separately, a pair of counts. The reviewer reference and the inventory rows stay with the application. The model has no tool credentials. The server validates the limited response vocabulary before asking the child to sign. An unavailable model or invalid response stops that step. To switch to replay, restart the demo or choose replay on the first screen.

Outputs may vary. A correct draft goes directly to human review. A model choosing review requests inspection and creates no report, even on the corrected fixture. In live mode the service asks again on retest. To inspect fresh raw proposals without changing the checked-in replay, run `node --experimental-strip-types record-journey.mjs` with the same Ollama environment. [Prompts and schema](src/journey-model.ts) · [recorded responses](src/journey-recording.ts) · [server checks](src/journey.ts) · [tests](tests/journey.test.ts).

## Map from policy to proof

| English input | Compiled artifact | Effect in the gateway | Expected evidence |
| --- | --- | --- | --- |
| [P1](policies/firm.txt#L1) | publish, retention.continuous_months, 12 | Check actual uninterrupted history and configured duration before adding the bank result | Nine months gives SHORT. Twelve gives PUBLISHED. |
| [P2](policies/firm.txt#L2) | configure, owner, 300 seconds | Check the grant against target, current state, policy version and time. Consume it on success. | NO_APPROVAL without a grant. After three simulated minutes, UPDATED at 300 seconds and EXPIRED at 120. |
| [P3](policies/firm.txt#L3) | publish, inventory, union of IDs, type and site | Compare the supplied lists independently of the agent. Bind the request to the evidence and policy digests. | INVENTORY_MISMATCH with 23 records per side. RECONCILED with corrected data. INVENTORY_AGE under the stricter rule. |

The [compiler](src/policy.ts) accepts two phrasings per rule family and rejects unsupported bundles. The [agent](src/agent.ts) runs as a child process with a fresh signing key. The full console uses scripted actions for repeatable tests. The [gateway](src/gateway.ts) owns the simulated archive and the report. It independently evaluates signed requests. The [proof](proof.mjs) reads the example file and prints the actual representation before exercising the controls.

To experiment, edit the English text in the policy tab (מדיניות הסוכן) and apply it (החלת המדיניות). The browser previews the typed rules. The server recompiles the text and revokes previous approvals. The file is input to the deterministic proof, which asserts the original fixture outcomes. Editing it does not change the UI defaults.

The [starter examples](https://github.com/agentic-ai-security-biu-2026/starter-ch4-policy-compiler/blob/main/policies/sample.md) illustrate different patterns. P2 combines a time limit like A with a human decision like F. Here the owner approves an archive change. P1 protects against an agent presenting a claim that its evidence cannot support. See [the threat model](SCENARIO.md) and [manual walkthrough](TRACE.md).

## Inventory enforcement

Open http://127.0.0.1:4317/#assets. Click הרצת הסוכן. The child receives two counts and opaque digests. It signs a publish request whenever the totals agree. The trusted operator supplies the evidence. The [server-side check](src/inventory-gate.ts) compares every ID even if both counts agree. See הצגת הבקשה והחלטת השער for the decision. Choose אחרי בירור and run the agent again. The corrected fixture assumes a human confirmed the identifier. It changes no business system. The two templates under ייבוא שני קבצים use a restricted CSV format. Supply synthetic rows with a shared stable ID, type, site and common reference date. See [the parser](src/inventory.ts) and [tests](tests/inventory.test.ts). Blank measurement fields mean unknown.

The UI checks the declared validation date separately from the snapshot date. The 18-month window includes the anniversary, clamped to calendar month end. Exact ID and site matching are design choices. Reconciliation alone cannot establish physical inventory completeness, document authenticity or license coverage. Four downstream measurements reuse the register as denominator. A relevant unresolved discrepancy suppresses positive reporting even when the provisional rate looks sufficient. These four metrics are local previews. The signed P3 finding covers the match between lists. A stricter policy can explicitly add a validation window of 1–18 months. Change P3 in the policy tab and apply it. With a 12-month window the corrected fixture fails because validation took place 18 months before the reference date.

CSV comparison runs in the tab by default. Clicking שליחה לשרת המקומי והרצת הסוכן sends only the ID, type, site and date fields to the local server. It validates both lists again. The event log contains totals and at most ten differing IDs per request. A new submission or recompilation invalidates the active inventory result. Local edits alone do not submit a new snapshot. Keep the trace private if using sensitive inputs.
