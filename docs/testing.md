# IncidentFlow QA report

## Reliability regression review · 21 December 2026

**Trusted local-development demonstration only. Do not deploy publicly without appropriate authentication, authorization and network controls.** The API remains bound to `127.0.0.1`. Advanced search and access controls are deferred.

### Final submission check

The final Windows run repeated the backend suite, coverage, lint, Vite build and Chrome automation. All checks in the table below passed. After the explicit build, the browser command was `node --test tests/browser.test.js` from `client/`. The npm script below combines these steps. Counts include parent tests. The coverage run repeats the backend tests and does not add distinct test cases.

Fresh dependency installs were checked separately on Windows. An initial cache-preferred client install failed to resolve picomatch. Refreshing registry metadata succeeded. The final client lockfile restores optional platform packages and missing registry metadata without changing existing versions. A fresh install, lint and build passed with the project ignore rules included. The server lockfile also installed successfully. Other operating systems were not tested.

Five [screenshots](screenshots/) were captured from the compiled application at desktop and mobile viewport sizes using an isolated database containing 20 fictional incidents. The temporary database was removed after capture. Screenshots demonstrate the UI and are not physical-device certification.

### Repeatable checks

Use Node.js 22.13.1, npm 10.9.2, a running local MongoDB on port 27017 and installed Google Chrome. Install locked dependencies with `npm.cmd --prefix server ci` and `npm.cmd --prefix client ci` on a fresh checkout. Run the following from the project root in PowerShell.

```powershell
npm.cmd --prefix server test
Set-Location server
node --test --experimental-test-coverage '--test-coverage-exclude=tests/**'
Set-Location ..
npm.cmd --prefix client run lint
npm.cmd --prefix client run test:browser
```

The browser command runs `npm run build` before Node launches headless Chrome using Playwright Core. The [browser test](../client/tests/browser.test.js) serves the compiled client and actual Express application on ephemeral loopback ports. It redirects API requests to the isolated listener and blocks unrelated traffic. Use the default client API path `/api` for this test. Each database-backed suite generates a unique local database and verifies its name before dropping it. No demonstration data was used for destructive tests.

| Check | Expected | Observed | Status |
| --- | --- | --- | --- |
| [Backend](../server/tests/incident.test.js) and [startup](../server/tests/startup.test.js) | All discovered tests pass | 16 passed, 0 failed, 0 skipped, including nested tests | Pass |
| Experimental backend coverage | Same suite passes with source metrics | 16 passed. Lines 99.01%, branches 91.91%, functions 93.94%. Node emitted an experimental glob warning. | Pass |
| Frontend lint | No diagnostics | Oxlint exited 0 | Pass |
| Production build | Compiled assets generated | Vite succeeded and Chrome loaded the compiled application | Pass |
| Automated Chrome integration | All browser checks complete | 4 passed, 0 failed, 0 skipped, counting the parent test and three subtests | Pass |

Coverage excludes test files and measures backend execution only. No coverage threshold was imposed. The first browser run read the status options before the edit form finished loading. The test now waits for the control before checking the options. The rerun passed.

### What changed and what was verified

| Finding | Expected behavior | Observed evidence | Result |
| --- | --- | --- | --- |
| QA-1 stale writes | Require the version from the original snapshot. Reject stale writes with 409. | Missing or malformed `__v` returned 400. Concurrent requests with the same version produced one 200 and one 409. Two browser pages confirmed stale edits and a stale status dialog showed reload guidance. Reload displayed the winning value. | Pass |
| F6 dashboard | Apply one valid-status filter to all facets. Count Critical only when Open or In Progress. | Missing, null, unknown and array statuses left every facet equal to the valid baseline. Raw records matched before and after. The normal six-record fixture returned four unresolved Critical incidents. | Pass |
| Pagination | Clamp to the last available page, preserve filters and avoid invalid empty pages. | Chrome corrected filtered page 99 to 2 with 11 records. Deleting its sole row returned to page 1 with the category retained. Empty lists returned page 1, zero total pages and no pager. | Pass |
| F3 startup | Reject invalid ports and origins. Handle occupied ports and configuration failures safely. | Config tests covered boundaries, schemes, paths and credentials. Child processes exited 1 on invalid settings, missing or malformed database configuration and an occupied port. The listener bound to loopback. | Pass |
| F2 field limits | Accept 100 characters for reporter and assignee and 2,000 for notes. Reject one more. | POST and PATCH accepted exact boundaries and rejected excess with 400. Readback preserved valid values. Chrome displayed all three field errors. | Pass |
| F7 diagnostics | Log only controlled metadata and send generic 500 JSON. | Forced aggregation error produced one structured event. The submitted marker and stack were absent. The client received `Internal server error`. | Pass |
| F4 lifecycle | Allow Open ↔ In Progress, either active status → Resolved and Resolved → Open. Require explicit nonblank notes each time. | Rejected Resolved → In Progress, missing and blank notes. Unchanged status edits kept the timestamp. Reopening cleared it and the next resolution assigned a new time. Chrome checked both controls, blank re-resolution inputs and save with fresh notes. | Pass |

**Contract changes.** [API documentation](../server/API.md) includes updated PATCH examples. Retained notes are historical context. A new request must explicitly supply notes, even if the user retypes the same explanation. The dashboard excludes malformed statuses without modifying records, so the full list can contain more records than the dashboard. Page correction follows the server response. No background migration or deletion was performed.

**Remaining limits.** The frontend and API must be updated together because old PATCH clients omit the version. The new validation does not repair old records. Historical oversized fields may require correction when editing. The new suite does not certify performance, role enforcement, accessibility, physical-device behavior or cross-browser support. No manual browser sign-off was performed.

---

## Historical QA baseline before the fixes

The following original results and proposed remedies describe the earlier build. The regression review above supersedes the old failure statuses and temporary test instructions. Historical line numbers refer to the code at that time.

**21 December 2026 · Local Windows environment · Node.js 22.13.1 · npm 10.9.2**

The six existing backend tests, frontend lint and production build passed. Automated Chrome checks passed for normal workflows. Additional probes reproduced failures in dashboard reconciliation, out-of-range pagination and startup handling. A stale edit can also overwrite a newer value. Keep the current unauthenticated application on a trusted local machine.

No application fixes were applied. This report separates regression results, additional checks against proposed quality criteria, source inspection and pending manual work. A **Fail** below means an observed quality criterion failed, even when the current API permits the behavior.

## Commands and isolation

Run from the repository root in PowerShell with dependencies installed and local MongoDB available. The [backend test harness](../server/tests/incident.test.js#L28-L41) connects to a new UUID-named database on loopback, starts an ephemeral HTTP listener and checks the database name before cleanup. The additional HTTP, browser and startup checks used separate randomly named databases with the same cleanup guard. Browser requests were intercepted and sent to the isolated Express listener. No demonstration or production records were used for writes or deletion.

```powershell
npm.cmd --prefix server test
npm.cmd --prefix client run lint
npm.cmd --prefix client run build
Set-Location server
node --test --experimental-test-coverage '--test-coverage-exclude=tests/**'
Set-Location ..
```

| Automated check | Expected | Observed | Status |
| --- | --- | --- | --- |
| Backend test discovery | All tests pass | 6 passed, 0 failed, 0 skipped. Two top-level tests include four nested tests. | Pass |
| Oxlint | Exit 0 without diagnostics | Exit 0, no diagnostics | Pass |
| Vite production build | Emit deployable assets | Exit 0, built in 1.20 s. Main JS 347.46 kB, 113.10 kB gzip. | Pass |
| Node experimental coverage | Report backend source coverage excluding tests | 94.78% lines, 91.49% branches, 88.89% functions. Experimental glob warning. | Pass |

Coverage is for a rerun of the same suite. It excludes the separate probes and frontend. There is no coverage threshold. The suite did not cover startup lines 19–29 or the generic 500 return in error middleware.

## Existing automated tests

| [Test source](../server/tests/incident.test.js) | Expected | Observed | Status |
| --- | --- | --- | --- |
| Schema, lines 15–26 | Reject blank required text, excessive lengths and invalid enums | Rejections matched fields. Title 100 and description 2,000 accepted. | Pass |
| HTTP lifecycle, lines 28–74 | Health 200, creation 201, default Open, validate partial changes | Blank notes rejected. Resolution timestamp set, unchanged by priority edit, cleared on reopen. Assignee persisted. | Pass |
| Invalid requests, lines 76–96 | Reject invalid IDs, malformed JSON, unexpected fields and bad queries. Distinguish missing IDs. | 400 for invalid requests, 404 for absent records. Malformed JSON returned a sanitized message. | Pass |
| Queries, lines 109–119 | Literal case-insensitive search across both fields, combined filters, stable sort and paging | Correct matched IDs, counts, page metadata, literal metacharacters and empty later page | Pass |
| Stats, lines 121–129 | Count valid fixtures and return five newest records | 6 total, 4 open, 1 in progress, 1 resolved, 4 critical unresolved. Category, priority and recent ID order matched. | Pass |
| Delete, lines 131–139 | Return deleted IDs, then missing record and empty dashboard | Deletes returned 200, subsequent lookup 404, total 0 and empty recent list | Pass |

## API contract review

Static comparison used the [API guide](../server/API.md), [router](../server/routes/incidentRoutes.js), [schema](../server/models/Incident.js), [Axios service](../client/src/services/api.js) and [client validation](../client/src/utils/incidents.js). The following contracts aligned for valid records.

| Operation | Server contract | Client handling |
| --- | --- | --- |
| GET /api/health | `success` and `message` | Connection indicator uses the response envelope directly. |
| POST /api/incidents | 201 with `data._id` | [Form](../client/src/components/incidents/IncidentForm.jsx) sends editable fields, defaults category to Other and priority to Medium, and opens the created record. |
| GET /api/incidents | `data` array and `pagination` containing page, limit, total and totalPages | [List](../client/src/pages/Incidents.jsx) sends search, category, priority, status, sort, page and limit. Server defaults to 10, maximum 100. |
| GET and PATCH /api/incidents/:id | 200 with one record. PATCH accepts strings and saves the full validated document. | [Details](../client/src/pages/Details.jsx) and editor use the same enums and note requirement. Server owns timestamps. |
| DELETE /api/incidents/:id | 200 with deleted ID in `data` | [Confirmation dialog](../client/src/components/incidents/Table.jsx) refreshes the list or leaves the deleted record. |
| GET /api/stats | Five counts, two grouped objects and `recentIncidents` | [Dashboard](../client/src/pages/Dashboard.jsx) reads the returned counts and record list. See F6 for malformed stored records. |
| Errors | `success: false` with `error` | Axios displays client errors and replaces network and server failures with safe messages. |

[Request hooks](../client/src/hooks/useRequest.js) cancel obsolete reads and lock mutations. The list debounces search by 320 ms. Forced out-of-order responses remain untested.

## Additional automation

These checks ran separately from the repository suite. PowerShell piped temporary JavaScript into `node` from `server/` for the HTTP and startup probes. The Chrome command ran from the repository root.

```powershell
node "$env:TEMP/incidentflow-check/check.cjs"
```

The browser script and Playwright Core installation were temporary and are not repository dependencies. The command records the local run and requires that harness. To repeat independently, serve the compiled client with SPA fallback, point all API calls exclusively at a fresh test instance and follow the fixture steps below. Never run destructive checks against the default application database.

### Browser automation · Headless Chrome 159.0.8154.110

The harness served `client/dist` locally with 12 schema-valid fixtures. These were automated checks, not manual browser sign-off.

| Exercise | Expected | Observed | Status |
| --- | --- | --- | --- |
| Dashboard → list → next page | Recent title visible and two pages available | Recent title found, pages 1 and 2 displayed. Selecting 20 rows showed all 12. | Pass |
| Search VPN, apply High, clear, then combine Network and Open with ascending sort | Two matches, then none, reset, then two matches | Counts and empty state matched. Exact sort order checked in backend tests. | Pass |
| Submit blank form, then double-click valid create | Required error, one new record | Error visible and database count for the new title was one | Pass |
| Edit assignee, resolve without then with notes, reopen | Reject blank notes, display saved notes, return to Open | All expected UI states appeared | Pass |
| Cancel deletion, then confirm deletion of a test record | Cancellation preserves count. Confirmed record becomes unavailable. | 12 records after cancel. Deleted detail URL showed Incident not found. | Pass |
| Unknown route, mobile menu, interrupted stats request | Not-found view, navigation and retry recover | All three states observed | Pass |
| Dashboard, list, create, detail and edit at widths 320, 390, 768, 1024, 1280 and 1440 px | No document-level horizontal overflow | No excess scroll width reported | Pass |
| Open `/incidents?page=99` with 12 records | Show a valid page or explain the invalid page | “No matching incidents” and “Page 99 of 2”. Previous recovered page 2. | **Fail** |

### HTTP, data and startup probes

| ID | Expected or question | Observed | Status |
| --- | --- | --- | --- |
| F1 | Can anonymous clients access data? | Requests without credentials read, created, edited and deleted isolated records. | Local design, deployment risk |
| F2 | Are reporter, assignee and notes capped individually? | PATCH accepted 3,000 characters in each field together, HTTP 200. | Open |
| F3 | Fail safely on bad port, unavailable database, occupied port and invalid origin | Nonnumeric port and unreachable MongoDB exited 1 with generic startup message. Occupied port exited 1 with uncaught EADDRINUSE stack. Invalid origin reached listening state before harness shutdown. | **Fail** for occupied port handling and origin validation |
| F4 | Resolve twice and check note reuse | Open → Resolved → In Progress → Open → Resolved returned 200 per change. Leaving Resolved cleared the timestamp. Retained notes permitted a new timestamp on second resolution. | Pass under current rules |
| F5 | Inspect plan for filtered substring search ordered by creation time and ID | Fresh collection had only the ID index. Query plan contained COLLSCAN. | Observed, scale unverified |
| F6 | Reconcile totals with status buckets | One valid Open Critical record plus two direct Critical fixtures with missing and unknown status yielded total 3, open 1, in progress 0, resolved 0 and critical unresolved 3. | **Fail** for malformed data |
| F7 | Return safe 500 and record diagnostics | Temporarily throwing from aggregation in the isolated process produced only a generic 500 JSON response. No request error logging in middleware. | Pass for masking, logging open |
| F8 | Check optional-field clearing by reading back each PATCH | Omission preserved assignee. Null returned 400, spaces returned 200 and stored an empty string. Reopening with empty notes cleared them. | Observed, policy open |
| QA-1 | Detect stale same-field edits | Two reads saw version 0. Sequential title updates A and B both returned 200. Final title B replaced A without warning. | **Fail** against stale-edit protection criterion |

## Recommended fixes in priority order

1. **Before network deployment**, enforce identity and permissions on both routers, including full recent records in statistics. Keep loopback binding until access is controlled. CORS does not authenticate callers. This was a source and local behavior review, not a penetration test.
2. **Protect edits (QA-1).** [Update](../server/controllers/incidentController.js#L72-L76) reloads the document on each request. Mongoose optimistic concurrency only protects overlapping server saves. Carry a version precondition from the original read, reject stale writes and offer reload before retrying.
3. **Reconcile statistics (F6).** [Aggregation](../server/controllers/statsController.js#L13-L36) counts every status group and treats anything other than Resolved as unresolved. Define one valid-status policy for all facets, explicitly count Open and In Progress for critical incidents, and report invalid records separately. Add a regression fixture before any migration.
4. **Handle startup errors (F3).** Validate origin and port, handle listener errors through the startup failure path and log a sanitized diagnostic. The observed stack was process output, not an HTTP response.
5. **Correct list navigation.** When totalPages is positive and the requested page exceeds it, replace the URL with the last valid page while preserving filters. Test direct links and deletions that shrink the page count.
6. **Harden remaining boundaries.** Agree string limits and optional clearing rules, document transition and note-reuse policy, and add redacted server diagnostics. Measure representative queries before adding indexes or changing pagination. See the [Code0 register](code0-usage.md#unresolved-findings-and-recommended-follow-up).

## Manual verification still required

No hands-on browser walkthrough was performed in this QA run. Each item below is **Pending Verification**.

- Use keyboard-only navigation and a screen reader to check field errors, confirmation focus, Escape, focus return and toast announcements.
- Check real mobile devices, Safari and Firefox for touch targets, zoom, long text wrapping and date formatting.
- With isolated data, test simultaneous edits in two browser tabs, rapid searches on a slow connection and recovery from interrupted writes.
- Measure performance on representative volumes and deep pages. No production data quality, load, deployment or role-based authorization sign-off is implied.
