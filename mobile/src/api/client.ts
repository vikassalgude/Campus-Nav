import Constants from 'expo-constants';

/**
 * Backend API Client for CampusNav
 * Resolves backend URL in order:
 * 1. EXPO_PUBLIC_API_URL environment variable (if set)
 * 2. Host from Expo dev server (Constants.expoConfig?.hostUri) on port 4000
 * 3. null (caller shows clear configuration error)
 */

export interface RoomData {
  id: string;
  floorId: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  isDemoData: boolean;
}

export interface BuildingData {
  id: string;
  name: string;
  isDemoData: boolean;
}

export interface FloorData {
  id: string;
  buildingId: string;
  level: number;
  originNote?: string | null;
  widthMeters: number;
  heightMeters: number;
  isDemoData: boolean;
  rooms: RoomData[];
  building?: BuildingData;
}

export interface GraphNode {
  id: string;
  floorId: string;
  label: string;
  type: string;
  x: number;
  y: number;
  isDemoData: boolean;
}

export interface GraphEdge {
  id: string;
  floorId: string;
  fromNodeId: string;
  toNodeId: string;
  weightMeters: number;
  wheelchairAccessible: boolean;
  isDemoData: boolean;
}

export interface FloorGraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export function resolveDefaultApiBaseUrl(): string | null {
  const envUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (envUrl) {
    return envUrl;
  }

  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const host = hostUri.split(':')[0];
    if (host) {
      return `http://${host}:4000`;
    }
  }

  return null;
}

let currentBaseUrl: string | null = resolveDefaultApiBaseUrl();

export function getApiBaseUrl(): string | null {
  return currentBaseUrl;
}

export function setApiBaseUrl(newUrl: string): void {
  let cleaned = newUrl.trim();
  if (!cleaned) {
    currentBaseUrl = null;
    return;
  }
  if (cleaned.endsWith('/')) {
    cleaned = cleaned.slice(0, -1);
  }
  if (!cleaned.startsWith('http://') && !cleaned.startsWith('https://')) {
    cleaned = `http://${cleaned}`;
  }
  currentBaseUrl = cleaned;
}

async function fetchWithTimeout(url: string, timeoutMs: number = 4000): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { 'Cache-Control': 'no-cache' },
    });
    return response;
  } catch (err: any) {
    if (err.name === 'AbortError') {
      throw new Error(`Connection timed out after ${timeoutMs / 1000}s. Backend at ${currentBaseUrl} did not respond.`);
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}

function requireBaseUrl(): string {
  if (!currentBaseUrl) {
    throw new Error(
      'Backend URL could not be determined. Set EXPO_PUBLIC_API_URL in mobile/.env (e.g. http://<your-laptop-ip>:4000) or tap "Edit IP" to enter your computer\'s LAN IP.'
    );
  }
  return currentBaseUrl;
}

export async function checkBackendHealth(): Promise<boolean> {
  if (!currentBaseUrl) return false;
  try {
    const res = await fetchWithTimeout(`${currentBaseUrl}/api/health`, 3000);
    if (!res.ok) return false;
    const data = await res.json();
    return data.status === 'ok';
  } catch (err) {
    console.warn(`[API] Health check failed for ${currentBaseUrl}:`, err);
    return false;
  }
}

export async function fetchFloor(floorId: string): Promise<FloorData> {
  const baseUrl = requireBaseUrl();
  const url = `${baseUrl}/api/floors/${floorId}`;
  try {
    const res = await fetchWithTimeout(url, 4000);
    if (!res.ok) {
      const errorBody = await res.text().catch(() => '');
      throw new Error(`Failed to fetch floor (${res.status}): ${errorBody || res.statusText}`);
    }
    return await res.json();
  } catch (err: any) {
    throw new Error(`Cannot reach backend at ${url}. ${err?.message || ''}`);
  }
}

export async function fetchFloorGraph(floorId: string): Promise<FloorGraphData> {
  const baseUrl = requireBaseUrl();
  const url = `${baseUrl}/api/floors/${floorId}/graph`;
  try {
    const res = await fetchWithTimeout(url, 4000);
    if (!res.ok) {
      const errorBody = await res.text().catch(() => '');
      throw new Error(`Failed to fetch floor graph (${res.status}): ${errorBody || res.statusText}`);
    }
    return await res.json();
  } catch (err: any) {
    throw new Error(`Cannot reach backend at ${url}. ${err?.message || ''}`);
  }
}
