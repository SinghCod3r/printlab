import json
import pathlib
import re
import sys
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))
import generate_documents


class DocumentCorpusTests(unittest.TestCase):
    def test_all_case_documents_exist_and_are_valid_pdfs(self):
        cases = json.loads((ROOT / "data" / "cases.json").read_text(encoding="utf-8"))
        for case in cases:
            pdf_path = ROOT / "tests" / "documents" / case["document"]
            self.assertTrue(pdf_path.exists(), f"Missing PDF for {case['id']}: {pdf_path}")
            data = pdf_path.read_bytes()
            self.assertTrue(data.startswith(b"%PDF-1."), f"Bad PDF header in {pdf_path}")
            self.assertIn(b"%%EOF", data[-64:], f"Missing EOF marker in {pdf_path}")
            self.assertIn(b"/Type /Catalog", data)
            self.assertIn(b"/Type /Pages", data)
            count_match = re.search(rb"/Count\s+(\d+)", data)
            self.assertIsNotNone(count_match, f"Missing /Count in {pdf_path}")
            pdf_pages = int(count_match.group(1))
            number_up = int(case.get("options", {}).get("number-up", 1))
            expected_output_pages = (pdf_pages + number_up - 1) // number_up
            self.assertEqual(
                expected_output_pages,
                case["expectedPages"],
                f"Page count mismatch for {case['id']}",
            )

    def test_suites_reference_valid_cases(self):
        cases = json.loads((ROOT / "data" / "cases.json").read_text(encoding="utf-8"))
        case_ids = {case["id"] for case in cases}
        suites = json.loads((ROOT / "data" / "suites.json").read_text(encoding="utf-8"))
        for suite in suites:
            self.assertGreater(len(suite["testCaseIds"]), 0)
            for case_id in suite["testCaseIds"]:
                self.assertIn(case_id, case_ids, f"Suite {suite['id']} references unknown case {case_id}")

    def test_generated_pdfs_match_committed_fixtures(self):
        for filename, builder in generate_documents.DOCUMENTS.items():
            committed = (ROOT / "tests" / "documents" / filename).read_bytes()
            self.assertEqual(
                committed,
                builder(),
                f"{filename} differs from scripts/generate_documents.py output",
            )


if __name__ == "__main__":
    unittest.main()
