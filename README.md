# SendaPlan — Planificador Inteligente de Senderismo y Travesías

Aplicación web responsiva en español para planificar rutas y travesías de senderismo de uno o varios días con:

- **Dos modos de creación:** Asistente IA fácil (4 preguntas rápidas) o Modo manual completo.
- **Mapas interactivos (Leaflet):** selector entre **OpenTopoMap** (curvas de nivel y senderos) y **OpenStreetMap**.
- **Verificación de senderos (OSM / Overpass):** comprobación de senderos abiertos y enlaces directos a Waymarked Trails, Wikiloc y avisos.
- **Decisiones inteligentes antes de trazar:** desvíos por puntos de interés top (+ pocos km), aviso de sitios de pago vs. rodeo gratuito, comparativa Sendero vs. Pista/Carretera y ajuste de pernoctas en pueblo o refugio.
- **Waypoints diferenciados y con enlaces:** fuentes potables vs. no potables, sitios destacados, sitios de pago, miradores, refugios, tiendas, farmacias y puntos de escape (Plan B).
- **Perfil de desnivel interactivo (Recharts):** sincronizado en vivo con el mapa y cálculo realista Naismith/MIDE.
- **Previsión del tiempo (Open-Meteo)** por etapa y búsqueda rápida de alojamientos.
- **Exportación GPX 1.1:** descarga del GPX completo o por días sueltos (`Día 1`, `Día 2`...) incluyendo waypoints en ruta + waypoints fuera de ruta en un radio de 5 km.
- **Utilidades:** vista resumen offline/imprimible, checklist de equipo adaptable, renombrado y guardado local en `localStorage`.

## Desarrollo local

```bash
npm install
npm run dev
```

## Compilación para producción

```bash
npm run build
```

## API Key opcional (OpenRouteService)

Todas las funciones base utilizan APIs gratuitas sin clave (OpenStreetMap, OpenTopoMap, Nominatim, OSRM, Overpass API y Open-Meteo). Opcionalmente puedes añadir una clave gratuita de [OpenRouteService](https://openrouteservice.org/dev/#/signup) desde el botón **Ajustes API** dentro de la aplicación para activar el trazado real `foot-hiking` con elevación 3D.
