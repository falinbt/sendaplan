import React from 'react';
import {
  Compass,
  Footprints,
  Loader2,
  Minus,
  Moon,
  Plus,
  Repeat,
  Sparkles,
  Sun,
  Trees,
  Route as RouteIcon,
} from 'lucide-react';
import type { RouteFormInput, Season, TerrainPreference } from '../types/route';
import { QUICK_PRESETS } from '../data/presets';
import { getSeasonInfo } from '../utils/geo';
import { LocationInput } from './LocationInput';

interface RouteFormProps {
  value: RouteFormInput;
  onChange: (next: RouteFormInput) => void;
  onAnalyze: () => void;
  analyzing: boolean;
  pickMode: 'start' | 'end' | null;
  onSetPickMode: (mode: 'start' | 'end' | null) => void;
}

const TERRAIN_OPTIONS: Array<{
  id: TerrainPreference;
  label: string;
  desc: string;
  icon: React.ReactNode;
}> = [
  {
    id: 'trails',
    label: 'Preferiblemente senderos',
    desc: 'Prioriza sendas, GR/PR y caminos de montaña',
    icon: <Trees className="h-4 w-4" />,
  },
  {
    id: 'balanced',
    label: 'Equilibrado',
    desc: 'Mezcla senderos bonitos con pistas cómodas',
    icon: <Footprints className="h-4 w-4" />,
  },
  {
    id: 'easy',
    label: 'Más cómodo / pista y carretera',
    desc: 'Firme regular y menor desnivel técnico',
    icon: <RouteIcon className="h-4 w-4" />,
  },
];

const SEASON_OPTIONS: Array<{ id: Season; label: string; emoji: string }> = [
  { id: 'spring', label: 'Primavera', emoji: '🌱' },
  { id: 'summer', label: 'Verano', emoji: '☀️' },
  { id: 'autumn', label: 'Otoño', emoji: '🍂' },
  { id: 'winter', label: 'Invierno', emoji: '❄️' },
];

export const RouteForm: React.FC<RouteFormProps> = ({
  value,
  onChange,
  onAnalyze,
  analyzing,
  pickMode,
  onSetPickMode,
}) => {
  const days = value.nights + 1;
  const computedTotal =
    value.kmMode === 'total' ? value.targetKm : value.targetKm * days;
  const computedPerDay =
    value.kmMode === 'per_day'
      ? value.targetKm
      : Number((value.targetKm / days).toFixed(1));
  const seasonInfo = getSeasonInfo(value.season);

  const canSubmit = Boolean(value.start && (value.isCircular || value.end));

  return (
    <div className="space-y-4">
      {/* Quick Presets */}
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
            Ejemplos rápidos para probar
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {QUICK_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onChange({ ...preset.input })}
              className="rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 py-2 text-left transition hover:border-emerald-400 hover:bg-emerald-50/60"
            >
              <div className="truncate text-xs font-semibold text-slate-800">
                {preset.label}
              </div>
              <div className="truncate text-[10px] text-slate-500">{preset.region}</div>
            </button>
          ))}
        </div>
      </div>

      <div className="h-px bg-slate-100" />

      {/* Start & End locations */}
      <div className="space-y-3">
        <LocationInput
          label="1. Inicio de la ruta (pueblo, coordenadas o mapa)"
          placeholder="Ej. Cercedilla o 40.741, -4.056"
          value={value.start}
          onChange={(pt) =>
            onChange({
              ...value,
              start: pt,
              end: value.isCircular ? pt : value.end,
            })
          }
          onActivateMapPick={() => onSetPickMode(pickMode === 'start' ? null : 'start')}
          isPickingOnMap={pickMode === 'start'}
          accentColor="emerald"
        />

        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">2. Fin de la ruta</span>
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...value,
                  isCircular: !value.isCircular,
                  end: !value.isCircular ? value.start : value.end,
                })
              }
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition ${
                value.isCircular
                  ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-400 hover:text-emerald-700'
              }`}
            >
              <Repeat className="h-3 w-3" />
              Ruta circular (mismo punto)
            </button>
          </div>

          <LocationInput
            label=""
            placeholder={
              value.isCircular
                ? 'Mismo punto que el inicio'
                : 'Ej. Rascafría, Caín o coordenadas'
            }
            value={value.isCircular ? value.start : value.end}
            disabled={value.isCircular}
            onChange={(pt) => onChange({ ...value, end: pt })}
            onActivateMapPick={() => onSetPickMode(pickMode === 'end' ? null : 'end')}
            isPickingOnMap={pickMode === 'end'}
            accentColor="amber"
          />
        </div>
      </div>

      {/* Nights & Target Distance */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <Moon className="h-3.5 w-3.5 text-emerald-700" />
            Noches fuera
          </label>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onChange({ ...value, nights: Math.max(0, value.nights - 1) })}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100"
              aria-label="Restar noche"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <div className="text-center">
              <div className="text-base font-bold text-slate-900">{value.nights}</div>
              <div className="text-[10px] font-medium text-slate-500">
                {value.nights === 0 ? 'Ruta de 1 día' : `${days} días / ${days} etapas`}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onChange({ ...value, nights: Math.min(6, value.nights + 1) })}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100"
              aria-label="Añadir noche"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <div className="mb-1.5 flex items-center justify-between">
            <label className="flex items-center gap-1 text-xs font-semibold text-slate-700">
              <Compass className="h-3.5 w-3.5 text-emerald-700" />
              Km aprox.
            </label>
            <div className="flex rounded-md bg-slate-100 p-0.5 text-[10px] font-semibold">
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...value,
                    kmMode: 'total',
                    targetKm: computedTotal,
                  })
                }
                className={`rounded px-1.5 py-0.5 ${
                  value.kmMode === 'total' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-500'
                }`}
              >
                Total
              </button>
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...value,
                    kmMode: 'per_day',
                    targetKm: Math.max(5, Math.round(computedPerDay)),
                  })
                }
                className={`rounded px-1.5 py-0.5 ${
                  value.kmMode === 'per_day' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-500'
                }`}
              >
                /día
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="number"
              min={4}
              max={250}
              value={value.targetKm}
              onChange={(e) => {
                const n = Math.max(4, Math.min(250, Number(e.target.value) || 4));
                onChange({ ...value, targetKm: n });
              }}
              className="w-20 rounded-lg border border-slate-200 px-2 py-1 text-sm font-bold text-slate-900 focus:border-emerald-500 focus:outline-none"
            />
            <span className="text-[11px] leading-tight text-slate-500">
              {value.kmMode === 'total'
                ? `~${computedPerDay} km/día`
                : `~${computedTotal} km totales`}
            </span>
          </div>
        </div>
      </div>

      {/* Terrain preference */}
      <div>
        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
          5. Preferencia de terreno
        </label>
        <div className="space-y-1.5">
          {TERRAIN_OPTIONS.map((opt) => {
            const active = value.terrain === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChange({ ...value, terrain: opt.id })}
                className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition ${
                  active
                    ? 'border-emerald-600 bg-emerald-50/70 text-emerald-950 ring-1 ring-emerald-600/20'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                    active ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {opt.icon}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold">{opt.label}</div>
                  <div className="text-[11px] text-slate-500">{opt.desc}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Season */}
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <Sun className="h-3.5 w-3.5 text-amber-500" />
            6. Época del año
          </label>
          <span className="text-[10px] font-medium text-slate-500">
            {seasonInfo.daylightHours}
          </span>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {SEASON_OPTIONS.map((s) => {
            const active = value.season === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onChange({ ...value, season: s.id })}
                className={`flex flex-col items-center gap-0.5 rounded-xl border py-2 text-xs font-semibold transition ${
                  active
                    ? 'border-emerald-600 bg-emerald-700 text-white shadow-xs'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="text-sm">{s.emoji}</span>
                <span className="text-[11px]">{s.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main CTA */}
      <button
        type="button"
        disabled={!canSubmit || analyzing}
        onClick={onAnalyze}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white shadow-md shadow-emerald-900/15 transition hover:bg-emerald-800 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
      >
        {analyzing ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Analizando terreno y pueblos...
          </>
        ) : (
          <>
            <Sparkles className="h-4 w-4 text-amber-300" />
            Analizar y planificar ruta
          </>
        )}
      </button>

      <p className="text-center text-[11px] text-slate-500">
        Antes de trazar el track definitivo, el asistente te consultará las decisiones clave de tu travesía.
      </p>
    </div>
  );
};
