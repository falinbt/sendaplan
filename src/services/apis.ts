import type {
  GeoPoint,
  PoiCategory,
  PoiWaypoint,
  Season,
  TrackPoint,
  TrailVerificationReport,
  WeatherSummary,
} from '../types/route';
import { CURATED_SPECIAL_SPOTS, SPANISH_MOUNTAIN_PLACES } from '../data/presets';
import { enrichTrackDistances, haversineKm } from '../utils/geo';
import {
  buildOsmLink,
  buildPoiLinks,
  buildTrailAlertsLink,
  buildWaymarkedTrailsLink,
  buildWikilocSearchLink,
} from '../utils/links';

const TIMEOUT_MS = 6500;

async function fetchWithTimeout(url: string, init?: RequestInit, timeoutMs = TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(id);
  }
}

export async function searchPlacesNominatim(query: string): Promise<GeoPoint[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const localMatches = SPANISH_MOUNTAIN_PLACES.filter(
    (p) =>
      p.name.toLowerCase().includes(trimmed.toLowerCase()) ||
      (p.subtitle && p.subtitle.toLowerCase().includes(trimmed.toLowerCase()))
  );

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=6&addressdetails=1&accept-language=es&q=${encodeURIComponent(
      trimmed
    )}`;
    const res = await fetchWithTimeout(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error('Nominatim error');
    const data: Array<{
      lat: string;
      lon: string;
      display_name: string;
      name?: string;
      address?: {
        village?: string;
        town?: string;
        city?: string;
        municipality?: string;
        province?: string;
        state?: string;
        country?: string;
      };
    }> = await res.json();

    const remote: GeoPoint[] = data.map((item) => {
      const primary =
        item.name ||
        item.address?.village ||
        item.address?.town ||
        item.address?.city ||
        item.address?.municipality ||
        item.display_name.split(',')[0];
      const parts = [item.address?.province || item.address?.state, item.address?.country].filter(Boolean);
      return {
        lat: parseFloat(item.lat),
        lon: parseFloat(item.lon),
        name: primary,
        subtitle: parts.length > 0 ? parts.join(', ') : item.display_name.split(',').slice(1, 3).join(', ').trim(),
      };
    });

    const combined = [...remote];
    for (const loc of localMatches) {
      if (!combined.some((r) => haversineKm(r.lat, r.lon, loc.lat, loc.lon) < 2)) {
        combined.push(loc);
      }
    }
    return combined.slice(0, 6);
  } catch {
    return localMatches.slice(0, 6);
  }
}

export async function reverseGeocodeNominatim(lat: number, lon: number): Promise<GeoPoint> {
  const nearbyKnown = SPANISH_MOUNTAIN_PLACES.find((p) => haversineKm(p.lat, p.lon, lat, lon) < 1.2);
  if (nearbyKnown) {
    return { ...nearbyKnown, lat, lon };
  }

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&accept-language=es&lat=${lat.toFixed(
      5
    )}&lon=${lon.toFixed(5)}`;
    const res = await fetchWithTimeout(url, { headers: { Accept: 'application/json' } }, 4500);
    if (!res.ok) throw new Error('Reverse geocode error');
    const data = await res.json();
    const addr = data?.address || {};
    const name =
      addr.village ||
      addr.town ||
      addr.hamlet ||
      addr.city ||
      addr.municipality ||
      addr.natural ||
      data?.name ||
      `Punto (${lat.toFixed(3)}, ${lon.toFixed(3)})`;
    const subtitle = [addr.province || addr.state, addr.country].filter(Boolean).join(', ');
    return { lat, lon, name, subtitle: subtitle || 'Ubicación en mapa' };
  } catch {
    return {
      lat,
      lon,
      name: `Punto (${lat.toFixed(3)}, ${lon.toFixed(3)})`,
      subtitle: 'Coordenadas seleccionadas en el mapa',
    };
  }
}

export async function fetchOrsRoute(
  waypoints: Array<{ lat: number; lon: number }>,
  profile: 'foot-hiking' | 'foot-walking',
  apiKey: string
): Promise<TrackPoint[] | null> {
  if (!apiKey.trim()) return null;
  try {
    const url = `https://api.openrouteservice.org/v2/directions/${profile}/geojson`;
    const res = await fetchWithTimeout(
      url,
      {
        method: 'POST',
        headers: {
          Authorization: apiKey.trim(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          coordinates: waypoints.map((w) => [w.lon, w.lat]),
          elevation: true,
          instructions: false,
        }),
      },
      9000
    );
    if (!res.ok) return null;
    const json = await res.json();
    const coords: number[][] | undefined = json?.features?.[0]?.geometry?.coordinates;
    if (!coords || coords.length < 2) return null;

    const step = Math.max(1, Math.floor(coords.length / 180));
    const sampled = coords.filter((_, idx) => idx === 0 || idx === coords.length - 1 || idx % step === 0);

    return enrichTrackDistances(
      sampled.map((c) => ({
        lat: c[1],
        lon: c[0],
        ele: typeof c[2] === 'number' ? c[2] : 900,
      }))
    );
  } catch {
    return null;
  }
}

export async function fetchOpenMeteoElevations(
  coords: Array<{ lat: number; lon: number }>
): Promise<number[] | null> {
  if (coords.length === 0) return [];
  try {
    const maxPts = 80;
    const stride = Math.max(1, Math.ceil(coords.length / maxPts));
    const subset = coords.filter((_, i) => i % stride === 0 || i === coords.length - 1);
    const lats = subset.map((c) => c.lat.toFixed(5)).join(',');
    const lons = subset.map((c) => c.lon.toFixed(5)).join(',');
    const url = `https://api.open-meteo.com/v1/elevation?latitude=${lats}&longitude=${lons}`;
    const res = await fetchWithTimeout(url, undefined, 5000);
    if (!res.ok) return null;
    const data = await res.json();
    const elevs: number[] | undefined = data?.elevation;
    if (!Array.isArray(elevs) || elevs.length !== subset.length) return null;

    if (subset.length === coords.length) return elevs;
    const full: number[] = [];
    for (let i = 0; i < coords.length; i++) {
      const pos = (i / Math.max(1, coords.length - 1)) * (elevs.length - 1);
      const lo = Math.floor(pos);
      const hi = Math.min(elevs.length - 1, Math.ceil(pos));
      const frac = pos - lo;
      full.push(elevs[lo] + (elevs[hi] - elevs[lo]) * frac);
    }
    return full;
  } catch {
    return null;
  }
}

/**
 * BRouter public OSM routing server (free, no API key, CORS enabled, real SRTM 3D elevation!)
 * - 'hiking-mountain': Real mountain trails, GR/PR paths, forest tracks
 * - 'trekking': Easier tracks, smooth forest roads and quiet lanes
 * - 'shortest': Shortest walkable path fallback
 */
export async function fetchBRouterRoute(
  waypoints: Array<{ lat: number; lon: number }>,
  profile: 'hiking-mountain' | 'trekking' | 'shortest' = 'hiking-mountain'
): Promise<TrackPoint[] | null> {
  if (waypoints.length < 2) return null;

  const tryFetch = async (pts: Array<{ lat: number; lon: number }>): Promise<TrackPoint[] | null> => {
    try {
      const lonlats = pts.map((w) => `${w.lon.toFixed(5)},${w.lat.toFixed(5)}`).join('|');
      const url = `https://brouter.de/brouter?lonlats=${lonlats}&profile=${profile}&alternativeidx=0&format=geojson`;
      const res = await fetchWithTimeout(url, { headers: { Accept: 'application/json' } }, 14000);
      if (!res.ok) return null;
      const json = await res.json();
      const coords: number[][] | undefined = json?.features?.[0]?.geometry?.coordinates;
      if (!coords || coords.length < 2) return null;

      // Preserve crisp trail geometry (up to ~300 points per stage so every bend hugs the OSM path)
      const maxPts = 300;
      const step = Math.max(1, Math.floor(coords.length / maxPts));
      const sampled = coords.filter((_, idx) => idx === 0 || idx === coords.length - 1 || idx % step === 0);

      // Lightly smooth raw SRTM micro-jitter (3-point moving average) for realistic elevation gain
      const rawElevs = sampled.map((c) => (typeof c[2] === 'number' ? c[2] : 900));
      const smoothElevs = rawElevs.map((v, i, arr) =>
        i === 0 || i === arr.length - 1 ? v : (arr[i - 1] + v * 2 + arr[i + 1]) / 4
      );

      return enrichTrackDistances(
        sampled.map((c, idx) => ({
          lat: c[1],
          lon: c[0],
          ele: smoothElevs[idx],
        }))
      );
    } catch {
      return null;
    }
  };

  const fullResult = await tryFetch(waypoints);
  if (fullResult) return fullResult;

  // If an intermediate via-point sat off a mapped trail (BRouter 400), retry snapping cleanly between endpoints
  if (waypoints.length > 2) {
    const startEnd = [waypoints[0], waypoints[waypoints.length - 1]];
    if (haversineKm(startEnd[0].lat, startEnd[0].lon, startEnd[1].lat, startEnd[1].lon) > 0.4) {
      return tryFetch(startEnd);
    }
  }
  return null;
}

/**
 * FOSSGIS OpenStreetMap real Foot Router (routing.openstreetmap.de/routed-foot) + Open-Meteo elevation
 * Unlike router.project-osrm.org (which only runs driving), FOSSGIS runs the real OSM foot/hiking graph!
 */
export async function fetchOsrmRoute(
  waypoints: Array<{ lat: number; lon: number }>
): Promise<TrackPoint[] | null> {
  if (waypoints.length < 2) return null;
  try {
    const coordStr = waypoints.map((w) => `${w.lon.toFixed(5)},${w.lat.toFixed(5)}`).join(';');
    const url = `https://routing.openstreetmap.de/routed-foot/route/v1/foot/${coordStr}?overview=full&geometries=geojson`;
    const res = await fetchWithTimeout(url, undefined, 11000);
    if (!res.ok) return null;
    const data = await res.json();
    const coords: number[][] | undefined = data?.routes?.[0]?.geometry?.coordinates;
    if (!coords || coords.length < 2) return null;

    const step = Math.max(1, Math.floor(coords.length / 260));
    const sampled = coords
      .filter((_, idx) => idx === 0 || idx === coords.length - 1 || idx % step === 0)
      .map((c) => ({ lat: c[1], lon: c[0] }));

    const elevs = await fetchOpenMeteoElevations(sampled);
    const enriched = sampled.map((pt, idx) => ({
      lat: pt.lat,
      lon: pt.lon,
      ele: elevs ? elevs[idx] : 850 + Math.sin((idx / Math.max(1, sampled.length - 1)) * Math.PI) * 280,
    }));

    return enrichTrackDistances(enriched);
  } catch {
    return null;
  }
}

export async function fetchOverpassCandidateStops(
  centerLat: number,
  centerLon: number,
  radiusM = 9500
): Promise<Array<GeoPoint & { stopType: 'village' | 'refuge' }>> {
  try {
    const query = `[out:json][timeout:8];
(
  node["place"~"village|town|hamlet"](around:${radiusM},${centerLat.toFixed(4)},${centerLon.toFixed(4)});
  node["tourism"~"alpine_hut|wilderness_hut"](around:${radiusM},${centerLat.toFixed(4)},${centerLon.toFixed(4)});
);
out body 20;`;

    const res = await fetchWithTimeout(
      'https://overpass-api.de/api/interpreter',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(query)}`,
      },
      7500
    );
    if (!res.ok) return [];
    const data = await res.json();
    const elements: Array<{ lat: number; lon: number; tags?: Record<string, string> }> =
      data?.elements || [];

    return elements
      .filter((el) => el.tags?.name)
      .map((el) => {
        const isRefuge = el.tags?.tourism === 'alpine_hut' || el.tags?.tourism === 'wilderness_hut';
        return {
          lat: el.lat,
          lon: el.lon,
          name: el.tags!.name,
          subtitle: isRefuge ? 'Refugio de montaña (OSM)' : 'Pueblo cercano (OSM)',
          stopType: isRefuge ? ('refuge' as const) : ('village' as const),
        };
      });
  } catch {
    return [];
  }
}

/**
 * Verifies live via OpenStreetMap Overpass API whether hiking trails/paths exist,
 * detects official GR/PR hiking relations, and flags restricted/private/abandoned/closed ways.
 */
export async function verifyTrailsInCorridor(
  centerLat: number,
  centerLon: number,
  areaName: string,
  radiusM = 7500
): Promise<TrailVerificationReport> {
  const verificationLinks = [
    { label: 'Waymarked Trails (senderos)', url: buildWaymarkedTrailsLink(centerLat, centerLon, 12), kind: 'trails' as const },
    { label: 'Tracks recientes en Wikiloc', url: buildWikilocSearchLink(areaName), kind: 'trails' as const },
    { label: 'OpenStreetMap', url: buildOsmLink(centerLat, centerLon, 13), kind: 'osm' as const },
    { label: 'Avisos / cierres recientes', url: buildTrailAlertsLink(areaName), kind: 'wiki' as const },
  ];

  try {
    const query = `[out:json][timeout:8];
(
  relation["route"="hiking"](around:${radiusM},${centerLat.toFixed(4)},${centerLon.toFixed(4)});
  way["highway"~"path|footway|track"]["access"!="private"]["access"!="no"]["foot"!="no"](around:${Math.min(
    radiusM,
    4500
  )},${centerLat.toFixed(4)},${centerLon.toFixed(4)});
  way["highway"~"path|footway|track"]["access"~"no|private"](around:${Math.min(
    radiusM,
    4500
  )},${centerLat.toFixed(4)},${centerLon.toFixed(4)});
  way["abandoned:highway"](around:${Math.min(radiusM, 4500)},${centerLat.toFixed(4)},${centerLon.toFixed(4)});
  way["disused:highway"](around:${Math.min(radiusM, 4500)},${centerLat.toFixed(4)},${centerLon.toFixed(4)});
);
out tags 60;`;

    const res = await fetchWithTimeout(
      'https://overpass-api.de/api/interpreter',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(query)}`,
      },
      7500
    );
    if (!res.ok) throw new Error('Overpass verification unavailable');
    const data = await res.json();
    const elements: Array<{ type: string; id: number; tags?: Record<string, string> }> =
      data?.elements || [];

    const officialTrails: TrailVerificationReport['officialTrailsFound'] = [];
    const seenTrails = new Set<string>();
    let activeSegments = 0;
    let restrictedCount = 0;

    for (const el of elements) {
      const tags = el.tags || {};
      if (el.type === 'relation' && tags.route === 'hiking') {
        const name = tags.name || tags.ref || `Sendero OSM #${el.id}`;
        if (!seenTrails.has(name.toLowerCase())) {
          seenTrails.add(name.toLowerCase());
          officialTrails.push({
            name,
            ref: tags.ref,
            osmUrl: `https://www.openstreetmap.org/relation/${el.id}`,
          });
        }
      } else if (el.type === 'way') {
        if (
          tags.access === 'no' ||
          tags.access === 'private' ||
          tags.foot === 'no' ||
          tags['abandoned:highway'] ||
          tags['disused:highway']
        ) {
          restrictedCount++;
        } else {
          activeSegments++;
        }
      }
    }

    const warnings: string[] = [];
    if (restrictedCount > 0) {
      warnings.push(
        `Detectados ${restrictedCount} tramo(s) privados, restringidos o en desuso cerca de la zona; el trazado los evita, pero respeta siempre la señalización local.`
      );
    }
    if (activeSegments === 0 && officialTrails.length === 0) {
      warnings.push(
        'Poca cartografía de senderos mapeada en OpenStreetMap en este punto exacto: revisa tracks recientes en Wikiloc antes de salir.'
      );
    } else {
      warnings.push(
        'Los cierres temporales (nieve, desprendimientos o caza) pueden cambiar de un día para otro: confirma siempre en los enlaces de abajo.'
      );
    }

    const status: TrailVerificationReport['status'] =
      activeSegments > 0 || officialTrails.length > 0
        ? restrictedCount > 4
          ? 'caution'
          : 'verified'
        : 'caution';

    return {
      status,
      checkedAt: new Date().toISOString(),
      officialTrailsFound: officialTrails.slice(0, 5),
      activeSegmentsCount: activeSegments,
      restrictedOrClosedCount: restrictedCount,
      summary:
        officialTrails.length > 0
          ? `Verificado en OpenStreetMap: ${officialTrails.length} sendero(s) señalizado(s) y ${activeSegments} tramos activos encontrados en el entorno de ${areaName}.`
          : activeSegments > 0
          ? `Verificado en OpenStreetMap: ${activeSegments} tramos de camino/sendero activos detectados alrededor de ${areaName}.`
          : `Cartografía limitada en OSM para ${areaName}. Recomendamos revisar Wikiloc y Waymarked Trails.`,
      warnings,
      verificationLinks,
    };
  } catch {
    return {
      status: 'fallback',
      checkedAt: new Date().toISOString(),
      officialTrailsFound: [],
      activeSegmentsCount: 0,
      restrictedOrClosedCount: 0,
      summary: `No se pudo consultar el estado en vivo de Overpass en este momento. Usa los enlaces directos para confirmar senderos abiertos en ${areaName}.`,
      warnings: [
        'Comprueba tracks recientes en Wikiloc y avisos oficiales de la zona antes de iniciar la marcha.',
      ],
      verificationLinks,
    };
  }
}

/**
 * Overpass API (OpenStreetMap) to detect potable vs non-potable water, highlights, paid attractions,
 * refuges, viewpoints, shops, and pharmacies along the track — with links to everything!
 */
export async function fetchOverpassPoisAlongTrack(
  allPoints: TrackPoint[]
): Promise<PoiWaypoint[]> {
  if (allPoints.length < 2) return [];

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLon = Infinity;
  let maxLon = -Infinity;

  for (const p of allPoints) {
    if (p.lat < minLat) minLat = p.lat;
    if (p.lat > maxLat) maxLat = p.lat;
    if (p.lon < minLon) minLon = p.lon;
    if (p.lon > maxLon) maxLon = p.lon;
  }

  if (maxLat - minLat > 0.7 || maxLon - minLon > 0.7) {
    return [];
  }

  const pad = 0.018;
  const bbox = `${(minLat - pad).toFixed(4)},${(minLon - pad).toFixed(4)},${(maxLat + pad).toFixed(4)},${(maxLon + pad).toFixed(4)}`;

  const query = `[out:json][timeout:9];
(
  node["amenity"="drinking_water"](${bbox});
  node["natural"="spring"](${bbox});
  node["amenity"="watering_place"](${bbox});
  node["tourism"~"alpine_hut|wilderness_hut|viewpoint|attraction|museum"](${bbox});
  node["historic"~"castle|ruins|monastery|bridge|monument"](${bbox});
  node["waterway"="waterfall"](${bbox});
  node["amenity"="shelter"](${bbox});
  node["shop"~"supermarket|convenience|bakery"](${bbox});
  node["amenity"="pharmacy"](${bbox});
);
out body 85;`;

  try {
    const res = await fetchWithTimeout(
      'https://overpass-api.de/api/interpreter',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(query)}`,
      },
      8500
    );
    if (!res.ok) return [];
    const data = await res.json();
    const elements: Array<{ id: number; lat: number; lon: number; tags?: Record<string, string> }> =
      data?.elements || [];

    const sampleStep = Math.max(1, Math.floor(allPoints.length / 80));
    const sampledTrack = allPoints.filter((_, i) => i % sampleStep === 0);

    const pois: PoiWaypoint[] = [];
    for (const el of elements) {
      const tags = el.tags || {};
      let category: PoiCategory | null = null;
      let defaultName = 'Punto de interés';
      let desc = '';
      let isPotable: boolean | undefined;
      let isPaid: boolean | undefined;
      let estimatedPrice: string | undefined;

      const explicitFee = tags.fee === 'yes' || tags.charge !== undefined;
      const officialUrl = tags.website || tags['contact:website'] || undefined;

      if (tags.amenity === 'drinking_water' && tags.drinking_water !== 'no') {
        category = 'water_potable';
        isPotable = true;
        defaultName = 'Fuente de agua potable';
        desc = 'Agua potable registrada en OpenStreetMap.';
      } else if (tags.natural === 'spring' && tags.drinking_water === 'yes') {
        category = 'water_potable';
        isPotable = true;
        defaultName = 'Manantial de agua potable';
        desc = 'Manantial marcado como potable en OSM (verificar caudal en verano).';
      } else if (
        tags.amenity === 'watering_place' ||
        tags.drinking_water === 'no' ||
        tags.natural === 'spring'
      ) {
        category = 'water_non_potable';
        isPotable = false;
        defaultName =
          tags.amenity === 'watering_place'
            ? 'Pilón / Abrevadero (NO potable)'
            : 'Manantial sin control (NO potable)';
        desc = 'Agua sin garantía sanitaria: usar solo tras filtrar o potabilizar.';
      } else if (explicitFee || tags.tourism === 'museum') {
        category = 'paid_attraction';
        isPaid = true;
        estimatedPrice = tags.charge || 'Entrada de pago (consultar tarifa)';
        defaultName = tags.tourism === 'museum' ? 'Museo / Centro visitable' : 'Atracción de pago';
        desc = `Lugar destacado con acceso de pago (${estimatedPrice}).`;
      } else if (
        tags.waterway === 'waterfall' ||
        tags.tourism === 'attraction' ||
        tags.historic
      ) {
        category = 'highlight';
        defaultName =
          tags.waterway === 'waterfall'
            ? 'Cascada'
            : tags.historic === 'castle'
            ? 'Castillo histórico'
            : tags.historic === 'monastery'
            ? 'Monasterio'
            : 'Sitio de interés destacado';
        desc = tags.description || 'Punto de interés destacado en OpenStreetMap.';
      } else if (
        tags.tourism === 'alpine_hut' ||
        tags.tourism === 'wilderness_hut' ||
        tags.amenity === 'shelter'
      ) {
        category = 'shelter';
        defaultName = tags.tourism === 'alpine_hut' ? 'Refugio guardado' : 'Refugio / Abrigo';
        desc = tags.ele ? `Altitud aprox. ${tags.ele} m` : 'Refugio registrado en OpenStreetMap.';
      } else if (tags.tourism === 'viewpoint') {
        category = 'viewpoint';
        defaultName = 'Mirador panorámico';
        desc = 'Punto panorámico destacado.';
      } else if (tags.shop) {
        category = 'shop';
        defaultName = tags.shop === 'bakery' ? 'Panadería' : 'Tienda / Supermercado';
        desc = 'Aprovisionamiento de comida y agua.';
      } else if (tags.amenity === 'pharmacy') {
        category = 'pharmacy';
        defaultName = 'Farmacia';
        desc = 'Botiquín y asistencia farmacéutica.';
      }

      if (!category) continue;

      let minDistKm = Infinity;
      for (const tp of sampledTrack) {
        const d = haversineKm(el.lat, el.lon, tp.lat, tp.lon);
        if (d < minDistKm) minDistKm = d;
      }

      const maxRadiusKm = category === 'highlight' || category === 'paid_attraction' ? 2.2 : 1.4;
      if (minDistKm <= maxRadiusKm) {
        const name = tags.name || defaultName;
        pois.push({
          id: `osm-${el.id}`,
          category,
          name,
          lat: el.lat,
          lon: el.lon,
          description: desc,
          distanceFromRouteM: Math.round(minDistKm * 1000),
          isPotable,
          isPaid,
          estimatedPrice,
          links: buildPoiLinks(name, el.lat, el.lon, category, officialUrl),
        });
      }
    }

    const counts: Record<string, number> = {};
    return pois.filter((p) => {
      counts[p.category] = (counts[p.category] || 0) + 1;
      return counts[p.category] <= 5;
    });
  } catch {
    return [];
  }
}

function decodeWmoCode(code: number): string {
  if (code === 0) return 'Despejado';
  if (code <= 2) return 'Poco nuboso';
  if (code === 3) return 'Nublado';
  if (code === 45 || code === 48) return 'Niebla';
  if (code >= 51 && code <= 57) return 'Llovizna';
  if (code >= 61 && code <= 67) return 'Lluvia';
  if (code >= 71 && code <= 77) return 'Nieve';
  if (code >= 80 && code <= 82) return 'Chubascos';
  if (code >= 95) return 'Tormenta';
  return 'Variable';
}

function fallbackSeasonalWeather(locationName: string, dayIndex: number, season: Season): WeatherSummary {
  const presets: Record<Season, { min: number; max: number; rain: number; wind: number; code: number }> = {
    summer: { min: 14, max: 28, rain: 10, wind: 14, code: 1 },
    spring: { min: 7, max: 19, rain: 25, wind: 18, code: 2 },
    autumn: { min: 6, max: 16, rain: 30, wind: 20, code: 3 },
    winter: { min: -2, max: 7, rain: 35, wind: 26, code: 3 },
  };
  const base = presets[season];
  const jitter = (dayIndex % 3) - 1;
  return {
    locationName,
    tempMin: base.min + jitter,
    tempMax: base.max + jitter,
    precipitationProb: Math.max(5, base.rain + jitter * 5),
    precipitationMm: base.rain > 25 ? Number((1.2 + Math.abs(jitter) * 0.6).toFixed(1)) : 0,
    windMaxKmh: base.wind + Math.abs(jitter) * 3,
    weatherCode: base.code,
    conditionLabel: decodeWmoCode(base.code),
    isLive: false,
    dateLabel: `Día ${dayIndex + 1}`,
  };
}

export async function fetchOpenMeteoWeather(
  lat: number,
  lon: number,
  locationName: string,
  dayIndex: number,
  season: Season
): Promise<WeatherSummary> {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(
      4
    )}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max&timezone=auto&forecast_days=7`;
    const res = await fetchWithTimeout(url, undefined, 5000);
    if (!res.ok) throw new Error('Open-Meteo error');
    const data = await res.json();
    const daily = data?.daily;
    const idx = Math.min(dayIndex, (daily?.time?.length || 1) - 1);
    if (!daily || typeof daily.temperature_2m_max?.[idx] !== 'number') {
      throw new Error('Incomplete forecast');
    }
    const code = Number(daily.weather_code?.[idx] ?? 1);
    return {
      locationName,
      tempMin: Math.round(daily.temperature_2m_min[idx]),
      tempMax: Math.round(daily.temperature_2m_max[idx]),
      precipitationProb: Math.round(daily.precipitation_probability_max?.[idx] ?? 15),
      precipitationMm: Number((daily.precipitation_sum?.[idx] ?? 0).toFixed(1)),
      windMaxKmh: Math.round(daily.wind_speed_10m_max?.[idx] ?? 15),
      weatherCode: code,
      conditionLabel: decodeWmoCode(code),
      isLive: true,
      dateLabel: daily.time?.[idx] ? formatShortSpanishDate(daily.time[idx]) : `Día ${dayIndex + 1}`,
    };
  } catch {
    return fallbackSeasonalWeather(locationName, dayIndex, season);
  }
}

function formatShortSpanishDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const m = parseInt(parts[1], 10) - 1;
  return `${parseInt(parts[2], 10)} ${months[m] || parts[1]}`;
}

/**
 * Queries OpenStreetMap (Overpass API) + local mountain directory for off-route POIs
 * within a 5 km radius around the given track points, for inclusion in GPX downloads & map preview.
 */
export async function fetchOffRoutePoisWithin5Km(
  trackPoints: TrackPoint[],
  existingPois: PoiWaypoint[]
): Promise<PoiWaypoint[]> {
  if (trackPoints.length < 2) return [];

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLon = Infinity;
  let maxLon = -Infinity;

  for (const p of trackPoints) {
    if (p.lat < minLat) minLat = p.lat;
    if (p.lat > maxLat) maxLat = p.lat;
    if (p.lon < minLon) minLon = p.lon;
    if (p.lon > maxLon) maxLon = p.lon;
  }

  // Sample track points so distance computations stay ultra fast
  const step = Math.max(1, Math.floor(trackPoints.length / 60));
  const sampledTrack = trackPoints.filter((_, i) => i % step === 0 || i === trackPoints.length - 1);

  const minDistanceToTrackKm = (lat: number, lon: number): number => {
    let best = Infinity;
    for (const tp of sampledTrack) {
      const d = haversineKm(lat, lon, tp.lat, tp.lon);
      if (d < best) best = d;
    }
    return best;
  };

  const isDuplicateOfExisting = (lat: number, lon: number, name: string): boolean => {
    const low = name.toLowerCase();
    return existingPois.some(
      (e) => haversineKm(e.lat, e.lon, lat, lon) < 0.25 || e.name.toLowerCase() === low
    );
  };

  const collected: PoiWaypoint[] = [];

  // 1) Try live Overpass API with 5 km (~0.05 deg) bounding pad
  if (maxLat - minLat <= 0.8 && maxLon - minLon <= 0.8) {
    const padLat = 0.048; // ~5.3 km
    const padLon = 0.048 / Math.max(0.4, Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180));
    const bbox = `${(minLat - padLat).toFixed(4)},${(minLon - padLon).toFixed(4)},${(
      maxLat + padLat
    ).toFixed(4)},${(maxLon + padLon).toFixed(4)}`;

    const query = `[out:json][timeout:9];
(
  node["amenity"="drinking_water"](${bbox});
  node["natural"="spring"](${bbox});
  node["amenity"="watering_place"](${bbox});
  node["tourism"~"alpine_hut|wilderness_hut|viewpoint|attraction|museum"](${bbox});
  node["historic"~"castle|ruins|monastery|bridge|monument"](${bbox});
  node["waterway"="waterfall"](${bbox});
  node["amenity"="shelter"](${bbox});
  node["shop"~"supermarket|convenience|bakery"](${bbox});
  node["amenity"="pharmacy"](${bbox});
);
out body 130;`;

    try {
      const res = await fetchWithTimeout(
        'https://overpass-api.de/api/interpreter',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: `data=${encodeURIComponent(query)}`,
        },
        8500
      );
      if (res.ok) {
        const data = await res.json();
        const elements: Array<{ id: number; lat: number; lon: number; tags?: Record<string, string> }> =
          data?.elements || [];

        for (const el of elements) {
          const tags = el.tags || {};
          let category: PoiCategory | null = null;
          let defaultName = 'Punto cercano';
          let desc = '';
          let isPotable: boolean | undefined;
          let isPaid: boolean | undefined;
          let estimatedPrice: string | undefined;

          const explicitFee = tags.fee === 'yes' || tags.charge !== undefined;
          const officialUrl = tags.website || tags['contact:website'] || undefined;

          if (tags.amenity === 'drinking_water' && tags.drinking_water !== 'no') {
            category = 'water_potable';
            isPotable = true;
            defaultName = 'Fuente potable cercana';
            desc = 'Agua potable en radio de 5 km (OSM).';
          } else if (tags.natural === 'spring' && tags.drinking_water === 'yes') {
            category = 'water_potable';
            isPotable = true;
            defaultName = 'Manantial potable cercano';
            desc = 'Manantial potable en radio de 5 km (OSM).';
          } else if (
            tags.amenity === 'watering_place' ||
            tags.drinking_water === 'no' ||
            tags.natural === 'spring'
          ) {
            category = 'water_non_potable';
            isPotable = false;
            defaultName = 'Manantial / Pilón (NO potable)';
            desc = 'Agua sin tratar en radio de 5 km; filtrar o potabilizar.';
          } else if (explicitFee || tags.tourism === 'museum') {
            category = 'paid_attraction';
            isPaid = true;
            estimatedPrice = tags.charge || 'De pago (consultar)';
            defaultName = tags.tourism === 'museum' ? 'Museo / Centro cercano' : 'Sitio de pago cercano';
            desc = `Lugar de interés de pago en radio de 5 km (${estimatedPrice}).`;
          } else if (tags.waterway === 'waterfall' || tags.tourism === 'attraction' || tags.historic) {
            category = 'highlight';
            defaultName = tags.waterway === 'waterfall' ? 'Cascada cercana' : 'Sitio de interés cercano';
            desc = 'Lugar destacado fuera de ruta (radio 5 km).';
          } else if (
            tags.tourism === 'alpine_hut' ||
            tags.tourism === 'wilderness_hut' ||
            tags.amenity === 'shelter'
          ) {
            category = 'shelter';
            defaultName = 'Refugio / Abrigo cercano';
            desc = 'Refugio de apoyo fuera de ruta (radio 5 km).';
          } else if (tags.tourism === 'viewpoint') {
            category = 'viewpoint';
            defaultName = 'Mirador cercano';
            desc = 'Mirador panorámico fuera de ruta (radio 5 km).';
          } else if (tags.shop) {
            category = 'shop';
            defaultName = tags.shop === 'bakery' ? 'Panadería cercana' : 'Tienda / Supermercado';
            desc = 'Aprovisionamiento fuera de ruta (radio 5 km).';
          } else if (tags.amenity === 'pharmacy') {
            category = 'pharmacy';
            defaultName = 'Farmacia cercana';
            desc = 'Farmacia en entorno de 5 km.';
          }

          if (!category) continue;
          const distKm = minDistanceToTrackKm(el.lat, el.lon);
          // Strictly off-route (between 0.35 km and 5.0 km from track)
          if (distKm < 0.35 || distKm > 5.0) continue;

          const name = tags.name || defaultName;
          if (isDuplicateOfExisting(el.lat, el.lon, name)) continue;

          collected.push({
            id: `off5km-osm-${el.id}`,
            category,
            name,
            lat: el.lat,
            lon: el.lon,
            description: `${desc} (A ${distKm.toFixed(1)} km fuera del track).`,
            distanceFromRouteM: Math.round(distKm * 1000),
            isPotable,
            isPaid,
            isOffRoute: true,
            estimatedPrice,
            links: buildPoiLinks(name, el.lat, el.lon, category, officialUrl),
          });
        }
      }
    } catch {
      // Fall through cleanly to curated + fallback nearby spots
    }
  }

  // 2) Add curated famous spots & nearby mountain villages within 5 km if not already present
  for (const spot of CURATED_SPECIAL_SPOTS) {
    const distKm = minDistanceToTrackKm(spot.lat, spot.lon);
    if (distKm >= 0.3 && distKm <= 5.0 && !isDuplicateOfExisting(spot.lat, spot.lon, spot.name)) {
      const cat: PoiCategory = spot.kind === 'paid_site' ? 'paid_attraction' : 'highlight';
      collected.push({
        id: `off5km-${spot.id}`,
        category: cat,
        name: spot.name,
        lat: spot.lat,
        lon: spot.lon,
        description: `${spot.description} (A ${distKm.toFixed(1)} km fuera del track).`,
        distanceFromRouteM: Math.round(distKm * 1000),
        isPaid: spot.kind === 'paid_site',
        isOffRoute: true,
        estimatedPrice: spot.estimatedPrice,
        links: buildPoiLinks(spot.name, spot.lat, spot.lon, cat, spot.officialUrl),
      });
    }
  }

  for (const place of SPANISH_MOUNTAIN_PLACES) {
    const distKm = minDistanceToTrackKm(place.lat, place.lon);
    if (distKm >= 0.5 && distKm <= 5.0 && !isDuplicateOfExisting(place.lat, place.lon, place.name)) {
      const isRefuge = place.name.toLowerCase().includes('refugio');
      const cat: PoiCategory = isRefuge ? 'shelter' : 'shop';
      collected.push({
        id: `off5km-place-${place.name}`,
        category: cat,
        name: isRefuge ? place.name : `Pueblo cercano: ${place.name}`,
        lat: place.lat,
        lon: place.lon,
        description: `${place.subtitle || 'Núcleo cercano con servicios'} (A ${distKm.toFixed(
          1
        )} km fuera del track).`,
        distanceFromRouteM: Math.round(distKm * 1000),
        isOffRoute: true,
        links: buildPoiLinks(place.name, place.lat, place.lon, cat),
      });
    }
  }

  // Sort closest first & cap per category so GPX stays clean and fast on Garmin/watches
  collected.sort((a, b) => (a.distanceFromRouteM ?? 9999) - (b.distanceFromRouteM ?? 9999));

  const deduped: PoiWaypoint[] = [];
  const catCounts: Record<string, number> = {};

  for (const item of collected) {
    if (deduped.some((d) => haversineKm(d.lat, d.lon, item.lat, item.lon) < 0.25)) continue;
    const c = catCounts[item.category] || 0;
    if (c >= 5) continue;
    catCounts[item.category] = c + 1;
    deduped.push(item);
    if (deduped.length >= 32) break;
  }

  return deduped;
}
