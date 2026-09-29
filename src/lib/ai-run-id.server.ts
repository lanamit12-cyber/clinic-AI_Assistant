/** Keep all tool steps of one assistant turn associated with the gateway-issued run. */
export function createGatewayRunFetch() {
  let runId: string | undefined;
  return async (input: RequestInfo | URL, init?: RequestInit) => {
    const headers = new Headers(init?.headers);
    if (runId) headers.set("X-Lovable-AIG-Run-ID", runId);
    const response = await fetch(input, { ...init, headers });
    runId ??= response.headers.get("X-Lovable-AIG-Run-ID")?.trim() || undefined;
    return response;
  };
}