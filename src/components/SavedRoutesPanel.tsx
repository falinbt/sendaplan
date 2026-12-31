import React, { useState } from 'react';
import { Bookmark, Calendar, Check, FolderOpen, Mountain, Pencil, Trash2, X } from 'lucide-react';
import type { PlannedRoute } from '../types/route';

interface SavedRoutesPanelProps {
  savedRoutes: PlannedRoute[];
  activeRouteId: string | null;
  onLoadRoute: (route: PlannedRoute) => void;
  onRenameRoute: (id: string, newName: string) => void;
  onDeleteRoute: (id: string) => void;
  onLoadDemo: () => void;
}

export const SavedRoutesPanel: React.FC<SavedRoutesPanelProps> = ({
  savedRoutes,
  activeRouteId,
  onLoadRoute,
  onRenameRoute,
  onDeleteRoute,
  onLoadDemo,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');

  const startEdit = (route: PlannedRoute) => {
    setEditingId(route.id);
    setDraftName(route.name);
  };

  const commitEdit = (id: string) => {
    const trimmed = draftName.trim();
    if (trimmed) {
      onRenameRoute(id, trimmed);
    }
    setEditingId(null);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-slate-500 uppercase">
          <Bookmark className="h-3.5 w-3.5 text-emerald-700" />
          Rutas guardadas en este navegador
        </h3>
        <span className="text-[11px] font-semibold text-slate-400">
          {savedRoutes.length} guardada(s)
        </span>
      </div>

      {savedRoutes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
          <FolderOpen className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-2 text-xs font-semibold text-slate-700">
            Todavía no has guardado ninguna ruta
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Cuando planifiques una travesía, pulsa «Guardar» para reabrirla, renombrarla o editarla
            más tarde sin perder tu checklist.
          </p>
          <button
            type="button"
            onClick={onLoadDemo}
            className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800"
          >
            <Mountain className="h-3.5 w-3.5" />
            Abrir travesía de ejemplo
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {savedRoutes.map((r) => {
            const totalKm = r.stages.reduce(
              (acc, s) =>
                acc +
                (s.activeMode === 'trail'
                  ? s.trailVariant.distanceKm
                  : s.roadVariant.distanceKm),
              0
            );
            const totalGain = r.stages.reduce(
              (acc, s) =>
                acc +
                (s.activeMode === 'trail'
                  ? s.trailVariant.elevationGainM
                  : s.roadVariant.elevationGainM),
              0
            );
            const isActive = r.id === activeRouteId;
            const isEditing = editingId === r.id;

            return (
              <div
                key={r.id}
                className={`flex items-start justify-between gap-2 rounded-2xl border p-3 transition ${
                  isActive
                    ? 'border-emerald-500 bg-emerald-50/60'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                {isEditing ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      commitEdit(r.id);
                    }}
                    className="flex flex-1 items-center gap-1.5"
                  >
                    <input
                      type="text"
                      autoFocus
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      maxLength={90}
                      className="min-w-0 flex-1 rounded-lg border border-emerald-400 bg-white px-2.5 py-1 text-xs font-bold text-slate-900 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-700 text-white hover:bg-emerald-800"
                      title="Guardar nombre"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-100"
                      title="Cancelar"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </form>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onLoadRoute(r)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="truncate text-xs font-bold text-slate-900">{r.name}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
                        <span>{r.stages.length} día(s)</span>
                        <span>·</span>
                        <span className="font-semibold">{totalKm.toFixed(1)} km</span>
                        <span>·</span>
                        <span className="text-emerald-700">+{totalGain} m</span>
                      </div>
                      <div className="mt-1 flex items-center gap-1 text-[10px] text-slate-400">
                        <Calendar className="h-3 w-3" />
                        {new Date(r.createdAt).toLocaleDateString('es-ES', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => startEdit(r)}
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-emerald-50 hover:text-emerald-700"
                        title="Cambiar nombre"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRoute(r.id)}
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                        title="Eliminar ruta guardada"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
