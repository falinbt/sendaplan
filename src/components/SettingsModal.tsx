import React, { useState } from 'react';
import { Check, ExternalLink, KeyRound, ShieldCheck, X } from 'lucide-react';
import type { AppSettings } from '../types/route';

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  onSave: (next: AppSettings) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  onSave,
  onClose,
}) => {
  const [apiKey, setApiKey] = useState(settings.orsApiKey);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({ orsApiKey: apiKey.trim() });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4.5 w-4.5 text-emerald-700" />
            <h2 className="font-display text-base font-bold text-slate-900">
              Ajustes de APIs de enrutado
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-800">
              API Key de OpenRouteService (opcional)
            </label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="Pega tu clave gratuita de openrouteservice.org"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
            />
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
              Con una clave gratuita de{' '}
              <a
                href="https://openrouteservice.org/dev/#/signup"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 font-semibold text-emerald-700 underline"
              >
                OpenRouteService
                <ExternalLink className="h-3 w-3" />
              </a>{' '}
              el trazado usará el perfil <code className="rounded bg-slate-100 px-1">foot-hiking</code>{' '}
              con elevación 3D exacta. Sin clave, la app sigue funcionando con OSRM, Open-Meteo y
              el motor demo de montaña.
            </p>
          </div>

          <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/70 p-3 text-[11px] text-emerald-950">
            <div className="mb-1 flex items-center gap-1.5 font-bold">
              <ShieldCheck className="h-4 w-4 text-emerald-700" />
              APIs gratuitas activas sin clave:
            </div>
            <ul className="list-disc space-y-0.5 pl-4 text-emerald-900/85">
              <li>Senderos reales de montaña (3D): BRouter (hiking-mountain / trekking)</li>
              <li>Alternativa a pie real: OpenStreetMap Foot (FOSSGIS)</li>
              <li>Mapas: OpenTopoMap y OpenStreetMap</li>
              <li>Búsqueda de pueblos: Nominatim (OSM)</li>
              <li>Waypoints (potables, no potables, 5 km): Overpass API</li>
              <li>Previsión meteorológica y elevación: Open-Meteo</li>
            </ul>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            {apiKey && (
              <button
                type="button"
                onClick={() => setApiKey('')}
                className="mr-auto text-xs font-semibold text-rose-600 hover:underline"
              >
                Borrar clave
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
            >
              <Check className="h-3.5 w-3.5" />
              Guardar ajustes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
