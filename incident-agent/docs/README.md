# Incident Investigation Agent — Documentation

This folder is the written documentation for the system. An in-app, browser-friendly
version of the same material is at **`/docs`** in the running app.

| Doc | Contents |
|---|---|
| [00-initial-instructions.md](00-initial-instructions.md) | The original mission and full operating prompt that defines the agent. |
| [01-architecture.md](01-architecture.md) | System architecture, layers, the end-to-end workflow diagram and request flow. |
| [02-components.md](02-components.md) | Every component, its role, and its inputs / outputs. |
| [03-manual.md](03-manual.md) | User & operator manual — how to run and use the system. |
| [04-changelog.md](04-changelog.md) | Everything developed, phase by phase. |
| [05-backlog.md](05-backlog.md) | Backlog / TODO (incl. backend API protection). |

## What this system is

A web application that supports a **full, end-to-end major-incident investigation**:
evidence intake → case + evidence management → physics analysis → 3D reconstruction →
AI root-cause analysis → investigation report.

It separates fact from assumption, shows every formula with units and uncertainty,
generates 3D reconstructions *from* the physics (never hand-animated), flags where
specialist validation is required, and assigns no blame. **All outputs are
decision-support only** and must be reviewed by qualified human investigators,
engineers and site leadership before any formal use.

## Repository layout

```
incident-agent/
├─ app/            Next.js routes (pages + the standalone agent API route)
├─ components/     React components (Nav, SceneViewer, PhysicsCard, AttachToCase, WorkflowDiagram)
├─ lib/            Shared logic (api client, physics, report, reconstruct, intake, methodology, docs)
├─ backend/        FastAPI service (physics, cases, storage, agent) + Supabase schema
└─ docs/           This documentation
```

See the top-level [`../README.md`](../README.md) for quick-start commands.
