import pathlib
import shutil
import socket
import subprocess
import tempfile
import time

MEDIA_MAP = {
    "A4": "iso_a4_210x297mm",
    "Letter": "na_letter_8.5x11in",
}

COLOR_MODE_MAP = {
    "Gray": "monochrome",
    "RGB": "color",
}

SIDES_MAP = {
    "None": "one-sided",
    "DuplexNoTumble": "two-sided-long-edge",
    "DuplexTumble": "two-sided-short-edge",
}


def check_ipp_tools():
    missing = [tool for tool in ("ippeveprinter", "ipptool") if shutil.which(tool) is None]
    if missing:
        raise RuntimeError(
            f"Missing IPP tools: {', '.join(missing)}. Install cups-ipp-utils."
        )


def find_free_port():
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


def build_ipp_attributes(options):
    attrs = []
    page_size = options.get("PageSize", "A4")
    if page_size in MEDIA_MAP:
        attrs.append(("keyword", "media", MEDIA_MAP[page_size]))
    color_model = options.get("ColorModel")
    if color_model in COLOR_MODE_MAP:
        attrs.append(("keyword", "print-color-mode", COLOR_MODE_MAP[color_model]))
    duplex = options.get("Duplex", "None")
    if duplex in SIDES_MAP:
        attrs.append(("keyword", "sides", SIDES_MAP[duplex]))
    resolution = options.get("Resolution", "150dpi")
    if resolution.endswith("dpi") and resolution[:-3].isdigit():
        attrs.append(("resolution", "printer-resolution", resolution))
    number_up = options.get("number-up")
    if number_up and str(number_up).isdigit():
        attrs.append(("integer", "number-up", str(number_up)))
    return attrs


def render_probe_script():
    return "\n".join([
        "{",
        '  NAME "PrintLab IPP Conformance Probe"',
        "  OPERATION Get-Printer-Attributes",
        "  GROUP operation-attributes-tag",
        '  ATTR charset attributes-charset utf-8',
        '  ATTR language attributes-natural-language en',
        '  ATTR uri printer-uri $uri',
        '  ATTR keyword requested-attributes ipp-versions-supported,document-format-supported,printer-state',
        "  STATUS successful-ok",
        "  EXPECT ipp-versions-supported OF-TYPE keyword",
        "  EXPECT document-format-supported OF-TYPE mimeMediaType",
        "  EXPECT printer-state OF-TYPE enum",
        "}",
        "",
    ])


def render_ipptool_script(job_name, options, document_format="image/pwg-raster"):
    lines = [
        "{",
        f'  NAME "PrintLab IPP Print-Job ({job_name})"',
        "  OPERATION Print-Job",
        "  GROUP operation-attributes-tag",
        "  ATTR charset attributes-charset utf-8",
        "  ATTR language attributes-natural-language en",
        "  ATTR uri printer-uri $uri",
        f'  ATTR name job-name "{job_name}"',
        f"  ATTR mimeMediaType document-format {document_format}",
    ]
    attrs = build_ipp_attributes(options)
    if attrs:
        lines.append("  GROUP job-attributes-tag")
        for attr_type, name, value in attrs:
            lines.append(f"  ATTR {attr_type} {name} {value}")
    lines.extend([
        "  FILE $filename",
        "  STATUS successful-ok",
        "  EXPECT job-id OF-TYPE integer",
        "  EXPECT job-uri OF-TYPE uri",
        "  DISPLAY job-id",
        "  DISPLAY job-state",
        "}",
        "",
    ])
    return "\n".join(lines)


class IppVirtualPrinter:
    def __init__(self, timeout=15.0):
        self.timeout = timeout
        self.temp_dir = None
        self.spool_dir = None
        self.process = None
        self.port = None
        self.uri = None

    def __enter__(self):
        check_ipp_tools()
        self.temp_dir = tempfile.TemporaryDirectory(prefix="printlab-ipp-")
        self.spool_dir = pathlib.Path(self.temp_dir.name) / "spool"
        self.spool_dir.mkdir(parents=True, exist_ok=True)
        self.port = find_free_port()
        self.uri = f"ipp://127.0.0.1:{self.port}/ipp/print"
        command = [
            "ippeveprinter",
            "-p", str(self.port),
            "-f", "image/pwg-raster",
            "-d", str(self.spool_dir),
            "-k",
            "-v",
            "PrintLab Virtual IPP",
        ]
        self.process = subprocess.Popen(
            command,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )
        self._wait_ready()
        return self

    def _wait_ready(self):
        probe_path = pathlib.Path(self.temp_dir.name) / "probe.test"
        probe_path.write_text(render_probe_script(), encoding="utf-8")
        deadline = time.monotonic() + self.timeout
        last_error = ""
        while time.monotonic() < deadline:
            if self.process.poll() is not None:
                stderr = self.process.stderr.read().decode(errors="replace")
                raise RuntimeError(f"ippeveprinter exited early ({self.process.returncode}): {stderr[-1000:]}")
            result = subprocess.run(
                ["ipptool", "-t", self.uri, str(probe_path)],
                capture_output=True,
                text=True,
                timeout=5,
            )
            if result.returncode == 0:
                return
            last_error = (result.stdout + "\n" + result.stderr).strip()
            time.sleep(0.25)
        raise RuntimeError(f"ippeveprinter failed readiness probe at {self.uri}: {last_error[-1000:]}")

    def submit_raster(self, raster_bytes, job_name, options):
        existing = set(self.spool_dir.iterdir())
        work_dir = pathlib.Path(self.temp_dir.name)
        raster_path = work_dir / f"{job_name}.pwg"
        script_path = work_dir / f"{job_name}.test"
        raster_path.write_bytes(raster_bytes)
        script_path.write_text(render_ipptool_script(job_name, options), encoding="utf-8")

        command = ["ipptool", "-t", "-f", str(raster_path), self.uri, str(script_path)]
        process = subprocess.run(command, capture_output=True, text=True, timeout=60)
        log = (process.stdout + "\n" + process.stderr).strip()
        if process.returncode != 0:
            raise RuntimeError(f"ipptool Print-Job failed ({process.returncode}):\n{log[-1500:]}")

        deadline = time.monotonic() + 10.0
        new_files = []
        while time.monotonic() < deadline:
            new_files = sorted(
                path for path in self.spool_dir.iterdir()
                if path not in existing and path.is_file() and path.stat().st_size > 0
            )
            if new_files:
                break
            time.sleep(0.15)
        if not new_files:
            raise RuntimeError(f"ippeveprinter accepted {job_name} but wrote no spool file to {self.spool_dir}")

        received = new_files[-1].read_bytes()
        if received != raster_bytes:
            raise RuntimeError(
                f"IPP spool payload mismatch for {job_name}: sent {len(raster_bytes)} B, received {len(received)} B"
            )
        return received, f"ipptool -t -f {job_name}.pwg {self.uri} {job_name}.test", log

    def __exit__(self, exc_type, exc, tb):
        if self.process is not None and self.process.poll() is None:
            self.process.terminate()
            try:
                self.process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                self.process.kill()
        if self.temp_dir is not None:
            self.temp_dir.cleanup()
