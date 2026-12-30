import { GitCommit, Printer, Settings2 } from "lucide-react";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";
import provider from "@/lib/provider";
import { statusBg } from "@/lib/utils";

export default async function SimulatorsPage() {
  const simulators = await provider.getSimulators();

  if (simulators.length === 0) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto">
        <PageHeader title="Printer Simulators" description="Configured virtual print targets" />
        <EmptyState
          title="No Simulators Configured"
          description="No virtual printer targets are currently defined in data/simulators.json."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <PageHeader
        title="Printer Simulators"
        description="Virtual print targets configured for automated test runs"
      />

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {simulators.map((simulator) => (
          <Card key={simulator.id} className="flex flex-col h-full border-border">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-2 min-w-0">
                <div className="p-2 bg-blue-50 rounded-md shrink-0">
                  <Printer className="h-5 w-5 text-blue-600" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-semibold text-sm text-foreground line-clamp-2">{simulator.name}</h3>
                  <p className="text-xs font-mono text-muted-foreground">{simulator.id}</p>
                </div>
              </div>
              <Badge className={`${statusBg(simulator.status)} capitalize shrink-0`}>
                {simulator.status}
              </Badge>
            </div>

            <div className="flex-1 space-y-4">
              <div>
                <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <Settings2 className="h-3.5 w-3.5" /> Capabilities
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {simulator.capabilities.map((cap) => (
                    <Badge key={cap} className="bg-muted text-muted-foreground font-normal border-transparent">
                      {cap}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-4 mt-4 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
              <a
                href={simulator.repository}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 hover:text-foreground transition-colors"
              >
                <GitCommit className="h-3.5 w-3.5" />
                Repository
              </a>
              <span>Updated: {new Date(simulator.lastUpdate).toLocaleDateString()}</span>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
