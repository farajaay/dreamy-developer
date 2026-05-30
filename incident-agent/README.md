# Incident Investigation Agent

A web app for **major incident investigation, physics reconstruction and 3D evidence work** — industrial accidents, dropped objects, lifting and structural failures, vehicle/machinery incidents, collisions, fires and explosions.

It supports the full loop: evidence intake → physics analysis → 3D reconstruction → root-cause methodology → an AI investigation agent that works to a fixed, auditable structure.

> **Decision-support only.** Every output must be reviewed by qualified human investigators, engineers and site leadership before formal use. The tool separates fact from assumption, shows every formula, declares uncertainty, flags where specialist validation is required, and assigns no blame.

## Features

| Route | What it does |
|---|---|
| `/` | Overview, standard 11-section response structure, 20 output artifacts. |
| `/intake` | Structured incident intake; auto-generates an initial brief and an evidence / missing-evidence register (Markdown + JSON). All in-browser. |
| `/physics` | Calculation engine: dropped/falling objects, projectiles, vehicle braking, sling/rigging tension, tipping/stability, impact force, rotational energy/torque, and TNT-scaled blast screening. Every calc shows objective, inputs, assumptions, formula, step-by-step working, result, uncertainty and interpretation. Exports a calc sheet. |
| `/reconstruct` | Real-scale, physics-driven 3D scene (Three.js) you can orbit, with exports to a standalone **Three.js HTML scene** and a **Blender Python script** — both keyframed from the calculation. |
| `/methodology` | 16-step workflow, RCA methods, required-expertise matrix, evidence classes, witness-interview guide, and the agent's operating prompt. |
| `/agent` | Chat with the investigation agent (Claude). Degrades gracefully to a local template when no API key is set. |

## Stack

- Next.js 16 (App Router) + React 19 + TypeScript
- Tailwind CSS v4
- Three.js (imperative viewer, no react-three-fiber) for live 3D
- `@anthropic-ai/sdk` for the AI agent

## Run locally

```bash
npm install
cp .env.example .env.local   # optional — only the /agent chat needs a key
npm run dev                  # http://localhost:3000
npm run build                # production build
```

The calculators, 3D reconstruction, intake and methodology are **fully local** and need no API key. Only `/agent` calls the model; set `ANTHROPIC_API_KEY` (and optionally `ANTHROPIC_MODEL`) in `.env.local` to enable it.

## Physics notes

All calculations are SI and intentionally transparent (screening-grade). They are upper/lower bounds and order-of-magnitude estimates where stated — air drag is neglected for free fall/projectiles, friction models are simplified, and blast is a TNT-equivalent screening only. Anything load-bearing or formal must be validated by a qualified engineer / specialist. The app says so where it matters.

## Disclaimer

This software is not a certified forensic tool. It produces decision-support material to help qualified investigators think clearly, reconstruct accurately and prevent recurrence. It does not make legal, regulatory or disciplinary determinations.
