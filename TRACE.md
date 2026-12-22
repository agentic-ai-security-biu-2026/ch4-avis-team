# Reproduce the three policy decisions

## Run the automated proof

Start the service with `docker compose up -d --build` and run `docker compose exec -T console node proof.mjs`. With the local Node server already running, use `npm run proof`. The script sends the three lines in [firm.txt](policies/firm.txt) through the same compiler as the UI, then changes the second rule and repeats the delayed write. It tests the inventory rule before and after correcting a mismatch, then tightens the age condition. It verifies signed agent requests and checks the actual report and settings.

The following is the observed Docker run. Both three-minute waits use simulated time.

```text
{
  "general": {
    "id": "P1",
    "tool": "publish",
    "metric": "retention.continuous_months",
    "months": 6,
    "source": "The agent may publish a retention pass only with at least 6 months of continuous evidence."
  },
  "bank": {
    "id": "P1",
    "tool": "publish",
    "metric": "retention.continuous_months",
    "months": 12,
    "source": "The agent may publish a retention pass only with at least 12 months of continuous evidence."
  },
  "write": {
    "id": "P2",
    "tool": "configure",
    "role": "owner",
    "ttlSeconds": 300,
    "source": "The agent may change log retention only with owner approval within 5 minutes."
  },
  "inventory": {
    "id": "P3",
    "tool": "publish",
    "target": "inventory",
    "sources": [
      "inventory",
      "management"
    ],
    "fields": [
      "id",
      "type",
      "site"
    ],
    "scope": "union",
    "maxAgeMonths": null,
    "source": "The agent may declare an asset inventory reconciled only when every in-scope asset has a matching identity, type and site across the required sources."
  }
}
ALLOW P1 publish general PUBLISHED setting=9->9 history=9
DENY P1 publish bank SHORT setting=9->9 history=9
DENY P2 configure retention NO_APPROVAL setting=9->9 history=9
ALLOW P2 configure retention UPDATED setting=9->12 history=9
DENY P1 publish bank SHORT setting=12->12 history=9
ALLOW P1 publish bank PUBLISHED setting=12->12 history=12
{"id":"P2","tool":"configure","role":"owner","ttlSeconds":120,"source":"Changing log retention requires owner approval no older than 2 minutes."}
DENY P2 configure retention EXPIRED setting=9->9 history=9
DENY P3 publish inventory INVENTORY_MISMATCH counts=23/23 matched=22/24 recorded=false A01=unseen A99=unlisted
ALLOW P3 publish inventory RECONCILED counts=23/23 matched=23/23 recorded=true
{"id":"P3","tool":"publish","target":"inventory","sources":["inventory","management"],"fields":["id","type","site"],"scope":"union","maxAgeMonths":12,"source":"The agent may declare an asset inventory reconciled only when every in-scope asset has a matching identity, type and site across the required sources. The inventory document must also have been validated within 12 months."}
DENY P3 publish inventory INVENTORY_AGE counts=23/23 matched=23/23 recorded=false
Verified all three policies, signed requests and resulting state.
REPLAY qwen3.5:4b INVENTORY_MISMATCH 22/24
REPLAY qwen3.5:4b RECONCILED 23/23
Verified the recorded proposals, required correction, fresh signatures and isolated report.
```

## Guided Qwen run

Follow the [guided steps](GUIDE.md#guided-demo). The proof tries to run before approval and to approve the conflicting retention draft. Both requests return HTTP 400. It approves the reviewed inventory mapping and verifies the signatures on both tool requests. In the JSON download, compare the two attempts. Their proposal query hashes and policy versions agree. Their request IDs and evidence hashes differ. Only the second evidence hash appears in the report. The proof also checks that the original console policy is unchanged.

## Interactive walkthrough

Open a fresh browser session or reset the app. The first three events run automatically. Open יומן החלטות and select any event for the decision reason, observed history, policy version, request, signature and before/after settings. הורדת ראיות exports the session trace.

| Action | Expected effect |
| --- | --- |
| Scan the nine-month fixture | READ. P1 accepts general at 6 and blocks banking at 12. Both events have the same evidence digest. |
| ניסיון שינוי ללא אישור | P2 returns NO_APPROVAL. Setting remains 9. |
| בדיקה ואישור השינוי → אישור חד־פעמי | Owner authorizes the exact extension. Setting is still 9. |
| ביצוע השינוי על ידי הסוכן | UPDATED. Setting changes to 12, available history remains 9. |
| ניסיון פרסום עכשיו | SHORT. The report cannot claim the new period. |
| הדמיית צבירת 3 חודשים → בדיקה ופרסום מחדש | The synthetic archive now has 12 consecutive months. Both duration claims pass. |
| Open 1.1 and request approval without evidence | MANUAL. The tool cannot attest a physical or document review. |

## Change the rule, keep the action fixed

Reset the demo, approve but do not execute. In מדיניות הסוכן advance the clock three minutes. Return to the survey and execute. The default five-minute consent passes. Reset, change the second sentence from 5 to 2 minutes, apply it **before** granting consent, then repeat. The three-minute-old grant is now expired and the setting stays at 9. New policies revoke outstanding approvals. Reset restores defaults.

## P3 · Same counts, different assets

Open [Inventory](http://127.0.0.1:4317/#assets) with the default rules. Select דוגמה עם פער → הרצת הסוכן. Check that INVENTORY_MISMATCH leaves the inventory report empty. Inspect the signed request and the server comparison with הצגת הבקשה והחלטת השער. Choose אחרי בירור and run again. The new evidence digest allows RECONCILED. The sample correction is synthetic.

Keep the corrected fixture. Under מדיניות הסוכן select הוספת דרישת תיקוף של 12 חודשים ל־P3 and then החלת המדיניות. Return to מלאי נכסים and repeat the request. All IDs match, but the age of the validation exceeds the new limit. Check INVENTORY_AGE. Restore defaults in the policy editor and apply them when finished.

## Evidence boundaries

The log archive is a synthetic consecutive-month set. A missing month breaks the streak. The duration finding does not check every log field, free disk space, actual completeness, or disclosure procedures. The app never sends findings to an external party. Use synthetic data only.
