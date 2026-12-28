# IncidentFlow — IT Incident Management System

**Prasad Sanjay Kulkarni** · Software Developer Intern technical assessment · Frigga Cloud Labs

IncidentFlow is a MERN application for reporting IT incidents, assigning ownership and tracking recovery. An operator can find a critical outage, update its status, record the repair and reopen the incident if the problem returns.

[Run locally](#run-locally) · [Screenshots](#application-screenshots) · [API guide](server/API.md) · [QA report](docs/testing.md) · [Code0 review log](docs/code0-usage.md)

![Dashboard showing 20 fictional incidents, two unresolved critical incidents and the five most recent reports](docs/screenshots/dashboard.png)

## Problem and proposed solution

When a failed backup is reported in chat and investigated in a spreadsheet, the next shift may know that the job failed but have no record of who owns the repair or whether a restore was verified. Two operators can also edit an old copy of the same report and lose each other’s changes.

IncidentFlow keeps the report, assignee, current status and resolution together in MongoDB. The dashboard highlights unresolved critical incidents. Version checks detect stale edits, and every new resolution requires an explicit explanation of the repair.

**Deployment scope.** This is a trusted local-development demonstration. The API binds to loopback and has no authentication or authorization. Do not expose the running application publicly without access controls. Use fictional data when evaluating it.

## Core features

- **Triage.** View totals by status, unresolved critical incidents, priority and category distributions, and the five newest reports. Chart links open filtered lists.
- **Investigation.** Search titles and descriptions, combine status, category and priority filters, sort by creation date and page through server results.
- **Incident management.** Create, inspect, edit, assign and delete incidents. The UI validates inputs, confirms permanent deletion and reports loading, empty and error states.
- **Recovery.** Open and In Progress incidents can move between those states or become Resolved. A Resolved incident can reopen only to Open. Reopening clears the resolution time and preserves prior notes for reference.
- **Concurrent editing.** A stale save returns HTTP 409. The editor asks the user to reload the latest record before trying again.

## Technology stack

| Layer | Tools |
| --- | --- |
| Client | React 19, React Router 7, Axios, Tailwind CSS 4, Lucide React, Inter |
| API | Node.js, Express 5, CORS, dotenv |
| Persistence | MongoDB and Mongoose 9 |
| Development and QA | Vite 8, Oxlint, nodemon, Node test runner, Playwright Core and Chrome |

## Application architecture

```mermaid
flowchart LR
  subgraph Client["React client"]
    Pages["Router, pages and forms"] --> Hooks["Request hooks"]
    Hooks --> Axios["Axios API service"]
  end
  subgraph API["Express API"]
    Routes["Routes and ID validation"] --> Incidents["Incident controller"]
    Routes --> Stats["Statistics controller"]
    Incidents --> Model["Mongoose Incident model"]
    Stats --> Model
    Routes -.-> Errors["JSON error middleware"]
    Incidents -.-> Errors
    Stats -.-> Errors
  end
  Axios <-->|HTTP /api| Routes
  Model <-->|Reads, saves and aggregation| DB[("MongoDB incidents")]
```

The API connects to MongoDB before opening its listener. PATCH requests carry the original document version. The controller checks that version and the requested status transition, then Mongoose validates the updated document and checks for concurrent writes during the save.

### Project structure

```text
IncidentFlow/
├── README.md
├── .gitignore
├── client/
│   ├── public/flow.svg
│   ├── src/
│   │   ├── components/
│   │   │   ├── incidents/     IncidentForm.jsx, Table.jsx
│   │   │   ├── layout/        Layout.jsx
│   │   │   └── ui/            Shared.jsx
│   │   ├── hooks/             useRequest.js
│   │   ├── pages/             Dashboard, Incidents, Editor, Details
│   │   ├── services/          api.js
│   │   ├── utils/             incidents.js
│   │   └── App.jsx, main.jsx, App.css, index.css
│   ├── tests/browser.test.js
│   ├── index.html, vite.config.js, .oxlintrc.json
│   └── .env.example, package.json, package-lock.json
├── server/
│   ├── config/                db.js, startup.js
│   ├── controllers/           incidentController.js, statsController.js
│   ├── middleware/            errorMiddleware.js, HttpError.js
│   ├── models/                Incident.js
│   ├── routes/                incidentRoutes.js, statsRoutes.js
│   ├── tests/                 incident.test.js, startup.test.js
│   ├── API.md, server.js
│   └── .env.example, package.json, package-lock.json
└── docs/
    ├── screenshots/
    ├── testing.md
    └── code0-usage.md
```

## Run locally

### Prerequisites

Use Node.js 22.13.1 and npm 10.9.2 to reproduce the tested setup. Start a local MongoDB server on port 27017. Google Chrome is needed only for the browser suite. The commands below use PowerShell from the repository root after cloning or extracting the project.

### 1. Install dependencies

```powershell
npm.cmd --prefix server ci
npm.cmd --prefix client ci
```

The client and server have separate lockfiles. There is no root npm package.

### 2. Configure MongoDB and the API

Copy the examples on first setup. These commands leave existing configuration intact.

```powershell
if (!(Test-Path server/.env)) { Copy-Item server/.env.example server/.env }
if (!(Test-Path client/.env)) { Copy-Item client/.env.example client/.env }
```

[Server example](server/.env.example) for `server/.env`

```dotenv
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/incidentflow
CLIENT_ORIGIN=http://localhost:5173
```

The default connection uses the local `incidentflow` database and `incidents` collection. MongoDB creates them as the application persists data. No seed step is required. If MongoDB requires credentials, configure them only in the ignored server environment file. The test suites use separate local databases and require permission to create and drop them.

### 3. Configure the client

[Client example](client/.env.example) for `client/.env`

```dotenv
VITE_API_URL=http://localhost:5000/api
```

Keep the `/api` suffix. Vite exposes `VITE_` values to the browser, so never put credentials there. If you change ports, match `CLIENT_ORIGIN` to the exact frontend origin and `VITE_API_URL` to the API address. Restart the affected processes.

### 4. Start both processes

In one terminal, start the backend.

```powershell
npm.cmd --prefix server run dev
```

Open [the health endpoint](http://localhost:5000/api/health) and check for `{"success":true,"message":"IncidentFlow API is running"}`.

In a second terminal, start Vite.

```powershell
npm.cmd --prefix client run dev
```

Open [IncidentFlow](http://localhost:5173). A new database shows an empty dashboard. To try the workflow, create a fictional Database incident, mark it In Progress, resolve it with notes, then reopen it and check the timestamp.

## API summary

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Check API availability |
| POST | `/api/incidents` | Create a report, defaulting to Open |
| GET | `/api/incidents` | Search, filter, sort and paginate |
| GET | `/api/incidents/:id` | Retrieve an incident and its version |
| PATCH | `/api/incidents/:id` | Update fields or status using the original `__v` |
| DELETE | `/api/incidents/:id` | Permanently delete a record |
| GET | `/api/stats` | Retrieve dashboard counts and recent incidents |

Example query for the newest critical open reports

```http
GET /api/incidents?priority=Critical&status=Open&sort=desc&page=1&limit=5
```

See the [API walkthrough](server/API.md) for request bodies, responses, version handling and validation errors.

## Application screenshots

Captured in Chrome from the compiled application backed by an isolated MongoDB database. All names and incidents are fictional. The [dashboard](docs/screenshots/dashboard.png) appears at the top of this page. Select an image to inspect it at full resolution.

| All incidents | Create incident |
| --- | --- |
| [![Incident list with filters, badges and row actions](docs/screenshots/all-incidents.png)](docs/screenshots/all-incidents.png) | [![New incident form](docs/screenshots/create-incident.png)](docs/screenshots/create-incident.png) |

| Incident details | Mobile dashboard |
| --- | --- |
| [![Resolved backup incident with resolution notes](docs/screenshots/incident-details.png)](docs/screenshots/incident-details.png) | [<img src="docs/screenshots/mobile.png" alt="Dashboard at 390 pixels wide" width="165">](docs/screenshots/mobile.png) |

## Testing and quality assurance

Final local verification on 21 December 2026

| Check | Command from repository root | Observed result |
| --- | --- | --- |
| Backend tests | `npm.cmd --prefix server test` | 16 passed, 0 failed |
| Frontend lint | `npm.cmd --prefix client run lint` | Exit 0, no diagnostics |
| Production build | `npm.cmd --prefix client run build` | Vite build succeeded |
| Chrome integration | `npm.cmd --prefix client run test:browser` | 4 passed, including the parent test |

The backend coverage rerun measured **99.01% lines, 91.91% branches and 93.94% functions**. The Chrome script rebuilds the frontend and runs the same browser tests used for final verification. Tests use isolated databases. See [testing.md](docs/testing.md) for commands, expected behavior, observed results and verification limits.

## AI development experience with Code0

Code0 reviewed the working tree and proposed changes. Implementation decisions and test execution were separate steps. Four reviews illustrate how the feedback affected the project.

| Code0 activity | Recommendation and independent outcome |
| --- | --- |
| Architecture review | Code0 recommended separating HTTP, persistence and UI responsibilities. The project adopted dedicated routes, controllers, models and reusable client components while keeping the simpler existing folder layout. |
| Backend foundation | Code0 flagged unrestricted listing, uncapped strings and startup failure handling. The API caps page size at 100. Boundary tests and a real occupied-port test passed. |
| CRUD and lifecycle review | Code0 distinguished allowed status values from legal transitions and flagged dashboard assumptions. HTTP tests verified fresh notes on re-resolution and consistent totals with malformed fixtures. |
| Detailed audit and coverage review | Code0 identified missing diagnostics and gaps in edge-case coverage. A forced aggregation failure produced a sanitized log event and a generic HTTP 500. Access control and large-scale query performance remain open. |

Independent QA also reproduced stale writes and invalid page numbers. Two browser pages verified conflict guidance, and a filtered pagination test verified recovery after deleting the last row. The [Code0 usage log](docs/code0-usage.md) preserves the prompts, findings and verification history.

## Known limitations and future improvements

- **Access control.** Reporter and assignee names are free text. Introduce authenticated identities, permissions and audit history before shared deployment.
- **Data quality.** Dashboard calculations exclude records with missing or invalid statuses. The unfiltered list can contain more records. Review legacy data before any migration.
- **Scale.** Literal substring searches, exact counts and deep offset pages may scan many records. Measure representative workloads before choosing indexes, dedicated search or cursor pagination.
- **Verification scope.** Automated browser checks used Chrome. Manual keyboard, screen-reader, real-device, Firefox and Safari testing remain pending.

**Developer** · Prasad Sanjay Kulkarni
