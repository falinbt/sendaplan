import type { Season, TrackPoint } from '../types/route';

export const STAGE_COLORS = [
  '#059669', // Emerald 600
  '#0284c7', // Sky 600
  '#d97706', // Amber 600
  '#dc2626', // Red 600
  '#7c3aed', // Violet 600
  '#0d9488', // Teal 600
];

const R_EARTH_KM = 6371;

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R_EARTH_KM * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Estimates hiking time in minutes using Naismith's rule adapted with MIDE/Tranter adjustments:
 * - Trail base speed: 4.0 km/h (road/easy track: 4.8 km/h)
 * - Ascent: +1 min per 6.67 m (~400 m/h MIDE standard)
 * - Steep descent: minor penalty for descents to account for knee braking
 */
export function estimateHikingMinutes(
  distanceKm: number,
  elevationGainM: number,
  elevationLossM: number,
  mode: 'trail' | 'road' = 'trail'
): number {
  const baseSpeedKmh = mode === 'trail' ? 4.0 : 4.7;
  const ascentRateMh = mode === 'trail' ? 400 : 480;
  const descentRateMh = 650;

  const horizontalHours = distanceKm / baseSpeedKmh;
  const ascentHours = elevationGainM / ascentRateMh;
  const descentHours = elevationLossM / descentRateMh;

  // MIDE combines horizontal & vertical with the longer + half of the shorter for realism
  const totalHours =
    horizontalHours + ascentHours * 0.85 + descentHours * 0.25;

  return Math.max(25, Math.round(totalHours * 60));
}

/**
 * MIDE physical effort rating (1 to 5) based on total duration
 */
export function calculateMideEffort(minutes: number, gainM: number): number {
  const hours = minutes / 60;
  if (hours < 2 && gainM < 250) return 1;
  if (hours < 4 && gainM < 500) return 2;
  if (hours < 6 && gainM < 850) return 3;
  if (hours < 8 && gainM < 1250) return 4;
  return 5;
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} h`;
  return `${h} h ${m.toString().padStart(2, '0')} min`;
}

export function computeTrackStats(points: TrackPoint[]): {
  distanceKm: number;
  elevationGainM: number;
  elevationLossM: number;
} {
  if (points.length < 2) {
    return { distanceKm: 0, elevationGainM: 0, elevationLossM: 0 };
  }

  let dist = 0;
  let gain = 0;
  let loss = 0;

  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    dist += haversineKm(prev.lat, prev.lon, curr.lat, curr.lon);
    const dEle = curr.ele - prev.ele;
    if (dEle > 0.8) gain += dEle;
    else if (dEle < -0.8) loss += Math.abs(dEle);
  }

  return {
    distanceKm: Number(dist.toFixed(1)),
    elevationGainM: Math.round(gain),
    elevationLossM: Math.round(loss),
  };
}

export function enrichTrackDistances(raw: Array<{ lat: number; lon: number; ele: number }>): TrackPoint[] {
  let cumulative = 0;
  return raw.map((pt, idx) => {
    if (idx > 0) {
      cumulative += haversineKm(raw[idx - 1].lat, raw[idx - 1].lon, pt.lat, pt.lon);
    }
    return {
      lat: pt.lat,
      lon: pt.lon,
      ele: Math.round(pt.ele),
      distKm: Number(cumulative.toFixed(2)),
    };
  });
}

/**
 * Parses direct coordinates like "40.741, -4.056" or "40.741 -4.056"
 */
export function parseDirectCoordinates(text: string): { lat: number; lon: number } | null {
  const cleaned = text.trim();
  const match = cleaned.match(/^(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (!match) return null;
  const lat = parseFloat(match[1]);
  const lon = parseFloat(match[2]);
  if (Number.isNaN(lat) || Number.isNaN(lon)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  return { lat, lon };
}

export function getSeasonInfo(season: Season): {
  label: string;
  daylightHours: string;
  alerts: string[];
} {
  switch (season) {
    case 'summer':
      return {
        label: 'Verano',
        daylightHours: '~14,5 h de luz (06:50 – 21:30)',
        alerts: [
          'Riesgo de calor intenso en horas centrales (13:00–17:00): madruga para afrontar las subidas principales con sombra.',
          'Algunas fuentes estacionales pueden estar secas en julio y agosto; lleva al menos 2–2,5 L de capacidad.',
          'Protección solar alta (SPF 50+), gorra y gafas de sol imprescindibles en crestas y zonas expuestas.',
        ],
      };
    case 'winter':
      return {
        label: 'Invierno',
        daylightHours: '~9,5 h de luz (08:30 – 17:55)',
        alerts: [
          'Jornadas cortas de luz: inicia antes de las 08:30 y lleva frontal con pilas de repuesto obligatorio.',
          'Posibilidad de nieve, hielo o placas heladas por encima de 1.500 m: verifica parte nivológico y lleva crampones/polainas si procede.',
          'Lleva sistema de capas (térmica + plumas/fibra + membrana impermeable) y guantes/gorro de repuesto.',
        ],
      };
    case 'autumn':
      return {
        label: 'Otoño',
        daylightHours: '~11 h de luz (08:05 – 19:10)',
        alerts: [
          'Tardes que acortan rápido: controla los horarios de paso para llegar al pueblo antes del anochecer.',
          'Cambios bruscos de temperatura al caer el sol y posibles nieblas en collados: lleva chaqueta cortavientos e impermeable.',
          'Suelo húmedo y hojarasca en senderos de bosque: bastones y suela con buen agarre recomendados.',
        ],
      };
    case 'spring':
    default:
      return {
        label: 'Primavera',
        daylightHours: '~13,5 h de luz (07:15 – 20:45)',
        alerts: [
          'Tiempo variable y posibilidad de tormentas de tarde en montaña: incluye capa impermeable siempre en la mochila.',
          'Deshielo en arroyos y pasos altos: revisa cruces de río y posible barro en senderos umbríos.',
          'Fuentes generalmente con buen caudal, aunque conviene potabilizar en zonas ganaderas.',
        ],
      };
  }
}

export function buildAccommodationUrl(villageName: string, lat: number, lon: number): string {
  const query = encodeURIComponent(`albergue casa rural camping alojamiento ${villageName}`);
  return `https://www.google.com/maps/search/${query}/@${lat.toFixed(4)},${lon.toFixed(4)},14z`;
}
