import type { AppSettings, PlannedRoute } from '../types/route';

const ROUTES_STORAGE_KEY = 'sendaplan_saved_routes_v1';
const SETTINGS_STORAGE_KEY = 'sendaplan_settings_v1';

export function loadSavedRoutes(): PlannedRoute[] {
  try {
    const raw = localStorage.getItem(ROUTES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveRouteToStorage(route: PlannedRoute): PlannedRoute[] {
  const existing = loadSavedRoutes();
  const filtered = existing.filter((r) => r.id !== route.id);
  const updated = [route, ...filtered].slice(0, 20);
  try {
    localStorage.setItem(ROUTES_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // ignore storage quota errors
  }
  return updated;
}

export function deleteRouteFromStorage(routeId: string): PlannedRoute[] {
  const existing = loadSavedRoutes();
  const updated = existing.filter((r) => r.id !== routeId);
  try {
    localStorage.setItem(ROUTES_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return updated;
}

export function renameRouteInStorage(routeId: string, newName: string): PlannedRoute[] {
  const trimmed = newName.trim();
  if (!trimmed) return loadSavedRoutes();
  const existing = loadSavedRoutes();
  const updated = existing.map((r) => (r.id === routeId ? { ...r, name: trimmed } : r));
  try {
    localStorage.setItem(ROUTES_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return updated;
}

export function loadAppSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { orsApiKey: '' };
    const parsed = JSON.parse(raw);
    return { orsApiKey: typeof parsed?.orsApiKey === 'string' ? parsed.orsApiKey : '' };
  } catch {
    return { orsApiKey: '' };
  }
}

export function saveAppSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}
