---
name: invo-match
description: Automated 3-way invoice matching and PO validation engine. Extracts invoice data from PDFs/images, cross-references with Purchase Orders, verifies line items, quantities, tax rates, tolerances, duplicate detection, and routes each invoice to Pay, Review, or Reject.
version: 1.0.0
author: Dhanush Krishna
tags: [invoice, procurement, 3-way-matching, accounts-payable, finance, pdf-extraction]
---

# Invo-Match: Autonomous Invoice & Purchase Order Validation Engine

Invo-Match is an Accounts Payable (AP) and procurement validation skill designed for AI agents (Claude Code, Cursor, Codex, OpenClaw). It autonomously processes incoming supplier invoices, verifies them against approved Purchase Orders (POs), and provides a deterministic audit report with routing recommendations: **Ready for Payment**, **Procurement Review**, or **Rejected**.

---

## When to Use This Skill
Activate this skill whenever a user or workflow:
- Provides an invoice document (PDF, image, or text) and asks to match or verify it against a Purchase Order.
- Wants to audit line items, unit prices, quantities, taxes, and vendor details for discrepancy detection.
- Needs automated invoice routing (`Pay`, `Review`, `Reject`) to prevent overbilling, fraud, or duplicate payments.
- Asks for accounts payable (AP) automation or 3-way matching assistance.

---

## Core Validation Checks Performed

1. **Extraction Confidence Quality:** Flags low-confidence extractions (< 80% for review, < 60% for rejection).
2. **AP Duplicate Detection:** Prevents duplicate payment by checking SHA-256 attachment hashes and business keys (`vendor_id` / `vendor_name` + `invoice_number`).
3. **PO Eligibility & Status:** Verifies the PO exists and is in `Approved` status.
4. **Vendor & Entity Matching:** Normalizes vendor legal suffixes (LLC, Ltd, Pvt Ltd, Inc) and resolves aliases.
5. **Currency Consistency:** Enforces exact currency code alignment (USD, EUR, INR, etc.).
6. **Line Item Discrepancy Analysis:**
   - SKU and description fuzzy similarity (Jaccard index).
   - Quantity overshipment checks against PO tolerance thresholds.
   - Unit price discrepancy and unauthorized price escalations.
   - Missing line items (undershipment) and unauthorized extra line items.
7. **Overbilling & Tolerance Validation:**
   - Subtotal (Net), Tax, and Gross total checks.
   - Evaluates remaining PO balance to prevent over-invoicing.
   - Dynamic tolerance percentage (default 2%) and absolute dollar/rupee tolerance limits.

---

## Workflow Instructions for AI Agents

### Step 1: Extract Invoice Data
If the user provides an invoice file (PDF, PNG, JPEG), use Agensi's file/PDF text extraction tool or read the document to construct the normalized JSON object matching this schema:

```json
{
  "vendor_name": "string",
  "vendor_id": "string or null",
  "purchase_order_number": "string",
  "invoice_number": "string",
  "invoice_date": "YYYY-MM-DD",
  "due_date": "YYYY-MM-DD",
  "currency": "ISO currency code (e.g., USD, INR, EUR)",
  "net_amount": 0.00,
  "tax_amount": 0.00,
  "gross_amount": 0.00,
  "line_items": [
    {
      "line_number": 1,
      "sku": "string or null",
      "description": "string",
      "quantity": 1.0,
      "unit_price": 0.00,
      "tax_rate": 0.0,
      "line_net_amount": 0.00,
      "line_tax_amount": 0.00,
      "line_gross_amount": 0.00
    }
  ],
  "confidence_score": 0.95,
  "extraction_warnings": []
}
```

Save this as `invoice.json`.

---

### Step 2: Retrieve Reference Purchase Order
Locate or ask for the reference Purchase Order JSON matching the `purchase_order_number`:

```json
{
  "po_number": "PO-XXXX",
  "vendor_id": "VEND-XXXX",
  "vendor_name_snapshot": "Vendor Name",
  "currency": "USD",
  "approval_status": "Approved",
  "approved_net_amount": 1000.00,
  "approved_tax_amount": 100.00,
  "approved_gross_amount": 1100.00,
  "remaining_amount": 1100.00,
  "tolerance_percent": 2.0,
  "tolerance_amount": 10.0,
  "line_items": [
    {
      "line_number": 1,
      "sku": "SKU-001",
      "description": "Item description",
      "quantity": 10,
      "unit_price": 100.00,
      "tax_rate": 10.0,
      "line_net_amount": 1000.00,
      "line_tax_amount": 100.00,
      "line_gross_amount": 1100.00
    }
  ]
}
```

Save this as `po.json`.

---

### Step 3: Run the Invo-Match Engine
Execute the bundled matching script using Node.js:

```bash
node scripts/match.js --invoice invoice.json --po po.json
```

*For raw JSON output, append `--json`:*
```bash
node scripts/match.js --invoice invoice.json --po po.json --json
```

*For duplicate checks with existing invoices:*
```bash
node scripts/match.js --invoice invoice.json --po po.json --existing existing_invoices.json --hash "<SHA256_HASH>"
```

---

### Step 4: Interpret the Verdict & Route

Present the validation report to the user:
- **`READY FOR PAYMENT` (Green):** All header, line-item, tolerance, and duplicate checks passed. Safe to trigger payment execution or ERP sync.
- **`PROCUREMENT REVIEW` (Yellow):** Minor non-blocking variances detected (e.g., price within tolerance, moderate extraction confidence). Notify procurement / finance reviewer with specific line discrepancies.
- **`REJECTED` (Red):** Critical mismatch identified (unapproved PO, vendor mismatch, overbilling, unauthorized extra lines, or duplicate invoice). Provide clear rejection reasons to vendor.
