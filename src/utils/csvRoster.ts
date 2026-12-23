/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface CsvRosterRow {
  lineNumber: number;
  fullName: string;
  email: string;
  gradeLevel: string;
  classroomName: string;
}

export interface CsvRosterParseResult {
  rows: CsvRosterRow[];
  errors: string[];
}

export const SAMPLE_STUDENT_CSV = [
  'full_name,email,grade_level,classroom_name',
  'Aline Uwase,aline.uwase@school.rw,Senior 4,S4 PCB Physics',
  'Eric Ndayishimiye,eric.n@school.rw,Senior 4,S4 PCB Physics',
  'Grace Mukamana,grace.m@school.rw,Senior 5,S5 Chemistry Lab'
].join('\r\n');

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function normalizeHeader(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Parses a teacher or school roster CSV (`full_name,email,grade_level,classroom_name`)
 * into validated onboarding rows while flagging malformed entries and duplicate emails.
 */
export function parseStudentRosterCsv(csvText: string): CsvRosterParseResult {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return { rows: [], errors: ['CSV is empty. Add a header row and at least one student row.'] };
  }

  const headerCells = splitCsvLine(lines[0]).map(normalizeHeader);
  const nameIdx = headerCells.findIndex(h => h === 'fullname' || h === 'name' || h === 'studentname');
  const emailIdx = headerCells.findIndex(h => h === 'email' || h === 'studentemail');
  const gradeIdx = headerCells.findIndex(h => h === 'gradelevel' || h === 'grade' || h === 'level');
  const classIdx = headerCells.findIndex(h => h === 'classroomname' || h === 'classroom' || h === 'class');

  if (nameIdx < 0 || emailIdx < 0) {
    return {
      rows: [],
      errors: ['CSV header must include full_name and email columns (optional: grade_level, classroom_name).']
    };
  }

  const rows: CsvRosterRow[] = [];
  const errors: string[] = [];
  const seenEmails = new Set<string>();

  for (let i = 1; i < lines.length; i++) {
    const lineNumber = i + 1;
    const cols = splitCsvLine(lines[i]);
    const fullName = (cols[nameIdx] ?? '').trim();
    const email = (cols[emailIdx] ?? '').trim().toLowerCase();
    const gradeLevel = gradeIdx >= 0 ? (cols[gradeIdx] ?? '').trim() : '';
    const classroomName = classIdx >= 0 ? (cols[classIdx] ?? '').trim() : '';

    if (!fullName) {
      errors.push(`Row ${lineNumber}: missing student full_name.`);
      continue;
    }
    if (!EMAIL_RE.test(email)) {
      errors.push(`Row ${lineNumber} (${fullName}): invalid email "${email}".`);
      continue;
    }
    if (seenEmails.has(email)) {
      errors.push(`Row ${lineNumber}: duplicate email "${email}" skipped.`);
      continue;
    }
    seenEmails.add(email);
    rows.push({ lineNumber, fullName, email, gradeLevel, classroomName });
  }

  return { rows, errors };
}
