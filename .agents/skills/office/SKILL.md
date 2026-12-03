---
name: office
description: Extracts, analyzes, and generates .docx, .xlsx, .pptx, CSV, and PDF files via native multimodal or scripts.
---

# Office & Document Processing

Inspect, extract, and generate `.docx`, `.xlsx`, `.pptx`, CSV, and PDF files using Antigravity native multimodal ingestion or Python/Node helpers. See [references/office-formats-and-tools.md](./references/office-formats-and-tools.md) and [references/document-conversions.md](./references/document-conversions.md).

## Decision tree

1. **Does the task involve Office documents, spreadsheets, or PDFs?**
   - **No** → Use the matching domain skill instead.
   - **Yes** → Proceed to step 2.
2. **Reading/analyzing or generating/modifying?**
   - **Reading (< 20 MB)**: Use native multimodal `read_file` directly (never regex-scrape binary Office files).
   - **Batch extraction / large datasets / formula audits**: Run `python .agents/skills/office/scripts/extract-office.py <input> .scratch/extracted.json` (never dump thousands of raw rows into chat).
   - **Generating**: `.xlsx` via `openpyxl`/`exceljs` (styled headers, frozen top row, uppercase formulas `=SUM()`, formatted currency—see [examples/generate-report.py](./examples/generate-report.py)); `.docx` via `python-docx`/`pandoc` (semantic `H1`>`H2`>`H3`, styled tables); `.pdf` via Markdown/HTML headless render.

## Delivery & verification

1. Save generated files under `.scratch/` or the requested project asset path.
2. Confirm non-empty valid output (`test -s <output>`) and return a concise Markdown summary table with a clickable file link, then stop.
