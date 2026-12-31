import React, { useState } from 'react';
import {
  Backpack,
  CheckCircle2,
  Circle,
  Droplets,
  Plus,
  RotateCcw,
} from 'lucide-react';
import type { GearItem, PlannedRoute } from '../types/route';
import { getSeasonInfo } from '../utils/geo';

interface GearChecklistProps {
  route: PlannedRoute;
  onUpdateChecklist: (items: GearItem[]) => void;
}

const CATEGORIES: GearItem['category'][] = [
  'Agua y Nutrición',
  'Calzado y Ropa',
  'Pernocta y Mochila',
  'Seguridad y Orientación',
];

export const GearChecklist: React.FC<GearChecklistProps> = ({
  route,
  onUpdateChecklist,
}) => {
  const [newItemName, setNewItemName] = useState('');
  const [newItemCategory, setNewItemCategory] =
    useState<GearItem['category']>('Pernocta y Mochila');

  const items = route.gearChecklist;
  const checkedCount = items.filter((i) => i.checked).length;
  const progress = items.length > 0 ? Math.round((checkedCount / items.length) * 100) : 0;

  const potableCount = route.pois.filter((p) => p.category === 'water_potable').length;
  const nonPotableCount = route.pois.filter((p) => p.category === 'water_non_potable').length;
  const hasRefuge = route.stages.some((s) => s.overnightType === 'refuge');
  const seasonLabel = getSeasonInfo(route.input.season).label;
  const lowWater = potableCount / Math.max(1, route.stages.length) < 1.2;

  const toggleItem = (id: string) => {
    onUpdateChecklist(
      items.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item
      )
    );
  };

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newItemName.trim();
    if (!trimmed) return;
    const custom: GearItem = {
      id: `custom-${Date.now()}`,
      category: newItemCategory,
      name: trimmed,
      detail: 'Añadido manualmente',
      essential: false,
      checked: false,
    };
    onUpdateChecklist([...items, custom]);
    setNewItemName('');
  };

  const handleResetChecks = () => {
    onUpdateChecklist(items.map((i) => ({ ...i, checked: false })));
  };

  return (
    <div className="space-y-4">
      {/* Adaptive Context Banner */}
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/75 p-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <Backpack className="h-4.5 w-4.5 text-emerald-700" />
            <h3 className="text-sm font-bold text-emerald-950">
              Checklist de equipo adaptado
            </h3>
          </div>
          {checkedCount > 0 && (
            <button
              type="button"
              onClick={handleResetChecks}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 hover:underline"
            >
              <RotateCcw className="h-3 w-3" />
              Reiniciar
            </button>
          )}
        </div>
        <p className="mt-1 text-xs text-emerald-900/85">
          Ajustado para <strong>{route.input.nights} {route.input.nights === 1 ? 'noche' : 'noches'}</strong>{' '}
          ({hasRefuge ? 'incluye refugio' : route.input.nights > 0 ? 'pernocta en pueblo' : 'sin pernocta'}),
          época de <strong>{seasonLabel}</strong>, <strong>{potableCount} fuente(s) potable(s)</strong> y{' '}
          <strong>{nonPotableCount} no potable(s)</strong>.
        </p>

        {(lowWater || nonPotableCount > 0) && (
          <div className="mt-2 flex items-start gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-2 text-[11px] font-medium text-amber-950">
            <Droplets className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
            <span>
              <strong>Aviso de agua:</strong>{' '}
              {lowWater
                ? 'Hay pocas fuentes potables confirmadas en el recorrido. Lleva 2,5–3 L de capacidad y filtro/pastillas.'
                : 'Hay fuentes marcadas como NO potables en el track: lleva filtro portátil o pastillas potabilizadoras si piensas recargar en ellas.'}
            </span>
          </div>
        )}

        {/* Progress Bar */}
        <div className="mt-3">
          <div className="mb-1 flex justify-between text-[11px] font-semibold text-emerald-900">
            <span>Progreso de mochila</span>
            <span>
              {checkedCount} / {items.length} ({progress}%)
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-emerald-200/70">
            <div
              className="h-full rounded-full bg-emerald-600 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </div>

      {/* Add Custom Item */}
      <form onSubmit={handleAddCustom} className="flex gap-1.5">
        <input
          type="text"
          value={newItemName}
          onChange={(e) => setNewItemName(e.target.value)}
          placeholder="Añadir material extra (ej. cámara, prismáticos)..."
          className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
        />
        <select
          value={newItemCategory}
          onChange={(e) => setNewItemCategory(e.target.value as GearItem['category'])}
          className="hidden shrink-0 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-700 focus:border-emerald-500 focus:outline-none sm:block max-w-[140px]"
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="inline-flex items-center gap-1 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800"
        >
          <Plus className="h-3.5 w-3.5" />
          Añadir
        </button>
      </form>

      {/* Grouped Items */}
      <div className="space-y-3">
        {CATEGORIES.map((cat) => {
          const catItems = items.filter((i) => i.category === cat);
          if (catItems.length === 0) return null;
          return (
            <div
              key={cat}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
            >
              <div className="border-b border-slate-100 bg-slate-50/80 px-3.5 py-2 text-xs font-bold text-slate-700">
                {cat}
              </div>
              <ul className="divide-y divide-slate-100">
                {catItems.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => toggleItem(item.id)}
                      className="flex w-full items-start gap-2.5 px-3.5 py-2.5 text-left transition hover:bg-slate-50"
                    >
                      {item.checked ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      ) : (
                        <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`text-xs font-semibold ${
                              item.checked ? 'text-slate-400 line-through' : 'text-slate-800'
                            }`}
                          >
                            {item.name}
                          </span>
                          {item.essential && !item.checked && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.2 text-[9px] font-bold text-amber-800 uppercase">
                              Clave
                            </span>
                          )}
                        </div>
                        {item.detail && (
                          <p className="mt-0.5 text-[11px] text-slate-500">{item.detail}</p>
                        )}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
};
