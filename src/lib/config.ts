export const BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH ?? "/printlab").replace(/\/$/, "");
export const GITHUB_REPO = process.env.NEXT_PUBLIC_GITHUB_REPO ?? "SinghCod3r/printlab";
export const REPO_URL = `https://github.com/${GITHUB_REPO}`;
export const REPO_ACTIONS_API = `https://api.github.com/repos/${GITHUB_REPO}/actions`;

export function withBasePath(path: string): string {
  if (!path) return "";
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  if (BASE_PATH && normalized.startsWith(`${BASE_PATH}/`)) return normalized;
  return `${BASE_PATH}${normalized}`;
}
