import argparse
import datetime
import json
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
MAX_RUNS = 60
MAX_AFFECTED_PERCENT = 0.1
PIXEL_TOLERANCE = 16
DPI = 150
SUITES = {"smoke": "suite-smoke", "full": "suite-full"}
CASES = {
    "tc-basic-print": {"document": "basic.pdf", "options": {"ColorModel": "Gray"}, "pages": 1},
    "tc-color": {"document": "color.pdf", "options": {"ColorModel": "RGB"}, "pages": 1},
    "tc-duplex": {"document": "duplex.pdf", "options": {"ColorModel": "Gray", "Duplex": "DuplexNoTumble"}, "pages": 2},
}


def read_json(name):
    return json.loads((DATA / name).read_text())


def write_json(name, value):
    (DATA / name).write_text(json.dumps(value, indent=2) + "\n")


def now():
    return datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def package_version(package):
    output = subprocess.run(["dpkg-query", "-W", "-f=${Version}", package], capture_output=True, text=True)
    return output.stdout.split("-")[0] if output.returncode == 0 else "unknown"


def read_raster(data):
    if data[:4] != b"3SaR":
        raise ValueError(f"Unexpected raster format: {data[:4]!r}")
    offset = 4
    pages = []
    while offset < len(data):
        header = data[offset:offset + 1796]
        offset += 1796

        def field(position):
            return struct.unpack_from("<I", header, position)[0]

        width, height, bytes_per_line = field(372), field(376), field(392)
        channels = field(388) // 8
        size = bytes_per_line * height
        pixels = np.frombuffer(data, np.uint8, size, offset).reshape(height, bytes_per_line)
        offset += size
        image = pixels[:, :width * channels].reshape(height, width, channels)
        pages.append({"image": image[:, :, 0] if channels == 1 else image, "duplex": bool(field(272))})
    return pages


def render(case):
    command = ["cupsfilter", "-p", str(PPD), "-m", "image/pwg-raster", "-o", "PageSize=A4"]
    for key, value in case["options"].items():
        command += ["-o", f"{key}={value}"]
    command.append(str(ROOT / "tests" / "documents" / case["document"]))
    with tempfile.TemporaryFile() as output:
        process = subprocess.run(command, stdout=output, stderr=subprocess.PIPE, timeout=120)
        output.seek(0)
        data = output.read()
    log = process.stderr.decode(errors="replace")
    if process.returncode != 0 or not data:
        raise RuntimeError(f"cupsfilter failed with status {process.returncode}\n{log[-2000:]}")
    return read_raster(data), " ".join(command[:-1] + [case["document"]]).replace(str(ROOT) + "/", ""), log


def stack(pages):
    return Image.fromarray(np.concatenate([page["image"] for page in pages], axis=0))


def compare(actual, expected):
    a = np.asarray(actual, dtype=np.float64)
    b = np.asarray(expected, dtype=np.float64)
    if a.shape != b.shape:
        return None, f"Output shape {a.shape} differs from baseline {b.shape}"
    delta = np.abs(a - b)
    if delta.ndim == 3:
        delta = delta.max(axis=2)
    changed = int((delta > PIXEL_TOLERANCE).sum())
    mse = float(np.mean((a - b) ** 2))
    ssim = structural_similarity(a, b, data_range=255, channel_axis=2 if a.ndim == 3 else None)
    return {
        "ssim": round(float(ssim), 6),
        "psnr": round(100.0 if mse == 0 else float(10 * np.log10(255 ** 2 / mse)), 3),
        "pixelDifference": changed,
        "affectedAreaPercent": round(100 * changed / delta.size, 4),
        "delta": delta,
    }, None


def run_case(run_id, test_case, update_baselines):
    case_id = test_case["id"]
    case = CASES[case_id]
    started = time.monotonic()
    result = {
        "id": str(uuid.uuid4()), "runId": run_id, "testCaseId": case_id, "verdict": "fail",
        "threshold": test_case["threshold"], "ssim": None, "psnr": None, "timestamp": now(),
        "expectedImageUrl": None, "actualImageUrl": None, "differenceImageUrl": None,
    }
    log = []
    try:
        pages, command, filter_log = render(case)
        log.append(f"> {command}")
        log += [line for line in filter_log.splitlines() if "Running filter" in line]
        baseline = BASELINES / f"{case_id}.png"
        actual = stack(pages)
        if update_baselines:
            actual.save(baseline, optimize=True)
        if not baseline.exists():
            raise RuntimeError(f"No baseline at tests/baselines/{case_id}.png. Run with --update-baselines and review the image.")

        public_baseline = RESULTS / "baselines" / f"{case_id}.png"
        public_baseline.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(baseline, public_baseline)
        result["expectedImageUrl"] = f"/printlab/results/baselines/{case_id}.png"

        problems = []
        if len(pages) != case["pages"]:
            problems.append(f"Expected {case['pages']} pages, got {len(pages)}")
        wants_duplex = "Duplex" in case["options"]
        if any(page["duplex"] != wants_duplex for page in pages):
            problems.append(f"Duplex flag in raster header should be {wants_duplex}")

        metrics, shape_problem = compare(actual, Image.open(baseline))
        if shape_problem:
            problems.append(shape_problem)
        else:
            delta = metrics.pop("delta")
            result.update(metrics)
            if metrics["ssim"] < test_case["threshold"]:
                problems.append(f"SSIM {metrics['ssim']} is below {test_case['threshold']}")
            if metrics["affectedAreaPercent"] > MAX_AFFECTED_PERCENT:
                problems.append(f"{metrics['affectedAreaPercent']}% of pixels changed (limit {MAX_AFFECTED_PERCENT}%)")

        if problems:
            folder = RESULTS / run_id
            folder.mkdir(parents=True, exist_ok=True)
            actual.save(folder / f"{case_id}-actual.png", optimize=True)
            result["actualImageUrl"] = f"/printlab/results/{run_id}/{case_id}-actual.png"
            if not shape_problem:
                Image.fromarray(255 - delta.astype(np.uint8)).save(folder / f"{case_id}-diff.png", optimize=True)
                result["differenceImageUrl"] = f"/printlab/results/{run_id}/{case_id}-diff.png"
            log += problems
        else:
            result["verdict"] = "pass"
            result["actualImageUrl"] = result["expectedImageUrl"]
    except Exception as error:
        log.append(f"Error: {error}")
    result["executionDuration"] = round(time.monotonic() - started, 2)
    log.append(f"Verdict: {result['verdict'].upper()}")
    result["logs"] = "\n".join(log)
    return result


def update_regressions(runs, run):
    regressions = read_json("regressions.json")
    for result in run["results"]:
        case_id = result["testCaseId"]
        open_entry = next((r for r in regressions if r["testCaseId"] == case_id and r["status"] == "open"), None)
        if result["verdict"] == "pass":
            if open_entry:
                open_entry["status"] = "resolved"
            continue
        if open_entry:
            continue
        previous = next(
            ((old, r) for old in runs for r in old["results"] if r["testCaseId"] == case_id and r["verdict"] == "pass"),
            None,
        )
        if previous:
            old, good = previous
            regressions.insert(0, {
                "id": f"REG-{run['id']}-{case_id}", "testCaseId": case_id, "printerModelId": run["printerModelId"],
                "firstGoodRunId": old["id"], "firstBadRunId": run["id"],
                "firstGoodVersion": old["cupsVersion"], "firstBadVersion": run["cupsVersion"],
                "status": "open", "detectedAt": now(),
                "beforeSsim": good["ssim"], "afterSsim": result["ssim"],
                "beforePsnr": good["psnr"], "afterPsnr": result["psnr"],
            })
    write_json("regressions.json", regressions)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--suite", choices=SUITES, default="full")
    parser.add_argument("--update-baselines", action="store_true")
    arguments = parser.parse_args()

    suite = next(s for s in read_json("suites.json") if s["id"] == SUITES[arguments.suite])
    run_id = f"RUN-{datetime.datetime.now(datetime.timezone.utc):%Y%m%d-%H%M%S}"
    started_at = now()
    started = time.monotonic()
    results = [run_case(run_id, test_case, arguments.update_baselines) for test_case in suite["testCases"]]
    failed = sum(r["verdict"] == "fail" for r in results)
    run = {
        "id": run_id, "printerModelId": "printlab-virtual", "simulatorId": "sim-cupsfilter",
        "cupsVersion": package_version("cups"), "cupsFiltersVersion": package_version("cups-filters"),
        "printSystemType": "legacy-ppd", "colorMode": "color", "duplexMode": "simplex",
        "orientation": "portrait", "dpi": DPI, "documentId": "suite", "testSuiteId": suite["id"],
        "status": "failed" if failed else "passed", "startedAt": started_at, "completedAt": now(),
        "duration": round(time.monotonic() - started, 2), "totalTests": len(results),
        "passedTests": len(results) - failed, "failedTests": failed, "warningTests": 0,
        "currentTestIndex": len(results), "results": results,
    }

    runs = read_json("runs.json")
    update_regressions(runs, run)
    runs.insert(0, run)
    for old in runs[MAX_RUNS:]:
        shutil.rmtree(RESULTS / old["id"], ignore_errors=True)
    write_json("runs.json", runs[:MAX_RUNS])

    for result in results:
        print(f"{result['testCaseId']}: {result['verdict']} (SSIM {result['ssim']}, changed {result.get('affectedAreaPercent')}%)")
        if result["verdict"] == "fail":
            print(result["logs"], file=sys.stderr)
    print(f"{run_id}: {run['passedTests']}/{run['totalTests']} passed")


if __name__ == "__main__":
    main()
