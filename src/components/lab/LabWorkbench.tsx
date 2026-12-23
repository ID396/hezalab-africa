/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Grid3X3,
  Tag,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Maximize2
} from 'lucide-react';

export interface WorkbenchTab {
  id: string;
  label: string;
}

interface LabWorkbenchProps {
  /** Experiment apparatus label shown subtly in top-left of canvas */
  stageTitle: string;
  /** Short subtitle or formula shown beside stageTitle */
  stageSubtitle?: string;
  /** Current state indicator (non-hue-only text + optional semantic tone) */
  statusLabel?: string;
  statusTone?: 'nominal' | 'active' | 'warning' | 'idle';
  /** Left apparatus / reagent / specimen cabinet contents */
  shelfTitle?: string;
  shelfContent: React.ReactNode;
  /** Optional selector rendered above the inspector tabs (e.g., Physics / Chemistry / Biology) */
  inspectorHeaderSlot?: React.ReactNode;
  /** Right inspector / controls / data / guide tabs */
  inspectorTabs?: WorkbenchTab[];
  activeInspectorTab?: string;
  onInspectorTabChange?: (id: string) => void;
  inspectorContent: React.ReactNode;
  /** Floating bottom-center action buttons on the canvas (NOBOOK toolbar) */
  toolbarActions?: React.ReactNode;
  /** Whether the canvas stage itself handles zoom internally (e.g., Three.js WebGL) */
  disableCanvasZoom?: boolean;
  /** Hide grid overlay by default (e.g., microscope eyepiece or 3D viewport) */
  defaultShowGrid?: boolean;
  /** Optional class override for stage surface (e.g. dark optics bench) */
  stageSurface?: 'bench' | 'optics' | 'dark';
  /** Expose labels toggle state to render prop */
  children: (opts: { showLabels: boolean; showGrid: boolean; zoom: number }) => React.ReactNode;
}

const STATUS_STYLES: Record<NonNullable<LabWorkbenchProps['statusTone']>, string> = {
  nominal: 'text-emerald-700 dark:text-emerald-300',
  active: 'text-sky-700 dark:text-sky-300',
  warning: 'text-amber-700 dark:text-amber-300',
  idle: 'text-slate-600 dark:text-slate-300'
};

const STATUS_GLYPHS: Record<NonNullable<LabWorkbenchProps['statusTone']>, string> = {
  nominal: '●',
  active: '▶',
  warning: '▲',
  idle: '○'
};

export const LabWorkbench: React.FC<LabWorkbenchProps> = ({
  stageTitle,
  stageSubtitle,
  statusLabel,
  statusTone = 'idle',
  shelfTitle = 'Apparatus Shelf',
  shelfContent,
  inspectorHeaderSlot,
  inspectorTabs,
  activeInspectorTab,
  onInspectorTabChange,
  inspectorContent,
  toolbarActions,
  disableCanvasZoom = false,
  defaultShowGrid = true,
  stageSurface = 'bench',
  children
}) => {
  const [shelfOpen, setShelfOpen] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [showGrid, setShowGrid] = useState(defaultShowGrid);
  const [showLabels, setShowLabels] = useState(true);
  const [zoom, setZoom] = useState(1);

  const stageBgClass =
    stageSurface === 'optics'
      ? 'bg-slate-950 text-slate-100'
      : stageSurface === 'dark'
        ? 'bg-[#0b1324] text-slate-100'
        : 'bg-gradient-to-b from-[#edf2f7] via-[#f4f7fb] to-[#e2e9f2] dark:from-[#0f172a] dark:via-[#111c33] dark:to-[#0b1222] text-slate-900 dark:text-slate-100';

  const benchEdgeClass =
    stageSurface === 'optics' || stageSurface === 'dark'
      ? 'bg-gradient-to-t from-slate-900 via-slate-800/80 to-slate-700/30 border-t border-slate-700/70'
      : 'bg-gradient-to-t from-slate-300/90 via-slate-200/80 to-white/60 dark:from-slate-900 dark:via-slate-800/90 dark:to-slate-700/40 border-t border-slate-300 dark:border-slate-700/80';

  const hudBgClass =
    stageSurface === 'optics' || stageSurface === 'dark'
      ? 'bg-slate-900/90 border-slate-700/80 text-slate-200'
      : 'bg-white/92 dark:bg-slate-900/92 border-slate-200/90 dark:border-slate-700/80 text-slate-700 dark:text-slate-200';

  const handleResetView = () => {
    setZoom(1);
    setShowGrid(defaultShowGrid);
    setShowLabels(true);
  };

  return (
    <div className="flex flex-col lg:flex-row w-full min-h-[600px] lg:h-[calc(100vh-8.25rem)] lg:min-h-[600px] lg:max-h-[900px] rounded-none lg:rounded-xl overflow-hidden border-y lg:border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
      {/* Left Collapsible Apparatus Cabinet */}
      <aside
        aria-label={shelfTitle}
        className={`shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 bg-[#f8fafc] dark:bg-slate-900 flex flex-col transition-all duration-200 ${
          shelfOpen ? 'lg:w-60 xl:w-64' : 'lg:w-11'
        }`}
      >
        <div className="h-10 px-3 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
          {shelfOpen && (
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 tracking-wide whitespace-nowrap truncate">
              {shelfTitle}
            </span>
          )}
          <button
            type="button"
            onClick={() => setShelfOpen(v => !v)}
            className="p-1 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
            title={shelfOpen ? 'Collapse apparatus shelf' : 'Expand apparatus shelf'}
            aria-label={shelfOpen ? 'Collapse apparatus shelf' : 'Expand apparatus shelf'}
          >
            {shelfOpen ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
          </button>
        </div>

        {shelfOpen && (
          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {shelfContent}
          </div>
        )}
      </aside>

      {/* Center Dominant Interactive Lab Bench Stage */}
      <section
        aria-label={stageTitle}
        className={`relative flex-1 min-h-[420px] lg:min-h-0 flex flex-col overflow-hidden ${stageBgClass}`}
      >
        {/* Subtle Overhead Lab Lighting Pool */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              stageSurface === 'optics' || stageSurface === 'dark'
                ? 'radial-gradient(ellipse 75% 60% at 50% 30%, rgba(56, 189, 248, 0.08), transparent 70%)'
                : 'radial-gradient(ellipse 80% 60% at 50% 18%, rgba(255, 255, 255, 0.72), transparent 68%)'
          }}
        />

        {/* Engineering / Lab Grid Overlay */}
        {showGrid && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                stageSurface === 'optics' || stageSurface === 'dark'
                  ? 'linear-gradient(rgba(148, 163, 184, 0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(148, 163, 184, 0.08) 1px, transparent 1px)'
                  : 'linear-gradient(rgba(100, 116, 139, 0.09) 1px, transparent 1px), linear-gradient(90deg, rgba(100, 116, 139, 0.09) 1px, transparent 1px)',
              backgroundSize: '28px 28px'
            }}
          />
        )}

        {/* Realistic Subtle Benchtop Horizon Edge */}
        {stageSurface === 'bench' && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-0 bottom-0 h-14 ${benchEdgeClass}`}
          />
        )}

        {/* Top-Left Minimal Stage Title & Live Instrument Status (zero pills) */}
        <div className="relative z-10 flex items-center justify-between gap-4 px-4 pt-3 pb-1 pointer-events-none">
          <div className="flex items-center gap-2 min-w-0 text-xs">
            <span
              className={`font-semibold truncate ${
                stageSurface === 'optics' || stageSurface === 'dark'
                  ? 'text-white'
                  : 'text-slate-900 dark:text-white'
              }`}
            >
              {stageTitle}
            </span>
            {stageSubtitle && (
              <>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <span
                  className={`font-mono text-[11px] truncate ${
                    stageSurface === 'optics' || stageSurface === 'dark'
                      ? 'text-slate-300'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {stageSubtitle}
                </span>
              </>
            )}
          </div>

          {statusLabel && (
            <span
              className={`text-[11px] font-medium whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                stageSurface === 'optics' || stageSurface === 'dark'
                  ? statusTone === 'nominal'
                    ? 'text-emerald-300'
                    : statusTone === 'active'
                      ? 'text-sky-300'
                      : statusTone === 'warning'
                        ? 'text-amber-300'
                        : 'text-slate-300'
                  : STATUS_STYLES[statusTone]
              }`}
            >
              <span aria-hidden="true" className="text-[10px] leading-none">
                {STATUS_GLYPHS[statusTone]}
              </span>
              <span>{statusLabel}</span>
            </span>
          )}
        </div>

        {/* Main Interactive Apparatus Viewport */}
        <div className="relative z-10 flex-1 flex items-center justify-center p-2 sm:p-4 overflow-hidden">
          <div
            className="w-full h-full flex items-center justify-center transition-transform duration-150 origin-center"
            style={disableCanvasZoom ? undefined : { transform: `scale(${zoom})` }}
          >
            {children({ showLabels, showGrid, zoom })}
          </div>
        </div>

        {/* NOBOOK Signature Floating Bottom Toolbar */}
        <div className="relative z-20 px-3 pb-3 pt-1 flex items-center justify-center pointer-events-none">
          <div
            className={`pointer-events-auto inline-flex flex-wrap items-center justify-center gap-1 px-2 py-1.5 rounded-xl border shadow-sm backdrop-blur-sm max-w-full ${hudBgClass}`}
          >
            {toolbarActions && (
              <>
                <div className="flex items-center gap-1">{toolbarActions}</div>
                <span aria-hidden="true" className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-1 hidden sm:block" />
              </>
            )}

            <button
              type="button"
              onClick={() => setShowGrid(g => !g)}
              className={`p-1.5 rounded-lg text-xs transition-colors flex items-center gap-1 ${
                showGrid
                  ? 'bg-teal-600/15 text-teal-700 dark:text-teal-300'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title={showGrid ? 'Hide grid' : 'Show grid'}
              aria-label="Toggle grid overlay"
              aria-pressed={showGrid}
            >
              <Grid3X3 className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setShowLabels(l => !l)}
              className={`p-1.5 rounded-lg text-xs transition-colors flex items-center gap-1 ${
                showLabels
                  ? 'bg-teal-600/15 text-teal-700 dark:text-teal-300'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title={showLabels ? 'Hide instrument labels' : 'Show instrument labels'}
              aria-label="Toggle instrument labels"
              aria-pressed={showLabels}
            >
              <Tag className="w-3.5 h-3.5" />
            </button>

            {!disableCanvasZoom && (
              <>
                <span aria-hidden="true" className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-1" />
                <button
                  type="button"
                  onClick={() => setZoom(z => Math.max(0.8, Number((z - 0.1).toFixed(2))))}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  title="Zoom out"
                  aria-label="Zoom out canvas"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="text-[11px] font-mono tabular-nums w-9 text-center select-none">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom(z => Math.min(1.4, Number((z + 0.1).toFixed(2))))}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  title="Zoom in"
                  aria-label="Zoom in canvas"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleResetView}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  title="Reset view"
                  aria-label="Reset canvas view"
                >
                  {zoom !== 1 ? <RotateCcw className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Right Collapsible Properties, Data & Guide Inspector */}
      <aside
        aria-label="Experiment Inspector"
        className={`shrink-0 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col transition-all duration-200 ${
          inspectorOpen ? 'lg:w-80 xl:w-[340px]' : 'lg:w-11'
        }`}
      >
        {inspectorOpen && inspectorHeaderSlot && (
          <div className="px-2.5 pt-2.5 pb-1.5 border-b border-slate-100 dark:border-slate-800/80 shrink-0">
            {inspectorHeaderSlot}
          </div>
        )}

        <div className="h-10 px-2.5 flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <button
            type="button"
            onClick={() => setInspectorOpen(v => !v)}
            className="p-1 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title={inspectorOpen ? 'Collapse inspector' : 'Expand inspector'}
            aria-label={inspectorOpen ? 'Collapse inspector' : 'Expand inspector'}
          >
            {inspectorOpen ? <PanelRightClose className="w-4 h-4" /> : <PanelRightOpen className="w-4 h-4" />}
          </button>

          {inspectorOpen && inspectorTabs && inspectorTabs.length > 0 && (
            <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 flex-1">
              {inspectorTabs.map(tab => {
                const active = tab.id === activeInspectorTab;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onInspectorTabChange?.(tab.id)}
                    className={`flex-1 py-1 px-2 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-white dark:bg-slate-700 text-teal-700 dark:text-teal-300 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}

          {inspectorOpen && (!inspectorTabs || inspectorTabs.length === 0) && (
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex-1">
              Properties &amp; Data
            </span>
          )}
        </div>

        {inspectorOpen && (
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {inspectorContent}
          </div>
        )}
      </aside>
    </div>
  );
};

/** Clean reusable apparatus shelf item card styled like NOBOOK's left cabinet */
export const ApparatusItem: React.FC<{
  icon: React.ReactNode;
  name: string;
  spec?: string;
  active?: boolean;
  onClick?: () => void;
}> = ({ icon, name, spec, active = false, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`w-full text-left flex items-center gap-2.5 p-2 rounded-lg border transition-colors ${
      active
        ? 'bg-teal-50/90 dark:bg-teal-950/50 border-teal-500/70 text-teal-900 dark:text-teal-100'
        : 'bg-white dark:bg-slate-800/70 border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800'
    }`}
  >
    <div
      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${
        active
          ? 'bg-white dark:bg-slate-900 border-teal-200 dark:border-teal-800 text-teal-600 dark:text-teal-400'
          : 'bg-slate-50 dark:bg-slate-900/60 border-slate-200/80 dark:border-slate-700 text-slate-600 dark:text-slate-300'
      }`}
    >
      {icon}
    </div>
    <div className="min-w-0 flex-1">
      <div className="text-xs font-semibold truncate">{name}</div>
      {spec && (
        <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">
          {spec}
        </div>
      )}
    </div>
  </button>
);

/** Reusable calibrated slider control for the right Inspector panel */
export const InspectorSlider: React.FC<{
  label: string;
  value: number;
  displayValue: string;
  min: number;
  max: number;
  step?: number;
  disabled?: boolean;
  ticks?: string[];
  accentClass?: string;
  ariaLabel?: string;
  onChange: (value: number) => void;
}> = ({
  label,
  value,
  displayValue,
  min,
  max,
  step = 1,
  disabled = false,
  ticks,
  accentClass = 'accent-teal-600',
  ariaLabel,
  onChange
}) => (
  <div className="space-y-1.5">
    <div className="flex items-center justify-between text-xs gap-2">
      <span className="font-medium text-slate-700 dark:text-slate-300 truncate">{label}</span>
      <span className="font-mono tabular-nums font-semibold text-teal-700 dark:text-teal-300 shrink-0">
        {displayValue}
      </span>
    </div>
    <input
      type="range"
      aria-label={ariaLabel ?? label}
      min={min}
      max={max}
      step={step}
      value={value}
      disabled={disabled}
      onChange={e => onChange(Number(e.target.value))}
      className={`w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg cursor-pointer disabled:opacity-50 ${accentClass}`}
    />
    {ticks && ticks.length > 0 && (
      <div className="flex justify-between text-[10px] font-mono text-slate-400 tabular-nums">
        {ticks.map((t, i) => (
          <span key={i}>{t}</span>
        ))}
      </div>
    )}
  </div>
);
