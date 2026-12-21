import React, { useMemo, useState } from 'react';
import {
  MaputoDistrictId,
  Occurrence,
  PoliceStation,
  PriorityLevel,
} from '../../types';
import {
  MAPUTO_DISTRICTS,
  MAPUTO_VIEWBOX,
  latLngToSvg,
  svgToLatLng,
} from '../../data/maputoGeo';

interface MaputoVectorMapProps {
  occurrences: Occurrence[];
  stations: PoliceStation[];
  selectedDistrict: MaputoDistrictId | 'ALL';
  onSelectDistrict?: (d: MaputoDistrictId | 'ALL') => void;
  onPointClick?: (occ: Occurrence) => void;
  pickMode?: boolean;
  pickedCoords?: { lat: number; lng: number } | null;
  onPickCoords?: (coords: { lat: number; lng: number }) => void;
  compact?: boolean;
}

export const MaputoVectorMap: React.FC<MaputoVectorMapProps> = ({
  occurrences,
  stations,
  selectedDistrict,
  onSelectDistrict,
  onPointClick,
  pickMode = false,
  pickedCoords,
  onPickCoords,
  compact = false,
}) => {
  const [showPoints, setShowPoints] = useState(!pickMode);
  const [showDensity, setShowDensity] = useState(true);
  const [showStations, setShowStations] = useState(true);
  const [hoveredDistrict, setHoveredDistrict] = useState<MaputoDistrictId | null>(null);

  const countsByDistrict = useMemo(() => {
    const map: Record<MaputoDistrictId, { total: number; critical: number }> = {
      [MaputoDistrictId.KAMPFUMO]: { total: 0, critical: 0 },
      [MaputoDistrictId.NLHAMANKULU]: { total: 0, critical: 0 },
      [MaputoDistrictId.KAMAXAKENI]: { total: 0, critical: 0 },
      [MaputoDistrictId.KAMAVOTA]: { total: 0, critical: 0 },
      [MaputoDistrictId.KAMUBUKWANA]: { total: 0, critical: 0 },
      [MaputoDistrictId.KATEMBE]: { total: 0, critical: 0 },
      [MaputoDistrictId.KANYAKA]: { total: 0, critical: 0 },
    };
    for (const o of occurrences) {
      map[o.district].total += 1;
      if (o.priority === PriorityLevel.CRITICAL || o.priority === PriorityLevel.HIGH) {
        map[o.district].critical += 1;
      }
    }
    return map;
  }, [occurrences]);

  const maxDistrictCount = Math.max(
    1,
    ...Object.values(countsByDistrict).map((c) => c.total)
  );

  const getDensityFill = (id: MaputoDistrictId, isSelected: boolean, isHovered: boolean): string => {
    if (pickMode) {
      if (isSelected) return '#DBEAFE';
      if (isHovered) return '#E2E8F0';
      return '#F1F5F9';
    }
    if (!showDensity) {
      if (isSelected) return '#DBEAFE';
      if (isHovered) return '#E2E8F0';
      return '#F8FAFC';
    }
    const ratio = countsByDistrict[id].total / maxDistrictCount;
    if (ratio === 0) return '#F8FAFC';
    if (ratio < 0.28) return '#E0F2FE';
    if (ratio < 0.52) return '#BAE6FD';
    if (ratio < 0.76) return '#7DD3FC';
    return '#1D4ED8';
  };

  const getLabelColor = (id: MaputoDistrictId): string => {
    if (pickMode || !showDensity) return '#0F172A';
    const ratio = countsByDistrict[id].total / maxDistrictCount;
    return ratio >= 0.76 ? '#FFFFFF' : '#0F172A';
  };

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!pickMode || !onPickCoords) return;
    const svg = e.currentTarget;
    const rect = svg.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * MAPUTO_VIEWBOX.width;
    const y = ((e.clientY - rect.top) / rect.height) * MAPUTO_VIEWBOX.height;
    onPickCoords(svgToLatLng(x, y));
  };

  const hoveredInfo = hoveredDistrict ? countsByDistrict[hoveredDistrict] : null;
  const pickedSvg = pickedCoords ? latLngToSvg(pickedCoords.lat, pickedCoords.lng) : null;

  return (
    <div className="space-y-3">
      {/* Layer Toggles */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {!pickMode && (
            <>
              <button
                type="button"
                onClick={() => setShowDensity((v) => !v)}
                className={`min-h-[34px] px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors whitespace-nowrap ${
                  showDensity
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                Densidade
              </button>
              <button
                type="button"
                onClick={() => setShowPoints((v) => !v)}
                className={`min-h-[34px] px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors whitespace-nowrap ${
                  showPoints
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                Ocorrências ({occurrences.length})
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setShowStations((v) => !v)}
            className={`min-h-[34px] px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors whitespace-nowrap ${
              showStations
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            Esquadras ({stations.filter((s) => s.active).length})
          </button>
        </div>

        {selectedDistrict !== 'ALL' && onSelectDistrict && !pickMode && (
          <button
            type="button"
            onClick={() => onSelectDistrict('ALL')}
            className="text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap"
          >
            Limpar distrito ({selectedDistrict})
          </button>
        )}
      </div>

      {/* Vector SVG Map Container */}
      <div className="relative bg-sky-50 border border-slate-200 rounded-lg overflow-hidden">
        <svg
          viewBox={`0 0 ${MAPUTO_VIEWBOX.width} ${MAPUTO_VIEWBOX.height}`}
          className={`w-full block ${compact ? 'max-h-[290px]' : 'max-h-[385px]'} ${
            pickMode ? 'cursor-crosshair' : 'cursor-pointer'
          }`}
          role="img"
          aria-label="Mapa vetorial interativo dos 7 distritos municipais de Maputo"
          onClick={handleSvgClick}
        >
          {/* Subtle grid lines for spatial orientation */}
          <defs>
            <pattern id="bayGrid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#CBD5E1" strokeWidth="0.5" strokeOpacity="0.45" />
            </pattern>
          </defs>
          <rect width={MAPUTO_VIEWBOX.width} height={MAPUTO_VIEWBOX.height} fill="#E2EFF7" />
          <rect width={MAPUTO_VIEWBOX.width} height={MAPUTO_VIEWBOX.height} fill="url(#bayGrid)" />

          {/* Maputo Bay water label */}
          <text x="452" y="295" textAnchor="middle" fill="#475569" fontSize="11" fontWeight="600" letterSpacing="0.06em">
            BAÍA DE MAPUTO
          </text>
          <line x1="485" y1="70" x2="485" y2="450" stroke="#94A3B8" strokeWidth="1" strokeDasharray="4 4" />
          <text x="583" y="152" textAnchor="middle" fill="#475569" fontSize="9.5" fontWeight="600">
            Ilha da Inhaca (encarte)
          </text>

          {/* District Polygons */}
          {MAPUTO_DISTRICTS.map((d) => {
            const isSelected = selectedDistrict === d.id;
            const isHovered = hoveredDistrict === d.id;
            const fill = getDensityFill(d.id, isSelected, isHovered);

            return (
              <g
                key={d.id}
                onMouseEnter={() => setHoveredDistrict(d.id)}
                onMouseLeave={() => setHoveredDistrict(null)}
                onClick={(e) => {
                  if (pickMode) return;
                  e.stopPropagation();
                  if (onSelectDistrict) {
                    onSelectDistrict(selectedDistrict === d.id ? 'ALL' : d.id);
                  }
                }}
                role={pickMode ? undefined : 'button'}
                tabIndex={pickMode ? undefined : 0}
                aria-label={`Distrito ${d.id}: ${countsByDistrict[d.id].total} ocorrências`}
                onKeyDown={(e) => {
                  if (!pickMode && onSelectDistrict && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    onSelectDistrict(selectedDistrict === d.id ? 'ALL' : d.id);
                  }
                }}
              >
                <polygon
                  points={d.polygon}
                  fill={fill}
                  stroke={isSelected ? '#0F172A' : isHovered ? '#1E293B' : '#64748B'}
                  strokeWidth={isSelected ? 2.6 : isHovered ? 1.8 : 1.2}
                  strokeLinejoin="round"
                  className="transition-colors duration-150"
                />
              </g>
            );
          })}

          {/* Maputo–KaTembe Bridge */}
          <g pointerEvents="none">
            <line x1="256" y1="352" x2="246" y2="388" stroke="#0F172A" strokeWidth="3.2" strokeLinecap="round" />
            <line x1="256" y1="352" x2="246" y2="388" stroke="#F8FAFC" strokeWidth="1" strokeDasharray="3 3" />
            <text x="292" y="374" fill="#334155" fontSize="9" fontWeight="600">
              Ponte KaTembe
            </text>
          </g>

          {/* Occurrence points (drawn BEFORE district labels so labels stay readable) */}
          {showPoints && !pickMode &&
            occurrences.slice(0, 120).map((o) => {
              const p = latLngToSvg(o.lat, o.lng);
              const color =
                o.priority === PriorityLevel.CRITICAL
                  ? '#B91C1C'
                  : o.priority === PriorityLevel.HIGH
                  ? '#B45309'
                  : '#1D4ED8';
              return (
                <circle
                  key={o.id}
                  cx={p.x}
                  cy={p.y}
                  r={o.priority === PriorityLevel.CRITICAL ? 4.2 : 3.2}
                  fill={color}
                  stroke="#FFFFFF"
                  strokeWidth="1.2"
                  opacity={selectedDistrict === 'ALL' || selectedDistrict === o.district ? 0.9 : 0.22}
                  className="cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    onPointClick?.(o);
                  }}
                >
                  <title>{`${o.protocol} · ${o.neighborhood} (${o.district})`}</title>
                </circle>
              );
            })}

          {/* Police Stations / Posts */}
          {showStations &&
            stations
              .filter((s) => s.active)
              .map((s) => {
                const p = latLngToSvg(s.lat, s.lng);
                return (
                  <g key={s.id} pointerEvents="none">
                    <rect
                      x={p.x - 4.5}
                      y={p.y - 4.5}
                      width="9"
                      height="9"
                      rx="2"
                      fill="#0F172A"
                      stroke="#FFFFFF"
                      strokeWidth="1.3"
                    />
                    <path
                      d={`M ${p.x - 2} ${p.y} H ${p.x + 2} M ${p.x} ${p.y - 2} V ${p.y + 2}`}
                      stroke="#FFFFFF"
                      strokeWidth="1.1"
                    />
                    <title>{s.name}</title>
                  </g>
                );
              })}

          {/* District Labels rendered on top with crisp halo for daylight readability */}
          {MAPUTO_DISTRICTS.map((d) => {
            const labelColor = getLabelColor(d.id);
            const haloColor = labelColor === '#FFFFFF' ? '#0F172A' : '#FFFFFF';
            return (
              <g key={`lbl-${d.id}`} pointerEvents="none">
                <text
                  x={d.labelX}
                  y={d.labelY - 4}
                  textAnchor="middle"
                  fill={labelColor}
                  stroke={haloColor}
                  strokeWidth="3.2"
                  strokeLinejoin="round"
                  paintOrder="stroke fill"
                  fontSize="11.5"
                  fontWeight="700"
                >
                  {d.shortName}
                </text>
                {!pickMode && (
                  <text
                    x={d.labelX}
                    y={d.labelY + 11}
                    textAnchor="middle"
                    fill={labelColor}
                    stroke={haloColor}
                    strokeWidth="2.8"
                    strokeLinejoin="round"
                    paintOrder="stroke fill"
                    fontSize="10"
                    fontWeight="600"
                  >
                    {countsByDistrict[d.id].total} reg.
                  </text>
                )}
              </g>
            );
          })}

          {/* Location Picker Pin */}
          {pickMode && pickedSvg && (
            <g pointerEvents="none">
              <circle cx={pickedSvg.x} cy={pickedSvg.y} r="10" fill="#B91C1C" fillOpacity="0.22" />
              <circle cx={pickedSvg.x} cy={pickedSvg.y} r="5.5" fill="#B91C1C" stroke="#FFFFFF" strokeWidth="2" />
            </g>
          )}
        </svg>

        {/* Floating district hover summary */}
        {hoveredDistrict && hoveredInfo && !pickMode && (
          <div className="pointer-events-none absolute top-2.5 left-2.5 bg-white/95 border border-slate-300 rounded-md px-3 py-2 shadow-sm text-xs max-w-[210px]">
            <p className="font-bold text-slate-900">{hoveredDistrict}</p>
            <p className="text-slate-700 tabular-nums mt-0.5">
              {hoveredInfo.total} ocorrência(s) · {hoveredInfo.critical} alta/crítica
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">Clique para filtrar o painel</p>
          </div>
        )}

        {/* Compass rose / North */}
        <div className="pointer-events-none absolute top-2.5 right-2.5 bg-white/90 border border-slate-300 rounded px-2 py-1 text-[10px] font-bold text-slate-700">
          N ↑
        </div>
      </div>

      {/* Compact Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-600">
        {!pickMode ? (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-red-700" aria-hidden="true" />
              Crítica
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-700" aria-hidden="true" />
              Alta
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-blue-700" aria-hidden="true" />
              Média/Baixa
            </span>
          </>
        ) : (
          <span>Clique em qualquer zona do mapa para posicionar o marcador GPS local.</span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-slate-900 inline-block" aria-hidden="true" />
          Esquadra / Posto Policial
        </span>
      </div>

      {!pickMode && onSelectDistrict && (
        <div className="border-t border-slate-100 pt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <span className="text-slate-500 font-medium">Acesso rápido:</span>
          {MAPUTO_DISTRICTS.map((d) => {
            const active = selectedDistrict === d.id;
            return (
              <button
                key={`qf-${d.id}`}
                type="button"
                onClick={() => onSelectDistrict(active ? 'ALL' : d.id)}
                className={`tabular-nums whitespace-nowrap transition-colors ${
                  active
                    ? 'font-bold text-blue-700 underline underline-offset-2'
                    : 'text-slate-700 hover:text-slate-900 hover:underline'
                }`}
              >
                {d.shortName} ({countsByDistrict[d.id].total})
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
