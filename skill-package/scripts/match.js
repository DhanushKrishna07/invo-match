#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { matchInvoiceToPO } from "./matching.js";
import { normalizeInvoice, normalizePO } from "./normalize.js";

function printUsage() {
  console.log(`
Usage:
  node match.js --invoice <path_to_invoice.json> --po <path_to_po.json> [options]

Options:
  --invoice <file>       Path to extracted invoice JSON file (Required)
  --po <file>            Path to reference Purchase Order JSON file (Required)
  --existing <file>      Path to existing invoices JSON array (Optional, for duplicate check)
  --hash <string>        SHA-256 hash of invoice attachment (Optional)
  --json                 Output raw JSON result only
  --help                 Show this help message
`);
}

function parseArgs(args) {
  const parsed = {};
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--invoice" && i + 1 < args.length) {
      parsed.invoicePath = args[++i];
    } else if (arg === "--po" && i + 1 < args.length) {
      parsed.poPath = args[++i];
    } else if (arg === "--existing" && i + 1 < args.length) {
      parsed.existingPath = args[++i];
    } else if (arg === "--hash" && i + 1 < args.length) {
      parsed.hash = args[++i];
    } else if (arg === "--json") {
      parsed.json = true;
    } else if (arg === "--help" || arg === "-h") {
      parsed.help = true;
    }
  }
  return parsed;
}

function main() {
  const args = process.argv.slice(2);
  const options = parseArgs(args);

  if (options.help || !options.invoicePath || !options.poPath) {
    printUsage();
    process.exit(options.help ? 0 : 1);
  }

  let rawInvoice, rawPO, existingInvoices = [];

  try {
    rawInvoice = JSON.parse(fs.readFileSync(path.resolve(options.invoicePath), "utf-8"));
  } catch (err) {
    console.error(`Error reading invoice file: ${err.message}`);
    process.exit(1);
  }

  try {
    rawPO = JSON.parse(fs.readFileSync(path.resolve(options.poPath), "utf-8"));
  } catch (err) {
    console.error(`Error reading PO file: ${err.message}`);
    process.exit(1);
  }

  if (options.existingPath) {
    try {
      existingInvoices = JSON.parse(fs.readFileSync(path.resolve(options.existingPath), "utf-8"));
    } catch (err) {
      console.warn(`Warning: Could not read existing invoices file: ${err.message}`);
    }
  }

  // Normalize inputs
  const invoice = normalizeInvoice(rawInvoice);
  const poLineItems = rawPO.line_items || [];
  const po = normalizePO(rawPO, poLineItems);

  // Run 3-Way Matching Engine
  const matchResult = matchInvoiceToPO(invoice, po, {
    existingInvoices,
    attachmentHash: options.hash || null
  });

  if (options.json) {
    console.log(JSON.stringify(matchResult, null, 2));
    return;
  }

  // Format readable Markdown summary for AI Agent & Human review
  console.log("=================================================");
  console.log("           INVO-MATCH VALIDATION REPORT          ");
  console.log("=================================================\n");
  console.log(`VERDICT:            [ ${matchResult.validation_status.toUpperCase()} ]`);
  console.log(`SUMMARY:            ${matchResult.summary}`);
  console.log(`PO MATCH:           ${matchResult.purchase_order_match}`);
  console.log(`DUPLICATE DETECTED: ${matchResult.duplicate_flag ? "YES (" + matchResult.duplicate_type + ")" : "NO"}`);
  console.log(`DISCREPANCIES:      ${matchResult.discrepancies.length > 0 ? matchResult.discrepancies.join(", ") : "None"}\n`);

  console.log("--- FIELD VALIDATIONS ---");
  for (const f of matchResult.field_results) {
    const symbol = f.matchStatus === "Match" ? "✓" : (f.severity === "Critical" ? "✗" : "⚠");
    console.log(`${symbol} [${f.matchStatus}] ${f.fieldName}: ${f.message}`);
  }

  if (matchResult.line_item_results.length > 0) {
    console.log("\n--- LINE ITEM VALIDATIONS ---");
    for (const l of matchResult.line_item_results) {
      const symbol = l.match_status === "Match" ? "✓" : "⚠";
      console.log(`${symbol} Line ${l.line_number} (${l.sku || "N/A"} - ${l.description}): ${l.match_notes}`);
    }
  }

  console.log("\n=================================================");
}

main();
