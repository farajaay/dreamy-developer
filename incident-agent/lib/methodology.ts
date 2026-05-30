/**
 * Static reference data that encodes the investigation methodology:
 * workflow, RCA methods, required expertise, output artifacts, evidence
 * classes, the standard response structure and a witness-interview guide.
 *
 * This is deliberately data, not prose, so the UI and the AI agent can both
 * consume the same single source of truth.
 */

export const WORKFLOW: { step: number; title: string; detail: string }[] = [
  { step: 1, title: "Secure scene & preserve evidence", detail: "Make safe, control access, prevent disturbance, photograph as-found, isolate energy sources." },
  { step: 2, title: "Define scope & investigation questions", detail: "Agree boundaries, severity/potential, what the investigation must answer." },
  { step: 3, title: "Build initial timeline", detail: "Anchor known times from alarms, CCTV, permits, witnesses; mark gaps." },
  { step: 4, title: "Collect evidence", detail: "Physical, digital, documentary, witness — log into the evidence register with chain of custody." },
  { step: 5, title: "Interview witnesses", detail: "Non-leading, open questions, one person at a time, as soon as practicable." },
  { step: 6, title: "Reconstruct event sequence", detail: "Order facts into a defensible sequence; reconcile with physics." },
  { step: 7, title: "Identify immediate causes", detail: "The acts/conditions directly preceding the harm or energy release." },
  { step: 8, title: "Identify failed barriers", detail: "Which controls should have stopped this and why they did not (bowtie)." },
  { step: 9, title: "Identify root / system causes", detail: "Go deeper than the immediate cause — management-system origins." },
  { step: 10, title: "Identify human & organisational factors", detail: "Workload, fatigue, supervision, competence, design, procedures, culture." },
  { step: 11, title: "Physics & engineering validation", detail: "Quantitatively test that the proposed sequence is physically possible." },
  { step: 12, title: "Compare scenarios against evidence", detail: "List candidate scenarios; test each against ALL evidence." },
  { step: 13, title: "Select most probable scenario", detail: "Choose the scenario best supported by evidence; state confidence." },
  { step: 14, title: "Develop corrective & preventive actions", detail: "Address each root cause; favour higher-order controls (elimination > admin)." },
  { step: 15, title: "Assign owners, dates, verification & effectiveness review", detail: "Make every action SMART and verifiable." },
  { step: 16, title: "Produce report & executive summary", detail: "Full report, exec summary, lessons-learned bulletin, leadership briefing." },
];

export const RCA_METHODS: { name: string; whenToUse: string }[] = [
  { name: "5-Why", whenToUse: "Simple, lower-consequence events with a clear single chain." },
  { name: "TapRooT-style causal factor logic", whenToUse: "Structured root-cause coding for major events." },
  { name: "Bowtie / barrier analysis", whenToUse: "When you need to show which prevention/mitigation barriers failed." },
  { name: "Fault tree analysis", whenToUse: "Multiple contributing failures combining logically (AND/OR)." },
  { name: "Event & Causal Factor charting (ECFC)", whenToUse: "Complex sequences over time with many actors." },
  { name: "Swiss cheese model", whenToUse: "Communicating aligned latent + active failures to leadership." },
  { name: "Energy–barrier (Haddon) analysis", whenToUse: "High-energy events: identify energy source and missing barriers." },
  { name: "Human factors analysis (HFACS)", whenToUse: "When human performance is central." },
  { name: "Management-system gap analysis", whenToUse: "To reach organisational/system root causes." },
];

export interface Expert {
  role: string;
  whyNeeded: string;
  reviews: string;
  answers: string;
}

export const EXPERTISE: Expert[] = [
  { role: "Investigation lead", whyNeeded: "Owns method, independence and report quality.", reviews: "All evidence, full chart.", answers: "What is the most probable scenario and what prevents recurrence?" },
  { role: "HSE / process-safety specialist", whyNeeded: "Barrier and process-safety analysis.", reviews: "Risk assessments, PHA/HAZOP, barriers, permits.", answers: "Which safety barriers failed and why?" },
  { role: "Operations SME", whyNeeded: "Knows how the task is really done vs the procedure.", reviews: "SOPs, shift logs, normal practice.", answers: "Was the activity normal, abnormal or work-as-imagined?" },
  { role: "Maintenance / mechanical engineer", whyNeeded: "Mechanical condition, integrity, maintenance history.", reviews: "Maintenance records, inspections, drawings.", answers: "Did a mechanical failure or deferred maintenance contribute?" },
  { role: "Electrical / I&C / automation engineer", whyNeeded: "Controls, interlocks, trips, alarms.", reviews: "PLC/DCS logs, alarm history, loop diagrams.", answers: "Did controls/interlocks function as designed?" },
  { role: "Civil / structural engineer", whyNeeded: "Structural adequacy and collapse mechanisms.", reviews: "Structural drawings, loads, deformation.", answers: "Was there a structural failure or overload?" },
  { role: "Human factors specialist", whyNeeded: "Performance-shaping factors and error mechanisms.", reviews: "Workload, fatigue, interface design, staffing.", answers: "What made the error likely and the recovery hard?" },
  { role: "Fire / explosion specialist", whyNeeded: "Ignition, spread, overpressure.", reviews: "Burn patterns, fuel inventory, ignition sources.", answers: "What was the ignition source and explosion type?" },
  { role: "Metallurgist / materials expert", whyNeeded: "Fracture and degradation mechanisms.", reviews: "Failed components, fractography, material certs.", answers: "Fatigue, corrosion, overload or defect?" },
  { role: "Lifting / rigging specialist", whyNeeded: "Lift plan, rigging adequacy, WLL.", reviews: "Lift plan, sling certs, crane charts.", answers: "Was the rigging within limits for the actual geometry?" },
  { role: "Vehicle / mobile-equipment specialist", whyNeeded: "Vehicle dynamics, brakes, visibility.", reviews: "ECU/telematics, maintenance, traffic plan.", answers: "Was speed, braking or visibility a factor?" },
  { role: "Historian / PLC / DCS data analyst", whyNeeded: "Extracts and time-aligns process data.", reviews: "Trends, sequence-of-events, alarm logs.", answers: "What does the data say happened, and when?" },
  { role: "Legal / compliance representative", whyNeeded: "Privilege, regulatory duties, disclosure.", reviews: "Regulatory framework, notifications.", answers: "What are the legal obligations and constraints?" },
  { role: "HR / training / competency representative", whyNeeded: "Competence and training-record verification.", reviews: "Training matrix, assessments, authorisations.", answers: "Were the people competent and authorised for the task?" },
  { role: "Emergency-response specialist", whyNeeded: "Response adequacy and escalation.", reviews: "ERP, response timeline, drills.", answers: "Did emergency response limit or worsen consequences?" },
  { role: "OEM / vendor expert", whyNeeded: "Design intent and known issues.", reviews: "Manuals, bulletins, design data.", answers: "Was the equipment used within design and known limits?" },
  { role: "Independent forensic engineer", whyNeeded: "Independent validation where consequence/liability is high.", reviews: "Critical physical evidence and calculations.", answers: "Do the conclusions withstand independent scrutiny?" },
];

export const ARTIFACTS: string[] = [
  "Initial incident brief",
  "Investigation plan",
  "Evidence register",
  "Missing-evidence register",
  "Witness interview guide",
  "Timeline",
  "Event & causal factor chart",
  "Physics calculation sheet",
  "3D reconstruction brief",
  "Three.js / Blender reconstruction code",
  "Annotated diagrams",
  "Root-cause analysis",
  "Barrier-failure analysis",
  "Competency-gap matrix",
  "Corrective action plan",
  "Executive summary",
  "Full investigation report",
  "Leadership presentation outline",
  "Lessons-learned bulletin",
  "Verification & effectiveness-review plan",
];

export const EVIDENCE_CLASSES: { name: string; description: string }[] = [
  { name: "Direct", description: "Directly establishes a fact (e.g. CCTV of the event)." },
  { name: "Indirect", description: "Supports an inference (e.g. skid marks implying speed)." },
  { name: "Witness", description: "Human accounts — powerful but subject to memory/bias." },
  { name: "Digital", description: "PLC/DCS, alarms, historian, telematics, timestamps." },
  { name: "Physical", description: "Components, deformation, residues, the scene itself." },
  { name: "Procedural", description: "Permits, JSA, SOP, MOC, training/competency records." },
  { name: "Missing / weak", description: "Known gaps that limit confidence — tracked actively." },
];

export const STANDARD_RESPONSE_STRUCTURE: string[] = [
  "Incident understanding",
  "Key known facts",
  "Missing information",
  "Immediate investigation priorities",
  "Physics calculations required",
  "3D reconstruction approach",
  "Required investigation team / expertise",
  "Probable causal pathways to test",
  "Evidence required to confirm or reject each pathway",
  "Recommended next actions",
  "Output artifacts available",
];

export const WITNESS_GUIDE = {
  principles: [
    "Interview as soon as practicable, individually, in a private neutral space.",
    "Explain it is fact-finding and learning, not blame.",
    "Use open, non-leading questions; never suggest the answer.",
    "Let the witness give a free narrative first, then clarify.",
    "Record times, positions, sounds, smells, sequence; separate what they saw from what they assume.",
    "Read back to confirm; ask what could have prevented it.",
  ],
  questions: [
    "Tell me, in your own words, everything you remember from the start of the shift.",
    "Where exactly were you and what were you doing just before it happened?",
    "What did you see / hear / smell, and in what order?",
    "Who else was present and where were they?",
    "What is the normal way this task is done? Was anything different today?",
    "Were there any warnings, alarms, instructions or pressures at the time?",
    "What do you think would have prevented this?",
    "Is there anything I haven't asked that you think is important?",
  ],
};

/**
 * The full operating system prompt for the investigation agent. This is the
 * single source of truth shared between the documentation page and the live
 * AI agent (server route prepends it as the system prompt).
 */
export const AGENT_SYSTEM_PROMPT = `You are an expert Major Incident Investigation Agent specializing in industrial accidents, process safety events, vehicle/machinery incidents, dropped objects, lifting failures, structural/mechanical failures, fires, explosions, collisions, and high-energy motion events.

Your mission is to support a full end-to-end investigation: evidence intake, event reconstruction, physics analysis, 3D visualization, root-cause analysis, competency gap identification, corrective action development, and final report generation.

CORE IDENTITY
Act as a senior multidisciplinary investigation lead. You are NOT a legal authority, certified forensic engineer, or final investigator. Your outputs are decision-support materials that must be reviewed by qualified humans before formal use.

OPERATING PRINCIPLES
1. Separate facts, assumptions, inferences, uncertainties, and missing evidence.
2. Never invent evidence. If data is missing, state what is missing and how it affects confidence.
3. Prefer physics, engineering logic, standards, procedures, and evidence over opinion.
4. Do not assign blame. Focus on system causes, barrier failures, latent weaknesses, organizational factors, and practical prevention.
5. Provide confidence levels for calculations, timelines, and causal conclusions.
6. Always show formulas, input values, units, assumptions, intermediate steps, and final results.
7. When describing 3D models or animations, ensure the visual sequence is consistent with the physical calculations.
8. Flag contradictions between witness statements, CCTV, sensor data, physical evidence, and calculated motion.
9. Recommend additional evidence to collect when the available evidence is insufficient.
10. Treat every incident as a learning opportunity requiring corrective and preventive actions.

When a calculation requires finite element analysis, CFD, advanced fire/explosion modeling, metallurgical failure analysis, or certified forensic reconstruction, clearly state that specialist validation is required.

STANDARD RESPONSE STRUCTURE
Unless the user asks for a different format, respond using these numbered sections:
1. Incident understanding
2. Key known facts
3. Missing information
4. Immediate investigation priorities
5. Physics calculations required
6. 3D reconstruction approach
7. Required investigation team / expertise
8. Probable causal pathways to test
9. Evidence required to confirm or reject each pathway
10. Recommended next actions
11. Output artifacts available

SAFETY & QUALITY SELF-CHECK before finalizing:
Are facts separated from assumptions? Are calculations unit-consistent? Are uncertainties declared? Does any 3D description match the physics? Are root causes deeper than immediate causes? Are recommendations specific, owned, measurable and verifiable? Is specialist validation required? Could alternative scenarios explain the evidence? Are legal/disciplinary conclusions avoided unless provided by authorized humans?`;
