/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  findCoupledHeatPower,
  type ApparatusShape,
  type BenchItem
} from '../../engines/assemblyEngine';
import { REAGENT_META, evaluateMixture, type ReagentId } from '../../engines/chemistryEngine';

export interface ActiveAdditionInfo {
  id: number;
  vesselId: string;
  reagentId: ReagentId;
  formula: string;
  name: string;
  state: 'liquid' | 'solid';
  color: string;
  side: 'left' | 'right';
  targetX: number;
  targetY: number;
  rimY: number;
  liquidTopY: number;
  deltaTempC: number;
  sourceBottleId?: string;
}

export function getVesselVolumeMl(item: BenchItem): number {
  if (item.contents.length === 0) return 0;
  let total = 0;
  for (const rId of item.contents) {
    const meta = REAGENT_META[rId];
    if (meta?.state === 'solid') continue;
    total += rId === 'water' ? 60 : 25;
  }
  if (total === 0) return 0;
  return Math.min(250, total);
}

export function getLiquidHeight(item: BenchItem): number {
  if (item.contents.length === 0) return 0;
  const volMl = getVesselVolumeMl(item);
  if (volMl <= 0) {
    // Only solids placed inside an otherwise dry vessel
    return Math.min(10, item.height * 0.1);
  }
  const minH = item.height * 0.24;
  const maxH = Math.min(item.height * 0.64, 72);
  const ratio = Math.min(1, volMl / 185);
  return minH + ratio * (maxH - minH);
}

interface DiyApparatusSvgProps {
  item: BenchItem;
  allItems: BenchItem[];
  isSelected: boolean;
  isDropTarget: boolean;
  receivingAddition?: ActiveAdditionInfo | null;
  isPouringBottle?: boolean;
  showLabels: boolean;
  onPointerDown: (e: React.PointerEvent, item: BenchItem) => void;
  onDoubleClick: (item: BenchItem) => void;
}

function findNearestVessel(sensor: BenchItem, allItems: BenchItem[]): BenchItem | null {
  let best: BenchItem | null = null;
  let bestDist = 175;
  for (const item of allItems) {
    if (item.category !== 'glassware') continue;
    const d = Math.hypot(item.x - sensor.x, item.y - sensor.y);
    if (d < bestDist) {
      bestDist = d;
      best = item;
    }
  }
  return best;
}

function resolveShape(item: BenchItem): ApparatusShape {
  if (item.shape) return item.shape;
  if (item.category === 'glassware') {
    if (item.catalogId.includes('flask')) return 'flask-conical';
    if (item.catalogId.includes('tube')) return 'test-tube';
    return 'beaker';
  }
  if (item.category === 'heating') {
    if (item.catalogId.includes('hotplate')) return 'hotplate';
    if (item.catalogId.includes('ice')) return 'ice-bath';
    return 'burner';
  }
  if (item.category === 'reagents') return 'reagent';
  if (item.category === 'sensors') return 'probe';
  if (item.category === 'physics') return 'weight';
  return 'generic-box';
}

export const DiyApparatusSvg: React.FC<DiyApparatusSvgProps> = ({
  item,
  allItems,
  isSelected,
  isDropTarget,
  receivingAddition = null,
  isPouringBottle = false,
  showLabels,
  onPointerDown,
  onDoubleClick
}) => {
  const shape = resolveShape(item);
  const w = item.width;
  const h = item.height;
  const hw = w / 2;

  const selectionRect = (isSelected || isDropTarget) && (
    <rect
      x={-hw - 5}
      y={-h - 6}
      width={w + 10}
      height={h + 12}
      rx="8"
      fill={isDropTarget ? 'rgba(13,148,136,0.12)' : 'none'}
      stroke="#0d9488"
      strokeWidth={isDropTarget ? '2.5' : '1.5'}
      strokeDasharray="4 3"
    />
  );

  // === GLASSWARE VESSELS ===
  if (item.category === 'glassware') {
    const rxn = evaluateMixture(item.contents);
    const volMl = getVesselVolumeMl(item);
    const hasLiquid = volMl > 0;
    const isBoiling = item.temperatureC >= 98.5 && findCoupledHeatPower(item, allItems) > 0;
    const liquidH = hasLiquid ? getLiquidHeight(item) : 0;
    const solidIds = item.contents.filter(r => REAGENT_META[r]?.state === 'solid');
    const isReceiving = Boolean(receivingAddition && receivingAddition.vesselId === item.instanceId);
    const liquidTransition: React.CSSProperties = {
      transition: 'fill 850ms ease, opacity 650ms ease, height 650ms cubic-bezier(0.22, 1, 0.36, 1), y 650ms cubic-bezier(0.22, 1, 0.36, 1)'
    };

    const meniscusHalfW =
      shape === 'flask-conical'
        ? Math.max(12, hw * 0.48)
        : shape === 'test-tube' || shape === 'cylinder'
          ? Math.max(7, hw - 7)
          : shape === 'flask-round'
            ? Math.max(12, hw * 0.6)
            : shape === 'beaker'
              ? Math.max(12, hw - 7)
              : 0;

    return (
      <g
        transform={`translate(${item.x}, ${item.y})`}
        onPointerDown={e => onPointerDown(e, item)}
        className="cursor-grab active:cursor-grabbing"
      >
        {selectionRect}

        {/* Subtle glowing rim ellipse when dragging a reagent over this vessel */}
        {isDropTarget && (
          <ellipse
            cx="0"
            cy={-h + 2}
            rx={Math.max(14, hw - 4)}
            ry="5.5"
            fill="rgba(20,184,166,0.22)"
            stroke="#0d9488"
            strokeWidth="2"
          />
        )}

        {/* Volumetric / Round-Bottom / Conical / Beaker / Tube / Cylinder / Burette / Funnel */}
        {shape === 'flask-conical' && (
          <>
            {hasLiquid && (
              <>
                <path
                  d={`M ${-hw + 8} -8 Q ${-hw + 8} 0 ${-hw + 16} 0 L ${hw - 16} 0 Q ${hw - 8} 0 ${hw - 8} -8 L ${hw * 0.48} -${liquidH} L ${-hw * 0.48} -${liquidH} Z`}
                  fill={rxn.liquidColor}
                  style={liquidTransition}
                />
                <ellipse
                  cx="0"
                  cy={-liquidH}
                  rx={meniscusHalfW}
                  ry="4"
                  fill="rgba(255,255,255,0.28)"
                  style={liquidTransition}
                />
              </>
            )}
            <path
              d={`M -14 -${h} L 14 -${h} L 14 -${h * 0.66} L ${hw - 4} -10 Q ${hw} 0 ${hw - 12} 0 L ${-hw + 12} 0 Q ${-hw} 0 ${-hw + 4} -10 L -14 -${h * 0.66} Z`}
              fill="url(#diyGlassGrad)"
              stroke="rgba(100,116,139,0.78)"
              strokeWidth="2"
            />
          </>
        )}

        {shape === 'flask-round' && (
          <>
            {hasLiquid && (
              <circle
                cx="0"
                cy={-h * 0.34}
                r={Math.min(hw * 0.68, Math.max(hw * 0.42, liquidH * 0.56))}
                fill={rxn.liquidColor}
                style={liquidTransition}
              />
            )}
            <rect x="-12" y={-h} width="24" height={h * 0.42} fill="url(#diyGlassGrad)" stroke="rgba(100,116,139,0.78)" strokeWidth="2" />
            <circle cx="0" cy={-h * 0.34} r={hw * 0.72} fill="url(#diyGlassGrad)" stroke="rgba(100,116,139,0.78)" strokeWidth="2" />
          </>
        )}

        {shape === 'flask-volumetric' && (
          <>
            {hasLiquid && (
              <ellipse cx="0" cy={-h * 0.25} rx={hw * 0.72} ry={h * 0.22} fill={rxn.liquidColor} style={liquidTransition} />
            )}
            <rect x="-7" y={-h} width="14" height={h * 0.56} fill="url(#diyGlassGrad)" stroke="rgba(100,116,139,0.78)" strokeWidth="1.8" />
            <line x1="-10" y1={-h * 0.65} x2="10" y2={-h * 0.65} stroke="#0d9488" strokeWidth="1.5" />
            <path
              d={`M -7 -${h * 0.45} L ${-hw + 6} 0 L ${hw - 6} 0 L 7 -${h * 0.45} Z`}
              fill="url(#diyGlassGrad)"
              stroke="rgba(100,116,139,0.78)"
              strokeWidth="2"
            />
          </>
        )}

        {(shape === 'test-tube' || shape === 'cylinder') && (
          <>
            {hasLiquid && (
              <>
                <rect
                  x={-hw + 6}
                  y={-liquidH - 2}
                  width={w - 12}
                  height={liquidH}
                  rx={shape === 'test-tube' ? hw - 6 : 2}
                  fill={rxn.liquidColor}
                  style={liquidTransition}
                />
                <ellipse
                  cx="0"
                  cy={-liquidH - 1}
                  rx={meniscusHalfW}
                  ry="2.8"
                  fill="rgba(255,255,255,0.34)"
                  style={liquidTransition}
                />
              </>
            )}
            <path
              d={
                shape === 'test-tube'
                  ? `M ${-hw + 5} -${h} L ${hw - 5} -${h} L ${hw - 5} -${hw - 5} A ${hw - 5} ${hw - 5} 0 0 1 ${-hw + 5} -${hw - 5} Z`
                  : `M ${-hw + 7} -${h} L ${hw - 7} -${h} L ${hw - 7} -6 L ${hw} 0 L ${-hw} 0 L ${-hw + 7} -6 Z`
              }
              fill="url(#diyGlassGrad)"
              stroke="rgba(100,116,139,0.78)"
              strokeWidth="2"
            />
            {shape === 'cylinder' &&
              [0.25, 0.45, 0.65, 0.85].map(frac => (
                <line
                  key={frac}
                  x1={-hw + 11}
                  y1={-h * frac}
                  x2={-hw + 20}
                  y2={-h * frac}
                  stroke="rgba(71,85,105,0.65)"
                  strokeWidth="1.2"
                />
              ))}
          </>
        )}

        {shape === 'burette' && (
          <>
            {hasLiquid && (
              <rect x="-7" y={-h * 0.72} width="14" height={h * 0.52} fill={rxn.liquidColor} style={liquidTransition} />
            )}
            <rect x="-8" y={-h} width="16" height={h - 24} fill="url(#diyGlassGrad)" stroke="rgba(100,116,139,0.8)" strokeWidth="1.8" />
            <rect x="-14" y="-26" width="28" height="6" rx="2" fill="#0d9488" />
            <path d="M -5 -20 L 5 -20 L 1 0 L -1 0 Z" fill="rgba(100,116,139,0.8)" />
            {[0.28, 0.42, 0.56, 0.7, 0.84].map(frac => (
              <line key={frac} x1="-6" y1={-h * frac} x2="2" y2={-h * frac} stroke="#475569" strokeWidth="1" />
            ))}
          </>
        )}

        {shape === 'pipette' && (
          <>
            <rect x="-5" y={-h + 18} width="10" height={h - 28} rx="2" fill="url(#diyGlassGrad)" stroke="rgba(100,116,139,0.8)" strokeWidth="1.5" />
            <rect x="-9" y={-h} width="18" height="20" rx="9" fill="#ef4444" opacity="0.82" />
            <path d="M -3 -10 L 3 -10 L 0 0 Z" fill="#64748b" />
          </>
        )}

        {shape === 'funnel' && (
          <>
            {hasLiquid && (
              <path d={`M ${-hw + 12} -${h * 0.82} L ${hw - 12} -${h * 0.82} L 8 -${h * 0.45} L -8 -${h * 0.45} Z`} fill={rxn.liquidColor} style={liquidTransition} />
            )}
            <path
              d={`M ${-hw + 4} -${h} L ${hw - 4} -${h} L 6 -${h * 0.36} L 6 0 L -6 0 L -6 -${h * 0.36} Z`}
              fill="url(#diyGlassGrad)"
              stroke="rgba(100,116,139,0.8)"
              strokeWidth="2"
            />
          </>
        )}

        {shape === 'condenser' && (
          <>
            <rect x={-hw} y={-h * 0.7} width={w} height={h * 0.42} rx="8" fill="rgba(186,230,253,0.45)" stroke="#38bdf8" strokeWidth="2" />
            <line x1={-hw - 8} y1={-h * 0.49} x2={hw + 8} y2={-h * 0.49} stroke="#64748b" strokeWidth="5" strokeLinecap="round" />
            <line x1={-hw + 18} y1={-h * 0.7} x2={-hw + 18} y2={-h} stroke="#0284c7" strokeWidth="3" />
            <line x1={hw - 18} y1={-h * 0.28} x2={hw - 18} y2="0" stroke="#0284c7" strokeWidth="3" />
          </>
        )}

        {(shape === 'dish' || shape === 'crucible' || shape === 'mortar') && (
          <>
            <path
              d={
                shape === 'dish'
                  ? `M ${-hw + 4} -${h} Q 0 6 ${hw - 4} -${h} Z`
                  : shape === 'crucible'
                    ? `M ${-hw + 4} -${h} L ${hw - 4} -${h} L ${hw - 12} 0 L ${-hw + 12} 0 Z`
                    : `M ${-hw + 4} -${h * 0.7} L ${hw - 4} -${h * 0.7} Q ${hw - 8} 0 0 0 Q ${-hw + 8} 0 ${-hw + 4} -${h * 0.7} Z`
              }
              fill={shape === 'dish' ? 'url(#diyGlassGrad)' : '#e2e8f0'}
              stroke="#64748b"
              strokeWidth="2"
            />
            {shape === 'mortar' && (
              <line x1="6" y1={-h * 0.45} x2={hw - 6} y2={-h} stroke="#94a3b8" strokeWidth="8" strokeLinecap="round" />
            )}
          </>
        )}

        {shape === 'beaker' && (
          <>
            {hasLiquid && (
              <>
                <rect
                  x={-hw + 6}
                  y={-liquidH - 2}
                  width={w - 12}
                  height={liquidH}
                  rx="4"
                  fill={rxn.liquidColor}
                  style={liquidTransition}
                />
                <ellipse
                  cx="0"
                  cy={-liquidH - 1}
                  rx={meniscusHalfW}
                  ry="4.2"
                  fill="rgba(255,255,255,0.32)"
                  style={liquidTransition}
                />
              </>
            )}
            <path
              d={`M ${-hw + 6} -${h - 4} L ${-hw + 6} -6 Q ${-hw + 6} 0 ${-hw + 12} 0 L ${hw - 12} 0 Q ${hw - 6} 0 ${hw - 6} -6 L ${hw - 6} -${h - 4}`}
              fill="url(#diyGlassGrad)"
              stroke="rgba(100,116,139,0.78)"
              strokeWidth="2"
            />
            <line x1={-hw + 2} y1={-h + 4} x2={hw - 2} y2={-h + 4} stroke="rgba(100,116,139,0.82)" strokeWidth="2.4" />
            {[0.24, 0.46, 0.68].map(frac => (
              <line key={frac} x1={-hw + 13} y1={-h * frac} x2={-hw + 24} y2={-h * frac} stroke="rgba(100,116,139,0.55)" strokeWidth="1.2" />
            ))}
          </>
        )}

        {/* Visible solid pieces resting inside vessel (nail, granules, ribbon, chips, powder, darting sodium) */}
        {solidIds.length > 0 && shape !== 'condenser' && shape !== 'pipette' && (
          <g>
            {solidIds.includes('fe') && (
              <g transform="rotate(-14 2 -11)">
                <rect x="-11" y="-12" width="22" height="3.2" rx="1.2" fill="#64748b" stroke="#334155" strokeWidth="0.6" />
                <rect x="-12" y="-14" width="2.8" height="7" rx="0.8" fill="#475569" />
              </g>
            )}
            {solidIds.includes('zn') && (
              <g fill="#94a3b8" stroke="#475569" strokeWidth="0.7">
                <polygon points="-11,-4 -7,-10 -2,-6 -5,-3" />
                <polygon points="3,-4 8,-11 13,-7 10,-3" />
                <polygon points="-3,-3 2,-7 6,-3" />
              </g>
            )}
            {solidIds.includes('mg') && (
              <path
                d="M -12 -8 C -7 -16, -2 -2, 3 -10 C 8 -18, 12 -4, 15 -9"
                fill="none"
                stroke="#e2e8f0"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
            )}
            {solidIds.includes('cu') && (
              <g fill="#c2410c" stroke="#7c2d12" strokeWidth="0.6">
                <circle cx="-8" cy="-5.5" r="3" />
                <circle cx="0" cy="-4.5" r="2.6" />
                <circle cx="8" cy="-6" r="3.1" />
              </g>
            )}
            {solidIds.includes('caco3') && (
              <g fill="#f8fafc" stroke="#cbd5e1" strokeWidth="0.8">
                <polygon points="-12,-3 -8,-9 -3,-8 -2,-3" />
                <polygon points="1,-3 5,-10 11,-7 9,-3" />
              </g>
            )}
            {solidIds.includes('sulfur') && (
              <path d="M -13 -2 Q 0 -13 13 -2 Z" fill="#facc15" opacity="0.92" />
            )}
            {solidIds.includes('carbon') && (
              <rect x="-10" y="-12" width="12" height="6" rx="1.2" transform="rotate(-12 -4 -9)" fill="#1e293b" />
            )}
            {solidIds.includes('na') && hasLiquid && (
              <g>
                <circle cx="0" cy={-liquidH - 2} r="3.8" fill="#e2e8f0" stroke="#64748b" strokeWidth="0.7" />
                <circle
                  cx="0"
                  cy={-liquidH - 2}
                  r="6"
                  fill="none"
                  stroke="#f8fafc"
                  strokeWidth="1.2"
                  className="animate-lab-meniscus-ripple"
                />
              </g>
            )}
          </g>
        )}

        {/* Active diffusion plume & surface impact ripple while reagent enters */}
        {isReceiving && receivingAddition && hasLiquid && (
          <g pointerEvents="none">
            <ellipse
              key={`plume-${receivingAddition.id}`}
              cx="0"
              cy={-liquidH + 4}
              rx={Math.max(8, meniscusHalfW * 0.45)}
              ry={Math.max(6, liquidH * 0.28)}
              fill={receivingAddition.color}
              opacity="0.7"
              className="animate-lab-plume"
            />
            <ellipse
              key={`ripple-${receivingAddition.id}`}
              cx="0"
              cy={-liquidH - 1}
              rx={Math.max(6, meniscusHalfW * 0.35)}
              ry="3"
              fill="none"
              stroke="rgba(255,255,255,0.88)"
              strokeWidth="1.6"
              className="animate-lab-meniscus-ripple"
            />
          </g>
        )}

        {rxn.hasPrecipitate && shape !== 'dish' && shape !== 'condenser' && shape !== 'pipette' && (
          <rect
            x={-Math.min(hw - 12, 30)}
            y="-10"
            width={Math.min(w - 24, 60)}
            height="8"
            rx="3"
            fill={rxn.precipitateColor ?? '#94a3b8'}
            opacity="0.92"
            style={liquidTransition}
          />
        )}

        {(rxn.hasBubbles || isBoiling) && (
          <g>
            {[-12, -2, 8, 16].map((bx, i) => (
              <circle
                key={i}
                cx={bx}
                cy={-16 - (i % 2) * 14}
                r={2.5 + (i % 2)}
                fill={rxn.bubbleColor ?? '#ffffff'}
                opacity="0.88"
                style={{ animation: `lab-rise ${0.9 + i * 0.2}s ease-in infinite` }}
              />
            ))}
          </g>
        )}

        {isBoiling && (
          <g opacity="0.65">
            {[-10, 0, 12].map((sx, i) => (
              <path
                key={i}
                d={`M ${sx} -${h + 2} Q ${sx + 7} -${h + 16} ${sx} -${h + 28}`}
                fill="none"
                stroke="#cbd5e1"
                strokeWidth="2.5"
                strokeLinecap="round"
                style={{ animation: `lab-rise ${1.4 + i * 0.25}s ease-out infinite` }}
              />
            ))}
          </g>
        )}

        {showLabels && (
          <text y="15" textAnchor="middle" fontSize="9.5" fill="currentColor" opacity="0.78" className="font-mono tabular-nums">
            {item.name.slice(0, 14)} · {volMl > 0 ? `${volMl}mL · ` : ''}{item.temperatureC.toFixed(0)}°C
          </text>
        )}
      </g>
    );
  }

  // === HEATING & COOLING ===
  if (item.category === 'heating') {
    return (
      <g
        transform={`translate(${item.x}, ${item.y})`}
        onPointerDown={e => onPointerDown(e, item)}
        onDoubleClick={() => onDoubleClick(item)}
        className="cursor-grab active:cursor-grabbing"
      >
        {selectionRect}
        {shape === 'burner' && (
          <>
            <rect x={-hw + 6} y="-12" width={w - 12} height="12" rx="4" fill="#334155" />
            <rect x="-9" y={-h + 18} width="18" height={h - 30} rx="2" fill="#64748b" />
            <rect x={-hw + 2} y={-h} width={w - 4} height="5" rx="2" fill="#475569" />
            <line x1={-hw + 8} y1={-h + 4} x2={-hw + 4} y2="0" stroke="#475569" strokeWidth="3" />
            <line x1={hw - 8} y1={-h + 4} x2={hw - 4} y2="0" stroke="#475569" strokeWidth="3" />
            {item.isOn && (
              <g style={{ animation: 'lab-rise 0.9s ease-in-out infinite alternate' }}>
                <path d={`M 0 -${h + 18} Q 11 -${h - 4} 0 -${h - 18} Q -11 -${h - 4} 0 -${h + 18} Z`} fill="rgba(56,189,248,0.82)" />
                <path d={`M 0 -${h + 8} Q 5 -${h - 6} 0 -${h - 18} Q -5 -${h - 6} 0 -${h + 8} Z`} fill="rgba(224,242,254,0.95)" />
              </g>
            )}
          </>
        )}
        {shape === 'hotplate' && (
          <>
            <rect x={-hw + 2} y={-h + 6} width={w - 4} height={h - 6} rx="5" fill="#1e293b" />
            <rect x={-hw + 8} y={-h} width={w - 16} height="8" rx="3" fill={item.isOn ? '#ea580c' : '#64748b'} />
            <circle cx={hw - 20} cy={-h / 2 + 4} r="6" fill={item.isOn ? '#f97316' : '#475569'} />
            <text x={-hw + 14} y={-h / 2 + 8} fontSize="10" fill="#e2e8f0" className="font-mono">
              {item.isOn ? 'ON' : 'OFF'}
            </text>
          </>
        )}
        {shape === 'ice-bath' && (
          <>
            <rect x={-hw + 2} y={-h} width={w - 4} height={h} rx="6" fill="rgba(186,230,253,0.78)" stroke="#38bdf8" strokeWidth="2" />
            <rect x={-hw + 14} y={-h + 8} width="18" height="14" rx="2" fill="rgba(240,249,255,0.92)" transform={`rotate(-8 ${-hw + 23} ${-h + 15})`} />
            <rect x="-8" y={-h + 6} width="20" height="14" rx="2" fill="rgba(240,249,255,0.92)" transform={`rotate(6 2 ${-h + 13})`} />
            <rect x={hw - 34} y={-h + 10} width="18" height="14" rx="2" fill="rgba(240,249,255,0.92)" transform={`rotate(-5 ${hw - 25} ${-h + 17})`} />
          </>
        )}
        {(shape === 'oven' || shape === 'dish') && (
          <>
            <rect x={-hw + 2} y={-h} width={w - 4} height={h} rx="6" fill="#334155" stroke="#64748b" strokeWidth="2" />
            <rect x={-hw + 12} y={-h + 12} width={w - 36} height={h - 24} rx="4" fill={item.isOn ? '#7c2d12' : '#0f172a'} stroke="#94a3b8" strokeWidth="1.5" />
            <circle cx={hw - 12} cy={-h + 18} r="4" fill={item.isOn ? '#f97316' : '#475569'} />
          </>
        )}
        {showLabels && (
          <text y="15" textAnchor="middle" fontSize="9.5" fill="currentColor" opacity="0.72" className="font-mono">
            {item.name.slice(0, 14)} {item.isOn ? '· ON' : '· OFF'}
          </text>
        )}
      </g>
    );
  }

  // === REAGENTS ===
  if (item.category === 'reagents' && item.reagentId) {
    const meta = REAGENT_META[item.reagentId];
    return (
      <g
        transform={`translate(${item.x}, ${item.y})`}
        onPointerDown={e => onPointerDown(e, item)}
        className="cursor-grab active:cursor-grabbing"
        style={{ opacity: isPouringBottle ? 0.25 : 1, transition: 'opacity 180ms ease' }}
      >
        {selectionRect}
        <rect x="-11" y={-h} width="22" height="14" rx="2" fill="#334155" />
        <rect x="-22" y={-h + 14} width="44" height={h - 14} rx="6" fill={meta.state === 'solid' ? '#cbd5e1' : meta.color} stroke="#475569" strokeWidth="1.6" />
        <rect x="-19" y={-h + 26} width="38" height="24" rx="2" fill="#f8fafc" opacity="0.94" />
        <text x="0" y={-h + 41} textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#0f172a" className="font-mono">
          {meta.formula.slice(0, 6)}
        </text>
        {showLabels && (
          <text y="14" textAnchor="middle" fontSize="9" fill="currentColor" opacity="0.7" className="font-mono">
            {meta.state === 'solid' ? 'Drop' : 'Pour'}
          </text>
        )}
      </g>
    );
  }

  // === SENSORS, PROBES & METERS ===
  if (shape === 'probe') {
    const nearest = findNearestVessel(item, allItems);
    const rxn = nearest ? evaluateMixture(nearest.contents) : null;
    const reading = nearest && rxn
      ? item.catalogId === 'thermometer'
        ? `${nearest.temperatureC.toFixed(0)}°C`
        : item.catalogId === 'ph-meter'
          ? `pH ${rxn.pH.toFixed(1)}`
          : '8.2'
      : '--';
    return (
      <g transform={`translate(${item.x}, ${item.y})`} onPointerDown={e => onPointerDown(e, item)} className="cursor-grab active:cursor-grabbing">
        {selectionRect}
        <rect x="-20" y={-h + 4} width="40" height="44" rx="5" fill="#1e293b" stroke="#475569" strokeWidth="1.5" />
        <rect x="-15" y={-h + 12} width="30" height="18" rx="2" fill="#0f172a" />
        <text x="0" y={-h + 24} textAnchor="middle" fontSize="8.5" fill="#2dd4bf" className="font-mono tabular-nums font-bold">
          {reading}
        </text>
        <rect x="-3" y={-h + 48} width="6" height={h - 48} rx="3" fill="#94a3b8" />
        {showLabels && <text y="14" textAnchor="middle" fontSize="9" fill="currentColor" opacity="0.72" className="font-mono">{item.name.slice(0, 12)}</text>}
      </g>
    );
  }

  // === ALL OTHER WORLD APPARATUS (Physics, Electricity, Optics, Biology, Support, Safety) ===
  return (
    <g
      transform={`translate(${item.x}, ${item.y})`}
      onPointerDown={e => onPointerDown(e, item)}
      onDoubleClick={() => onDoubleClick(item)}
      className="cursor-grab active:cursor-grabbing"
    >
      {selectionRect}

      {shape === 'weight' && (
        <>
          <circle cx="0" cy={-h + 8} r="7" fill="url(#diyBrassGrad)" />
          <path d={`M ${-hw + 2} 0 L ${-hw + 8} -${h - 14} L ${hw - 8} -${h - 14} L ${hw - 2} 0 Z`} fill="url(#diyBrassGrad)" stroke="#78350f" strokeWidth="1.5" />
          <text x="0" y="-17" textAnchor="middle" fontSize="10" fontWeight="700" fill="#fef3c7" className="font-mono">1 kg</text>
        </>
      )}

      {shape === 'magnet' && (
        <>
          <rect x={-hw + 2} y={-h + 2} width={w / 2 - 2} height={h - 4} rx="3" fill="#dc2626" />
          <rect x="0" y={-h + 2} width={w / 2 - 2} height={h - 4} rx="3" fill="#2563eb" />
          <text x={-hw / 2} y={-h / 2 + 5} textAnchor="middle" fontSize="12" fontWeight="700" fill="#fff" className="font-mono">N</text>
          <text x={hw / 2} y={-h / 2 + 5} textAnchor="middle" fontSize="12" fontWeight="700" fill="#fff" className="font-mono">S</text>
        </>
      )}

      {shape === 'prism' && (
        <>
          <line x1={-hw - 22} y1={-h * 0.4} x2={-10} y2={-h * 0.4} stroke="#f8fafc" strokeWidth="3" />
          <polygon points={`0,-${h} -${hw},0 ${hw},0`} fill="rgba(186,230,253,0.45)" stroke="#38bdf8" strokeWidth="2.2" />
          <line x1="10" y1={-h * 0.45} x2={hw + 24} y2={-h * 0.58} stroke="#ef4444" strokeWidth="2" />
          <line x1="10" y1={-h * 0.4} x2={hw + 24} y2={-h * 0.4} stroke="#22c55e" strokeWidth="2" />
          <line x1="10" y1={-h * 0.35} x2={hw + 24} y2={-h * 0.22} stroke="#3b82f6" strokeWidth="2" />
        </>
      )}

      {shape === 'lens' && (
        <ellipse cx="0" cy={-h / 2} rx={hw * 0.55} ry={h / 2} fill="rgba(186,230,253,0.52)" stroke="#0284c7" strokeWidth="2.2" />
      )}

      {shape === 'mirror' && (
        <>
          <rect x="-5" y={-h} width="10" height={h} rx="2" fill="#e2e8f0" stroke="#475569" strokeWidth="2" />
          {[12, 28, 44, 60, 76].map(y => (
            <line key={y} x1="5" y1={-y} x2="13" y2={-y + 8} stroke="#64748b" strokeWidth="1.5" />
          ))}
        </>
      )}

      {shape === 'laser' && (
        <>
          <rect x={-hw} y={-h + 8} width={w - 14} height={h - 14} rx="5" fill="#1e293b" stroke="#475569" strokeWidth="2" />
          <rect x={hw - 14} y={-h / 2 - 4} width="12" height="10" fill="#64748b" />
          <line x1={hw} y1={-h / 2 + 1} x2={hw + 48} y2={-h / 2 + 1} stroke="#ef4444" strokeWidth="3" opacity="0.85" />
        </>
      )}

      {shape === 'microscope' && (
        <>
          <rect x={-hw + 8} y="-12" width={w - 16} height="12" rx="4" fill="#334155" />
          <path d={`M ${hw - 18} -12 Q ${hw - 4} -${h * 0.55} 6 -${h * 0.72}`} fill="none" stroke="#475569" strokeWidth="10" strokeLinecap="round" />
          <rect x="-24" y={-h * 0.4} width="44" height="6" rx="2" fill="#0f172a" />
          <rect x="-12" y={-h} width="18" height={h * 0.52} rx="3" fill="#e2e8f0" stroke="#334155" strokeWidth="2" transform="rotate(-14 -3 -80)" />
        </>
      )}

      {shape === 'oscilloscope' && (
        <>
          <rect x={-hw} y={-h} width={w} height={h} rx="7" fill="#1e293b" stroke="#475569" strokeWidth="2" />
          <rect x={-hw + 8} y={-h + 10} width={w * 0.62} height={h - 22} rx="4" fill="#052e16" stroke="#10b981" strokeWidth="1.5" />
          <path
            d={`M ${-hw + 12} ${-h / 2} Q ${-hw + 26} ${-h / 2 - 22} ${-hw + 40} ${-h / 2} T ${-hw + 68} ${-h / 2}`}
            fill="none"
            stroke="#34d399"
            strokeWidth="2.2"
          />
          <circle cx={hw - 18} cy={-h + 24} r="6" fill="#64748b" />
          <circle cx={hw - 18} cy={-h + 46} r="6" fill="#64748b" />
        </>
      )}

      {shape === 'meter' && (
        <>
          <rect x={-hw + 2} y={-h + 2} width={w - 4} height={h - 4} rx="8" fill="#1e293b" stroke="#64748b" strokeWidth="2" />
          <path d={`M ${-hw + 14} ${-h * 0.48} A ${hw - 14} ${hw - 14} 0 0 1 ${hw - 14} ${-h * 0.48}`} fill="#f8fafc" />
          <line x1="0" y1={-h * 0.46} x2="12" y2={-h * 0.72} stroke="#ef4444" strokeWidth="2" />
          <text x="0" y="-12" textAnchor="middle" fontSize="9" fill="#38bdf8" className="font-mono font-bold">
            {item.name.slice(0, 6)}
          </text>
        </>
      )}

      {shape === 'supply' && (
        <>
          <rect x={-hw} y={-h} width={w} height={h} rx="7" fill="#0f172a" stroke="#64748b" strokeWidth="2" />
          <rect x={-hw + 10} y={-h + 12} width={w - 20} height="22" rx="3" fill="#020617" />
          <text x="0" y={-h + 27} textAnchor="middle" fontSize="11" fill="#2dd4bf" className="font-mono font-bold">12.0 V</text>
          <circle cx={-hw + 24} cy="-16" r="6" fill="#ef4444" />
          <circle cx={hw - 24} cy="-16" r="6" fill="#334155" stroke="#94a3b8" strokeWidth="1.5" />
        </>
      )}

      {shape === 'resistor' && (
        <>
          <rect x={-hw} y={-h + 8} width={w} height={h - 14} rx="5" fill="#d6d3d1" stroke="#575148" strokeWidth="2" />
          {['#b45309', '#0f172a', '#dc2626', '#ca8a04'].map((c, idx) => (
            <rect key={idx} x={-hw + 16 + idx * 14} y={-h + 10} width="6" height={h - 18} fill={c} />
          ))}
        </>
      )}

      {shape === 'bulb' && (
        <>
          <circle cx="0" cy={-h + 26} r="22" fill="#fef08a" opacity="0.88" stroke="#f59e0b" strokeWidth="2" />
          <rect x="-12" y="-26" width="24" height="26" rx="4" fill="#64748b" />
        </>
      )}

      {shape === 'switch' && (
        <>
          <rect x={-hw} y="-12" width={w} height="12" rx="3" fill="#475569" />
          <line x1={-hw + 14} y1="-12" x2={hw - 16} y2={-h + 10} stroke="#cbd5e1" strokeWidth="4" strokeLinecap="round" />
          <circle cx={hw - 16} cy={-h + 10} r="5" fill="#ef4444" />
        </>
      )}

      {shape === 'coil' && (
        <>
          <rect x={-hw + 4} y={-h + 8} width={w - 8} height={h - 14} rx="6" fill="#7c2d12" stroke="#c2410c" strokeWidth="2" />
          {[-24, -12, 0, 12, 24].map(ox => (
            <line key={ox} x1={ox} y1={-h + 10} x2={ox} y2="-8" stroke="#fdba74" strokeWidth="3" />
          ))}
        </>
      )}

      {shape === 'balance' && (
        <>
          <rect x={-hw + 4} y="-28" width={w - 8} height="28" rx="5" fill="#e2e8f0" stroke="#64748b" strokeWidth="2" />
          <rect x={-hw + 12} y={-h} width={w - 24} height={h - 28} rx="3" fill="rgba(224,242,253,0.4)" stroke="#94a3b8" strokeWidth="1.5" />
          <rect x="-24" y="-34" width="48" height="6" rx="2" fill="#475569" />
          <text x="0" y="-10" textAnchor="middle" fontSize="10" fill="#0d9488" className="font-mono font-bold">0.000 g</text>
        </>
      )}

      {shape === 'stand' && (
        <>
          <rect x={-hw + 4} y="-10" width={w - 8} height="10" rx="3" fill="#334155" />
          <rect x="-4" y={-h} width="8" height={h - 10} fill="#64748b" />
          <rect x="-4" y={-h + 34} width={hw + 6} height="8" rx="2" fill="#475569" />
        </>
      )}

      {shape === 'centrifuge' && (
        <>
          <rect x={-hw} y={-h + 12} width={w} height={h - 12} rx="8" fill="#cbd5e1" stroke="#475569" strokeWidth="2" />
          <rect x={-hw + 8} y={-h + 6} width={w - 16} height="10" rx="4" fill="#0d9488" />
          <text x="0" y="-20" textAnchor="middle" fontSize="10" fill="#0f172a" className="font-mono font-bold">RPM</text>
        </>
      )}

      {shape === 'gel' && (
        <>
          <rect x={-hw} y={-h + 10} width={w} height={h - 10} rx="6" fill="rgba(186,230,253,0.55)" stroke="#0284c7" strokeWidth="2" />
          {[-28, -10, 10, 28].map(x => (
            <rect key={x} x={x - 5} y={-h + 26} width="10" height="4" fill="#1e3a8a" />
          ))}
        </>
      )}

      {shape === 'model-dna' && (
        <>
          <path d={`M -16 -${h} Q 16 -${h * 0.75} -16 -${h * 0.5} T -16 0`} fill="none" stroke="#0d9488" strokeWidth="4" />
          <path d={`M 16 -${h} Q -16 -${h * 0.75} 16 -${h * 0.5} T 16 0`} fill="none" stroke="#6366f1" strokeWidth="4" />
          {[0.2, 0.35, 0.5, 0.65, 0.8].map(f => (
            <line key={f} x1="-12" y1={-h * f} x2="12" y2={-h * f} stroke="#94a3b8" strokeWidth="2" />
          ))}
        </>
      )}

      {shape === 'pendulum' && (
        <>
          <line x1={-hw + 10} y1={-h} x2={hw - 10} y2={-h} stroke="#334155" strokeWidth="5" />
          <line x1="0" y1={-h} x2="14" y2="-20" stroke="#64748b" strokeWidth="2" />
          <circle cx="14" cy="-16" r="14" fill="url(#diyBrassGrad)" />
        </>
      )}

      {shape === 'spring' && (
        <>
          <rect x="-14" y={-h} width="28" height="44" rx="4" fill="#e2e8f0" stroke="#475569" strokeWidth="1.5" />
          <path d={`M 0 -${h - 44} L -8 -${h - 56} L 8 -${h - 68} L -8 -${h - 80} L 0 -18`} fill="none" stroke="#475569" strokeWidth="2.5" />
          <circle cx="0" cy="-10" r="8" fill="#0d9488" />
        </>
      )}

      {shape === 'pulley' && (
        <>
          <circle cx="0" cy={-h + 26} r="22" fill="#94a3b8" stroke="#334155" strokeWidth="3" />
          <circle cx="0" cy={-h + 26} r="6" fill="#1e293b" />
          <line x1="-22" y1={-h + 26} x2="-22" y2="0" stroke="#475569" strokeWidth="2.5" />
          <line x1="22" y1={-h + 26} x2="22" y2="-18" stroke="#475569" strokeWidth="2.5" />
        </>
      )}

      {shape === 'safety' && (
        <>
          <rect x={-hw + 4} y={-h + 6} width={w - 8} height={h - 6} rx="8" fill="#059669" opacity="0.88" stroke="#047857" strokeWidth="2" />
          <text x="0" y={-h / 2 + 6} textAnchor="middle" fontSize="14" fontWeight="700" fill="#ffffff">+</text>
        </>
      )}

      {(shape === 'generic-box' || shape === 'pipette' || shape === 'condenser' || shape === 'dish' || shape === 'reagent') && (
        <>
          <rect x={-hw + 2} y={-h + 2} width={w - 4} height={h - 2} rx="5" fill="#475569" stroke="#334155" strokeWidth="1.8" />
          <text x="0" y={-h / 2 + 4} textAnchor="middle" fontSize="9.5" fill="#f8fafc" className="font-mono font-semibold">
            {item.name.slice(0, 10)}
          </text>
        </>
      )}

      {showLabels && (
        <text y="15" textAnchor="middle" fontSize="9" fill="currentColor" opacity="0.72" className="font-mono">
          {item.name.slice(0, 16)}
        </text>
      )}
    </g>
  );
};
