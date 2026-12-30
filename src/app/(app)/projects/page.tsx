import Link from "next/link";
import { CircleDot, FolderOpen, GitBranch, Star } from "lucide-react";
import { Badge, Card, PageHeader } from "@/components/ui";
import provider from "@/lib/provider";

export default async function ProjectsPage() {
  const projects = await provider.getProjects();

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <PageHeader
        title="OpenPrinting Projects"
        description={`${projects.length} repositories that make up the OpenPrinting stack`}
      />

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {projects.map((project) => (
          <Link key={project.id} href={`/projects/${project.slug}`}>
            <Card className="h-full flex flex-col hover:border-primary/40 hover:shadow-sm transition-all group">
              <div className="flex items-start justify-between gap-2 mb-3">
                <div className="flex items-center gap-2 min-w-0">
                  <FolderOpen className="h-4 w-4 text-primary shrink-0" />
                  <h3 className="font-semibold text-sm text-foreground group-hover:text-primary transition-colors truncate">
                    {project.name}
                  </h3>
                </div>
                <Badge className="bg-muted text-muted-foreground capitalize shrink-0">
                  {project.architectureLayer}
                </Badge>
              </div>

              <p className="text-xs text-muted-foreground line-clamp-3 mb-4 flex-1">
                {project.description}
              </p>

              <div className="pt-3 border-t border-border mt-auto flex items-center justify-between text-xs text-muted-foreground">
                <span className="font-medium">{project.language}</span>
                <div className="flex items-center gap-3 tabular-nums">
                  {project.stars !== undefined && (
                    <span className="flex items-center gap-1">
                      <Star className="h-3.5 w-3.5" /> {project.stars}
                    </span>
                  )}
                  {project.openIssues !== undefined && (
                    <span className="flex items-center gap-1">
                      <CircleDot className="h-3.5 w-3.5" /> {project.openIssues}
                    </span>
                  )}
                  <GitBranch className="h-3.5 w-3.5" />
                </div>
              </div>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
