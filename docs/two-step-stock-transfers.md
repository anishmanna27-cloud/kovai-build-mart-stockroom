# Two-step stock transfers — setup, migration and Postman guide

## 1. Task and branch

Branch: `feature/two-step-stock-transfers` (created from `development`).

A transfer starts as DRAFT and then has two inventory steps: DISPATCHED and RECEIVED.
Dispatch creates a negative stock movement at the source. Receipt creates a positive
stock movement at the destination. Each transfer item references both movements.
Stock in transit is shown at the destination separately from stock on hand.

Receipt confirms the full dispatched quantity. Partial receipts, shortfalls,
cancellation and reversal are not part of this task.

No database migration was planned or applied, and no database test data was inserted
while implementing this task. All commands and requests below are for manual execution.

## 2. Open the project and check the branch

Open PowerShell in the repository root:

```powershell
cd E:\karishma\Logic\kovai-build-mart-stockroom
git branch --show-current
git status --short
```

Expected branch: `feature/two-step-stock-transfers`.

If the branch already exists locally but is not selected, switch to it:

```powershell
git switch feature/two-step-stock-transfers
```

Do not recreate the branch. Do not overwrite or discard unrelated working changes.

## 3. Prepare the environment

- Use a development/test PostgreSQL database only. Back it up before migrating.
- Ensure the project's compatible Node.js version and dependencies are installed.
- If dependencies are missing, run `npm ci` separately inside `backend`, `api`, and
  `web`, from the repository root. Do not run installs if they are already available.
- Ensure PostgreSQL is running and the intended database is accessible.
- Check `backend/.env` (or set the DATABASE_URL environment variable in each backend/API
  terminal). Use the actual connection string for the development database.

Example format only (replace the values; do not commit credentials):

```dotenv
DATABASE_URL=postgresql://YOUR_USER:YOUR_PASSWORD@localhost:5432/YOUR_DEV_DATABASE
```

The API loads the backend .env as a fallback. An already-set DATABASE_URL takes priority.
Confirm it points to the same database used in DBeaver and for migration commands.

The repository has a Docker Compose configuration, but do not start or recreate
database containers if you already have the correct development database running.
Check your configured database's compatibility with the Prisma 8 contract before using
a fresh environment.

## 4. Generate and apply the migration manually

The Prisma contract source and generated JSON/type definitions already include
Transfer, TransferItem and TransferStatus. Contract emission generates local code
artifacts; it does not apply database changes.

From the repository root:

```powershell
cd backend
npx prisma contract emit
npx prisma migration plan --name add_two_step_stock_transfers
```

Review the generated migration in `backend/migrations/app/` before applying.
The previous db ref was the purchase-order-receiving contract. Confirm the
migration origin is the correct existing contract and the operations are only
the new transfer-related tables, status constraint, indexes and foreign keys.
If the migration includes unrelated changes, destructive operations or an unexpected
origin, stop and investigate rather than applying it.

Preview and then apply only after you are ready:

```powershell
npx prisma db migrate --show
npx prisma db migrate
npx prisma db verify
```

In DBeaver refresh the schema and confirm these tables are present:

- public.transfers
- public.transfer_items
- public.stock_movements (existing ledger)

Do not use Prisma 7 commands such as `prisma migrate dev` for this Prisma 8 project.
Do not reset or drop the database. Commit the reviewed migration package, snapshots,
and ref changes with the feature when preparing deployment.

## 5. Start the API and frontend

Open separate PowerShell terminals from the repository root.

API terminal:

```powershell
cd api
npm run dev
```

Default API base URL: `http://localhost:3000` (unless PORT is overridden).

Frontend terminal (optional for Postman testing):

```powershell
cd web
npm run dev
```

Default frontend: `http://localhost:5173` (use the URL printed by Vite).

## 6. Prepare reproducible test data in DBeaver

The API does not currently expose company/site/item creation endpoints.
Choose **one** of the following methods. Do not use production inventory.

### Option A — create fresh test master data (recommended)

Run the following SQL **once**, only in the migrated development/test database.
This creates master data only; opening stock will be added through Postman later.
The three master tables already exist in the baseline migration. Their IDs are
text and the names of camelCase columns are quoted.

```sql
BEGIN;

INSERT INTO public.companies
  ("id", "code", "name", "createdAt", "updatedAt")
VALUES
  ('transfer-test-company-001', 'TRANSFER-TEST-001', 'Transfer Test Company', NOW(), NOW());

INSERT INTO public.sites
  ("id", "companyId", "code", "name", "type", "createdAt", "updatedAt")
VALUES
  ('transfer-test-source-001', 'transfer-test-company-001',
   'TEST-YARD', 'Transfer Test Yard', 'YARD', NOW(), NOW()),
  ('transfer-test-destination-001', 'transfer-test-company-001',
   'TEST-SHOWROOM', 'Transfer Test Showroom', 'SHOWROOM', NOW(), NOW());

INSERT INTO public.item_variants
  ("id", "companyId", "itemCode", "name", "unit", "createdAt", "updatedAt")
VALUES
  ('transfer-test-item-001', 'transfer-test-company-001',
   'TEST-CEMENT', 'Test Cement', 'PCS', NOW(), NOW());

COMMIT;
```

If these IDs/codes already exist, do not execute the insert again. For a new clean
test use a new suffix (for example 002) consistently everywhere, including in
the Postman environment variables. If a SQL transaction fails, run ROLLBACK
before retrying after correcting the problem.

### Option B — use existing test master data

If test records are already present, use these read-only queries in DBeaver:

```sql
SELECT id, code, name FROM public.companies WHERE "isActive" = true;

SELECT id, code, name, type FROM public.sites
WHERE "companyId" = 'YOUR_COMPANY_ID' AND "isActive" = true;

SELECT id, "itemCode", name, unit FROM public.item_variants
WHERE "companyId" = 'YOUR_COMPANY_ID' AND "isActive" = true;
```

Choose two different active sites and one active item from the same company.
Copy the actual IDs (not codes or names) into Postman. Existing stock balances
might not match the example below: adjust the expected balances using the opening
stock values. Use a new item with zero movements at both sites if you want the
exact sample results.

## 7. Configure Postman

1. Open Postman and select Environments > Create environment.
2. Name it `StockRoom Transfer Local`.
3. Add the below variables and save the environment.
4. Select that environment in the environment selector.
5. Create a Collection named `StockRoom - Two Step Transfers`.
6. Within the collection select Add request for each request below.
7. For each request select its HTTP method, paste the URL, and set the headers.
8. For POST, open Body > raw > JSON and paste the JSON shown. GET requests have no body.
9. Click Send and compare the response status and JSON with the expected results.

Postman environment variables (for the fresh SQL sample in Option A):

| Variable | Value |
| --- | --- |
| baseUrl | http://localhost:3000 |
| companyId | transfer-test-company-001 |
| sourceSiteId | transfer-test-source-001 |
| destinationSiteId | transfer-test-destination-001 |
| itemVariantId | transfer-test-item-001 |
| actorId | transfer-test-actor |
| transferNumber | TR-TEST-001 |
| transferId | Leave empty until create succeeds |
| excessTransferNumber | TR-TEST-EXCESS-001 |
| excessTransferId | Leave empty until the insufficient-stock draft succeeds |
| foreignCompanyId | A different actual test company ID, if available |

Common headers for all transfer and stock-on-hand requests:

| Key | Value |
| --- | --- |
| Content-Type | application/json |
| x-company-id | {{companyId}} |

The existing stock-movements POST does not currently require this tenant header,
but we use the same header for consistency. The company header is a development
tenant selector, not production authentication; actorId is an accepted nonempty
identifier string, not an authenticated staff user. No Bearer token is implemented
for these endpoints.

For each request, the status and response sections below are expected examples,
not actual captured responses. JSON examples may omit unrelated generated fields
and decimal strings can differ in trailing zero formatting.

## 8. Postman — execute these requests in order

### Request 01 — Health check

Method: GET

URL: `{{baseUrl}}/health`

No body or headers are required.

Expected: HTTP 200

```json
{
  "status": "ok"
}
```

The health endpoint confirms the API is reachable, not that migrations are applied.

### Request 02 — Check source opening balance

Method: GET

URL: `{{baseUrl}}/stock-on-hand?itemVariantId={{itemVariantId}}&siteId={{sourceSiteId}}`

Use common headers. No body.

Expected: HTTP 200. For fresh test master data:

```json
{
  "itemVariantId": "transfer-test-item-001",
  "siteId": "transfer-test-source-001",
  "stockOnHand": "0",
  "stockInTransit": "0.000"
}
```

### Request 03 — Add 100 units to source stock

Method: POST

URL: `{{baseUrl}}/stock-movements`

Use common headers. Body:

```json
{
  "itemVariantId": "{{itemVariantId}}",
  "siteId": "{{sourceSiteId}}",
  "actorId": "{{actorId}}",
  "quantity": "100"
}
```

Expected: HTTP 201 Created, a generated movement ID, quantity 100 and source site ID.

Only send once for the fresh test fixture. Repeating this request adds another 100.
If using an existing item, do not add stock unintentionally.

Repeat Request 02: source stock on hand = 100, incoming transit = 0.

### Request 04 — Check destination opening balance

Method: GET

URL: `{{baseUrl}}/stock-on-hand?itemVariantId={{itemVariantId}}&siteId={{destinationSiteId}}`

Use common headers. No body.

Expected: HTTP 200; stockOnHand = 0, stockInTransit = 0.

### Request 05 — Create transfer draft for 20 units

Method: POST

URL: `{{baseUrl}}/api/v1/transfers`

Use common headers. Body:

```json
{
  "transferNumber": "{{transferNumber}}",
  "sourceSiteId": "{{sourceSiteId}}",
  "destinationSiteId": "{{destinationSiteId}}",
  "items": [
    {
      "itemVariantId": "{{itemVariantId}}",
      "quantity": "20.000"
    }
  ]
}
```

Expected: HTTP 201 Created. Example response excerpt:

```json
{
  "id": "GENERATED_TRANSFER_ID",
  "companyId": "transfer-test-company-001",
  "transferNumber": "TR-TEST-001",
  "sourceSiteId": "transfer-test-source-001",
  "destinationSiteId": "transfer-test-destination-001",
  "status": "DRAFT",
  "items": [
    {
      "itemVariantId": "transfer-test-item-001",
      "quantity": "20.000",
      "dispatchedQuantity": "0.000",
      "receivedQuantity": "0.000",
      "inTransitQuantity": "0.000"
    }
  ]
}
```

To save the generated transfer ID automatically, add this in the request's
Scripts > Post-response tab (called Tests in older versions):

```javascript
pm.test("Transfer created as draft", () => {
    pm.response.to.have.status(201);
    const body = pm.response.json();
    pm.expect(body.status).to.eql("DRAFT");
    pm.expect(Number(body.items[0].inTransitQuantity)).to.eql(0);
    pm.environment.set("transferId", body.id);
});
```

Alternatively copy response.id to transferId manually. The response ID is the
transfer ID; do not copy the transfer number or item ID.

Check that the source is still 100 and destination is still 0.

### Request 06 — Reject receive before dispatch

Method: POST

URL: `{{baseUrl}}/api/v1/transfers/{{transferId}}/receive`

Use common headers. Body:

```json
{
  "actorId": "{{actorId}}"
}
```

Expected: HTTP 409 Conflict

```json
{
  "error": "Cannot receive a transfer in DRAFT status"
}
```

Source remains 100, destination and transit remain 0.

### Request 07 — Dispatch transfer

Method: POST

URL: `{{baseUrl}}/api/v1/transfers/{{transferId}}/dispatch`

Use common headers. Body:

```json
{
  "actorId": "{{actorId}}"
}
```

Expected: HTTP 200 OK, with DISPATCHED status, dispatchedBy, dispatchedAt, and
a generated outboundMovementId.

Response excerpt:

```json
{
  "id": "GENERATED_TRANSFER_ID",
  "status": "DISPATCHED",
  "dispatchedBy": "transfer-test-actor",
  "items": [
    {
      "itemVariantId": "transfer-test-item-001",
      "quantity": "20.000",
      "dispatchedQuantity": "20.000",
      "receivedQuantity": "0.000",
      "inTransitQuantity": "20.000",
      "outboundMovementId": "GENERATED_OUTBOUND_MOVEMENT_ID",
      "inboundMovementId": null
    }
  ]
}
```

Optional Post-response script:

```javascript
pm.test("Dispatched and in transit", () => {
    pm.response.to.have.status(200);
    const body = pm.response.json();
    pm.expect(body.status).to.eql("DISPATCHED");
    pm.expect(Number(body.items[0].inTransitQuantity)).to.eql(20);
    pm.expect(body.items[0].outboundMovementId).to.be.a("string");
});
```

### Request 08 — Verify stock in transit

Repeat Request 02 (source): HTTP 200, stockOnHand = 80, stockInTransit = 0.

Repeat Request 04 (destination): HTTP 200, expected:

```json
{
  "itemVariantId": "transfer-test-item-001",
  "siteId": "transfer-test-destination-001",
  "stockOnHand": "0",
  "stockInTransit": "20.000"
}
```

This is important: destination stock on hand has NOT yet increased.

Optional destination Post-response script:

```javascript
pm.test("Destination has 20 in transit, not on hand", () => {
    pm.response.to.have.status(200);
    const body = pm.response.json();
    pm.expect(Number(body.stockOnHand)).to.eql(0);
    pm.expect(Number(body.stockInTransit)).to.eql(20);
});
```

### Request 09 — Reject duplicate dispatch

Resend Request 07 exactly once.

Expected: HTTP 409 Conflict

```json
{
  "error": "Cannot dispatch a transfer in DISPATCHED status"
}
```

Confirm the balances are still 80 / 0 / 20 (no additional deduction).

### Request 10 — Get transfer details and list

Method: GET

URL: `{{baseUrl}}/api/v1/transfers/{{transferId}}`

Use common headers, no body.

Expected: HTTP 200, with transfer status DISPATCHED and item inTransitQuantity 20.000.

Method: GET

URL: `{{baseUrl}}/api/v1/transfers`

Expected: HTTP 200; array of transfers belonging to the specified company,
including this transfer.

### Request 11 — Receive transfer

Method: POST

URL: `{{baseUrl}}/api/v1/transfers/{{transferId}}/receive`

Use common headers. Body:

```json
{
  "actorId": "{{actorId}}"
}
```

Expected: HTTP 200 OK, with RECEIVED status, receivedBy, receivedAt and a generated
inboundMovementId. Example response excerpt:

```json
{
  "id": "GENERATED_TRANSFER_ID",
  "status": "RECEIVED",
  "receivedBy": "transfer-test-actor",
  "items": [
    {
      "itemVariantId": "transfer-test-item-001",
      "quantity": "20.000",
      "dispatchedQuantity": "20.000",
      "receivedQuantity": "20.000",
      "inTransitQuantity": "0.000",
      "outboundMovementId": "GENERATED_OUTBOUND_MOVEMENT_ID",
      "inboundMovementId": "GENERATED_INBOUND_MOVEMENT_ID"
    }
  ]
}
```

Optional Post-response script:

```javascript
pm.test("Stock received and transit is cleared", () => {
    pm.response.to.have.status(200);
    const body = pm.response.json();
    pm.expect(body.status).to.eql("RECEIVED");
    pm.expect(Number(body.items[0].receivedQuantity)).to.eql(20);
    pm.expect(Number(body.items[0].inTransitQuantity)).to.eql(0);
    pm.expect(body.items[0].inboundMovementId).to.be.a("string");
});
```

### Request 12 — Verify final stock balances

Repeat Request 02: source stockOnHand = 80, stockInTransit = 0.

Repeat Request 04: destination stockOnHand = 20, stockInTransit = 0.

Expected destination response:

```json
{
  "itemVariantId": "transfer-test-item-001",
  "siteId": "transfer-test-destination-001",
  "stockOnHand": "20",
  "stockInTransit": "0.000"
}
```

### Request 13 — Reject duplicate receive

Resend Request 11.

Expected: HTTP 409 Conflict

```json
{
  "error": "Cannot receive a transfer in RECEIVED status"
}
```

Destination must remain at 20 (not 40).

### Request 14 — Reject dispatch after receipt

Resend Request 07.

Expected: HTTP 409 Conflict

```json
{
  "error": "Cannot dispatch a transfer in RECEIVED status"
}
```

No further inventory movements are created.

## 9. Additional Postman validation cases

Run these after the primary workflow. Keep using the same fresh test data unless
otherwise specified. Do not reuse a transfer number for a normal new transfer.

### A. Duplicate transfer number

Repeat Request 05 with the same transferNumber.

Expected 409:

```json
{
  "error": "Transfer number already exists"
}
```

### B. Invalid same source and destination

POST `{{baseUrl}}/api/v1/transfers`

```json
{
  "transferNumber": "TR-TEST-SAME-SITE",
  "sourceSiteId": "{{sourceSiteId}}",
  "destinationSiteId": "{{sourceSiteId}}",
  "items": [
    { "itemVariantId": "{{itemVariantId}}", "quantity": "20" }
  ]
}
```

Expected 400 Bad Request.

### C. Invalid quantity and explicit status

POST `{{baseUrl}}/api/v1/transfers`

```json
{
  "transferNumber": "TR-TEST-INVALID-QTY",
  "sourceSiteId": "{{sourceSiteId}}",
  "destinationSiteId": "{{destinationSiteId}}",
  "items": [
    { "itemVariantId": "{{itemVariantId}}", "quantity": "-5" }
  ]
}
```

Expected 400. Also test "0", "1.1234" and a numeric value instead of a decimal
string; all are invalid. To check status injection, change quantity to "20" and
add `"status": "RECEIVED"` to the top-level JSON. Expected 400.

### D. Insufficient stock

POST `{{baseUrl}}/api/v1/transfers`

```json
{
  "transferNumber": "{{excessTransferNumber}}",
  "sourceSiteId": "{{sourceSiteId}}",
  "destinationSiteId": "{{destinationSiteId}}",
  "items": [
    { "itemVariantId": "{{itemVariantId}}", "quantity": "81.000" }
  ]
}
```

Expected 201 DRAFT (source has only 80). Copy response.id into excessTransferId.
A draft does not reserve or deduct stock.

POST `{{baseUrl}}/api/v1/transfers/{{excessTransferId}}/dispatch`

```json
{
  "actorId": "{{actorId}}"
}
```

Expected 409:

```json
{
  "error": "Insufficient stock to dispatch",
  "itemVariantId": "transfer-test-item-001",
  "availableQuantity": "80"
}
```

The transfer stays DRAFT. Source remains 80, destination 20 and transit 0.
If using other opening balances, choose a quantity greater than the actual
available source stock.

### E. Missing company header / wrong company

GET `{{baseUrl}}/api/v1/transfers/{{transferId}}`

Remove or disable the x-company-id header. Expected HTTP 401.

Then use x-company-id = {{foreignCompanyId}} with an actual different test company ID.
Expected HTTP 404 ("Transfer not found"). Restore {{companyId}} afterwards.

POST dispatch or receive with the wrong company header should likewise return 404.

### F. Invalid actor or attempts to override quantity/status

POST `{{baseUrl}}/api/v1/transfers/{{transferId}}/receive`

```json
{
  "actorId": "{{actorId}}",
  "quantity": "10"
}
```

Expected 400: "Only actorId is required; transfer items and status cannot be changed".
Also try an empty actorId and no extra fields: expected 400.

### G. Optional multi-item transfer

Create/select a second distinct active item in the same company and set the
Postman variable secondItemVariantId. Add its opening stock through the existing
stock-movements POST, using a positive decimal quantity. Then create a new transfer
with a unique transfer number:

```json
{
  "transferNumber": "TR-TEST-MULTI-001",
  "sourceSiteId": "{{sourceSiteId}}",
  "destinationSiteId": "{{destinationSiteId}}",
  "items": [
    { "itemVariantId": "{{itemVariantId}}", "quantity": "5.000" },
    { "itemVariantId": "{{secondItemVariantId}}", "quantity": "2.125" }
  ]
}
```

Expected 201 DRAFT if the master data are valid. Save the new ID and dispatch/receive
using that ID; verify both items independently. If the second line has insufficient
stock, dispatch must return 409 without deducting the first line. Repeating the
same itemVariantId twice in a transfer is rejected with 400.

## 10. Verify database entries (read-only SQL)

After the main flow, if using the fresh sample data, run these in DBeaver:

```sql
SELECT "id", "transferNumber", "status", "sourceSiteId", "destinationSiteId",
       "dispatchedBy", "dispatchedAt", "receivedBy", "receivedAt"
FROM public.transfers
WHERE "companyId" = 'transfer-test-company-001'
  AND "transferNumber" = 'TR-TEST-001';

SELECT ti."itemVariantId", ti."quantity", ti."dispatchedQuantity", ti."receivedQuantity",
       ti."outboundMovementId", ti."inboundMovementId"
FROM public.transfer_items ti
JOIN public.transfers t ON t.id = ti."transferId"
WHERE t."companyId" = 'transfer-test-company-001'
  AND t."transferNumber" = 'TR-TEST-001';

SELECT "id", "siteId", "itemVariantId", "quantity", "actorId", "createdAt"
FROM public.stock_movements
WHERE "itemVariantId" = 'transfer-test-item-001'
ORDER BY "createdAt", "id";
```

Expected for primary flow only: one transfer status RECEIVED, one transfer item
with both movement IDs, and exactly three movements for the test item:
+100 at source (opening stock), -20 at source (dispatch), +20 at destination
(receipt). The insufficient-stock draft must not create any movement.
The optional multi-item test adds its own movements; run these checks before it
or account for the extra movements.

## 11. Expected stock summary

| Step | Source on hand | Destination on hand | Destination incoming transit |
| --- | ---: | ---: | ---: |
| Opening stock | 100 | 0 | 0 |
| Draft created | 100 | 0 | 0 |
| Dispatched | 80 | 0 | 20 |
| Received | 80 | 20 | 0 |
| Rejected duplicate receipt | 80 | 20 | 0 |

## 12. Verify in the web application

1. Open the frontend URL and enter companyId in the Company ID field.
2. Enter itemVariantId and source site ID; click Check stock.
3. Under Stock transfers, enter a **new** transfer number, source and destination
   site IDs, and an item quantity. Create transfer.
4. Enter actorId in Transfer history and click Dispatch on the DRAFT transfer.
5. Check the destination balance: stock in transit is shown separately.
6. Click Receive on the DISPATCHED transfer.
7. Check the destination balance again; transit is zero and on-hand has increased.
8. Click Load transfers to refresh transfer history from the API.

A received transfer has neither Dispatch nor Receive button. Use a new transfer
number for UI testing so you do not accidentally repeat the Postman transfer.

## 13. Automated tests

Only run integration tests after migration, with the local API running and the
same development/test database configured. The test creates its own unique test
records and does not delete them afterwards.

From the repository root:

```powershell
cd api
npm run test:transfers
```

This covers legal transitions, wrong-company access, invalid inputs, concurrent
duplicate dispatch/receive, insufficient stock, multi-item quantities and movement
counts.

Code-only checks (no database migration needed):

```powershell
cd api
npx tsc --noEmit --types node
```

From another terminal at the repository root:

```powershell
cd web
npm run build
npm run lint
```

## 14. Troubleshooting

| Problem | What to check |
| --- | --- |
| ECONNREFUSED in Postman | Start the API and confirm baseUrl/PORT. |
| Missing DATABASE_URL | Check backend/.env or the terminal environment. |
| Missing transfers or transfer_items table / database error | Verify the migration was applied to the same database the API uses. |
| 401 | Enable x-company-id and select the Postman environment. |
| 403 on stock lookup | The selected site belongs to another company. |
| 404 | Check actual IDs, selected company, active items and correct path. |
| 409 insufficient stock | Check source stock; draft creation alone does not add inventory. |
| 409 duplicate number or illegal transition | Use a new transferNumber for new drafts; an existing transfer can dispatch and receive only once. |
| Incorrect opening stock | Do not resend the +100 request; use a fresh fixture to reproduce the exact balances. |

## 15. Git completion (manual, only when ready)

The feature branch is created locally. The feature implementation and this guide
remain working-tree changes; a migration package will be generated by the manual
steps above. The repository also had pre-existing staged package-lock changes.
Check them separately; do not accidentally include unrelated files in this feature.

```powershell
git status --short
git diff
git diff --cached
```

After reviewing and selecting only relevant changes, commit the feature and its
reviewed migration package as appropriate for your team's workflow. Then, if you
are ready to share the branch:

```powershell
git push -u origin feature/two-step-stock-transfers
```

Do not merge to development or main until the migration and the integration tests
have been verified in the intended test environment.
