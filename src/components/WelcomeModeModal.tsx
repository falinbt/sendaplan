import React from 'react';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Compass,
  MapPin,
  Mountain,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';

interface WelcomeModeModalProps {
  open: boolean;
  onSelectAi: () => void;
  onSelectManual: () => void;
  onExploreDemo: () => void;
}

export const WelcomeModeModal: React.FC<WelcomeModeModalProps> = ({
  open,
  onSelectAi,
  onSelectManual,
  onExploreDemo,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[1200] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-2xl">
        {/* Hero Header */}
        <div className="bg-gradient-to-br from-emerald-900 via-emerald-800 to-slate-900 px-6 py-6 text-white sm:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 shadow-inner backdrop-blur">
              <Mountain className="h-6 w-6 text-amber-300" />
            </div>
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-200">
                <Sparkles className="h-3 w-3 text-amber-300" />
                SendaPlan · Planificador Inteligente
              </span>
              <h2 className="font-display mt-1 text-xl font-extrabold sm:text-2xl">
                ¿Cómo quieres crear tu ruta de senderismo?
              </h2>
            </div>
          </div>
          <p className="mt-2.5 text-sm text-emerald-100/90">
            Elige si prefieres que la IA te guíe con preguntas súper cortas o configurarla tú mismo
            paso a paso.
          </p>
        </div>

        {/* Mode Cards */}
        <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 sm:p-6">
          {/* Option 1: AI Assistant Easy Mode */}
          <button
            type="button"
            onClick={onSelectAi}
            className="group relative flex flex-col justify-between rounded-2xl border-2 border-emerald-500 bg-gradient-to-b from-emerald-50/90 to-white p-5 text-left shadow-md shadow-emerald-900/5 transition hover:-translate-y-0.5 hover:border-emerald-600 hover:shadow-lg"
          >
            <div>
              <div className="mb-3 flex items-center justify-between">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-sm">
                  <Bot className="h-6 w-6 text-amber-300" />
                </div>
                <span className="rounded-full bg-emerald-700 px-2.5 py-1 text-[10px] font-extrabold tracking-wide text-white uppercase">
                  Más fácil
                </span>
              </div>

              <h3 className="font-display text-lg font-extrabold text-slate-900">
                Con Asistente IA
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Responde 4 preguntas cortitas de un clic y te monto una ruta increíble sin
                complicarte la vida.
              </p>

              <ul className="mt-3.5 space-y-1.5 text-[11px] font-medium text-slate-700">
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  Comprueba si los senderos siguen abiertos (OSM)
                </li>
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  Te propone desvíos top y te avisa de sitios de pago
                </li>
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  Separa fuentes potables / no potables y añade enlaces
                </li>
              </ul>
            </div>

            <div className="mt-5 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white transition group-hover:bg-emerald-800">
              Empezar con Asistente IA
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
            </div>
          </button>

          {/* Option 2: Manual Planner */}
          <button
            type="button"
            onClick={onSelectManual}
            className="group flex flex-col justify-between rounded-2xl border-2 border-slate-200 bg-white p-5 text-left transition hover:-translate-y-0.5 hover:border-slate-400 hover:shadow-md"
          >
            <div>
              <div className="mb-3 flex items-center justify-between">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-800 text-white shadow-sm">
                  <SlidersHorizontal className="h-5 w-5" />
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-600 uppercase">
                  Control total
                </span>
              </div>

              <h3 className="font-display text-lg font-extrabold text-slate-900">
                Crear manualmente
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Para configurar cada detalle tú mismo: inicio/fin exactos, coordenadas, pinchar en el
                mapa y kilómetros a medida.
              </p>

              <ul className="mt-3.5 space-y-1.5 text-[11px] font-medium text-slate-700">
                <li className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                  Busca pueblos, pega coordenadas o pincha en el mapa
                </li>
                <li className="flex items-center gap-1.5">
                  <Compass className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                  Ajusta km totales o por día, noches y tipo de terreno
                </li>
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                  Incluye también verificación de senderos y avisos
                </li>
              </ul>
            </div>

            <div className="mt-5 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-800 transition group-hover:bg-slate-800 group-hover:text-white">
              Configurar manualmente
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
            </div>
          </button>
        </div>

        {/* Footer link to explore preloaded example */}
        <div className="border-t border-slate-100 bg-slate-50/80 px-6 py-3 text-center">
          <button
            type="button"
            onClick={onExploreDemo}
            className="text-xs font-semibold text-slate-600 underline decoration-slate-300 underline-offset-4 transition hover:text-emerald-700 hover:decoration-emerald-500"
          >
            Solo quiero echar un vistazo primero (abrir ruta de ejemplo en Sierra de Guadarrama)
          </button>
        </div>
      </div>
    </div>
  );
};
