import pathlib
import struct
import sys
import unittest

import numpy as np
from PIL import Image

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[2] / "scripts"))
import merge_runs
import run_tests


def make_raster_stream(pages, magic=b"3SaR"):
    endian = "<" if magic == b"3SaR" else ">"
    chunks = [magic]
    for page in pages:
        image = page["image"]
        height, width = image.shape[:2]
        channels = 1 if image.ndim == 2 else image.shape[2]
        bytes_per_line = page.get("bytes_per_line", width * channels)
        header = bytearray(run_tests.HEADER_SIZE)
        struct.pack_into(f"{endian}I", header, 272, 1 if page.get("duplex") else 0)
        struct.pack_into(f"{endian}I", header, 276, page.get("dpi", run_tests.DEFAULT_DPI))
        struct.pack_into(f"{endian}I", header, 280, page.get("dpi", run_tests.DEFAULT_DPI))
        struct.pack_into(f"{endian}I", header, 368, 1 if page.get("tumble") else 0)
        struct.pack_into(f"{endian}I", header, 372, width)
        struct.pack_into(f"{endian}I", header, 376, height)
        struct.pack_into(f"{endian}I", header, 384, 8)
        struct.pack_into(f"{endian}I", header, 388, channels * 8)
        struct.pack_into(f"{endian}I", header, 392, bytes_per_line)
        struct.pack_into(f"{endian}I", header, 400, 18 if channels == 1 else 19)
        chunks.append(bytes(header))
        raw = image.reshape(height, width * channels)
        if bytes_per_line > width * channels:
            padded = np.zeros((height, bytes_per_line), dtype=np.uint8)
            padded[:, :width * channels] = raw
            chunks.append(padded.tobytes())
        else:
            chunks.append(raw.tobytes())
    return b"".join(chunks)


class RasterParserTests(unittest.TestCase):
    def test_parses_little_and_big_endian_multipage_streams(self):
        page_a = np.full((12, 10), 200, dtype=np.uint8)
        page_b = np.full((12, 10), 50, dtype=np.uint8)
        for magic in (b"3SaR", b"RaS3"):
            stream = make_raster_stream([
                {"image": page_a, "duplex": True, "tumble": False},
                {"image": page_b, "duplex": True, "tumble": True},
            ], magic=magic)
            parsed = run_tests.read_raster(stream)
            self.assertEqual(len(parsed), 2)
            np.testing.assert_array_equal(parsed[0]["image"], page_a)
            self.assertTrue(parsed[0]["duplex"])
            self.assertFalse(parsed[0]["tumble"])
            self.assertTrue(parsed[1]["tumble"])
            self.assertEqual(parsed[0]["resolution"], (150, 150))

    def test_rejects_bad_magic_and_truncated_data(self):
        with self.assertRaises(ValueError):
            run_tests.read_raster(b"BAD!")
        with self.assertRaises(ValueError):
            run_tests.read_raster(b"3SaR" + b"\x00" * 100)
        page = np.zeros((8, 8), dtype=np.uint8)
        stream = make_raster_stream([{"image": page}])
        with self.assertRaises(ValueError):
            run_tests.read_raster(stream[:-5])


class ImageComparisonTests(unittest.TestCase):
    def test_identical_images_pass_cleanly(self):
        page = np.full((24, 24, 3), 240, dtype=np.uint8)
        page[4:12, 4:12] = [20, 40, 200]
        metrics, error = run_tests.compare_images(page, page)
        self.assertIsNone(error)
        self.assertEqual(metrics["ssim"], 1.0)
        self.assertEqual(metrics["psnr"], 100.0)
        self.assertEqual(metrics["pixelDifference"], 0)

    def test_shape_mismatch_is_reported(self):
        metrics, error = run_tests.compare_images(np.zeros((10, 10)), np.zeros((12, 10)))
        self.assertIsNone(metrics)
        self.assertIn("differs from baseline", error)

    def test_diff_image_highlights_regressions_in_red(self):
        baseline = np.full((20, 20, 3), 255, dtype=np.uint8)
        delta = np.zeros((20, 20), dtype=np.float64)
        delta[5:10, 5:10] = 180
        diff = np.asarray(run_tests.build_diff_image(baseline, delta))
        self.assertGreater(int(diff[7, 7, 0]), 220)
        self.assertLess(int(diff[7, 7, 1]), 50)
        self.assertLess(int(diff[7, 7, 2]), 50)
        self.assertGreater(int(diff[0, 0, 0]), 240)
        self.assertEqual(int(diff[0, 0, 0]), int(diff[0, 0, 1]))

    def test_multipage_comparison_reports_worst_page(self):
        clean_page = np.full((20, 20), 255, dtype=np.uint8)
        broken_page = np.full((20, 20), 255, dtype=np.uint8)
        broken_page[2:18, 2:18] = 0
        baseline = Image.fromarray(np.concatenate([clean_page, clean_page], axis=0))
        metrics, delta, error = run_tests.compare_pages(
            [{"image": clean_page}, {"image": broken_page}],
            baseline,
        )
        self.assertIsNone(error)
        self.assertIsNotNone(delta)
        self.assertEqual(metrics["pages"][0]["pixelDifference"], 0)
        self.assertGreater(metrics["pages"][1]["affectedAreaPercent"], 50.0)
        self.assertEqual(metrics["affectedAreaPercent"], metrics["pages"][1]["affectedAreaPercent"])
        self.assertLess(metrics["ssim"], 0.5)


class RegressionTrackingTests(unittest.TestCase):
    def _run(self, run_id, verdict, cups_version="2.4.7", filters_version="2.0.0", printer="printlab-virtual", ssim=1.0, psnr=100.0):
        return {
            "id": run_id,
            "printerModelId": printer,
            "simulatorId": "sim-cupsfilter",
            "cupsVersion": cups_version,
            "cupsFiltersVersion": filters_version,
            "ghostscriptVersion": "10.02.1",
            "results": [{
                "testCaseId": "tc-color",
                "verdict": verdict,
                "ssim": ssim,
                "psnr": psnr,
            }],
        }

    def test_creates_deduplicates_and_resolves_regression(self):
        good = self._run("RUN-1", "pass", cups_version="2.4.7", filters_version="2.0.0")
        bad = self._run("RUN-2", "fail", cups_version="2.4.7", filters_version="2.1.0", ssim=0.72, psnr=18.4)
        regs = run_tests.update_regressions([], [good], bad)
        self.assertEqual(len(regs), 1)
        self.assertEqual(regs[0]["status"], "open")
        self.assertEqual(regs[0]["firstGoodRunId"], "RUN-1")
        self.assertEqual(regs[0]["firstBadRunId"], "RUN-2")
        self.assertIn("cups-filters", regs[0]["suspectedComponent"])

        bad_again = self._run("RUN-3", "fail", cups_version="2.4.7", filters_version="2.1.0", ssim=None, psnr=None)
        regs = run_tests.update_regressions(regs, [bad, good], bad_again)
        self.assertEqual(len(regs), 1)

        fixed = self._run("RUN-4", "pass", cups_version="2.4.7", filters_version="2.1.1")
        regs = run_tests.update_regressions(regs, [bad_again, bad, good], fixed)
        self.assertEqual(regs[0]["status"], "resolved")
        self.assertEqual(regs[0]["resolvedRunId"], "RUN-4")

    def test_scopes_regressions_by_printer(self):
        good_a = self._run("RUN-1", "pass", printer="printer-a")
        good_b = self._run("RUN-2", "pass", printer="printer-b")
        bad_a = self._run("RUN-3", "fail", printer="printer-a", ssim=0.5, psnr=12.0)
        bad_b = self._run("RUN-4", "fail", printer="printer-b", ssim=0.6, psnr=14.0)
        regs = run_tests.update_regressions([], [good_b, good_a], bad_a)
        regs = run_tests.update_regressions(regs, [bad_a, good_b, good_a], bad_b)
        self.assertEqual(len(regs), 2)

    def test_skip_verdict_does_not_open_or_resolve_regressions(self):
        good = self._run("RUN-1", "pass")
        bad = self._run("RUN-2", "fail", ssim=0.5, psnr=12.0)
        skipped = self._run("RUN-3", "skip", ssim=None, psnr=None)
        regs = run_tests.update_regressions([], [good], bad)
        regs = run_tests.update_regressions(regs, [bad, good], skipped)
        self.assertEqual(len(regs), 1)
        self.assertEqual(regs[0]["status"], "open")

    def test_parse_dpi_reads_resolution_option(self):
        self.assertEqual(run_tests.parse_dpi({"Resolution": "300dpi"}), 300)
        self.assertEqual(run_tests.parse_dpi({}), 150)

    def test_merge_runs_deduplicates_and_detects_cross_version_regressions(self):
        good = {**self._run("RUN-1", "pass", cups_version="2.4.7"), "startedAt": "2026-12-29T00:00:00.000Z"}
        bad = {**self._run("RUN-2", "fail", cups_version="2.5.0", ssim=0.6, psnr=14.0), "startedAt": "2026-12-30T00:00:00.000Z"}
        kept, dropped, regs, added = merge_runs.merge_runs([good], [good, bad], [])
        self.assertEqual(added, 1)
        self.assertEqual(len(kept), 2)
        self.assertEqual(len(dropped), 0)
        self.assertEqual(kept[0]["id"], "RUN-2")
        self.assertEqual(len(regs), 1)
        self.assertIn("cups (2.4.7 -> 2.5.0)", regs[0]["suspectedComponent"])


if __name__ == "__main__":
    unittest.main()
