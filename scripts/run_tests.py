import argparse
import datetime
import json
import os
import pathlib
import shutil
import struct
import subprocess
import sys
import tempfile
import time
import uuid

import numpy as np
from PIL import Image
from skimage.metrics import structural_similarity

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
BASELINES = ROOT / "tests" / "baselines"
RESULTS = ROOT / "public" / "results"
PPD = ROOT / "tests" / "printlab.ppd"
BASE_PATH = os.environ.get("PRINTLAB_BASE_PATH", "/printlab").rstrip("/")
MAX_RUNS = 60
MAX_AFFECTED_PERCENT = 0.1
PIXEL_TOLERANCE = 16
HEADER_SIZE = 1796
DEFAULT_DPI = 150
SUITES = {
    "smoke": "suite-smoke",
    "full": "suite-full",
    "torture": "suite-torture",
    "ipp": "suite-ipp",
}
DEFAULT_PRINTER_MODEL = "printlab-virtual"
DEFAULT_SIMULATOR = "sim-cupsfilter"


def read_json(name):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


def write_json(name, value):
    (DATA / name).write_text(json.dumps(value, indent=2) + "\n", encoding="utf-8")


def now():
    return datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def make_run_id():
    stamp = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%d-%H%M%S")
    return f"RUN-{stamp}-{uuid.uuid4().hex[:4]}"


def package_version(package):
    output = subprocess.run(["dpkg-query", "-W", "-f=${Version}", package], capture_output=True, text=True)
    return output.stdout.split("-")[0] if output.returncode == 0 and output.stdout.strip() else "unknown"


def load_suite_cases(suite_type):
    suites = read_json("suites.json")
    suite_id = SUITES[suite_type]
    suite = next(s for s in suites if s["id"] == suite_id)
    case_map = {case["id"]: case for case in read_json("cases.json")}
    ids = suite.get("testCaseIds") or [item["id"] for item in suite.get("testCases", [])]
    return suite, [case_map[case_id] for case_id in ids]


def parse_dpi(options):
    raw = str(options.get("Resolution", f"{DEFAULT_DPI}dpi"))
    if raw.endswith("dpi") and raw[:-3].isdigit():
        return int(raw[:-3])
    return DEFAULT_DPI


def read_raster(data):
    if len(data) < 4:
        raise ValueError(f"Raster stream too short: {len(data)} bytes")
    magic = data[:4]
    if magic == b"3SaR":
        endian = "<"
    elif magic == b"RaS3":
        endian = ">"
    else:
        raise ValueError(f"Unexpected raster format: {magic!r}")

    offset = 4
    pages = []
    while offset < len(data):
        if offset + HEADER_SIZE > len(data):
            raise ValueError(f"Truncated raster header at offset {offset}")
        header = data[offset:offset + HEADER_SIZE]
        offset += HEADER_SIZE

        def field(position):
            return struct.unpack_from(f"{endian}I", header, position)[0]

        width = field(372)
        height = field(376)
        bits_per_color = field(384)
        bits_per_pixel = field(388)
        bytes_per_line = field(392)
        if width == 0 or height == 0 or bytes_per_line == 0:
            raise ValueError(f"Invalid raster dimensions: {width}x{height}, {bytes_per_line} B/line")
        if bits_per_color != 8 or bits_per_pixel % 8 != 0 or bits_per_pixel == 0:
            raise ValueError(f"Unsupported raster pixel format: {bits_per_color} bpc, {bits_per_pixel} bpp")
        channels = bits_per_pixel // 8
        row_bytes = width * channels
        if bytes_per_line < row_bytes:
            raise ValueError(f"bytes_per_line {bytes_per_line} is smaller than row size {row_bytes}")
        size = bytes_per_line * height
        if offset + size > len(data):
            raise ValueError(f"Truncated raster pixels: need {size} bytes at offset {offset}, have {len(data) - offset}")

        pixels = np.frombuffer(data, np.uint8, size, offset).reshape(height, bytes_per_line)
        offset += size
        image = pixels[:, :row_bytes].reshape(height, width, channels).copy()
        pages.append({
            "image": image[:, :, 0] if channels == 1 else image,
            "duplex": bool(field(272)),
            "tumble": bool(field(368)),
            "resolution": (field(276), field(280)),
            "colorSpace": field(400),
        })
    if not pages:
        raise ValueError("Raster stream contained zero pages")
    return pages


def render_cupsfilter(case):
    options = dict(case.get("options", {}))
    options.setdefault("PageSize", "A4")
    document = case["document"]
    command = ["cupsfilter", "-p", str(PPD), "-m", "image/pwg-raster"]
    for key, value in options.items():
        command += ["-o", f"{key}={value}"]
    command.append(str(ROOT / "tests" / "documents" / document))
    with tempfile.TemporaryFile() as output:
        process = subprocess.run(command, stdout=output, stderr=subprocess.PIPE, timeout=120)
        output.seek(0)
        data = output.read()
    log = process.stderr.decode(errors="replace")
    if process.returncode != 0 or not data:
        raise RuntimeError(f"cupsfilter failed with status {process.returncode}\n{log[-2000:]}")
    display_cmd = " ".join(command[:-1] + [document]).replace(str(ROOT) + os.sep, "")
    return data, display_cmd, log


def stack(pages):
    return Image.fromarray(np.concatenate([page["image"] for page in pages], axis=0))


def split_stacked_image(image_array, page_count):
    if page_count <= 0 or image_array.shape[0] % page_count != 0:
        return None
    page_height = image_array.shape[0] // page_count
    return [image_array[i * page_height:(i + 1) * page_height] for i in range(page_count)]


def build_diff_image(expected_array, delta, tolerance=PIXEL_TOLERANCE):
    if expected_array.ndim == 3:
        gray = expected_array.mean(axis=2)
    else:
        gray = expected_array
    dimmed = (255.0 - (255.0 - gray) * 0.28).clip(0, 255).astype(np.uint8)
    rgb = np.stack([dimmed, dimmed, dimmed], axis=2)

    minor = (delta > 0) & (delta <= tolerance)
    if minor.any():
        rgb[minor] = np.array([250, 204, 21], dtype=np.uint8)

    major = delta > tolerance
    if major.any():
        strength = np.clip((delta[major] - tolerance) / max(1.0, 255.0 - tolerance), 0.35, 1.0)
        rgb[major, 0] = np.clip(220 + 35 * strength, 0, 255).astype(np.uint8)
        rgb[major, 1] = np.clip(90 * (1.0 - strength), 0, 255).astype(np.uint8)
        rgb[major, 2] = np.clip(80 * (1.0 - strength), 0, 255).astype(np.uint8)

    return Image.fromarray(rgb)


def compare_images(actual_array, expected_array, tolerance=PIXEL_TOLERANCE):
    a = np.asarray(actual_array, dtype=np.float64)
    b = np.asarray(expected_array, dtype=np.float64)
    if a.shape != b.shape:
        return None, f"Output shape {a.shape} differs from baseline {b.shape}"
    delta = np.abs(a - b)
    if delta.ndim == 3:
        delta = delta.max(axis=2)
    changed = int((delta > tolerance).sum())
    mse = float(np.mean((a - b) ** 2))
    min_dim = min(a.shape[0], a.shape[1])
    win_size = min(7, min_dim if min_dim % 2 == 1 else min_dim - 1)
    ssim = 1.0 if win_size < 3 else float(
        structural_similarity(a, b, data_range=255, channel_axis=2 if a.ndim == 3 else None, win_size=win_size)
    )
    return {
        "ssim": round(ssim, 6),
        "psnr": round(100.0 if mse == 0 else float(10 * np.log10(255 ** 2 / mse)), 3),
        "pixelDifference": changed,
        "affectedAreaPercent": round(100.0 * changed / delta.size, 4),
        "delta": delta,
    }, None


def compare_pages(actual_pages, expected_image, tolerance=PIXEL_TOLERANCE):
    expected_array = np.asarray(expected_image)
    expected_slices = split_stacked_image(expected_array, len(actual_pages))
    if expected_slices is None:
        return None, None, f"Output page count {len(actual_pages)} incompatible with baseline shape {expected_array.shape}"

    deltas = []
    page_metrics = []
    for index, (actual_page, expected_slice) in enumerate(zip(actual_pages, expected_slices), start=1):
        metrics, problem = compare_images(actual_page["image"], expected_slice, tolerance=tolerance)
        if problem:
            return None, None, f"Page {index}: {problem}"
        deltas.append(metrics.pop("delta"))
        page_metrics.append({"page": index, **metrics})

    summary = {
        "ssim": min(p["ssim"] for p in page_metrics),
        "psnr": min(p["psnr"] for p in page_metrics),
        "pixelDifference": sum(p["pixelDifference"] for p in page_metrics),
        "affectedAreaPercent": max(p["affectedAreaPercent"] for p in page_metrics),
        "pages": page_metrics,
    }
    return summary, np.concatenate(deltas, axis=0), None


def infer_color_mode(cases):
    models = {case.get("options", {}).get("ColorModel", "RGB") for case in cases}
    if models == {"Gray"}:
        return "grayscale"
    return "color"


def infer_duplex_mode(cases):
    duplex_flags = {case.get("options", {}).get("Duplex", "None") != "None" for case in cases}
    if duplex_flags == {True}:
        return "duplex"
    return "simplex"


def infer_suspected_component(previous_run, current_run):
    changed = []
    repos = []
    if previous_run.get("cupsVersion") != current_run.get("cupsVersion"):
        changed.append(f"cups ({previous_run.get('cupsVersion')} -> {current_run.get('cupsVersion')})")
        repos.append("https://github.com/OpenPrinting/cups")
    if previous_run.get("cupsFiltersVersion") != current_run.get("cupsFiltersVersion"):
        changed.append(f"cups-filters ({previous_run.get('cupsFiltersVersion')} -> {current_run.get('cupsFiltersVersion')})")
        repos.append("https://github.com/OpenPrinting/libcupsfilters")
    if previous_run.get("ghostscriptVersion") and previous_run.get("ghostscriptVersion") != current_run.get("ghostscriptVersion"):
        changed.append(f"ghostscript ({previous_run.get('ghostscriptVersion')} -> {current_run.get('ghostscriptVersion')})")
        repos.append("https://github.com/ArtifexSoftware/ghostpdl-downloads")
    if changed:
        return ", ".join(changed), repos[0]
    return "filter chain or test environment", "https://github.com/OpenPrinting/libcupsfilters"


def run_case(run_id, test_case, update_baselines, allow_missing_baselines=False, ipp_printer=None):
    case_id = test_case["id"]
    options = test_case.get("options", {})
    expected_pages = int(test_case["expectedPages"])
    expected_dpi = parse_dpi(options)
    threshold = float(test_case["threshold"])
    started = time.monotonic()
    result = {
        "id": str(uuid.uuid4()),
        "runId": run_id,
        "testCaseId": case_id,
        "verdict": "fail",
        "threshold": threshold,
        "ssim": None,
        "psnr": None,
        "timestamp": now(),
        "expectedImageUrl": None,
        "actualImageUrl": None,
        "differenceImageUrl": None,
        "failureReasons": [],
    }
    log = []
    try:
        raster_bytes, command, filter_log = render_cupsfilter(test_case)
        log.append(f"> {command}")
        log += [line for line in filter_log.splitlines() if "Running filter" in line]
        if ipp_printer is not None:
            raster_bytes, ipp_command, ipp_log = ipp_printer.submit_raster(raster_bytes, case_id, options)
            log.append(f"> {ipp_command}")
            log.append(f"IPP: {len(raster_bytes)} bytes round-tripped through ippeveprinter")
            if ipp_log:
                log.append(ipp_log[-600:])

        pages = read_raster(raster_bytes)
        baseline = BASELINES / f"{case_id}.png"
        actual = stack(pages)
        if update_baselines:
            baseline.parent.mkdir(parents=True, exist_ok=True)
            actual.save(baseline, optimize=True)
        if not baseline.exists():
            message = f"No baseline at tests/baselines/{case_id}.png. Run with --update-baselines and review the image."
            if allow_missing_baselines:
                result["verdict"] = "skip"
                result["failureReasons"] = [message]
                log.append(f"Skip: {message}")
                result["executionDuration"] = round(time.monotonic() - started, 2)
                log.append("Verdict: SKIP")
                result["logs"] = "\n".join(log)
                return result
            raise RuntimeError(message)

        public_baseline = RESULTS / "baselines" / f"{case_id}.png"
        public_baseline.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(baseline, public_baseline)
        result["expectedImageUrl"] = f"{BASE_PATH}/results/baselines/{case_id}.png"

        problems = []
        if len(pages) != expected_pages:
            problems.append(f"Expected {expected_pages} pages, got {len(pages)}")
        duplex_option = options.get("Duplex", "None")
        wants_duplex = duplex_option != "None"
        wants_tumble = duplex_option == "DuplexTumble"
        if any(page["duplex"] != wants_duplex for page in pages):
            problems.append(f"Duplex flag in raster header should be {wants_duplex}")
        if any(page["tumble"] != wants_tumble for page in pages):
            problems.append(f"Tumble flag in raster header should be {wants_tumble}")
        if any(page["resolution"] != (expected_dpi, expected_dpi) and page["resolution"] != (0, 0) for page in pages):
            problems.append(f"Expected resolution {expected_dpi}x{expected_dpi}, got {pages[0]['resolution']}")

        baseline_image = Image.open(baseline)
        metrics, delta, shape_problem = compare_pages(pages, baseline_image)
        if shape_problem:
            problems.append(shape_problem)
        else:
            result["ssim"] = metrics["ssim"]
            result["psnr"] = metrics["psnr"]
            result["pixelDifference"] = metrics["pixelDifference"]
            result["affectedAreaPercent"] = metrics["affectedAreaPercent"]
            result["pages"] = metrics["pages"]
            if metrics["ssim"] < threshold:
                problems.append(f"Worst-page SSIM {metrics['ssim']} is below {threshold}")
            if metrics["affectedAreaPercent"] > MAX_AFFECTED_PERCENT:
                problems.append(f"Worst page changed {metrics['affectedAreaPercent']}% of pixels (limit {MAX_AFFECTED_PERCENT}%)")

        result["failureReasons"] = problems
        if problems:
            folder = RESULTS / run_id
            folder.mkdir(parents=True, exist_ok=True)
            actual.save(folder / f"{case_id}-actual.png", optimize=True)
            result["actualImageUrl"] = f"{BASE_PATH}/results/{run_id}/{case_id}-actual.png"
            if delta is not None:
                diff_image = build_diff_image(np.asarray(baseline_image, dtype=np.float64), delta)
                diff_image.save(folder / f"{case_id}-diff.png", optimize=True)
                result["differenceImageUrl"] = f"{BASE_PATH}/results/{run_id}/{case_id}-diff.png"
            log += problems
        else:
            result["verdict"] = "pass"
            result["actualImageUrl"] = result["expectedImageUrl"]
    except Exception as error:
        message = str(error)
        result["failureReasons"] = [message]
        log.append(f"Error: {message}")
    result["executionDuration"] = round(time.monotonic() - started, 2)
    log.append(f"Verdict: {result['verdict'].upper()}")
    result["logs"] = "\n".join(log)
    return result


def update_regressions(regressions, runs, run):
    updated = [dict(entry) for entry in regressions]
    printer_id = run["printerModelId"]
    simulator_id = run.get("simulatorId")
    for result in run["results"]:
        verdict = result["verdict"]
        if verdict == "skip":
            continue
        case_id = result["testCaseId"]
        open_entry = next(
            (
                r for r in updated
                if r["testCaseId"] == case_id
                and r.get("printerModelId") == printer_id
                and r.get("simulatorId", simulator_id) == simulator_id
                and r["status"] == "open"
            ),
            None,
        )
        if verdict == "pass":
            if open_entry:
                open_entry["status"] = "resolved"
                open_entry["resolvedAt"] = now()
                open_entry["resolvedRunId"] = run["id"]
            continue
        if open_entry:
            continue
        previous = next(
            (
                (old, r)
                for old in runs
                if old.get("printerModelId") == printer_id and old.get("simulatorId", simulator_id) == simulator_id
                for r in old.get("results", [])
                if r["testCaseId"] == case_id and r["verdict"] == "pass"
            ),
            None,
        )
        if previous:
            old, good = previous
            suspected_component, related_repository = infer_suspected_component(old, run)
            updated.insert(0, {
                "id": f"REG-{run['id']}-{case_id}",
                "testCaseId": case_id,
                "printerModelId": printer_id,
                "simulatorId": simulator_id,
                "firstGoodRunId": old["id"],
                "firstBadRunId": run["id"],
                "firstGoodVersion": old["cupsVersion"],
                "firstBadVersion": run["cupsVersion"],
                "status": "open",
                "detectedAt": now(),
                "beforeSsim": good.get("ssim"),
                "afterSsim": result.get("ssim"),
                "beforePsnr": good.get("psnr"),
                "afterPsnr": result.get("psnr"),
                "suspectedComponent": suspected_component,
                "relatedRepository": related_repository,
            })
    return updated


def format_summary_markdown(run):
    lines = [
        f"## PrintLab Run `{run['id']}`",
        "",
        f"- **Status:** `{run['status'].upper()}` ({run['passedTests']}/{run['totalTests']} passed, {run.get('skippedTests', 0)} skipped)",
        f"- **Target:** `{run['printerModelId']}` / `{run['simulatorId']}` (`{run['printSystemType']}`)",
        f"- **Suite:** `{run['testSuiteId']}`",
        f"- **CUPS:** `{run['cupsVersion']}` | **cups-filters:** `{run['cupsFiltersVersion']}` | **Ghostscript:** `{run.get('ghostscriptVersion', 'unknown')}`",
        f"- **Duration:** {run['duration']}s",
        "",
        "| Test Case | Verdict | SSIM | PSNR | Changed Pixels | Duration | Notes |",
        "| --- | --- | --- | --- | --- | --- | --- |",
    ]
    for result in run["results"]:
        ssim = f"{result['ssim']:.4f}" if result.get("ssim") is not None else "--"
        psnr = f"{result['psnr']:.2f} dB" if result.get("psnr") is not None else "--"
        changed = f"{result.get('pixelDifference', 0)} ({result.get('affectedAreaPercent', 0)}%)" if result.get("ssim") is not None else "--"
        notes = "; ".join(result.get("failureReasons") or []) or "Matched baseline"
        lines.append(
            f"| `{result['testCaseId']}` | `{result['verdict'].upper()}` | {ssim} | {psnr} | {changed} | {result['executionDuration']}s | {notes} |"
        )
    return "\n".join(lines) + "\n"


def execute_suite(arguments):
    suite, cases = load_suite_cases(arguments.suite)
    backend = arguments.backend or ("ipp" if arguments.suite == "ipp" else "cupsfilter")
    run_id = make_run_id()
    started_at = now()
    started = time.monotonic()

    if backend == "ipp":
        sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
        from ipp_backend import IppVirtualPrinter
        with IppVirtualPrinter() as printer:
            results = [
                run_case(
                    run_id,
                    test_case,
                    arguments.update_baselines,
                    allow_missing_baselines=arguments.allow_missing_baselines,
                    ipp_printer=printer,
                )
                for test_case in cases
            ]
        default_model = "generic-ipp-everywhere"
        default_sim = "sim-ippeveprinter"
        print_system_type = "driverless-ipp"
    else:
        results = [
            run_case(
                run_id,
                test_case,
                arguments.update_baselines,
                allow_missing_baselines=arguments.allow_missing_baselines,
            )
            for test_case in cases
        ]
        default_model = DEFAULT_PRINTER_MODEL
        default_sim = DEFAULT_SIMULATOR
        print_system_type = "legacy-ppd"

    failed = sum(r["verdict"] == "fail" for r in results)
    skipped = sum(r["verdict"] == "skip" for r in results)
    passed = sum(r["verdict"] == "pass" for r in results)
    dpis = {parse_dpi(case.get("options", {})) for case in cases}

    run = {
        "id": run_id,
        "printerModelId": arguments.printer_model or default_model,
        "simulatorId": arguments.simulator_id or default_sim,
        "cupsVersion": arguments.cups_version or package_version("cups"),
        "cupsFiltersVersion": arguments.cups_filters_version or package_version("cups-filters"),
        "ghostscriptVersion": arguments.ghostscript_version or package_version("ghostscript"),
        "printSystemType": print_system_type,
        "colorMode": infer_color_mode(cases),
        "duplexMode": infer_duplex_mode(cases),
        "orientation": "portrait",
        "dpi": max(dpis) if dpis else DEFAULT_DPI,
        "documentId": "suite",
        "testSuiteId": suite["id"],
        "status": "failed" if failed else "passed",
        "startedAt": started_at,
        "completedAt": now(),
        "duration": round(time.monotonic() - started, 2),
        "totalTests": len(results),
        "passedTests": passed,
        "failedTests": failed,
        "warningTests": skipped,
        "skippedTests": skipped,
        "currentTestIndex": len(results),
        "results": results,
    }
    return run


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--suite", choices=SUITES, default="full")
    parser.add_argument("--backend", choices=("cupsfilter", "ipp"))
    parser.add_argument("--update-baselines", action="store_true")
    parser.add_argument("--allow-missing-baselines", action="store_true")
    parser.add_argument("--no-fail-exit", action="store_true")
    parser.add_argument("--no-history", action="store_true")
    parser.add_argument("--output-json")
    parser.add_argument("--summary-file")
    parser.add_argument("--printer-model")
    parser.add_argument("--simulator-id")
    parser.add_argument("--cups-version")
    parser.add_argument("--cups-filters-version")
    parser.add_argument("--ghostscript-version")
    arguments = parser.parse_args()

    run = execute_suite(arguments)

    if arguments.output_json:
        output_path = pathlib.Path(arguments.output_json)
        output_path.parent.mkdir(parents=True, exist_ok=True)
        output_path.write_text(json.dumps(run, indent=2) + "\n", encoding="utf-8")

    if not arguments.no_history:
        runs = read_json("runs.json")
        regressions = update_regressions(read_json("regressions.json"), runs, run)
        write_json("regressions.json", regressions)
        runs.insert(0, run)
        for old in runs[MAX_RUNS:]:
            shutil.rmtree(RESULTS / old["id"], ignore_errors=True)
        write_json("runs.json", runs[:MAX_RUNS])

    if arguments.summary_file:
        pathlib.Path(arguments.summary_file).write_text(format_summary_markdown(run), encoding="utf-8")

    for result in run["results"]:
        print(f"{result['testCaseId']}: {result['verdict']} (SSIM {result['ssim']}, changed {result.get('affectedAreaPercent')}%)")
        if result["verdict"] == "fail":
            print(result["logs"], file=sys.stderr)
    print(f"{run['id']}: {run['passedTests']}/{run['totalTests']} passed ({run.get('skippedTests', 0)} skipped)")
    if run["failedTests"] and not arguments.no_fail_exit:
        sys.exit(1)


if __name__ == "__main__":
    main()
