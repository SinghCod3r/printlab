import pathlib
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[2] / "scripts"))
import ipp_backend


class IppBackendTests(unittest.TestCase):
    def test_maps_ppd_options_to_ipp_attributes(self):
        attrs = dict(
            (name, (attr_type, value))
            for attr_type, name, value in ipp_backend.build_ipp_attributes({
                "PageSize": "Letter",
                "ColorModel": "RGB",
                "Duplex": "DuplexTumble",
                "Resolution": "300dpi",
                "number-up": "2",
            })
        )
        self.assertEqual(attrs["media"], ("keyword", "na_letter_8.5x11in"))
        self.assertEqual(attrs["print-color-mode"], ("keyword", "color"))
        self.assertEqual(attrs["sides"], ("keyword", "two-sided-short-edge"))
        self.assertEqual(attrs["printer-resolution"], ("resolution", "300dpi"))
        self.assertEqual(attrs["number-up"], ("integer", "2"))

    def test_renders_valid_probe_and_print_scripts(self):
        probe = ipp_backend.render_probe_script()
        self.assertIn("OPERATION Get-Printer-Attributes", probe)
        self.assertIn("EXPECT document-format-supported", probe)

        script = ipp_backend.render_ipptool_script("tc-duplex", {
            "PageSize": "A4",
            "ColorModel": "Gray",
            "Duplex": "DuplexNoTumble",
            "Resolution": "150dpi",
        })
        self.assertIn("OPERATION Print-Job", script)
        self.assertIn("ATTR mimeMediaType document-format image/pwg-raster", script)
        self.assertIn("ATTR keyword sides two-sided-long-edge", script)
        self.assertIn("ATTR keyword print-color-mode monochrome", script)
        self.assertIn("FILE $filename", script)


if __name__ == "__main__":
    unittest.main()
