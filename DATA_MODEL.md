# PrintLab Data Model

All entities are defined in `src/lib/types.ts` and persisted as JSON in `data/`.

## Core Entities

### Simulator (`data/simulators.json`)
A configured virtual print target (currently `sim-cupsfilter`, backed by `cupsfilter` with `tests/printlab.ppd`).

### TestCase (`data/cases.json`)
Single source of truth for both the dashboard and `scripts/run_tests.py`:
- `id`, `name`, `category`, `requirements`, `expectedResult`, `threshold`
- `document`: filename under `tests/documents/`
- `options`: CUPS `-o key=value` flags (e.g., `ColorModel`, `Duplex`)
- `expectedPages`: expected page count in the raster stream

### TestSuite (`data/suites.json`)
Logical group referencing `testCaseIds` from `data/cases.json`.

### TestRun & TestResult (`data/runs.json`)
A `TestRun` records target metadata (`printerModelId`, `simulatorId`, `cupsVersion`, `cupsFiltersVersion`, `ghostscriptVersion`, `printSystemType`, `dpi`, `testSuiteId`, status, duration) and its `results`.

Each `TestResult` stores:
- Overall worst-page metrics (`ssim`, `psnr`, `pixelDifference`, `affectedAreaPercent`, `threshold`)
- Optional `pages` array with per-page metrics
- Optional `failureReasons` list
- `expectedImageUrl`, `actualImageUrl`, `differenceImageUrl`
- `logs` and `executionDuration`

### Regression (`data/regressions.json`)
Created automatically when a `TestCase` that previously passed fails on the same `(printerModelId, simulatorId)` target. Automatically resolved when it passes again, and records `suspectedComponent` / `relatedRepository` when package versions changed.

### OpenPrintingProject (`data/projects.json`)
Repository catalog with `id`, `name`, `slug`, `description`, `url`, `language`, `role`, `architectureLayer`, and GitHub metadata.

### CIPipeline (`data/pipelines.json`)
Upstream GitHub Actions run snapshot. Run URLs are resolved against `data/projects.json` so non-`OpenPrinting` repos (such as `michaelrsweet/pappl`) link accurately.
