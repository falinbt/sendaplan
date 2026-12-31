import React, { useCallback, useEffect, useState } from 'react';
import {
  Backpack,
  Bookmark,
  Bot,
  Compass,
  Map as MapIcon,
  Mountain,
  Route as RouteIcon,
  Settings,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import type {
  AppSettings,
  AssistantAnswers,
  GearItem,
  HoverMapPoint,
  PlannedRoute,
  PoiCategory,
  RouteFormInput,
  RouteMode,
} from './types/route';
import { QUICK_PRESETS, buildPreloadedDemoRoute } from './data/presets';
import {
  type AnalysisContext,
  analyzeRouteForQuestions,
  generatePlannedRoute,
} from './services/plannerEngine';
import {
  fetchOffRoutePoisWithin5Km,
  fetchOpenMeteoWeather,
  reverseGeocodeNominatim,
} from './services/apis';
import { downloadGpxFile, downloadStageGpxFile } from './utils/gpx';
import {
  deleteRouteFromStorage,
  loadAppSettings,
  loadSavedRoutes,
  renameRouteInStorage,
  saveAppSettings,
  saveRouteToStorage,
} from './utils/storage';
import { RouteMap } from './components/RouteMap';
import { ElevationProfile } from './components/ElevationProfile';
import { RouteForm } from './components/RouteForm';
import { AiEasyWizard } from './components/AiEasyWizard';
import { WelcomeModeModal } from './components/WelcomeModeModal';
import { StageList } from './components/StageList';
import { GearChecklist } from './components/GearChecklist';
import { SavedRoutesPanel } from './components/SavedRoutesPanel';
import { AssistantModal } from './components/AssistantModal';
import { OfflineSummaryModal } from './components/OfflineSummaryModal';
import { SettingsModal } from './components/SettingsModal';

type SidebarTab = 'plan' | 'stages' | 'gear' | 'saved';
type PlannerMode = 'ai' | 'manual';
type MobilePane = 'panel' | 'map';

const DEFAULT_POI_VISIBILITY: Record<PoiCategory, boolean> = {
  water_potable: true,
  water_non_potable: true,
  highlight: true,
  paid_attraction: true,
  shelter: true,
  viewpoint: true,
  shop: true,
  pharmacy: true,
  escape: true,
};

export function App() {
  const [welcomeOpen, setWelcomeOpen] = useState<boolean>(true);
  const [plannerMode, setPlannerMode] = useState<PlannerMode>('ai');
  const [formInput, setFormInput] = useState<RouteFormInput>(QUICK_PRESETS[0].input);
  const [activeRoute, setActiveRoute] = useState<PlannedRoute>(() => buildPreloadedDemoRoute());
  const [savedRoutes, setSavedRoutes] = useState<PlannedRoute[]>(() => loadSavedRoutes());
  const [settings, setSettings] = useState<AppSettings>(() => loadAppSettings());

  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('plan');
  const [mobilePane, setMobilePane] = useState<MobilePane>('panel');
  const [selectedStageIndex, setSelectedStageIndex] = useState<number | null>(null);
  const [hoverPoint, setHoverPoint] = useState<HoverMapPoint | null>(null);
  const [visiblePois, setVisiblePois] =
    useState<Record<PoiCategory, boolean>>(DEFAULT_POI_VISIBILITY);
  const [showOffRoute5km, setShowOffRoute5km] = useState(true);
  const [exportingGpx, setExportingGpx] = useState(false);

  const [pickMode, setPickMode] = useState<'start' | 'end' | null>(null);

  const [analyzing, setAnalyzing] = useState(false);
  const [analysisContext, setAnalysisContext] = useState<AnalysisContext | null>(null);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [generatingRoute, setGeneratingRoute] = useState(false);

  const [offlineModalOpen, setOfflineModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  // Hydrate live Open-Meteo weather for the preloaded demo route
  useEffect(() => {
    let cancelled = false;
    const hydrateInitialWeather = async () => {
      const updatedStages = await Promise.all(
        activeRoute.stages.map(async (st, idx) => {
          const wEnd = await fetchOpenMeteoWeather(
            st.endPoint.lat,
            st.endPoint.lon,
            st.endPoint.name,
            idx,
            activeRoute.input.season
          );
          return wEnd.isLive ? { ...st, weatherEnd: wEnd } : st;
        })
      );
      if (!cancelled) {
        setActiveRoute((prev) =>
          prev.id === 'demo-guadarrama-lozoya' ? { ...prev, stages: updatedStages } : prev
        );
      }
    };
    hydrateInitialWeather();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isRouteSaved = savedRoutes.some((r) => r.id === activeRoute.id);

  // Trigger analysis from Manual Form OR from Easy AI Wizard
  const runRouteAnalysis = async (inputToAnalyze: RouteFormInput, easyMode: boolean) => {
    if (!inputToAnalyze.start) {
      showToast('Selecciona un punto de inicio antes de analizar la ruta.');
      return;
    }
    setFormInput(inputToAnalyze);
    setAnalyzing(true);
    setPickMode(null);
    try {
      const ctx = await analyzeRouteForQuestions(inputToAnalyze, easyMode);
      setAnalysisContext(ctx);
      setAssistantOpen(true);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleConfirmAssistant = async (answers: AssistantAnswers) => {
    if (!analysisContext) return;
    setGeneratingRoute(true);
    try {
      const generated = await generatePlannedRoute(
        formInput,
        answers,
        analysisContext,
        settings,
        plannerMode
      );
      setActiveRoute(generated);
      setSelectedStageIndex(null);
      setAssistantOpen(false);
      setSidebarTab('stages');
      setMobilePane('map');
      showToast('¡Ruta creada con senderos verificados, fuentes y enlaces!');
    } finally {
      setGeneratingRoute(false);
    }
  };

  const handleToggleStageMode = (stageId: string, mode: RouteMode) => {
    setActiveRoute((prev) => {
      const updated: PlannedRoute = {
        ...prev,
        stages: prev.stages.map((st) =>
          st.id === stageId ? { ...st, activeMode: mode } : st
        ),
      };
      if (savedRoutes.some((r) => r.id === prev.id)) {
        setSavedRoutes(saveRouteToStorage(updated));
      }
      return updated;
    });
  };

  const handleUpdateChecklist = (items: GearItem[]) => {
    setActiveRoute((prev) => {
      const updated = { ...prev, gearChecklist: items };
      if (savedRoutes.some((r) => r.id === prev.id)) {
        setSavedRoutes(saveRouteToStorage(updated));
      }
      return updated;
    });
  };

  const handleMapClickPick = useCallback(
    async (lat: number, lon: number) => {
      if (!pickMode) return;
      const mode = pickMode;
      setPickMode(null);
      showToast('Obteniendo nombre del lugar...');
      const place = await reverseGeocodeNominatim(lat, lon);
      setFormInput((prev) => ({
        ...prev,
        start: mode === 'start' ? place : prev.start,
        end:
          mode === 'end'
            ? place
            : mode === 'start' && prev.isCircular
            ? place
            : prev.end,
      }));
      setPlannerMode('manual');
      setSidebarTab('plan');
      setMobilePane('panel');
      showToast(`${mode === 'start' ? 'Inicio' : 'Fin'} fijado en ${place.name}`);
    },
    [pickMode, showToast]
  );

  const handleTogglePoiCategory = (cat: PoiCategory) => {
    setVisiblePois((prev) => ({ ...prev, [cat]: !prev[cat] }));
  };

  const handleSaveRoute = () => {
    const updated = saveRouteToStorage(activeRoute);
    setSavedRoutes(updated);
    showToast('Ruta guardada en tu navegador.');
  };

  const handleDeleteRoute = (id: string) => {
    const updated = deleteRouteFromStorage(id);
    setSavedRoutes(updated);
    showToast('Ruta eliminada.');
  };

  const handleRenameActiveRoute = (newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    setActiveRoute((prev) => ({ ...prev, name: trimmed }));
    if (savedRoutes.some((r) => r.id === activeRoute.id)) {
      setSavedRoutes(renameRouteInStorage(activeRoute.id, trimmed));
    }
    showToast(`Nombre actualizado: «${trimmed}»`);
  };

  const handleRenameSavedRoute = (id: string, newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    setSavedRoutes(renameRouteInStorage(id, trimmed));
    if (activeRoute.id === id) {
      setActiveRoute((prev) => ({ ...prev, name: trimmed }));
    }
    showToast(`Ruta renombrada a «${trimmed}»`);
  };

  const handleLoadRoute = (route: PlannedRoute) => {
    setActiveRoute(route);
    setFormInput(route.input);
    setSelectedStageIndex(null);
    setSidebarTab('stages');
    showToast(`Cargada: ${route.name}`);
  };

  const handleExportGpx = async () => {
    if (exportingGpx) return;
    setExportingGpx(true);
    showToast('Buscando waypoints fuera de ruta en un radio de 5 km...');
    try {
      const allTrackPoints = activeRoute.stages.flatMap((st) =>
        st.activeMode === 'trail' ? st.trailVariant.points : st.roadVariant.points
      );
      const offRoute =
        activeRoute.offRoutePois5km && activeRoute.offRoutePois5km.length > 0
          ? activeRoute.offRoutePois5km
          : await fetchOffRoutePoisWithin5Km(allTrackPoints, activeRoute.pois);

      if (offRoute.length > 0 && (!activeRoute.offRoutePois5km || activeRoute.offRoutePois5km.length === 0)) {
        setActiveRoute((prev) => ({ ...prev, offRoutePois5km: offRoute }));
        setShowOffRoute5km(true);
      }

      const stats = downloadGpxFile(activeRoute, offRoute);
      showToast(
        `GPX completo descargado: ${stats.onRouteCount} waypoints en ruta + ${stats.offRouteCount} en radio de 5 km.`
      );
    } finally {
      setExportingGpx(false);
    }
  };

  const handleExportStageGpx = async (stageIndex: number) => {
    const stage = activeRoute.stages[stageIndex];
    if (!stage || exportingGpx) return;
    setExportingGpx(true);
    showToast(`Buscando waypoints en 5 km alrededor del Día ${stage.dayNumber}...`);
    try {
      const stageTrackPoints =
        stage.activeMode === 'trail' ? stage.trailVariant.points : stage.roadVariant.points;
      const offRoute = await fetchOffRoutePoisWithin5Km(stageTrackPoints, activeRoute.pois);

      if (offRoute.length > 0) {
        setActiveRoute((prev) => {
          const existing = prev.offRoutePois5km || [];
          const merged = [...existing];
          for (const item of offRoute) {
            if (!merged.some((m) => m.id === item.id)) merged.push(item);
          }
          return { ...prev, offRoutePois5km: merged };
        });
        setShowOffRoute5km(true);
      }

      const stats = downloadStageGpxFile(activeRoute, stageIndex, offRoute);
      showToast(
        `GPX Día ${stage.dayNumber} descargado: ${stats.onRouteCount} waypoints en ruta + ${stats.offRouteCount} en radio de 5 km.`
      );
    } finally {
      setExportingGpx(false);
    }
  };

  const handleSaveSettings = (next: AppSettings) => {
    setSettings(next);
    saveAppSettings(next);
    showToast(
      next.orsApiKey
        ? 'API Key de OpenRouteService guardada.'
        : 'Ajustes guardados (modo OSRM + Demo).'
    );
  };

  const gearDoneCount = activeRoute.gearChecklist.filter((i) => i.checked).length;

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-slate-100 text-slate-900">
      {/* Top Navbar */}
      <header className="no-print z-30 flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-3 shadow-2xs sm:px-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-700 to-emerald-900 text-white shadow-sm">
            <Mountain className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-base font-extrabold tracking-tight text-slate-900 sm:text-lg">
                SendaPlan
              </h1>
              <span className="hidden rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200 sm:inline-block">
                Senderismo &amp; Travesías
              </span>
            </div>
            <p className="hidden text-[11px] text-slate-500 md:block">
              Asistente IA o modo manual · senderos verificados, fuentes, sitios top y GPX
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setWelcomeOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-800"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            <span className="hidden sm:inline">Nueva ruta (IA / Manual)</span>
            <span className="sm:hidden">Nueva</span>
          </button>

          <button
            type="button"
            onClick={() => setSettingsModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            title="Configurar API Key de OpenRouteService"
          >
            <Settings className="h-4 w-4 text-slate-500" />
            <span className="hidden md:inline">
              {settings.orsApiKey ? 'ORS Activa' : 'Ajustes API'}
            </span>
            {settings.orsApiKey && <span className="h-2 w-2 rounded-full bg-emerald-500" />}
          </button>
        </div>
      </header>

      {/* Mobile Pane Switcher */}
      <div className="no-print flex shrink-0 border-b border-slate-200 bg-white p-1.5 lg:hidden">
        <button
          type="button"
          onClick={() => setMobilePane('panel')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold transition ${
            mobilePane === 'panel' ? 'bg-emerald-700 text-white shadow-xs' : 'text-slate-600'
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Planificador y Etapas
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('map')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold transition ${
            mobilePane === 'map' ? 'bg-emerald-700 text-white shadow-xs' : 'text-slate-600'
          }`}
        >
          <MapIcon className="h-3.5 w-3.5" />
          Mapa y Desnivel
        </button>
      </div>

      {/* Main Split Workspace */}
      <div className="no-print flex min-h-0 flex-1 overflow-hidden">
        {/* Left Sidebar */}
        <aside
          className={`${
            mobilePane === 'panel' ? 'flex' : 'hidden'
          } w-full shrink-0 flex-col border-r border-slate-200 bg-white lg:flex lg:w-[420px] xl:w-[450px]`}
        >
          {/* Sidebar Navigation Tabs */}
          <div className="grid shrink-0 grid-cols-4 gap-1 border-b border-slate-200 bg-slate-50/70 p-1.5">
            <button
              type="button"
              onClick={() => setSidebarTab('plan')}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-2 text-[11px] font-bold transition ${
                sidebarTab === 'plan'
                  ? 'bg-white text-emerald-800 shadow-xs ring-1 ring-slate-200/80'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Compass className="h-4 w-4" />
              Planificar
            </button>
            <button
              type="button"
              onClick={() => setSidebarTab('stages')}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-2 text-[11px] font-bold transition ${
                sidebarTab === 'stages'
                  ? 'bg-white text-emerald-800 shadow-xs ring-1 ring-slate-200/80'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <RouteIcon className="h-4 w-4" />
              <span className="inline-flex items-center gap-1">
                Etapas
                <span className="rounded-full bg-emerald-600 px-1.5 text-[9px] text-white">
                  {activeRoute.stages.length}
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => setSidebarTab('gear')}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-2 text-[11px] font-bold transition ${
                sidebarTab === 'gear'
                  ? 'bg-white text-emerald-800 shadow-xs ring-1 ring-slate-200/80'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Backpack className="h-4 w-4" />
              <span className="inline-flex items-center gap-1">
                Equipo
                <span className="rounded-full bg-slate-700 px-1.5 text-[9px] text-white">
                  {gearDoneCount}/{activeRoute.gearChecklist.length}
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => setSidebarTab('saved')}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-2 text-[11px] font-bold transition ${
                sidebarTab === 'saved'
                  ? 'bg-white text-emerald-800 shadow-xs ring-1 ring-slate-200/80'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Bookmark className="h-4 w-4" />
              <span className="inline-flex items-center gap-1">
                Guardadas
                {savedRoutes.length > 0 && (
                  <span className="rounded-full bg-amber-500 px-1.5 text-[9px] text-white">
                    {savedRoutes.length}
                  </span>
                )}
              </span>
            </button>
          </div>

          {/* Sidebar Scrollable Content */}
          <div className="custom-scroll flex-1 overflow-y-auto p-4">
            {sidebarTab === 'plan' && (
              <div className="space-y-4">
                {/* Inline Mode Switcher: AI Easy vs Manual */}
                <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setPlannerMode('ai')}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
                      plannerMode === 'ai'
                        ? 'bg-emerald-700 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Bot className="h-3.5 w-3.5" />
                    Asistente IA fácil
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlannerMode('manual')}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
                      plannerMode === 'manual'
                        ? 'bg-slate-800 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    Modo manual
                  </button>
                </div>

                {plannerMode === 'ai' ? (
                  <AiEasyWizard
                    onComplete={(builtInput) => runRouteAnalysis(builtInput, true)}
                    onSwitchToManual={() => setPlannerMode('manual')}
                    analyzing={analyzing}
                  />
                ) : (
                  <RouteForm
                    value={formInput}
                    onChange={setFormInput}
                    onAnalyze={() => runRouteAnalysis(formInput, false)}
                    analyzing={analyzing}
                    pickMode={pickMode}
                    onSetPickMode={(m) => {
                      setPickMode(m);
                      if (m) setMobilePane('map');
                    }}
                  />
                )}
              </div>
            )}

            {sidebarTab === 'stages' && (
              <div className="space-y-3">
                {activeRoute.id === 'demo-guadarrama-lozoya' && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3 py-2 text-[11px] text-emerald-950">
                    <span>
                      <strong>Ejemplo precargado:</strong> explora las fuentes, enlaces o crea tu ruta con IA.
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setPlannerMode('ai');
                        setSidebarTab('plan');
                      }}
                      className="shrink-0 rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-800"
                    >
                      Usar IA
                    </button>
                  </div>
                )}

                <StageList
                  route={activeRoute}
                  selectedStageIndex={selectedStageIndex}
                  onSelectStage={setSelectedStageIndex}
                  onToggleStageMode={handleToggleStageMode}
                  onExportGpx={handleExportGpx}
                  onExportStageGpx={handleExportStageGpx}
                  exportingGpx={exportingGpx}
                  onOpenOfflineSummary={() => setOfflineModalOpen(true)}
                  onSaveRoute={handleSaveRoute}
                  onRenameRoute={handleRenameActiveRoute}
                  isSaved={isRouteSaved}
                />
              </div>
            )}

            {sidebarTab === 'gear' && (
              <GearChecklist
                route={activeRoute}
                onUpdateChecklist={handleUpdateChecklist}
              />
            )}

            {sidebarTab === 'saved' && (
              <SavedRoutesPanel
                savedRoutes={savedRoutes}
                activeRouteId={activeRoute.id}
                onLoadRoute={handleLoadRoute}
                onRenameRoute={handleRenameSavedRoute}
                onDeleteRoute={handleDeleteRoute}
                onLoadDemo={() => {
                  setActiveRoute(buildPreloadedDemoRoute());
                  setSidebarTab('stages');
                }}
              />
            )}
          </div>
        </aside>

        {/* Right Main Area: Interactive Map + Interactive Elevation Profile */}
        <main
          className={`${
            mobilePane === 'map' ? 'flex' : 'hidden'
          } min-w-0 flex-1 flex-col lg:flex`}
        >
          <div className="relative min-h-0 flex-1">
            <RouteMap
              route={activeRoute}
              selectedStageIndex={selectedStageIndex}
              onSelectStage={setSelectedStageIndex}
              visiblePoiCategories={visiblePois}
              onTogglePoiCategory={handleTogglePoiCategory}
              showOffRoute5km={showOffRoute5km}
              onToggleOffRoute5km={() => setShowOffRoute5km((v) => !v)}
              hoverPoint={hoverPoint}
              pickMode={pickMode}
              onCancelPickMode={() => setPickMode(null)}
              onMapClickPick={handleMapClickPick}
              draftStart={formInput.start}
              draftEnd={formInput.isCircular ? formInput.start : formInput.end}
            />
          </div>

          <div className="h-[205px] shrink-0 border-t border-slate-200 bg-white shadow-[0_-4px_16px_rgba(15,23,42,0.06)] sm:h-[215px]">
            <ElevationProfile
              route={activeRoute}
              selectedStageIndex={selectedStageIndex}
              onSelectStage={setSelectedStageIndex}
              onHoverPoint={setHoverPoint}
            />
          </div>
        </main>
      </div>

      {/* Initial Mode Selector Modal (AI Assistant vs Manual) */}
      <WelcomeModeModal
        open={welcomeOpen}
        onSelectAi={() => {
          setPlannerMode('ai');
          setSidebarTab('plan');
          setMobilePane('panel');
          setWelcomeOpen(false);
        }}
        onSelectManual={() => {
          setPlannerMode('manual');
          setSidebarTab('plan');
          setMobilePane('panel');
          setWelcomeOpen(false);
        }}
        onExploreDemo={() => {
          setSidebarTab('stages');
          setWelcomeOpen(false);
        }}
      />

      {/* Smart Assistant Doubts & Trail Verification Modal */}
      <AssistantModal
        open={assistantOpen}
        analysis={analysisContext}
        generating={generatingRoute}
        onClose={() => setAssistantOpen(false)}
        onConfirm={handleConfirmAssistant}
      />

      {/* Offline / Printable Summary Modal */}
      <OfflineSummaryModal
        open={offlineModalOpen}
        route={activeRoute}
        onClose={() => setOfflineModalOpen(false)}
        onExportGpx={handleExportGpx}
        onExportStageGpx={handleExportStageGpx}
      />

      {/* Settings Modal */}
      <SettingsModal
        open={settingsModalOpen}
        settings={settings}
        onSave={handleSaveSettings}
        onClose={() => setSettingsModalOpen(false)}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="no-print fixed bottom-5 left-1/2 z-[1300] -translate-x-1/2 rounded-full bg-slate-900/95 px-4 py-2 text-xs font-semibold text-white shadow-xl backdrop-blur">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
