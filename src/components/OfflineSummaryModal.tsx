import React from 'react';
import { Download, ExternalLink, PhoneCall, Printer, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import type { PlannedRoute } from '../types/route';
import { formatDuration, getSeasonInfo } from '../utils/geo';
import { POI_CATEGORIES } from '../utils/poiMeta';

interface OfflineSummaryModalProps {
  open: boolean;
  route: PlannedRoute | null;
  onClose: () => void;
  onExportGpx: () => void;
  onExportStageGpx: (stageIndex: number) => void;
}

export const OfflineSummaryModal: React.FC<OfflineSummaryModalProps> = ({
  open,
  route,
  onClose,
  onExportGpx,
  onExportStageGpx,
}) => {
  if (!open || !route) return null;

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

  return (
    <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-slate-950/65 p-3 backdrop-blur-xs sm:p-6">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="no-print flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Ficha Resumen Offline / Para Imprimir
            </h2>
            <p className="text-xs text-slate-500">
              Lleva esta hoja en PDF o impresa en la mochila como respaldo sin cobertura
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onExportGpx}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <Download className="h-3.5 w-3.5" />
              GPX Completo
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-800"
            >
              <Printer className="h-3.5 w-3.5" />
              Imprimir / Guardar PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar resumen offline"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="custom-scroll flex-1 space-y-5 overflow-y-auto p-6 text-slate-900">
          <div className="border-b-2 border-emerald-800 pb-4">
            <div className="text-xs font-bold tracking-wider text-emerald-700 uppercase">
              SendaPlan · Ficha de Travesía
            </div>
            <h1 className="font-display mt-1 text-2xl font-extrabold text-slate-900">
              {route.name}
            </h1>
            <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-600">
              <span>
                <strong>Duración:</strong> {route.stages.length} día(s) / {route.input.nights}{' '}
                noche(s)
              </span>
              <span>
                <strong>Total:</strong> {totals.km.toFixed(1)} km · +{totals.gain} m / -{totals.loss}{' '}
                m · {formatDuration(totals.mins)}
              </span>
              <span>
                <strong>Época:</strong> {seasonInfo.label} · {seasonInfo.daylightHours}
              </span>
            </div>
          </div>

          {/* Trail Verification Summary */}
          {route.trailVerification && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs">
              <div className="flex items-center gap-1.5 font-bold text-emerald-950">
                <ShieldCheck className="h-4 w-4 text-emerald-700" />
                Verificación de senderos
              </div>
              <p className="mt-0.5 text-emerald-900">{route.trailVerification.summary}</p>
            </div>
          )}

          {/* Stages Table */}
          <div>
            <h3 className="mb-2 text-sm font-bold text-slate-900">1. Desglose de Etapas</h3>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-[11px] text-slate-600 uppercase">
                  <tr>
                    <th className="px-3 py-2">Etapa</th>
                    <th className="px-3 py-2">Recorrido y Modo</th>
                    <th className="px-3 py-2">Distancia</th>
                    <th className="px-3 py-2">Desnivel</th>
                    <th className="px-3 py-2">Tiempo est.</th>
                    <th className="px-3 py-2">Meteo fin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {route.stages.map((st, idx) => {
                    const v = st.activeMode === 'trail' ? st.trailVariant : st.roadVariant;
                    return (
                      <tr key={st.id}>
                        <td className="px-3 py-2 font-bold">
                          <div>Día {st.dayNumber}</div>
                          <button
                            type="button"
                            onClick={() => onExportStageGpx(idx)}
                            className="no-print mt-1 inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 hover:bg-emerald-100"
                          >
                            <Download className="h-2.5 w-2.5" />
                            GPX
                          </button>
                        </td>
                        <td className="px-3 py-2">
                          <div className="font-semibold">{st.title}</div>
                          <div className="text-[11px] text-slate-500">
                            {st.activeMode === 'trail' ? 'Sendero' : 'Pista / Carretera'} · Fin:{' '}
                            {st.endPoint.lat.toFixed(4)}, {st.endPoint.lon.toFixed(4)}
                          </div>
                        </td>
                        <td className="px-3 py-2 font-semibold">{v.distanceKm} km</td>
                        <td className="px-3 py-2">
                          +{v.elevationGainM} / -{v.elevationLossM} m
                        </td>
                        <td className="px-3 py-2">{formatDuration(v.estimatedMinutes)}</td>
                        <td className="px-3 py-2">
                          {st.weatherEnd
                            ? `${st.weatherEnd.tempMin}°/${st.weatherEnd.tempMax}°C · ${
                                st.weatherEnd.weatherCode >= 71 && st.weatherEnd.weatherCode <= 77
                                  ? 'nieve'
                                  : 'precip.'
                              } ${st.weatherEnd.precipitationProb}%`
                            : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Escape Points */}
          <div>
            <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <ShieldAlert className="h-4 w-4 text-orange-600" />
              2. Puntos de Escape / Plan B
            </h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {route.stages.flatMap((st) =>
                st.escapePoints.map((esc) => (
                  <div
                    key={esc.id}
                    className="rounded-xl border border-orange-200 bg-orange-50/50 p-2.5 text-xs"
                  >
                    <div className="font-bold text-orange-950">
                      Día {st.dayNumber} · {esc.name}
                    </div>
                    <div className="mt-0.5 text-slate-700">{esc.accessNote}</div>
                    <div className="mt-1 text-[11px] font-semibold text-orange-900">
                      Acceso: {esc.nearestVillageOrRoad} ({esc.lat.toFixed(4)},{' '}
                      {esc.lon.toFixed(4)})
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* POIs with Potable / Non-Potable / Paid distinction and links */}
          <div>
            <h3 className="mb-2 text-sm font-bold text-slate-900">
              3. Fuentes (Potables / No potables), Sitios Top y Servicios
            </h3>
            <div className="grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-2">
              {route.pois.slice(0, 18).map((poi) => (
                <div
                  key={poi.id}
                  className="flex items-start gap-2 rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-2"
                >
                  <span>{POI_CATEGORIES[poi.category].emoji}</span>
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-800">{poi.name}</div>
                    <div className="text-[10px] text-slate-500">
                      {poi.lat.toFixed(4)}, {poi.lon.toFixed(4)}
                      {poi.description ? ` · ${poi.description}` : ''}
                    </div>
                    {poi.links && poi.links[0] && (
                      <a
                        href={poi.links[0].url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-0.5 inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-700 underline"
                      >
                        Abrir enlace ({poi.links[0].label})
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-950">
            <PhoneCall className="h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <strong>Emergencias en montaña: 112</strong> (funciona incluso sin cobertura de tu
              operador si existe señal de otra red). Comunica tu ruta prevista a alguien de
              confianza antes de salir.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
