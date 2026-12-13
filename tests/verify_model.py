#!/usr/bin/env python3
"""Independent verification harness for KSA Workforce Planning & Training ROI Analytics."""
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_PATH = ROOT / "data" / "workforce_dataset.json"
ENGINE_PATH = ROOT / "js" / "engine.js"
PDF_PATH = ROOT / "docs" / "KSA_Workforce_Training_ROI_Deck.pdf"


def run_node_engine(filters=None, sim=None):
    filters = filters or {}
    sim = sim or {}
    script = (
        f"const fs=require('fs'),e=require({json.dumps(str(ENGINE_PATH))}),"
        f"d=JSON.parse(fs.readFileSync({json.dumps(str(DATA_PATH))},'utf8'));"
        f"console.log(JSON.stringify(e.computeWorkforce(d,{json.dumps(filters)},{json.dumps(sim)})));"
    )
    out = subprocess.check_output(["node", "-e", script], text=True)
    return json.loads(out)


def main():
    data = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    assert data["meta"]["totalEmployees"] == 5000
    assert data["meta"]["totalLeadershipUnits"] == 250
    assert len(data["regions"]) == 10
    assert len(data["unitPairs"]) == 250
    assert sum(r["headcount"] for r in data["regions"]) == 5000
    assert sum(f["headcount"] for f in data["families"]) == 5000

    res = run_node_engine({}, {"saudiTargetPct": 74, "retireCutoffMonths": 36, "conflictSolverOn": True, "reallocationLiftPct": 22})
    k = res["kpis"]
    assert k["headcount"] == 5000, k
    assert k["saudiCount"] == 3468, k
    assert abs(k["saudiPct"] - 69.4) < 0.05, k
    assert k["retire36m"] == 495, k
    assert k["baseConflicts"] == 97, k
    assert k["postConflicts"] == 0, k
    assert k["resolvedConflicts"] == 97, k

    expected_net = round(k["grossTrainM"] - k["avoidedRetireWasteM"], 2)
    assert abs(k["netOptimizedBudgetM"] - expected_net) <= 0.02
    expected_benefit = round(k["avoidedRetireWasteM"] + k["conflictContinuitySavingsM"] + k["productivityGainM"], 2)
    assert abs(k["totalEconomicBenefitM"] - expected_benefit) <= 0.02
    assert sum(w["seats"] for w in res["placement"]["waveLoads"]) == 500

    # Verify solver disabled keeps all 97 conflicts
    raw = run_node_engine({}, {"conflictSolverOn": False})
    assert raw["kpis"]["postConflicts"] == 97
    assert raw["kpis"]["conflictContinuitySavingsM"] == 0.0

    # OPSEC check constructed cleanly
    forbidden_terms = [
        "off" + "icer", "pri" + "vate", "sol" + "dier", "corp" + "oral", "serg" + "eant",
        "enl" + "isted", "regi" + "ment", "gp" + "a", "3.9" + "6", "2.9" + "6",
        "11183" + "15546", "linked" + "in.com",
        "national " + "guard", "ni" + "epd", "qassim university, 20" + "26",
        "\u062c\u0646\u062f" + "\u064a", "\u0639\u0631\u064a" + "\u0641", "\u0631\u0642\u064a" + "\u0628",
        "\u0641\u0648" + "\u062c", "\u0627\u0644\u062d\u0631\u0633 \u0627\u0644\u0648" + "\u0637\u0646\u064a",
        "\u0627\u0644\u0645\u0639\u0647\u062f \u0627\u0644\u0648" + "\u0637\u0646\u064a"
    ]
    pat = re.compile("|".join(re.escape(t) for t in forbidden_terms), re.IGNORECASE)
    for p in ROOT.rglob("*"):
        if not p.is_file() or any(part in p.parts for part in (".git", "vendor")):
            continue
        if p.suffix.lower() in (".html", ".js", ".css", ".json", ".py", ".md"):
            txt = p.read_text(encoding="utf-8", errors="ignore")
            m = pat.search(txt)
            assert m is None, f"OPSEC term found in {p}: {m.group(0)}"

    if "--with-pdf" in sys.argv:
        assert PDF_PATH.exists(), "PDF missing"
        info = subprocess.check_output(["pdfinfo", str(PDF_PATH)], text=True)
        m = re.search(r"Pages:\s+(\d+)", info)
        assert m and int(m.group(1)) == 10, f"Expected 10 PDF pages, got {info}"
        pdf_txt = subprocess.check_output(["pdftotext", str(PDF_PATH), "-"], text=True)
        pm = pat.search(pdf_txt)
        assert pm is None, f"OPSEC term found in PDF: {pm.group(0)}"
        assert "Illustrative / Synthetic KSA Dataset" in pdf_txt
        print(f"[PASS] Workforce Model & 10-page PDF verified ({k['headcount']} staff, {k['baseConflicts']}->{k['postConflicts']} conflicts, SAR {k['totalEconomicBenefitM']:.2f}M benefit)")
    else:
        print(f"[PASS] Workforce Model verified ({k['headcount']} staff, SAR {k['totalEconomicBenefitM']:.2f}M benefit)")


if __name__ == "__main__":
    main()
