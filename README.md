# SkillGraph AI

SkillGraph AI is a Next.js App Router application for graph-native career intelligence. The UI is modeled from the provided Stitch screens, but the product behavior is real: resumes are parsed into a staging area, curated skills are committed into Neo4j, and the graph powers skill-gap analysis, related-skill exploration, career-path simulation, analytics, and mentor guidance.

The app now runs as an authenticated workspace: dashboard, graph, analytics, mentor, settings, skills, support, task, and learning-path flows are all designed to sit behind the sign-in boundary while still exposing health visibility and graceful offline handling when Neo4j is unavailable.

## Stack

- Next.js App Router
- React
- Neo4j Desktop with `neo4j-driver`
- CSS Modules
- D3.js for the live graph canvas
- Optional OpenAI enhancement for the mentor layer

## Architecture

Frontend -> App Router pages -> API routes -> service layer -> `lib/neo4j.ts` -> Neo4j Desktop

Key backend modules:

- `lib/neo4j.ts`
- `services/skill.service.ts`
- `services/recommendation.service.ts`
- `services/resume.service.ts`
- `services/ai.service.ts`
- `services/user.service.ts`

## Local setup

1. Install dependencies:

```bash
npm install
```

2. Create `C:\Users\Dhamarukanath\OneDrive\Desktop\fsddbmsproject_1\.env.local` from `.env.example` and set your Neo4j Desktop credentials.

3. Start Neo4j Desktop and make sure the database is running on `bolt://localhost:7687`.

   If Neo4j is not actively running, the graph-backed APIs will stay in an offline/degraded state and `npm run seed` / `npm run import:*` will fail with connection errors.

4. Fetch the official-source raw datasets into `data/raw`:

```bash
npm run fetch:data
```

5. Seed the starter graph:

```bash
npm run seed
```

6. Import the bundled official-source snapshots into Neo4j:

```bash
npm run import:skills
npm run import:jobs
```

7. Run the app:

```bash
npm run dev
```

## Official dataset import

The repo now includes a fetch script that populates `data/raw` with official-source dataset files and snapshots:

- O*NET `Occupation Data.txt`
- O*NET `Skills.txt`
- Stack Overflow 2024 survey ZIP and extracted CSVs
- A generated `stackoverflow-trends.csv`
- An ESCO API-based skill snapshot in `esco-skills.csv`

You can refresh those files at any time with:

```bash
npm run fetch:data
```

### ESCO skills

Expected files:

- `data/raw/skills_en.csv` or `data/raw/esco-skills.csv`
- `data/raw/skillSkillRelations_en.csv` or `data/raw/esco-skill-relations.csv`
- Optional trend overlay: `data/raw/stackoverflow-trends.csv`

Run:

```bash
npm run import:skills
```

### O*NET jobs and skill requirements

Expected files:

- `data/raw/Occupation Data.txt` or `data/raw/onet-occupations.csv`
- `data/raw/Skills.txt` or `data/raw/onet-skills.csv`

Run:

```bash
npm run import:jobs
```

## Main routes

Pages:

- `/`
- `/knowledge-graph`
- `/skill-gap`
- `/career-path`
- `/resume-parse`
- `/ai-mentor`
- `/analytics`
- `/settings`
- `/support`

API:

- `/api/user`
- `/api/health`
- `/api/skills`
- `/api/resume`
- `/api/recommendations`
- `/api/career-path`
- `/api/analytics`
- `/api/mentor`
- `/api/settings`
- `/api/support`
- `/api/dashboard`
- `/api/tasks`
- `/api/learning-path`

## Resume parsing flow

1. Upload a `PDF`, `DOCX`, or `TXT` resume through `/resume-parse`.
2. The server extracts text, detects known skills from the graph taxonomy, and builds projects and experience summaries.
3. Parsed skills appear in the staging panel with confidence and source-section metadata.
4. `Commit to Graph` merges the selected skills into Neo4j and links project/experience evidence back to the user.

## Notes

- `npm run fetch:data` downloads the O*NET text files and the Stack Overflow 2024 survey archive from official sources, then generates a local trends CSV for import.
- ESCO CSV downloads are gated on the official site, so the fetcher builds a local ESCO snapshot from the official ESCO API and stores it in `data/raw/esco-skills.csv`.
- The mentor layer is graph-grounded first. If `OPENAI_API_KEY` is present, the response wording can be enhanced, but the graph analysis still drives the answer.
- The mentor service now prefers Gemini when `GEMINI_API_KEY` is configured, falls back to OpenAI when `OPENAI_API_KEY` is present, and ultimately falls back to deterministic graph-grounded guidance if no provider is available.
- Neo4j schema constraints are created automatically by `npm run seed` and the import scripts.
- Settings now persist graph visualization, notifications, target-role preferences, and optional Gemini key metadata in Neo4j-backed `UserSettings`.
- Stored Gemini keys are not echoed back to the client. The settings API exposes configuration state without leaking the saved key value.
- The settings export flow is live at `/api/user?export=true` and returns a JSON snapshot of the authenticated user graph.
- Health/support flows are hardened to report Neo4j downtime clearly instead of silently failing.
