import React, { useEffect, useRef, useState } from 'react';
import { Crosshair, Loader2, MapPin, Navigation, X } from 'lucide-react';
import type { GeoPoint } from '../types/route';
import { searchPlacesNominatim } from '../services/apis';
import { parseDirectCoordinates } from '../utils/geo';

interface LocationInputProps {
  label: string;
  placeholder: string;
  value: GeoPoint | null;
  onChange: (point: GeoPoint | null) => void;
  onActivateMapPick: () => void;
  isPickingOnMap: boolean;
  disabled?: boolean;
  accentColor?: 'emerald' | 'amber';
}

export const LocationInput: React.FC<LocationInputProps> = ({
  label,
  placeholder,
  value,
  onChange,
  onActivateMapPick,
  isPickingOnMap,
  disabled = false,
  accentColor = 'emerald',
}) => {
  const [query, setQuery] = useState(value ? value.name : '');
  const [results, setResults] = useState<GeoPoint[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setQuery(value ? value.name : '');
  }, [value]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      return;
    }

    // Check if direct coordinates were pasted/typed
    const direct = parseDirectCoordinates(trimmed);
    if (direct) {
      setResults([
        {
          lat: direct.lat,
          lon: direct.lon,
          name: `Coordenadas (${direct.lat.toFixed(4)}, ${direct.lon.toFixed(4)})`,
          subtitle: 'Usar estas coordenadas directamente',
        },
      ]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(async () => {
      const hits = await searchPlacesNominatim(trimmed);
      if (!cancelled) {
        setResults(hits);
        setLoading(false);
      }
    }, 320);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, isOpen]);

  const pinClass = accentColor === 'emerald' ? 'text-emerald-600' : 'text-amber-600';

  return (
    <div ref={wrapperRef} className="relative">
      <label className="mb-1 block text-xs font-semibold text-slate-700">{label}</label>
      <div className="flex items-center gap-1.5">
        <div className="relative flex-1">
          <MapPin
            className={`pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 ${pinClass}`}
          />
          <input
            type="text"
            disabled={disabled}
            value={query}
            onFocus={() => setIsOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setIsOpen(true);
            }}
            placeholder={placeholder}
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-8 pl-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
          />
          {loading ? (
            <Loader2 className="absolute top-1/2 right-2.5 h-4 w-4 -translate-y-1/2 animate-spin text-slate-400" />
          ) : (
            query &&
            !disabled && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  onChange(null);
                  setResults([]);
                }}
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                title="Limpiar"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )
          )}
        </div>

        <button
          type="button"
          disabled={disabled}
          onClick={onActivateMapPick}
          title="Pinchar ubicación en el mapa"
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border text-xs font-medium transition ${
            isPickingOnMap
              ? 'border-amber-500 bg-amber-500 text-white shadow-sm'
              : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-700 disabled:opacity-40'
          }`}
        >
          <Crosshair className="h-4 w-4" />
        </button>
      </div>

      {value && !disabled && (
        <div className="mt-1 flex items-center gap-1 text-[11px] text-slate-500">
          <Navigation className="h-3 w-3 text-slate-400" />
          <span className="truncate">
            {value.lat.toFixed(4)}, {value.lon.toFixed(4)}
            {value.subtitle ? ` · ${value.subtitle}` : ''}
          </span>
        </div>
      )}

      {isOpen && results.length > 0 && !disabled && (
        <ul className="absolute z-40 mt-1 max-h-52 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-xl">
          {results.map((item, idx) => (
            <li key={`${item.name}-${idx}`}>
              <button
                type="button"
                onClick={() => {
                  onChange(item);
                  setQuery(item.name);
                  setIsOpen(false);
                }}
                className="flex w-full items-start gap-2 px-3 py-2 text-left transition hover:bg-emerald-50"
              >
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-slate-800">{item.name}</div>
                  {item.subtitle && (
                    <div className="truncate text-[11px] text-slate-500">{item.subtitle}</div>
                  )}
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
