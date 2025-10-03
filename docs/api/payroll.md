# Payroll API (Rapsody)

This document describes the payroll runs API — running payroll, approvals, finalization, and exports.

Base path: /api (all endpoints require Authorization: Bearer <token> and X-Tenant-ID headers unless specified)

## Endpoints

- POST /payroll/run
  - Description: Run payroll synchronously for a given period.
  - Body:
    {
      "year": 2025,
      "month": 8,
      "employeeIds": ["..."], // optional, default: all active
      "options": {
        "dryRun": false,
        "finalize": false,
        "workflow_status": "draft" | "pending_approval" | "approved" | "rejected",
        "description": "optional",
        "metadata": { }
      }
    }
  - RBAC: Payroll Officer+ can create runs; only HR Manager/Admin can finalize or set approved.
  - Responses: 201 (created) or 200 (dryRun=true)

- POST /payroll/run/async
  - Description: Queue an asynchronous payroll run.
  - Body: same as above (finalize allowed only for HR Manager/Admin)
  - Responses: 202 with jobId (use /jobs/:id for status)

- GET /payroll/runs
  - Query: year, month, status, page, pageSize
  - Response: { results: [], total, page, pageSize, totalPages }

- GET /payroll/runs/:id
  - Response: Run object

- POST /payroll/runs/:id/submit
  - Description: Submit a run for approval
  - RBAC: Payroll Officer, HR Manager, Admin

- POST /payroll/runs/:id/approve
  - RBAC: HR Manager/Admin

- POST /payroll/runs/:id/reject
  - Body: { "reason": "..." }
  - RBAC: HR Manager/Admin

- POST /payroll/runs/:id/finalize
  - Finalizes a run (must be approved)
  - RBAC: HR Manager/Admin

- GET /payroll/runs/:id/export/:kind.csv
  - kind: bank | statutory | gl
  - Query:
    - format: (bank) generic | stanbic | zanaco | standard
    - format: (statutory) generic | zra
    - format: (gl) generic | sage
    - delimiter: csv (default) | tab
    - ref: optional reference/narration (bank/gl)
    - validateAccounts: true|false (bank) — adds account_valid placeholder column
  - Returns: CSV or TSV (based on delimiter)

### Export Profiles

- Base path: /payroll/export-profiles
- RBAC:
  - List: Payroll access (Payroll Officer, HR Manager, Admin)
  - Create/Update/Delete: HR Manager/Admin
- Schema (example):
  ```json
  {
    "id": "uuid",
    "category": "bank|statutory|gl",
    "format_key": "stanbic|zanaco|standard|zra|sage|generic",
    "delimiter": "csv|tab",
    "columns": [
      { "header": "AccountNumber", "source": "bank.account" },
      { "header": "BeneficiaryName", "source": "employee.first_name" }
    ],
    "validation": { "accountValidation": "^[0-9]{6,}$" },
    "created_at": "ISO",
    "updated_at": "ISO"
  }
  ```
- Usage:
  - The server export endpoints will apply the mapped columns when a matching profile exists for category + format_key.
  - The UI at /payroll/export-profiles lets HR/Payroll manage profiles and preview exports.
  - On the run detail page, you can select a profile (per category) to auto-apply format and delimiter.

## Example Requests (PowerShell curl)

Run payroll (draft):

```bash
curl -X POST "$env:API_BASE/payroll/run" ^
  -H "Authorization: Bearer {{ACCESS_TOKEN}}" ^
  -H "X-Tenant-ID: {{TENANT_ID}}" ^
  -H "Content-Type: application/json" ^
  -d '{"year":2025,"month":8,"options":{"finalize":false}}'
```

Approve and finalize:

```bash
curl -X POST "$env:API_BASE/payroll/runs/{{RUN_ID}}/approve" ^
  -H "Authorization: Bearer {{ACCESS_TOKEN}}" ^
  -H "X-Tenant-ID: {{TENANT_ID}}"

curl -X POST "$env:API_BASE/payroll/runs/{{RUN_ID}}/finalize" ^
  -H "Authorization: Bearer {{ACCESS_TOKEN}}" ^
  -H "X-Tenant-ID: {{TENANT_ID}}"
```

Bank export (Stanbic, TAB-delimited, with reference):

```bash
curl -L "$env:API_BASE/payroll/runs/{{RUN_ID}}/export/bank.csv?format=stanbic&delimiter=tab&ref=August%20Salaries" ^
  -H "Authorization: Bearer {{ACCESS_TOKEN}}" ^
  -H "X-Tenant-ID: {{TENANT_ID}}" -o bank_stanbic.tsv
```

Statutory export (ZRA):

```bash
curl -L "$env:API_BASE/payroll/runs/{{RUN_ID}}/export/statutory.csv?format=zra" ^
  -H "Authorization: Bearer {{ACCESS_TOKEN}}" ^
  -H "X-Tenant-ID: {{TENANT_ID}}" -o statutory_zra.csv
```

GL export (SAGE-style):

```bash
curl -L "$env:API_BASE/payroll/runs/{{RUN_ID}}/export/gl.csv?format=sage&ref=PAYROLL-2025-08" ^
  -H "Authorization: Bearer {{ACCESS_TOKEN}}" ^
  -H "X-Tenant-ID: {{TENANT_ID}}" -o gl_sage.csv
```

## Response Shapes (examples)

- POST /payroll/run (201):
  {
    "data": {
      "dryRun": false,
      "period": { "year": 2025, "month": 8 },
      "runId": "...",
      "totals": { "count": 10, "gross": 100000, "net": 82000, ... }
    }
  }

- GET /payroll/runs (200):
  {
    "data": {
      "results": [ {"id":"...","period_year":2025,"period_month":8,"status":"completed","workflow_status":"draft",...} ],
      "total": 12,
      "page": 1,
      "pageSize": 20,
      "totalPages": 1
    }
  }

## RBAC Summary

- Payroll Officer: create runs, submit for approval
- HR Manager/Admin: approve, reject, finalize; can create approved runs and finalize

## Notes

- Finalization requires workflow_status=approved. Attempts to finalize a non-approved run return 409.
- Idempotency: a finalized run for a period blocks creating another run for the same (year, month).

