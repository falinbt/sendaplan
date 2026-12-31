import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Check,
  Loader2,
  MapPin,
  Search,
  Sparkles,
} from 'lucide-react';
import type { GeoPoint, RouteFormInput, Season, TerrainPreference } from '../types/route';
import { SPANISH_MOUNTAIN_PLACES } from '../data/presets';
import { searchPlacesNominatim } from '../services/apis';

interface AiEasyWizardProps {
  onComplete: (input: RouteFormInput) => void;
  onSwitchToManual: () => void;
  analyzing: boolean;
}

const EASY_DESTINATIONS: Array<{
  id: string;
  emoji: string;
  title: string;
  tag: string;
  start: GeoPoint;
  end?: GeoPoint;
  defaultCircular: boolean;
}> = [
  {
    id: 'guadarrama',
    emoji: '🌲',
    title: 'Sierra de Guadarrama',
    tag: 'Cercedilla · Bosques y puertos',
    start: SPANISH_MOUNTAIN_PLACES[0], // Cercedilla
    defaultCircular: true,
  },
  {
    id: 'picos',
    emoji: '🏔️',
    title: 'Picos de Europa',
    tag: 'Poncebos → Caín · Gargantas épicas',
    start: SPANISH_MOUNTAIN_PLACES[10], // Poncebos
    end: SPANISH_MOUNTAIN_PLACES[13], // Caín
    defaultCircular: false,
  },
  {
    id: 'ordesa',
    emoji: '💧',
    title: 'Pirineos (Ordesa)',
    tag: 'Torla · Cascadas y valle glaciar',
    start: SPANISH_MOUNTAIN_PLACES[15], // Torla
    defaultCircular: true,
  },
  {
    id: 'alpujarra',
    emoji: '🏡',
    title: 'La Alpujarra',
    tag: 'Pampaneira → Trevélez · Pueblos blancos',
    start: SPANISH_MOUNTAIN_PLACES[23], // Pampaneira
    end: SPANISH_MOUNTAIN_PLACES[21], // Trevélez
    defaultCircular: false,
  },
  {
    id: 'gredos',
    emoji: '🐐',
    title: 'Sierra de Gredos',
    tag: 'Hoyos del Espino · Alta montaña',
    start: SPANISH_MOUNTAIN_PLACES[24], // Hoyos del Espino
    defaultCircular: true,
  },
];

export const AiEasyWizard: React.FC<AiEasyWizardProps> = ({
  onComplete,
  onSwitchToManual,
  analyzing,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [startPlace, setStartPlace] = useState<GeoPoint>(EASY_DESTINATIONS[0].start);
  const [endPlace, setEndPlace] = useState<GeoPoint | null>(EASY_DESTINATIONS[0].start);
  const [isCircular, setIsCircular] = useState<boolean>(true);
  const [customSearch, setCustomSearch] = useState('');
  const [searchResults, setSearchResults] = useState<GeoPoint[]>([]);
  const [searching, setSearching] = useState(false);

  const [nights, setNights] = useState<number>(1);
  const [kmPerDay, setKmPerDay] = useState<number>(16);
  const [terrain, setTerrain] = useState<TerrainPreference>('trails');
  const [season, setSeason] = useState<Season>('spring');

  const handleSearchPlace = async (text: string) => {
    setCustomSearch(text);
    if (text.trim().length < 2) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    const hits = await searchPlacesNominatim(text);
    setSearchResults(hits);
    setSearching(false);
  };

  const handleFinish = () => {
    const days = nights + 1;
    onComplete({
      start: startPlace,
      end: isCircular ? startPlace : endPlace || startPlace,
      isCircular,
      nights,
      targetKm: kmPerDay * days,
      kmMode: 'total',
      terrain,
      season,
    });
  };

  return (
    <div className="space-y-4">
      {/* Friendly Header & Progress */}
      <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-700 text-white">
              <Bot className="h-4.5 w-4.5 text-amber-300" />
            </div>
            <div>
              <div className="text-xs font-extrabold text-emerald-950">Asistente IA Fácil</div>
              <div className="text-[11px] text-emerald-700">Paso {step} de 4 · Cero líos</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onSwitchToManual}
            className="text-[11px] font-semibold text-slate-500 underline hover:text-slate-800"
          >
            Pasar a manual
          </button>
        </div>

        {/* 4-step bar */}
        <div className="mt-3 grid grid-cols-4 gap-1.5">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className={`h-1.5 rounded-full transition-all ${
                n <= step ? 'bg-emerald-600' : 'bg-emerald-100'
              }`}
            />
          ))}
        </div>
      </div>

      {/* STEP 1: Where? */}
      {step === 1 && (
        <div className="space-y-3">
          <div>
            <h3 className="font-display text-base font-extrabold text-slate-900">
              1. ¿Por dónde te apetece caminar?
            </h3>
            <p className="text-xs text-slate-500">
              Toca una zona famosa o escribe el nombre de cualquier pueblo.
            </p>
          </div>

          <div className="space-y-1.5">
            {EASY_DESTINATIONS.map((dest) => {
              const selected = startPlace.name === dest.start.name;
              return (
                <button
                  key={dest.id}
                  type="button"
                  onClick={() => {
                    setStartPlace(dest.start);
                    setEndPlace(dest.end || dest.start);
                    setIsCircular(dest.defaultCircular);
                    setCustomSearch('');
                    setSearchResults([]);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition ${
                    selected
                      ? 'border-emerald-600 bg-emerald-50/80 ring-1 ring-emerald-600/20'
                      : 'border-slate-200 bg-white hover:border-emerald-300 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-xl">{dest.emoji}</span>
                    <div>
                      <div className="text-xs font-bold text-slate-900">{dest.title}</div>
                      <div className="text-[11px] text-slate-500">{dest.tag}</div>
                    </div>
                  </div>
                  {selected && (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-white">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Or type any town */}
          <div className="relative pt-1">
            <label className="mb-1 block text-[11px] font-bold text-slate-600">
              ¿Prefieres otro sitio? Escríbelo aquí:
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={customSearch}
                onChange={(e) => handleSearchPlace(e.target.value)}
                placeholder="Ej. Cazorla, Montserrat, Somiedo..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-8 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
              />
              {searching && (
                <Loader2 className="absolute top-1/2 right-2.5 h-4 w-4 -translate-y-1/2 animate-spin text-slate-400" />
              )}
            </div>
            {searchResults.length > 0 && (
              <ul className="mt-1 max-h-40 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
                {searchResults.map((p, idx) => (
                  <li key={`${p.name}-${idx}`}>
                    <button
                      type="button"
                      onClick={() => {
                        setStartPlace(p);
                        setEndPlace(p);
                        setIsCircular(true);
                        setCustomSearch(p.name);
                        setSearchResults([]);
                      }}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs hover:bg-emerald-50"
                    >
                      <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-slate-800">{p.name}</div>
                        {p.subtitle && (
                          <div className="truncate text-[10px] text-slate-500">{p.subtitle}</div>
                        )}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
            Seleccionado: <strong className="text-slate-900">{startPlace.name}</strong>{' '}
            {isCircular ? '(ruta circular)' : `→ ${endPlace?.name}`}
          </div>
        </div>
      )}

      {/* STEP 2: How many days? */}
      {step === 2 && (
        <div className="space-y-3">
          <div>
            <h3 className="font-display text-base font-extrabold text-slate-900">
              2. ¿Cuántos días tienes?
            </h3>
            <p className="text-xs text-slate-500">
              Si duermes fuera, intentaré acabar cada día en un pueblo con alojamiento.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {[
              { n: 0, emoji: '☀️', title: 'Solo hoy', desc: 'Ruta de 1 día (sin dormir)' },
              { n: 1, emoji: '🏕️', title: 'Fin de semana', desc: '2 días · 1 noche fuera' },
              { n: 2, emoji: '🎒', title: 'Puente (3 días)', desc: '3 días · 2 noches fuera' },
              { n: 3, emoji: '🧭', title: '4 días', desc: '4 días · 3 noches fuera' },
            ].map((opt) => {
              const active = nights === opt.n;
              return (
                <button
                  key={opt.n}
                  type="button"
                  onClick={() => setNights(opt.n)}
                  className={`flex flex-col items-start rounded-2xl border p-3.5 text-left transition ${
                    active
                      ? 'border-emerald-600 bg-emerald-50 ring-1 ring-emerald-600/20'
                      : 'border-slate-200 bg-white hover:border-emerald-300'
                  }`}
                >
                  <span className="text-2xl">{opt.emoji}</span>
                  <div className="mt-2 text-xs font-extrabold text-slate-900">{opt.title}</div>
                  <div className="mt-0.5 text-[11px] text-slate-500">{opt.desc}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* STEP 3: Pace / Distance */}
      {step === 3 && (
        <div className="space-y-3">
          <div>
            <h3 className="font-display text-base font-extrabold text-slate-900">
              3. ¿Qué ritmo te apetece?
            </h3>
            <p className="text-xs text-slate-500">
              Elige sin miedo: ajusto los kilómetros diarios para que disfrutes, no para sufrir.
            </p>
          </div>

          <div className="space-y-2">
            {[
              {
                km: 11,
                emoji: '🐢',
                title: 'De tranquis (~10–12 km/día)',
                desc: 'Ideal para hacer fotos, parar a comer bien y llegar pronto.',
              },
              {
                km: 16,
                emoji: '🥾',
                title: 'Ritmo normal (~15–17 km/día)',
                desc: 'Una jornada clásica de montaña de unas 4–5 horas caminando.',
              },
              {
                km: 22,
                emoji: '🔥',
                title: 'Con ganas de caña (~21–24 km/día)',
                desc: 'Para piernas entrenadas y aprovechar el día al máximo.',
              },
            ].map((opt) => {
              const active = kmPerDay === opt.km;
              return (
                <button
                  key={opt.km}
                  type="button"
                  onClick={() => setKmPerDay(opt.km)}
                  className={`flex w-full items-center gap-3 rounded-2xl border p-3.5 text-left transition ${
                    active
                      ? 'border-emerald-600 bg-emerald-50 ring-1 ring-emerald-600/20'
                      : 'border-slate-200 bg-white hover:border-emerald-300'
                  }`}
                >
                  <span className="text-2xl">{opt.emoji}</span>
                  <div>
                    <div className="text-xs font-extrabold text-slate-900">{opt.title}</div>
                    <div className="mt-0.5 text-[11px] text-slate-600">{opt.desc}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* STEP 4: Vibe & Season */}
      {step === 4 && (
        <div className="space-y-4">
          <div>
            <h3 className="font-display text-base font-extrabold text-slate-900">
              4. Última pregunta: ¿terreno y estación?
            </h3>
            <p className="text-xs text-slate-500">
              Con esto compruebo si los senderos siguen abiertos y te busco sitios top por el camino.
            </p>
          </div>

          <div className="space-y-1.5">
            {[
              { id: 'trails' as const, emoji: '🌲', label: 'Senderos chulos de montaña', desc: 'Naturaleza pura, menos asfalto' },
              { id: 'balanced' as const, emoji: '⚖️', label: 'Mezcla fácil (sendero + pista)', desc: 'Bonito pero sin complicaciones' },
              { id: 'easy' as const, emoji: '🛤️', label: 'Lo más cómodo posible', desc: 'Caminos anchos y menos cuesta' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTerrain(t.id)}
                className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition ${
                  terrain === t.id
                    ? 'border-emerald-600 bg-emerald-50 ring-1 ring-emerald-600/20'
                    : 'border-slate-200 bg-white hover:border-emerald-300'
                }`}
              >
                <span className="text-lg">{t.emoji}</span>
                <div>
                  <div className="text-xs font-bold text-slate-900">{t.label}</div>
                  <div className="text-[11px] text-slate-500">{t.desc}</div>
                </div>
              </button>
            ))}
          </div>

          <div>
            <div className="mb-1.5 text-xs font-bold text-slate-700">¿En qué época vas?</div>
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { id: 'spring' as const, emoji: '🌱', label: 'Primavera' },
                { id: 'summer' as const, emoji: '☀️', label: 'Verano' },
                { id: 'autumn' as const, emoji: '🍂', label: 'Otoño' },
                { id: 'winter' as const, emoji: '❄️', label: 'Invierno' },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSeason(s.id)}
                  className={`flex flex-col items-center gap-0.5 rounded-xl border py-2 text-[11px] font-bold transition ${
                    season === s.id
                      ? 'border-emerald-700 bg-emerald-700 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span>{s.emoji}</span>
                  <span>{s.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Navigation Buttons */}
      <div className="flex items-center justify-between gap-2 pt-2">
        {step > 1 ? (
          <button
            type="button"
            disabled={analyzing}
            onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4)}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Atrás
          </button>
        ) : (
          <div />
        )}

        {step < 4 ? (
          <button
            type="button"
            onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3 | 4)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-800"
          >
            Siguiente
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            disabled={analyzing}
            onClick={handleFinish}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-xs font-extrabold text-white shadow-md shadow-emerald-900/15 hover:bg-emerald-800 disabled:bg-slate-300"
          >
            {analyzing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Comprobando senderos y sitios top...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 text-amber-300" />
                Comprobar senderos y ver propuesta
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
};
