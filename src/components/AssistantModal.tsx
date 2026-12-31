import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Compass,
  Droplets,
  ExternalLink,
  Loader2,
  Moon,
  Mountain,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Ticket,
  X,
} from 'lucide-react';
import type { AssistantAnswers, AssistantQuestion } from '../types/route';
import type { AnalysisContext } from '../services/plannerEngine';

interface AssistantModalProps {
  open: boolean;
  analysis: AnalysisContext | null;
  generating: boolean;
  onClose: () => void;
  onConfirm: (answers: AssistantAnswers) => void;
}

function categoryIcon(cat: AssistantQuestion['category']) {
  switch (cat) {
    case 'scenic_detour':
      return <Star className="h-4 w-4 text-yellow-600" />;
    case 'paid_site':
      return <Ticket className="h-4 w-4 text-purple-600" />;
    case 'terrain':
      return <Mountain className="h-4 w-4 text-emerald-700" />;
    case 'overnight':
      return <Moon className="h-4 w-4 text-indigo-600" />;
    case 'water_shops':
      return <Droplets className="h-4 w-4 text-sky-600" />;
    case 'season_safety':
      return <ShieldAlert className="h-4 w-4 text-amber-600" />;
  }
}

export const AssistantModal: React.FC<AssistantModalProps> = ({
  open,
  analysis,
  generating,
  onClose,
  onConfirm,
}) => {
  const [answers, setAnswers] = useState<AssistantAnswers>({});

  useEffect(() => {
    if (analysis) {
      const defaults: AssistantAnswers = {};
      analysis.questions.forEach((q) => {
        defaults[q.id] = q.defaultOptionId;
      });
      setAnswers(defaults);
    }
  }, [analysis]);

  if (!open || !analysis) return null;

  const answeredCount = analysis.questions.filter((q) => Boolean(answers[q.id])).length;
  const allAnswered = answeredCount === analysis.questions.length;
  const tv = analysis.trailVerification;

  return (
    <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-xs sm:p-5">
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-emerald-900 to-emerald-800 px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 backdrop-blur">
              <Bot className="h-5 w-5 text-amber-300" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold leading-tight">
                Comprobación de senderos y decisiones rápidas
              </h2>
              <p className="mt-0.5 text-xs text-emerald-100">
                Antes de fijar el mapa, revisa si los caminos existen y elige desvíos o sitios de pago
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={generating}
            onClick={onClose}
            aria-label="Cerrar asistente"
            className="rounded-lg p-1.5 text-emerald-100 transition hover:bg-white/15 hover:text-white disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Conversational body */}
        <div className="custom-scroll flex-1 space-y-4 overflow-y-auto bg-slate-50/70 p-4 sm:p-5">
          {/* Live Trail Verification Card */}
          <div
            className={`rounded-2xl border p-3.5 text-xs ${
              tv.status === 'verified'
                ? 'border-emerald-200 bg-emerald-50/85 text-emerald-950'
                : 'border-amber-200 bg-amber-50/85 text-amber-950'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {tv.status === 'verified' ? (
                <ShieldCheck className="mt-0.5 h-4.5 w-4.5 shrink-0 text-emerald-700" />
              ) : (
                <AlertTriangle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-amber-600" />
              )}
              <div className="min-w-0 flex-1">
                <div className="font-bold">
                  {tv.status === 'verified'
                    ? '✅ Senderos verificados en OpenStreetMap'
                    : tv.status === 'caution'
                    ? '⚠️ Revisar estado de senderos en la zona'
                    : 'ℹ️ Comprobación offline (usa los enlaces para confirmar)'}
                </div>
                <p className="mt-0.5 leading-relaxed opacity-90">{tv.summary}</p>

                {tv.officialTrailsFound.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {tv.officialTrailsFound.map((tr) => (
                      <a
                        key={tr.name}
                        href={tr.osmUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-white px-2 py-0.5 text-[10px] font-bold text-emerald-800 hover:bg-emerald-100"
                      >
                        {tr.ref || tr.name}
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    ))}
                  </div>
                )}

                {tv.warnings.length > 0 && (
                  <p className="mt-1.5 text-[11px] opacity-85">{tv.warnings[0]}</p>
                )}

                <div className="mt-2 flex flex-wrap gap-1.5">
                  {tv.verificationLinks.map((lnk) => (
                    <a
                      key={lnk.label}
                      href={lnk.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-white/90 px-2 py-1 text-[10px] font-semibold text-slate-700 ring-1 ring-slate-200 transition hover:bg-white hover:text-emerald-700"
                    >
                      {lnk.label}
                      <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Questions */}
          {analysis.questions.map((q, qIdx) => {
            const selectedId = answers[q.id];
            const isPaid = q.category === 'paid_site';
            const isDetour = q.category === 'scenic_detour';

            return (
              <div
                key={q.id}
                className={`rounded-2xl border bg-white p-4 shadow-xs ${
                  isPaid
                    ? 'border-purple-200 ring-1 ring-purple-100'
                    : isDetour
                    ? 'border-yellow-300 ring-1 ring-yellow-100'
                    : 'border-slate-200'
                }`}
              >
                <div className="mb-1.5 flex flex-wrap items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700">
                    {qIdx + 1}
                  </span>
                  {categoryIcon(q.category)}
                  <h3 className="text-sm font-bold text-slate-900">{q.title}</h3>
                  {q.priceTag && (
                    <span className="rounded-full bg-purple-100 px-2 py-0.5 text-[10px] font-extrabold text-purple-800">
                      Entrada: {q.priceTag}
                    </span>
                  )}
                </div>

                <p className="mb-2.5 text-xs leading-relaxed text-slate-600">{q.prompt}</p>

                {/* Preview links for detours & paid sites */}
                {q.links && q.links.length > 0 && (
                  <div className="mb-3 flex flex-wrap gap-1.5">
                    {q.links.map((lnk) => (
                      <a
                        key={lnk.label}
                        href={lnk.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 transition hover:border-emerald-300 hover:bg-emerald-50"
                      >
                        {lnk.label}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ))}
                  </div>
                )}

                <div className="space-y-2">
                  {q.options.map((opt) => {
                    const isSelected = selectedId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={generating}
                        onClick={() =>
                          setAnswers((prev) => ({
                            ...prev,
                            [q.id]: opt.id,
                          }))
                        }
                        className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition ${
                          isSelected
                            ? 'border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-600/20'
                            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <div className="mt-0.5 shrink-0">
                          {isSelected ? (
                            <CheckCircle2 className="h-4.5 w-4.5 text-emerald-700" />
                          ) : (
                            <div className="h-4.5 w-4.5 rounded-full border-2 border-slate-300" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-bold text-slate-900">{opt.label}</span>
                            {opt.recommended && (
                              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                Recomendado
                              </span>
                            )}
                            {opt.badge && !opt.recommended && (
                              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                                {opt.badge}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] leading-snug text-slate-600">
                            {opt.description}
                          </p>
                          {opt.metrics && (
                            <div className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                              <Compass className="h-3 w-3 text-amber-600" />
                              {opt.metrics}
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-5 py-3.5">
          <div className="text-xs text-slate-500">
            {answeredCount} de {analysis.questions.length} decisiones listas
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={generating}
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Volver
            </button>
            <button
              type="button"
              disabled={!allAnswered || generating}
              onClick={() => onConfirm(answers)}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-emerald-900/15 transition hover:bg-emerald-800 disabled:bg-slate-300"
            >
              {generating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Montando tu ruta, fuentes y enlaces...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 text-amber-300" />
                  Crear mi ruta definitiva
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
