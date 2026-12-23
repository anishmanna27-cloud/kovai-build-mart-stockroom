
# StockRoom – Database Design Document

**Project:** Stock Control System – Kovai Build Mart  
**Project Code:** StockRoom Release 1.0  
**Organization:** LogicVeda Technologies  
**Database:** PostgreSQL  
**ORM:** Prisma  
**Document Status:** Draft – Pending Review and Approval  
**Version:** 1.0

---

## 1. Introduction

This document describes the proposed database structure for the StockRoom Inventory Management System developed for Kovai Build Mart.

The system is designed to manage inventory across multiple companies, sites, yards, showrooms and storage locations.

The database design focuses on:

- Company-level data isolation.
- Inventory and item management.
- Site and location management.
- Staff and access management.
- Stock movement tracking.
- Immutable and auditable stock transaction history.
- Data integrity and validation.

The database will use PostgreSQL, with Prisma as the ORM.

---

## 2. Main Database Tables

The following tables form the foundation of the StockRoom database.

### 2.1 Companies

**Purpose:** Stores information about companies using the StockRoom application.

| Column | Data Type | Description |
|---|---|---|
| id | UUID | Primary key |
| name | VARCHAR(150) | Company name |
| code | VARCHAR(50) | Unique company code |
| is_active | BOOLEAN | Company status |
| created_at | TIMESTAMP | Creation timestamp |
| updated_at | TIMESTAMP | Last update timestamp |

### 2.2 Sites

**Purpose:** Stores company branches, stockyards and showrooms.

| Column | Data Type | Description |
|---|---|---|
| id | UUID | Primary key |
| company_id | UUID | Reference to companies |
| name | VARCHAR(150) | Site name |
| site_type | VARCHAR(30) | Yard or showroom |
| address | TEXT | Site address |
| is_active | BOOLEAN | Site status |
| created_at | TIMESTAMP | Creation timestamp |
| updated_at | TIMESTAMP | Last update timestamp |

### 2.3 Locations

**Purpose:** Stores individual storage locations within each site.

| Column | Data Type | Description |
|---|---|---|
| id | UUID | Primary key |
| company_id | UUID | Reference to companies |
| site_id | UUID | Reference to sites |
| name | VARCHAR(150) | Location name |
| description | TEXT | Location description |
| is_active | BOOLEAN | Location status |
| created_at | TIMESTAMP | Creation timestamp |
| updated_at | TIMESTAMP | Last update timestamp |

### 2.4 Staff

**Purpose:** Stores employee accounts, authentication information and assigned roles.

| Column | Data Type | Description |
|---|---|---|
| id | UUID | Primary key |
| company_id | UUID | Reference to companies |
| name | VARCHAR(150) | Employee name |
| email | VARCHAR(255) | Login email |
| password_hash | TEXT | Secure password hash |
| role | VARCHAR(50) | Assigned user role |
| is_active | BOOLEAN | Account status |
| created_at | TIMESTAMP | Creation timestamp |
| updated_at | TIMESTAMP | Last update timestamp |

Staff-to-site assignments should be maintained separately to support access to multiple sites.

### 2.5 Items

**Purpose:** Stores product information, categories, brands, grades, HSN codes and base units.

| Column | Data Type | Description |
|---|---|---|
| id | UUID | Primary key |
| company_id | UUID | Reference to companies |
| name | VARCHAR(255) | Item name |
| code | VARCHAR(100) | Item code |
| category | VARCHAR(100) | Item category |
| brand | VARCHAR(100) | Brand name |
| grade | VARCHAR(100) | Grade or size |
| hsn_code | VARCHAR(20) | HSN code |
| base_unit_id | UUID | Reference to units |
| is_active | BOOLEAN | Item status |
| created_at | TIMESTAMP | Creation timestamp |
| updated_at | TIMESTAMP | Last update timestamp |

Discontinued items should remain available in historical records.

### 2.6 Movements

**Purpose:** Stores every stock transaction using an immutable, append-only movement ledger.

| Column | Data Type | Description |
|---|---|---|
| id | UUID | Primary key |
| company_id | UUID | Reference to companies |
| item_id | UUID | Reference to items |
| site_id | UUID | Reference to sites |
| location_id | UUID | Reference to locations, if applicable |
| movement_type | VARCHAR(50) | Receipt, issue, transfer or adjustment |
| quantity | NUMERIC(18,3) | Signed base-unit quantity |
| reference_type | VARCHAR(50) | Related transaction type |
| reference_id | UUID | Related transaction ID |
| reason | TEXT | Transaction reason |
| created_by | UUID | Reference to staff |
| created_at | TIMESTAMP | Transaction timestamp |

All movement quantities must be recorded in the item's base unit.

Existing movement records must never be edited or deleted.

Corrections must be recorded through new compensating or reversal movements.

---

## 3. Supporting Database Tables

Additional tables are proposed to support inventory operations and maintain proper database relationships.

### 3.1 Units

**Purpose:** Stores standard units of measurement such as KG, BAG, PCS, BOX, SQFT and MTR.

Proposed columns:

- id – Primary key.
- code – Unique unit code.
- name – Unit name.
- unit_type – Measurement category.
- created_at – Creation timestamp.

### 3.2 Item Unit Conversions

**Purpose:** Stores item-specific conversion factors between alternative units and base units.

Proposed columns:

- id – Primary key.
- company_id – Company reference.
- item_id – Item reference.
- from_unit_id – Source unit.
- to_unit_id – Destination unit.
- factor – Conversion factor.
- created_at – Creation timestamp.

Conversion direction must be explicitly defined.

Example:

1 BAG = 50 KG.

Unconfirmed conversion factors must not be applied during data loading.

### 3.3 Staff Site Assignments

**Purpose:** Maintains the relationship between staff members and their permitted sites.

Proposed columns:

- id – Primary key.
- company_id – Company reference.
- staff_id – Staff reference.
- site_id – Site reference.
- created_at – Creation timestamp.

### 3.4 Transfers

**Purpose:** Stores stock transfer information between sites.

Proposed columns:

- id – Primary key.
- company_id – Company reference.
- transfer_number – Unique transfer reference.
- source_site_id – Sending site.
- destination_site_id – Receiving site.
- status – Transfer status.
- dispatched_by – Staff reference.
- received_by – Staff reference.
- dispatched_at – Dispatch timestamp.
- received_at – Receiving timestamp.
- created_at – Creation timestamp.

### 3.5 Transfer Items

**Purpose:** Stores individual items and quantities included in each transfer.

Proposed columns:

- id – Primary key.
- company_id – Company reference.
- transfer_id – Transfer reference.
- item_id – Item reference.
- dispatched_quantity – Dispatched quantity.
- received_quantity – Received quantity.
- unit_id – Measurement unit.
- created_at – Creation timestamp.

Duplicate transfer receipts must be prevented.

### 3.6 Purchase Orders

**Purpose:** Stores purchase order information.

Proposed columns:

- id – Primary key.
- company_id – Company reference.
- po_number – Purchase order number.
- supplier_name – Supplier information.
- status – Purchase order status.
- created_at – Creation timestamp.

### 3.7 Purchase Order Lines

**Purpose:** Stores individual items and quantities associated with purchase orders.

Proposed columns:

- id – Primary key.
- company_id – Company reference.
- purchase_order_id – Purchase order reference.
- item_id – Item reference.
- ordered_quantity – Ordered quantity.
- unit_id – Measurement unit.

### 3.8 Receipts

**Purpose:** Records goods received against purchase orders.

Proposed columns:

- id – Primary key.
- company_id – Company reference.
- purchase_order_id – Purchase order reference.
- receipt_number – Receipt reference.
- received_by – Staff reference.
- received_at – Receipt timestamp.
- created_at – Creation timestamp.

### 3.9 Stock Counts

**Purpose:** Stores physical inventory count information.

Proposed columns:

- id – Primary key.
- company_id – Company reference.
- site_id – Site reference.
- status – Count status.
- counted_by – Staff reference.
- approved_by – Staff reference.
- created_at – Creation timestamp.

### 3.10 Stock Count Items

**Purpose:** Stores individual item quantities recorded during physical stock counts.

Proposed columns:

- id – Primary key.
- company_id – Company reference.
- stock_count_id – Stock count reference.
- item_id – Item reference.
- expected_quantity – Expected quantity.
- counted_quantity – Physically counted quantity.
- difference_quantity – Difference quantity.

---

## 4. Company-Level Data Isolation

The StockRoom application must support multiple companies using a single application installation.

Kovai Build Mart will be the first company using the system.

### 4.1 Company Ownership

Every company-owned record must contain a company_id.

This includes:

- Sites
- Locations
- Staff
- Items
- Movements
- Transfers
- Receipts
- Stock counts

### 4.2 Data Access Rules

1. Every authenticated user must belong to a company.
2. Users must only access records belonging to their company.
3. Users must only perform actions permitted by their assigned roles and site access.
4. Cross-company data access must be prevented.
5. A request for another company's record must return a not-found response.
6. Company-level access validation must be enforced on the server.

### 4.3 Database Integrity

Foreign key relationships must prevent records belonging to one company from referencing records belonging to another company.

Composite foreign keys or equivalent database constraints should be used where appropriate.

PostgreSQL Row-Level Security may also be evaluated as an additional protection layer.

---

## 5. Immutable Stock Movement Ledger

The stock movement ledger is one of the most important components of the StockRoom database.

It maintains a permanent history of all inventory transactions.

### 5.1 Movement Types

| Movement Type | Description |
|---|---|
| RECEIPT | Stock received from a supplier |
| ISSUE | Stock issued from a site |
| TRANSFER_OUT | Stock dispatched from a site |
| TRANSFER_IN | Stock received at another site |
| ADJUSTMENT | Approved stock adjustment |
| REVERSAL | Correction of a previous movement |

Additional movement categories may be introduced when required by approved business rules.

### 5.2 Append-Only Rules

1. Existing movement records must never be updated.
2. Existing movement records must never be deleted.
3. Every movement must have a unique identifier.
4. Every movement must reference a company and item.
5. Every movement must record the transaction timestamp.
6. Every movement must identify the staff member responsible.
7. Corrections must be recorded through new compensating or reversal movements.
8. Movement history must remain available for auditing.

Database permissions and application-level validation must prevent unauthorized modification or deletion of ledger entries.

### 5.3 Stock Calculation

Current stock should be calculated using accepted stock movements.

**Stock Balance = Opening Stock + Total Incoming Movements - Total Outgoing Movements**

All calculations must use the item's base unit.

Stock quantities must support three decimal places.

### 5.4 Transfer Processing

A stock transfer involves two inventory events:

- Transfer out from the source site.
- Transfer in at the destination site.

Both events must reference the same transfer transaction.

Stock in transit must be accounted for so that dispatched quantities are not incorrectly treated as available stock at either site.

A transfer must not be received more than once.

### 5.5 Transaction Consistency

Stock movements must be processed using database transactions.

The system must prevent concurrent stock operations from producing incorrect balances or allowing stock to fall below zero.

---

## 6. Pending Business Decisions

The following clarification questions have been submitted to the client through the Team Workspace.

These decisions must be confirmed before finalizing the relevant business rules.

| No. | Topic | Status |
|---|---|---|
| 1 | Steel weight and unit rules | Pending |
| 2 | Yard stock units | Pending |
| 3 | Unit conversion direction | Pending |
| 4 | Missing and inconsistent master data | Pending |
| 5 | Negative opening stock | Pending |
| 6 | Store-to-store transfers | Pending |
| 7 | Tile stocking unit | Pending |
| 8 | Tamil labels on yard screens | Pending |
| 9 | Printed document requirements | Pending |
| 10 | Transfer shortfall closure and issues without POs | Pending |

### 6.1 Design Approach

1. Confirmed BRD requirements will be implemented.
2. Unresolved business rules will remain documented as pending.
3. No unconfirmed conversion factors will be applied during data loading.
4. Missing master data will be handled through an approved import process.
5. Every imported row must be accounted for.
6. Changes to approved business rules must be recorded in the decision log.
7. Client responses must be incorporated into the final database design.

---

## 7. Data Integrity and Validation

The database must maintain accurate and consistent inventory information.

### 7.1 Data Validation

- Every company-owned record must have a valid company reference.
- Primary keys must uniquely identify records.
- Foreign keys must maintain valid relationships.
- Required fields must not accept NULL values.
- Company-specific codes must be unique within their company.
- Stock quantities must follow the item's base unit.
- Stock quantities must support three decimal places.
- Invalid conversion factors must be rejected.
- Duplicate transactions must be prevented where applicable.

### 7.2 Stock Validation

- Stock must never become negative through accepted transactions.
- Receipts must follow approved purchase order rules.
- Transfers must not be received twice.
- Stock adjustments must require authorized approval.
- Seconds and scrap must not be shown as available showroom stock.

### 7.3 Data Import Validation

The existing KBM item master Excel file contains 6,512 rows.

The data-loading process must:

1. Validate every source row.
2. Normalize item names and units where approved.
3. Identify missing and inconsistent master data.
4. Validate unit conversion factors.
5. Identify negative opening quantities.
6. Record rejected or unresolved rows with reasons.
7. Generate an import report showing all processed rows.

Importing the same source data twice must not create duplicate records.

---

## 8. Security Considerations

The database and application must follow secure access practices.

1. Passwords must be stored as secure hashes.
2. Company-level data isolation must be enforced on the server.
3. Users must only access permitted sites and operations.
4. Database credentials must be stored securely.
5. Stock movement history must be protected from unauthorized changes.
6. Important transactions must record the responsible user and timestamp.
7. Database backups and restoration procedures must be maintained and tested.

---

## 9. Database Relationships

The proposed database relationships are:

| Parent Table | Child Table | Relationship |
|---|---|---|
| Companies | Sites | One-to-Many |
| Companies | Staff | One-to-Many |
| Companies | Items | One-to-Many |
| Companies | Locations | One-to-Many |
| Companies | Movements | One-to-Many |
| Sites | Locations | One-to-Many |
| Sites | Staff Site Assignments | One-to-Many |
| Staff | Staff Site Assignments | One-to-Many |
| Items | Item Unit Conversions | One-to-Many |
| Items | Movements | One-to-Many |
| Units | Items | One-to-Many |
| Units | Item Unit Conversions | One-to-Many |
| Transfers | Transfer Items | One-to-Many |
| Purchase Orders | Purchase Order Lines | One-to-Many |
| Stock Counts | Stock Count Items | One-to-Many |

All relationships must maintain company-level data integrity.

---

## 10. Performance and Reliability

The database design must support the expected StockRoom workload.

1. Index frequently queried columns such as company_id, item_id and site_id.
2. Optimize item searches by name, size and code.
3. Use database transactions for stock operations.
4. Prevent duplicate transfer receipts.
5. Support concurrent stock transactions without incorrect balances.
6. Ensure stock updates are reflected across sites within the expected application response time.
7. Maintain regular database backups.

The design must support the BRD's expectation of approximately 60 simultaneous users.

---

## 11. Assumptions and Dependencies

The following technical requirements are based on the LogicVeda project specifications:

- Frontend: React 18 with TypeScript.
- Backend: Node.js 22 with TypeScript.
- Backend framework: Express or NestJS.
- Database: PostgreSQL.
- ORM: Prisma.
- Cache: Redis.
- Background jobs: BullMQ.
- Real-time updates: Socket.io.
- Containerization: Docker.
- CI/CD: GitHub Actions.
- Hosting: Render.

Final implementation details must be coordinated with the project team.

---

## 12. Design Approval

**Project:** StockRoom – Inventory Core  
**Company:** Kovai Build Mart  
**Prepared by:** Project Development Team  
**Organization:** LogicVeda Technologies  

| Approval Details | Status |
|---|---|
| Database design prepared | Draft |
| Technical review | Pending |
| Mentor review | Pending |
| Client clarification | Pending |
| Final approval | Pending |

**Note:** This document is a proposed database design. Final implementation and approval depend on technical review and confirmation of unresolved business requirements.

---

**End of Document**
