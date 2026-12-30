import Link from "next/link";
import { ArrowRight, Network } from "lucide-react";
import { REPO_URL, withBasePath } from "@/lib/config";

const PIPELINE_STEPS = [
  "Test PDF",
  "cupsfilter",
  "pdftopdf",
  "Ghostscript",
  "PWG Raster",
  "Per-page SSIM / PSNR",
  "Diff Heatmap",
  "Regression Tracker",
  "GitHub Actions",
];

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="flex items-center justify-between px-6 py-4 border-b border-border bg-card">
        <div className="flex items-center gap-2">
          <img src={withBasePath("/logo.png")} alt="PrintLab" className="h-5 w-5 object-contain" />
          <span className="font-semibold text-sm">OpenPrinting PrintLab</span>
        </div>
        <div className="flex items-center gap-4 text-sm">
          <a
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            Source
          </a>
          <a
            href="https://github.com/OpenPrinting"
            target="_blank"
            rel="noopener noreferrer"
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            OpenPrinting
          </a>
        </div>
      </header>

      <main className="flex-1">
        <section className="max-w-3xl mx-auto px-6 pt-20 pb-14 text-center">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
            OpenPrinting PrintLab
          </h1>
          <p className="mt-3 text-lg text-muted-foreground max-w-xl mx-auto">
            Automated visual regression testing for the Linux CUPS filter chain.
          </p>

          <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              Open Dashboard
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/architecture"
              className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-5 py-2.5 text-sm font-medium text-foreground hover:bg-muted transition-colors"
            >
              <Network className="h-4 w-4" />
              Stack Architecture
            </Link>
          </div>
        </section>

        <section className="max-w-4xl mx-auto px-6 pb-20 space-y-6">
          <div className="rounded-lg border border-border bg-card p-6 sm:p-8">
            <h2 className="text-base font-semibold mb-3">What runs today vs. what is planned</h2>
            <div className="grid sm:grid-cols-2 gap-4 text-sm">
              <div className="rounded-md border border-border p-4">
                <h3 className="font-medium mb-2 text-foreground">Implemented</h3>
                <ul className="space-y-1.5 text-xs text-muted-foreground list-disc pl-4">
                  <li><code className="font-mono">cupsfilter</code> and rootless <code className="font-mono">ippeveprinter</code> + <code className="font-mono">ipptool</code> runners</li>
                  <li>11 test cases including transparency, gradients, short-edge duplex, US Letter, landscape, 4-page order, 2-up, and 300 DPI</li>
                  <li>Per-page SSIM/PSNR, header assertions, and red-overlay diff heatmaps</li>
                  <li>Upstream <code className="font-mono">OpenPrinting/cups</code> matrix workflow and regression tracking</li>
                </ul>
              </div>
              <div className="rounded-md border border-border p-4">
                <h3 className="font-medium mb-2 text-foreground">Planned</h3>
                <ul className="space-y-1.5 text-xs text-muted-foreground list-disc pl-4">
                  <li>Full <code className="font-mono">cupsd</code> + <code className="font-mono">lpadmin -m everywhere</code> queue submission</li>
                  <li>Printer Application (PAPPL) and <code className="font-mono">go-mfp</code> simulator backends</li>
                  <li>ICC/CMYK color management and CJK/Unicode font stress PDFs</li>
                  <li>External artifact storage and upstream PR comment bot</li>
                </ul>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card p-6">
            <h2 className="text-sm font-semibold mb-3">Active Test Pipeline</h2>
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-muted-foreground">
              {PIPELINE_STEPS.map((step, index) => (
                <span key={step} className="flex items-center gap-2">
                  <span className="px-2 py-1 rounded bg-muted text-foreground">
                    {step}
                  </span>
                  {index < PIPELINE_STEPS.length - 1 && <ArrowRight className="h-3 w-3" />}
                </span>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-card px-6 py-4">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-muted-foreground">
          <p>Community prototype — not an official OpenPrinting service.</p>
          <div className="flex items-center gap-4">
            <a
              href={REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-foreground transition-colors"
            >
              GitHub
            </a>
            <a
              href="https://openprinting.github.io/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-foreground transition-colors"
            >
              OpenPrinting
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
