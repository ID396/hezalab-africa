/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Difficulty, MisconceptionNote, PedagogicalReviewStatus, QuizQuestion, Subject } from './index';

export type GemmaModelId = 'gemma-4-31b-it' | 'gemma-4-26b-a4b-it' | 'gemini-3.5-flash-lite';

export type UploadedDocTag = 'experiment' | 'assignment' | 'quiz';

export interface UploadedDocumentPayload {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  tags: UploadedDocTag[];
  /** UTF-8 text content for .txt, .md, .csv, etc. */
  textContent?: string;
  /** Raw base64 (no data: prefix) for PDFs and images */
  base64Data?: string;
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  attachments?: { name: string; mimeType: string; tags: UploadedDocTag[] }[];
  modelUsed?: GemmaModelId;
}

export type SimulationVesselType =
  | 'beaker'
  | 'flask'
  | 'chamber'
  | 'circuit'
  | 'ramp'
  | 'optics'
  | 'plant';

export interface SimulationControlDef {
  id: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
}

export interface SimulationOutputDef {
  id: string;
  label: string;
  unit: string;
  /** Arithmetic expression referencing control IDs (evaluated safely without eval) */
  expression: string;
  decimals?: number;
}

export interface SimulationPresetDef {
  label: string;
  values: Record<string, number>;
  expectedObservation: string;
}

export interface GeneratedSimulationBlueprint {
  mode: string;
  equationFormula: string;
  controls: SimulationControlDef[];
  outputs: SimulationOutputDef[];
  visual: {
    vesselType: SimulationVesselType;
    primaryColor: string;
    secondaryColor: string;
    hasBubbles: boolean;
    hasPrecipitate: boolean;
    hasFlame: boolean;
    description: string;
  };
  presetScenarios: SimulationPresetDef[];
}

export interface GeneratedAssignmentDraft {
  title: string;
  dueDate: string;
  instructions: string;
  rubricPoints: string[];
}

export type AiModerationStatus =
  | 'pending_review'
  | 'approved'
  | 'changes_requested'
  | 'rejected';

export interface GeneratedLabPackage {
  id: string;
  title: string;
  subject: Subject;
  gradeLevel: string;
  difficulty: Difficulty;
  estimatedMinutes: number;
  curriculumRef: string;
  summary: string;
  learningObjectives: string[];
  equipmentList: string[];
  safetyNotes?: string[];
  commonMisconceptions?: MisconceptionNote[];
  instructions: string[];
  simulation: GeneratedSimulationBlueprint;
  assignment: GeneratedAssignmentDraft;
  questions: QuizQuestion[];
  xpReward: number;
  sourceDocumentNames: string[];
  generatedByModel: GemmaModelId;
  reviewStatus?: Extract<PedagogicalReviewStatus, 'ai-unreviewed' | 'teacher-reviewed'>;
  moderationStatus?: AiModerationStatus;
  moderationNotes?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
}
