#!/usr/bin/env python3
"""Deterministic generator for 5,000 synthetic KSA employees across 10 regions, 6 job families, and 250 Manager+Deputy pairs."""
import json
import random
from pathlib import Path

SEED = 203003
ROOT = Path(__file__).resolve().parent.parent
OUT_JSON = ROOT / "data" / "workforce_dataset.json"
OUT_JS = ROOT / "js" / "data.js"

REGIONS = [
    {"id": "R01", "name_en": "Riyadh", "name_ar": "الرياض", "hc": 1450, "saudi_rate": 0.74, "retire_rate": 0.08},
    {"id": "R02", "name_en": "Eastern Province", "name_ar": "المنطقة الشرقية", "hc": 850, "saudi_rate": 0.69, "retire_rate": 0.10},
    {"id": "R03", "name_en": "Jeddah", "name_ar": "جدة", "hc": 750, "saudi_rate": 0.67, "retire_rate": 0.09},
    {"id": "R04", "name_en": "Makkah", "name_ar": "مكة المكرمة", "hc": 450, "saudi_rate": 0.71, "retire_rate": 0.08},
    {"id": "R05", "name_en": "Qassim", "name_ar": "القصيم", "hc": 350, "saudi_rate": 0.76, "retire_rate": 0.07},
    {"id": "R06", "name_en": "Madinah", "name_ar": "المدينة المنورة", "hc": 320, "saudi_rate": 0.70, "retire_rate": 0.09},
    {"id": "R07", "name_en": "Asir", "name_ar": "عسير", "hc": 280, "saudi_rate": 0.64, "retire_rate": 0.10},
    {"id": "R08", "name_en": "Tabuk", "name_ar": "تبوك", "hc": 210, "saudi_rate": 0.61, "retire_rate": 0.09},
    {"id": "R09", "name_en": "Hail", "name_ar": "حائل", "hc": 180, "saudi_rate": 0.63, "retire_rate": 0.08},
    {"id": "R10", "name_en": "Jazan", "name_ar": "جازان", "hc": 160, "saudi_rate": 0.58, "retire_rate": 0.11},
]

FAMILIES = [
    {"id": "JF-01", "name_en": "Operations & Field Delivery", "name_ar": "العمليات والتنفيذ الميداني", "weight": 0.34, "saudi_bias": -0.05, "avg_train_sar": 7200},
    {"id": "JF-02", "name_en": "Digital & Enterprise Systems", "name_ar": "الأنظمة الرقمية والتقنية", "weight": 0.14, "saudi_bias": -0.08, "avg_train_sar": 11800},
    {"id": "JF-03", "name_en": "Finance, Governance & Audit", "name_ar": "المالية والحوكمة والتدقيق", "weight": 0.12, "saudi_bias": 0.06, "avg_train_sar": 9500},
    {"id": "JF-04", "name_en": "Procurement & Supply Chain", "name_ar": "المشتريات وسلاسل الإمداد", "weight": 0.14, "saudi_bias": 0.02, "avg_train_sar": 8600},
    {"id": "JF-05", "name_en": "HR & Capability Development", "name_ar": "الموارد البشرية وتطوير القدرات", "weight": 0.10, "saudi_bias": 0.12, "avg_train_sar": 8200},
    {"id": "JF-06", "name_en": "Customer & Stakeholder Services", "name_ar": "خدمات العملاء وأصحاب المصلحة", "weight": 0.16, "saudi_bias": 0.04, "avg_train_sar": 6400},
]


def nitaqat_band(pct: float) -> str:
    if pct >= 75.0:
        return "Platinum"
    if pct >= 68.0:
        return "High Green"
    if pct >= 60.0:
        return "Mid Green"
    return "Low Green"


def main() -> None:
    rng = random.Random(SEED)
    fam_weights = [f["weight"] for f in FAMILIES]

    reg_stats = {
        r["id"]: {
            "id": r["id"],
            "name_en": r["name_en"],
            "name_ar": r["name_ar"],
            "headcount": 0,
            "saudiCount": 0,
            "retire12m": 0,
            "retire24m": 0,
            "retire36m": 0,
            "trainingBudgetSar": 0.0,
            "retireWaste12mSar": 0.0,
            "retireWaste24mSar": 0.0,
            "retireWaste36mSar": 0.0,
        }
        for r in REGIONS
    }
    fam_stats = {
        f["id"]: {
            "id": f["id"],
            "name_en": f["name_en"],
            "name_ar": f["name_ar"],
            "headcount": 0,
            "saudiCount": 0,
            "retire36m": 0,
            "trainingBudgetSar": 0.0,
            "retireWaste36mSar": 0.0,
        }
        for f in FAMILIES
    }

    total_hc = 0
    for r in REGIONS:
        for _ in range(r["hc"]):
            fam = rng.choices(FAMILIES, weights=fam_weights, k=1)[0]
            p_saudi = max(0.35, min(0.92, r["saudi_rate"] + fam["saudi_bias"]))
            is_saudi = rng.random() < p_saudi

            # Determine retirement horizon bucket (12m, 24m, 36m, or >36m)
            ret_roll = rng.random()
            ret_bucket = 0
            if ret_roll < r["retire_rate"] * 0.35:
                ret_bucket = 12
            elif ret_roll < r["retire_rate"] * 0.72:
                ret_bucket = 24
            elif ret_roll < r["retire_rate"] * 1.15:
                ret_bucket = 36

            train_sar = fam["avg_train_sar"] * rng.uniform(0.75, 1.35)
            # Senior/retiring employees often receive expensive 18-36m specialized certs if ungated
            if ret_bucket > 0:
                train_sar *= 1.45

            total_hc += 1
            rs = reg_stats[r["id"]]
            fs = fam_stats[fam["id"]]
            rs["headcount"] += 1
            fs["headcount"] += 1
            if is_saudi:
                rs["saudiCount"] += 1
                fs["saudiCount"] += 1

            rs["trainingBudgetSar"] += train_sar
            fs["trainingBudgetSar"] += train_sar

            if ret_bucket == 12:
                rs["retire12m"] += 1
                rs["retire24m"] += 1
                rs["retire36m"] += 1
                fs["retire36m"] += 1
                rs["retireWaste12mSar"] += train_sar * 0.90
                rs["retireWaste24mSar"] += train_sar * 0.90
                rs["retireWaste36mSar"] += train_sar * 0.90
                fs["retireWaste36mSar"] += train_sar * 0.90
            elif ret_bucket == 24:
                rs["retire24m"] += 1
                rs["retire36m"] += 1
                fs["retire36m"] += 1
                rs["retireWaste24mSar"] += train_sar * 0.78
                rs["retireWaste36mSar"] += train_sar * 0.78
                fs["retireWaste36mSar"] += train_sar * 0.78
            elif ret_bucket == 36:
                rs["retire36m"] += 1
                fs["retire36m"] += 1
                rs["retireWaste36mSar"] += train_sar * 0.65
                fs["retireWaste36mSar"] += train_sar * 0.65

    # Generate 250 Branch/Unit Manager + Deputy pairs across 4 training waves (1..4)
    # ~38% intentionally conflict in baseline (same wave)
    pairs = []
    for idx in range(1, 251):
        reg = REGIONS[(idx - 1) % len(REGIONS)]
        mgr_w = rng.randint(1, 4)
        if rng.random() < 0.38:
            dep_w = mgr_w
        else:
            dep_w = rng.choice([w for w in (1, 2, 3, 4) if w != mgr_w])
        pairs.append({
            "unitId": f"UNIT-{idx:03d}",
            "regionId": reg["id"],
            "region_en": reg["name_en"],
            "region_ar": reg["name_ar"],
            "baselineMgrWave": mgr_w,
            "baselineDepWave": dep_w,
            "hasBaselineConflict": mgr_w == dep_w,
        })

    reg_list = []
    for r in REGIONS:
        rs = reg_stats[r["id"]]
        spct = round((rs["saudiCount"] / rs["headcount"]) * 100, 1)
        hires_plat = max(0, int((0.75 * rs["headcount"] - rs["saudiCount"]) / 0.25 + 0.999))
        reg_list.append({
            "id": rs["id"],
            "name_en": rs["name_en"],
            "name_ar": rs["name_ar"],
            "headcount": rs["headcount"],
            "saudiCount": rs["saudiCount"],
            "saudiPct": spct,
            "nitaqatBand": nitaqat_band(spct),
            "hiresForPlatinum": hires_plat,
            "retire12m": rs["retire12m"],
            "retire24m": rs["retire24m"],
            "retire36m": rs["retire36m"],
            "trainingBudgetM": round(rs["trainingBudgetSar"] / 1e6, 2),
            "retireWaste12mM": round(rs["retireWaste12mSar"] / 1e6, 2),
            "retireWaste24mM": round(rs["retireWaste24mSar"] / 1e6, 2),
            "retireWaste36mM": round(rs["retireWaste36mSar"] / 1e6, 2),
        })

    fam_list = []
    for f in FAMILIES:
        fs = fam_stats[f["id"]]
        spct = round((fs["saudiCount"] / fs["headcount"]) * 100, 1)
        fam_list.append({
            "id": fs["id"],
            "name_en": fs["name_en"],
            "name_ar": fs["name_ar"],
            "headcount": fs["headcount"],
            "saudiCount": fs["saudiCount"],
            "saudiPct": spct,
            "nitaqatBand": nitaqat_band(spct),
            "retire36m": fs["retire36m"],
            "trainingBudgetM": round(fs["trainingBudgetSar"] / 1e6, 2),
            "retireWaste36mM": round(fs["retireWaste36mSar"] / 1e6, 2),
        })

    dataset = {
        "meta": {
            "title_en": "KSA Workforce Planning, HR Ops & Training ROI Analytics",
            "title_ar": "تخطيط القوى العاملة والعمليات البشرية وعائد التدريب",
            "subtitle_en": "5,000-Employee Nitaqat Saudization Tracker, 3-Year Retirement Cliff & Conflict-Free Training Placement",
            "subtitle_ar": "متابعة السعودة ونطاقات لـ 5,000 موظف استرشادي، وتنبؤ التقاعد، والجدولة التدريبية بلا تعارض قيادي",
            "disclaimer_en": "Illustrative / Synthetic KSA Dataset generated deterministically (seed 203003, 5,000 synthetic employees & 250 leadership units). No confidential or real organization HR records are used.",
            "disclaimer_ar": "بيانات محاكاة استرشادية (Illustrative / Synthetic KSA Dataset) مولّدة حتمياً (5,000 موظف افتراضي و250 وحدة قيادية)، ولا تمثل سجلات فعلية لأي جهة.",
            "seed": SEED,
            "asOfDate": "2026-12-13",
            "totalEmployees": total_hc,
            "totalLeadershipUnits": len(pairs),
            "conflictCostSar": 48000,
            "author": {
                "name_en": "Abdulaziz Auqab Alharbi",
                "name_ar": "عبدالعزيز عقاب الحربي",
                "role_en": "Business Administration Graduate · KSA Operations, PMO & Analytics",
                "role_ar": "بكالوريوس إدارة أعمال · العمليات ومكتب إدارة المشاريع والتحليلات",
                "email": "abdulaziz.au.alharbi@gmail.com",
                "phone": "+966 54 527 2673",
                "portfolio": "https://abdulaziz-auqab.github.io/project/",
            },
        },
        "regions": reg_list,
        "families": fam_list,
        "unitPairs": pairs,
    }

    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(json.dumps(dataset, ensure_ascii=False, indent=2), encoding="utf-8")
    OUT_JS.parent.mkdir(parents=True, exist_ok=True)
    OUT_JS.write_text(
        "// Auto-generated from scripts/generate_workforce_data.py (seed 203003)\n"
        f"window.WORKFORCE_DATA = {json.dumps(dataset, ensure_ascii=False, indent=2)};\n",
        encoding="utf-8",
    )
    tot_saudi = sum(r["saudiCount"] for r in reg_list)
    tot_ret36 = sum(r["retire36m"] for r in reg_list)
    tot_bud = round(sum(r["trainingBudgetM"] for r in reg_list), 2)
    tot_waste = round(sum(r["retireWaste36mM"] for r in reg_list), 2)
    conflicts = sum(1 for p in pairs if p["hasBaselineConflict"])
    print(f"Generated {total_hc} employees ({tot_saudi} Saudi = {round(tot_saudi/total_hc*100,1)}%), Retire36m={tot_ret36}, TrainBud={tot_bud}M, RetireWaste36m={tot_waste}M, BaselineConflicts={conflicts}/250")


if __name__ == "__main__":
    main()
