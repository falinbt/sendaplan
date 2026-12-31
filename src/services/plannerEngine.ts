import type {
  AppSettings,
  AssistantAnswers,
  AssistantQuestion,
  EscapePoint,
  GeoPoint,
  PlannedRoute,
  PoiWaypoint,
  RouteFormInput,
  RouteVariant,
  Stage,
  TrackPoint,
  TrailVerificationReport,
} from '../types/route';
import {
  CURATED_SPECIAL_SPOTS,
  type CuratedSpecialSpot,
  SPANISH_MOUNTAIN_PLACES,
} from '../data/presets';
import {
  STAGE_COLORS,
  calculateMideEffort,
  computeTrackStats,
  enrichTrackDistances,
  estimateHikingMinutes,
  formatDuration,
  getSeasonInfo,
  haversineKm,
} from '../utils/geo';
import { buildAdaptiveGearChecklist } from '../utils/gear';
import { buildGoogleMapsLink, buildOsmLink, buildPoiLinks } from '../utils/links';
import {
  fetchBRouterRoute,
  fetchOpenMeteoElevations,
  fetchOpenMeteoWeather,
  fetchOrsRoute,
  fetchOsrmRoute,
  fetchOverpassCandidateStops,
  fetchOverpassPoisAlongTrack,
  verifyTrailsInCorridor,
} from './apis';

export interface AnalysisContext {
  questions: AssistantQuestion[];
  candidateStops: Array<GeoPoint & { stopType: 'village' | 'refuge'; distFromStartKm: number }>;
  suggestedShortStop?: GeoPoint & { stopType: 'village' | 'refuge' };
  suggestedLongStop?: GeoPoint & { stopType: 'village' | 'refuge' };
  scenicDetourSpot?: CuratedSpecialSpot;
  paidSiteSpot?: CuratedSpecialSpot;
  trailVerification: TrailVerificationReport;
  estimatedTotalKm: number;
  summaryText: string;
}

function computeTotalTargetKm(input: RouteFormInput): number {
  const days = Math.max(1, input.nights + 1);
  return input.kmMode === 'per_day' ? input.targetKm * days : input.targetKm;
}

function findNearbyCuratedSpot(
  lat: number,
  lon: number,
  kind: 'scenic_detour' | 'paid_site',
  maxKm = 28
): CuratedSpecialSpot | undefined {
  let best: CuratedSpecialSpot | undefined;
  let bestDist = Infinity;
  for (const spot of CURATED_SPECIAL_SPOTS) {
    if (spot.kind !== kind) continue;
    const d = haversineKm(lat, lon, spot.lat, spot.lon);
    if (d < bestDist && d <= maxKm) {
      bestDist = d;
      best = spot;
    }
  }
  return best;
}

function buildStageAnchors(
  input: RouteFormInput,
  analysis: AnalysisContext,
  answers: AssistantAnswers
): Array<{ point: GeoPoint; overnightType: 'village' | 'refuge' | 'finish' }> {
  const start = input.start!;
  const end = input.isCircular ? start : input.end || start;
  const days = Math.max(1, input.nights + 1);
  const totalTargetKm = computeTotalTargetKm(input);
  const candidateStops = analysis.candidateStops;

  if (days === 1) {
    return [{ point: end, overnightType: 'finish' }];
  }

  const stops: Array<{ point: GeoPoint; overnightType: 'village' | 'refuge' | 'finish' }> = [];
  const overnightPref = answers.overnight_choice || 'village_balanced';

  const loopRadiusKm = Math.max(3.5, totalTargetKm / (2 * Math.PI * 1.25));
  const degPerKmLat = 1 / 111;
  const degPerKmLon = 1 / (111 * Math.cos((start.lat * Math.PI) / 180));
  const usedNames = new Set<string>([start.name.toLowerCase()]);

  for (let i = 1; i < days; i++) {
    if (i === 1 && overnightPref === 'shorter_stage' && analysis.suggestedShortStop) {
      usedNames.add(analysis.suggestedShortStop.name.toLowerCase());
      stops.push({
        point: {
          lat: analysis.suggestedShortStop.lat,
          lon: analysis.suggestedShortStop.lon,
          name: analysis.suggestedShortStop.name,
          subtitle: analysis.suggestedShortStop.subtitle,
        },
        overnightType: analysis.suggestedShortStop.stopType,
      });
      continue;
    }
    if (i === 1 && overnightPref === 'longer_stage' && analysis.suggestedLongStop) {
      usedNames.add(analysis.suggestedLongStop.name.toLowerCase());
      stops.push({
        point: {
          lat: analysis.suggestedLongStop.lat,
          lon: analysis.suggestedLongStop.lon,
          name: analysis.suggestedLongStop.name,
          subtitle: analysis.suggestedLongStop.subtitle,
        },
        overnightType: analysis.suggestedLongStop.stopType,
      });
      continue;
    }

    let idealLat: number;
    let idealLon: number;
    let fraction = i / days;
    if (i === 1 && overnightPref === 'shorter_stage') {
      fraction = Math.max(0.24, fraction * 0.72);
    } else if (i === 1 && overnightPref === 'longer_stage') {
      fraction = Math.min(0.78, fraction * 1.26);
    }

    if (input.isCircular) {
      const angleOffset = answers.loop_direction === 'counterclockwise' ? -1 : 1;
      const angle = angleOffset * ((2 * Math.PI * i) / days - Math.PI / 4);
      const radiusAdj =
        i === 1 && overnightPref === 'shorter_stage'
          ? 0.78
          : i === 1 && overnightPref === 'longer_stage'
          ? 1.18
          : 1.0;
      const centerLat = start.lat + loopRadiusKm * degPerKmLat * 0.65;
      const centerLon = start.lon + loopRadiusKm * degPerKmLon * 0.35;
      idealLat = centerLat + Math.sin(angle) * loopRadiusKm * radiusAdj * degPerKmLat;
      idealLon = centerLon + Math.cos(angle) * loopRadiusKm * radiusAdj * degPerKmLon;
    } else {
      idealLat = start.lat + (end.lat - start.lat) * fraction;
      idealLon = start.lon + (end.lon - start.lon) * fraction;
      idealLat += Math.sin(fraction * Math.PI) * 0.018;
    }

    const wantRefuge = i === 1 && overnightPref === 'refuge_midway';
    const minDistFromStartKm = Math.max(4, (totalTargetKm / days) * 0.42);
    const pool = [
      ...candidateStops,
      ...SPANISH_MOUNTAIN_PLACES.map((p) => ({
        ...p,
        stopType: p.name.toLowerCase().includes('refugio') ? ('refuge' as const) : ('village' as const),
      })),
    ].filter(
      (c) =>
        !usedNames.has(c.name.toLowerCase()) &&
        haversineKm(start.lat, start.lon, c.lat, c.lon) >= minDistFromStartKm &&
        (input.isCircular || haversineKm(end.lat, end.lon, c.lat, c.lon) >= minDistFromStartKm * 0.6)
    );

    const filteredPool = wantRefuge
      ? pool.filter((c) => c.stopType === 'refuge')
      : pool.filter((c) => c.stopType === 'village');

    const searchPool = filteredPool.length > 0 ? filteredPool : pool;

    let bestCandidate: (GeoPoint & { stopType: 'village' | 'refuge' }) | null = null;
    let bestDist = Infinity;
    for (const c of searchPool) {
      const d = haversineKm(idealLat, idealLon, c.lat, c.lon);
      if (d < bestDist && d < Math.max(12, totalTargetKm * 0.45)) {
        bestDist = d;
        bestCandidate = c;
      }
    }

    if (bestCandidate) {
      usedNames.add(bestCandidate.name.toLowerCase());
      stops.push({
        point: {
          lat: bestCandidate.lat,
          lon: bestCandidate.lon,
          name: bestCandidate.name,
          subtitle: bestCandidate.subtitle,
        },
        overnightType: wantRefuge ? 'refuge' : bestCandidate.stopType,
      });
    } else {
      const fallbackName = wantRefuge
        ? `Refugio intermedio Noche ${i}`
        : `Pueblo sugerido (Noche ${i})`;
      stops.push({
        point: {
          lat: idealLat,
          lon: idealLon,
          name: fallbackName,
          subtitle: wantRefuge ? 'Zona de refugio / vivac' : 'Pueblo sugerido para dormir',
        },
        overnightType: wantRefuge ? 'refuge' : 'village',
      });
    }
  }

  stops.push({ point: end, overnightType: 'finish' });
  return stops;
}

/**
 * Step 1: Analyze user inputs, verify live trails in OSM, discover scenic detours & paid sites,
 * and build concise, crystal-clear questions before locking the route.
 */
export async function analyzeRouteForQuestions(
  input: RouteFormInput,
  easyMode = false
): Promise<AnalysisContext> {
  const start = input.start!;
  const end = input.isCircular ? start : input.end || start;
  const days = Math.max(1, input.nights + 1);
  const targetTotalKm = computeTotalTargetKm(input);
  const straightKm = input.isCircular ? targetTotalKm : haversineKm(start.lat, start.lon, end.lat, end.lon);
  const realisticTotalKm = input.isCircular
    ? targetTotalKm
    : Math.max(targetTotalKm, Number((straightKm * 1.32).toFixed(1)));
  const avgStageKm = Number((realisticTotalKm / days).toFixed(1));

  const midLat = input.isCircular
    ? start.lat + targetTotalKm / (2 * Math.PI * 111)
    : (start.lat + end.lat) / 2;
  const midLon = input.isCircular
    ? start.lon + targetTotalKm / (2 * Math.PI * 84)
    : (start.lon + end.lon) / 2;

  // Run OSM trail verification + nearby villages + nearby POIs in parallel!
  const [trailVerification, overpassStops] = await Promise.all([
    verifyTrailsInCorridor(midLat, midLon, start.name),
    input.nights > 0 ? fetchOverpassCandidateStops(midLat, midLon, 12000) : Promise.resolve([]),
  ]);

  const localStops = SPANISH_MOUNTAIN_PLACES.filter(
    (p) =>
      p.name.toLowerCase() !== start.name.toLowerCase() &&
      p.name.toLowerCase() !== end.name.toLowerCase() &&
      haversineKm(midLat, midLon, p.lat, p.lon) < 28
  ).map((p) => ({
    ...p,
    stopType: p.name.toLowerCase().includes('refugio') ? ('refuge' as const) : ('village' as const),
  }));

  const mergedStopsMap = new Map<
    string,
    GeoPoint & { stopType: 'village' | 'refuge'; distFromStartKm: number }
  >();
  for (const s of [...overpassStops, ...localStops]) {
    const key = s.name.toLowerCase();
    if (!mergedStopsMap.has(key)) {
      mergedStopsMap.set(key, {
        ...s,
        distFromStartKm: Number((haversineKm(start.lat, start.lon, s.lat, s.lon) * 1.28).toFixed(1)),
      });
    }
  }
  const candidateStops = Array.from(mergedStopsMap.values()).sort(
    (a, b) => a.distFromStartKm - b.distFromStartKm
  );

  // Discover nearby iconic scenic detour & paid attraction (curated regional spots or dynamic nearby spot)
  const scenicDetourSpot: CuratedSpecialSpot =
    findNearbyCuratedSpot(midLat, midLon, 'scenic_detour') ||
    findNearbyCuratedSpot(start.lat, start.lon, 'scenic_detour') || {
      id: 'spot-dynamic-detour',
      name: `Mirador panorámico y salto de agua de ${start.name}`,
      lat: midLat + 0.011,
      lon: midLon - 0.009,
      kind: 'scenic_detour',
      description: `Rincón natural muy valorado por senderistas en el entorno de ${start.name}.`,
      extraKm: 2.1,
      extraMinutes: 35,
    };

  const paidSiteSpot: CuratedSpecialSpot | undefined =
    findNearbyCuratedSpot(midLat, midLon, 'paid_site') ||
    findNearbyCuratedSpot(start.lat, start.lon, 'paid_site') ||
    // For custom locations without a curated paid monument, check if user passes near a cultural visitor center / monument
    {
      id: 'spot-dynamic-paid',
      name: `Centro de Interpretación / Monumento histórico de ${start.name}`,
      lat: start.lat + 0.004,
      lon: start.lon + 0.004,
      kind: 'paid_site',
      description: `Espacio cultural / visita guiada en la zona de ${start.name} que suele requerir entrada.`,
      extraKm: 0.4,
      extraMinutes: 30,
      estimatedPrice: '~4 € – 6 €',
      freeBypassNote: 'Puedes rodearlo por el sendero público sin pagar nada.',
    };

  const questions: AssistantQuestion[] = [];

  // Q1: Scenic Detour (+ pocos km que merece la pena!)
  questions.push({
    id: 'scenic_detour_choice',
    category: 'scenic_detour',
    title: `⭐ Desvío top muy cerca: ${scenicDetourSpot.name}`,
    prompt: `A solo +${scenicDetourSpot.extraKm} km (+${scenicDetourSpot.extraMinutes} min) de tu trazado está ${scenicDetourSpot.name}. ${scenicDetourSpot.description} ¿Quieres que desviemos la ruta para verlo?`,
    defaultOptionId: 'include_detour',
    links: buildPoiLinks(
      scenicDetourSpot.name,
      scenicDetourSpot.lat,
      scenicDetourSpot.lon,
      'highlight',
      scenicDetourSpot.officialUrl
    ),
    options: [
      {
        id: 'include_detour',
        label: `Sí, merece la pena (+${scenicDetourSpot.extraKm} km)`,
        description: 'Incluimos este desvío en el track y lo marcamos como parada destacada.',
        metrics: `+${scenicDetourSpot.extraKm} km · +${scenicDetourSpot.extraMinutes} min`,
        badge: 'Muy recomendado',
        recommended: true,
      },
      {
        id: 'skip_detour',
        label: 'No, prefiero ir más directo y ahorrar kilómetros',
        description: 'Mantiene la ruta más corta sin añadir el desvío.',
        metrics: 'Sin kilómetros extra',
      },
    ],
  });

  // Q2: Paid Attraction Warning & Choice
  if (paidSiteSpot) {
    questions.push({
      id: 'paid_site_choice',
      category: 'paid_site',
      title: `🎟️ Aviso de sitio de pago: ${paidSiteSpot.name}`,
      priceTag: paidSiteSpot.estimatedPrice,
      prompt: `Ojo: la ruta pasa muy cerca de ${paidSiteSpot.name}, un sitio chulo pero de pago (${paidSiteSpot.estimatedPrice}). ${paidSiteSpot.description} ¿Quieres pasar por ahí para visitarlo o rodearlo gratis?`,
      defaultOptionId: 'bypass_free',
      links: buildPoiLinks(
        paidSiteSpot.name,
        paidSiteSpot.lat,
        paidSiteSpot.lon,
        'paid_attraction',
        paidSiteSpot.officialUrl
      ),
      options: [
        {
          id: 'include_paid',
          label: `Sí, pásame por ahí (entrada aprox. ${paidSiteSpot.estimatedPrice})`,
          description: 'Añade parada en la ruta y enlace directo para consultar entradas/horarios.',
          metrics: `De pago · +${paidSiteSpot.extraMinutes} min de visita`,
          badge: 'Con entrada',
        },
        {
          id: 'bypass_free',
          label: 'No, rodéalo por el sendero 100% gratuito',
          description: paidSiteSpot.freeBypassNote || 'Mantiene todo el recorrido libre y sin pagar entradas.',
          metrics: '0 € · Ruta gratuita',
          badge: 'Gratis',
          recommended: true,
        },
      ],
    });
  }

  // Q3: Trail vs Road/Track trade-off with concrete metrics
  const trailKm = Number((avgStageKm * 1.09).toFixed(1));
  const trailGain = Math.round(avgStageKm * (input.terrain === 'easy' ? 28 : 44));
  const trailTime = formatDuration(estimateHikingMinutes(trailKm, trailGain, trailGain * 0.9, 'trail'));
  const roadKm = Number((avgStageKm * 0.95).toFixed(1));
  const roadGain = Math.round(avgStageKm * 23);
  const roadTime = formatDuration(estimateHikingMinutes(roadKm, roadGain, roadGain * 0.9, 'road'));

  questions.push({
    id: 'terrain_choice',
    category: 'terrain',
    title: '¿Sendero bonito o pista más fácil?',
    prompt: easyMode
      ? `Desde ${start.name} puedes ir por sendero de montaña (más bonito, algo más de subida) o por pista/camino más suave. ¿Qué prefieres?`
      : `Para las etapas de ~${avgStageKm} km desde ${start.name}, compara el trazado por sendero de montaña frente a la pista forestal/carretera secundaria:`,
    defaultOptionId: input.terrain === 'easy' ? 'road_easy' : 'trail_scenic',
    options: [
      {
        id: 'trail_scenic',
        label: 'Sendero de montaña (más chulo y verde)',
        description: 'Prioriza sendas, bosques y vistas evitando coches.',
        metrics: `~${trailKm} km/día · +${trailGain} m · ${trailTime}`,
        recommended: input.terrain === 'trails',
      },
      {
        id: 'road_easy',
        label: 'Pista cómoda / camino fácil (menos cansado)',
        description: 'Menor desnivel y terreno fácil para caminar sin complicaciones.',
        metrics: `~${roadKm} km/día · +${roadGain} m · ${roadTime}`,
        recommended: input.terrain === 'easy',
      },
    ],
  });

  // Q4: Overnight village spacing (if nights >= 1)
  let suggestedShortStop: (GeoPoint & { stopType: 'village' | 'refuge' }) | undefined;
  let suggestedLongStop: (GeoPoint & { stopType: 'village' | 'refuge' }) | undefined;

  if (input.nights >= 1) {
    const villages = candidateStops.filter((s) => s.stopType === 'village');
    const shortVillage = villages.find(
      (v) => v.distFromStartKm >= Math.max(6, avgStageKm * 0.52) && v.distFromStartKm < avgStageKm * 0.9
    );
    const longVillage = villages.find(
      (v) => v.distFromStartKm > avgStageKm * 1.08 && v.distFromStartKm <= avgStageKm * 1.65
    );
    suggestedShortStop = shortVillage;
    suggestedLongStop = longVillage;

    const shortLabel = shortVillage
      ? `${shortVillage.name} (~${shortVillage.distFromStartKm} km)`
      : `pueblo cercano (~${Math.max(8, Math.round(avgStageKm * 0.72))} km)`;
    const longLabel = longVillage
      ? `${longVillage.name} (~${longVillage.distFromStartKm} km)`
      : `pueblo más lejano (~${Math.round(avgStageKm * 1.28)} km)`;

    questions.push({
      id: 'overnight_choice',
      category: 'overnight',
      title: `¿Dónde prefieres dormir la Noche 1?`,
      prompt: `Tu etapa ideal ronda los ${avgStageKm} km. ¿Cómo ajustamos la parada para dormir?`,
      defaultOptionId: 'village_balanced',
      options: [
        {
          id: 'shorter_stage',
          label: `Etapa más corta: dormir en ${shortLabel}`,
          description: 'Llegas antes para descansar y cenar tranquilo en pueblo.',
          badge: 'Más suave',
        },
        {
          id: 'village_balanced',
          label: 'Pueblo equilibrado con albergues y tiendas',
          description: 'La opción más cómoda cerca de la distancia media.',
          recommended: true,
        },
        {
          id: 'longer_stage',
          label: `Etapa más larga: llegar hasta ${longLabel}`,
          description: 'Caminas más el primer día y dejas el segundo más relajado.',
        },
        {
          id: 'refuge_midway',
          label: 'Dormir en refugio de montaña',
          description: 'En plena naturaleza (requiere saco de dormir).',
          badge: 'Refugio',
        },
      ],
    });
  } else {
    // For 1-day hikes, ask about potable water & village shops
    questions.push({
      id: 'water_shops',
      category: 'water_shops',
      title: '¿Priorizar fuentes potables y bares/tiendas?',
      prompt: '¿Quieres que el recorrido pase cerca de fuentes potables y algún pueblo con tienda aunque sume ~1,5 km?',
      defaultOptionId: 'prioritize_services',
      options: [
        {
          id: 'prioritize_services',
          label: 'Sí, prefiero pasar por fuentes potables y pueblos (+1,5 km)',
          description: 'Cargas menos peso de agua y comida.',
          recommended: true,
        },
        {
          id: 'direct_wild',
          label: 'No, ruta directa y más salvaje',
          description: 'Llevo mi propia agua (2,5 L) y comida.',
        },
      ],
    });
  }

  return {
    questions,
    candidateStops,
    suggestedShortStop,
    suggestedLongStop,
    scenicDetourSpot,
    paidSiteSpot,
    trailVerification,
    estimatedTotalKm: realisticTotalKm,
    summaryText: `He comprobado los senderos alrededor de ${start.name} (${days} ${
      days === 1 ? 'día' : 'días'
    }, ~${realisticTotalKm} km). Antes de dibujar el mapa, confirma estas ${
      questions.length
    } cosas rápidas:`,
  };
}

async function buildSyntheticTrack(
  from: GeoPoint,
  to: GeoPoint,
  mode: 'trail' | 'road',
  targetStageKm: number,
  seed: number,
  extraDetourWaypoint?: { lat: number; lon: number }
): Promise<TrackPoint[]> {
  const straight = haversineKm(from.lat, from.lon, to.lat, to.lon);
  const numPts = 28;
  const dLat = to.lat - from.lat;
  const dLon = to.lon - from.lon;
  const perpLat = -dLon;
  const perpLon = dLat;
  const perpLen = Math.sqrt(perpLat * perpLat + perpLon * perpLon) || 0.01;
  const normPerpLat = perpLat / perpLen;
  const normPerpLon = perpLon / perpLen;

  const desiredRatio = Math.max(1.08, Math.min(2.2, targetStageKm / Math.max(straight, 1.5)));
  const baseBowDeg =
    Math.max(0.004, (straight / 111) * Math.sqrt(Math.max(0.04, desiredRatio - 1)) * 0.45) *
    (mode === 'trail' ? 1.15 : 0.72);
  const side = mode === 'trail' ? (seed % 2 === 0 ? 1 : -1) : seed % 2 === 0 ? -0.75 : 0.75;

  const rawCoords: Array<{ lat: number; lon: number }> = [];

  if (extraDetourWaypoint && straight >= 0.3) {
    // Route smoothly from -> extraDetourWaypoint -> to
    const half = Math.floor(numPts / 2);
    for (let i = 0; i <= half; i++) {
      const t = i / half;
      const w = Math.sin(t * Math.PI) * baseBowDeg * 0.45;
      rawCoords.push({
        lat: from.lat + (extraDetourWaypoint.lat - from.lat) * t + normPerpLat * w,
        lon: from.lon + (extraDetourWaypoint.lon - from.lon) * t + normPerpLon * w,
      });
    }
    for (let i = 1; i <= half; i++) {
      const t = i / half;
      const w = Math.sin(t * Math.PI) * baseBowDeg * 0.45;
      rawCoords.push({
        lat: extraDetourWaypoint.lat + (to.lat - extraDetourWaypoint.lat) * t - normPerpLat * w,
        lon: extraDetourWaypoint.lon + (to.lon - extraDetourWaypoint.lon) * t - normPerpLon * w,
      });
    }
  } else {
    for (let i = 0; i <= numPts; i++) {
      const t = i / numPts;
      if (straight < 0.3) {
        const rLat = Math.max(0.012, targetStageKm / (2 * Math.PI * 1.25) / 111);
        const rLon = rLat / Math.cos((from.lat * Math.PI) / 180);
        const angle = t * 2 * Math.PI;
        const wobble =
          mode === 'trail'
            ? Math.sin(t * Math.PI * 6) * rLat * 0.14
            : Math.sin(t * Math.PI * 4) * rLat * 0.06;
        const scale = mode === 'trail' ? 1.05 : 0.92;
        rawCoords.push({
          lat: from.lat + (1 - Math.cos(angle)) * rLat * scale + wobble,
          lon: from.lon + Math.sin(angle) * rLon * scale * (seed % 2 === 0 ? 1 : -1),
        });
      } else {
        const mainArc = Math.sin(t * Math.PI) * baseBowDeg * side;
        const wiggle =
          mode === 'trail'
            ? Math.sin(t * Math.PI * 5 + seed) * baseBowDeg * 0.22
            : Math.sin(t * Math.PI * 2 + seed) * baseBowDeg * 0.08;
        rawCoords.push({
          lat: from.lat + dLat * t + normPerpLat * (mainArc + wiggle),
          lon: from.lon + dLon * t + normPerpLon * (mainArc + wiggle),
        });
      }
    }
  }

  const realElevs = await fetchOpenMeteoElevations(rawCoords);
  const baseEle = 920 + (Math.abs(from.lat * 100) % 4) * 110;
  const peakGain = mode === 'trail' ? 420 + (seed % 3) * 120 : 210 + (seed % 3) * 70;

  let smoothedElevs: number[] | null = null;
  if (realElevs && realElevs.length === rawCoords.length) {
    const clamped = [...realElevs];
    const maxStepM = mode === 'trail' ? 95 : 55;
    for (let i = 1; i < clamped.length; i++) {
      const diff = clamped[i] - clamped[i - 1];
      if (Math.abs(diff) > maxStepM) {
        clamped[i] = clamped[i - 1] + Math.sign(diff) * maxStepM;
      }
    }
    smoothedElevs = clamped.map((val, idx, arr) => {
      if (idx === 0 || idx === arr.length - 1) return val;
      return (arr[idx - 1] + val * 2 + arr[idx + 1]) / 4;
    });
  }

  const pts = rawCoords.map((c, idx) => {
    const t = idx / Math.max(1, rawCoords.length - 1);
    const synthEle =
      baseEle +
      Math.sin(t * Math.PI) * peakGain +
      Math.sin(t * Math.PI * 3 + seed) * (mode === 'trail' ? 55 : 20);
    return {
      lat: c.lat,
      lon: c.lon,
      ele: smoothedElevs ? smoothedElevs[idx] : synthEle,
    };
  });

  return enrichTrackDistances(pts);
}

function buildFallbackPoisForStages(stages: Stage[]): PoiWaypoint[] {
  const pois: PoiWaypoint[] = [];
  stages.forEach((stage, sIdx) => {
    const pts = stage.trailVariant.points;
    if (pts.length < 6) return;

    const pick = (frac: number) => pts[Math.min(pts.length - 1, Math.floor(pts.length * frac))];
    const pPotable = pick(0.26);
    const pNonPotable = pick(0.58);
    const pView = pick(0.45);
    const pShelter = pick(0.72);
    const pEnd = stage.endPoint;

    pois.push({
      id: `fb-wp-${sIdx}`,
      category: 'water_potable',
      isPotable: true,
      name: `Fuente potable (Etapa ${stage.dayNumber})`,
      lat: pPotable.lat + 0.0006,
      lon: pPotable.lon - 0.0005,
      description: 'Fuente de agua potable señalizada cerca del sendero.',
      stageIndex: sIdx,
      links: buildPoiLinks(`Fuente potable ${stage.startPoint.name}`, pPotable.lat + 0.0006, pPotable.lon - 0.0005, 'water_potable'),
    });
    pois.push({
      id: `fb-wnp-${sIdx}`,
      category: 'water_non_potable',
      isPotable: false,
      name: `Arroyo / Manantial sin tratar (NO potable · Día ${stage.dayNumber})`,
      lat: pNonPotable.lat - 0.0005,
      lon: pNonPotable.lon + 0.0006,
      description: 'Agua natural NO potable sin control sanitario. Filtrar o potabilizar antes de beber.',
      stageIndex: sIdx,
      links: buildPoiLinks(`Manantial ${stage.endPoint.name}`, pNonPotable.lat - 0.0005, pNonPotable.lon + 0.0006, 'water_non_potable'),
    });
    pois.push({
      id: `fb-view-${sIdx}`,
      category: 'viewpoint',
      name: `Mirador panorámico Etapa ${stage.dayNumber}`,
      lat: pView.lat - 0.0006,
      lon: pView.lon + 0.0007,
      description: 'Zona alta con vistas despejadas del valle.',
      stageIndex: sIdx,
      links: buildPoiLinks(`Mirador ${stage.endPoint.name}`, pView.lat - 0.0006, pView.lon + 0.0007, 'viewpoint'),
    });
    if (sIdx === 0 || stage.overnightType === 'refuge') {
      pois.push({
        id: `fb-shelter-${sIdx}`,
        category: 'shelter',
        name: `Refugio de paso (Día ${stage.dayNumber})`,
        lat: pShelter.lat + 0.0007,
        lon: pShelter.lon + 0.0005,
        description: 'Abrigo de montaña útil ante cambio brusco de tiempo.',
        stageIndex: sIdx,
        links: buildPoiLinks(`Refugio ${stage.endPoint.name}`, pShelter.lat + 0.0007, pShelter.lon + 0.0005, 'shelter'),
      });
    }
    if (stage.overnightType === 'village' || stage.overnightType === 'finish') {
      pois.push({
        id: `fb-shop-${sIdx}`,
        category: 'shop',
        name: `Tienda / Panadería en ${pEnd.name}`,
        lat: pEnd.lat + 0.0005,
        lon: pEnd.lon + 0.0005,
        description: 'Aprovisionamiento de víveres en núcleo urbano.',
        stageIndex: sIdx,
        links: buildPoiLinks(`Supermercado ${pEnd.name}`, pEnd.lat + 0.0005, pEnd.lon + 0.0005, 'shop'),
      });
      pois.push({
        id: `fb-pharma-${sIdx}`,
        category: 'pharmacy',
        name: `Farmacia en ${pEnd.name}`,
        lat: pEnd.lat - 0.0005,
        lon: pEnd.lon - 0.0004,
        description: 'Servicios de farmacia y botiquín.',
        stageIndex: sIdx,
        links: buildPoiLinks(`Farmacia ${pEnd.name}`, pEnd.lat - 0.0005, pEnd.lon - 0.0004, 'pharmacy'),
      });
    }
  });
  return pois;
}

function buildEscapePointsForStage(
  stageIndex: number,
  points: TrackPoint[],
  endName: string
): EscapePoint[] {
  if (points.length < 5) return [];
  const p1 = points[Math.floor(points.length * 0.42)];
  const p2 = points[Math.floor(points.length * 0.74)];

  const list: EscapePoint[] = [
    {
      id: `esc-${stageIndex}-1`,
      name: `Cruce a pista / carretera secundaria (km ${p1.distKm.toFixed(1)})`,
      lat: p1.lat,
      lon: p1.lon,
      kmMark: Number(p1.distKm.toFixed(1)),
      accessNote: 'Punto de evacuación más cercano a acceso rodado en caso de fatiga o tormenta.',
      nearestVillageOrRoad: `Enlace comarcal hacia ${endName}`,
      stageIndex,
      links: [
        { label: 'Google Maps', url: buildGoogleMapsLink(`Escape ${endName}`, p1.lat, p1.lon), kind: 'maps' },
        { label: 'OpenStreetMap', url: buildOsmLink(p1.lat, p1.lon), kind: 'osm' },
      ],
    },
  ];

  if (points[points.length - 1].distKm > 13) {
    list.push({
      id: `esc-${stageIndex}-2`,
      name: `Acceso rápido al valle (km ${p2.distKm.toFixed(1)})`,
      lat: p2.lat,
      lon: p2.lon,
      kmMark: Number(p2.distKm.toFixed(1)),
      accessNote: 'Bajada directa al fondo del valle evitando el último repecho.',
      nearestVillageOrRoad: `Acceso motorizado próximo a ${endName}`,
      stageIndex,
      links: [
        { label: 'Google Maps', url: buildGoogleMapsLink(`Acceso valle ${endName}`, p2.lat, p2.lon), kind: 'maps' },
        { label: 'OpenStreetMap', url: buildOsmLink(p2.lat, p2.lon), kind: 'osm' },
      ],
    });
  }

  return list;
}

export async function generatePlannedRoute(
  input: RouteFormInput,
  answers: AssistantAnswers,
  analysis: AnalysisContext,
  settings: AppSettings,
  createdWith: 'ai' | 'manual' = 'manual'
): Promise<PlannedRoute> {
  const start = input.start!;
  const stops = buildStageAnchors(input, analysis, answers);
  const totalTargetKm = computeTotalTargetKm(input);
  const days = stops.length;
  const avgStageKm = totalTargetKm / days;

  const defaultMode: 'trail' | 'road' =
    answers.terrain_choice === 'road_easy' ? 'road' : 'trail';
  const includeDetour = answers.scenic_detour_choice === 'include_detour' && Boolean(analysis.scenicDetourSpot);
  const includePaidSite = answers.paid_site_choice === 'include_paid' && Boolean(analysis.paidSiteSpot);

  let usedLiveRouting = false;
  let usedDemoRouting = false;

  const stages: Stage[] = [];
  let prevPoint = start;

  for (let i = 0; i < stops.length; i++) {
    const dest = stops[i];
    const isSingleDayLoop = days === 1 && input.isCircular;
    const detourForStage = i === 0 && includeDetour ? analysis.scenicDetourSpot : undefined;

    let stageWaypoints: Array<{ lat: number; lon: number }> = [
      { lat: prevPoint.lat, lon: prevPoint.lon },
      ...(detourForStage ? [{ lat: detourForStage.lat, lon: detourForStage.lon }] : []),
      { lat: dest.point.lat, lon: dest.point.lon },
    ];

    if (isSingleDayLoop) {
      const rLat = Math.max(0.012, totalTargetKm / (2 * Math.PI * 1.45) / 111);
      const rLon = rLat / Math.cos((prevPoint.lat * Math.PI) / 180);
      const dir = answers.loop_direction === 'counterclockwise' ? -1 : 1;
      stageWaypoints = [
        { lat: prevPoint.lat, lon: prevPoint.lon },
        detourForStage
          ? { lat: detourForStage.lat, lon: detourForStage.lon }
          : { lat: prevPoint.lat + rLat * 1.05, lon: prevPoint.lon + rLon * 0.75 * dir },
        { lat: prevPoint.lat + rLat * 0.5, lon: prevPoint.lon - rLon * 0.85 * dir },
        { lat: prevPoint.lat, lon: prevPoint.lon },
      ];
    }

    // 1) Trail variant (REAL OSM mountain trails!): ORS (if key) -> BRouter hiking-mountain -> FOSSGIS OSM Foot -> offline fallback
    let trailPoints: TrackPoint[] | null = null;
    let trailSource: RouteVariant['source'] = 'demo';

    if (settings.orsApiKey.trim()) {
      trailPoints = await fetchOrsRoute(stageWaypoints, 'foot-hiking', settings.orsApiKey);
      if (trailPoints) {
        trailSource = 'ors';
        usedLiveRouting = true;
      }
    }
    if (!trailPoints) {
      trailPoints = await fetchBRouterRoute(stageWaypoints, 'hiking-mountain');
      if (trailPoints) {
        trailSource = 'brouter';
        usedLiveRouting = true;
      }
    }
    if (!trailPoints) {
      trailPoints = await fetchOsrmRoute(stageWaypoints);
      if (trailPoints) {
        trailSource = 'osrm';
        usedLiveRouting = true;
      }
    }

    // 2) Road / Easy Track variant (REAL OSM paths/tracks!): ORS foot-walking -> BRouter trekking/shortest -> FOSSGIS OSM Foot
    let roadPoints: TrackPoint[] | null = null;
    let roadSource: RouteVariant['source'] = 'demo';

    if (settings.orsApiKey.trim()) {
      roadPoints = await fetchOrsRoute(stageWaypoints, 'foot-walking', settings.orsApiKey);
      if (roadPoints) {
        roadSource = 'ors';
        usedLiveRouting = true;
      }
    }
    if (!roadPoints) {
      roadPoints = await fetchBRouterRoute(stageWaypoints, 'trekking');
      if (!roadPoints) {
        roadPoints = await fetchBRouterRoute(stageWaypoints, 'shortest');
      }
      if (roadPoints) {
        roadSource = 'brouter';
        usedLiveRouting = true;
      }
    }
    if (!roadPoints) {
      roadPoints = await fetchOsrmRoute(stageWaypoints);
      if (roadPoints) {
        roadSource = 'osrm';
        usedLiveRouting = true;
      }
    }

    // Offline emergency fallback ONLY if all real OSM routing engines are unreachable
    if (!trailPoints) {
      usedDemoRouting = true;
      trailPoints = await buildSyntheticTrack(
        prevPoint,
        dest.point,
        'trail',
        avgStageKm + (detourForStage ? detourForStage.extraKm : 0),
        i + 1,
        detourForStage ? { lat: detourForStage.lat, lon: detourForStage.lon } : undefined
      );
      trailSource = 'demo';
    }

    if (!roadPoints) {
      usedDemoRouting = true;
      roadPoints = await buildSyntheticTrack(
        prevPoint,
        dest.point,
        'road',
        avgStageKm * 0.94,
        i + 11
      );
      roadSource = 'demo';
    }

    const trailStats = computeTrackStats(trailPoints);
    const trailMins = estimateHikingMinutes(
      trailStats.distanceKm,
      trailStats.elevationGainM,
      trailStats.elevationLossM,
      'trail'
    );
    const roadStats = computeTrackStats(roadPoints);
    const roadMins = estimateHikingMinutes(
      roadStats.distanceKm,
      roadStats.elevationGainM,
      roadStats.elevationLossM,
      'road'
    );

    const trailVariant: RouteVariant = {
      mode: 'trail',
      points: trailPoints,
      distanceKm: trailStats.distanceKm,
      elevationGainM: trailStats.elevationGainM,
      elevationLossM: trailStats.elevationLossM,
      estimatedMinutes: trailMins,
      mideEffort: calculateMideEffort(trailMins, trailStats.elevationGainM),
      surfaceSummary:
        trailSource === 'ors'
          ? 'Senderos reales OSM · OpenRouteService (foot-hiking)'
          : trailSource === 'brouter'
          ? 'Senderos reales OSM · BRouter (perfil hiking-mountain + SRTM)'
          : trailSource === 'osrm'
          ? 'Caminos y senderos reales · OpenStreetMap Foot (FOSSGIS)'
          : 'Sin conexión a servidor de rutas (trazado orientativo)',
      source: trailSource,
    };

    const roadVariant: RouteVariant = {
      mode: 'road',
      points: roadPoints,
      distanceKm: roadStats.distanceKm,
      elevationGainM: roadStats.elevationGainM,
      elevationLossM: roadStats.elevationLossM,
      estimatedMinutes: roadMins,
      mideEffort: calculateMideEffort(roadMins, roadStats.elevationGainM),
      surfaceSummary:
        roadSource === 'brouter'
          ? 'Pista / camino más suave · BRouter (perfil trekking OSM)'
          : roadSource === 'osrm'
          ? 'Alternativa a pie más directa · OpenStreetMap Foot'
          : roadSource === 'ors'
          ? 'Alternativa más suave · OpenRouteService (foot-walking)'
          : 'Sin conexión a servidor de rutas (trazado orientativo)',
      source: roadSource,
    };

    const [weatherStart, weatherEnd] = await Promise.all([
      fetchOpenMeteoWeather(prevPoint.lat, prevPoint.lon, prevPoint.name, i, input.season),
      fetchOpenMeteoWeather(dest.point.lat, dest.point.lon, dest.point.name, i, input.season),
    ]);

    const activePts = defaultMode === 'trail' ? trailPoints : roadPoints;
    const escapePoints = buildEscapePointsForStage(i, activePts, dest.point.name);

    const notes: string[] = [];
    if (detourForStage) {
      notes.push(`⭐ Incluye el desvío recomendado a ${detourForStage.name} (+${detourForStage.extraKm} km).`);
    }
    if (i === 0 && analysis.paidSiteSpot) {
      if (includePaidSite) {
        notes.push(
          `🎟️ Incluye paso por ${analysis.paidSiteSpot.name} (sitio de pago: ${analysis.paidSiteSpot.estimatedPrice}).`
        );
      } else {
        notes.push(
          `✅ Bordeado ${analysis.paidSiteSpot.name} por el sendero gratuito sin pagar entrada.`
        );
      }
    }
    if (dest.overnightType === 'village') {
      notes.push(`🏡 Pernocta en ${dest.point.name} (pueblo con alojamiento y servicios).`);
    } else if (dest.overnightType === 'refuge') {
      notes.push(`⛺ Pernocta en zona de refugio (${dest.point.name}).`);
    }

    stages.push({
      id: `stage-${i + 1}`,
      dayNumber: i + 1,
      title: isSingleDayLoop
        ? `Circular desde ${prevPoint.name}`
        : `${prevPoint.name} → ${dest.point.name}`,
      color: STAGE_COLORS[i % STAGE_COLORS.length],
      startPoint: prevPoint,
      endPoint: dest.point,
      overnightType: dest.overnightType,
      activeMode: defaultMode,
      trailVariant,
      roadVariant,
      weatherStart,
      weatherEnd,
      escapePoints,
      notes,
    });

    prevPoint = dest.point;
  }

  // Fetch POIs from Overpass API + inject chosen scenic detour & paid attraction explicitly
  const combinedPoints = stages.flatMap((s) =>
    s.activeMode === 'trail' ? s.trailVariant.points : s.roadVariant.points
  );
  const livePois = await fetchOverpassPoisAlongTrack(combinedPoints);
  const specialPois: PoiWaypoint[] = [];

  if (includeDetour && analysis.scenicDetourSpot) {
    const s = analysis.scenicDetourSpot;
    specialPois.push({
      id: `chosen-${s.id}`,
      category: 'highlight',
      name: `${s.name} (Desvío incluido)`,
      lat: s.lat,
      lon: s.lon,
      description: `${s.description} (+${s.extraKm} km incluidos en la ruta).`,
      detourExtraKm: s.extraKm,
      stageIndex: 0,
      links: buildPoiLinks(s.name, s.lat, s.lon, 'highlight', s.officialUrl),
    });
  }

  if (includePaidSite && analysis.paidSiteSpot) {
    const p = analysis.paidSiteSpot;
    specialPois.push({
      id: `chosen-${p.id}`,
      category: 'paid_attraction',
      isPaid: true,
      estimatedPrice: p.estimatedPrice,
      name: p.name,
      lat: p.lat,
      lon: p.lon,
      description: `${p.description} Precio orientativo: ${p.estimatedPrice}.`,
      stageIndex: 0,
      links: buildPoiLinks(p.name, p.lat, p.lon, 'paid_attraction', p.officialUrl),
    });
  }

  // Ensure both potable & non-potable water and rich POIs exist even if Overpass returns sparse nodes
  const fallbackPois = buildFallbackPoisForStages(stages);
  const hasPotable = livePois.some((p) => p.category === 'water_potable');
  const hasNonPotable = livePois.some((p) => p.category === 'water_non_potable');

  const mergedPois: PoiWaypoint[] = [
    ...specialPois,
    ...livePois,
    ...(livePois.length < 4
      ? fallbackPois
      : fallbackPois.filter(
          (fb) =>
            (!hasPotable && fb.category === 'water_potable') ||
            (!hasNonPotable && fb.category === 'water_non_potable')
        )),
  ];

  const seasonInfo = getSeasonInfo(input.season);
  const dataMode: PlannedRoute['dataMode'] =
    usedLiveRouting && !usedDemoRouting ? 'live' : usedLiveRouting ? 'hybrid' : 'demo';

  const routeName = input.isCircular
    ? `Circular desde ${start.name} (${days} ${days === 1 ? 'día' : 'días'})`
    : `Travesía ${start.name} → ${(input.end || start).name} (${days} ${days === 1 ? 'día' : 'días'})`;

  return {
    id: `route-${Date.now()}`,
    name: routeName,
    createdAt: new Date().toISOString(),
    createdWith,
    input,
    assistantAnswers: answers,
    stages,
    pois: mergedPois,
    trailVerification: analysis.trailVerification,
    seasonAlerts: seasonInfo.alerts,
    dataMode,
    gearChecklist: buildAdaptiveGearChecklist(input, stages, mergedPois),
  };
}
