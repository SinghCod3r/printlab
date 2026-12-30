# OpenPrinting PrintLab

Automated visual regression testing for the Linux CUPS filter chain.

> Community prototype — not an official OpenPrinting service.

## Live Demo
[https://singhcod3r.github.io/printlab/](https://singhcod3r.github.io/printlab/)

## What It Tests Today
1. GitHub Actions runs `scripts/run_tests.py` daily (or on demand through `trigger/api/run-tests.js`).
2. Test definitions are loaded from `data/cases.json` and `data/suites.json`.
3. Each PDF in `tests/documents/` passes through `cupsfilter` (`pdftopdf` + Ghostscript) to PWG Raster v3 (`150 DPI`).
4. The runner validates page count, `Duplex`, `Tumble`, and `HWResolution` headers, then evaluates every page against `tests/baselines/*.png` using SSIM, PSNR, and changed-pixel limits.
5. On failure, a red-overlay diff heatmap is saved, regressions are recorded in `data/regressions.json`, the job exits `1`, artifacts are uploaded, and the dashboard redeploys to publish the failure.

It does **not** yet test upstream CUPS 3.x builds, `cupsd` queues, IPP transport, hardware printers, or `go-mfp`. See [ROADMAP.md](ROADMAP.md).

## Running Tests Locally
On Ubuntu:

```bash
sudo apt-get install cups cups-filters ghostscript
pip install -r tests/requirements.txt
python3 -m unittest discover -s tests/unit -v
python3 scripts/run_tests.py --suite full
```

When an output change is intentional, run with `--update-baselines`, inspect the updated PNGs in `tests/baselines/`, and commit them.

## Local Dashboard Development
```bash
npm ci
npm run dev
```

Optional environment variables:
- `NEXT_PUBLIC_BASE_PATH` (defaults to `/printlab`)
- `NEXT_PUBLIC_GITHUB_REPO` (defaults to `SinghCod3r/printlab`)
- `NEXT_PUBLIC_TRIGGER_URL` (enables `/runs/new`)

## On-Demand Trigger Setup
1. Create a fine-grained GitHub token scoped to this repository with **Actions: Read and write**.
2. Import the repository into Vercel with **Root Directory** set to `trigger`.
3. Set `GITHUB_TOKEN`, `RUN_PASSPHRASE`, and optionally `ALLOWED_ORIGIN`, `GITHUB_REPO`, `GITHUB_REF`.
4. Set GitHub Actions repository variable `TRIGGER_URL` to `https://<your-project>.vercel.app/api/run-tests`.

## Documentation
- [ARCHITECTURE.md](ARCHITECTURE.md)
- [DATA_MODEL.md](DATA_MODEL.md)
- [OPENPRINTING_ALIGNMENT.md](OPENPRINTING_ALIGNMENT.md)
- [DEVELOPMENT.md](DEVELOPMENT.md)
- [ROADMAP.md](ROADMAP.md)
