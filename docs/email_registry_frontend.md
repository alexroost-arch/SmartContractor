# Email Registry Frontend Specification

This document outlines the requirements for the Email Registry UI in English. The goal is to provide a clear overview of the screens, filters, and interactions needed to browse, classify, and manage system‑stored emails.

---

## 1. Overview
Build an Email Registry page that displays all emails fetched into the system. Users must be able to:
  - Browse a paginated list of emails
  - Apply filters and sorting
  - View email details (including body, attachments, metadata, and errors)
  - Manually adjust AI classification
  - Perform bulk actions (archive, export)

All UI text and labels must be in English.

## 2. Email List Table
Render a table with the following columns:

| Field         | Description                         |
|--------------:|:------------------------------------|
| Received At   | Timestamp when the email arrived    |
| Mailbox       | Mailbox name from which the email was fetched |
| From          | Sender address                      |
| To            | Recipient address(es)               |
| Subject       | Email subject                       |
| Category      | AI classification (manual editable) |
| Language      | AI classification language (ISO 2-character, manual editable) |
| Status        | System status (pending/skipped/…)    |
| Archived At   | Soft‑delete timestamp or empty      |
| Error Message   | Error text (if status = error)      |
| Search Done     | Boolean flag indicating search success (yes/no) |
| Actions         | Reset Search button to clear search state |

### 2.1 Pagination
- Page size options: e.g. 25, 50, 100
- Next/Previous buttons and page number selector

### 2.2 Sorting
- Sort by Received At (descending by default)
- Clicking column headers toggles ascending/descending

## 3. Filters
Place filter controls above the table to narrow results by:

- **Date range**: Select start and end Received At dates
- **Sender**: Text input to match From address
- **Status**: Dropdown with options [pending, skipped, exported, error]
- **Category**: Dropdown with options [offer request, order request, other inquiry, unclassified]
- **Language**: Dropdown with options [ISO 2-character codes, unclassified]
- **Text search**: Free‑text search against Subject and Body
- **Archived**: Toggle to include or exclude archived emails

Filters should update the table on submit or debounce change (e.g. after 300ms).

## 4. Detail View
When clicking a row, open a detail view (modal or drawer) showing:
- Full email headers and metadata (UID, received_at, from, to, subject)
- Email body (plain text or HTML)
- List of attachments with links to download
- Error message text (if status = error)
- Category selector (dropdown for manual override)
- Language selector (dropdown for manual override)
- Status (read‑only)

### 4.1 Product Selection & Document Creation
- **Search & AI Results** tab must display result groups with primary and alternative products.
- Allow selection of any product row via checkboxes.
- For each selected product, enable editing of **quantity** and **unit** fields.
- Always show a fixed **Create Document** button below the results; it becomes active once at least one product is selected.

## 5. Inline and Bulk Actions

### 5.1 Inline Edit
- Category should be editable directly in the table row (dropdown cell) or in detail view.

### 5.2 Bulk Actions
Above the table, include checkboxes on each row and actions:
- **Archive**: Soft‑delete selected emails (sets archived_at)
- **Export**: Trigger export flow (if enabled)

After bulk action, refresh the table to reflect updated status.

## 6. Data Model and API Endpoints
The frontend will call REST API endpoints to fetch and update emails.

### GET /api/emails
Fetch paginated emails with query parameters for filters, sorting, and pagination:
```
GET /api/emails?
  page=1&perPage=50&
  sortBy=received_at&sortDir=desc&
  fromAddress=foo@example.com&
  status=pending&category=offer%20request&language=et&
  archived=false&
  dateFrom=2025-07-01&dateTo=2025-07-08&
  q=delivery
```

### GET /api/emails/:id
Fetch full details of a single email by its internal ID.

### PATCH /api/emails/:id
Update one or more fields (e.g. category, language, archived_at).
```
PATCH /api/emails/123
{ "category": "order request", "language": "et" }
```

### POST /api/emails/bulk
Perform bulk actions:

```
POST /api/emails/bulk
{ action: "archive", ids: [123, 456, 789] }
```

### POST /api/emails/:id/reset-search
Reset search state for a single email (clears search_done, search_started_at, search_finished_at).
```
POST /api/emails/123/reset-search
```

## 7. Next Steps
1. Design wireframes for the Email Registry page and detail modal.
2. Implement API routes in the backend to support the above endpoints.
3. Build React/Vue/vanilla‑JS components to render the table, filters, and modals.
4. Add unit/integration tests for both API and frontend.

---
_Document last updated: TODO_