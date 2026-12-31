export type TerrainPreference = 'trails' | 'balanced' | 'easy';
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export type RouteMode = 'trail' | 'road';
export type PoiCategory =
  | 'water_potable'
  | 'water_non_potable'
  | 'highlight'
  | 'paid_attraction'
  | 'shelter'
  | 'viewpoint'
  | 'shop'
  | 'pharmacy'
  | 'escape';
export type MapLayerType = 'osm' | 'opentopo';

export interface ExternalLink {
  label: string;
  url: string;
  kind?: 'maps' | 'osm' | 'wiki' | 'tickets' | 'trails' | 'weather' | 'accommodation';
}

export interface GeoPoint {
  lat: number;
  lon: number;
  name: string;
  subtitle?: string;
}

export interface TrackPoint {
  lat: number;
  lon: number;
  ele: number; // meters
  distKm: number; // cumulative distance within stage or route
}

export interface PoiWaypoint {
  id: string;
  category: PoiCategory;
  name: string;
  lat: number;
  lon: number;
  description?: string;
  stageIndex?: number;
  distanceFromRouteM?: number;
  isPotable?: boolean;
  isPaid?: boolean;
  isOffRoute?: boolean;
  estimatedPrice?: string;
  detourExtraKm?: number;
  links?: ExternalLink[];
}

export interface EscapePoint {
  id: string;
  name: string;
  lat: number;
  lon: number;
  kmMark: number;
  accessNote: string;
  nearestVillageOrRoad: string;
  stageIndex: number;
  links?: ExternalLink[];
}

export interface TrailVerificationReport {
  status: 'verified' | 'caution' | 'fallback';
  checkedAt: string;
  officialTrailsFound: Array<{
    name: string;
    ref?: string;
    osmUrl: string;
  }>;
  activeSegmentsCount: number;
  restrictedOrClosedCount: number;
  summary: string;
  warnings: string[];
  verificationLinks: ExternalLink[];
}

export interface WeatherSummary {
  locationName: string;
  tempMin: number;
  tempMax: number;
  precipitationProb: number;
  precipitationMm: number;
  windMaxKmh: number;
  weatherCode: number;
  conditionLabel: string;
  isLive: boolean;
  dateLabel: string;
}

export interface RouteVariant {
  mode: RouteMode;
  points: TrackPoint[];
  distanceKm: number;
  elevationGainM: number;
  elevationLossM: number;
  estimatedMinutes: number;
  mideEffort: number; // 1-5 scale
  surfaceSummary: string;
  source: 'brouter' | 'ors' | 'osrm' | 'demo';
}

export interface Stage {
  id: string;
  dayNumber: number;
  title: string;
  color: string;
  startPoint: GeoPoint;
  endPoint: GeoPoint;
  overnightType: 'village' | 'refuge' | 'finish';
  activeMode: RouteMode;
  trailVariant: RouteVariant;
  roadVariant: RouteVariant;
  weatherStart?: WeatherSummary;
  weatherEnd?: WeatherSummary;
  escapePoints: EscapePoint[];
  notes: string[];
}

export interface RouteFormInput {
  start: GeoPoint | null;
  end: GeoPoint | null;
  isCircular: boolean;
  nights: number;
  targetKm: number;
  kmMode: 'total' | 'per_day';
  terrain: TerrainPreference;
  season: Season;
}

export interface AssistantOption {
  id: string;
  label: string;
  description: string;
  metrics?: string;
  badge?: string;
  recommended?: boolean;
}

export interface AssistantQuestion {
  id: string;
  category:
    | 'terrain'
    | 'overnight'
    | 'water_shops'
    | 'season_safety'
    | 'scenic_detour'
    | 'paid_site';
  title: string;
  prompt: string;
  options: AssistantOption[];
  defaultOptionId: string;
  links?: ExternalLink[];
  priceTag?: string;
}

export type AssistantAnswers = Record<string, string>;

export interface GearItem {
  id: string;
  category: 'Calzado y Ropa' | 'Agua y Nutrición' | 'Pernocta y Mochila' | 'Seguridad y Orientación';
  name: string;
  detail?: string;
  essential: boolean;
  checked: boolean;
}

export interface PlannedRoute {
  id: string;
  name: string;
  createdAt: string;
  createdWith?: 'ai' | 'manual' | 'demo';
  input: RouteFormInput;
  assistantAnswers: AssistantAnswers;
  stages: Stage[];
  pois: PoiWaypoint[];
  offRoutePois5km?: PoiWaypoint[];
  trailVerification: TrailVerificationReport;
  seasonAlerts: string[];
  dataMode: 'live' | 'hybrid' | 'demo';
  gearChecklist: GearItem[];
}

export interface AppSettings {
  orsApiKey: string;
}

export interface HoverMapPoint {
  lat: number;
  lon: number;
  ele: number;
  distKm: number;
  stageIndex: number;
}
