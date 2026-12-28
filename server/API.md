# IncidentFlow API

**Trusted local-development demonstration only.** Keep the loopback binding. Do not deploy publicly without authentication, authorization and appropriate network controls. CORS alone does not protect incident data.

The server accepts an integer port from 1 through 65535 (default 5000) and one HTTP or HTTPS client origin (default http://localhost:5173). Paths, credentials, queries and fragments are invalid. Use Node 22.13 or newer for the tested toolchain.

Run `npm run dev` from the server directory with MongoDB available. If the server is already running, use it directly. Run `npm test` for automated checks. Tests create and drop a unique database on local MongoDB port 27017, independent of the configured application database.

## Manual walkthrough

Run these commands in order in a second PowerShell terminal. They create one real incident in the configured database and delete that incident at the end.

```powershell
$api = 'http://localhost:5000/api'
$json = 'application/json'
Invoke-RestMethod "$api/health"

$body = @{
  title = 'Checkout timeout'
  description = 'Database connection timed out'
  priority = 'Critical'
  category = 'Database'
  reportedBy = 'Sam'
} | ConvertTo-Json
$created = Invoke-RestMethod "$api/incidents" -Method Post -ContentType $json -Body $body
$created.data
$item = "$api/incidents/$($created.data._id)"
Invoke-RestMethod $item

$changes = @{ __v = $created.data.__v; status = 'In Progress'; assignedTo = 'Alex' }
$progress = Invoke-RestMethod $item -Method Patch -ContentType $json -Body ($changes | ConvertTo-Json)
$list = Invoke-RestMethod "$api/incidents?search=checkout&priority=Critical&category=Database&status=In%20Progress&sort=desc&page=1&limit=5"
$list | ConvertTo-Json -Depth 6
(Invoke-RestMethod "$api/stats").data | ConvertTo-Json -Depth 6

# Expect HTTP 400 for missing notes. PowerShell displays an error.
$changes = @{ __v = $progress.data.__v; status = 'Resolved' }
Invoke-RestMethod $item -Method Patch -ContentType $json -Body ($changes | ConvertTo-Json)

# Check that resolvedAt appears on resolution and disappears on reopening.
$changes.resolutionNotes = 'Restored database connection'
$resolved = Invoke-RestMethod $item -Method Patch -ContentType $json -Body ($changes | ConvertTo-Json)
$resolved.data
$changes = @{ __v = $resolved.data.__v; status = 'Open' }
(Invoke-RestMethod $item -Method Patch -ContentType $json -Body ($changes | ConvertTo-Json)).data
Invoke-RestMethod $item -Method Delete
Invoke-RestMethod $item  # Expect HTTP 404
```

## Response examples

POST returns 201. GET and PATCH return 200. A single incident response looks like this (additional fields appear when populated).

```json
{
  "success": true,
  "data": {
    "_id": "65a000000000000000000001",
    "title": "Checkout timeout",
    "description": "Database connection timed out",
    "priority": "Critical",
    "category": "Database",
    "reportedBy": "Sam",
    "status": "Open",
    "createdAt": "2026-01-01T12:00:00.000Z",
    "updatedAt": "2026-01-01T12:00:00.000Z",
    "__v": 0
  }
}
```

GET /api/incidents returns an array of these objects in data. Search matches literal text anywhere in the title or description, ignoring case. Filters combine with AND and use exact case. Sort by createdAt with asc or desc (default), then by ID for ties. Page starts at 1 and limit defaults to 10 with a maximum of 100. Pages beyond the end return the last valid page and its records. The response page is authoritative. An empty result returns 200 with page 1 and zero total pages.

```json
{"success":true,"data":[],"pagination":{"page":1,"limit":10,"total":0,"totalPages":0}}
```

GET /api/stats uses only records with a scalar status of Open, In Progress or Resolved. Missing, null, unknown and array statuses are excluded from every dashboard facet including recent incidents. Aggregation never changes stored records. The unfiltered incident list may therefore contain more records than the dashboard. recentIncidents contains up to five full records, newest first. Critical unresolved includes Open and In Progress.

```json
{
  "success": true,
  "data": {
    "total": 0, "open": 0, "inProgress": 0, "resolved": 0, "criticalUnresolved": 0,
    "byPriority": {"Low":0,"Medium":0,"High":0,"Critical":0},
    "byCategory": {"Server":0,"Database":0,"Network":0,"Application":0,"Deployment":0,"Other":0},
    "recentIncidents": []
  }
}
```

DELETE returns 200 with the deleted ID.

```json
{"success":true,"data":{"_id":"65a000000000000000000001"}}
```

Malformed IDs, invalid fields and bad list parameters return 400. Missing incidents return 404. Concurrent edit conflicts return 409. Unexpected failures return 500 with a generic message.

```json
{"success":false,"error":"Provide new resolution notes for this resolution."}
```

## Update contract

Every PATCH must include the numeric, nonnegative `__v` from the incident snapshot being edited and at least one editable field. Omission or invalid format returns 400. A version conflict returns 409. Reload the current incident and review changes before retrying. Never fetch a newer version solely to replay a stale edit. Use the version returned after a successful write. Do not send a version on POST.

| Current status | Allowed new statuses |
| --- | --- |
| Open | In Progress, Resolved |
| In Progress | Open, Resolved |
| Resolved | Open |

Unchanged status permits ordinary edits. Each transition into Resolved requires explicitly supplied nonblank resolution notes in the same request. Reopening clears the resolution timestamp and preserves prior notes for reference unless edited. A later resolution starts a new timestamp. Invalid transitions return 400.

Maximum trimmed lengths are 100 for title, reporter and assignee, and 2,000 for description and resolution notes. PATCH accepts strings for editable fields. Omit an unchanged field. An empty string clears an assignee or notes on an unresolved incident. Null is invalid.
