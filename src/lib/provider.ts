import fs from "node:fs";
import path from "node:path";
import { withBasePath } from "./config";
import type {
  ArchitectureLayer,
  CIPipeline,
  ColorMode,
  DuplexMode,
  OpenPrintingProject,
  Orientation,
  PageImageMetrics,
  PrintSystemType,
  Regression,
  RegressionStatus,
  Simulator,
  TestCase,
  TestProvider,
  TestResult,
  TestRun,
  TestStatus,
  TestSuite,
  TestSuiteType,
  TestVerdict,
} from "./types";

const DATA_DIR = path.join(process.cwd(), "data");

interface RawProject {
  id: string;
  name: string;
  slug: string;
  description?: string;
  url?: string;
  repository?: string;
  language?: string;
  role?: string;
  architectureLayer?: string;
  license?: string | null;
  defaultBranch?: string;
  isArchived?: boolean;
  stars?: number;
  forks?: number;
  openIssues?: number;
  latestRelease?: string | null;
  lastCommitDate?: string | null;
}

interface RawSimulator {
  id: string;
  printerModelId: string;
  name: string;
  status: string;
  capabilities: string | string[];
  repository: string;
  lastUpdate: string;
}

interface RawCase {
  id: string;
  name: string;
  category: string;
  requirements?: string | string[];
  expectedResult: string;
  threshold: number;
  document?: string;
  options?: Record<string, string>;
  expectedPages?: number;
}

interface RawSuite {
  id: string;
  name: string;
  type: string;
  description: string;
  estimatedDuration: number;
  testCaseIds?: string[];
  testCases?: { id: string }[];
}

interface RawResult {
  id: string;
  runId: string;
  testCaseId: string;
  verdict: string;
  ssim?: number | null;
  psnr?: number | null;
  pixelDifference?: number;
  affectedAreaPercent?: number;
  threshold?: number;
  pages?: PageImageMetrics[];
  failureReasons?: string[];
  executionDuration?: number;
  timestamp: string;
  expectedImageUrl?: string | null;
  actualImageUrl?: string | null;
  differenceImageUrl?: string | null;
  logs?: string | null;
}

interface RawRun {
  id: string;
  printerModelId?: string;
  simulatorId?: string;
  cupsVersion?: string;
  cupsFiltersVersion?: string;
  ghostscriptVersion?: string;
  printSystemType?: string;
  colorMode?: string;
  duplexMode?: string;
  orientation?: string;
  dpi?: number;
  testSuiteId?: string;
  documentId?: string;
  status: string;
  startedAt: string;
  completedAt?: string | null;
  duration?: number | null;
  totalTests: number;
  passedTests: number;
  failedTests: number;
  warningTests: number;
  currentTestIndex: number;
  results?: RawResult[];
}

interface RawRegression {
  id: string;
  testCaseId: string;
  printerModelId: string;
  simulatorId?: string;
  firstGoodRunId: string;
  firstBadRunId: string;
  firstGoodVersion: string;
  firstBadVersion: string;
  status: string;
  detectedAt: string;
  resolvedAt?: string;
  resolvedRunId?: string;
  beforeSsim?: number | null;
  afterSsim?: number | null;
  beforePsnr?: number | null;
  afterPsnr?: number | null;
  suspectedComponent?: string;
  relatedRepository?: string;
}

interface RawPipeline {
  id: string;
  repository: string;
  commit: string;
  branch: string;
  status: string;
  duration: number;
  triggeredAt: string;
  completedAt?: string | null;
}

const VALID_LAYERS = new Set<ArchitectureLayer>([
  "application",
  "dialog",
  "cups",
  "filter",
  "backend",
  "transport",
  "ecosystem",
  "printer",
]);

function readJson<T>(filename: string, fallback: T): T {
  const filePath = path.join(DATA_DIR, filename);
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, "utf-8")) as T;
}

function normalizeResult(raw: RawResult): TestResult {
  const hasMetrics = raw.ssim !== null && raw.ssim !== undefined;
  return {
    id: raw.id,
    runId: raw.runId,
    testCaseId: raw.testCaseId,
    verdict: raw.verdict.toLowerCase() as TestVerdict,
    metrics: hasMetrics
      ? {
          ssim: raw.ssim as number,
          psnr: raw.psnr ?? 0,
          pixelDifference: raw.pixelDifference ?? 0,
          affectedAreaPercent: raw.affectedAreaPercent ?? 0,
          threshold: raw.threshold ?? 0.95,
        }
      : null,
    pages: raw.pages,
    failureReasons: raw.failureReasons,
    executionDuration: raw.executionDuration ?? 0,
    timestamp: raw.timestamp,
    expectedImageUrl: raw.expectedImageUrl ? withBasePath(raw.expectedImageUrl) : "",
    actualImageUrl: raw.actualImageUrl ? withBasePath(raw.actualImageUrl) : "",
    differenceImageUrl: raw.differenceImageUrl ? withBasePath(raw.differenceImageUrl) : "",
    logs: raw.logs ?? null,
  };
}

function normalizeRun(raw: RawRun): TestRun {
  return {
    id: raw.id,
    config: {
      printerModelId: raw.printerModelId ?? "printlab-virtual",
      simulatorId: raw.simulatorId ?? "sim-cupsfilter",
      cupsVersionId: raw.cupsVersion ?? "unknown",
      cupsFiltersVersion: raw.cupsFiltersVersion,
      ghostscriptVersion: raw.ghostscriptVersion,
      printSystemType: (raw.printSystemType ?? "legacy-ppd") as PrintSystemType,
      colorMode: (raw.colorMode ?? "color") as ColorMode,
      duplexMode: (raw.duplexMode ?? "simplex") as DuplexMode,
      orientation: (raw.orientation ?? "portrait") as Orientation,
      dpi: raw.dpi ?? 150,
      testSuiteId: raw.testSuiteId ?? "suite-full",
      documentId: raw.documentId ?? "suite",
    },
    status: raw.status.toLowerCase() as TestStatus,
    startedAt: raw.startedAt,
    completedAt: raw.completedAt ?? null,
    duration: raw.duration ?? null,
    totalTests: raw.totalTests,
    passedTests: raw.passedTests,
    failedTests: raw.failedTests,
    warningTests: raw.warningTests,
    currentTestIndex: raw.currentTestIndex,
    results: (raw.results ?? []).map(normalizeResult),
  };
}

class JsonProvider implements TestProvider {
  async getProjects(): Promise<OpenPrintingProject[]> {
    return readJson<RawProject[]>("projects.json", []).map((project) => {
      const layer = project.architectureLayer as ArchitectureLayer;
      return {
        id: project.id,
        name: project.name,
        slug: project.slug,
        description: project.description || project.role || "No description provided.",
        url: project.url ?? project.repository ?? `https://github.com/OpenPrinting/${project.id}`,
        language: project.language ?? "Unknown",
        role: project.role ?? "",
        architectureLayer: VALID_LAYERS.has(layer) ? layer : "ecosystem",
        license: project.license ?? null,
        defaultBranch: project.defaultBranch,
        isArchived: project.isArchived,
        stars: project.stars,
        forks: project.forks,
        openIssues: project.openIssues,
        latestRelease: project.latestRelease ?? null,
        lastCommitDate: project.lastCommitDate ?? null,
      };
    });
  }

  async getProject(slug: string): Promise<OpenPrintingProject | null> {
    const projects = await this.getProjects();
    return projects.find((project) => project.slug === slug) ?? null;
  }

  async getSimulators(): Promise<Simulator[]> {
    return readJson<RawSimulator[]>("simulators.json", []).map((sim) => ({
      id: sim.id,
      printerModelId: sim.printerModelId,
      name: sim.name,
      status: sim.status as Simulator["status"],
      capabilities: Array.isArray(sim.capabilities)
        ? sim.capabilities
        : sim.capabilities.split(",").map((item) => item.trim()).filter(Boolean),
      repository: sim.repository,
      lastUpdate: sim.lastUpdate,
    }));
  }

  async getTestCases(): Promise<TestCase[]> {
    return readJson<RawCase[]>("cases.json", []).map((testCase) => ({
      id: testCase.id,
      name: testCase.name,
      category: testCase.category,
      requirements: Array.isArray(testCase.requirements)
        ? testCase.requirements
        : (testCase.requirements ?? "").split(",").map((item) => item.trim()).filter(Boolean),
      expectedResult: testCase.expectedResult,
      threshold: testCase.threshold,
      document: testCase.document,
      options: testCase.options,
      expectedPages: testCase.expectedPages,
    }));
  }

  async getTestSuites(): Promise<TestSuite[]> {
    return readJson<RawSuite[]>("suites.json", []).map((suite) => ({
      id: suite.id,
      name: suite.name,
      type: suite.type as TestSuiteType,
      description: suite.description,
      estimatedDuration: suite.estimatedDuration,
      testCaseIds: suite.testCaseIds ?? (suite.testCases ?? []).map((item) => item.id),
    }));
  }

  async getTestRuns(): Promise<TestRun[]> {
    return readJson<RawRun[]>("runs.json", [])
      .map(normalizeRun)
      .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
  }

  async getTestRun(id: string): Promise<TestRun | null> {
    const runs = await this.getTestRuns();
    return runs.find((run) => run.id === id) ?? null;
  }

  async getTestResults(runId: string): Promise<TestResult[]> {
    const run = await this.getTestRun(runId);
    return run?.results ?? [];
  }

  async getTestResult(runId: string, testId: string): Promise<TestResult | null> {
    const results = await this.getTestResults(runId);
    return results.find((result) => result.testCaseId === testId) ?? null;
  }

  async getRegressions(): Promise<Regression[]> {
    return readJson<RawRegression[]>("regressions.json", [])
      .map((reg) => ({
        id: reg.id,
        testCaseId: reg.testCaseId,
        printerModelId: reg.printerModelId,
        simulatorId: reg.simulatorId,
        firstGoodRunId: reg.firstGoodRunId,
        firstBadRunId: reg.firstBadRunId,
        firstGoodVersion: reg.firstGoodVersion,
        firstBadVersion: reg.firstBadVersion,
        status: reg.status as RegressionStatus,
        metricsChange: {
          before: { ssim: reg.beforeSsim ?? null, psnr: reg.beforePsnr ?? null },
          after: { ssim: reg.afterSsim ?? null, psnr: reg.afterPsnr ?? null },
        },
        suspectedComponent: reg.suspectedComponent ?? "",
        relatedRepository: reg.relatedRepository ?? "",
        detectedAt: reg.detectedAt,
        resolvedAt: reg.resolvedAt,
        resolvedRunId: reg.resolvedRunId,
      }))
      .sort((a, b) => Date.parse(b.detectedAt) - Date.parse(a.detectedAt));
  }

  async getCIPipelines(): Promise<CIPipeline[]> {
    const projects = await this.getProjects();
    const repoUrls = new Map(projects.map((project) => [project.id, project.url.replace(/\/$/, "")]));
    return readJson<RawPipeline[]>("pipelines.json", [])
      .map((pipeline) => {
        const base = repoUrls.get(pipeline.repository) ?? `https://github.com/OpenPrinting/${pipeline.repository}`;
        return {
          id: pipeline.id,
          repository: pipeline.repository,
          url: `${base}/actions/runs/${pipeline.id}`,
          commit: pipeline.commit,
          branch: pipeline.branch,
          status: pipeline.status,
          duration: pipeline.duration,
          triggeredAt: pipeline.triggeredAt,
          completedAt: pipeline.completedAt ?? null,
        };
      })
      .sort((a, b) => Date.parse(b.triggeredAt) - Date.parse(a.triggeredAt));
  }
}

const provider = new JsonProvider();
export default provider;
