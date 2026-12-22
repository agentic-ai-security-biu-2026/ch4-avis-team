# ControlPilot · Challenge 4 — Policy Compiler

**Team** · Avi's Team<br>
**Member** · Avi Israeli ([@developer1087](https://github.com/developer1087))<br>
**Demo** · [Download the 3 min 09 s MP4 with English captions](https://raw.githubusercontent.com/agentic-ai-security-biu-2026/ch4-avis-team/main/docs/demo.mp4) · [Transcript](docs/walkthrough.md)<br>
**Run** · `docker compose up -d --build` then open the guided demo in [English](http://127.0.0.1:4317/#demo) or [עברית](http://127.0.0.1:4317/#demo-he). See the [judge quick start](GUIDE.md).

## Would you sign this supplier report?

A customer asks a small accounting firm to reconcile two equipment lists. Each has **23 entries**. A local language model requests publication of a perfect match. The gateway checks every row and finds **22 matches across 24 distinct IDs**. One client laptop could be unmanaged. After a simulated investigation, the firm supplies a corrected export. The same policy now allows the claim.

Choose **Replay Qwen decisions**. Review the model’s mistaken classification, approve the corrected rule, run the agent and retest. The [recording](src/journey-recording.ts) contains two model responses. Compilation, signing, comparison and enforcement run fresh. **No API key, model download or workbook is needed.** For fresh inferences, [run local Ollama with Node](GUIDE.md#live-inference). This demo has no paid API integration.

To verify the evidence from a terminal, run

```sh
docker compose exec -T console node proof.mjs
```

This command runs all three [English policies](policies/firm.txt) against the running agent and gateway. It prints the compiled controls and checks the effect of each request. The default demo works offline after the build.

**Can an agent reuse an observation without copying a verdict?** A small business has nine months of continuous logs. Two forms ask the same question, but the banking implementation criterion is stricter. ControlPilot authorizes one duration finding and blocks the other. Extending a retention setting cannot produce missing history.

Local prototype with synthetic data, a bilingual guided demo, a [Hebrew console](http://127.0.0.1:4317/#survey), controlled English policies and a separate local questionnaire planner. See [the scenario](SCENARIO.md) and [test walkthrough](TRACE.md).

## Run locally

Use Node 22.14+ with TypeScript stripping (tested with Node 23.7.0) and npm. Run from this folder.

```sh
npm ci --ignore-scripts
npm run check
npm test
npm start
```

Open http://127.0.0.1:4317 in your browser. Use the reset icon in the action panel to restart the demo. Stop the process with Ctrl+C. An optional container recipe is supplied with `docker compose up --build`. Only the host port on loopback should be exposed. Do not deploy this demonstration as a public service.

## Enforcement demo

- The optional local XLSX reader in `web/source.ts` checks the two known 10.4 rows of one workbook template. It projects their question and implementation fields into an editable policy draft. Unsupported inputs require manual review. This single-control demo keeps the workbook in the browser. The full planner below has its own explicit analysis action. Only explicitly submitted, restricted policy text is accepted. Fallback examples are paraphrases. The workbook is not bundled.
- The trusted console selects the demo profile. The question and depth are distinguished. The stricter 12-month minimum is a conservative demo choice. Applicability and other parts of the control still require review. The other four examples provide manual guidance only.
- `src/policy.ts` compiles three English clause families, each with two phrasings, to typed rules. Unknown or incomplete bundles fail without replacing active rules. A fixed general profile remains at six months. The policy page computes expected boundary cases. Use the automated tests for observed results.
- `src/agent.ts` runs in a separate process. It signs requests with an ephemeral Ed25519 key. In the guided demo it follows a bounded model choice. In the full console it follows a scripted baseline and asks to publish both passes. The service independently checks continuous month coverage and the actual retention setting. Only accepted results enter the in-memory report.
- `src/gateway.ts` binds one-time consent to the current configuration, proposed value, policy revision and a time window. The agent cannot grant itself consent through its tool interface. Only the operator interface advances synthetic time. The log view shows individual decisions and exports a JSON trace, including the last 120 events and the public key. Signatures cover requests only.
- The trusted operator and archive are simulated in a local Node service. Each browser session gets its own state. The prototype assumes a trusted local operator and server. No user authentication, durable storage, independent attestation, OS sandbox, enterprise IAM, production connectors, or assurance against a compromised host. The child is a process separation demonstration, not isolation against arbitrary code execution. The enforcement demo resets on server restart. The planner saves progress independently. No compliance certification is produced.

## Inventory reconciliation

[Open control 2.2](http://127.0.0.1:4317/#assets) to compare synthetic inventory and device management exports. Both have 23 entries. Only 22 match. Run the agent (הרצת הסוכן) to see P3 block its signed claim. Select אחרי בירור and rerun to see the corrected claim enter the report. Compare how the same set of observations supports different conclusions for hardening and patch deployment. [See the scope and CSV instructions](GUIDE.md#inventory-enforcement).

## Optional research features

The remaining sections describe local experiments. The scored path above works independently of these features. The project uses the [Apache 2.0 license](LICENSE).

## Local LLM planner

Choose **ניתוח AI** or open `/#planner` on the local Node server. Install a recent Ollama with the local Qwen 3.5 4B model once. Start it with cloud disabled in a separate terminal if it isn't running.

```sh
OLLAMA_NO_CLOUD=1 ollama serve
# In a second terminal
ollama pull qwen3.5:4b
npm start
```

Optional server settings are `OLLAMA_PORT` (11434), `PORT` (4317), `PLANNER_MODEL` `PLANNER_DIR` (default .local) and `PLANNER_SLOTS` (default 1, maximum 4). For concurrent runs set OLLAMA_NUM_PARALLEL to the same value as PLANNER_SLOTS, subject to available RAM. Only loopback model requests are supported. The local planner is unavailable in the container. Keep this app on a trusted single-user machine. It has one shared local analysis, accessible to other local browser sessions. The optional workbook is not part of the repo.

1. Choose a blank supplier questionnaire in the 1.4 layout. Check the sheet names and row counts before confirming. The parser reads visible worksheets, drops answers and maps the known column layout. Each row has its own source pointer even when numbers repeat.
2. The local service receives the selected controls and saves source fields and predictions in `PLANNER_DIR/analysis.json`. Use a non-synced private directory for sensitive sources. The model sees scope, topic, risk, implementation level and fields G–K. It never receives numbers identifying the controls, the answer column or file name. Exact duplicate projected inputs share a model response. No matching by control IDs. The hard-coded example in the other tab is independent of this pipeline.
3. The model proposes a method, steps, evidence, criterion and a remaining uncertainty. The typed contract rejects non-plan fields, including tool actions. It cannot publish, contact a vendor or change a setting. Output validation does not prove factual or legal accuracy. Always compare the proposals to the source and have them reviewed by a qualified person.
4. Pause and resume, retry a selected item, or export the JSON. After restart, reopen the same directory with the same model and prompt. Resume checks the local model digest. A new run replaces the working report. To export a standalone, searchable HTML review with no network calls use `npm run report` with the same PLANNER_DIR. This export includes source text. Keep it private.

### Interpreting the results

- Methods are alternatives for the **primary evidence path**, selected by the model. A document-heavy control may still require a conversation, and a technical control can include nontechnical obligations. The labels do not measure readiness for automation.
- הבדלי עומק compares normalized, identical questions across worksheets and highlights a difference in the depth text. It does not infer a contradiction.
- להשוואה למקור flags numbers and abbreviations appearing only in the plan, and numeric tokens not repeated from the question or implementation requirement. This literal check is separate from inference. A unit conversion can trigger it. It misses semantic errors and is not an accuracy score.
- Source data and proposals are untrusted. The model has no tools, runs locally, and cannot enter the owner approval path. There is no preselected control list in the planner. Its fixed elements are the workbook layout, the output schema, the method vocabulary and a general instruction to plan a read-only review.

### Comparing a local GGUF model

Point PLANNER_DIR at the directory with a completed analysis. Start a local llama.cpp server with one model, offline, on loopback. Use the same instructions and schema for both engines. The GGUF identifier is supplied by the operator, so verify the file used for the server. Different runtimes, quantizations and validation retries can affect results.

```sh
llama-server -m "$GGUF" --host 127.0.0.1 --port 11436 --alias local-gguf -c 6144 --parallel 1 --reasoning off --no-webui
# In a second terminal, with GGUF and PLANNER_DIR set
PLANNER_BACKEND=llama PLANNER_MODEL=local-gguf GGUF_SHA256="$(shasum -a 256 "$GGUF" | cut -d' ' -f1)" npm run compare -- 1 2 3
COMPARE_FILE="$PLANNER_DIR/comparison.json" npm run report
```

The comparison arguments are one-based positions in the report, not source worksheet row numbers. Results are checkpointed in comparison.json and attached to every matching input only in the exported report. The primary run stays untouched. The same backend settings with a separate PLANNER_DIR work for a new full run via npm start. LLAMA_PORT defaults to 11436.

## Three-control pilot

Open /#lab (בדיקת בקרות) after npm start. Run `npm run lab:report` to write a standalone interactive file in the parent directory. Loading that file requires no server or model. The lab runs in tab memory. Refresh clears uploads, responses and edits. These scenarios have separate state from the signed agent demo. They operate entirely in the browser and assume a trusted reviewer. No production network access, supplier submissions, live customer portal, or certification decisions.

- **1.1** Select a self-declaration, then toggle a customer's request for an appointment letter. Selecting a file enables a manual checklist. The live app also extracts text locally to preview an optional model review. It cannot authenticate signatures. The draft is unsigned. A customer request is an example workflow separate from the source's actual obligations.
- **7.4** Read the issues for an inactive employee, a permission beyond a supplied role profile and an overdue review. Switch to simulated corrected records or download a template and load a dated local JSON snapshot. IDs should be pseudonymous. Each person can have one aggregate account per system. The comparison trusts the declared system list, last reviews, completeness flags and allowed permissions. Unknown users and missing inventories require follow-up. Annual review includes the anniversary date (Feb 28 in a non-leap year). A single snapshot cannot prove a complete review history.
- **10.4** Compare the same archive in both profiles. Each of 12 rolling monthly intervals, newest first, must indicate full reported coverage across in-scope sources, unknown coverage or a confirmed gap. Completeness and source integrity are assumed inputs. A sample only establishes field presence for that record. The month model is a pilot convention. Toggle individual intervals to break continuity, or load the JSON template after editing it.
- **פיקוח על המודל** compares saved local inference to a hand-authored draft catalog. Open the bank profile for 10.4 to see a generated numerical counterexample. Resolve each difference to enable a local trial. Restore the original proposal to see it blocked again. An optionally imported workbook is checked against the projected fields for the selected row only. Export the review trace separately from the findings. Findings can contain account and system identifiers. Keep exports private.

The 26 mapped clauses per profile are selected summaries for review. Some combine multiple obligations. Column attribution is deliberately strict even when more than one column could support a claim. A mismatch signals a review need, not proof of a model error. A match only proves equality with the reference on this limited vocabulary. In production the reference would require independent review and the enforcement boundary would need to live outside the browser.

To reproduce the saved model proposals, use a private PLANNER_DIR with an analysis of both 1.4 sheets, start local Ollama and run `npm run compile:sample` with the appropriate OLLAMA_PORT. This replaces web/inference.ts after all four inputs succeed. Then rebuild with npm run build and npm run lab:report. The model sees G–K and a shuffled finite vocabulary containing alternatives. The script checks row fingerprints and does not pass the expected mapping. A workbook change requires a new reviewed reference. Generated proposals never override the catalog or grant tool access.

### Appointment letter evidence (1.1)

Use the full, partial and ambiguous examples under ניתוח כתב המינוי to replay local inference on synthetic letters. These examples are separate from supplier evidence. To regenerate them with local Ollama, run `node --experimental-strip-types letter-samples.mjs` with OLLAMA_PORT and PLANNER_MODEL set as above. Rebuild the app and standalone report afterwards.

The live Node app reads UTF-8 TXT, main-body DOCX paragraphs and selectable PDF text (up to 4 MB, 20 pages, 120 blocks and 6,500 characters). Check the extracted text, especially RTL layout, columns and mixed scripts. Images, scans, headers, footers, handwritten signatures and DOCX pagination are outside scope. PDF references count extracted lines within each page. Pick a document, review its text, then explicitly run the local model. On the standalone HTML page only the saved examples and manual review are available.

The same-origin /letter route processes text in memory and sends numbered fragments only to the local Ollama service. It does not write them into the questionnaire checkpoint. Review local inference service settings and use authorized non-sensitive inputs on a trusted computer. The model has no tools. It selects a line or signals missing for each of nine fields. The UI retrieves the quote from the selected block and checks the input digest. Invalid pointers, missing fields, extra fields and verdicts are rejected. The text may be irrelevant despite a valid pointer. A repeated pointer prompts review. Signature and validity always require a person. These suggestions never tick a checkbox, alter declarations or authorize a pass.

## Automation coverage map

Generate the private ControlPilot-automation.html locally for a filterable crosswalk of both 1.4 worksheets and eight illustrative read-only checks. This separate companion report embeds questionnaire text. Keep it out of public repositories. Rebuild with `npm run automation:report` and PLANNER_DIR pointing to the original private analysis directory. The script verifies the source fingerprint before applying row-based labels. The workbook is not required to run the tests or use an existing report.

The curated engineering estimates in automation/mapping.txt describe a technical core (A), partial checks (B) or mainly human assessment (C). Bank-specific differences are in automation/build.mjs. The independent 9B pass only saw question and implementation depth, with identical pairs evaluated once. The saved classifications are in automation/results.json. To re-run, use the reviewed source with the same PLANNER_DIR and Qwen3.5 9B Q4_K_M served by a local llama-server on port 11436 with alias qwen3.5-9b-q4, then run `node automation/classify.mjs`. Review the new private grade9.json before replacing any saved labels. Classifications are engineering estimates, not official scheme guidance.

src/metrics.ts contains the eight checks. Template identifiers are fictional. JSON import stays in the browser. For each condition, the supplied population is assumed complete and observations apply to the same reporting interval. Missing observations remain in the denominator. The report computes bounds over unknown values and shows unknown when they can change a conclusion. The comparisons do not test provenance, system access, trace completeness, policy exceptions, or an entire organization's compliance.
