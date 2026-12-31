import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BedDouble,
  BookmarkCheck,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  CloudRain,
  Download,
  ExternalLink,
  Footprints,
  Loader2,
  MapPin,
  Pencil,
  Printer,
  Route as RouteIcon,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Trees,
  Wind,
  X,
} from 'lucide-react';
import type { PlannedRoute, RouteMode, Stage } from '../types/route';
import { buildAccommodationUrl, formatDuration, getSeasonInfo } from '../utils/geo';
import { buildGoogleMapsLink, buildOsmLink, buildWeatherLink } from '../utils/links';
import { POI_CATEGORIES } from '../utils/poiMeta';

interface StageListProps {
  route: PlannedRoute;
  selectedStageIndex: number | null;
  onSelectStage: (index: number | null) => void;
  onToggleStageMode: (stageId: string, mode: RouteMode) => void;
  onExportGpx: () => void;
  onExportStageGpx: (stageIndex: number) => void;
  exportingGpx: boolean;
  onOpenOfflineSummary: () => void;
  onSaveRoute: () => void;
  onRenameRoute: (newName: string) => void;
  isSaved: boolean;
}

function weatherEmoji(code: number): string {
  if (code === 0) return '☀️';
  if (code <= 2) return '⛅';
  if (code === 3) return '☁️';
  if (code === 45 || code === 48) return '🌫️';
  if (code >= 51 && code <= 67) return '🌧️';
  if (code >= 71 && code <= 77) return '❄️';
  if (code >= 80 && code <= 82) return '🌦️';
  if (code >= 95) return '⛈️';
  return '🌤️';
}

export const StageList: React.FC<StageListProps> = ({
  route,
  selectedStageIndex,
  onSelectStage,
  onToggleStageMode,
  onExportGpx,
  onExportStageGpx,
  exportingGpx,
  onOpenOfflineSummary,
  onSaveRoute,
  onRenameRoute,
  isSaved,
}) => {
  const [poisExpanded, setPoisExpanded] = useState(true);
  const [isEditingName, setIsEditingName] = useState(false);
  const [draftName, setDraftName] = useState(route.name);

  const startEditingName = () => {
    setDraftName(route.name);
    setIsEditingName(true);
  };

  const commitName = () => {
    const trimmed = draftName.trim();
    if (trimmed && trimmed !== route.name) {
      onRenameRoute(trimmed);
    }
    setIsEditingName(false);
  };

  const totals = route.stages.reduce(
    (acc, st) => {
      const v = st.activeMode === 'trail' ? st.trailVariant : st.roadVariant;
      acc.km += v.distanceKm;
      acc.gain += v.elevationGainM;
      acc.loss += v.elevationLossM;
      acc.mins += v.estimatedMinutes;
      return acc;
    },
    { km: 0, gain: 0, loss: 0, mins: 0 }
  );

  const seasonInfo = getSeasonInfo(route.input.season);
  const tv = route.trailVerification;

  return (
    <div className="space-y-4">
      {/* Route Summary Header Card */}
      <div className="rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-900 via-emerald-800 to-slate-900 p-4 text-white shadow-md">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="mb-1 flex flex-wrap items-center gap-1.5">
              <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-100">
                {route.stages.length} {route.stages.length === 1 ? 'etapa' : 'etapas'} ·{' '}
                {route.input.nights} {route.input.nights === 1 ? 'noche' : 'noches'}
              </span>
              {route.createdWith === 'ai' && (
                <span className="rounded-full bg-amber-400/25 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                  ✨ Creada con Asistente IA
                </span>
              )}
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  route.dataMode === 'live'
                    ? 'bg-emerald-400/25 text-emerald-200'
                    : route.dataMode === 'hybrid'
                    ? 'bg-sky-400/25 text-sky-200'
                    : 'bg-white/15 text-emerald-100'
                }`}
              >
                {route.dataMode === 'live'
                  ? 'Senderos reales OSM'
                  : route.dataMode === 'hybrid'
                  ? 'Senderos OSM (híbrido)'
                  : 'Ejemplo OSM real'}
              </span>
            </div>
            {isEditingName ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  commitName();
                }}
                className="mt-1 flex items-center gap-1.5"
              >
                <input
                  type="text"
                  autoFocus
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setIsEditingName(false);
                  }}
                  maxLength={90}
                  aria-label="Nombre de la ruta"
                  className="min-w-0 flex-1 rounded-lg border border-emerald-300/60 bg-white/15 px-2.5 py-1 text-sm font-bold text-white placeholder:text-emerald-200/70 focus:border-white focus:bg-white/20 focus:outline-none"
                />
                <button
                  type="submit"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500 text-white hover:bg-emerald-400"
                  title="Guardar nombre"
                  aria-label="Guardar nombre"
                >
                  <Check className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingName(false)}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/15 text-emerald-100 hover:bg-white/25"
                  title="Cancelar"
                  aria-label="Cancelar edición"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </form>
            ) : (
              <div className="mt-0.5 flex items-start gap-1.5">
                <h2
                  onClick={startEditingName}
                  title="Pulsa para cambiar el nombre de la ruta"
                  className="font-display cursor-pointer text-base font-bold leading-snug decoration-emerald-300/60 hover:underline"
                >
                  {route.name}
                </h2>
                <button
                  type="button"
                  onClick={startEditingName}
                  className="mt-0.5 shrink-0 rounded-md p-1 text-emerald-200 transition hover:bg-white/15 hover:text-white"
                  title="Cambiar nombre de la ruta"
                  aria-label="Cambiar nombre de la ruta"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Totals Grid */}
        <div className="mt-3 grid grid-cols-4 gap-2 rounded-xl bg-white/10 p-2.5 text-center backdrop-blur-xs">
          <div>
            <div className="text-[10px] text-emerald-200">Distancia</div>
            <div className="text-sm font-bold">{totals.km.toFixed(1)} km</div>
          </div>
          <div>
            <div className="text-[10px] text-emerald-200">Desnivel +</div>
            <div className="text-sm font-bold text-emerald-300">+{totals.gain} m</div>
          </div>
          <div>
            <div className="text-[10px] text-emerald-200">Desnivel -</div>
            <div className="text-sm font-bold text-amber-300">-{totals.loss} m</div>
          </div>
          <div>
            <div className="text-[10px] text-emerald-200">Tiempo est.</div>
            <div className="text-sm font-bold">{formatDuration(totals.mins)}</div>
          </div>
        </div>

        {/* Export & Utility Actions */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          <button
            type="button"
            disabled={exportingGpx}
            onClick={onExportGpx}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-bold text-emerald-900 shadow-xs transition hover:bg-emerald-50 disabled:opacity-65"
          >
            {exportingGpx ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            {exportingGpx
              ? 'Añadiendo waypoints 5 km...'
              : route.stages.length > 1
              ? 'GPX Completo'
              : 'Exportar GPX'}
          </button>
          <button
            type="button"
            onClick={onOpenOfflineSummary}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/25"
            title="Vista imprimible / resumen offline"
          >
            <Printer className="h-3.5 w-3.5" />
            Offline / Imprimir
          </button>
          <button
            type="button"
            onClick={onSaveRoute}
            className={`inline-flex items-center justify-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold transition ${
              isSaved
                ? 'bg-emerald-500/30 text-emerald-100'
                : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
            }`}
            title="Guardar en este navegador (localStorage)"
          >
            <BookmarkCheck className="h-3.5 w-3.5" />
            {isSaved ? 'Guardada' : 'Guardar'}
          </button>
        </div>

        {/* Per-day GPX quick download strip + 5 km waypoints info */}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5 border-t border-white/10 pt-2">
          {route.stages.length > 1 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-semibold text-emerald-200">GPX por separado:</span>
              {route.stages.map((st, idx) => (
                <button
                  key={st.id}
                  type="button"
                  disabled={exportingGpx}
                  onClick={() => onExportStageGpx(idx)}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2 py-1 text-[10px] font-bold text-white transition hover:bg-white/25 disabled:opacity-50"
                  title={`Descargar solo el archivo GPX del Día ${st.dayNumber} (con waypoints en ruta y radio de 5 km)`}
                >
                  <Download className="h-2.5 w-2.5" />
                  Día {st.dayNumber}
                </button>
              ))}
            </div>
          ) : (
            <span className="text-[10px] text-emerald-200/90">
              Incluye waypoints en ruta + fuera de ruta (radio 5 km)
            </span>
          )}
          {route.stages.length > 1 && (
            <span className="text-[10px] text-emerald-200/80">
              + waypoints radio 5 km
            </span>
          )}
        </div>
      </div>

      {/* Trail Verification Card (with links to OSM / Waymarked Trails / Wikiloc / Alerts) */}
      {tv && (
        <div
          className={`rounded-xl border p-3 text-xs ${
            tv.status === 'verified'
              ? 'border-emerald-200 bg-emerald-50/75 text-emerald-950'
              : 'border-amber-200 bg-amber-50/75 text-amber-950'
          }`}
        >
          <div className="flex items-start gap-2">
            <ShieldCheck
              className={`mt-0.5 h-4 w-4 shrink-0 ${
                tv.status === 'verified' ? 'text-emerald-700' : 'text-amber-600'
              }`}
            />
            <div className="min-w-0 flex-1">
              <div className="font-bold">
                {tv.status === 'verified'
                  ? 'Estado de senderos verificado (OSM)'
                  : 'Comprueba el estado actual de los senderos'}
              </div>
              <p className="mt-0.5 text-[11px] leading-snug opacity-90">{tv.summary}</p>
              {tv.officialTrailsFound.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {tv.officialTrailsFound.map((t) => (
                    <a
                      key={t.name}
                      href={t.osmUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-100"
                    >
                      {t.ref || t.name}
                      <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  ))}
                </div>
              )}
              <div className="mt-2 flex flex-wrap gap-1.5">
                {tv.verificationLinks.map((lnk) => (
                  <a
                    key={lnk.label}
                    href={lnk.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-[10px] font-semibold text-slate-700 ring-1 ring-slate-200 hover:text-emerald-700"
                  >
                    {lnk.label}
                    <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Season Alerts */}
      <div className="rounded-xl border border-amber-200 bg-amber-50/75 p-3">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-950">
            <Sun className="h-3.5 w-3.5 text-amber-600" />
            Recomendaciones de {seasonInfo.label}
          </span>
          <span className="text-[10px] font-semibold text-amber-800">
            {seasonInfo.daylightHours}
          </span>
        </div>
        <ul className="space-y-1 text-[11px] leading-relaxed text-amber-900/90">
          {route.seasonAlerts.map((alert, idx) => (
            <li key={idx} className="flex items-start gap-1.5">
              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-amber-600" />
              <span>{alert}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Stage Filter Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold tracking-wider text-slate-500 uppercase">
          Itinerario por etapas
        </h3>
        {selectedStageIndex !== null && (
          <button
            type="button"
            onClick={() => onSelectStage(null)}
            className="text-xs font-semibold text-emerald-700 hover:underline"
          >
            Mostrar todas las etapas
          </button>
        )}
      </div>

      {/* Stage Cards */}
      <div className="space-y-3">
        {route.stages.map((stage, idx) => (
          <StageCard
            key={stage.id}
            stage={stage}
            isSelected={selectedStageIndex === idx}
            onSelect={() => onSelectStage(selectedStageIndex === idx ? null : idx)}
            onToggleMode={(mode) => onToggleStageMode(stage.id, mode)}
            onDownloadStageGpx={() => onExportStageGpx(idx)}
            exportingGpx={exportingGpx}
          />
        ))}
      </div>

      {/* Rich POI Directory with Potable vs Non-Potable, Paid Sites, Highlights & Links to Everything */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <button
          type="button"
          onClick={() => setPoisExpanded((v) => !v)}
          className="flex w-full items-center justify-between bg-slate-50 px-3.5 py-2.5 text-left"
        >
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
            <MapPin className="h-3.5 w-3.5 text-emerald-700" />
            Puntos de interés y fuentes ({route.pois.length})
          </div>
          {poisExpanded ? (
            <ChevronUp className="h-4 w-4 text-slate-500" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-500" />
          )}
        </button>

        {poisExpanded && (
          <div className="divide-y divide-slate-100">
            {route.pois.map((poi) => {
              const meta = POI_CATEGORIES[poi.category];
              const links = poi.links || [
                { label: 'Google Maps', url: buildGoogleMapsLink(poi.name, poi.lat, poi.lon) },
                { label: 'OSM', url: buildOsmLink(poi.lat, poi.lon) },
              ];
              return (
                <div key={poi.id} className="p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      <span className="mt-0.5 text-sm leading-none">{meta.emoji}</span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-bold text-slate-900">{poi.name}</span>
                          {poi.category === 'water_potable' && (
                            <span className="rounded-full bg-sky-100 px-1.5 py-0.2 text-[9px] font-bold text-sky-800">
                              POTABLE
                            </span>
                          )}
                          {poi.category === 'water_non_potable' && (
                            <span className="rounded-full bg-amber-100 px-1.5 py-0.2 text-[9px] font-bold text-amber-900">
                              NO POTABLE
                            </span>
                          )}
                          {poi.category === 'paid_attraction' && (
                            <span className="rounded-full bg-purple-100 px-1.5 py-0.2 text-[9px] font-bold text-purple-800">
                              DE PAGO {poi.estimatedPrice ? `· ${poi.estimatedPrice}` : ''}
                            </span>
                          )}
                        </div>
                        {poi.description && (
                          <p className="mt-0.5 text-[11px] leading-snug text-slate-600">
                            {poi.description}
                          </p>
                        )}
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {links.map((lnk) => (
                            <a
                              key={lnk.label}
                              href={lnk.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 hover:border-emerald-300 hover:bg-emerald-50"
                            >
                              {lnk.label}
                              <ExternalLink className="h-2.5 w-2.5" />
                            </a>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

interface StageCardProps {
  stage: Stage;
  isSelected: boolean;
  onSelect: () => void;
  onToggleMode: (mode: RouteMode) => void;
  onDownloadStageGpx: () => void;
  exportingGpx: boolean;
}

const StageCard: React.FC<StageCardProps> = ({
  stage,
  isSelected,
  onSelect,
  onToggleMode,
  onDownloadStageGpx,
  exportingGpx,
}) => {
  const active = stage.activeMode === 'trail' ? stage.trailVariant : stage.roadVariant;
  const accomUrl = buildAccommodationUrl(stage.endPoint.name, stage.endPoint.lat, stage.endPoint.lon);
  const endMapsUrl = buildGoogleMapsLink(stage.endPoint.name, stage.endPoint.lat, stage.endPoint.lon);
  const weatherUrl = buildWeatherLink(stage.endPoint.name, stage.endPoint.lat, stage.endPoint.lon);

  return (
    <div
      className={`overflow-hidden rounded-2xl border bg-white transition-all ${
        isSelected
          ? 'border-emerald-600 shadow-md ring-2 ring-emerald-600/15'
          : 'border-slate-200 shadow-xs hover:border-slate-300'
      }`}
    >
      <div className="h-1.5 w-full" style={{ backgroundColor: stage.color }} />

      <div className="p-3.5">
        <div
          role="button"
          tabIndex={0}
          onClick={onSelect}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') onSelect();
          }}
          className="cursor-pointer"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className="inline-flex h-6 shrink-0 items-center whitespace-nowrap rounded-lg px-2 text-xs font-bold text-white"
                style={{ backgroundColor: stage.color }}
              >
                Día {stage.dayNumber}
              </span>
              <h4 className="text-sm font-bold leading-tight text-slate-900">{stage.title}</h4>
            </div>
            <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
              MIDE {active.mideEffort}/5
            </span>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <span className="font-bold text-slate-900">{active.distanceKm} km</span>
            <span className="inline-flex items-center gap-0.5 font-semibold text-emerald-700">
              <ArrowUpRight className="h-3.5 w-3.5" />+{active.elevationGainM} m
            </span>
            <span className="inline-flex items-center gap-0.5 font-semibold text-amber-700">
              <ArrowDownRight className="h-3.5 w-3.5" />-{active.elevationLossM} m
            </span>
            <span className="inline-flex items-center gap-1 font-medium text-slate-600">
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              {formatDuration(active.estimatedMinutes)}
            </span>
          </div>
        </div>

        {/* Stage notes (including chosen detour or paid-site decision) */}
        {stage.notes.length > 0 && (
          <ul className="mt-2 space-y-1 text-[11px] text-slate-600">
            {stage.notes.map((n, i) => (
              <li key={i} className="leading-snug">
                {n}
              </li>
            ))}
          </ul>
        )}

        {/* Trail vs Road Toggle */}
        <div className="mt-3 rounded-xl bg-slate-50 p-1.5">
          <div className="grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={() => onToggleMode('trail')}
              className={`flex flex-col items-start rounded-lg px-2.5 py-1.5 text-left transition ${
                stage.activeMode === 'trail'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-white'
              }`}
            >
              <span className="inline-flex items-center gap-1 text-[11px] font-bold">
                <Trees className="h-3 w-3" />
                Sendero
              </span>
              <span
                className={`text-[10px] ${
                  stage.activeMode === 'trail' ? 'text-emerald-100' : 'text-slate-400'
                }`}
              >
                {stage.trailVariant.distanceKm} km · +{stage.trailVariant.elevationGainM} m
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleMode('road')}
              className={`flex flex-col items-start rounded-lg px-2.5 py-1.5 text-left transition ${
                stage.activeMode === 'road'
                  ? 'bg-slate-800 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-white'
              }`}
            >
              <span className="inline-flex items-center gap-1 text-[11px] font-bold">
                <RouteIcon className="h-3 w-3" />
                Pista / Carretera
              </span>
              <span
                className={`text-[10px] ${
                  stage.activeMode === 'road' ? 'text-slate-300' : 'text-slate-400'
                }`}
              >
                {stage.roadVariant.distanceKm} km · +{stage.roadVariant.elevationGainM} m
              </span>
            </button>
          </div>
          <div className="mt-1 flex items-center gap-1 px-1 text-[10px] text-slate-500">
            <Footprints className="h-3 w-3 shrink-0 text-slate-400" />
            <span className="truncate">{active.surfaceSummary}</span>
          </div>
        </div>

        {/* Weather Forecast with external forecast link */}
        {stage.weatherEnd && (
          <a
            href={weatherUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-sky-100 bg-sky-50/60 px-3 py-2 text-xs transition hover:border-sky-300 hover:bg-sky-50"
            title="Ver previsión ampliada en Meteoblue"
          >
            <div className="flex min-w-0 items-center gap-2">
              <span className="text-lg leading-none">{weatherEmoji(stage.weatherEnd.weatherCode)}</span>
              <div className="min-w-0">
                <div className="flex items-center gap-1 truncate font-semibold text-slate-800">
                  <span className="truncate">{stage.weatherEnd.locationName}</span>
                  <span className="font-normal text-slate-500">({stage.weatherEnd.dateLabel})</span>
                  <ExternalLink className="h-3 w-3 shrink-0 text-sky-600" />
                </div>
                <div className="text-[11px] text-slate-600">
                  {stage.weatherEnd.conditionLabel}
                  {stage.weatherEnd.isLive ? ' · Open-Meteo' : ' · Est. estacional'}
                </div>
              </div>
            </div>
            <div className="shrink-0 text-right">
              <div className="font-bold text-slate-900">
                {stage.weatherEnd.tempMin}° / {stage.weatherEnd.tempMax}°C
              </div>
              <div className="flex items-center justify-end gap-2 text-[10px] text-slate-600">
                <span className="inline-flex items-center gap-0.5">
                  <CloudRain className="h-3 w-3 text-sky-600" />
                  {stage.weatherEnd.precipitationProb}%
                </span>
                <span className="inline-flex items-center gap-0.5">
                  <Wind className="h-3 w-3 text-slate-500" />
                  {stage.weatherEnd.windMaxKmh} km/h
                </span>
              </div>
            </div>
          </a>
        )}

        {/* Escape Points / Plan B with Google Maps links */}
        {stage.escapePoints.length > 0 && (
          <div className="mt-2.5 rounded-xl border border-orange-200/80 bg-orange-50/60 p-2.5">
            <div className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-orange-900">
              <ShieldAlert className="h-3.5 w-3.5 text-orange-600" />
              Puntos de escape / Plan B ({stage.escapePoints.length})
            </div>
            <ul className="space-y-1.5 text-[11px] text-orange-950/90">
              {stage.escapePoints.map((esc) => (
                <li key={esc.id} className="leading-snug">
                  <div>
                    <strong className="font-semibold">{esc.name}:</strong> {esc.nearestVillageOrRoad}
                  </div>
                  <div className="mt-0.5 flex flex-wrap gap-1.5">
                    {(
                      esc.links || [
                        { label: 'Ver escape en Maps', url: buildGoogleMapsLink(esc.name, esc.lat, esc.lon) },
                      ]
                    ).map((lnk) => (
                      <a
                        key={lnk.label}
                        href={lnk.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 text-[10px] font-bold text-orange-800 underline hover:text-orange-950"
                      >
                        {lnk.label}
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Destination Links + Stage GPX + Accommodation Quick Button */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
          <div className="flex items-center gap-2 text-[11px] text-slate-600">
            <a
              href={endMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-slate-800 hover:text-emerald-700 hover:underline"
            >
              {stage.overnightType === 'refuge'
                ? '⛺'
                : stage.overnightType === 'finish'
                ? '🏁'
                : '🏡'}{' '}
              {stage.endPoint.name}
              <ExternalLink className="h-3 w-3 text-slate-400" />
            </a>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={exportingGpx}
              onClick={onDownloadStageGpx}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 disabled:opacity-50"
              title={`Descargar archivo GPX solo del Día ${stage.dayNumber} con waypoints en ruta y radio de 5 km`}
            >
              <Download className="h-3 w-3" />
              GPX Día {stage.dayNumber}
            </button>
            {stage.overnightType !== 'finish' && (
              <a
                href={accomUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-800 transition hover:bg-emerald-600 hover:text-white"
              >
                <BedDouble className="h-3.5 w-3.5" />
                Alojamiento
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
