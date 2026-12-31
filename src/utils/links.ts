import type { ExternalLink, PoiCategory } from '../types/route';

export function buildGoogleMapsLink(name: string, lat: number, lon: number): string {
  const q = encodeURIComponent(`${name} ${lat.toFixed(5)},${lon.toFixed(5)}`);
  return `https://www.google.com/maps/search/?api=1&query=${q}`;
}

export function buildOsmLink(lat: number, lon: number, zoom = 16): string {
  return `https://www.openstreetmap.org/?mlat=${lat.toFixed(5)}&mlon=${lon.toFixed(5)}#map=${zoom}/${lat.toFixed(5)}/${lon.toFixed(5)}`;
}

export function buildWaymarkedTrailsLink(lat: number, lon: number, zoom = 13): string {
  return `https://hiking.waymarkedtrails.org/#?map=${zoom}.0/${lat.toFixed(4)}/${lon.toFixed(4)}`;
}

export function buildWikilocSearchLink(placeName: string): string {
  return `https://es.wikiloc.com/rutas/senderismo?q=${encodeURIComponent(placeName)}`;
}

export function buildWikiOrInfoLink(name: string): string {
  return `https://es.wikipedia.org/w/index.php?search=${encodeURIComponent(name)}`;
}

export function buildTicketsSearchLink(name: string): string {
  return `https://www.google.com/search?q=${encodeURIComponent(`${name} entradas precios horarios oficial`)}`;
}

export function buildWeatherLink(locationName: string, lat: number, lon: number): string {
  return `https://www.meteoblue.com/es/tiempo/semana/${lat.toFixed(3)}N${lon.toFixed(3)}E?q=${encodeURIComponent(locationName)}`;
}

export function buildTrailAlertsLink(placeName: string): string {
  return `https://www.google.com/search?q=${encodeURIComponent(`estado senderos avisos cierres ${placeName}`)}`;
}

export function buildPoiLinks(
  name: string,
  lat: number,
  lon: number,
  category: PoiCategory,
  extraUrl?: string
): ExternalLink[] {
  const links: ExternalLink[] = [
    { label: 'Google Maps', url: buildGoogleMapsLink(name, lat, lon), kind: 'maps' },
    { label: 'OpenStreetMap', url: buildOsmLink(lat, lon), kind: 'osm' },
  ];

  if (category === 'paid_attraction') {
    links.push({
      label: extraUrl ? 'Web oficial / Entradas' : 'Horarios y entradas',
      url: extraUrl || buildTicketsSearchLink(name),
      kind: 'tickets',
    });
  } else if (category === 'highlight' || category === 'viewpoint' || category === 'shelter') {
    links.push({
      label: extraUrl ? 'Más info' : 'Info / Fotos',
      url: extraUrl || buildWikiOrInfoLink(name),
      kind: 'wiki',
    });
  }

  return links;
}
