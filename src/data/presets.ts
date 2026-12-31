import type {
  GeoPoint,
  PlannedRoute,
  PoiWaypoint,
  RouteFormInput,
  Stage,
  TrackPoint,
  TrailVerificationReport,
} from '../types/route';
import {
  STAGE_COLORS,
  calculateMideEffort,
  computeTrackStats,
  enrichTrackDistances,
  estimateHikingMinutes,
  getSeasonInfo,
} from '../utils/geo';
import { buildAdaptiveGearChecklist } from '../utils/gear';
import {
  buildGoogleMapsLink,
  buildOsmLink,
  buildPoiLinks,
  buildTrailAlertsLink,
  buildWaymarkedTrailsLink,
  buildWikilocSearchLink,
} from '../utils/links';

export interface QuickPreset {
  id: string;
  label: string;
  region: string;
  emoji: string;
  summary: string;
  input: RouteFormInput;
}

export interface CuratedSpecialSpot {
  id: string;
  name: string;
  lat: number;
  lon: number;
  kind: 'scenic_detour' | 'paid_site';
  description: string;
  extraKm: number;
  extraMinutes: number;
  estimatedPrice?: string;
  freeBypassNote?: string;
  officialUrl?: string;
}

export const SPANISH_MOUNTAIN_PLACES: GeoPoint[] = [
  { lat: 40.7412, lon: -4.0564, name: 'Cercedilla', subtitle: 'Sierra de Guadarrama, Madrid (1.188 m)' },
  { lat: 40.9047, lon: -3.8789, name: 'Rascafría', subtitle: 'Valle del Lozoya, Madrid (1.163 m)' },
  { lat: 40.8136, lon: -3.7676, name: 'Miraflores de la Sierra', subtitle: 'Sierra de Guadarrama, Madrid (1.147 m)' },
  { lat: 40.7851, lon: -4.0042, name: 'Puerto de Navacerrada', subtitle: 'Sierra de Guadarrama (1.858 m)' },
  { lat: 40.7311, lon: -3.9988, name: 'Navacerrada', subtitle: 'Sierra de Guadarrama, Madrid (1.203 m)' },
  { lat: 40.8588, lon: -3.8292, name: 'Alameda del Valle', subtitle: 'Valle del Lozoya, Madrid (1.107 m)' },
  { lat: 40.8923, lon: -3.8902, name: 'Oteruelo del Valle', subtitle: 'Valle del Lozoya, Madrid (1.140 m)' },
  { lat: 40.8705, lon: -3.8351, name: 'Pinilla del Valle', subtitle: 'Valle del Lozoya, Madrid (1.095 m)' },
  { lat: 40.8224, lon: -3.7021, name: 'Bustarviejo', subtitle: 'Sierra Norte, Madrid (1.222 m)' },
  { lat: 40.7285, lon: -3.8615, name: 'Manzanares el Real', subtitle: 'La Pedriza, Madrid (908 m)' },
  { lat: 43.2591, lon: -4.8327, name: 'Poncebos', subtitle: 'Picos de Europa, Asturias (218 m)' },
  { lat: 43.2345, lon: -4.7495, name: 'Sotres', subtitle: 'Picos de Europa, Asturias (1.050 m)' },
  { lat: 43.2414, lon: -4.8228, name: 'Bulnes', subtitle: 'Picos de Europa, Asturias (649 m)' },
  { lat: 43.1681, lon: -4.8628, name: 'Caín de Valdeón', subtitle: 'Picos de Europa, León (460 m)' },
  { lat: 43.1538, lon: -4.9221, name: 'Posada de Valdeón', subtitle: 'Picos de Europa, León (930 m)' },
  { lat: 42.6277, lon: -0.1116, name: 'Torla-Ordesa', subtitle: 'Pirineo Aragonés, Huesca (1.032 m)' },
  { lat: 42.6079, lon: -0.1194, name: 'Broto', subtitle: 'Valle de Broto, Huesca (905 m)' },
  { lat: 42.6518, lon: -0.0566, name: 'Pradera de Ordesa', subtitle: 'PN Ordesa y Monte Perdido (1.320 m)' },
  { lat: 42.6331, lon: 0.0085, name: 'Refugio de Góriz', subtitle: 'PN Ordesa y Monte Perdido (2.200 m)' },
  { lat: 42.6562, lon: 0.1056, name: 'Nerín', subtitle: 'Valle de Vió, Huesca (1.281 m)' },
  { lat: 36.9606, lon: -3.3596, name: 'Capileira', subtitle: 'La Alpujarra, Granada (1.436 m)' },
  { lat: 36.9994, lon: -3.2662, name: 'Trevélez', subtitle: 'La Alpujarra, Granada (1.476 m)' },
  { lat: 36.9439, lon: -3.3599, name: 'Bubión', subtitle: 'La Alpujarra, Granada (1.300 m)' },
  { lat: 36.9355, lon: -3.3614, name: 'Pampaneira', subtitle: 'La Alpujarra, Granada (1.058 m)' },
  { lat: 40.3125, lon: -5.1972, name: 'Hoyos del Espino', subtitle: 'Sierra de Gredos, Ávila (1.484 m)' },
  { lat: 40.2738, lon: -5.2361, name: 'Plataforma de Gredos', subtitle: 'Sierra de Gredos, Ávila (1.770 m)' },
];

export const CURATED_SPECIAL_SPOTS: CuratedSpecialSpot[] = [
  // Sierra de Guadarrama
  {
    id: 'spot-cascadas-purgatorio',
    name: 'Cascadas del Purgatorio',
    lat: 40.8625,
    lon: -3.8965,
    kind: 'scenic_detour',
    description:
      'Dos saltos de agua espectaculares entre robledales y gargantas graníticas cerca de Rascafría. Uno de los rincones más fotografiados de Madrid.',
    extraKm: 2.6,
    extraMinutes: 45,
    officialUrl: 'https://es.wikipedia.org/wiki/Cascadas_del_Purgatorio',
  },
  {
    id: 'spot-monasterio-paular',
    name: 'Real Monasterio de Santa María de El Paular',
    lat: 40.8886,
    lon: -3.8879,
    kind: 'paid_site',
    description:
      'Cartuja histórica del siglo XIV junto al Puente del Perdón. El patio exterior es libre, pero el claustro y visita guiada requieren entrada.',
    extraKm: 0.4,
    extraMinutes: 35,
    estimatedPrice: '6 € – 8 € (visita claustro)',
    freeBypassNote: 'Puedes cruzar el Puente del Perdón gratis y seguir por el Camino Natural del Lozoya.',
    officialUrl: 'https://www.monasterioelpaular.com/',
  },
  // Picos de Europa
  {
    id: 'spot-mirador-urriellu',
    name: 'Mirador de Urriellu (Naranjo de Bulnes)',
    lat: 43.2375,
    lon: -4.8195,
    kind: 'scenic_detour',
    description:
      'Balcón brutal frente a la pared oeste del mítico Picu Urriellu, a solo un corto desvío sobre el pueblo de Bulnes.',
    extraKm: 1.8,
    extraMinutes: 40,
    officialUrl: 'https://es.wikipedia.org/wiki/Bulnes_(Cabrales)',
  },
  {
    id: 'spot-funicular-bulnes',
    name: 'Funicular de Bulnes (Poncebos ↔ Bulnes)',
    lat: 43.2576,
    lon: -4.8318,
    kind: 'paid_site',
    description:
      'Tren subterráneo excavado en la roca que ahorra 400 m de subida por la Canal del Texu (de pago; el sendero a pie es 100% gratuito).',
    extraKm: 0.2,
    extraMinutes: 15,
    estimatedPrice: '17,60 € ida / 22,15 € ida y vuelta',
    freeBypassNote: 'La Canal del Texu a pie es preciosa y completamente gratuita.',
    officialUrl: 'https://www.alsa.es/servicios/funicular-bulnes',
  },
  // Pirineo / Ordesa
  {
    id: 'spot-cola-caballo',
    name: 'Cascada de la Cola de Caballo (Circo de Soaso)',
    lat: 42.6485,
    lon: 0.0021,
    kind: 'scenic_detour',
    description:
      'La cascada más famosa del Parque Nacional de Ordesa al fondo del valle glaciar, rodeada de cumbres de 3.000 metros.',
    extraKm: 2.4,
    extraMinutes: 45,
    officialUrl: 'https://es.wikipedia.org/wiki/Parque_nacional_de_Ordesa_y_Monte_Perdido',
  },
  {
    id: 'spot-bus-ordesa',
    name: 'Autobús oficial Torla ↔ Pradera de Ordesa / Centro de Visitantes',
    lat: 42.6285,
    lon: -0.1112,
    kind: 'paid_site',
    description:
      'En temporada alta el acceso en coche a la Pradera está cerrado y el bus lanzadera es de pago (aunque el Sendero de Turieto Bajo a pie es gratis).',
    extraKm: 0.3,
    extraMinutes: 20,
    estimatedPrice: '~4,50 € – 5,00 € (lanzadera)',
    freeBypassNote: 'Puedes subir caminando gratis desde Torla por el precioso Sendero de Turieto Bajo.',
    officialUrl: 'https://www.ordesa.net/autobuses-ordesa/',
  },
  // La Alpujarra
  {
    id: 'spot-era-llanos',
    name: 'Cascada de las Acequias y Puente del Molino',
    lat: 36.9685,
    lon: -3.3482,
    kind: 'scenic_detour',
    description:
      'Antiguas acequias nazaríes entre castaños centenarios y mirador al barranco de Poqueira y el Mulhacén.',
    extraKm: 1.7,
    extraMinutes: 30,
    officialUrl: 'https://es.wikipedia.org/wiki/Barranco_de_Poqueira',
  },
  {
    id: 'spot-museo-alpujarra',
    name: 'Casa Alpujarreña / Museo Etnológico de Bubión',
    lat: 36.9488,
    lon: -3.3568,
    kind: 'paid_site',
    description:
      'Vivienda tradicional restaurada que muestra la arquitectura bereber y telares históricos de la Alpujarra.',
    extraKm: 0.5,
    extraMinutes: 30,
    estimatedPrice: '~3 € – 4 €',
    freeBypassNote: 'El recorrido por las calles blancas y tinaos de Pampaneira, Bubión y Capileira es totalmente libre.',
    officialUrl: 'https://es.wikipedia.org/wiki/Bubión',
  },
  // Sierra de Gredos
  {
    id: 'spot-laguna-grande',
    name: 'Mirador del Circo y Laguna Grande de Gredos',
    lat: 40.2545,
    lon: -5.2742,
    kind: 'scenic_detour',
    description:
      'Lago glaciar a los pies del Pico Almanzor (2.592 m), hábitat de la cabra montés.',
    extraKm: 2.2,
    extraMinutes: 50,
    officialUrl: 'https://es.wikipedia.org/wiki/Circo_de_Gredos',
  },
  {
    id: 'spot-parking-plataforma',
    name: 'Acceso regulado Plataforma de Gredos (tasa vehículo)',
    lat: 40.2738,
    lon: -5.2361,
    kind: 'paid_site',
    description:
      'En fines de semana y festivos el aparcamiento de la Plataforma cobra tasa de acceso a vehículos (a pie desde Hoyos del Espino es gratuito).',
    extraKm: 0.2,
    extraMinutes: 10,
    estimatedPrice: '~3 € – 5 € (vehículo)',
    freeBypassNote: 'Saliendo a pie desde Hoyos del Espino por la senda del río no pagas ninguna tasa.',
  },
];

export const QUICK_PRESETS: QuickPreset[] = [
  {
    id: 'guadarrama-3d',
    label: 'Sierra de Guadarrama',
    region: 'Madrid · 3 días circular',
    emoji: '🌲',
    summary: 'Cercedilla → Rascafría → Miraflores → Cercedilla (2 noches)',
    input: {
      start: SPANISH_MOUNTAIN_PLACES[0], // Cercedilla
      end: SPANISH_MOUNTAIN_PLACES[0],
      isCircular: true,
      nights: 2,
      targetKm: 54,
      kmMode: 'total',
      terrain: 'trails',
      season: 'spring',
    },
  },
  {
    id: 'picos-2d',
    label: 'Picos de Europa',
    region: 'Asturias · 2 días lineal',
    emoji: '🏔️',
    summary: 'Poncebos → Sotres → Caín de Valdeón (1 noche)',
    input: {
      start: SPANISH_MOUNTAIN_PLACES[10], // Poncebos
      end: SPANISH_MOUNTAIN_PLACES[13], // Caín
      isCircular: false,
      nights: 1,
      targetKm: 28,
      kmMode: 'total',
      terrain: 'trails',
      season: 'summer',
    },
  },
  {
    id: 'alpujarra-2d',
    label: 'Alpujarra Alta',
    region: 'Granada · 2 días pueblos blancos',
    emoji: '🏡',
    summary: 'Pampaneira → Capileira → Trevélez (1 noche)',
    input: {
      start: SPANISH_MOUNTAIN_PLACES[23], // Pampaneira
      end: SPANISH_MOUNTAIN_PLACES[21], // Trevélez
      isCircular: false,
      nights: 1,
      targetKm: 24,
      kmMode: 'total',
      terrain: 'balanced',
      season: 'autumn',
    },
  },
  {
    id: 'ordesa-1d',
    label: 'Valle de Ordesa',
    region: 'Huesca · 1 día circular',
    emoji: '💧',
    summary: 'Torla-Ordesa circular por el valle (0 noches)',
    input: {
      start: SPANISH_MOUNTAIN_PLACES[15], // Torla
      end: SPANISH_MOUNTAIN_PLACES[15],
      isCircular: true,
      nights: 0,
      targetKm: 18,
      kmMode: 'total',
      terrain: 'trails',
      season: 'autumn',
    },
  },
];

function interpolateWaypoints(
  anchors: Array<{ lat: number; lon: number; ele: number }>,
  stepsPerSegment = 6,
  jitter = 0.0008
): TrackPoint[] {
  const raw: Array<{ lat: number; lon: number; ele: number }> = [];
  for (let i = 0; i < anchors.length - 1; i++) {
    const a = anchors[i];
    const b = anchors[i + 1];
    for (let s = 0; s < stepsPerSegment; s++) {
      const t = s / stepsPerSegment;
      const wave = Math.sin(t * Math.PI) * jitter * (i % 2 === 0 ? 1 : -1);
      const eleWave = Math.sin(t * Math.PI) * 18 * (i % 2 === 0 ? 1 : -0.6);
      raw.push({
        lat: a.lat + (b.lat - a.lat) * t + wave,
        lon: a.lon + (b.lon - a.lon) * t - wave * 0.7,
        ele: a.ele + (b.ele - a.ele) * t + eleWave,
      });
    }
  }
  raw.push(anchors[anchors.length - 1]);
  return enrichTrackDistances(raw);
}

/**
 * Rich, realistic preloaded example route with potable vs non-potable water, highlights,
 * paid attraction warning, trail verification report, and clickable links to everything.
 */
export function buildPreloadedDemoRoute(): PlannedRoute {
  const cercedilla = SPANISH_MOUNTAIN_PLACES[0];
  const rascafria = SPANISH_MOUNTAIN_PLACES[1];
  const miraflores = SPANISH_MOUNTAIN_PLACES[2];

  const s1TrailPoints = interpolateWaypoints(
    [
      { lat: 40.7412, lon: -4.0564, ele: 1188 },
      { lat: 40.7585, lon: -4.0578, ele: 1345 },
      { lat: 40.7745, lon: -4.0562, ele: 1580 },
      { lat: 40.7938, lon: -4.0548, ele: 1796 },
      { lat: 40.8124, lon: -4.0355, ele: 1730 },
      { lat: 40.8385, lon: -3.9895, ele: 1595 },
      { lat: 40.8692, lon: -3.9382, ele: 1390 },
      { lat: 40.8881, lon: -3.8878, ele: 1170 },
      { lat: 40.9047, lon: -3.8789, ele: 1163 },
    ],
    6,
    0.0012
  );

  const s1RoadPoints = interpolateWaypoints(
    [
      { lat: 40.7412, lon: -4.0564, ele: 1188 },
      { lat: 40.7521, lon: -4.0285, ele: 1310 },
      { lat: 40.7851, lon: -4.0042, ele: 1858 },
      { lat: 40.8152, lon: -3.9635, ele: 1830 },
      { lat: 40.8545, lon: -3.9212, ele: 1460 },
      { lat: 40.8881, lon: -3.8878, ele: 1170 },
      { lat: 40.9047, lon: -3.8789, ele: 1163 },
    ],
    6,
    0.0005
  );

  const s2TrailPoints = interpolateWaypoints(
    [
      { lat: 40.9047, lon: -3.8789, ele: 1163 },
      { lat: 40.8923, lon: -3.8902, ele: 1140 },
      { lat: 40.8758, lon: -3.8712, ele: 1275 },
      { lat: 40.8542, lon: -3.8488, ele: 1520 },
      { lat: 40.8318, lon: -3.8315, ele: 1796 },
      { lat: 40.8245, lon: -3.8092, ele: 1620 },
      { lat: 40.8172, lon: -3.7904, ele: 1365 },
      { lat: 40.8136, lon: -3.7676, ele: 1147 },
    ],
    6,
    0.0011
  );

  const s2RoadPoints = interpolateWaypoints(
    [
      { lat: 40.9047, lon: -3.8789, ele: 1163 },
      { lat: 40.8812, lon: -3.8542, ele: 1260 },
      { lat: 40.8581, lon: -3.8398, ele: 1495 },
      { lat: 40.8318, lon: -3.8315, ele: 1796 },
      { lat: 40.8225, lon: -3.7985, ele: 1480 },
      { lat: 40.8136, lon: -3.7676, ele: 1147 },
    ],
    6,
    0.0004
  );

  const s3TrailPoints = interpolateWaypoints(
    [
      { lat: 40.8136, lon: -3.7676, ele: 1147 },
      { lat: 40.7932, lon: -3.8054, ele: 1290 },
      { lat: 40.7748, lon: -3.8542, ele: 1185 },
      { lat: 40.7582, lon: -3.9085, ele: 1260 },
      { lat: 40.7568, lon: -3.9632, ele: 1425 },
      { lat: 40.7485, lon: -4.0112, ele: 1320 },
      { lat: 40.7412, lon: -4.0564, ele: 1188 },
    ],
    6,
    0.0012
  );

  const s3RoadPoints = interpolateWaypoints(
    [
      { lat: 40.8136, lon: -3.7676, ele: 1147 },
      { lat: 40.7792, lon: -3.8115, ele: 1030 },
      { lat: 40.7448, lon: -3.8792, ele: 960 },
      { lat: 40.7325, lon: -3.9495, ele: 1120 },
      { lat: 40.7311, lon: -3.9988, ele: 1203 },
      { lat: 40.7412, lon: -4.0564, ele: 1188 },
    ],
    6,
    0.0005
  );

  const makeVariant = (points: TrackPoint[], mode: 'trail' | 'road', surfaceSummary: string) => {
    const stats = computeTrackStats(points);
    const mins = estimateHikingMinutes(stats.distanceKm, stats.elevationGainM, stats.elevationLossM, mode);
    return {
      mode,
      points,
      distanceKm: stats.distanceKm,
      elevationGainM: stats.elevationGainM,
      elevationLossM: stats.elevationLossM,
      estimatedMinutes: mins,
      mideEffort: calculateMideEffort(mins, stats.elevationGainM),
      surfaceSummary,
      source: 'demo' as const,
    };
  };

  const stages: Stage[] = [
    {
      id: 'stage-1',
      dayNumber: 1,
      title: 'Cercedilla → Rascafría (por la Fuenfría)',
      color: STAGE_COLORS[0],
      startPoint: cercedilla,
      endPoint: rascafria,
      overnightType: 'village',
      activeMode: 'trail',
      trailVariant: makeVariant(s1TrailPoints, 'trail', '78% sendero GR-10 / Calzada Romana · 22% pista forestal'),
      roadVariant: makeVariant(s1RoadPoints, 'road', '65% pista forestal compacta · 35% arcén y carretera de puerto (M-604)'),
      weatherStart: {
        locationName: 'Cercedilla',
        tempMin: 7,
        tempMax: 18,
        precipitationProb: 15,
        precipitationMm: 0.2,
        windMaxKmh: 16,
        weatherCode: 2,
        conditionLabel: 'Intervalos nubosos',
        isLive: false,
        dateLabel: 'Día 1',
      },
      weatherEnd: {
        locationName: 'Rascafría',
        tempMin: 6,
        tempMax: 17,
        precipitationProb: 20,
        precipitationMm: 0.4,
        windMaxKmh: 18,
        weatherCode: 2,
        conditionLabel: 'Parcialmente nublado',
        isLive: false,
        dateLabel: 'Día 1',
      },
      escapePoints: [
        {
          id: 'esc-1-1',
          name: 'Puerto de la Fuenfría / Pista de la República',
          lat: 40.7938,
          lon: -4.0548,
          kmMark: 7.4,
          accessNote: 'Descenso directo de 3,8 km por pista ancha hasta el aparcamiento de Las Dehesas.',
          nearestVillageOrRoad: 'Las Dehesas / Cercedilla (bus urbano)',
          stageIndex: 0,
          links: [
            { label: 'Google Maps', url: buildGoogleMapsLink('Puerto de la Fuenfría', 40.7938, -4.0548), kind: 'maps' },
            { label: 'OpenStreetMap', url: buildOsmLink(40.7938, -4.0548), kind: 'osm' },
          ],
        },
        {
          id: 'esc-1-2',
          name: 'Monasterio de El Paular (M-604)',
          lat: 40.8881,
          lon: -3.8878,
          kmMark: 20.8,
          accessNote: 'Acceso asfaltado inmediato y parada de autobús interurbano (línea 194).',
          nearestVillageOrRoad: 'Carretera M-604 · Rascafría a 2 km',
          stageIndex: 0,
          links: [
            { label: 'Google Maps', url: buildGoogleMapsLink('Monasterio de El Paular', 40.8881, -3.8878), kind: 'maps' },
            { label: 'OpenStreetMap', url: buildOsmLink(40.8881, -3.8878), kind: 'osm' },
          ],
        },
      ],
      notes: [
        'Subida progresiva por la Calzada Romana y sombra de pino silvestre hasta el collado (1.796 m).',
        'Pasa junto al Real Monasterio de El Paular (acceso exterior y Puente del Perdón gratuitos; visita al claustro ~6–8 €).',
      ],
    },
    {
      id: 'stage-2',
      dayNumber: 2,
      title: 'Rascafría → Miraflores (por la Morcuera)',
      color: STAGE_COLORS[1],
      startPoint: rascafria,
      endPoint: miraflores,
      overnightType: 'village',
      activeMode: 'trail',
      trailVariant: makeVariant(s2TrailPoints, 'trail', '82% sendero PR-M y vereda de pinar · 18% pista forestal'),
      roadVariant: makeVariant(s2RoadPoints, 'road', '55% pista cómoda · 45% carretera de montaña M-611'),
      weatherStart: {
        locationName: 'Rascafría',
        tempMin: 6,
        tempMax: 18,
        precipitationProb: 25,
        precipitationMm: 0.8,
        windMaxKmh: 20,
        weatherCode: 3,
        conditionLabel: 'Nubes y claros',
        isLive: false,
        dateLabel: 'Día 2',
      },
      weatherEnd: {
        locationName: 'Miraflores de la Sierra',
        tempMin: 8,
        tempMax: 19,
        precipitationProb: 15,
        precipitationMm: 0.0,
        windMaxKmh: 15,
        weatherCode: 1,
        conditionLabel: 'Mayormente despejado',
        isLive: false,
        dateLabel: 'Día 2',
      },
      escapePoints: [
        {
          id: 'esc-2-1',
          name: 'Puerto de la Morcuera (M-611)',
          lat: 40.8318,
          lon: -3.8315,
          kmMark: 9.8,
          accessNote: 'Punto más alto de la etapa directamente sobre la carretera M-611 con aparcamiento y cobertura móvil.',
          nearestVillageOrRoad: 'Carretera M-611 · Miraflores a 8 km por asfalto',
          stageIndex: 1,
          links: [
            { label: 'Google Maps', url: buildGoogleMapsLink('Puerto de la Morcuera', 40.8318, -3.8315), kind: 'maps' },
            { label: 'OpenStreetMap', url: buildOsmLink(40.8318, -3.8315), kind: 'osm' },
          ],
        },
      ],
      notes: [
        'Ascenso constante hacia la Morcuera; recarga agua potable en la Fuente del Cossío (evita beber sin filtro del abrevadero ganadero de la Majada del Cojo).',
      ],
    },
    {
      id: 'stage-3',
      dayNumber: 3,
      title: 'Miraflores → Cercedilla (vuelta por La Barranca)',
      color: STAGE_COLORS[2],
      startPoint: miraflores,
      endPoint: cercedilla,
      overnightType: 'finish',
      activeMode: 'trail',
      trailVariant: makeVariant(s3TrailPoints, 'trail', '74% sendero de media montaña y GR-10 · 26% camino vecinal'),
      roadVariant: makeVariant(s3RoadPoints, 'road', '60% camino rural ancho · 40% tramos locales entre pueblos'),
      weatherStart: {
        locationName: 'Miraflores de la Sierra',
        tempMin: 8,
        tempMax: 20,
        precipitationProb: 10,
        precipitationMm: 0.0,
        windMaxKmh: 12,
        weatherCode: 0,
        conditionLabel: 'Soleado',
        isLive: false,
        dateLabel: 'Día 3',
      },
      weatherEnd: {
        locationName: 'Cercedilla',
        tempMin: 8,
        tempMax: 20,
        precipitationProb: 10,
        precipitationMm: 0.0,
        windMaxKmh: 14,
        weatherCode: 1,
        conditionLabel: 'Poco nuboso',
        isLive: false,
        dateLabel: 'Día 3',
      },
      escapePoints: [
        {
          id: 'esc-3-1',
          name: 'Mataelpino / Acceso M-617',
          lat: 40.7505,
          lon: -3.9148,
          kmMark: 14.5,
          accessNote: 'Desvío corto de 1,2 km al núcleo urbano de Mataelpino con transporte regular.',
          nearestVillageOrRoad: 'Mataelpino (Bus 672A / conexión Navacerrada)',
          stageIndex: 2,
          links: [
            { label: 'Google Maps', url: buildGoogleMapsLink('Mataelpino', 40.7505, -3.9148), kind: 'maps' },
            { label: 'OpenStreetMap', url: buildOsmLink(40.7505, -3.9148), kind: 'osm' },
          ],
        },
        {
          id: 'esc-3-2',
          name: 'Valle de la Barranca (Parking)',
          lat: 40.7568,
          lon: -3.9632,
          kmMark: 19.6,
          accessNote: 'Acceso directo para vehículos hasta Navacerrada pueblo (3 km).',
          nearestVillageOrRoad: 'Navacerrada pueblo (3 km)',
          stageIndex: 2,
          links: [
            { label: 'Google Maps', url: buildGoogleMapsLink('Valle de la Barranca', 40.7568, -3.9632), kind: 'maps' },
            { label: 'OpenStreetMap', url: buildOsmLink(40.7568, -3.9632), kind: 'osm' },
          ],
        },
      ],
      notes: [
        'Etapa panorámica con vistas a La Pedriza y La Maliciosa; llegada a Cercedilla (Cercanías C-8b).',
      ],
    },
  ];

  const pois: PoiWaypoint[] = [
    // Potable water
    {
      id: 'poi-wp-1',
      category: 'water_potable',
      isPotable: true,
      name: 'Fuente de la Fuenfría (Potable)',
      lat: 40.7905,
      lon: -4.0532,
      description: 'Agua potable fresca de manantial canalizado junto a la subida al puerto.',
      stageIndex: 0,
      links: buildPoiLinks('Fuente de la Fuenfría', 40.7905, -4.0532, 'water_potable'),
    },
    {
      id: 'poi-wp-2',
      category: 'water_potable',
      isPotable: true,
      name: 'Fuente de la Reina (Potable)',
      lat: 40.8124,
      lon: -4.0355,
      description: 'Fuente histórica muy fiable en la pradera del collado.',
      stageIndex: 0,
      links: buildPoiLinks('Fuente de la Reina Fuenfría', 40.8124, -4.0355, 'water_potable'),
    },
    {
      id: 'poi-wp-3',
      category: 'water_potable',
      isPotable: true,
      name: 'Fuente del Cossío (Potable)',
      lat: 40.8245,
      lon: -3.8092,
      description: 'Fuente clásica de agua fría potable en la bajada de la Morcuera.',
      stageIndex: 1,
      links: buildPoiLinks('Fuente del Cossío Miraflores', 40.8245, -3.8092, 'water_potable'),
    },
    // Non-potable water (clearly differentiated!)
    {
      id: 'poi-wnp-1',
      category: 'water_non_potable',
      isPotable: false,
      name: 'Pilón ganadero Majada del Cojo (NO potable)',
      lat: 40.8555,
      lon: -3.8498,
      description: 'Agua sin tratar en zona de ganado. NO beber sin filtro o pastillas potabilizadoras.',
      stageIndex: 1,
      links: buildPoiLinks('Majada del Cojo Rascafría', 40.8555, -3.8498, 'water_non_potable'),
    },
    {
      id: 'poi-wnp-2',
      category: 'water_non_potable',
      isPotable: false,
      name: 'Manantial de la Barranca (Sin control / NO potable)',
      lat: 40.7575,
      lon: -3.9612,
      description: 'Agua natural sin control sanitario; apta solo para refrescarse o tras filtrar.',
      stageIndex: 2,
      links: buildPoiLinks('Fuente de la Barranca Navacerrada', 40.7575, -3.9612, 'water_non_potable'),
    },
    // Highlights (sitios que merecen la pena)
    {
      id: 'poi-hl-1',
      category: 'highlight',
      name: 'Calzada Romana de la Fuenfría',
      lat: 40.7795,
      lon: -4.0558,
      description: 'Tramo histórico empedrado de época romana/borbónica entre pinos centenarios.',
      stageIndex: 0,
      links: buildPoiLinks(
        'Calzada Romana de la Fuenfría',
        40.7795,
        -4.0558,
        'highlight',
        'https://es.wikipedia.org/wiki/Calzada_romana_de_la_Fuenfr%C3%ADa'
      ),
    },
    {
      id: 'poi-hl-2',
      category: 'highlight',
      name: 'Puente del Perdón (siglo XVIII)',
      lat: 40.8878,
      lon: -3.8852,
      description: 'Puente barroco de granito sobre el río Lozoya con vistas al macizo de Peñalara (acceso libre).',
      stageIndex: 0,
      links: buildPoiLinks(
        'Puente del Perdón Rascafría',
        40.8878,
        -3.8852,
        'highlight',
        'https://es.wikipedia.org/wiki/Puente_del_Perd%C3%B3n'
      ),
    },
    // Paid attraction (aviso de entrada)
    {
      id: 'poi-paid-1',
      category: 'paid_attraction',
      isPaid: true,
      estimatedPrice: '6 € – 8 €',
      name: 'Real Monasterio de Santa María de El Paular',
      lat: 40.8886,
      lon: -3.8879,
      description:
        'Cartuja histórica del siglo XIV. Acceso exterior libre; claustro y visita interior de pago (~6–8 €).',
      stageIndex: 0,
      links: buildPoiLinks(
        'Real Monasterio de Santa María de El Paular',
        40.8886,
        -3.8879,
        'paid_attraction',
        'https://www.monasterioelpaular.com/'
      ),
    },
    // Shelters, viewpoints, shops, pharmacies
    {
      id: 'poi-s-1',
      category: 'shelter',
      name: 'Refugio de la Morcuera',
      lat: 40.8312,
      lon: -3.8338,
      description: 'Refugio de montaña junto al puerto; ideal para resguardarse en mal tiempo.',
      stageIndex: 1,
      links: buildPoiLinks('Refugio de la Morcuera', 40.8312, -3.8338, 'shelter'),
    },
    {
      id: 'poi-v-1',
      category: 'viewpoint',
      name: 'Mirador de los Poetas',
      lat: 40.7745,
      lon: -4.0562,
      description: 'Panorámica espectacular del valle de la Fuenfría y Siete Picos.',
      stageIndex: 0,
      links: buildPoiLinks('Mirador de los Poetas Cercedilla', 40.7745, -4.0562, 'viewpoint'),
    },
    {
      id: 'poi-v-2',
      category: 'viewpoint',
      name: 'Mirador de las Canchas (La Barranca)',
      lat: 40.7595,
      lon: -3.9721,
      description: 'Vistas directas a la pared sur de La Maliciosa y Bola del Mundo.',
      stageIndex: 2,
      links: buildPoiLinks('Mirador de las Canchas', 40.7595, -3.9721, 'viewpoint'),
    },
    {
      id: 'poi-sh-1',
      category: 'shop',
      name: 'Supermercado y Panadería Rascafría',
      lat: 40.9041,
      lon: -3.8782,
      description: 'Aprovisionamiento de pan, fruta y comida para la Etapa 2.',
      stageIndex: 0,
      links: buildPoiLinks('Supermercado Rascafría', 40.9041, -3.8782, 'shop'),
    },
    {
      id: 'poi-sh-2',
      category: 'shop',
      name: 'Supermercado Plaza Miraflores',
      lat: 40.8132,
      lon: -3.7681,
      description: 'Tienda de alimentación céntrica en Miraflores de la Sierra.',
      stageIndex: 1,
      links: buildPoiLinks('Supermercado Miraflores de la Sierra', 40.8132, -3.7681, 'shop'),
    },
    {
      id: 'poi-ph-1',
      category: 'pharmacy',
      name: 'Farmacia Rascafría',
      lat: 40.9052,
      lon: -3.8794,
      description: 'Farmacia en la avenida principal de Rascafría.',
      stageIndex: 0,
      links: buildPoiLinks('Farmacia Rascafría', 40.9052, -3.8794, 'pharmacy'),
    },
    {
      id: 'poi-ph-2',
      category: 'pharmacy',
      name: 'Farmacia Miraflores',
      lat: 40.8141,
      lon: -3.7669,
      description: 'Farmacia de guardia y botiquín en Miraflores.',
      stageIndex: 1,
      links: buildPoiLinks('Farmacia Miraflores de la Sierra', 40.8141, -3.7669, 'pharmacy'),
    },
  ];

  const trailVerification: TrailVerificationReport = {
    status: 'verified',
    checkedAt: new Date().toISOString(),
    officialTrailsFound: [
      {
        name: 'GR-10 (Sendero de Gran Recorrido Valencia – Lisboa)',
        ref: 'GR-10',
        osmUrl: buildWaymarkedTrailsLink(40.7938, -4.0548, 12),
      },
      {
        name: 'Camino Viejo de El Paular / Calzada Romana',
        ref: 'PR-M / Senda Oficial',
        osmUrl: buildWaymarkedTrailsLink(40.858, -3.94, 12),
      },
      {
        name: 'PR-M 29 / Puerto de la Morcuera',
        ref: 'PR-M',
        osmUrl: buildWaymarkedTrailsLink(40.8318, -3.8315, 13),
      },
    ],
    activeSegmentsCount: 42,
    restrictedOrClosedCount: 0,
    summary:
      'Senderos homologados y caminos públicos activos en OpenStreetMap / Parque Nacional Sierra de Guadarrama.',
    warnings: [
      'Comprueba avisos puntuales de nieve o cierres de pista en el PN Sierra de Guadarrama antes de salir.',
    ],
    verificationLinks: [
      { label: 'Ver senderos en Waymarked Trails', url: buildWaymarkedTrailsLink(40.82, -3.93, 11), kind: 'trails' },
      { label: 'Tracks recientes en Wikiloc', url: buildWikilocSearchLink('Cercedilla Rascafría Miraflores'), kind: 'trails' },
      { label: 'Avisos oficiales del Parque', url: buildTrailAlertsLink('Parque Nacional Sierra de Guadarrama'), kind: 'wiki' },
    ],
  };

  const input: RouteFormInput = QUICK_PRESETS[0].input;
  const seasonInfo = getSeasonInfo(input.season);

  return {
    id: 'demo-guadarrama-lozoya',
    name: 'Travesía del Valle del Lozoya (Sierra de Guadarrama)',
    createdAt: new Date().toISOString(),
    createdWith: 'demo',
    input,
    assistantAnswers: {
      terrain_choice: 'trail_scenic',
      overnight_choice: 'village_balanced',
      water_shops: 'prioritize_services',
      paid_site_choice: 'include_paid',
    },
    stages,
    pois,
    trailVerification,
    seasonAlerts: seasonInfo.alerts,
    dataMode: 'demo',
    gearChecklist: buildAdaptiveGearChecklist(input, stages, pois),
  };
}
