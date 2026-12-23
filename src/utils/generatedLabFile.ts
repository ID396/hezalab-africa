/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Difficulty, Subject } from '../types';
import type {
  GeneratedLabPackage,
  SimulationControlDef,
  SimulationOutputDef,
  SimulationPresetDef,
  SimulationVesselType
} from '../types/generatedLab';

const VALID_SUBJECTS = new Set<Subject>(['physics', 'chemistry', 'biology']);
const VALID_DIFFICULTIES = new Set<Difficulty>(['foundational', 'intermediate', 'advanced']);
const VALID_VESSELS = new Set<SimulationVesselType>([
  'beaker',
  'flask',
  'chamber',
  'circuit',
  'ramp',
  'optics',
  'plant'
]);

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'heza-ai-lab'
  );
}

export function triggerJsonDownload(filename: string, data: unknown): void {
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadGeneratedLabFile(lab: GeneratedLabPackage): void {
  triggerJsonDownload(`hezalab-ai-${slugify(lab.title)}.json`, {
    format: 'hezalab-ai-lab-v1',
    exportedAt: new Date().toISOString(),
    lab
  });
}

export function downloadAllGeneratedLabsFile(labs: GeneratedLabPackage[]): void {
  triggerJsonDownload('hezalab-ai-labs-bundle.json', {
    format: 'hezalab-ai-lab-bundle-v1',
    exportedAt: new Date().toISOString(),
    labs
  });
}

function sanitizeString(value: unknown, fallback = '', maxLen = 4000): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLen) : fallback;
}

function sanitizeNumber(value: unknown, fallback: number): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function sanitizeLab(raw: unknown): GeneratedLabPackage | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const title = sanitizeString(obj.title, '', 160);
  const simRaw = obj.simulation;
  if (!title || !simRaw || typeof simRaw !== 'object') return null;

  const sim = simRaw as Record<string, unknown>;
  const controls: SimulationControlDef[] = Array.isArray(sim.controls)
    ? sim.controls
        .slice(0, 12)
        .map((item, idx): SimulationControlDef | null => {
          if (!item || typeof item !== 'object') return null;
          const c = item as Record<string, unknown>;
          const id = sanitizeString(c.id, `var_${idx + 1}`, 40).replace(/[^a-zA-Z0-9_]/g, '_');
          const min = sanitizeNumber(c.min, 0);
          const max = Math.max(min + 0.01, sanitizeNumber(c.max, 100));
          const step = Math.max(0.001, sanitizeNumber(c.step, 1));
          const rawDef = sanitizeNumber(c.defaultValue, min);
          const defaultValue = Math.max(min, Math.min(max, rawDef));
          return {
            id: id || `var_${idx + 1}`,
            label: sanitizeString(c.label, `Variable ${idx + 1}`, 80),
            unit: sanitizeString(c.unit, '', 20),
            min,
            max,
            step,
            defaultValue
          };
        })
        .filter((x): x is SimulationControlDef => x !== null)
    : [];

  if (controls.length === 0) return null;

  const outputs: SimulationOutputDef[] = Array.isArray(sim.outputs)
    ? sim.outputs
        .slice(0, 10)
        .map((item, idx): SimulationOutputDef | null => {
          if (!item || typeof item !== 'object') return null;
          const o = item as Record<string, unknown>;
          const expression = sanitizeString(o.expression, '', 200);
          if (!expression) return null;
          return {
            id: sanitizeString(o.id, `out_${idx + 1}`, 40),
            label: sanitizeString(o.label, `Output ${idx + 1}`, 80),
            unit: sanitizeString(o.unit, '', 20),
            expression,
            decimals: typeof o.decimals === 'number' ? Math.max(0, Math.min(4, Math.round(o.decimals))) : 2
          };
        })
        .filter((x): x is SimulationOutputDef => x !== null)
    : [];

  const visualRaw = (sim.visual && typeof sim.visual === 'object' ? sim.visual : {}) as Record<string, unknown>;
  const vesselCandidate = sanitizeString(visualRaw.vesselType, 'beaker', 20) as SimulationVesselType;
  const subjectCandidate = sanitizeString(obj.subject, 'chemistry', 20) as Subject;
  const difficultyCandidate = sanitizeString(obj.difficulty, 'intermediate', 20) as Difficulty;

  const presetScenarios: SimulationPresetDef[] = Array.isArray(sim.presetScenarios)
    ? sim.presetScenarios
        .slice(0, 8)
        .map((item): SimulationPresetDef | null => {
          if (!item || typeof item !== 'object') return null;
          const p = item as Record<string, unknown>;
          const label = sanitizeString(p.label, '', 80);
          if (!label || !p.values || typeof p.values !== 'object') return null;
          const values: Record<string, number> = {};
          for (const [k, v] of Object.entries(p.values as Record<string, unknown>)) {
            const n = Number(v);
            if (Number.isFinite(n)) values[k] = n;
          }
          return {
            label,
            values,
            expectedObservation: sanitizeString(p.expectedObservation, '', 300)
          };
        })
        .filter((x): x is SimulationPresetDef => x !== null)
    : [];

  const assignmentRaw = (obj.assignment && typeof obj.assignment === 'object' ? obj.assignment : {}) as Record<string, unknown>;

  const questions = Array.isArray(obj.questions)
    ? obj.questions
        .slice(0, 12)
        .map((item, idx) => {
          if (!item || typeof item !== 'object') return null;
          const q = item as Record<string, unknown>;
          const question = sanitizeString(q.question, '', 500);
          const options = Array.isArray(q.options)
            ? q.options.slice(0, 6).map(o => sanitizeString(o, '', 240)).filter(Boolean)
            : [];
          if (!question || options.length < 2) return null;
          const rawIdx = Math.round(sanitizeNumber(q.correctIndex, 0));
          const correctIndex = Math.max(0, Math.min(options.length - 1, rawIdx));
          return {
            id: sanitizeString(q.id, `q-${idx + 1}`, 40),
            question,
            options,
            correctIndex,
            explanation: sanitizeString(q.explanation, '', 600)
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null)
    : [];

  const rawId = sanitizeString(obj.id, '', 80).replace(/[^a-zA-Z0-9_-]/g, '');

  return {
    id: rawId || `ai-imported-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title,
    subject: VALID_SUBJECTS.has(subjectCandidate) ? subjectCandidate : 'chemistry',
    gradeLevel: sanitizeString(obj.gradeLevel, 'Senior 4 (S4)', 60),
    difficulty: VALID_DIFFICULTIES.has(difficultyCandidate) ? difficultyCandidate : 'intermediate',
    estimatedMinutes: Math.max(5, Math.min(180, Math.round(sanitizeNumber(obj.estimatedMinutes, 20)))),
    curriculumRef: sanitizeString(obj.curriculumRef, 'Heza AI Generated Lab', 160),
    summary: sanitizeString(obj.summary, '', 1000),
    learningObjectives: Array.isArray(obj.learningObjectives)
      ? obj.learningObjectives.slice(0, 10).map(s => sanitizeString(s, '', 240)).filter(Boolean)
      : [],
    equipmentList: Array.isArray(obj.equipmentList)
      ? obj.equipmentList.slice(0, 20).map(s => sanitizeString(s, '', 120)).filter(Boolean)
      : [],
    safetyNotes: Array.isArray(obj.safetyNotes)
      ? obj.safetyNotes.slice(0, 10).map(s => sanitizeString(s, '', 300)).filter(Boolean)
      : [],
    commonMisconceptions: Array.isArray(obj.commonMisconceptions)
      ? obj.commonMisconceptions
          .slice(0, 8)
          .map(item => {
            if (!item || typeof item !== 'object') return null;
            const m = item as Record<string, unknown>;
            const misconception = sanitizeString(m.misconception, '', 260);
            const correction = sanitizeString(m.correction, '', 320);
            return misconception && correction ? { misconception, correction } : null;
          })
          .filter((item): item is { misconception: string; correction: string } => item !== null)
      : [],
    instructions: Array.isArray(obj.instructions)
      ? obj.instructions.slice(0, 20).map(s => sanitizeString(s, '', 400)).filter(Boolean)
      : [],
    simulation: {
      mode: sanitizeString(sim.mode, 'custom', 40),
      equationFormula: sanitizeString(sim.equationFormula, '', 200),
      controls,
      outputs,
      visual: {
        vesselType: VALID_VESSELS.has(vesselCandidate) ? vesselCandidate : 'beaker',
        primaryColor: sanitizeString(visualRaw.primaryColor, '#0d9488', 30),
        secondaryColor: sanitizeString(visualRaw.secondaryColor, '#0284c7', 30),
        hasBubbles: Boolean(visualRaw.hasBubbles),
        hasPrecipitate: Boolean(visualRaw.hasPrecipitate),
        hasFlame: Boolean(visualRaw.hasFlame),
        description: sanitizeString(visualRaw.description, '', 400)
      },
      presetScenarios
    },
    assignment: {
      title: sanitizeString(assignmentRaw.title, title, 160),
      dueDate: sanitizeString(assignmentRaw.dueDate, new Date().toISOString().slice(0, 10), 20),
      instructions: sanitizeString(assignmentRaw.instructions, '', 1500),
      rubricPoints: Array.isArray(assignmentRaw.rubricPoints)
        ? assignmentRaw.rubricPoints.slice(0, 10).map(s => sanitizeString(s, '', 240)).filter(Boolean)
        : []
    },
    questions,
    xpReward: Math.max(20, Math.min(500, Math.round(sanitizeNumber(obj.xpReward, 120)))),
    sourceDocumentNames: Array.isArray(obj.sourceDocumentNames)
      ? obj.sourceDocumentNames.slice(0, 10).map(s => sanitizeString(s, '', 140)).filter(Boolean)
      : [],
    generatedByModel:
      obj.generatedByModel === 'gemma-4-26b-a4b-it' || obj.generatedByModel === 'gemini-3.5-flash-lite'
        ? obj.generatedByModel
        : 'gemma-4-31b-it',
    reviewStatus: obj.reviewStatus === 'teacher-reviewed' ? 'teacher-reviewed' : 'ai-unreviewed',
    reviewedBy: sanitizeString(obj.reviewedBy, '', 120) || undefined,
    reviewedAt: sanitizeString(obj.reviewedAt, '', 40) || undefined,
    createdAt: sanitizeString(obj.createdAt, new Date().toISOString(), 40)
  };
}

export function parseImportedGeneratedLabs(jsonText: string): GeneratedLabPackage[] {
  const parsed = JSON.parse(jsonText) as unknown;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('File must contain a valid HezaLab AI simulation JSON object.');
  }
  const obj = parsed as Record<string, unknown>;
  const candidates: unknown[] = Array.isArray(obj.labs)
    ? obj.labs
    : obj.lab
      ? [obj.lab]
      : [parsed];

  const valid = candidates
    .map(sanitizeLab)
    .filter((lab): lab is GeneratedLabPackage => lab !== null);

  if (valid.length === 0) {
    throw new Error('No valid Heza AI simulation found in that file.');
  }
  return valid;
}
