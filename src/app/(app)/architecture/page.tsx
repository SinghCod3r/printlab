import Link from "next/link";
import { ArrowDown, Cpu, Globe, Layers, type LucideIcon, Monitor, Network, Printer, Server, Settings } from "lucide-react";
import { Badge, PageHeader } from "@/components/ui";
import provider from "@/lib/provider";
import type { ArchitectureLayer, OpenPrintingProject } from "@/lib/types";

function LayerCard({
  title,
  icon: Icon,
  description,
  projects,
  colorClass,
  children,
}: {
  title: string;
  icon: LucideIcon;
  description: string;
  projects: OpenPrintingProject[];
  colorClass: string;
  children?: React.ReactNode;
}) {
  return (
    <div className={`relative flex flex-col rounded-xl border p-5 shadow-sm ${colorClass}`}>
      <div className="flex items-center gap-3 mb-3 border-b border-black/5 pb-3">
        <div className="p-2 bg-white rounded-lg shadow-sm">
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <h3 className="font-semibold text-base">{title}</h3>
          <p className="text-xs opacity-80">{description}</p>
        </div>
      </div>

      {children}

      {projects.length > 0 && (
        <div className="mt-4 pt-3 border-t border-black/5">
          <div className="text-[10px] font-semibold uppercase tracking-wider mb-2 opacity-70">
            Repositories ({projects.length})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {projects.map((project) => (
              <Link key={project.id} href={`/projects/${project.slug}`}>
                <span className="inline-flex items-center rounded-md bg-white/70 px-2 py-1 text-xs font-medium text-black/80 hover:bg-white transition-colors border border-black/10">
                  {project.name}
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default async function ArchitecturePage() {
  const projects = await provider.getProjects();
  const byLayer = (layer: ArchitectureLayer) =>
    projects.filter((project) => project.architectureLayer === layer);

  return (
    <div className="flex flex-col gap-8 max-w-6xl mx-auto">
      <PageHeader
        title="Printing Stack Architecture"
        description={`All ${projects.length} cataloged OpenPrinting repositories mapped across modern (CUPS 3.x) and legacy (CUPS 2.x) stacks.`}
      />

      <div className="grid lg:grid-cols-2 gap-10">
        <div className="flex flex-col gap-5">
          <h2 className="text-lg font-semibold text-center bg-card mx-auto px-4 py-1.5 rounded-full border border-border">
            Modern Stack (CUPS 3.x / Driverless)
          </h2>

          <LayerCard
            title="Applications & Admin Tools"
            icon={Monitor}
            description="User-facing apps and CUPS bindings"
            projects={byLayer("application")}
            colorClass="bg-blue-50/60 border-blue-200 text-blue-950"
          />

          <div className="flex justify-center -my-2">
            <ArrowDown className="text-blue-300 h-6 w-6" />
          </div>

          <LayerCard
            title="Common Print Dialog (CPDB)"
            icon={Layers}
            description="Desktop-agnostic print dialog frontends and backends"
            projects={byLayer("dialog")}
            colorClass="bg-sky-50/60 border-sky-200 text-sky-950"
          />

          <div className="flex justify-center -my-2">
            <ArrowDown className="text-sky-300 h-6 w-6" />
          </div>

          <LayerCard
            title="Print Server (CUPS)"
            icon={Server}
            description="All-IPP job spooling, discovery, and routing"
            projects={byLayer("cups")}
            colorClass="bg-indigo-50/70 border-indigo-200 text-indigo-950"
          />

          <div className="flex justify-center -my-2 items-center gap-2">
            <ArrowDown className="text-indigo-300 h-6 w-6" />
            <span className="text-[10px] font-mono bg-card px-2 py-0.5 rounded border border-indigo-200 text-indigo-700">
              IPP Everywhere
            </span>
          </div>

          <LayerCard
            title="Printer Applications & Drivers"
            icon={Printer}
            description="PAPPL-based IPP emulators for legacy printers"
            projects={byLayer("backend")}
            colorClass="bg-purple-50/60 border-purple-200 text-purple-950"
          />
        </div>

        <div className="flex flex-col gap-5">
          <h2 className="text-lg font-semibold text-center bg-card mx-auto px-4 py-1.5 rounded-full border border-border">
            Legacy Stack (CUPS 2.x / PPD)
          </h2>

          <LayerCard
            title="Print Server (CUPS 2.x)"
            icon={Server}
            description="PPD-based queues and local driver management"
            projects={byLayer("cups")}
            colorClass="bg-amber-50/60 border-amber-200 text-amber-950"
          />

          <div className="flex justify-center -my-2 items-center gap-2">
            <ArrowDown className="text-amber-300 h-6 w-6" />
            <span className="text-[10px] font-mono bg-card px-2 py-0.5 rounded border border-amber-200 text-amber-700">
              PDF / PostScript
            </span>
          </div>

          <LayerCard
            title="Filter Chain & PPD Tools"
            icon={Settings}
            description="Format conversion and PPD generation (PrintLab tests this layer today)"
            projects={byLayer("filter")}
            colorClass="bg-yellow-50/70 border-yellow-300 text-yellow-950"
          >
            <div className="text-xs font-mono text-center py-2 bg-white/70 rounded border border-yellow-200">
              pdftopdf → ghostscript → pwg-raster
            </div>
          </LayerCard>

          <div className="flex justify-center -my-2 items-center gap-2">
            <ArrowDown className="text-yellow-400 h-6 w-6" />
            <span className="text-[10px] font-mono bg-card px-2 py-0.5 rounded border border-yellow-200 text-yellow-700">
              Raster / PCL / PostScript
            </span>
          </div>

          <LayerCard
            title="Backends & Device Drivers"
            icon={Cpu}
            description="Hardware protocols and classic driver databases"
            projects={byLayer("backend")}
            colorClass="bg-slate-50 border-slate-200 text-slate-900"
          >
            <div className="flex items-center justify-center gap-2">
              <Badge className="bg-white">USB</Badge>
              <Badge className="bg-white">Socket</Badge>
              <Badge className="bg-white">LPD</Badge>
              <Badge className="bg-white">PPD</Badge>
            </div>
          </LayerCard>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <LayerCard
          title="Transport & IPP Protocol"
          icon={Network}
          description="IPP-over-USB proxies and protocol libraries"
          projects={byLayer("transport")}
          colorClass="bg-teal-50/70 border-teal-200 text-teal-950"
        />
        <LayerCard
          title="Web & Ecosystem Infrastructure"
          icon={Globe}
          description="Organization sites and printer database webapps"
          projects={byLayer("ecosystem")}
          colorClass="bg-zinc-50 border-zinc-200 text-zinc-900"
        />
      </div>
    </div>
  );
}
