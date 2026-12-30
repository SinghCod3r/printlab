export type TestStatus =
  | "queued"
  | "preparing"
  | "creating_queue"
  | "printing"
  | "capturing"
  | "evaluating"
  | "completed"
  | "failed"
  | "passed"
  | "running";

export type TestVerdict = "pass" | "fail" | "warning" | "skip" | "pending" | "running";

export type ColorMode = "color" | "monochrome" | "grayscale";

export type DuplexMode = "simplex" | "duplex";

export type Orientation = "portrait" | "landscape";

export type TestSuiteType = "single" | "smoke" | "full" | "regression" | "custom";

export type RegressionStatus = "open" | "investigating" | "resolved" | "wontfix";

export type PrintSystemType = "driverless-ipp" | "printer-application" | "legacy-ppd";

export type ArchitectureLayer =
  | "application"
  | "dialog"
  | "cups"
  | "filter"
  | "backend"
  | "transport"
  | "ecosystem"
  | "printer";

export interface Simulator {
  id: string;
  printerModelId: string;
  name: string;
  status: "online" | "offline" | "maintenance";
  capabilities: string[];
  repository: string;
  lastUpdate: string;
}

export interface TestCase {
  id: string;
  name: string;
  category: string;
  requirements: string[];
  expectedResult: string;
  threshold: number;
  document?: string;
  options?: Record<string, string>;
  expectedPages?: number;
}

export interface TestSuite {
  id: string;
  name: string;
  type: TestSuiteType;
  testCaseIds: string[];
  description: string;
  estimatedDuration: number;
}

export interface TestRunConfig {
  printerModelId: string;
  simulatorId: string;
  cupsVersionId: string;
  cupsFiltersVersion?: string;
  ghostscriptVersion?: string;
  printSystemType: PrintSystemType;
  colorMode: ColorMode;
  duplexMode: DuplexMode;
  orientation: Orientation;
  dpi: number;
  testSuiteId: string;
  documentId: string;
}

export interface TestRun {
  id: string;
  config: TestRunConfig;
  status: TestStatus;
  startedAt: string;
  completedAt: string | null;
  duration: number | null;
  totalTests: number;
  passedTests: number;
  failedTests: number;
  warningTests: number;
  currentTestIndex: number;
  results: TestResult[];
}

export interface PageImageMetrics {
  page: number;
  ssim: number;
  psnr: number;
  pixelDifference: number;
  affectedAreaPercent: number;
}

export interface ImageMetrics {
  ssim: number;
  psnr: number;
  pixelDifference: number;
  affectedAreaPercent: number;
  threshold: number;
}

export interface TestResult {
  id: string;
  runId: string;
  testCaseId: string;
  verdict: TestVerdict;
  metrics: ImageMetrics | null;
  pages?: PageImageMetrics[];
  failureReasons?: string[];
  executionDuration: number;
  timestamp: string;
  expectedImageUrl: string;
  actualImageUrl: string;
  differenceImageUrl: string;
  logs: string | null;
}

export interface Regression {
  id: string;
  testCaseId: string;
  printerModelId: string;
  simulatorId?: string;
  firstGoodRunId: string;
  firstBadRunId: string;
  firstGoodVersion: string;
  firstBadVersion: string;
  status: RegressionStatus;
  metricsChange: {
    before: { ssim: number | null; psnr: number | null };
    after: { ssim: number | null; psnr: number | null };
  };
  suspectedComponent: string;
  relatedRepository: string;
  detectedAt: string;
  resolvedAt?: string;
  resolvedRunId?: string;
}

export interface OpenPrintingProject {
  id: string;
  name: string;
  slug: string;
  description: string;
  url: string;
  language: string;
  role: string;
  architectureLayer: ArchitectureLayer;
  license?: string | null;
  defaultBranch?: string;
  isArchived?: boolean;
  stars?: number;
  forks?: number;
  openIssues?: number;
  latestRelease?: string | null;
  lastCommitDate?: string | null;
}

export interface CIPipeline {
  id: string;
  repository: string;
  url: string;
  commit: string;
  branch: string;
  status: string;
  duration: number;
  triggeredAt: string;
  completedAt: string | null;
}

export interface TestProvider {
  getProjects(): Promise<OpenPrintingProject[]>;
  getProject(slug: string): Promise<OpenPrintingProject | null>;
  getSimulators(): Promise<Simulator[]>;
  getTestCases(): Promise<TestCase[]>;
  getTestSuites(): Promise<TestSuite[]>;
  getTestRuns(): Promise<TestRun[]>;
  getTestRun(id: string): Promise<TestRun | null>;
  getTestResults(runId: string): Promise<TestResult[]>;
  getTestResult(runId: string, testId: string): Promise<TestResult | null>;
  getRegressions(): Promise<Regression[]>;
  getCIPipelines(): Promise<CIPipeline[]>;
}
