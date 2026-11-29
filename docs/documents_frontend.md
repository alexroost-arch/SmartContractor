# Documents Frontend Specification

This document outlines the UX requirements for the Sales Documents UI. It mirrors the style of the Email Registry and provides users with a consistent interface for browsing, filtering, and editing documents.

---

## 1. Overview

- Build a **Documents** page showing all sales documents (orders, offers, invoices).
- Allow quick filtering, sorting, and paging.
- Enable viewing and editing document details (metadata and line items).

## 2. Documents List Table

Render a table with columns:
| Field        | Description                          |
|-------------:|:--------------------------------------|
| ID           | Internal document ID                  |
| Number       | Document number (e.g. "000123")      |
| Type         | Type (order, offer, invoice)         |
| Issue Date   | Document issue date                  |
| Due Date     | Document due date (if set)           |
| Customer     | Linked customer ID or name           |
| Total        | Document total amount (formatted)    |
| Actions      | Edit / Delete buttons                |

### 2.1 Sorting

- Clicking any column header toggles ascending/descending sort.
- Indicate sort direction with arrow icons in the header.

### 2.2 Pagination

- Page size options: e.g. 25, 50, 100
- Prev/Next buttons and direct page selection.

## 3. Filters

Place a collapsible filter panel above the table:
- **Document number**: free-text search
- **Issue date**: from / to date inputs
- **Due date**: from / to date inputs
- **Customer**: autocomplete search box
- **Type**: dropdown [All, Order, Offer, Invoice]

Filter changes should automatically apply (debounced) and update the table.

## 4. Inline and Bulk Actions

- **Add Document** button to create a new document.
- **Edit** button inline in each row to modify the document in a modal.
- **Delete** button inline in each row to remove the document.

## 5. Detail View & Editing

When editing a document, open a modal showing:
- Editable header fields (type, dates, customer, status)
- Line items table with editable columns:
  - **Product** link or name
  - **Quantity** (number input)
  - **Unit** (text input)
  - **Unit price** (number input)
  - **Total** (calculated)
- Buttons to **Add Row**, **Save**, **Cancel**.

Rows and controls must be laid out clearly and support inline editing.