# Architecture

PrintLab is a statically exported Next.js dashboard paired with a Python test runner executed in GitHub Actions.

## Stack
- **Dashboard**: Next.js (App Router, static export), TypeScript, Tailwind CSS v4, Recharts, Lucide Icons
- **Test Runner**: Python 3.12 (`scripts/run_tests.py`) using `cupsfilter`, NumPy, Pillow, and `scikit-image`
- **On-Demand Trigger**: Optional Vercel serverless function (`trigger/api/run-tests.js`) dispatching `run-tests.yml`
- **Data Layer**: Typed `TestProvider` interface backed by `JsonProvider` (`src/lib/provider.ts`) reading `data/*.json`

## Key Modules
- `src/lib/config.ts`: Centralized `BASE_PATH`, `GITHUB_REPO`, `REPO_URL`, and `REPO_ACTIONS_API`
- `src/lib/types.ts`: Strict TypeScript interfaces matching `data/*.json`
- `src/lib/provider.ts`: Reads and normalizes JSON artifacts, resolving upstream repo URLs from `data/projects.json`
- `src/lib/track-run.ts`: Polls GitHub Actions status with rate-limit detection
- `scripts/run_tests.py`: Executes test cases from `data/cases.json` / `data/suites.json`, parses CUPS Raster v3 (`3SaR` / `RaS3`), checks page count / duplex / tumble / resolution, runs per-page SSIM & PSNR comparisons, builds red-overlay diff heatmaps, tracks regressions scoped by target, and exits non-zero on failure
- `tests/unit/test_run_tests.py`: Unit tests for the raster parser, image comparison, diff heatmap, and regression tracker

## Workflows
- `.github/workflows/ci.yml`: PR and push checks (`tsc --noEmit`, `eslint`, `next build`, `node --check`, Python unit tests)
- `.github/workflows/run-tests.yml`: Daily and on-demand print test runs, step summary table, artifact upload, and result commit with pull-rebase retry
- `.github/workflows/deploy.yml`: Builds and deploys the static dashboard to GitHub Pages on `main` pushes and after `run-tests.yml` finishes (including failures so regression diffs are published)
