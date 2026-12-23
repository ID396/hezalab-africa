/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type {
  AssessmentRubric,
  Assignment,
  Classroom,
  Experiment,
  ReportSchedule,
  RubricScoreEntry,
  StudentProgressRecord
} from '../types';

export const DEFAULT_ASSESSMENT_RUBRICS: AssessmentRubric[] = [
  {
    id: 'rubric-reb-physics-experimental',
    schoolName: '',
    ownerId: 'system',
    title: 'Physics Apparatus, Uncertainty & Linearization Rubric',
    subject: 'physics',
    standardCode: 'REB-PHY-S4-U5',
    maxPoints: 100,
    criteria: [
      {
        id: 'setup-isolation',
        label: 'Variable isolation & circuit/bench setup accuracy',
        maxPoints: 25,
        description: 'Identifies IV/DV/controlled constants and configures apparatus safely.'
      },
      {
        id: 'measurements',
        label: 'Measurement tables, SI units & ± instrument uncertainty',
        maxPoints: 25,
        description: 'Records >= 4 trials with correct units and meter tolerance bounds.'
      },
      {
        id: 'analysis',
        label: 'Graph linearization & theoretical verification',
        maxPoints: 25,
        description: 'Verifies physical laws from slope/intercept and checks boundary cases.'
      },
      {
        id: 'conclusion',
        label: 'Error analysis & CER conclusion',
        maxPoints: 25,
        description: 'Explains random/systematic discrepancies using collected evidence.'
      }
    ],
    createdAt: '2026-01-01T00:00:00Z'
  },
  {
    id: 'rubric-reb-chem-stoichiometry',
    schoolName: '',
    ownerId: 'system',
    title: 'Chemistry Stoichiometry & Titration Technique Rubric',
    subject: 'chemistry',
    standardCode: 'REB-CHE-S5-U4',
    maxPoints: 100,
    criteria: [
      {
        id: 'reagent-safety',
        label: 'Reagent handling, molarity selection & safety compliance',
        maxPoints: 25,
        description: 'Follows acid/base safety protocol and selects calibrated burette/voltameter range.'
      },
      {
        id: 'endpoint-precision',
        label: 'Endpoint detection & stoichiometric calculation',
        maxPoints: 30,
        description: 'Applies C_aV_a = C_bV_b or Faraday Q = It with balanced half-reactions.'
      },
      {
        id: 'curve-interpretation',
        label: 'pH / gas-volume curve interpretation',
        maxPoints: 25,
        description: 'Connects equivalence jump or 2:1 H2:O2 slope to ionic/molar conservation.'
      },
      {
        id: 'conclusion',
        label: 'Over-titration / error mitigation reflection',
        maxPoints: 20,
        description: 'Diagnoses meniscus/overshoot errors and validates reproducibility.'
      }
    ],
    createdAt: '2026-01-01T00:00:00Z'
  },
  {
    id: 'rubric-reb-bio-inquiry',
    schoolName: '',
    ownerId: 'system',
    title: 'Biology Experimental Inquiry & Cellular Analysis Rubric',
    subject: 'biology',
    standardCode: 'REB-BIO-S4-U6',
    maxPoints: 100,
    criteria: [
      {
        id: 'hypothesis',
        label: 'Testable hypothesis & limiting factor isolation',
        maxPoints: 25,
        description: 'Controls light distance, CO2, or temperature one variable at a time.'
      },
      {
        id: 'observation',
        label: 'Quantitative specimen/rate observations',
        maxPoints: 25,
        description: 'Records magnification/bubble counts with uncertainty.'
      },
      {
        id: 'mechanism',
        label: 'Biological mechanism & denaturation interpretation',
        maxPoints: 25,
        description: 'Explains limiting plateau or enzyme denaturation above 42°C.'
      },
      {
        id: 'conclusion',
        label: 'Evidence-based scientific conclusion',
        maxPoints: 25,
        description: 'Links inverse-square/microscopy evidence to cellular function.'
      }
    ],
    createdAt: '2026-01-01T00:00:00Z'
  }
];

export function computeRubricPercentage(
  rubric: Pick<AssessmentRubric, 'criteria' | 'maxPoints'>,
  scores: RubricScoreEntry[]
): number {
  if (!rubric.criteria.length) return 0;
  const maxTotal = rubric.criteria.reduce((sum, c) => sum + c.maxPoints, 0) || rubric.maxPoints || 100;
  const earned = rubric.criteria.reduce((sum, c) => {
    const entry = scores.find(s => s.criterionId === c.id);
    const val = entry ? Math.max(0, Math.min(c.maxPoints, entry.points)) : 0;
    return sum + val;
  }, 0);
  return Math.round((earned / maxTotal) * 100);
}

export function computeNextScheduleDate(
  frequency: ReportSchedule['frequency'],
  fromDate = new Date()
): string {
  const days = frequency === 'weekly' ? 7 : frequency === 'biweekly' ? 14 : 30;
  const next = new Date(fromDate.getTime() + days * 24 * 60 * 60 * 1000);
  return next.toISOString().slice(0, 10);
}

function escapeCsvCell(value: string | number | undefined | null): string {
  return `"${String(value ?? '').replaceAll('"', '""')}"`;
}

export function buildProgressCsv(records: StudentProgressRecord[]): string {
  const rows = [
    ['Student', 'Experiment', 'Subject', 'Date', 'Quiz Score (%)', 'Teacher Grade (%)', 'Observations', 'Teacher Feedback'],
    ...records.map(r => [
      r.studentName,
      r.experimentTitle,
      r.subject,
      r.completedAt,
      r.score,
      r.teacherScore ?? '',
      r.observations,
      r.teacherFeedback ?? ''
    ])
  ];
  return rows.map(row => row.map(escapeCsvCell).join(',')).join('\r\n');
}

export function buildAssignmentComplianceCsv(
  assignments: Assignment[],
  classrooms: Classroom[],
  experiments: Experiment[]
): string {
  const rows = [
    ['Title', 'Classroom', 'Experiment', 'Standard Code', 'Due Date', 'Status', 'Completed', 'Assigned', 'Completion %'],
    ...assignments.map(asg => {
      const cls = classrooms.find(c => c.id === asg.classroomId);
      const exp = experiments.find(e => e.id === asg.experimentId);
      const pct = asg.assignedCount > 0 ? Math.round((asg.completedCount / asg.assignedCount) * 100) : 0;
      return [
        asg.title,
        cls?.name ?? asg.classroomId,
        exp?.title ?? asg.experimentId,
        asg.standardCode || exp?.curriculumCode || '',
        asg.dueDate,
        asg.status,
        asg.completedCount,
        asg.assignedCount,
        `${pct}%`
      ];
    })
  ];
  return rows.map(row => row.map(escapeCsvCell).join(',')).join('\r\n');
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export function buildSchoolReportHtml(params: {
  title: string;
  schoolName: string;
  generatedAt: string;
  classrooms: Classroom[];
  assignments: Assignment[];
  records: StudentProgressRecord[];
  experiments: Experiment[];
}): string {
  const avgScore = params.records.length
    ? Math.round(params.records.reduce((s, r) => s + (r.teacherScore ?? r.score), 0) / params.records.length)
    : 0;
  const totalStudents = params.classrooms.reduce((s, c) => s + c.studentCount, 0);

  const classRows = params.classrooms
    .map(
      c =>
        `<tr><td>${escapeHtml(c.name)}</td><td>${escapeHtml(c.grade)}</td><td>${escapeHtml(c.subject)}</td><td>${c.studentCount}</td><td>${c.averageScore}%</td><td>${c.completionRate}%</td></tr>`
    )
    .join('');

  const standardRows = params.experiments
    .map(exp => {
      const recs = params.records.filter(r => r.experimentId === exp.id);
      const avg = recs.length
        ? `${Math.round(recs.reduce((s, r) => s + (r.teacherScore ?? r.score), 0) / recs.length)}%`
        : '—';
      return `<tr><td>${escapeHtml(exp.curriculumCode)}</td><td>${escapeHtml(exp.title)}</td><td>${escapeHtml(exp.subject)}</td><td>${recs.length}</td><td>${avg}</td></tr>`;
    })
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(params.title)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; margin: 32px; line-height: 1.5; }
    h1, h2 { margin: 0 0 8px; }
    .meta { color: #475569; font-size: 13px; margin-bottom: 24px; }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 24px; }
    .kpi { border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; }
    .kpi-label { font-size: 12px; color: #475569; }
    .kpi-val { font-size: 22px; font-weight: 700; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 28px; font-size: 13px; }
    th, td { border: 1px solid #e2e8f0; padding: 8px 10px; text-align: left; }
    th { background: #f8fafc; }
  </style>
</head>
<body>
  <h1>${escapeHtml(params.title)}</h1>
  <div class="meta">${escapeHtml(params.schoolName || 'HezaLab Virtual Lab')} · Generated ${escapeHtml(params.generatedAt)}</div>
  <div class="kpis">
    <div class="kpi"><div class="kpi-label">Classrooms</div><div class="kpi-val">${params.classrooms.length}</div></div>
    <div class="kpi"><div class="kpi-label">Enrolled Learners</div><div class="kpi-val">${totalStudents}</div></div>
    <div class="kpi"><div class="kpi-label">Submissions</div><div class="kpi-val">${params.records.length}</div></div>
    <div class="kpi"><div class="kpi-label">Average Score</div><div class="kpi-val">${params.records.length ? `${avgScore}%` : '—'}</div></div>
  </div>
  <h2>Classroom Overview</h2>
  <table>
    <thead><tr><th>Classroom</th><th>Grade</th><th>Subject</th><th>Learners</th><th>Avg Score</th><th>Completion</th></tr></thead>
    <tbody>${classRows || '<tr><td colspan="6">No classrooms recorded.</td></tr>'}</tbody>
  </table>
  <h2>Standards Mastery Coverage</h2>
  <table>
    <thead><tr><th>Standard Code</th><th>Investigation</th><th>Subject</th><th>Submissions</th><th>Average Score</th></tr></thead>
    <tbody>${standardRows}</tbody>
  </table>
</body>
</html>`;
}

export function triggerTextDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
