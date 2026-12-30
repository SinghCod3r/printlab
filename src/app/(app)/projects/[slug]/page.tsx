import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CircleDot, ExternalLink, GitFork, Package, Star } from "lucide-react";
import { Badge, Card, PageHeader } from "@/components/ui";
import provider from "@/lib/provider";
import { formatShortDate } from "@/lib/utils";

interface ProjectPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  const projects = await provider.getProjects();
  return projects.map((project) => ({
    slug: project.slug,
  }));
}

export default async function ProjectPage({ params }: ProjectPageProps) {
  const { slug } = await params;
  const project = await provider.getProject(slug);

  if (!project) {
    notFound();
  }

  return (
    <div className="flex flex-col gap-6 max-w-5xl mx-auto">
      <Link
        href="/projects"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground w-fit"
      >
        <ArrowLeft className="h-4 w-4" />
        All projects
      </Link>

      <PageHeader
        title={project.name}
        description={project.description}
        actions={
          <Badge className="bg-muted text-muted-foreground capitalize">
            {project.architectureLayer}
          </Badge>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 flex flex-col gap-6">
          <Card className="p-6 space-y-4">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <Package className="w-4 h-4" />
              Overview
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {project.description}
            </p>
            {project.role && project.role !== project.description && (
              <p className="text-sm text-foreground">{project.role}</p>
            )}
            <a
              href={project.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
            >
              View Repository on GitHub
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </Card>

          <div className="grid grid-cols-3 gap-4">
            <Card className="p-4">
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <Star className="h-3.5 w-3.5" /> Stars
              </span>
              <span className="mt-1 block text-xl font-semibold tabular-nums">
                {project.stars ?? "--"}
              </span>
            </Card>
            <Card className="p-4">
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <GitFork className="h-3.5 w-3.5" /> Forks
              </span>
              <span className="mt-1 block text-xl font-semibold tabular-nums">
                {project.forks ?? "--"}
              </span>
            </Card>
            <Card className="p-4">
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <CircleDot className="h-3.5 w-3.5" /> Open Issues
              </span>
              <span className="mt-1 block text-xl font-semibold tabular-nums">
                {project.openIssues ?? "--"}
              </span>
            </Card>
          </div>
        </div>

        <Card className="p-6 h-fit">
          <h3 className="font-semibold text-sm mb-4 border-b border-border pb-2">Repository Metadata</h3>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">Layer</dt>
              <dd className="font-medium capitalize">{project.architectureLayer}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">Language</dt>
              <dd className="font-medium">{project.language}</dd>
            </div>
            {project.latestRelease && (
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Latest Release</dt>
                <dd className="font-medium font-mono text-xs">{project.latestRelease}</dd>
              </div>
            )}
            {project.defaultBranch && (
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Default Branch</dt>
                <dd className="font-medium font-mono text-xs">{project.defaultBranch}</dd>
              </div>
            )}
            {project.lastCommitDate && (
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Last Commit</dt>
                <dd className="font-medium text-xs">{formatShortDate(project.lastCommitDate)}</dd>
              </div>
            )}
            {project.license && (
              <div className="flex flex-col gap-0.5 pt-2 border-t border-border">
                <dt className="text-muted-foreground text-xs">License</dt>
                <dd className="font-medium text-xs">{project.license}</dd>
              </div>
            )}
          </dl>
        </Card>
      </div>
    </div>
  );
}
