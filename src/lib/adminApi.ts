export async function api(path: string, method = "GET", data?: unknown) {
  const response = await fetch(`/api/admin/${path}`, {
    method,
    headers: data ? { "Content-Type": "application/json" } : undefined,
    body: data ? JSON.stringify(data) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  const result = await response.json().catch(() => ({
    message:
      "The clinic server is unavailable. Start the operations server to use this workspace.",
  }));
  if (!response.ok) throw new Error(result.message || "Please sign in again.");
  return result;
}
