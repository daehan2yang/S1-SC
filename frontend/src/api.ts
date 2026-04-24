import type { PortalModule } from "./types";

interface ModulesResponse {
  modules?: PortalModule[];
}

const normalizeBaseUrl = (value: string | undefined) => value?.replace(/\/+$/, "") ?? "";

export const API_BASE_URL = normalizeBaseUrl(import.meta.env.VITE_API_BASE_URL);

export async function fetchModules(): Promise<PortalModule[]> {
  const response = await fetch(`${API_BASE_URL}/api/modules`);

  if (!response.ok) {
    throw new Error(`Failed to load modules: ${response.status}`);
  }

  const payload = (await response.json()) as ModulesResponse;
  return payload.modules ?? [];
}
