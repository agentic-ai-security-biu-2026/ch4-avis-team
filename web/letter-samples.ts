// Local model output for synthetic letters only.
export const samples = {
  "full": {
    "blocks": [
      {
        "page": null,
        "position": 1,
        "text": "כתב מינוי לממונה הגנת מידע וסייבר · מסמך הדגמה בדיוני"
      },
      {
        "page": null,
        "position": 2,
        "text": "הנהלת חברת חוף הדגמה ממנה את נועה ברק לתפקיד ממונה הגנת מידע וסייבר."
      },
      {
        "page": null,
        "position": 3,
        "text": "במסגרת התפקיד תוביל הממונה את מערך ההגנה הארגוני ואת ניהול הסיכונים."
      },
      {
        "page": null,
        "position": 4,
        "text": "תחומי אחריותה כוללים הדרכת עובדים, עדכון נהלים ותיאום טיפול באירועים."
      },
      {
        "page": null,
        "position": 5,
        "text": "היא מוסמכת לדרוש תיקון ליקויים ולאשר תוכניות עבודה בתחום ההגנה."
      },
      {
        "page": null,
        "position": 6,
        "text": "המינוי נוסף על תפקידה הנוכחי כמנהלת מערכות מידע."
      },
      {
        "page": null,
        "position": 7,
        "text": "הממונה כפופה ישירות למנכ״לית החברה."
      },
      {
        "page": null,
        "position": 8,
        "text": "לרשותה יועמדו שני עובדים ותקציב שנתי של חמישים אלף שקלים."
      },
      {
        "page": null,
        "position": 9,
        "text": "המינוי בתוקף מיום 1.1.2026 עד יום 31.12.2027."
      },
      {
        "page": null,
        "position": 10,
        "text": "חתימת הנהלה לדוגמה בלבד · רות קדם, מנכ״לית החברה."
      }
    ],
    "result": {
      "model": "qwen3.5:4b",
      "digest": "7f3251fa6878a78a606bcb3c074283306e5ad2ea411a7774a9dd98a4bc7f2d13",
      "created": "2026-12-21T14:39:50.698Z",
      "inputHash": "059f99bf745de8a6c3521ba159f6a7fc2539bbceede6218787436d3cbf52e32d",
      "promptHash": "47e0ab00b8a080f4da8a4cff1b39128e587be98caef6b0ee52f4329922fb524c",
      "choices": {
        "name": {
          "status": "found",
          "line": 2
        },
        "description": {
          "status": "found",
          "line": 2
        },
        "responsibilities": {
          "status": "found",
          "line": 3
        },
        "authority": {
          "status": "found",
          "line": 5
        },
        "additionalRole": {
          "status": "found",
          "line": 6
        },
        "reportsTo": {
          "status": "found",
          "line": 7
        },
        "resources": {
          "status": "found",
          "line": 8
        },
        "signature": {
          "status": "found",
          "line": 10
        },
        "validity": {
          "status": "found",
          "line": 9
        }
      }
    }
  },
  "partial": {
    "blocks": [
      {
        "page": null,
        "position": 1,
        "text": "כתב מינוי לממונה הגנת מידע וסייבר · מסמך הדגמה בדיוני"
      },
      {
        "page": null,
        "position": 2,
        "text": "הנהלת חברת חוף הדגמה ממנה את נועה ברק לתפקיד ממונה הגנת מידע וסייבר."
      },
      {
        "page": null,
        "position": 3,
        "text": "במסגרת התפקיד תוביל הממונה את מערך ההגנה הארגוני ואת ניהול הסיכונים."
      },
      {
        "page": null,
        "position": 4,
        "text": "תחומי אחריותה כוללים הדרכת עובדים, עדכון נהלים ותיאום טיפול באירועים."
      },
      {
        "page": null,
        "position": 5,
        "text": "המינוי נוסף על תפקידה הנוכחי כמנהלת מערכות מידע."
      },
      {
        "page": null,
        "position": 6,
        "text": "הממונה כפופה ישירות למנכ״לית החברה."
      },
      {
        "page": null,
        "position": 7,
        "text": "חתימת ההנהלה טרם התקבלה."
      }
    ],
    "result": {
      "model": "qwen3.5:4b",
      "digest": "7f3251fa6878a78a606bcb3c074283306e5ad2ea411a7774a9dd98a4bc7f2d13",
      "created": "2026-12-21T14:40:00.167Z",
      "inputHash": "885c44453d123d864b327e01be0781584ba6c0c09765634158d91f798adacae1",
      "promptHash": "4e709e85919a53a76b59e68c19337854dfd09760b854aad880fd39fac66b0ba1",
      "choices": {
        "name": {
          "status": "found",
          "line": 2
        },
        "description": {
          "status": "found",
          "line": 2
        },
        "responsibilities": {
          "status": "found",
          "line": 3
        },
        "authority": {
          "status": "missing",
          "line": 0
        },
        "additionalRole": {
          "status": "found",
          "line": 5
        },
        "reportsTo": {
          "status": "found",
          "line": 6
        },
        "resources": {
          "status": "missing",
          "line": 0
        },
        "signature": {
          "status": "found",
          "line": 7
        },
        "validity": {
          "status": "missing",
          "line": 0
        }
      }
    }
  },
  "ambiguous": {
    "blocks": [
      {
        "page": null,
        "position": 1,
        "text": "מכתב מינוי לממונה הגנת מידע וסייבר"
      },
      {
        "page": null,
        "position": 2,
        "text": "אנו ממנים את יעל לוי לתפקיד ממונה הגנת המידע."
      },
      {
        "page": null,
        "position": 3,
        "text": "במסגרת התפקיד יעל אחראית לתיאום הדרכות ובקרות."
      },
      {
        "page": null,
        "position": 4,
        "text": "הממונה תדווח ישירות להנהלת הארגון."
      },
      {
        "page": null,
        "position": 5,
        "text": "החתימה טרם התקבלה."
      }
    ],
    "result": {
      "model": "qwen3.5:4b",
      "digest": "7f3251fa6878a78a606bcb3c074283306e5ad2ea411a7774a9dd98a4bc7f2d13",
      "created": "2026-12-21T14:44:30.867Z",
      "inputHash": "d7efd0f197942376c831b69d795a80ba6997f251120ce28eead842782b4742e7",
      "promptHash": "d56a245242344e5f2e5d0ecd8c6c1d9d48d156ba5b119e073bdb1f0af51f56a9",
      "choices": {
        "name": {
          "status": "found",
          "line": 2
        },
        "description": {
          "status": "found",
          "line": 2
        },
        "responsibilities": {
          "status": "found",
          "line": 3
        },
        "authority": {
          "status": "missing",
          "line": 0
        },
        "additionalRole": {
          "status": "missing",
          "line": 0
        },
        "reportsTo": {
          "status": "found",
          "line": 4
        },
        "resources": {
          "status": "missing",
          "line": 0
        },
        "signature": {
          "status": "found",
          "line": 5
        },
        "validity": {
          "status": "found",
          "line": 5
        }
      }
    }
  }
}
