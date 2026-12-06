"""Build the static data behind the GitHub Pages demo.

Replays the cached Claude predictions in eval_runs/latest/predictions through
the real validation rules (no API calls) and renders each sample document's
pages, writing frontend/public/demo/{documents.json,pages/...}.

    python scripts/build_demo_data.py
"""

import json
from pathlib import Path

from invoice_pipeline.extraction import InvoiceExtraction
from invoice_pipeline.ingestion import ingest_file
from invoice_pipeline.validation import structure_and_validate

ROOT = Path(__file__).resolve().parent.parent
SAMPLES = ROOT / "sample_data"
PREDICTIONS = ROOT / "eval_runs" / "latest" / "predictions"
OUT = ROOT / "frontend" / "public" / "demo"
# Left unstructured so visitors can click "Structure" and watch it happen.
START_UNSTRUCTURED = {"invoice_001", "invoice_006", "invoice_011"}


def main() -> None:
    manifest = json.loads((SAMPLES / "manifest.json").read_text())
    docs = []
    for n, record in enumerate(manifest):
        stem = Path(record["file"]).stem
        pred_path = PREDICTIONS / f"{stem}.json"
        if not pred_path.exists():
            continue
        pred = json.loads(pred_path.read_text())
        if not pred.get("classification") or not pred.get("extraction"):
            continue

        page_dir = OUT / "pages" / stem
        page_dir.mkdir(parents=True, exist_ok=True)
        pages = ingest_file(SAMPLES / record["file"]).pages
        urls = []
        for page in pages:
            img = page.image.convert("RGB")
            img.thumbnail((1000, 1400))
            path = page_dir / f"page_{page.page_number:03d}.jpg"
            img.save(path, quality=72, optimize=True)
            urls.append(f"demo/pages/{stem}/{path.name}")

        extraction = InvoiceExtraction.model_validate(pred["extraction"])
        invoice, result = structure_and_validate(extraction)
        cls = pred["classification"]
        status = "pending_review" if result.requires_review else "accepted"
        created = f"2026-11-{(n % 27) + 1:02d}T09:{n:02d}:00"
        docs.append(
            {
                "id": stem,
                "source_filename": Path(record["file"]).name,
                "doc_type": cls["doc_type"],
                "classification_confidence": cls["confidence"],
                "document_kind": cls.get("document_kind") or None,
                "status": status,
                "validation_issues": [
                    {"rule": i.rule, "field": i.field, "message": i.message, "severity": i.severity}
                    for i in result.issues
                ],
                "created_at": created,
                "resolved_at": None if status == "pending_review" else created,
                "page_count": len(urls),
                "page_urls": urls,
                "vendor_name": invoice.vendor_name,
                "invoice_number": invoice.invoice_number,
                "invoice_date": invoice.invoice_date,
                "due_date": invoice.due_date,
                "subtotal": invoice.subtotal,
                "tax": invoice.tax,
                "total_due": invoice.total_due,
                "currency": invoice.currency,
                "line_items": [li.model_dump() for li in invoice.line_items],
                "additional_fields": [f.model_dump() for f in invoice.additional_fields],
                "field_meta": extraction.model_dump(),
                "start_unstructured": stem in START_UNSTRUCTURED,
            }
        )
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "documents.json").write_text(json.dumps(docs, indent=1))
    print(f"wrote {len(docs)} documents to {OUT}")


if __name__ == "__main__":
    main()
