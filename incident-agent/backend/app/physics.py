"""Physics calculation engine (compute authority for the backend).

Mirrors the TypeScript engine in the frontend but lives server-side so stored
case calculations and the AI agent's grounding all come from one authoritative
source. Every calculator returns a fully-traceable result: objective, inputs,
assumptions, formula, step-by-step working, result, uncertainty and
interpretation.

SI units throughout unless a field says otherwise.
"""

from __future__ import annotations

import math
from typing import Any, Callable

G = 9.81  # gravitational acceleration, m/s^2


def _sig(n: float, digits: int = 4) -> str:
    if n is None or not math.isfinite(n):
        return "—"
    if n == 0:
        return "0"
    a = abs(n)
    if a >= 1e5 or a < 1e-3:
        return f"{n:.2e}"
    return f"{float(f'{n:.{digits}g}'):g}"


Result = dict[str, Any]


# --------------------------------------------------------------------------- #
# calculators
# --------------------------------------------------------------------------- #

def dropped_object(v: dict[str, float]) -> Result:
    height, mass, stop = v["height"], v["mass"], v.get("stopDist", 0)
    impact_v = math.sqrt(2 * G * height)
    fall_t = math.sqrt(2 * height / G)
    ke = 0.5 * mass * impact_v ** 2
    momentum = mass * impact_v
    has_stop = stop and stop > 0
    force = ke / stop if has_stop else float("nan")
    decel = impact_v ** 2 / (2 * stop) if has_stop else float("nan")

    n = 40
    points = []
    for i in range(n + 1):
        t = fall_t * i / n
        y = max(height - 0.5 * G * t * t, 0)
        points.append([0, y, 0])

    steps = [
        {"label": "Impact velocity", "expression": f"√(2·{G}·{height})", "value": f"{_sig(impact_v)} m/s"},
        {"label": "Fall time", "expression": f"√(2·{height}/{G})", "value": f"{_sig(fall_t)} s"},
        {"label": "Kinetic energy", "expression": f"½·{mass}·{_sig(impact_v)}²", "value": f"{_sig(ke)} J"},
        {"label": "Momentum", "expression": f"{mass}·{_sig(impact_v)}", "value": f"{_sig(momentum)} kg·m/s"},
    ]
    if has_stop:
        steps += [
            {"label": "Average impact force", "expression": f"{_sig(ke)}/{stop}", "value": f"{_sig(force)} N ({_sig(force/1000)} kN)"},
            {"label": "Average deceleration", "expression": f"{_sig(impact_v)}²/(2·{stop})", "value": f"{_sig(decel)} m/s² ({_sig(decel/G)} g)"},
        ]
    result = [
        {"label": "Impact velocity", "symbol": "v", "value": _sig(impact_v), "unit": "m/s"},
        {"label": "Kinetic energy at impact", "symbol": "KE", "value": _sig(ke), "unit": "J"},
    ]
    if has_stop:
        result.append({"label": "Average impact force", "symbol": "F", "value": _sig(force / 1000), "unit": "kN"})

    return {
        "objective": "Estimate impact velocity, kinetic energy and (if a stopping distance is given) average impact force of a freely-fallen object.",
        "inputs": [
            {"label": "Drop height", "symbol": "h", "value": height, "unit": "m"},
            {"label": "Mass", "symbol": "m", "value": mass, "unit": "kg"},
            {"label": "Stopping / crush distance", "symbol": "d", "value": stop if has_stop else "not given", "unit": "m"},
        ],
        "assumptions": [
            "Free fall — air resistance neglected (conservative for dense/compact objects).",
            "Released from rest (initial velocity = 0).",
            "Constant g = 9.81 m/s².",
            "Average impact force from work–energy: all KE absorbed over the stopping distance." if has_stop else "No stopping distance supplied, so impact force is not estimated.",
        ],
        "formula": ["v = √(2·g·h)", "t = √(2·h/g)", "KE = ½·m·v²", "p = m·v"] + (["F_avg = KE/d", "a = v²/(2·d)"] if has_stop else []),
        "steps": steps,
        "result": result,
        "uncertainty": "Air drag lowers real impact velocity; this is an upper bound. Impact force is highly sensitive to the assumed stopping distance — halving d roughly doubles the force.",
        "interpretation": (
            f"Impact energy {_sig(ke)} J is above the ~40 J human-fatality screening threshold used in dropped-object studies — consistent with a potentially fatal/major-injury event."
            if ke > 40 else
            f"Impact energy {_sig(ke)} J is below the ~40 J serious-injury screening threshold, but PPE, body part struck and object shape change the real consequence."
        ),
        "trajectory": {"label": "Free fall", "points": points, "duration": fall_t},
    }


def projectile(v: dict[str, float]) -> Result:
    speed, ang, h0, mass = v["speed"], v["angleDeg"], v["launchHeight"], v["mass"]
    a = math.radians(ang)
    vx, vy = speed * math.cos(a), speed * math.sin(a)
    t = (vy + math.sqrt(vy * vy + 2 * G * h0)) / G
    rng = vx * t
    apex = h0 + vy * vy / (2 * G)
    v_imp = math.sqrt(vx * vx + (vy - G * t) ** 2)
    ke = 0.5 * mass * v_imp ** 2

    n = 60
    points = []
    for i in range(n + 1):
        tt = t * i / n
        points.append([vx * tt, max(h0 + vy * tt - 0.5 * G * tt * tt, 0), 0])

    return {
        "objective": "Reconstruct the flight of a projected object/fragment: range, apex, time of flight and impact speed.",
        "inputs": [
            {"label": "Launch speed", "symbol": "v₀", "value": speed, "unit": "m/s"},
            {"label": "Launch angle above horizontal", "symbol": "θ", "value": ang, "unit": "°"},
            {"label": "Launch height", "symbol": "h₀", "value": h0, "unit": "m"},
            {"label": "Mass", "symbol": "m", "value": mass, "unit": "kg"},
        ],
        "assumptions": [
            "Drag-free ballistic motion (point mass); over-predicts range for light or high-speed objects.",
            "Flat, level ground at the landing plane.",
            "Constant g = 9.81 m/s².",
        ],
        "formula": ["vₓ=v₀·cosθ, v_y=v₀·sinθ", "t=(v_y+√(v_y²+2·g·h₀))/g", "R=vₓ·t", "H=h₀+v_y²/(2·g)", "v=√(vₓ²+(v_y−g·t)²)"],
        "steps": [
            {"label": "Horizontal velocity", "expression": f"{speed}·cos({ang}°)", "value": f"{_sig(vx)} m/s"},
            {"label": "Vertical velocity", "expression": f"{speed}·sin({ang}°)", "value": f"{_sig(vy)} m/s"},
            {"label": "Time of flight", "expression": "(v_y+√(v_y²+2·g·h₀))/g", "value": f"{_sig(t)} s"},
            {"label": "Range", "expression": f"{_sig(vx)}·{_sig(t)}", "value": f"{_sig(rng)} m"},
            {"label": "Apex height", "expression": f"{h0}+{_sig(vy)}²/(2·{G})", "value": f"{_sig(apex)} m"},
            {"label": "Impact speed", "expression": "√(vₓ²+(v_y−g·t)²)", "value": f"{_sig(v_imp)} m/s"},
            {"label": "Impact kinetic energy", "expression": f"½·{mass}·{_sig(v_imp)}²", "value": f"{_sig(ke)} J"},
        ],
        "result": [
            {"label": "Horizontal range", "symbol": "R", "value": _sig(rng), "unit": "m"},
            {"label": "Apex height", "symbol": "H", "value": _sig(apex), "unit": "m"},
            {"label": "Time of flight", "symbol": "t", "value": _sig(t), "unit": "s"},
            {"label": "Impact speed", "symbol": "v", "value": _sig(v_imp), "unit": "m/s"},
        ],
        "uncertainty": "Neglecting drag is the dominant error; real range can be substantially shorter above ~30 m/s. Treat the landing point as the no-drag envelope and check against measured debris.",
        "interpretation": f"If the object was found ~{_sig(rng)} m from the source, a launch near {ang}° at {speed} m/s is plausible. A large mismatch means the assumed launch is wrong or another mechanism acted.",
        "trajectory": {"label": "Projectile arc", "points": points, "duration": t},
    }


def braking(v: dict[str, float]) -> Result:
    speed_kph, mu, grade_pct, rt = v["speedKph"], v["mu"], v.get("gradePct", 0), v["reactionTime"]
    speed = speed_kph / 3.6
    theta = math.atan(grade_pct / 100)
    a = G * (mu * math.cos(theta) - math.sin(theta))
    brake = speed * speed / (2 * a) if a > 0 else float("nan")
    react = speed * rt
    total = react + (brake if math.isfinite(brake) else 0)
    return {
        "objective": "Estimate reaction, braking and total stopping distance for a vehicle / mobile plant, and back-calculate speed from skid length.",
        "inputs": [
            {"label": "Initial speed", "symbol": "v", "value": speed_kph, "unit": "km/h"},
            {"label": "Friction coefficient", "symbol": "μ", "value": mu, "unit": "—"},
            {"label": "Road grade (+down/−up)", "symbol": "grade", "value": grade_pct, "unit": "%"},
            {"label": "Perception-reaction time", "symbol": "t_r", "value": rt, "unit": "s"},
        ],
        "assumptions": [
            "Locked-wheel / threshold braking with constant μ (ABS, load transfer, fade ignored).",
            "Rigid surface; grade applied as a constant slope.",
            "μ is the biggest driver — use a measured skid test or referenced table.",
        ],
        "formula": ["v=v_kph/3.6", "a=g·(μ·cosθ−sinθ)", "d_b=v²/(2·a)", "d_r=v·t_r", "total=d_r+d_b", "back-calc: v=√(2·a·s)"],
        "steps": [
            {"label": "Speed in m/s", "expression": f"{speed_kph}/3.6", "value": f"{_sig(speed)} m/s"},
            {"label": "Effective deceleration", "expression": f"{G}·(μ·cos−sin)@{grade_pct}%", "value": f"{_sig(a)} m/s² ({_sig(a/G)} g)"},
            {"label": "Reaction distance", "expression": f"{_sig(speed)}·{rt}", "value": f"{_sig(react)} m"},
            {"label": "Braking distance", "expression": f"{_sig(speed)}²/(2·{_sig(a)})", "value": f"{_sig(brake)} m"},
            {"label": "Total stopping distance", "expression": f"{_sig(react)}+{_sig(brake)}", "value": f"{_sig(total)} m"},
        ],
        "result": [
            {"label": "Braking distance", "symbol": "d_b", "value": _sig(brake), "unit": "m"},
            {"label": "Total stopping distance", "symbol": "d", "value": _sig(total), "unit": "m"},
            {"label": "Deceleration", "symbol": "a", "value": _sig(a / G), "unit": "g"},
        ],
        "uncertainty": "A ±0.1 change in μ shifts braking distance by 15–25%. If you measured a skid length, invert (v=√(2·a·s)) to recover speed — usually the more defensible direction.",
        "interpretation": f"From {speed_kph} km/h the vehicle needs ~{_sig(total)} m to stop. A measured stop shorter than {_sig(brake)} m implies lower real speed (or higher μ); longer implies higher speed or degraded braking.",
    }


def sling_tension(v: dict[str, float]) -> Result:
    load, legs, ang = v["load"], v["legs"], v["angleDeg"]
    a = math.radians(ang)
    share = load * G / legs
    tension = share / math.sin(a)
    factor = 1 / math.sin(a)
    res = {
        "objective": "Find the tension in each sling leg for a multi-leg lift so it can be checked against the WLL, and flag unsafe sling angles.",
        "inputs": [
            {"label": "Load mass", "symbol": "m", "value": load, "unit": "kg"},
            {"label": "Number of legs", "symbol": "n", "value": legs, "unit": "—"},
            {"label": "Sling angle from horizontal", "symbol": "β", "value": ang, "unit": "°"},
        ],
        "assumptions": [
            "Load shared EQUALLY — only true for a symmetric load and equal legs. With 4 legs, good practice assumes 3 take the load.",
            "Static lift, no shock amplification.",
            "Angle from horizontal; tension rises sharply as it flattens.",
        ],
        "formula": ["share=(m·g)/n", "T=share/sinβ", "factor=1/sinβ"],
        "steps": [
            {"label": "Total weight", "expression": f"{load}·{G}", "value": f"{_sig(load*G)} N"},
            {"label": "Vertical share per leg", "expression": f"{_sig(load*G)}/{legs}", "value": f"{_sig(share)} N"},
            {"label": "Sling angle factor", "expression": f"1/sin({ang}°)", "value": f"{_sig(factor)}"},
            {"label": "Tension per leg", "expression": f"{_sig(share)}/sin({ang}°)", "value": f"{_sig(tension)} N ({_sig(tension/1000)} kN)"},
        ],
        "result": [
            {"label": "Tension per leg", "symbol": "T", "value": _sig(tension / 1000), "unit": "kN"},
            {"label": "Tension per leg", "symbol": "T", "value": _sig(tension / G), "unit": "kgf"},
            {"label": "Sling angle factor", "symbol": "—", "value": _sig(factor), "unit": "×"},
        ],
        "uncertainty": "Equal load sharing is optimistic. Eccentric CoG or unequal legs can put most weight on one or two legs — verify the CoG.",
        "interpretation": (
            f"Sling angle {ang}° is below the 30° code minimum — the angle factor ({_sig(factor)}×) makes leg tension dangerously high. Likely a contributing factor."
            if ang < 30 else
            f"At {ang}° each leg carries ~{_sig(tension/1000)} kN. Compare with the sling's angle-de-rated WLL in the lift plan."
        ),
    }
    if ang < 30:
        res["specialistValidation"] = "Sling angle below code minimum — have a qualified lifting/rigging engineer review the rigging."
    return res


def tipping(v: dict[str, float]) -> Result:
    h, b, a_app = v["cogHeight"], v["baseHalfWidth"], v["lateralAccel"]
    tip_angle = math.degrees(math.atan(b / h))
    a_tip = G * (b / h)
    sf = a_tip / max(a_app, 1e-9)
    return {
        "objective": "Assess tip-over: the slope/lateral acceleration at which an object or vehicle overturns, and the safety factor against a disturbance.",
        "inputs": [
            {"label": "CoG height above pivot", "symbol": "h", "value": h, "unit": "m"},
            {"label": "Half track / CoG→edge", "symbol": "b", "value": b, "unit": "m"},
            {"label": "Applied lateral acceleration", "symbol": "a", "value": a_app, "unit": "m/s²"},
        ],
        "assumptions": [
            "Rigid body and ground; no suspension roll or tyre deflection (these reduce the real threshold).",
            "Tipping (not sliding) governs — check friction separately; the lower threshold wins.",
            "CoG position is the critical, least-certain input — bound it.",
        ],
        "formula": ["φ=atan(b/h)", "a_tip=g·(b/h)", "SF=a_tip/a_applied"],
        "steps": [
            {"label": "Static tipping angle", "expression": f"atan({b}/{h})", "value": f"{_sig(tip_angle)} °"},
            {"label": "Lateral accel to tip", "expression": f"{G}·({b}/{h})", "value": f"{_sig(a_tip)} m/s² ({_sig(a_tip/G)} g)"},
            {"label": "Safety factor", "expression": f"{_sig(a_tip)}/{a_app}", "value": f"{_sig(sf)}"},
        ],
        "result": [
            {"label": "Static tipping slope", "symbol": "φ", "value": _sig(tip_angle), "unit": "°"},
            {"label": "Lateral accel to tip", "symbol": "a_tip", "value": _sig(a_tip / G), "unit": "g"},
            {"label": "Safety factor", "symbol": "SF", "value": _sig(sf), "unit": "—"},
        ],
        "uncertainty": "Real machines tip earlier than this rigid model (suspension roll, soft ground, load swing, CoG uncertainty). Treat SF below ~1.3 as 'tips'.",
        "interpretation": (
            f"Applied lateral acceleration exceeds the threshold (SF={_sig(sf)}<1) — overturning is consistent with the evidence."
            if sf < 1 else
            f"SF={_sig(sf)}. Stable against {a_app} m/s² in this rigid model, but dynamics/slope/higher CoG could still tip it — confirm CoG and ground."
        ),
    }


def impact(v: dict[str, float]) -> Result:
    mass, vel, stop, ct = v["mass"], v["velocity"], v.get("stopDist", 0), v.get("contactTime", 0)
    ke = 0.5 * mass * vel ** 2
    p = mass * vel
    f_e = ke / stop if stop and stop > 0 else float("nan")
    f_i = p / ct if ct and ct > 0 else float("nan")
    steps = [
        {"label": "Kinetic energy", "expression": f"½·{mass}·{vel}²", "value": f"{_sig(ke)} J"},
        {"label": "Momentum", "expression": f"{mass}·{vel}", "value": f"{_sig(p)} kg·m/s"},
    ]
    result = [{"label": "Kinetic energy", "symbol": "KE", "value": _sig(ke), "unit": "J"}]
    if stop and stop > 0:
        steps.append({"label": "Force (work–energy)", "expression": f"{_sig(ke)}/{stop}", "value": f"{_sig(f_e/1000)} kN"})
        result.insert(0, {"label": "Avg force (work–energy)", "symbol": "F", "value": _sig(f_e / 1000), "unit": "kN"})
    if ct and ct > 0:
        steps.append({"label": "Force (impulse)", "expression": f"{_sig(p)}/{ct}", "value": f"{_sig(f_i/1000)} kN"})
        result.insert(0, {"label": "Avg force (impulse)", "symbol": "F", "value": _sig(f_i / 1000), "unit": "kN"})
    return {
        "objective": "Estimate average impact force two independent ways — work–energy (crush distance) and impulse–momentum (contact time) — and cross-check.",
        "inputs": [
            {"label": "Mass", "symbol": "m", "value": mass, "unit": "kg"},
            {"label": "Velocity at impact", "symbol": "v", "value": vel, "unit": "m/s"},
            {"label": "Crush / stopping distance", "symbol": "d", "value": stop if stop else "n/a", "unit": "m"},
            {"label": "Contact time", "symbol": "Δt", "value": ct if ct else "n/a", "unit": "s"},
        ],
        "assumptions": [
            "'Average' force over the event — peak force can be several times higher.",
            "Work–energy assumes all KE absorbed over the crush distance.",
            "Impulse–momentum assumes the object is brought to rest in the contact time.",
        ],
        "formula": ["KE=½·m·v², p=m·v", "F=KE/d", "F=p/Δt"],
        "steps": steps,
        "result": result,
        "uncertainty": "Both give the AVERAGE force; damage depends on the PEAK. If the two methods disagree wildly, the crush distance and contact time are inconsistent — revisit the evidence.",
        "interpretation": "Compare the force against the rated strength of what was struck (guardrail, bracket, anchor; skull tolerance ~ a few kN). Exceeding it is consistent with the observed failure.",
    }


def torque(v: dict[str, float]) -> Result:
    rpm, mass, r, sd = v["rpm"], v["mass"], v["radius"], v.get("spinDownTime", 0)
    omega = rpm * 2 * math.pi / 60
    I = 0.5 * mass * r * r
    rot_ke = 0.5 * I * omega ** 2
    rim = omega * r
    alpha = omega / sd if sd and sd > 0 else float("nan")
    brake_t = I * alpha if sd and sd > 0 else float("nan")
    steps = [
        {"label": "Angular velocity", "expression": f"2π·{rpm}/60", "value": f"{_sig(omega)} rad/s"},
        {"label": "Moment of inertia", "expression": f"½·{mass}·{r}²", "value": f"{_sig(I)} kg·m²"},
        {"label": "Rotational kinetic energy", "expression": f"½·{_sig(I)}·{_sig(omega)}²", "value": f"{_sig(rot_ke)} J"},
        {"label": "Rim speed", "expression": f"{_sig(omega)}·{r}", "value": f"{_sig(rim)} m/s"},
    ]
    result = [
        {"label": "Stored rotational energy", "symbol": "E", "value": _sig(rot_ke), "unit": "J"},
        {"label": "Rim speed", "symbol": "v", "value": _sig(rim), "unit": "m/s"},
    ]
    if sd and sd > 0:
        steps += [
            {"label": "Angular deceleration", "expression": f"{_sig(omega)}/{sd}", "value": f"{_sig(alpha)} rad/s²"},
            {"label": "Braking torque", "expression": f"{_sig(I)}·{_sig(alpha)}", "value": f"{_sig(brake_t)} N·m"},
        ]
        result.append({"label": "Braking torque", "symbol": "τ", "value": _sig(brake_t), "unit": "N·m"})
    return {
        "objective": "Characterise stored rotational energy and torques for spinning equipment (rotor, flywheel, drum).",
        "inputs": [
            {"label": "Rotational speed", "symbol": "N", "value": rpm, "unit": "rev/min"},
            {"label": "Mass", "symbol": "m", "value": mass, "unit": "kg"},
            {"label": "Radius", "symbol": "r", "value": r, "unit": "m"},
            {"label": "Spin-down time", "symbol": "t", "value": sd if sd else "n/a", "unit": "s"},
        ],
        "assumptions": [
            "Modelled as a uniform solid disc (I=½·m·r²); a rim-heavy wheel stores more.",
            "Constant angular deceleration during run-down.",
        ],
        "formula": ["ω=2π·N/60", "I=½·m·r²", "E=½·I·ω²", "rim=ω·r", "α=ω/t, τ=I·α"],
        "steps": steps,
        "result": result,
        "uncertainty": "I depends strongly on the real mass distribution; the solid-disc value is a baseline. Rim speed governs entanglement/laceration severity.",
        "interpretation": f"Rim speed {_sig(rim)} m/s and {_sig(rot_ke)} J of stored energy show how much a guard, brake or entangled person had to absorb. Long run-down means energy persists after power-off — relevant to LOTO adequacy.",
    }


def blast(v: dict[str, float]) -> Result:
    tnt, dist = v["tntKg"], v["distance"]
    z = dist / (tnt ** (1 / 3))
    if z < 1:
        band = ">700 kPa — severe structural destruction / fatality zone"
    elif z < 2:
        band = "~150–700 kPa — major structural damage, likely fatalities"
    elif z < 5:
        band = "~30–150 kPa — building damage, serious injury"
    elif z < 15:
        band = "~5–30 kPa — broken windows, glass injuries"
    else:
        band = "<5 kPa — minor / no structural damage"
    return {
        "objective": "SCREENING-ONLY blast severity via TNT-equivalent scaled distance Z = R / W^(1/3).",
        "inputs": [
            {"label": "TNT-equivalent charge mass", "symbol": "W", "value": tnt, "unit": "kg TNT"},
            {"label": "Stand-off distance", "symbol": "R", "value": dist, "unit": "m"},
        ],
        "assumptions": [
            "Ideal point charge — real VCE/BLEVE/dust explosions deviate strongly.",
            "TNT equivalence must be supplied by a specialist; result is only as good as W.",
            "Overpressure band is indicative, not a design value.",
        ],
        "formula": ["Z = R / W^(1/3)", "Δp ≈ f(Z) from blast charts"],
        "steps": [
            {"label": "Cube root of charge", "expression": f"{tnt}^(1/3)", "value": f"{_sig(tnt ** (1/3))}"},
            {"label": "Scaled distance", "expression": f"{dist}/{_sig(tnt ** (1/3))}", "value": f"{_sig(z)} m/kg^(1/3)"},
        ],
        "result": [
            {"label": "Scaled distance", "symbol": "Z", "value": _sig(z), "unit": "m/kg^(1/3)"},
            {"label": "Indicative overpressure band", "symbol": "Δp", "value": band, "unit": ""},
        ],
        "uncertainty": "Screening tool with potentially large error (factor of 2+). Cannot represent vapour-cloud, BLEVE, confined or dust explosions, directionality or reflections.",
        "interpretation": "Use only to gauge whether observed damage at distance is broadly consistent with a given energy release, and to scope whether a specialist study is warranted.",
        "specialistValidation": "Explosion/blast modelling requires a process-safety / explosion specialist and validated tools. Do not use for any formal conclusion.",
    }


# --------------------------------------------------------------------------- #
# registry
# --------------------------------------------------------------------------- #

CALCULATORS: dict[str, dict[str, Any]] = {
    "dropped-object": {
        "title": "Dropped / falling object", "category": "Falling & dropped objects",
        "fields": [
            {"key": "height", "label": "Drop height", "unit": "m", "default": 10},
            {"key": "mass", "label": "Mass", "unit": "kg", "default": 5},
            {"key": "stopDist", "label": "Stopping distance (0 = skip force)", "unit": "m", "default": 0.05},
        ], "fn": dropped_object,
    },
    "projectile": {
        "title": "Projectile / fragment trajectory", "category": "Trajectory & projectiles",
        "fields": [
            {"key": "speed", "label": "Launch speed", "unit": "m/s", "default": 20},
            {"key": "angleDeg", "label": "Launch angle", "unit": "°", "default": 35},
            {"key": "launchHeight", "label": "Launch height", "unit": "m", "default": 2},
            {"key": "mass", "label": "Mass", "unit": "kg", "default": 3},
        ], "fn": projectile,
    },
    "braking": {
        "title": "Vehicle braking / stopping distance", "category": "Vehicles & braking",
        "fields": [
            {"key": "speedKph", "label": "Initial speed", "unit": "km/h", "default": 40},
            {"key": "mu", "label": "Friction coefficient μ", "unit": "—", "default": 0.7},
            {"key": "gradePct", "label": "Grade (+down/−up)", "unit": "%", "default": 0},
            {"key": "reactionTime", "label": "Reaction time", "unit": "s", "default": 1.5},
        ], "fn": braking,
    },
    "sling-tension": {
        "title": "Sling / rigging tension", "category": "Lifting & rigging",
        "fields": [
            {"key": "load", "label": "Load mass", "unit": "kg", "default": 2000},
            {"key": "legs", "label": "Number of legs", "unit": "—", "default": 2},
            {"key": "angleDeg", "label": "Sling angle from horizontal", "unit": "°", "default": 45},
        ], "fn": sling_tension,
    },
    "tipping": {
        "title": "Tipping / stability", "category": "Stability & tipping",
        "fields": [
            {"key": "cogHeight", "label": "CoG height", "unit": "m", "default": 1.5},
            {"key": "baseHalfWidth", "label": "Half track / CoG→edge", "unit": "m", "default": 0.9},
            {"key": "lateralAccel", "label": "Applied lateral accel", "unit": "m/s²", "default": 3},
        ], "fn": tipping,
    },
    "impact": {
        "title": "Impact force (energy & impulse)", "category": "Energy, momentum & impact",
        "fields": [
            {"key": "mass", "label": "Mass", "unit": "kg", "default": 1500},
            {"key": "velocity", "label": "Impact velocity", "unit": "m/s", "default": 11},
            {"key": "stopDist", "label": "Crush distance (0 = skip)", "unit": "m", "default": 0.5},
            {"key": "contactTime", "label": "Contact time (0 = skip)", "unit": "s", "default": 0.1},
        ], "fn": impact,
    },
    "torque": {
        "title": "Rotational energy & torque", "category": "Rotation",
        "fields": [
            {"key": "rpm", "label": "Speed", "unit": "rev/min", "default": 1500},
            {"key": "mass", "label": "Mass", "unit": "kg", "default": 50},
            {"key": "radius", "label": "Radius", "unit": "m", "default": 0.3},
            {"key": "spinDownTime", "label": "Spin-down time (0 = skip)", "unit": "s", "default": 20},
        ], "fn": torque,
    },
    "blast": {
        "title": "Explosion screening (TNT scaled distance)", "category": "Explosion (screening)",
        "fields": [
            {"key": "tntKg", "label": "TNT-equivalent mass", "unit": "kg", "default": 10},
            {"key": "distance", "label": "Stand-off distance", "unit": "m", "default": 30},
        ], "fn": blast,
    },
}


def list_calculators() -> list[dict[str, Any]]:
    return [
        {"id": cid, "title": c["title"], "category": c["category"], "fields": c["fields"]}
        for cid, c in CALCULATORS.items()
    ]


def compute(calc_id: str, values: dict[str, float]) -> Result:
    calc = CALCULATORS.get(calc_id)
    if not calc:
        raise KeyError(calc_id)
    merged = {f["key"]: float(f["default"]) for f in calc["fields"]}
    for k, v in values.items():
        if v is not None:
            merged[k] = float(v)
    fn: Callable[[dict[str, float]], Result] = calc["fn"]
    return fn(merged)
