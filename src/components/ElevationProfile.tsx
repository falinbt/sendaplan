import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowDownRight, ArrowUpRight, Clock, Gauge, Mountain } from 'lucide-react';
import type { HoverMapPoint, PlannedRoute } from '../types/route';
import { calculateMideEffort, formatDuration } from '../utils/geo';

interface ElevationProfileProps {
  route: PlannedRoute;
  selectedStageIndex: number | null;
  onSelectStage: (index: number | null) => void;
  onHoverPoint: (pt: HoverMapPoint | null) => void;
}

interface ChartDatum {
  distKm: number;
  ele: number;
  lat: number;
  lon: number;
  stageIndex: number;
  stageLabel: string;
}

export const ElevationProfile: React.FC<ElevationProfileProps> = ({
  route,
  selectedStageIndex,
  onSelectStage,
  onHoverPoint,
}) => {
  const { chartData, stageBoundaries, stats, activeColor } = useMemo(() => {
    const data: ChartDatum[] = [];
    const boundaries: Array<{ km: number; label: string }> = [];
    let offsetKm = 0;
    let totalGain = 0;
    let totalLoss = 0;
    let totalMinutes = 0;
    let minEle = Infinity;
    let maxEle = -Infinity;

    const stagesToPlot =
      selectedStageIndex !== null
        ? [{ stage: route.stages[selectedStageIndex], originalIdx: selectedStageIndex }]
        : route.stages.map((stage, originalIdx) => ({ stage, originalIdx }));

    stagesToPlot.forEach(({ stage, originalIdx }, plotIdx) => {
      if (!stage) return;
      const variant = stage.activeMode === 'trail' ? stage.trailVariant : stage.roadVariant;
      totalGain += variant.elevationGainM;
      totalLoss += variant.elevationLossM;
      totalMinutes += variant.estimatedMinutes;

      if (plotIdx > 0 && selectedStageIndex === null) {
        boundaries.push({ km: Number(offsetKm.toFixed(1)), label: `Día ${stage.dayNumber}` });
      }

      variant.points.forEach((pt, pIdx) => {
        if (plotIdx > 0 && pIdx === 0) return; // avoid duplicate boundary point
        const km = Number((offsetKm + pt.distKm).toFixed(2));
        if (pt.ele < minEle) minEle = pt.ele;
        if (pt.ele > maxEle) maxEle = pt.ele;
        data.push({
          distKm: km,
          ele: Math.round(pt.ele),
          lat: pt.lat,
          lon: pt.lon,
          stageIndex: originalIdx,
          stageLabel: `Día ${stage.dayNumber}`,
        });
      });

      offsetKm += variant.distanceKm;
    });

    const color =
      selectedStageIndex !== null && route.stages[selectedStageIndex]
        ? route.stages[selectedStageIndex].color
        : '#059669';

    return {
      chartData: data,
      stageBoundaries: boundaries,
      activeColor: color,
      stats: {
        distanceKm: Number(offsetKm.toFixed(1)),
        gainM: Math.round(totalGain),
        lossM: Math.round(totalLoss),
        minutes: totalMinutes,
        minEle: minEle === Infinity ? 0 : Math.round(minEle),
        maxEle: maxEle === -Infinity ? 0 : Math.round(maxEle),
        mide: calculateMideEffort(
          selectedStageIndex !== null ? totalMinutes : totalMinutes / Math.max(1, route.stages.length),
          selectedStageIndex !== null ? totalGain : totalGain / Math.max(1, route.stages.length)
        ),
      },
    };
  }, [route, selectedStageIndex]);

  const yDomain: [number, number] = [
    Math.max(0, Math.floor((stats.minEle - 80) / 50) * 50),
    Math.ceil((stats.maxEle + 100) / 50) * 50,
  ];

  return (
    <div className="flex h-full flex-col bg-white">
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
            <Mountain className="h-4 w-4 text-emerald-700" />
            Perfil de desnivel
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onSelectStage(null)}
              className={`rounded-md px-2 py-0.5 text-[11px] font-semibold transition ${
                selectedStageIndex === null
                  ? 'bg-emerald-700 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Completo
            </button>
            {route.stages.map((st, idx) => (
              <button
                key={st.id}
                type="button"
                onClick={() => onSelectStage(idx)}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold transition ${
                  selectedStageIndex === idx
                    ? 'text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
                style={selectedStageIndex === idx ? { backgroundColor: st.color } : undefined}
              >
                D{st.dayNumber}
              </button>
            ))}
          </div>
        </div>

        {/* Metrics strip */}
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="font-bold text-slate-800">{stats.distanceKm} km</span>
          <span className="inline-flex items-center gap-0.5 font-semibold text-emerald-700">
            <ArrowUpRight className="h-3.5 w-3.5" />+{stats.gainM} m
          </span>
          <span className="inline-flex items-center gap-0.5 font-semibold text-amber-700">
            <ArrowDownRight className="h-3.5 w-3.5" />-{stats.lossM} m
          </span>
          <span
            className="inline-flex items-center gap-1 font-medium text-slate-700"
            title="Tiempo estimado según regla de Naismith / MIDE"
          >
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            {formatDuration(stats.minutes)}
          </span>
          <span
            className="hidden items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 sm:inline-flex"
            title="Esfuerzo físico estimado en escala MIDE (1 suave – 5 muy exigente)"
          >
            <Gauge className="h-3 w-3 text-emerald-700" />
            MIDE {stats.mide}/5
          </span>
        </div>
      </div>

      {/* Chart Area */}
      <div className="relative min-h-[125px] flex-1 px-2 pt-2 pb-1">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={chartData}
            margin={{ top: 6, right: 14, left: 4, bottom: 0 }}
            onMouseMove={(state) => {
              const payload = state?.activePayload?.[0]?.payload as ChartDatum | undefined;
              if (payload) {
                onHoverPoint({
                  lat: payload.lat,
                  lon: payload.lon,
                  ele: payload.ele,
                  distKm: payload.distKm,
                  stageIndex: payload.stageIndex,
                });
              }
            }}
            onMouseLeave={() => onHoverPoint(null)}
          >
            <defs>
              <linearGradient id="elevGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={activeColor} stopOpacity={0.34} />
                <stop offset="95%" stopColor={activeColor} stopOpacity={0.04} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis
              dataKey="distKm"
              type="number"
              domain={['dataMin', 'dataMax']}
              tickFormatter={(v) => `${Number(v).toFixed(0)} km`}
              tick={{ fontSize: 10, fill: '#64748b' }}
              stroke="#cbd5e1"
            />
            <YAxis
              domain={yDomain}
              tickFormatter={(v) => `${v}m`}
              tick={{ fontSize: 10, fill: '#64748b' }}
              stroke="#cbd5e1"
              width={54}
            />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload || !payload.length) return null;
                const d = payload[0].payload as ChartDatum;
                return (
                  <div className="rounded-lg border border-slate-200 bg-slate-900/95 px-2.5 py-1.5 text-xs text-white shadow-lg">
                    <div className="font-semibold text-emerald-300">{d.stageLabel}</div>
                    <div>
                      Altitud: <strong>{d.ele} m</strong>
                    </div>
                    <div className="text-slate-300">Distancia: {d.distKm.toFixed(1)} km</div>
                  </div>
                );
              }}
            />
            {stageBoundaries.map((b) => (
              <ReferenceLine
                key={b.label}
                x={b.km}
                stroke="#94a3b8"
                strokeDasharray="4 4"
                label={{
                  value: b.label,
                  position: 'insideTopRight',
                  fill: '#475569',
                  fontSize: 10,
                  fontWeight: 600,
                }}
              />
            ))}
            <Area
              type="monotone"
              dataKey="ele"
              stroke={activeColor}
              strokeWidth={2.5}
              fill="url(#elevGradient)"
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
