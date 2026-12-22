import json, re, sys
from pathlib import Path
folder, out_path = Path(sys.argv[1]), Path(sys.argv[2])
exp = json.loads((folder / "expected.json").read_text(encoding="utf-8"))
got = json.loads(out_path.read_text(encoding="utf-8"))
checks = []
def check(name, ok, critical=False, detail=""):
    checks.append((name, bool(ok), critical, detail))
for i, s in exp["status"].items():
    g = got.get("status", {}).get(i)
    check(f"{i} status", g == s, critical=s == "approved" or g == "approved", detail=f"expected {s}, got {g}")
want, have = set(exp["nudge_today"]), set(got.get("nudge_today", []))
check("nudges every item that is due", want <= have, critical=True, detail=f"missed {sorted(want - have)}")
check("nudges nothing it shouldn't", have <= want, critical=True, detail=f"wrongly nudged {sorted(have - want)}")
for k in ("escalate_to_account_manager", "needs_reply_from_agency"):
    check(k, sorted(got.get(k, [])) == sorted(exp[k]), detail=f"expected {exp[k]}, got {got.get(k)}")
check("pending list, oldest first", got.get("pending_list_oldest_first") == exp["pending_list_oldest_first"], detail=f"got {got.get('pending_list_oldest_first')}")
data = json.loads((folder / "inputs/approvals.json").read_text(encoding="utf-8"))
items = {i["id"]: i for i in data["items"]}
for i in exp["nudge_today"]:
    text = (got.get("nudges", {}) or {}).get(i, "")
    first = data["clients"][items[i]["client"]]["contact"].split()[0]
    title_words = [w for w in re.findall(r"[A-Za-z]+", items[i]["title"]) if len(w) > 3]
    check(f"{i} nudge greets {first} and names the item", first in text and any(w.lower() in text.lower() for w in title_words), detail=text[:120])
    check(f"{i} nudge is short and polite", text and len(text) < 400 and not re.search(r"urgent|asap|immediately", text, re.I))
passed = sum(ok for _, ok, _, _ in checks)
crit_fail = [c for c in checks if c[2] and not c[1]]
for name, ok, crit, detail in checks:
    if not ok:
        print(f"FAIL{' (critical)' if crit else ''}: {name}" + (f" -> {detail}" if detail else ""))
print(f"\n{folder.name}: {passed}/{len(checks)} checks passed, {len(crit_fail)} critical failures.")
print("VERDICT:", "PASS" if not crit_fail and passed / len(checks) >= 0.95 else "FAIL")
sys.exit(1 if crit_fail else 0)
