# OpenPrinting PrintLab

**Automated testing and regression visibility for the Linux printing stack.**

PrintLab is a community prototype demonstrating a centralized web interface and orchestration layer for automated Linux printing-system testing. It is designed around the real OpenPrinting architecture, utilizing concepts like driverless IPP, Printer Applications, and modern automated testing.

> **Note**: This is a community prototype and is not an official OpenPrinting service unless explicitly adopted by OpenPrinting. All test data provided in the prototype is for demonstration purposes.

## Why PrintLab?
As CUPS transitions to version 3.x (an all-IPP driverless architecture), ensuring the printing stack remains stable across hundreds of printer models is critical. OpenPrinting already has the components for virtual printing (`go-mfp`) and image output evaluation (SSIM/PSNR via OpenCV). PrintLab is the missing **orchestration and visibility layer** that connects these tools into a unified testing pipeline.

## 🚀 Live Demo
**PrintLab is live and fully automated on GitHub Pages:**
👉 **[https://singhcod3r.github.io/printlab/](https://singhcod3r.github.io/printlab/)**

## How it works
1. GitHub Actions runs `scripts/run_tests.py` daily, or on demand from the dashboard through a small Vercel function.
2. Each test PDF in `tests/documents/` goes through the real CUPS filter chain (`cupsfilter`: pdftopdf and Ghostscript) to a virtual 150 DPI raster printer.
3. The raster pages are compared with the approved images in `tests/baselines/`. A test fails if the page count or duplex flag is wrong, SSIM drops below its threshold, or more than 0.1% of pixels change.
4. Results are committed to `data/` and `public/results/`, then the static dashboard is redeployed to GitHub Pages.

This does not yet test IPP transport, print queues, hardware, or `go-mfp`.

## On-demand runs
1. Create a fine-grained GitHub token for this repository only, with **Actions: Read and write**.
2. Import the repository into Vercel and set **Root Directory** to `trigger`.
3. Add the Vercel environment variables `GITHUB_TOKEN` (the token) and `RUN_PASSPHRASE` (a long random phrase), then deploy.
4. In GitHub, add an Actions repository variable `TRIGGER_URL` with the value `https://<your-project>.vercel.app/api/run-tests`.
5. Run the **Deploy Next.js site to Pages** workflow once.

## Running the tests
On Ubuntu:

```bash
sudo apt-get install cups cups-filters ghostscript
pip install -r tests/requirements.txt
python3 scripts/run_tests.py
```

When an output change is intended, run with `--update-baselines`, review the images and commit them.

## Features
- Real regression detection against approved output
- Baseline, actual and difference images for failures
- Ecosystem explorer for OpenPrinting projects
- CI pipeline history for OpenPrinting repositories (a snapshot from October 2026)

## Local Development (Optional)
If you wish to modify the dashboard UI locally:

```bash
git clone https://github.com/SinghCod3r/printlab.git
cd printlab
npm install
npm run dev
```
Open `http://localhost:3000` to view the application.

## Architecture
See [ARCHITECTURE.md](ARCHITECTURE.md) for a detailed breakdown of how the UI connects to the test provider layer.

## Documentation
- [OpenPrinting Alignment](OPENPRINTING_ALIGNMENT.md) - How this project aligns with real OpenPrinting infrastructure.
- [Data Model](DATA_MODEL.md) - The core types and entities used in the system.
- [Development](DEVELOPMENT.md) - Guide for developers.
- [Roadmap](ROADMAP.md) - Future plans for integrating the real testing pipeline.
