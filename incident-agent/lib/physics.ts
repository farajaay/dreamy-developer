/**
 * Physics calculation engine for incident reconstruction.
 *
 * Every calculator is a PURE function that returns a fully-traceable
 * CalcResult: objective, inputs (with units), assumptions, the formula,
 * step-by-step working, the final result, an uncertainty note and an
 * investigation interpretation. Nothing is hidden — an investigator (or a
 * reviewing engineer) can audit every number.
 *
 * Units are SI throughout unless a field explicitly states otherwise.
 */

export const G = 9.81; // gravitational acceleration, m/s^2

export interface Quantity {
  label: string;
  symbol?: string;
  value: number | string;
  unit: string;
}

export interface Step {
  label: string;
  expression: string;
  value: string;
}

/** A trajectory the 3D viewer / reconstruction can animate. */
export interface Trajectory {
  label: string;
  /** ordered [x, y, z] points in metres, y is up */
  points: [number, number, number][];
  /** real-world duration of the motion in seconds */
  duration: number;
}

export interface CalcResult {
  objective: string;
  inputs: Quantity[];
  assumptions: string[];
  formula: string[];
  steps: Step[];
  result: Quantity[];
  uncertainty: string;
  interpretation: string;
  /** present when the calc requires specialist / certified validation */
  specialistValidation?: string;
  /** optional motion the reconstruction viewer can render */
  trajectory?: Trajectory;
}

// ---------------------------------------------------------------------------
// formatting helpers
// ---------------------------------------------------------------------------

function sig(n: number, digits = 4): string {
  if (!isFinite(n)) return "—";
  if (n === 0) return "0";
  const abs = Math.abs(n);
  if (abs >= 1e5 || abs < 1e-3) return n.toExponential(2);
  return Number(n.toPrecision(digits)).toString();
}

// ---------------------------------------------------------------------------
// calculator definitions (drive the auto-generated UI)
// ---------------------------------------------------------------------------

export interface FieldDef {
  key: string;
  label: string;
  unit: string;
  default: number;
  min?: number;
  max?: number;
  step?: number;
  help?: string;
}

export interface Calculator {
  id: string;
  title: string;
  category:
    | "Falling & dropped objects"
    | "Trajectory & projectiles"
    | "Vehicles & braking"
    | "Lifting & rigging"
    | "Stability & tipping"
    | "Energy, momentum & impact"
    | "Rotation"
    | "Explosion (screening)";
  objective: string;
  fields: FieldDef[];
  compute: (v: Record<string, number>) => CalcResult;
  has3D?: boolean;
}

// ---------------------------------------------------------------------------
// 1. Dropped / falling object
// ---------------------------------------------------------------------------

function droppedObject(v: Record<string, number>): CalcResult {
  const { height, mass, stopDist } = v;
  const impactV = Math.sqrt(2 * G * height);
  const fallTime = Math.sqrt((2 * height) / G);
  const ke = 0.5 * mass * impactV * impactV;
  const momentum = mass * impactV;
  const stop = stopDist > 0 ? stopDist : 0;
  const impactForce = stop > 0 ? ke / stop : NaN;
  const decel = stop > 0 ? (impactV * impactV) / (2 * stop) : NaN;

  // build a vertical fall trajectory for the viewer
  const n = 40;
  const points: [number, number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = (fallTime * i) / n;
    const y = Math.max(height - 0.5 * G * t * t, 0);
    points.push([0, y, 0]);
  }

  return {
    objective:
      "Estimate the impact velocity, kinetic energy and (if a stopping distance is given) the average impact force of an object that fell freely.",
    inputs: [
      { label: "Drop height", symbol: "h", value: height, unit: "m" },
      { label: "Mass", symbol: "m", value: mass, unit: "kg" },
      {
        label: "Stopping / crush distance on impact",
        symbol: "d",
        value: stop > 0 ? stop : "not given",
        unit: "m",
      },
    ],
    assumptions: [
      "Free fall — air resistance neglected (conservative for dense/compact objects, less valid for large light objects).",
      "Object released from rest (initial velocity = 0).",
      "Constant g = 9.81 m/s².",
      stop > 0
        ? "Average impact force from work–energy: all kinetic energy absorbed over the stopping distance."
        : "No stopping distance supplied, so impact force is not estimated.",
    ],
    formula: [
      "v = √(2 · g · h)",
      "t = √(2 · h / g)",
      "KE = ½ · m · v²",
      "p = m · v",
      ...(stop > 0 ? ["F_avg = KE / d", "a = v² / (2 · d)"] : []),
    ],
    steps: [
      { label: "Impact velocity", expression: `√(2 · ${G} · ${height})`, value: `${sig(impactV)} m/s` },
      { label: "Fall time", expression: `√(2 · ${height} / ${G})`, value: `${sig(fallTime)} s` },
      { label: "Kinetic energy", expression: `½ · ${mass} · ${sig(impactV)}²`, value: `${sig(ke)} J` },
      { label: "Momentum", expression: `${mass} · ${sig(impactV)}`, value: `${sig(momentum)} kg·m/s` },
      ...(stop > 0
        ? [
            { label: "Average impact force", expression: `${sig(ke)} / ${stop}`, value: `${sig(impactForce)} N (${sig(impactForce / 1000)} kN)` },
            { label: "Average deceleration", expression: `${sig(impactV)}² / (2 · ${stop})`, value: `${sig(decel)} m/s² (${sig(decel / G)} g)` },
          ]
        : []),
    ],
    result: [
      { label: "Impact velocity", symbol: "v", value: sig(impactV), unit: "m/s" },
      { label: "Kinetic energy at impact", symbol: "KE", value: sig(ke), unit: "J" },
      ...(stop > 0
        ? [{ label: "Average impact force", symbol: "F", value: sig(impactForce / 1000), unit: "kN" }]
        : []),
    ],
    uncertainty:
      "Air drag lowers real impact velocity; the value here is an upper bound. Impact force is highly sensitive to the assumed stopping distance — halving d roughly doubles the force. Treat the force as order-of-magnitude unless the crush/penetration depth is measured from the evidence.",
    interpretation:
      ke > 40
        ? `An impact energy of ${sig(ke)} J is well above the ~40 J human-fatality screening threshold used in dropped-object studies — consistent with a potentially fatal/major-injury event. Compare against the DROPS energy-vs-consequence chart.`
        : `An impact energy of ${sig(ke)} J is below the ~40 J screening threshold often used for serious head injury, but PPE, body part struck and object shape change the real consequence.`,
    trajectory: { label: "Free fall", points, duration: fallTime },
  };
}

// ---------------------------------------------------------------------------
// 2. Projectile / trajectory
// ---------------------------------------------------------------------------

function projectile(v: Record<string, number>): CalcResult {
  const { speed, angleDeg, launchHeight, mass } = v;
  const a = (angleDeg * Math.PI) / 180;
  const vx = speed * Math.cos(a);
  const vy = speed * Math.sin(a);
  const flightTime = (vy + Math.sqrt(vy * vy + 2 * G * launchHeight)) / G;
  const range = vx * flightTime;
  const apex = launchHeight + (vy * vy) / (2 * G);
  const impactSpeed = Math.sqrt(vx * vx + Math.pow(vy - G * flightTime, 2));
  const ke = 0.5 * mass * impactSpeed * impactSpeed;

  const n = 60;
  const points: [number, number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = (flightTime * i) / n;
    const x = vx * t;
    const y = Math.max(launchHeight + vy * t - 0.5 * G * t * t, 0);
    points.push([x, y, 0]);
  }

  return {
    objective:
      "Reconstruct the flight of a projected object/fragment: horizontal range, apex height, time of flight and impact speed.",
    inputs: [
      { label: "Launch speed", symbol: "v₀", value: speed, unit: "m/s" },
      { label: "Launch angle above horizontal", symbol: "θ", value: angleDeg, unit: "°" },
      { label: "Launch height", symbol: "h₀", value: launchHeight, unit: "m" },
      { label: "Mass", symbol: "m", value: mass, unit: "kg" },
    ],
    assumptions: [
      "Drag-free ballistic motion (point mass). Valid for short ranges / dense fragments; over-predicts range for light or high-speed objects.",
      "Flat, level ground at the landing plane.",
      "Constant g = 9.81 m/s².",
    ],
    formula: [
      "vₓ = v₀·cos θ,  v_y = v₀·sin θ",
      "t = (v_y + √(v_y² + 2·g·h₀)) / g",
      "Range R = vₓ · t",
      "Apex H = h₀ + v_y² / (2·g)",
      "v_impact = √(vₓ² + (v_y − g·t)²)",
    ],
    steps: [
      { label: "Horizontal velocity", expression: `${speed}·cos(${angleDeg}°)`, value: `${sig(vx)} m/s` },
      { label: "Vertical velocity", expression: `${speed}·sin(${angleDeg}°)`, value: `${sig(vy)} m/s` },
      { label: "Time of flight", expression: `(${sig(vy)} + √(${sig(vy)}² + 2·${G}·${launchHeight})) / ${G}`, value: `${sig(flightTime)} s` },
      { label: "Range", expression: `${sig(vx)} · ${sig(flightTime)}`, value: `${sig(range)} m` },
      { label: "Apex height", expression: `${launchHeight} + ${sig(vy)}² / (2·${G})`, value: `${sig(apex)} m` },
      { label: "Impact speed", expression: `√(${sig(vx)}² + (${sig(vy)} − ${G}·${sig(flightTime)})²)`, value: `${sig(impactSpeed)} m/s` },
      { label: "Impact kinetic energy", expression: `½·${mass}·${sig(impactSpeed)}²`, value: `${sig(ke)} J` },
    ],
    result: [
      { label: "Horizontal range", symbol: "R", value: sig(range), unit: "m" },
      { label: "Apex height", symbol: "H", value: sig(apex), unit: "m" },
      { label: "Time of flight", symbol: "t", value: sig(flightTime), unit: "s" },
      { label: "Impact speed", symbol: "v", value: sig(impactSpeed), unit: "m/s" },
    ],
    uncertainty:
      "Neglecting drag is the dominant error; for fragments above ~30 m/s real range can be substantially shorter. Use the computed landing point as the no-drag envelope, then check it against the measured debris position.",
    interpretation: `If the object was found ~${sig(range)} m horizontally from the source, a launch around ${angleDeg}° at ${speed} m/s is plausible. A large mismatch between this range and the measured landing point means either the launch speed/angle assumed here is wrong, or another mechanism (e.g. bounce, secondary impact, drag) acted.`,
    trajectory: { label: "Projectile arc", points, duration: flightTime },
  };
}

// ---------------------------------------------------------------------------
// 3. Vehicle braking / stopping distance
// ---------------------------------------------------------------------------

function braking(v: Record<string, number>): CalcResult {
  const { speedKph, mu, gradePct, reactionTime } = v;
  const speed = speedKph / 3.6;
  const grade = gradePct / 100;
  // effective deceleration on a slope: a = g(μ·cosθ ± sinθ); small-angle: g(μ + grade) downhill
  const theta = Math.atan(grade);
  const aDecel = G * (mu * Math.cos(theta) - Math.sin(theta)); // grade>0 = downhill reduces decel
  const brakeDist = aDecel > 0 ? (speed * speed) / (2 * aDecel) : NaN;
  const reactDist = speed * reactionTime;
  const total = reactDist + (isFinite(brakeDist) ? brakeDist : 0);

  return {
    objective:
      "Estimate perception-reaction distance, braking distance and total stopping distance for a vehicle / mobile plant, and back-calculate speed from skid length.",
    inputs: [
      { label: "Initial speed", symbol: "v", value: speedKph, unit: "km/h" },
      { label: "Friction coefficient (tyre↔surface)", symbol: "μ", value: mu, unit: "—" },
      { label: "Road grade (+down / −up)", symbol: "grade", value: gradePct, unit: "%" },
      { label: "Perception-reaction time", symbol: "t_r", value: reactionTime, unit: "s" },
    ],
    assumptions: [
      "Locked-wheel / threshold braking with constant μ over the whole stop (ABS, load transfer and brake fade ignored).",
      "Rigid level-ish surface; grade applied as a constant slope.",
      "μ is the single biggest driver of the answer — pick it from a measured skid test or a referenced table, not a guess.",
    ],
    formula: [
      "v[m/s] = v[km/h] / 3.6",
      "a = g·(μ·cosθ − sinθ),  θ = atan(grade)",
      "Braking distance d_b = v² / (2·a)",
      "Reaction distance d_r = v · t_r",
      "Total = d_r + d_b",
      "Back-calc speed from skid s:  v = √(2·a·s)",
    ],
    steps: [
      { label: "Speed in m/s", expression: `${speedKph} / 3.6`, value: `${sig(speed)} m/s` },
      { label: "Effective deceleration", expression: `${G}·(${mu}·cos − sin) @ ${gradePct}%`, value: `${sig(aDecel)} m/s² (${sig(aDecel / G)} g)` },
      { label: "Reaction distance", expression: `${sig(speed)} · ${reactionTime}`, value: `${sig(reactDist)} m` },
      { label: "Braking distance", expression: `${sig(speed)}² / (2 · ${sig(aDecel)})`, value: `${sig(brakeDist)} m` },
      { label: "Total stopping distance", expression: `${sig(reactDist)} + ${sig(brakeDist)}`, value: `${sig(total)} m` },
    ],
    result: [
      { label: "Braking distance", symbol: "d_b", value: sig(brakeDist), unit: "m" },
      { label: "Total stopping distance", symbol: "d", value: sig(total), unit: "m" },
      { label: "Deceleration", symbol: "a", value: sig(aDecel / G), unit: "g" },
    ],
    uncertainty:
      "A ±0.1 change in μ typically shifts braking distance by 15–25%. If you instead measured a skid length, invert the formula (v = √(2·a·s)) to recover the speed — that is usually the more defensible direction.",
    interpretation: `From ${speedKph} km/h the vehicle needs roughly ${sig(total)} m to stop. If the measured stopping/skid distance is shorter than ${sig(brakeDist)} m, the real speed was lower than ${speedKph} km/h (or μ was higher); if longer, speed was higher or braking was degraded.`,
  };
}

// ---------------------------------------------------------------------------
// 4. Sling / rigging tension
// ---------------------------------------------------------------------------

function slingTension(v: Record<string, number>): CalcResult {
  const { load, legs, angleDeg } = v;
  const a = (angleDeg * Math.PI) / 180;
  const share = (load * G) / legs; // vertical share per leg, N
  const tension = share / Math.sin(a); // along-sling tension, N
  const tensionKg = tension / G;
  const loadFactor = 1 / Math.sin(a);

  return {
    objective:
      "Find the tension in each sling leg for a multi-leg lift, so it can be checked against the sling/WLL rating, and flag unsafe sling angles.",
    inputs: [
      { label: "Load mass", symbol: "m", value: load, unit: "kg" },
      { label: "Number of sling legs sharing the load", symbol: "n", value: legs, unit: "—" },
      { label: "Sling angle from horizontal", symbol: "β", value: angleDeg, unit: "°" },
    ],
    assumptions: [
      "Load shared EQUALLY between legs — only true for a symmetric load and equal-length legs. With 4 legs, good practice assumes only 3 take the load (set n = 3).",
      "Static lift, no shock/dynamic amplification (apply a dynamic factor separately for snatch loads).",
      "Angle measured from the horizontal; tension rises sharply as the angle flattens.",
    ],
    formula: [
      "Vertical share per leg = (m · g) / n",
      "Leg tension T = share / sin β",
      "Load factor = 1 / sin β",
    ],
    steps: [
      { label: "Total weight", expression: `${load} · ${G}`, value: `${sig(load * G)} N` },
      { label: "Vertical share per leg", expression: `${sig(load * G)} / ${legs}`, value: `${sig(share)} N` },
      { label: "Sling angle factor", expression: `1 / sin(${angleDeg}°)`, value: `${sig(loadFactor)}` },
      { label: "Tension per leg", expression: `${sig(share)} / sin(${angleDeg}°)`, value: `${sig(tension)} N (${sig(tension / 1000)} kN)` },
    ],
    result: [
      { label: "Tension per leg", symbol: "T", value: sig(tension / 1000), unit: "kN" },
      { label: "Tension per leg", symbol: "T", value: sig(tensionKg), unit: "kgf" },
      { label: "Sling angle factor", symbol: "—", value: sig(loadFactor), unit: "×" },
    ],
    uncertainty:
      "Assuming equal load sharing is optimistic. Eccentric centre of gravity, unequal leg lengths and rigid loads can put most of the weight on one or two legs — verify the CoG before trusting the per-leg value.",
    interpretation:
      angleDeg < 30
        ? `Sling angle ${angleDeg}° is below the 30° minimum in most lifting codes — the angle factor (${sig(loadFactor)}×) makes leg tension dangerously high. This is a likely contributing factor and must be checked against the sling WLL.`
        : `At ${angleDeg}° each leg carries about ${sig(tension / 1000)} kN. Compare directly with the sling's Working Load Limit (de-rated for the angle) recorded in the lift plan.`,
    specialistValidation:
      angleDeg < 30
        ? "Sling angle below code minimum — have a qualified lifting/rigging engineer review the rigging arrangement."
        : undefined,
  };
}

// ---------------------------------------------------------------------------
// 5. Tipping / stability
// ---------------------------------------------------------------------------

function tipping(v: Record<string, number>): CalcResult {
  const { cogHeight, baseHalfWidth, lateralAccel } = v;
  const tipAngle = (Math.atan(baseHalfWidth / cogHeight) * 180) / Math.PI;
  const aTip = G * (baseHalfWidth / cogHeight); // lateral accel to start tipping
  const sf = aTip / Math.max(lateralAccel, 1e-9);

  return {
    objective:
      "Assess static/dynamic tip-over: the slope or lateral acceleration at which an object or vehicle begins to overturn, and the safety factor against a given disturbance.",
    inputs: [
      { label: "Centre-of-gravity height above pivot", symbol: "h", value: cogHeight, unit: "m" },
      { label: "Half track / distance CoG→tipping edge", symbol: "b", value: baseHalfWidth, unit: "m" },
      { label: "Applied lateral acceleration", symbol: "a", value: lateralAccel, unit: "m/s²" },
    ],
    assumptions: [
      "Rigid body, rigid ground, no suspension roll or tyre deflection (these reduce the real tipping threshold).",
      "Tipping (not sliding) governs — check the friction case separately; whichever threshold is lower wins.",
      "CoG position is the critical input and is often the least certain — bound it.",
    ],
    formula: [
      "Tipping angle φ = atan(b / h)",
      "Lateral accel to tip a_tip = g · (b / h)",
      "Safety factor = a_tip / a_applied",
    ],
    steps: [
      { label: "Static tipping angle", expression: `atan(${baseHalfWidth} / ${cogHeight})`, value: `${sig(tipAngle)} °` },
      { label: "Lateral accel to tip", expression: `${G} · (${baseHalfWidth} / ${cogHeight})`, value: `${sig(aTip)} m/s² (${sig(aTip / G)} g)` },
      { label: "Safety factor vs applied", expression: `${sig(aTip)} / ${lateralAccel}`, value: `${sig(sf)}` },
    ],
    result: [
      { label: "Static tipping slope", symbol: "φ", value: sig(tipAngle), unit: "°" },
      { label: "Lateral accel to tip", symbol: "a_tip", value: sig(aTip / G), unit: "g" },
      { label: "Safety factor", symbol: "SF", value: sig(sf), unit: "—" },
    ],
    uncertainty:
      "Real machines tip earlier than this rigid model predicts because of suspension roll, soft/uneven ground, dynamic load swing and CoG uncertainty. Treat SF below ~1.3 as 'tips' for practical purposes.",
    interpretation:
      sf < 1
        ? `Applied lateral acceleration exceeds the tipping threshold (SF = ${sig(sf)} < 1) — overturning is consistent with the evidence.`
        : `SF = ${sig(sf)}. The object/vehicle should be stable against ${lateralAccel} m/s², but dynamic effects, slope and a higher real CoG could still drive it over — confirm CoG and ground conditions.`,
  };
}

// ---------------------------------------------------------------------------
// 6. Generic impact force (work–energy or impulse)
// ---------------------------------------------------------------------------

function impact(v: Record<string, number>): CalcResult {
  const { mass, velocity, stopDist, contactTime } = v;
  const ke = 0.5 * mass * velocity * velocity;
  const momentum = mass * velocity;
  const fEnergy = stopDist > 0 ? ke / stopDist : NaN;
  const fImpulse = contactTime > 0 ? momentum / contactTime : NaN;

  return {
    objective:
      "Estimate the average force of an impact two independent ways — work–energy (from crush distance) and impulse–momentum (from contact time) — and cross-check them.",
    inputs: [
      { label: "Mass", symbol: "m", value: mass, unit: "kg" },
      { label: "Velocity at impact", symbol: "v", value: velocity, unit: "m/s" },
      { label: "Crush / stopping distance", symbol: "d", value: stopDist > 0 ? stopDist : "n/a", unit: "m" },
      { label: "Contact time", symbol: "Δt", value: contactTime > 0 ? contactTime : "n/a", unit: "s" },
    ],
    assumptions: [
      "'Average' force over the event — peak force can be several times higher.",
      "Work–energy assumes all KE is absorbed over the crush distance.",
      "Impulse–momentum assumes the object is brought to rest in the contact time.",
    ],
    formula: [
      "KE = ½·m·v²,  p = m·v",
      "Work–energy:  F = KE / d",
      "Impulse–momentum:  F = p / Δt",
    ],
    steps: [
      { label: "Kinetic energy", expression: `½·${mass}·${velocity}²`, value: `${sig(ke)} J` },
      { label: "Momentum", expression: `${mass}·${velocity}`, value: `${sig(momentum)} kg·m/s` },
      ...(stopDist > 0 ? [{ label: "Force (work–energy)", expression: `${sig(ke)} / ${stopDist}`, value: `${sig(fEnergy / 1000)} kN` }] : []),
      ...(contactTime > 0 ? [{ label: "Force (impulse)", expression: `${sig(momentum)} / ${contactTime}`, value: `${sig(fImpulse / 1000)} kN` }] : []),
    ],
    result: [
      ...(stopDist > 0 ? [{ label: "Avg force (work–energy)", symbol: "F", value: sig(fEnergy / 1000), unit: "kN" }] : []),
      ...(contactTime > 0 ? [{ label: "Avg force (impulse)", symbol: "F", value: sig(fImpulse / 1000), unit: "kN" }] : []),
      { label: "Kinetic energy", symbol: "KE", value: sig(ke), unit: "J" },
    ],
    uncertainty:
      "Both methods give the AVERAGE force; structural damage depends on the PEAK. If the two methods disagree wildly, your crush distance and contact time are inconsistent — revisit the evidence.",
    interpretation:
      "Compare the force against the documented strength/rating of what was struck (guardrail, bracket, anchor, skull tolerance ~ a few kN). Exceeding it is consistent with the observed failure.",
  };
}

// ---------------------------------------------------------------------------
// 7. Rotation / torque
// ---------------------------------------------------------------------------

function torque(v: Record<string, number>): CalcResult {
  const { rpm, mass, radius, spinDownTime } = v;
  const omega = (rpm * 2 * Math.PI) / 60;
  const I = 0.5 * mass * radius * radius; // solid disc
  const rotKE = 0.5 * I * omega * omega;
  const rimSpeed = omega * radius;
  const alpha = spinDownTime > 0 ? omega / spinDownTime : NaN;
  const brakeTorque = spinDownTime > 0 ? I * alpha : NaN;

  return {
    objective:
      "Characterise stored rotational energy and torques for spinning equipment (rotor, flywheel, drum), e.g. for entanglement, burst or run-down assessments.",
    inputs: [
      { label: "Rotational speed", symbol: "N", value: rpm, unit: "rev/min" },
      { label: "Mass", symbol: "m", value: mass, unit: "kg" },
      { label: "Radius", symbol: "r", value: radius, unit: "m" },
      { label: "Spin-down time (to assess braking torque)", symbol: "t", value: spinDownTime > 0 ? spinDownTime : "n/a", unit: "s" },
    ],
    assumptions: [
      "Modelled as a uniform solid disc (I = ½·m·r²). Use the real I if known — a rim-heavy wheel stores more.",
      "Constant angular deceleration during run-down.",
    ],
    formula: [
      "ω = 2π·N / 60",
      "I = ½·m·r²  (solid disc)",
      "Rotational KE = ½·I·ω²",
      "Rim speed = ω·r",
      "α = ω / t,  Braking torque = I·α",
    ],
    steps: [
      { label: "Angular velocity", expression: `2π·${rpm}/60`, value: `${sig(omega)} rad/s` },
      { label: "Moment of inertia", expression: `½·${mass}·${radius}²`, value: `${sig(I)} kg·m²` },
      { label: "Rotational kinetic energy", expression: `½·${sig(I)}·${sig(omega)}²`, value: `${sig(rotKE)} J` },
      { label: "Rim (tangential) speed", expression: `${sig(omega)}·${radius}`, value: `${sig(rimSpeed)} m/s` },
      ...(spinDownTime > 0
        ? [
            { label: "Angular deceleration", expression: `${sig(omega)} / ${spinDownTime}`, value: `${sig(alpha)} rad/s²` },
            { label: "Braking torque", expression: `${sig(I)} · ${sig(alpha)}`, value: `${sig(brakeTorque)} N·m` },
          ]
        : []),
    ],
    result: [
      { label: "Stored rotational energy", symbol: "E", value: sig(rotKE), unit: "J" },
      { label: "Rim speed", symbol: "v", value: sig(rimSpeed), unit: "m/s" },
      ...(spinDownTime > 0 ? [{ label: "Braking torque", symbol: "τ", value: sig(brakeTorque), unit: "N·m" }] : []),
    ],
    uncertainty:
      "I depends strongly on the real mass distribution; the solid-disc value is a baseline. Rim speed is the relevant quantity for entanglement/laceration severity.",
    interpretation: `A rim speed of ${sig(rimSpeed)} m/s and ${sig(rotKE)} J of stored energy indicate how much energy a guard, brake or entangled person had to absorb. Long run-down times mean stored energy persists after power-off — relevant to LOTO adequacy.`,
  };
}

// ---------------------------------------------------------------------------
// 8. Explosion screening (TNT-equivalent scaled distance) — SCREENING ONLY
// ---------------------------------------------------------------------------

function blast(v: Record<string, number>): CalcResult {
  const { tntKg, distance } = v;
  const Z = distance / Math.cbrt(tntKg); // scaled distance, m/kg^(1/3)
  // very rough Kingery-Bulmash-style band for side-on overpressure (screening)
  let band: string;
  if (Z < 1) band = ">700 kPa — severe structural destruction / fatality zone";
  else if (Z < 2) band = "~150–700 kPa — major structural damage, likely fatalities";
  else if (Z < 5) band = "~30–150 kPa — building damage, serious injury";
  else if (Z < 15) band = "~5–30 kPa — broken windows, glass injuries";
  else band = "<5 kPa — minor / no structural damage";

  return {
    objective:
      "SCREENING-ONLY estimate of blast severity by reducing the event to a TNT-equivalent charge and computing the scaled distance Z = R / W^(1/3).",
    inputs: [
      { label: "TNT-equivalent charge mass", symbol: "W", value: tntKg, unit: "kg TNT" },
      { label: "Stand-off distance to target", symbol: "R", value: distance, unit: "m" },
    ],
    assumptions: [
      "Free-air / hemispherical surface burst, ideal point charge — real industrial explosions (VCE, BLEVE, dust) deviate strongly.",
      "TNT equivalence of the actual fuel/material must be supplied by a specialist; the result is only as good as W.",
      "Overpressure band is indicative, not a design value.",
    ],
    formula: ["Scaled distance Z = R / W^(1/3)", "Overpressure ≈ f(Z) from blast charts"],
    steps: [
      { label: "Cube root of charge", expression: `${tntKg}^(1/3)`, value: `${sig(Math.cbrt(tntKg))}` },
      { label: "Scaled distance", expression: `${distance} / ${sig(Math.cbrt(tntKg))}`, value: `${sig(Z)} m/kg^(1/3)` },
    ],
    result: [
      { label: "Scaled distance", symbol: "Z", value: sig(Z), unit: "m/kg^(1/3)" },
      { label: "Indicative overpressure band", symbol: "Δp", value: band, unit: "" },
    ],
    uncertainty:
      "This is a screening tool with potentially large error (factor of 2+). It cannot represent vapour-cloud, BLEVE, confined or dust explosions, directional effects or reflections.",
    interpretation:
      "Use only to gauge whether observed damage at a distance is broadly consistent with a given energy release, and to scope whether a specialist explosion study is warranted.",
    specialistValidation:
      "Explosion/blast modelling requires a process-safety / explosion specialist and validated tools (e.g. consequence modelling, CFD). Do not use this output for any formal conclusion.",
  };
}

// ---------------------------------------------------------------------------
// registry
// ---------------------------------------------------------------------------

export const CALCULATORS: Calculator[] = [
  {
    id: "dropped-object",
    title: "Dropped / falling object",
    category: "Falling & dropped objects",
    objective: droppedObject({ height: 10, mass: 5, stopDist: 0.05 }).objective,
    fields: [
      { key: "height", label: "Drop height", unit: "m", default: 10, min: 0, step: 0.5 },
      { key: "mass", label: "Mass", unit: "kg", default: 5, min: 0, step: 0.5 },
      { key: "stopDist", label: "Stopping distance (0 = skip force)", unit: "m", default: 0.05, min: 0, step: 0.01 },
    ],
    compute: droppedObject,
    has3D: true,
  },
  {
    id: "projectile",
    title: "Projectile / fragment trajectory",
    category: "Trajectory & projectiles",
    objective: projectile({ speed: 20, angleDeg: 35, launchHeight: 2, mass: 3 }).objective,
    fields: [
      { key: "speed", label: "Launch speed", unit: "m/s", default: 20, min: 0, step: 1 },
      { key: "angleDeg", label: "Launch angle", unit: "°", default: 35, min: -90, max: 90, step: 1 },
      { key: "launchHeight", label: "Launch height", unit: "m", default: 2, min: 0, step: 0.5 },
      { key: "mass", label: "Mass", unit: "kg", default: 3, min: 0, step: 0.5 },
    ],
    compute: projectile,
    has3D: true,
  },
  {
    id: "braking",
    title: "Vehicle braking / stopping distance",
    category: "Vehicles & braking",
    objective: braking({ speedKph: 40, mu: 0.7, gradePct: 0, reactionTime: 1.5 }).objective,
    fields: [
      { key: "speedKph", label: "Initial speed", unit: "km/h", default: 40, min: 0, step: 1 },
      { key: "mu", label: "Friction coefficient μ", unit: "—", default: 0.7, min: 0.05, step: 0.05 },
      { key: "gradePct", label: "Grade (+down/−up)", unit: "%", default: 0, step: 1 },
      { key: "reactionTime", label: "Reaction time", unit: "s", default: 1.5, min: 0, step: 0.1 },
    ],
    compute: braking,
  },
  {
    id: "sling-tension",
    title: "Sling / rigging tension",
    category: "Lifting & rigging",
    objective: slingTension({ load: 2000, legs: 2, angleDeg: 45 }).objective,
    fields: [
      { key: "load", label: "Load mass", unit: "kg", default: 2000, min: 0, step: 50 },
      { key: "legs", label: "Number of legs", unit: "—", default: 2, min: 1, step: 1 },
      { key: "angleDeg", label: "Sling angle from horizontal", unit: "°", default: 45, min: 5, step: 1 },
    ],
    compute: slingTension,
  },
  {
    id: "tipping",
    title: "Tipping / stability",
    category: "Stability & tipping",
    objective: tipping({ cogHeight: 1.5, baseHalfWidth: 0.9, lateralAccel: 3 }).objective,
    fields: [
      { key: "cogHeight", label: "CoG height", unit: "m", default: 1.5, min: 0.1, step: 0.1 },
      { key: "baseHalfWidth", label: "Half track / CoG→edge", unit: "m", default: 0.9, min: 0.1, step: 0.1 },
      { key: "lateralAccel", label: "Applied lateral accel", unit: "m/s²", default: 3, min: 0, step: 0.5 },
    ],
    compute: tipping,
  },
  {
    id: "impact",
    title: "Impact force (energy & impulse)",
    category: "Energy, momentum & impact",
    objective: impact({ mass: 1500, velocity: 11, stopDist: 0.5, contactTime: 0.1 }).objective,
    fields: [
      { key: "mass", label: "Mass", unit: "kg", default: 1500, min: 0, step: 10 },
      { key: "velocity", label: "Impact velocity", unit: "m/s", default: 11, min: 0, step: 0.5 },
      { key: "stopDist", label: "Crush distance (0 = skip)", unit: "m", default: 0.5, min: 0, step: 0.05 },
      { key: "contactTime", label: "Contact time (0 = skip)", unit: "s", default: 0.1, min: 0, step: 0.01 },
    ],
    compute: impact,
  },
  {
    id: "torque",
    title: "Rotational energy & torque",
    category: "Rotation",
    objective: torque({ rpm: 1500, mass: 50, radius: 0.3, spinDownTime: 20 }).objective,
    fields: [
      { key: "rpm", label: "Speed", unit: "rev/min", default: 1500, min: 0, step: 10 },
      { key: "mass", label: "Mass", unit: "kg", default: 50, min: 0, step: 1 },
      { key: "radius", label: "Radius", unit: "m", default: 0.3, min: 0.01, step: 0.01 },
      { key: "spinDownTime", label: "Spin-down time (0 = skip)", unit: "s", default: 20, min: 0, step: 1 },
    ],
    compute: torque,
  },
  {
    id: "blast",
    title: "Explosion screening (TNT scaled distance)",
    category: "Explosion (screening)",
    objective: blast({ tntKg: 10, distance: 30 }).objective,
    fields: [
      { key: "tntKg", label: "TNT-equivalent mass", unit: "kg", default: 10, min: 0.1, step: 1 },
      { key: "distance", label: "Stand-off distance", unit: "m", default: 30, min: 0.5, step: 1 },
    ],
    compute: blast,
  },
];

export function getCalculator(id: string): Calculator | undefined {
  return CALCULATORS.find((c) => c.id === id);
}
