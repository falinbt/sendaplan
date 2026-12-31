import type { PlannedRoute, PoiCategory, PoiWaypoint } from '../types/route';
import { haversineKm } from './geo';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function poiSymbol(cat: PoiCategory): string {
  switch (cat) {
    case 'water_potable':
      return 'Drinking Water';
    case 'water_non_potable':
      return 'Water Source';
    case 'highlight':
      return 'Scenic Area';
    case 'paid_attraction':
      return 'Museum';
    case 'shelter':
      return 'Lodge';
    case 'viewpoint':
      return 'Scenic Area';
    case 'shop':
      return 'Shopping Center';
    case 'pharmacy':
      return 'Medical Facility';
    case 'escape':
      return 'Exit';
  }
}

function formatPoiWaypointXml(poi: PoiWaypoint): string {
  const distTag =
    poi.isOffRoute && poi.distanceFromRouteM !== undefined
      ? ` +${(poi.distanceFromRouteM / 1000).toFixed(1)}km`
      : '';

  const basePrefix =
    poi.category === 'water_potable'
      ? 'POTABLE'
      : poi.category === 'water_non_potable'
      ? 'NO POTABLE'
      : poi.category === 'paid_attraction'
      ? `DE PAGO${poi.estimatedPrice ? ` ${poi.estimatedPrice}` : ''}`
      : poi.category === 'highlight'
      ? 'TOP'
      : poi.category === 'shelter'
      ? 'REFUGIO'
      : poi.category === 'viewpoint'
      ? 'MIRADOR'
      : poi.category === 'shop'
      ? 'TIENDA'
      : poi.category === 'pharmacy'
      ? 'FARMACIA'
      : 'POI';

  const prefix = poi.isOffRoute
    ? `[5KM · ${basePrefix}${distTag}] `
    : `[${basePrefix}] `;

  const descParts = [
    poi.description || poi.category,
    poi.isOffRoute && poi.distanceFromRouteM !== undefined
      ? `Fuera de ruta a ${(poi.distanceFromRouteM / 1000).toFixed(1)} km del track`
      : 'En ruta',
  ];
  const fullDesc = descParts.join(' · ');

  const linksXml = (poi.links || [])
    .slice(0, 2)
    .map(
      (lnk) =>
        `\n    <link href="${escapeXml(lnk.url)}"><text>${escapeXml(lnk.label)}</text></link>`
    )
    .join('');

  return `  <wpt lat="${poi.lat.toFixed(6)}" lon="${poi.lon.toFixed(6)}">
    <name>${escapeXml(`${prefix}${poi.name}`)}</name>
    <cmt>${escapeXml(fullDesc)}</cmt>
    <desc>${escapeXml(fullDesc)}</desc>${linksXml}
    <sym>${poiSymbol(poi.category)}</sym>
    <type>${escapeXml(poi.isOffRoute ? `${poi.category}_5km` : poi.category)}</type>
  </wpt>`;
}

export interface GpxExportStats {
  onRouteCount: number;
  offRouteCount: number;
  totalWaypoints: number;
}

export function generateGpxXml(
  route: PlannedRoute,
  offRoutePois: PoiWaypoint[] = []
): { xml: string; stats: GpxExportStats } {
  const nowIso = new Date().toISOString();
  const waypointsXml: string[] = [];

  // Stage start / overnight / finish / escape waypoints
  route.stages.forEach((stage, idx) => {
    if (idx === 0) {
      waypointsXml.push(
        `  <wpt lat="${stage.startPoint.lat.toFixed(6)}" lon="${stage.startPoint.lon.toFixed(6)}">
    <name>${escapeXml(`Inicio: ${stage.startPoint.name}`)}</name>
    <cmt>${escapeXml('Salida de la travesía - Día 1')}</cmt>
    <desc>${escapeXml('Salida de la travesía - Día 1')}</desc>
    <sym>Flag, Green</sym>
    <type>Start</type>
  </wpt>`
      );
    }
    const endDesc =
      stage.overnightType === 'village'
        ? `Pueblo de pernocta (Noche ${stage.dayNumber})`
        : stage.overnightType === 'refuge'
        ? `Refugio / zona de pernocta (Noche ${stage.dayNumber})`
        : 'Meta final de la ruta';
    waypointsXml.push(
      `  <wpt lat="${stage.endPoint.lat.toFixed(6)}" lon="${stage.endPoint.lon.toFixed(6)}">
    <name>${escapeXml(`Fin Día ${stage.dayNumber}: ${stage.endPoint.name}`)}</name>
    <cmt>${escapeXml(endDesc)}</cmt>
    <desc>${escapeXml(endDesc)}</desc>
    <sym>${stage.overnightType === 'finish' ? 'Flag, Red' : 'Campground'}</sym>
    <type>${stage.overnightType === 'finish' ? 'Finish' : 'Overnight'}</type>
  </wpt>`
    );

    stage.escapePoints.forEach((esc) => {
      const linkXml = esc.links?.[0]
        ? `\n    <link href="${escapeXml(esc.links[0].url)}"><text>${escapeXml(esc.links[0].label)}</text></link>`
        : '';
      const escDesc = `${esc.accessNote} · Acceso: ${esc.nearestVillageOrRoad}`;
      waypointsXml.push(
        `  <wpt lat="${esc.lat.toFixed(6)}" lon="${esc.lon.toFixed(6)}">
    <name>${escapeXml(`[PLAN B · Día ${stage.dayNumber}] ${esc.name}`)}</name>
    <cmt>${escapeXml(escDesc)}</cmt>
    <desc>${escapeXml(escDesc)}</desc>${linkXml}
    <sym>Exit</sym>
    <type>Escape</type>
  </wpt>`
      );
    });
  });

  // On-route POIs
  route.pois.forEach((poi) => {
    waypointsXml.push(formatPoiWaypointXml(poi));
  });

  const onRouteCount = waypointsXml.length;

  // Off-route POIs within 5 km radius
  offRoutePois.forEach((poi) => {
    waypointsXml.push(formatPoiWaypointXml({ ...poi, isOffRoute: true }));
  });

  const offRouteCount = offRoutePois.length;

  // Tracks per stage
  const tracksXml = route.stages.map((stage) => {
    const variant = stage.activeMode === 'trail' ? stage.trailVariant : stage.roadVariant;
    const modeLabel = stage.activeMode === 'trail' ? 'Sendero' : 'Pista/Carretera';
    const trkpts = variant.points
      .map(
        (pt) =>
          `      <trkpt lat="${pt.lat.toFixed(6)}" lon="${pt.lon.toFixed(6)}"><ele>${pt.ele.toFixed(1)}</ele></trkpt>`
      )
      .join('\n');

    return `  <trk>
    <name>${escapeXml(`Día ${stage.dayNumber}: ${stage.title} (${modeLabel})`)}</name>
    <desc>${escapeXml(
      `${variant.distanceKm} km | +${variant.elevationGainM} m / -${variant.elevationLossM} m`
    )}</desc>
    <trkseg>
${trkpts}
    </trkseg>
  </trk>`;
  });

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="SendaPlan - Planificador Inteligente de Senderismo"
  xmlns="http://www.topografix.com/GPX/1/1"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xsi:schemaLocation="http://www.topografix.com/GPX/1/1 http://www.topografix.com/GPX/1/1/gpx.xsd">
  <metadata>
    <name>${escapeXml(route.name)}</name>
    <desc>${escapeXml(
      `Ruta planificada con SendaPlan (${route.stages.length} etapa/s, ${onRouteCount} waypoints en ruta + ${offRouteCount} waypoints en radio de 5 km)`
    )}</desc>
    <time>${nowIso}</time>
  </metadata>
${waypointsXml.join('\n')}
${tracksXml.join('\n')}
</gpx>
`;

  return {
    xml,
    stats: {
      onRouteCount,
      offRouteCount,
      totalWaypoints: onRouteCount + offRouteCount,
    },
  };
}

export function generateStageGpxXml(
  route: PlannedRoute,
  stageIndex: number,
  offRoutePois: PoiWaypoint[] = []
): { xml: string; stats: GpxExportStats } {
  const stage = route.stages[stageIndex];
  if (!stage) return generateGpxXml(route, offRoutePois);

  const nowIso = new Date().toISOString();
  const variant = stage.activeMode === 'trail' ? stage.trailVariant : stage.roadVariant;
  const modeLabel = stage.activeMode === 'trail' ? 'Sendero' : 'Pista/Carretera';
  const waypointsXml: string[] = [];

  waypointsXml.push(
    `  <wpt lat="${stage.startPoint.lat.toFixed(6)}" lon="${stage.startPoint.lon.toFixed(6)}">
    <name>${escapeXml(`Inicio Día ${stage.dayNumber}: ${stage.startPoint.name}`)}</name>
    <cmt>${escapeXml(`Salida de la Etapa ${stage.dayNumber}`)}</cmt>
    <desc>${escapeXml(`Salida de la Etapa ${stage.dayNumber}`)}</desc>
    <sym>Flag, Green</sym>
    <type>Start</type>
  </wpt>`
  );

  const endDesc =
    stage.overnightType === 'village'
      ? `Pueblo de pernocta (Noche ${stage.dayNumber})`
      : stage.overnightType === 'refuge'
      ? `Refugio / zona de pernocta (Noche ${stage.dayNumber})`
      : 'Meta final de la ruta';
  waypointsXml.push(
    `  <wpt lat="${stage.endPoint.lat.toFixed(6)}" lon="${stage.endPoint.lon.toFixed(6)}">
    <name>${escapeXml(`Fin Día ${stage.dayNumber}: ${stage.endPoint.name}`)}</name>
    <cmt>${escapeXml(endDesc)}</cmt>
    <desc>${escapeXml(endDesc)}</desc>
    <sym>${stage.overnightType === 'finish' ? 'Flag, Red' : 'Campground'}</sym>
    <type>${stage.overnightType === 'finish' ? 'Finish' : 'Overnight'}</type>
  </wpt>`
  );

  stage.escapePoints.forEach((esc) => {
    const linkXml = esc.links?.[0]
      ? `\n    <link href="${escapeXml(esc.links[0].url)}"><text>${escapeXml(esc.links[0].label)}</text></link>`
      : '';
    const escDesc = `${esc.accessNote} · Acceso: ${esc.nearestVillageOrRoad}`;
    waypointsXml.push(
      `  <wpt lat="${esc.lat.toFixed(6)}" lon="${esc.lon.toFixed(6)}">
    <name>${escapeXml(`[PLAN B · Día ${stage.dayNumber}] ${esc.name}`)}</name>
    <cmt>${escapeXml(escDesc)}</cmt>
    <desc>${escapeXml(escDesc)}</desc>${linkXml}
    <sym>Exit</sym>
    <type>Escape</type>
  </wpt>`
    );
  });

  // On-route POIs belonging to this stage or within 1.8 km
  const stagePois = route.pois.filter((poi) => {
    if (poi.stageIndex !== undefined) return poi.stageIndex === stageIndex;
    return variant.points.some((tp) => haversineKm(poi.lat, poi.lon, tp.lat, tp.lon) <= 1.8);
  });

  stagePois.forEach((poi) => {
    waypointsXml.push(formatPoiWaypointXml(poi));
  });

  const onRouteCount = waypointsXml.length;

  // Off-route POIs within 5 km of this stage
  offRoutePois.forEach((poi) => {
    waypointsXml.push(formatPoiWaypointXml({ ...poi, isOffRoute: true }));
  });

  const offRouteCount = offRoutePois.length;

  const trkpts = variant.points
    .map(
      (pt) =>
        `      <trkpt lat="${pt.lat.toFixed(6)}" lon="${pt.lon.toFixed(6)}"><ele>${pt.ele.toFixed(1)}</ele></trkpt>`
    )
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="SendaPlan - Planificador Inteligente de Senderismo"
  xmlns="http://www.topografix.com/GPX/1/1"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xsi:schemaLocation="http://www.topografix.com/GPX/1/1 http://www.topografix.com/GPX/1/1/gpx.xsd">
  <metadata>
    <name>${escapeXml(`Día ${stage.dayNumber} - ${stage.title} (${route.name})`)}</name>
    <desc>${escapeXml(
      `Etapa ${stage.dayNumber} (${modeLabel}): ${variant.distanceKm} km | +${variant.elevationGainM} m / -${variant.elevationLossM} m | ${onRouteCount} waypoints en ruta + ${offRouteCount} en radio de 5 km`
    )}</desc>
    <time>${nowIso}</time>
  </metadata>
${waypointsXml.join('\n')}
  <trk>
    <name>${escapeXml(`Día ${stage.dayNumber}: ${stage.title} (${modeLabel})`)}</name>
    <desc>${escapeXml(
      `${variant.distanceKm} km | +${variant.elevationGainM} m / -${variant.elevationLossM} m`
    )}</desc>
    <trkseg>
${trkpts}
    </trkseg>
  </trk>
</gpx>
`;

  return {
    xml,
    stats: {
      onRouteCount,
      offRouteCount,
      totalWaypoints: onRouteCount + offRouteCount,
    },
  };
}

function triggerGpxDownload(xml: string, filenameBase: string): void {
  const blob = new Blob([xml], { type: 'application/gpx+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug = filenameBase
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  a.href = url;
  a.download = `${slug || 'ruta-sendaplan'}.gpx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadGpxFile(
  route: PlannedRoute,
  offRoutePois: PoiWaypoint[] = []
): GpxExportStats {
  const { xml, stats } = generateGpxXml(route, offRoutePois);
  triggerGpxDownload(xml, `${route.name}-completo-con-waypoints-5km`);
  return stats;
}

export function downloadStageGpxFile(
  route: PlannedRoute,
  stageIndex: number,
  offRoutePois: PoiWaypoint[] = []
): GpxExportStats {
  const stage = route.stages[stageIndex];
  if (!stage) return { onRouteCount: 0, offRouteCount: 0, totalWaypoints: 0 };
  const { xml, stats } = generateStageGpxXml(route, stageIndex, offRoutePois);
  triggerGpxDownload(xml, `dia-${stage.dayNumber}-${stage.title}-waypoints-5km`);
  return stats;
}
