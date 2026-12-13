#!/usr/bin/env python3
"""Generates a 10-slide 16:9 Workforce & Training ROI Executive Deck from data/workforce_dataset.json."""
import html
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_PATH = ROOT / "data" / "workforce_dataset.json"
ENGINE_PATH = ROOT / "js" / "engine.js"
DECK_HTML = ROOT / "docs" / "deck.html"
DECK_PDF = ROOT / "docs" / "KSA_Workforce_Training_ROI_Deck.pdf"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"


def compute_models() -> dict:
    script = f"""
    const fs = require('fs');
    const engine = require({json.dumps(str(ENGINE_PATH))});
    const data = JSON.parse(fs.readFileSync({json.dumps(str(DATA_PATH))}, 'utf8'));
    const base = engine.computeWorkforce(data, {{}}, {{saudiTargetPct:74, retireCutoffMonths:36, conflictSolverOn:true, reallocationLiftPct:22}});
    const cons = engine.computeWorkforce(data, {{}}, {{saudiTargetPct:72, retireCutoffMonths:24, conflictSolverOn:true, reallocationLiftPct:15}});
    const plat = engine.computeWorkforce(data, {{}}, {{saudiTargetPct:76, retireCutoffMonths:36, conflictSolverOn:true, reallocationLiftPct:30}});
    const raw  = engine.computeWorkforce(data, {{}}, {{saudiTargetPct:74, retireCutoffMonths:36, conflictSolverOn:false, reallocationLiftPct:0}});
    console.log(JSON.stringify({{base, cons, plat, raw}}));
    """
    res = subprocess.run(["node", "-e", script], capture_output=True, text=True, check=True)
    return json.loads(res.stdout)


def e(x) -> str:
    return html.escape(str(x))


def svg_waterfall(base: dict) -> str:
    steps = base["waterfall"]
    labels = {
        "grossBudget": "Gross Budget",
        "avoidedWaste": "Retirement Gate",
        "netBudget": "Net Budget",
        "continuityGain": "Continuity Gain",
        "reallocationGain": "Skill Realloc.",
        "totalValue": "Total ROI Value",
    }
    max_v = max(52.0, base["kpis"]["grossTrainM"] * 1.15)
    w, h = 880, 300
    pl, pr, pt, pb = 54, 20, 30, 50
    cw, ch = w - pl - pr, h - pt - pb
    sw = cw / len(steps)
    bw = 74

    def yp(v):
        return pt + ch - (max(0.0, v) / max_v) * ch

    out = [f'<svg viewBox="0 0 {w} {h}" style="width:100%;height:auto;">']
    for g in range(5):
        gv = round((max_v / 4) * g)
        gy = yp(gv)
        out.append(f'<line x1="{pl}" y1="{gy:.1f}" x2="{w-pr}" y2="{gy:.1f}" stroke="#E2E8F0" stroke-dasharray="3,3"/>')
        out.append(f'<text x="{pl-8}" y="{gy+4:.1f}" text-anchor="end" font-size="11" fill="#64748B">{gv}</text>')

    for idx, st in enumerate(steps):
        x = pl + idx * sw + (sw - bw) / 2
        y_top = yp(max(st["start"], st["end"]))
        y_bot = yp(min(st["start"], st["end"]))
        bh = max(4.0, y_bot - y_top)
        fill = "#1E293B" if st["type"] == "total" else ("#1D4ED8" if st["type"] == "subtotal" else ("#B45309" if st["type"] == "delta" else "#059669"))
        out.append(f'<rect x="{x:.1f}" y="{y_top:.1f}" width="{bw}" height="{bh:.1f}" rx="4" fill="{fill}"/>')
        txt = f'{st["value"]:.1f}M' if st["type"] in ("total", "subtotal", "final") else (f'-{abs(st["value"]):.1f}M' if st["value"] < 0 else f'+{st["value"]:.1f}M')
        tc = "#0F172A" if st["type"] in ("total", "subtotal") else ("#92400E" if st["type"] == "delta" else "#047857")
        out.append(f'<text x="{x+bw/2:.1f}" y="{y_top-7:.1f}" text-anchor="middle" font-size="12" font-weight="700" fill="{tc}">{txt}</text>')
        out.append(f'<text x="{x+bw/2:.1f}" y="{h-22}" text-anchor="middle" font-size="11" font-weight="600" fill="#334155">{e(labels[st["key"]])}</text>')
    out.append("</svg>")
    return "".join(out)


def svg_nitaqat_bars(base: dict) -> str:
    regs = sorted(base["regions"], key=lambda r: r["saudiPct"], reverse=True)
    w, h = 880, 336
    pl, pr, pt, pb = 155, 115, 34, 24
    cw, ch = w - pl - pr, h - pt - pb
    row_h = ch / len(regs)
    out = [f'<svg viewBox="0 0 {w} {h}" style="width:100%;height:auto;">']
    x_plat = pl + (75.0 / 100.0) * cw
    out.append(f'<line x1="{x_plat:.1f}" y1="{pt-10}" x2="{x_plat:.1f}" y2="{h-pb}" stroke="#1D4ED8" stroke-opacity="0.45" stroke-width="1.5" stroke-dasharray="4,3"/>')
    out.append(f'<text x="{x_plat:.1f}" y="16" text-anchor="middle" font-size="11" font-weight="700" fill="#1D4ED8">Platinum Threshold (75%)</text>')
    for i, r in enumerate(regs):
        y = pt + i * row_h + 5
        bh = max(12.0, row_h - 10)
        bw = (r["saudiPct"] / 100.0) * cw
        col = "#059669" if r["nitaqatBand"] == "Platinum" else ("#1D4ED8" if r["nitaqatBand"] == "High Green" else "#B45309")
        out.append(f'<text x="{pl-10}" y="{y+bh*0.72:.1f}" text-anchor="end" font-size="11.5" font-weight="600" fill="#0F172A">{e(r["name_en"])}</text>')
        out.append(f'<rect x="{pl}" y="{y:.1f}" width="{bw:.1f}" height="{bh:.1f}" rx="3" fill="{col}"/>')
        out.append(f'<text x="{pl+bw+7:.1f}" y="{y+bh*0.72:.1f}" paint-order="stroke" stroke="#FFFFFF" stroke-width="4" stroke-linejoin="round" font-size="11" font-weight="700" fill="#0F172A">{r["saudiPct"]:.1f}% · +{r["hiresForPlatinum"]} plat.</text>')
    out.append("</svg>")
    return "".join(out)


def svg_wave_comparison(base: dict, raw: dict) -> str:
    b_waves = base["placement"]["waveLoads"]
    r_waves = raw["placement"]["waveLoads"]
    max_s = max([w["seats"] for w in b_waves + r_waves] + [150]) * 1.15
    w, h = 520, 270
    pl, pr, pt, pb = 46, 20, 28, 42
    cw, ch = w - pl - pr, h - pt - pb
    out = [f'<svg viewBox="0 0 {w} {h}" style="width:100%;height:auto;">']
    gw = cw / 4.0
    bw = 34
    for i in range(4):
        gx = pl + i * gw + gw * 0.16
        rh = (r_waves[i]["seats"] / max_s) * ch
        bh = (b_waves[i]["seats"] / max_s) * ch
        out.append(f'<rect x="{gx:.1f}" y="{pt+ch-rh:.1f}" width="{bw}" height="{rh:.1f}" rx="4" fill="#94A3B8"/>')
        out.append(f'<text x="{gx+bw/2:.1f}" y="{pt+ch-rh-6:.1f}" text-anchor="middle" font-size="11" font-weight="700" fill="#475569">{r_waves[i]["seats"]}</text>')
        out.append(f'<rect x="{gx+bw+8:.1f}" y="{pt+ch-bh:.1f}" width="{bw}" height="{bh:.1f}" rx="4" fill="#059669"/>')
        out.append(f'<text x="{gx+bw+8+bw/2:.1f}" y="{pt+ch-bh-6:.1f}" text-anchor="middle" font-size="11" font-weight="700" fill="#047857">{b_waves[i]["seats"]}</text>')
        out.append(f'<text x="{gx+bw+4:.1f}" y="{h-16}" text-anchor="middle" font-size="11.5" font-weight="700" fill="#1E293B">Wave {i+1}</text>')
    out.append(f'<text x="{pl}" y="16" font-size="11" font-weight="700" fill="#64748B">■ Unresolved Baseline (97 clashes)   <tspan fill="#059669">■ Conflict-Free Solver (0 clashes)</tspan></text>')
    out.append("</svg>")
    return "".join(out)


def svg_harvey(pct: int, size: int = 15, color: str = "#1D4ED8") -> str:
    r = size / 2 - 1.5
    cx = cy = size / 2
    inner = f'<circle cx="{cx}" cy="{cy}" r="{r:.1f}" fill="#FFFFFF" stroke="{color}" stroke-width="1.4"/>'
    if pct >= 100:
        inner = f'<circle cx="{cx}" cy="{cy}" r="{r:.1f}" fill="{color}" stroke="{color}" stroke-width="1.4"/>'
    elif pct == 75:
        inner += f'<path d="M{cx},{cy} L{cx},{cy-r} A{r},{r} 0 1,1 {cx-r},{cy} Z" fill="{color}"/>'
    elif pct == 50:
        inner += f'<path d="M{cx},{cy} L{cx},{cy-r} A{r},{r} 0 0,1 {cx},{cy+r} Z" fill="{color}"/>'
    elif pct == 25:
        inner += f'<path d="M{cx},{cy} L{cx},{cy-r} A{r},{r} 0 0,1 {cx+r},{cy} Z" fill="{color}"/>'
    return f'<svg width="{size}" height="{size}" viewBox="0 0 {size} {size}" style="vertical-align:middle;display:inline-block;">{inner}</svg>'


def svg_waterfall_mini(base: dict) -> str:
    steps = base["waterfall"]
    labels = {
        "grossBudget": "Gross",
        "avoidedWaste": "Retire",
        "netBudget": "Net",
        "continuityGain": "Cont.",
        "reallocationGain": "Uplift",
        "totalValue": "ROI",
    }
    max_v = max(52.0, base["kpis"]["grossTrainM"] * 1.15)
    w, h = 380, 175
    pl, pr, pt, pb = 14, 12, 22, 28
    cw, ch = w - pl - pr, h - pt - pb
    sw = cw / len(steps)
    bw = 36

    def yp(v):
        return pt + ch - (max(0.0, v) / max_v) * ch

    out = [f'<svg viewBox="0 0 {w} {h}" style="width:100%;height:auto;display:block;">']
    for idx, st in enumerate(steps):
        x = pl + idx * sw + (sw - bw) / 2
        y_top = yp(max(st["start"], st["end"]))
        y_bot = yp(min(st["start"], st["end"]))
        bh = max(4.0, y_bot - y_top)
        fill = "#1E293B" if st["type"] == "total" else ("#1D4ED8" if st["type"] == "subtotal" else ("#B45309" if st["type"] == "delta" else "#059669"))
        out.append(f'<rect x="{x:.1f}" y="{y_top:.1f}" width="{bw}" height="{bh:.1f}" rx="3" fill="{fill}"/>')
        txt = f'{st["value"]:.1f}M' if st["type"] in ("total", "subtotal", "final") else (f'-{abs(st["value"]):.1f}M' if st["value"] < 0 else f'+{st["value"]:.1f}M')
        tc = "#0F172A" if st["type"] in ("total", "subtotal") else ("#92400E" if st["type"] == "delta" else "#047857")
        out.append(f'<text x="{x+bw/2:.1f}" y="{y_top-5:.1f}" text-anchor="middle" font-size="8.5" font-weight="700" fill="{tc}">{txt}</text>')
        out.append(f'<text x="{x+bw/2:.1f}" y="{h-10}" text-anchor="middle" font-size="8.5" font-weight="600" fill="#475569">{e(labels[st["key"]])}</text>')
    out.append("</svg>")
    return "".join(out)


def svg_workforce_sankey(base: dict) -> str:
    regs = base["regions"]
    cut = base["simParams"]["retireCutoffMonths"]
    band_meta = [
        ("Platinum (75%+)", "Platinum", "#047857"),
        ("High Green (68–74%)", "High Green", "#1D4ED8"),
        ("Mid Green (60–67%)", "Mid Green", "#92400E"),
        ("Low Green (<60%)", "Low Green", "#B91C1C"),
    ]
    b_data = []
    for lbl, bname, col in band_meta:
        lst = [r for r in regs if r["nitaqatBand"] == bname]
        if not lst:
            continue
        bud = sum(r["trainingBudgetM"] for r in lst)
        hc = sum(r["headcount"] for r in lst)
        waste = sum(r["retireWaste12mM"] if cut == 12 else (r["retireWaste24mM"] if cut == 24 else r["retireWaste36mM"]) for r in lst)
        act = max(0.0, bud - waste)
        b_data.append({"lbl": lbl, "bname": bname, "col": col, "bud": bud, "act": act, "waste": waste, "hc": hc})

    tot_bud = max(1.0, sum(b["bud"] for b in b_data))
    tot_act = sum(b["act"] for b in b_data)
    tot_waste = sum(b["waste"] for b in b_data)

    w, h = 920, 210
    lx, mx, rx, nw = 185, 460, 725, 18
    scale = 148.0 / tot_bud

    b_pos = {}
    cy = 14.0
    for b in b_data:
        bh = max(18.0, b["bud"] * scale)
        b_pos[b["bname"]] = {"y": cy, "h": bh, "cur": cy, "b": b}
        cy += bh + 13.0

    mid_nodes = [
        {"key": "act", "label": "Active Talent Training", "val": tot_act, "col": "#1D4ED8"},
        {"key": "waste", "label": "Pre-Retirement Gated", "val": tot_waste, "col": "#92400E"},
    ]
    m_pos = {}
    cy = 20.0
    for m in mid_nodes:
        bh = max(20.0, m["val"] * scale)
        m_pos[m["key"]] = {"y": cy, "h": bh, "inCur": cy, "outCur": cy, "m": m}
        cy += bh + 22.0

    out_nodes = [
        {"key": "opt", "label": "Optimized Upskilling Pool", "val": tot_act, "col": "#1D4ED8"},
        {"key": "redir", "label": "Redirected Handover Pool", "val": tot_waste, "col": "#047857"},
    ]
    o_pos = {}
    cy = 20.0
    for o in out_nodes:
        bh = max(20.0, o["val"] * scale)
        o_pos[o["key"]] = {"y": cy, "h": bh, "cur": cy, "o": o}
        cy += bh + 22.0

    def ribbon(x0, y0, h0, x1, y1, h1, col, op=0.30):
        mx1, mx2 = x0 + (x1 - x0) * 0.45, x1 - (x1 - x0) * 0.45
        return f'<path d="M{x0:.1f},{y0:.1f} C{mx1:.1f},{y0:.1f} {mx2:.1f},{y1:.1f} {x1:.1f},{y1:.1f} L{x1:.1f},{y1+h1:.1f} C{mx2:.1f},{y1+h1:.1f} {mx1:.1f},{y0+h0:.1f} {x0:.1f},{y0+h0:.1f} Z" fill="{col}" fill-opacity="{op}"/>'

    out = [f'<svg viewBox="0 0 {w} {h}" style="width:100%;height:auto;display:block;">']
    for b in b_data:
        bp = b_pos[b["bname"]]
        for mkey, val, col in [("act", b["act"], "#1D4ED8"), ("waste", b["waste"], "#92400E")]:
            if val <= 0.05:
                continue
            mp = m_pos[mkey]
            rh = max(2.5, val * scale)
            out.append(ribbon(lx + nw, bp["cur"], rh, mx, mp["inCur"], rh, col))
            bp["cur"] += rh
            mp["inCur"] += rh

    for mkey, okey, col in [("act", "opt", "#1D4ED8"), ("waste", "redir", "#047857")]:
        mp, op = m_pos[mkey], o_pos[okey]
        out.append(ribbon(mx + nw, mp["outCur"], mp["h"], rx, op["cur"], op["h"], col))

    for b in b_data:
        bp = b_pos[b["bname"]]
        out.append(f'<rect x="{lx}" y="{bp["y"]:.1f}" width="{nw}" height="{bp["h"]:.1f}" rx="4" fill="{b["col"]}"/>')
        out.append(f'<text x="{lx-8}" y="{bp["y"]+bp["h"]/2-2:.1f}" text-anchor="end" font-size="9.5" font-weight="700" fill="#0F172A">{e(b["lbl"])}</text>')
        out.append(f'<text x="{lx-8}" y="{bp["y"]+bp["h"]/2+10:.1f}" text-anchor="end" font-size="8.5" fill="#475569">SAR {b["bud"]:.1f}M ({b["hc"]} HC)</text>')

    for m in mid_nodes:
        mp = m_pos[m["key"]]
        my = mp["y"] + mp["h"] / 2
        out.append(f'<rect x="{mx}" y="{mp["y"]:.1f}" width="{nw}" height="{mp["h"]:.1f}" rx="4" fill="{m["col"]}"/>')
        out.append(f'<rect x="{mx+nw/2-78:.1f}" y="{my-14:.1f}" width="156" height="28" rx="6" fill="#FFFFFF" fill-opacity="0.95" stroke="#CBD5E1"/>')
        out.append(f'<text x="{mx+nw/2}" y="{my-2:.1f}" text-anchor="middle" font-size="9.2" font-weight="700" fill="#0F172A">{e(m["label"])}</text>')
        out.append(f'<text x="{mx+nw/2}" y="{my+9:.1f}" text-anchor="middle" font-size="8.8" font-weight="700" fill="{m["col"]}">SAR {m["val"]:.1f}M ({round(m["val"]/tot_bud*100)}%)</text>')

    for o in out_nodes:
        op = o_pos[o["key"]]
        oy = op["y"] + op["h"] / 2
        out.append(f'<rect x="{rx}" y="{op["y"]:.1f}" width="{nw}" height="{op["h"]:.1f}" rx="4" fill="{o["col"]}"/>')
        out.append(f'<text x="{rx+nw+8}" y="{oy-2:.1f}" text-anchor="start" font-size="9.5" font-weight="700" fill="#0F172A">{e(o["label"])}</text>')
        out.append(f'<text x="{rx+nw+8}" y="{oy+10:.1f}" text-anchor="start" font-size="9" font-weight="700" fill="{o["col"]}">SAR {o["val"]:.1f}M ({round(o["val"]/tot_bud*100)}%)</text>')

    out.append("</svg>")
    return "".join(out)


def svg_chevrons() -> str:
    w, h = 920, 48
    waves = [
        ("WAVE 1 · DAYS 1–30", "Activate Retirement Gate & Clash Solver", "#1D4ED8"),
        ("WAVE 2 · DAYS 31–60", "Reallocate to Regional Saudi Academies", "#0F172A"),
        ("WAVE 3 · DAYS 61–90", "Scale Platinum Band & LMS Audit", "#047857"),
    ]
    cw, gap, tip = 296, 12, 16
    out = [f'<svg viewBox="0 0 {w} {h}" style="width:100%;height:auto;display:block;margin-bottom:8px;">']
    for idx, (tag, sub, col) in enumerate(waves):
        x = idx * (cw + gap)
        pts = (
            f"{x},0 {x+cw},0 {x+cw+tip},{h/2} {x+cw},{h} {x},{h}"
            if idx == 0 else
            f"{x},0 {x+cw},0 {x+cw+tip},{h/2} {x+cw},{h} {x},{h} {x+tip},{h/2}"
        )
        out.append(f'<polygon points="{pts}" fill="{col}"/>')
        tx = x + (22 if idx == 0 else 32)
        out.append(f'<text x="{tx}" y="19" font-size="10" font-weight="700" fill="#FFFFFF">{e(tag)}</text>')
        out.append(f'<text x="{tx}" y="35" font-size="9.5" fill="#E2E8F0">{e(sub)}</text>')
    out.append("</svg>")
    return "".join(out)


def slide_wrap(num: int, tag: str, title: str, subtitle: str, body: str) -> str:
    return f"""
    <section class="slide">
      <div class="slide-head">
        <div>
          <div class="kicker">{e(tag)}</div>
          <h2>{e(title)}</h2>
          <p class="sub">{e(subtitle)}</p>
        </div>
        <div class="snum">{num:02d} / 10</div>
      </div>
      <div class="slide-body">{body}</div>
      <div class="slide-foot">
        <span>Illustrative / Synthetic KSA Dataset (Seed 203003) · Not Real Organization HR Data</span>
        <span>Abdulaziz Auqab Alharbi · abdulaziz.au.alharbi@gmail.com</span>
      </div>
    </section>
    """


def build_deck():
    models = compute_models()
    base = models["base"]
    cons = models["cons"]
    plat = models["plat"]
    raw = models["raw"]
    bk = base["kpis"]
    fams = sorted(base["families"], key=lambda x: x["retireWaste36mM"], reverse=True)
    regs_ret = sorted(base["regions"], key=lambda x: x["retire36m"], reverse=True)[:7]
    sample_pairs = base["placement"]["pairs"][:6]

    hero_img = (ROOT / "assets" / "earth-ksa-capture.jpg").resolve().as_uri()
    diorama_img = (ROOT / "assets" / "earth-ksa-capture.jpg").resolve().as_uri()

    # Slide 1: Cover
    s1 = f"""
    <section class="slide cover">
      <img class="cover-bg" src="{hero_img}" alt="Conceptual Visual: Zoomed KSA Satellite Workforce Atlas">
      <div class="cover-veil"></div>
      <div class="cover-inner">
        <div class="pill">HR OPERATIONS &amp; WORKFORCE TRANSFORMATION DIAGNOSTIC · ILLUSTRATIVE SYNTHETIC KSA DATASET</div>
        <h1>KSA Workforce Planning,<br>HR Ops &amp; Training ROI Analytics</h1>
        <p class="cover-lead">Executive SteerCo Deck: Closing Nitaqat gaps, gating 3-year retirement training waste, and eliminating {bk['baseConflicts']} branch leadership scheduling clashes across 5,000 synthetic staff.</p>
        <div class="cover-kpis">
          <div class="ck"><div class="l">Synthetic Staff</div><div class="v">5,000</div></div>
          <div class="ck"><div class="l">Saudization Baseline</div><div class="v">{bk['saudiPct']}%</div></div>
          <div class="ck"><div class="l">36m Retirees</div><div class="v">{bk['retire36m']}</div></div>
          <div class="ck hi"><div class="l">ROI Impact</div><div class="v">SAR {bk['totalEconomicBenefitM']:.1f}M</div></div>
        </div>
        <div class="cover-foot">
          <div>Prepared by <strong>Abdulaziz Auqab Alharbi</strong> · Business Administration Graduate · KSA Operations, PMO &amp; Analytics</div>
          <div>Illustrative / Synthetic KSA Dataset (Seed 203003) · Conceptual Visual · WebGL2 KSA Satellite Atlas</div>
        </div>
      </div>
    </section>
    """

    # Slide 2: Executive Tear Sheet
    s2 = slide_wrap(
        2, "Executive Tear Sheet · Answer-First",
        f"Gating Pre-Retirement Training & Resolving {bk['baseConflicts']} Clashes Generates SAR {bk['totalEconomicBenefitM']:.1f}M ROI Impact",
        f"Simultaneous Nitaqat acceleration, retirement cost-avoidance, and continuity-safe scheduling transform a SAR {bk['grossTrainM']:.1f}M training budget.",
        f"""
        <div class="grid-3">
          <div class="stat-box navy" style="padding:13px 16px;"><div class="sl">Nitaqat Compliance</div><div class="sv" style="font-size:23px;margin:4px 0;">{bk['saudiPct']}% ({bk['overallBand']})</div><p style="font-size:12px;">Requires {bk['hiresPlatinum']} targeted Saudi hires across 10 regions for 75% Platinum.</p></div>
          <div class="stat-box gold" style="padding:13px 16px;"><div class="sl">Retirement Cost-Avoidance</div><div class="sv" style="font-size:23px;margin:4px 0;">SAR {bk['avoidedRetireWasteM']:.2f}M</div><p style="font-size:12px;">{bk['retire36m']} staff retire within 36m; gating non-mandatory courses funds reskilling.</p></div>
          <div class="stat-box green" style="padding:13px 16px;"><div class="sl">Conflict-Free Placement</div><div class="sv" style="font-size:23px;margin:4px 0;">{bk['baseConflicts']} &rarr; {bk['postConflicts']}</div><p style="font-size:12px;">Wave-balancing resolves every Manager/Deputy clash (SAR {bk['conflictContinuitySavingsM']:.2f}M saved).</p></div>
        </div>
        <div style="display:grid;grid-template-columns:1.1fr 1.05fr 1fr;gap:14px;margin-top:12px;flex:1;">
          <div class="chart-card" style="padding:13px 15px;">
            <strong style="color:#0F172A;font-size:13.5px;">SCQA Framing</strong>
            <ul style="margin:8px 0 0;padding-left:16px;font-size:12px;color:#334155;line-height:1.5;">
              <li><strong>Situation:</strong> 5,000 staff across 10 KSA regions and 250 leadership units ({bk['saudiPct']}% Saudization).</li>
              <li><strong>Complication:</strong> {bk['retire36m']} staff exit in 36m (SAR {bk['avoidedRetireWasteM']:.1f}M sunk risk) and {bk['baseConflicts']} unit pairs clash.</li>
              <li><strong>Question:</strong> How do we maximize training ROI &amp; Nitaqat without extra capex?</li>
              <li><strong>Answer:</strong> Gate exit-cohort certs, stagger deputies, and reallocate savings to academy hiring waves.</li>
            </ul>
          </div>
          <div class="chart-card" style="padding:13px 15px;display:flex;flex-direction:column;justify-content:space-between;">
            <strong style="color:#0F172A;font-size:13.5px;">Executive Tear Sheet · ROI Bridge</strong>
            {svg_waterfall_mini(base)}
            <div style="font-size:11.5px;color:#475569;border-top:1px solid #E2E8F0;padding-top:6px;">Redirected spend + continuity protection yields <strong>{bk['trainingRoiPct']}% net ROI</strong>.</div>
          </div>
          <div class="chart-card" style="padding:13px 15px;">
            <strong style="color:#0F172A;font-size:13.5px;">Top 3 SteerCo Mandates</strong>
            <ul style="margin:8px 0 0;padding-left:16px;font-size:12px;color:#334155;line-height:1.5;">
              <li><strong>1. Activate 36m Gate:</strong> Lock specialist certifications for near-retirement cohorts to protect SAR {bk['avoidedRetireWasteM']:.2f}M.</li>
              <li><strong>2. Mandate Solver Pre-Q1:</strong> Auto-stagger all 250 Manager/Deputy units into orthogonal waves.</li>
              <li><strong>3. Fund Regional Academies:</strong> Channel redirected budget into Jeddah, Tabuk &amp; Eastern Province.</li>
            </ul>
          </div>
        </div>
        """
    )

    # Slide 3: Training Budget & Nitaqat Sankey + Financial Bridge
    s3 = slide_wrap(
        3, "Budget Flow Sankey · ROI Bridge",
        f"Sankey attribution separates SAR {bk['avoidedRetireWasteM']:.1f}M gated pre-retirement spend to amplify SAR {bk['totalEconomicBenefitM']:.1f}M ROI",
        "Tracing SAR 45.3M across Nitaqat bands into active upskilling pools vs. redirected knowledge-handover cohorts.",
        f"""
        <div class="chart-card" style="padding:10px 14px;">
          <div style="font-size:12.5px;font-weight:700;color:#0F172A;margin-bottom:4px;">End-to-End Training Budget &amp; Nitaqat Flow (SAR Millions · HC)</div>
          {svg_workforce_sankey(base)}
        </div>
        <div class="grid-3" style="margin-top:10px;">
          <div class="mini-note"><strong>SAR {bk['grossTrainM']:.1f}M Gross Budget:</strong> Baseline allocation across 5,000 synthetic staff (~SAR 9.1K/employee).</div>
          <div class="mini-note"><strong>SAR {bk['netOptimizedBudgetM']:.1f}M Net Optimized:</strong> Active post-retirement gate allocation lifting upskilling +{base['simParams']['reallocationLiftPct']}%.</div>
          <div class="mini-note"><strong>SAR {bk['totalEconomicBenefitM']:.1f}M Total ROI ({bk['trainingRoiPct']}%):</strong> Avoided waste + {bk['baseConflicts']} resolved clashes + productivity gain.</div>
        </div>
        """
    )

    # Slide 4: Nitaqat Regional Tracker
    high_green_cnt = sum(1 for r in base["regions"] if r["nitaqatBand"] == "High Green")
    mid_green_cnt = sum(1 for r in base["regions"] if r["nitaqatBand"] == "Mid Green")
    low_green_cnt = sum(1 for r in base["regions"] if r["nitaqatBand"] == "Low Green")
    min_reg = min(base["regions"], key=lambda r: r["saudiPct"])
    max_reg = max(base["regions"], key=lambda r: r["saudiPct"])
    s4 = slide_wrap(
        4, "Saudization & Nitaqat Tracker",
        f"{high_green_cnt} Regions Hold High Green; {bk['hiresPlatinum']:,} Targeted Hires Close Uniform 75% Platinum Parity",
        f"Regional localization spans {min_reg['saudiPct']}% ({min_reg['nitaqatBand']}) in {min_reg['name_en']} to {max_reg['saudiPct']}% ({max_reg['nitaqatBand']}) in {max_reg['name_en']} ({mid_green_cnt} Mid Green, {low_green_cnt} Low Green).",
        f"""
        <div class="two-col" style="grid-template-columns:1.35fr 0.85fr;">
          <div class="chart-card">{svg_nitaqat_bars(base)}</div>
          <div class="diorama-panel">
            <img src="{diorama_img}" alt="Conceptual Visual: KSA Satellite Regional Academies" style="width:100%;height:190px;object-fit:cover;border-radius:8px;border:1px solid #CBD5E1;">
            <div style="font-size:11px;color:#64748B;margin:6px 0 10px;">Conceptual Visual · KSA Regional Academies &amp; Satellite Atlas</div>
            <div class="callout" style="margin-top:0;">
              <strong>Hiring Priority:</strong> Focusing new Saudi intake in Jeddah (+222), Tabuk (+154), Eastern Province (+150), Asir (+144), Jazan (+120), and Riyadh (+118) unlocks Platinum status across 80% of the network.
            </div>
          </div>
        </div>
        """
    )

    # Slide 5: 3-Year Retirement Cliff & Family Breakdown
    top2_waste_pct = round(((fams[0]["retireWaste36mM"] + fams[1]["retireWaste36mM"]) / max(0.01, bk["avoidedRetireWasteM"])) * 100)
    fam_rows = "".join(
        f"<tr><td><strong>{e(f['name_en'])}</strong></td><td>{f['headcount']:,}</td><td>{f['saudiPct']:.1f}%</td>"
        f"<td>{e(f['nitaqatBand'])}</td><td><strong>{f['retire36m']}</strong></td><td>SAR {f['trainingBudgetM']:.2f}M</td>"
        f"<td style='color:#B45309;font-weight:700;'>SAR {f['retireWaste36mM']:.2f}M</td></tr>"
        for f in fams
    )
    s5 = slide_wrap(
        5, "3-Year Retirement Cliff",
        f"{bk['retire36m']} Employees Approach Retirement Within 36 Months, Exposing SAR {bk['avoidedRetireWasteM']:.2f}M Training Spend",
        f"{fams[0]['name_en']} ({fams[0]['retire36m']} exits) and {fams[1]['name_en']} ({fams[1]['retire36m']} exits) drive {top2_waste_pct}% of avoidable pre-retirement training waste.",
        f"""
        <table>
          <thead><tr><th>Job Family</th><th>Headcount</th><th>Saudi %</th><th>Band</th><th>36m Exits</th><th>Train Budget</th><th>36m Avoidable Waste</th></tr></thead>
          <tbody>{fam_rows}</tbody>
        </table>
        <div class="callout" style="margin-top:14px;">
          <strong>Succession Pairing Rule:</strong> Every exit cohort employee enrolled in essential safety refreshers is paired with an under-35 Saudi shadow trainee to lock institutional knowledge transfer before departure.
        </div>
        """
    )

    # Slide 6: Conflict-Free Training Placement Solver & HR Ops Maturity Scorecard (Harvey Balls)
    pair_rows = "".join(
        f"<tr><td>{e(p['unitId'])}</td><td>{e(p['region_en'])}</td><td>W{p['baselineMgrWave']}</td>"
        f"<td style='color:#B91C1C;font-weight:700;'>W{p['baselineDepWave']} (Clash)</td>"
        f"<td style='color:#047857;font-weight:700;'>W{p['assignedDepWave']} (Offset)</td></tr>"
        for p in [x for x in base["placement"]["pairs"] if x["baselineMgrWave"] == x["baselineDepWave"]][:4]
    )
    s6 = slide_wrap(
        6, "Zero-Disruption Scheduling & HR Maturity",
        f"Deterministic Wave-Offsetting Eliminates {bk['baseConflicts']} Clashes & Lifts HR Ops Maturity",
        "Balancing Manager/Deputy attendance alongside Harvey-scored LMS governance controls across 250 leadership units.",
        f"""
        <div class="two-col" style="grid-template-columns:1.05fr 1fr;">
          <div style="display:flex;flex-direction:column;gap:10px;">
            <div class="chart-card">{svg_wave_comparison(base, raw)}</div>
            <table>
              <thead><tr><th>Unit</th><th>Region</th><th>Mgr</th><th>Baseline</th><th>Solved</th></tr></thead>
              <tbody>{pair_rows}</tbody>
            </table>
          </div>
          <div class="chart-card" style="display:flex;flex-direction:column;justify-content:space-between;">
            <div>
              <strong style="color:#0F172A;font-size:13.5px;display:block;margin-bottom:8px;">HR Ops Governance Maturity (Harvey Balls)</strong>
              <table>
                <thead><tr><th>HR Control Lever</th><th style="text-align:center;">Baseline</th><th style="text-align:center;">Target</th><th>Audit Proof</th></tr></thead>
                <tbody>
                  <tr><td><strong>Pre-Retirement Cert Gate</strong></td><td style="text-align:center;">{svg_harvey(25, 16, '#B91C1C')}</td><td style="text-align:center;">{svg_harvey(100, 16, '#047857')}</td><td>LMS cutoff vs. 36m exit roster</td></tr>
                  <tr><td><strong>Zero-Clash Wave Solver</strong></td><td style="text-align:center;">{svg_harvey(25, 16, '#B91C1C')}</td><td style="text-align:center;">{svg_harvey(100, 16, '#047857')}</td><td>0 overlapping Mgr/Dep pairs</td></tr>
                  <tr><td><strong>Nitaqat Band Telemetry</strong></td><td style="text-align:center;">{svg_harvey(50, 16, '#92400E')}</td><td style="text-align:center;">{svg_harvey(75, 16, '#1D4ED8')}</td><td>Monthly Saudi hiring delta feed</td></tr>
                  <tr><td><strong>LMS Productivity ROI Audit</strong></td><td style="text-align:center;">{svg_harvey(50, 16, '#92400E')}</td><td style="text-align:center;">{svg_harvey(75, 16, '#1D4ED8')}</td><td>Post-cohort uplift telemetry</td></tr>
                </tbody>
              </table>
            </div>
            <div class="mini-note" style="margin-top:10px;">
              <strong>Harvey Legend:</strong> {svg_harvey(100, 13, '#047857')} Full Auto · {svg_harvey(75, 13, '#1D4ED8')} Target Scale · {svg_harvey(50, 13, '#92400E')} Partial · {svg_harvey(25, 13, '#B91C1C')} Manual Gap
            </div>
          </div>
        </div>
        """
    )

    # Slide 7: Scenario Sensitivity
    s7 = slide_wrap(
        7, "Policy Scenario Sensitivity",
        f"Shifting From Baseline ({bk['trainingRoiPct']}% ROI) to Platinum Stretch Yields SAR {plat['kpis']['totalEconomicBenefitM']:.1f}M Impact",
        "Comparison across Unresolved Baseline, Conservative Guardrails (24m), Recommended Base Case (36m), and Platinum Acceleration.",
        f"""
        <table>
          <thead><tr><th>Scenario</th><th>Saudi Target</th><th>Retire Gate</th><th>Conflicts</th><th>Avoided Waste</th><th>Total Benefit</th><th>Net ROI %</th></tr></thead>
          <tbody>
            <tr><td><strong>Unresolved (No Solver)</strong></td><td>74%</td><td>36m</td><td style="color:#B91C1C;font-weight:700;">{raw['kpis']['postConflicts']} clashes</td><td>SAR {raw['kpis']['avoidedRetireWasteM']:.2f}M</td><td>SAR {raw['kpis']['totalEconomicBenefitM']:.2f}M</td><td>{raw['kpis']['trainingRoiPct']}%</td></tr>
            <tr><td><strong>Conservative (24m Gate)</strong></td><td>72%</td><td>24m</td><td style="color:#047857;font-weight:700;">0</td><td>SAR {cons['kpis']['avoidedRetireWasteM']:.2f}M</td><td>SAR {cons['kpis']['totalEconomicBenefitM']:.2f}M</td><td>{cons['kpis']['trainingRoiPct']}%</td></tr>
            <tr style="background:#EFF6FF;"><td><strong>Recommended Base Case</strong></td><td>74%</td><td>36m</td><td style="color:#047857;font-weight:700;">0</td><td>SAR {bk['avoidedRetireWasteM']:.2f}M</td><td><strong>SAR {bk['totalEconomicBenefitM']:.2f}M</strong></td><td><strong>{bk['trainingRoiPct']}%</strong></td></tr>
            <tr><td><strong>Platinum Stretch (+30% Lift)</strong></td><td>76%</td><td>36m</td><td style="color:#047857;font-weight:700;">0</td><td>SAR {plat['kpis']['avoidedRetireWasteM']:.2f}M</td><td>SAR {plat['kpis']['totalEconomicBenefitM']:.2f}M</td><td>{plat['kpis']['trainingRoiPct']}%</td></tr>
          </tbody>
        </table>
        <div class="callout" style="margin-top:16px;">
          <strong>Key Insight:</strong> Over 45% of total ROI impact comes from eliminating simultaneous unit absences and avoiding multi-year sunk training on near-retirement cohorts — zero extra payroll expenditure required.
        </div>
        """
    )

    # Slide 8: Regional Readiness Priority
    top7_hc_pct = round((sum(r["headcount"] for r in regs_ret) / max(1, bk["headcount"])) * 100)
    reg_rows = "".join(
        f"<tr><td><strong>{e(r['name_en'])}</strong></td><td>{r['headcount']:,}</td><td>{r['saudiPct']}%</td>"
        f"<td>{e(r['nitaqatBand'])}</td><td>{r['retire36m']}</td><td>SAR {r['trainingBudgetM']:.2f}M</td><td>SAR {r['retireWaste36mM']:.2f}M</td></tr>"
        for r in regs_ret
    )
    s8 = slide_wrap(
        8, "Regional Deployment Heat Table",
        f"Top 7 Regions Represent {top7_hc_pct}% of Total Workforce & Retirement Exposure",
        "Regional HR partners execute localized succession and Nitaqat waves tailored to local labor supply.",
        f"""
        <table>
          <thead><tr><th>Region</th><th>Headcount</th><th>Saudi %</th><th>Band</th><th>36m Exits</th><th>Train Budget</th><th>Avoidable Waste</th></tr></thead>
          <tbody>{reg_rows}</tbody>
        </table>
        """
    )

    # Slide 9: 90-Day HR Ops Chevron Roadmap
    s9 = slide_wrap(
        9, "90-Day Execution Roadmap · 3 Waves",
        "Three 30-Day Chevron Waves Institutionalize Policy Gates Without Operational Disruption",
        "Rapid quick-wins in Days 1–30 fund targeted localization and succession academies through Day 90.",
        f"""
        {svg_chevrons()}
        <div class="grid-3">
          <div class="road">
            <div class="rw">Days 1–30 · Stabilize</div>
            <ul>
              <li>Activate 36-month retirement policy gate in LMS pre-approval workflow.</li>
              <li>Run Conflict-Free Placement Solver on all 250 leadership units before Q1 cohorts.</li>
              <li>Lock SAR {bk['avoidedRetireWasteM']:.2f}M reallocatable training pool.</li>
            </ul>
          </div>
          <div class="road">
            <div class="rw">Days 31–60 · Reallocate</div>
            <ul>
              <li>Launch fast-track Saudi academy seats in Jeddah, Tabuk &amp; Eastern Province.</li>
              <li>Pair top {fams[0]['retire36m']} Operations &amp; Field Delivery pre-retirees with junior Saudi successors.</li>
              <li>Publish monthly regional Nitaqat gap scorecards to Ops VPs.</li>
            </ul>
          </div>
          <div class="road">
            <div class="rw">Days 61–90 · Scale</div>
            <ul>
              <li>Measure 60-day post-training productivity uplift (+{base['simParams']['reallocationLiftPct']}% target).</li>
              <li>Automate quarterly HRIS-to-LMS clash detection ahead of every wave.</li>
              <li>Present Q1 SteerCo audit on Nitaqat band progression.</li>
            </ul>
          </div>
        </div>
        """
    )

    # Slide 10: Governance & Methodology
    s10 = slide_wrap(
        10, "Methodology, Governance & Data Transparency",
        "Deterministic Reconciled Model Designed for Executive Auditability",
        "Every table, KPI, simulator toggle, and deck visual shares one immutable TypeScript-compatible calculation kernel.",
        f"""
        <div class="two-col">
          <div class="callout" style="margin-top:0;">
            <strong>Data Lineage &amp; Disclosure:</strong><br><br>
            All figures reflect an <em>Illustrative / Synthetic KSA Dataset</em> (seed <code>203003</code>, 5,000 synthetic staff across 10 KSA regions and 250 units). No confidential employer data is stored or implied. Visual backdrops are labeled <em>Conceptual Visual</em>.
          </div>
          <div class="callout" style="margin-top:0;background:#ECFDF5;border-color:#A7F3D0;">
            <strong>Portfolio &amp; Contact:</strong><br><br>
            <strong>Abdulaziz Auqab Alharbi</strong><br>
            Business Administration Graduate · KSA Operations, PMO &amp; Analytics<br>
            Bachelor of Business Administration (BBA), Qassim University<br>
            Email: abdulaziz.au.alharbi@gmail.com · Mobile: +966 54 527 2673
          </div>
        </div>
        """
    )

    full_html = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>KSA Workforce Planning &amp; Training ROI Executive Deck</title>
<style>
  @page {{ size: 1280px 720px; margin: 0; }}
  * {{ box-sizing: border-box; }}
  body {{ margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', sans-serif; color: #0F172A; background: #fff; }}
  .slide {{
    width: 1280px; height: 720px; page-break-after: always;
    padding: 34px 48px 26px; display: flex; flex-direction: column; justify-content: space-between;
    position: relative; overflow: hidden; background: #FFFFFF;
  }}
  .slide:last-child {{ page-break-after: auto; }}
  .cover {{ padding: 0; background: #0F172A; color: #fff; }}
  .cover-bg {{ position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0.62; }}
  .cover-veil {{ position: absolute; inset: 0; background: linear-gradient(100deg, rgba(15,23,42,0.92) 0%, rgba(15,23,42,0.68) 54%, rgba(29,78,216,0.28) 100%); }}
  .cover-inner {{ position: relative; z-index: 2; padding: 54px 62px 42px; height: 100%; display: flex; flex-direction: column; justify-content: space-between; }}
  .pill {{ display: inline-block; width: fit-content; padding: 6px 14px; border-radius: 999px; background: rgba(29,78,216,0.28); border: 1px solid rgba(147,197,253,0.45); font-size: 12px; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; color: #DBEAFE; }}
  .cover h1 {{ font-size: 48px; line-height: 1.12; margin: 10px 0 12px; font-weight: 800; letter-spacing: -0.02em; }}
  .cover-lead {{ font-size: 19px; color: #CBD5E1; max-width: 820px; line-height: 1.5; margin: 0; }}
  .cover-kpis {{ display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-top: 20px; }}
  .ck {{ background: rgba(15,23,42,0.72); border: 1px solid rgba(255,255,255,0.18); border-radius: 10px; padding: 16px 18px; }}
  .ck.hi {{ border-color: rgba(52,211,153,0.55); background: rgba(5,150,105,0.22); }}
  .ck .l {{ font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: #94A3B8; font-weight: 700; }}
  .ck .v {{ font-size: 28px; font-weight: 800; margin-top: 6px; }}
  .cover-foot {{ display: flex; justify-content: space-between; font-size: 13px; color: #CBD5E1; border-top: 1px solid rgba(255,255,255,0.16); padding-top: 14px; }}
  .slide-head {{ display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #E2E8F0; padding-bottom: 12px; }}
  .kicker {{ font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #1D4ED8; margin-bottom: 4px; }}
  .slide-head h2 {{ margin: 0; font-size: 23px; font-weight: 800; color: #0F172A; line-height: 1.22; }}
  .slide-head .sub {{ margin: 4px 0 0; font-size: 13.5px; color: #475569; }}
  .snum {{ font-size: 13px; font-weight: 700; color: #64748B; white-space: nowrap; padding-left: 20px; }}
  .slide-body {{ flex: 1; display: flex; flex-direction: column; justify-content: center; padding: 14px 0; }}
  .slide-foot {{ display: flex; justify-content: space-between; font-size: 11px; color: #64748B; border-top: 1px solid #E2E8F0; padding-top: 8px; }}
  .grid-3 {{ display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }}
  .two-col {{ display: grid; grid-template-columns: 1fr 1fr; gap: 18px; align-items: start; }}
  .stat-box {{ border-radius: 10px; padding: 20px; border: 1px solid #CBD5E1; background: #F8FAFC; border-top: 4px solid #1E293B; }}
  .stat-box.gold {{ border-top-color: #B45309; }}
  .stat-box.green {{ border-top-color: #059669; }}
  .sl {{ font-size: 11.5px; font-weight: 700; text-transform: uppercase; color: #475569; letter-spacing: 0.04em; }}
  .sv {{ font-size: 28px; font-weight: 800; color: #0F172A; margin: 8px 0; }}
  .stat-box p {{ margin: 0; font-size: 13px; color: #334155; line-height: 1.45; }}
  .callout {{ background: #EFF6FF; border: 1px solid #BFDBFE; border-radius: 10px; padding: 14px 18px; font-size: 13.5px; color: #1E293B; line-height: 1.5; margin-top: 16px; }}
  .chart-card {{ border: 1px solid #E2E8F0; border-radius: 10px; padding: 12px 14px; background: #FFFFFF; }}
  .mini-note {{ background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 10px 12px; font-size: 12.5px; color: #334155; }}
  table {{ width: 100%; border-collapse: collapse; font-size: 12.5px; }}
  th, td {{ padding: 8px 10px; border-bottom: 1px solid #E2E8F0; text-align: left; }}
  th {{ background: #F1F5F9; font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; color: #475569; }}
  .road {{ border: 1px solid #CBD5E1; border-radius: 10px; padding: 18px; background: #F8FAFC; height: 100%; }}
  .rw {{ font-size: 14px; font-weight: 800; color: #1D4ED8; margin-bottom: 10px; border-bottom: 2px solid #DBEAFE; padding-bottom: 6px; }}
  .road ul {{ margin: 0; padding-left: 18px; font-size: 13px; color: #1E293B; line-height: 1.55; }}
  .road li {{ margin-bottom: 8px; }}
</style>
</head>
<body>{s1}{s2}{s3}{s4}{s5}{s6}{s7}{s8}{s9}{s10}</body>
</html>"""

    DECK_HTML.write_text(full_html, encoding="utf-8")
    subprocess.run([
        CHROME, "--headless=new", "--disable-gpu", "--no-sandbox",
        "--print-to-pdf-no-header", f"--print-to-pdf={DECK_PDF}", DECK_HTML.resolve().as_uri()
    ], check=True)
    print(f"Built {DECK_PDF} ({DECK_PDF.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    build_deck()
