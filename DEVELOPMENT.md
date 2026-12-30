# Development Guide

## Prerequisites
- Node.js 20+
- npm
- Python 3.12+ (for runner and unit tests)
- Ubuntu with `cups`, `cups-filters`, and `ghostscript` (for live print runs)

## Setup
```bash
npm ci
npm run dev
```

## Checks
```bash
npx tsc --noEmit
npm run lint
npm run build
node --check trigger/api/run-tests.js
pip install -r tests/requirements.txt
python3 -m unittest discover -s tests/unit -v
```

## Code Rules
- Do not write comments in application source files (`src/`). Keep code self-documenting through clear naming, small functions, and strict types.
- Put documentation in `.md` files.
- Keep `data/cases.json` as the single source of truth for test cases; reference IDs from `data/suites.json`.
- Avoid hardcoding `/printlab` or `SinghCod3r/printlab` — import from `src/lib/config.ts`.
