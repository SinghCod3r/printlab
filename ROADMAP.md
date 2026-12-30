# PrintLab Roadmap

## Phase 1: Solid Baseline (Completed)
- [x] Next.js static dashboard with semantic Tailwind v4 theme tokens
- [x] Real `cupsfilter` -> PWG Raster v3 runner (`3SaR` and `RaS3`)
- [x] Single source of truth for test cases (`data/cases.json`) and suites (`data/suites.json`)
- [x] Per-page SSIM / PSNR evaluation with structural checks (page count, duplex, tumble, DPI)
- [x] High-contrast red-overlay visual diff heatmaps and interactive diff viewer (side-by-side / overlay slider / heatmap)
- [x] Selectable Run Comparison, Version Matrix, and searchable Upstream CI views
- [x] Non-zero CI exit code on failures with dashboard publishing of failing runs
- [x] Unit tests (`tests/unit/test_run_tests.py`) and PR CI workflow (`.github/workflows/ci.yml`)

## Phase 2: Real Signal & Protocol Coverage (Completed)
- [x] Deterministic PDF 1.4 torture corpus (`scripts/generate_documents.py` + 6 new PDFs: short-edge duplex, landscape, US Letter, alpha transparency + Multiply/Screen blend modes, hairline vectors + axial gradient, 4-page ordering)
- [x] Expanded PPD (`tests/printlab.ppd`) supporting `Letter`, `DuplexTumble`, and `300dpi`
- [x] Rootless IPP Everywhere driverless runner (`scripts/ipp_backend.py`) using `ippeveprinter` + `ipptool` with payload round-trip verification
- [x] Upstream CUPS matrix workflow (`.github/workflows/upstream-matrix.yml`) testing distro `2.4.x`, `OpenPrinting/cups` `2.4.x`, and experimental `master` in parallel
- [x] Race-free matrix result merger (`scripts/merge_runs.py`) and baseline bootstrap mode (`bootstrap_baselines` input on `run-tests.yml`)
- [x] Corpus and IPP unit tests (`tests/unit/test_documents.py`, `tests/unit/test_ipp_backend.py`)

## Phase 3: Upstream OpenPrinting Integration (Next)
- [ ] Bootstrap and approve baselines for `suite-torture` via `run-tests.yml` (`bootstrap_baselines: true`)
- [ ] Full `cupsd` + `lpadmin -m everywhere` queue submission alongside rootless `ipptool`
- [ ] ICC/CMYK color management and CJK/Unicode font stress PDFs
- [ ] Integrate `go-mfp` / PAPPL printer applications as test targets
- [ ] Trigger PrintLab runs on PRs to `OpenPrinting/cups` and `OpenPrinting/libcupsfilters` with PR comment summaries
- [ ] Store run history and PNG artifacts outside `main` git commits
