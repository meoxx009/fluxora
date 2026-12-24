export function safeInternalRedirect(target: string | null | undefined, fallback = "/app"): string {
  if (
    !target ||
    !target.startsWith("/") ||
    target.startsWith("//") ||
    target.startsWith("/\\") ||
    target.includes("://")
  ) {
    return fallback;
  }
  return target;
}

export const CURRENT_POLICY_VERSION = "v1.0";
