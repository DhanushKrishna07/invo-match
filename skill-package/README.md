# invo-match Agent Skill

Autonomous 3-Way Invoice Matching & Purchase Order Validation Engine.

## Contents
- `SKILL.md`: The main agent instruction file loaded by Claude Code, Cursor, Codex, etc.
- `scripts/`:
  - `match.js`: CLI runner for executing 3-way matching.
  - `matching.js`: Core matching algorithm and tolerance calculations.
  - `normalize.js`: Data sanitization and standardizer.
  - `schema.js`: Rule definitions, severities, and schemas.
- `examples/`:
  - `sample-invoice.json`
  - `sample-po.json`

## Requirements
- Node.js (v18+)

## Quick Test
```bash
node scripts/match.js --invoice examples/sample-invoice.json --po examples/sample-po.json
```
