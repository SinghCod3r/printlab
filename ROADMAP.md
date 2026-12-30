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

## Phase 2: Real Signal & Protocol Coverage (Next)
- [ ] Build matrix testing upstream `OpenPrinting/cups` (2.4.x / 2.5.x / 3.x) and `libcupsfilters`
- [ ] Full `cupsd` + `ippeveprinter` IPP transport queue testing
- [ ] Expand PDF corpus (transparency, ICC/CMYK color, CJK/Unicode fonts, mixed sizes, short-edge duplex, N-up)
- [ ] Integrate `go-mfp` / PAPPL printer applications as test targets
- [ ] Store run history and PNG artifacts outside `main` git commits (e.g., release assets or dedicated data branch)

## Phase 3: Upstream OpenPrinting CI Integration
- [ ] Trigger PrintLab runs on PRs to `OpenPrinting/cups` and `OpenPrinting/libcupsfilters`
- [ ] Post SSIM deltas and diff heatmap links directly as PR comments
- [ ] Automated scheduled refresh of `data/pipelines.json` and `data/projects.json`
- [ ] PR-based baseline update workflow with side-by-side approval
