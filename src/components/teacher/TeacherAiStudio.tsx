/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState } from 'react';
import {
  FileText,
  Upload,
  Send,
  Sparkles,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Play,
  BookOpen,
  HelpCircle,
  Loader2,
  Download
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { supabase } from '../../lib/supabase';
import { fetchWithRetry, isAbortError } from '../../utils/networkResilience';
import { GeneratedSimulationView } from '../lab/GeneratedSimulationView';
import {
  downloadGeneratedLabFile,
  parseImportedGeneratedLabs
} from '../../utils/generatedLabFile';
import type {
  AiChatMessage,
  GemmaModelId,
  GeneratedLabPackage,
  UploadedDocumentPayload,
  UploadedDocTag
} from '../../types/generatedLab';

const ACCEPTED_MIME = new Set([
  'application/pdf',
  'text/plain',
  'text/markdown',
  'text/csv',
  'image/png',
  'image/jpeg',
  'image/webp'
]);

const TEXT_EXTENSIONS = /\.(txt|md|markdown|csv)$/i;
const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

const STARTER_PROMPTS = [
  'Extract the experiment aim, variables, and generate an interactive simulation with a 4-question quiz.',
  'Turn this assignment sheet into a virtual lab practical with a grading rubric.',
  'Design a titration simulation for Senior 5 Chemistry with pH readouts and student quiz questions.'
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function inferMimeType(file: File): string {
  if (file.type && ACCEPTED_MIME.has(file.type)) return file.type;
  if (/\.pdf$/i.test(file.name)) return 'application/pdf';
  if (/\.md|markdown$/i.test(file.name)) return 'text/markdown';
  if (/\.csv$/i.test(file.name)) return 'text/csv';
  if (TEXT_EXTENSIONS.test(file.name)) return 'text/plain';
  if (/\.png$/i.test(file.name)) return 'image/png';
  if (/\.jpe?g$/i.test(file.name)) return 'image/jpeg';
  if (/\.webp$/i.test(file.name)) return 'image/webp';
  return file.type || 'application/octet-stream';
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

interface PostAiOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
  onRetry?: (attempt: number, delayMs: number, reason: string) => void;
}

async function postAiJson<T>(
  url: string,
  payload: Record<string, unknown>,
  fallbackError: string,
  options: PostAiOptions = {}
): Promise<T> {
  const sessionResult = supabase ? await supabase.auth.getSession() : null;
  const accessToken = sessionResult?.data.session?.access_token;
  if (!accessToken) {
    throw new Error('Sign in with an approved teacher or school administrator account to use Heza AI.');
  }

  const response = await fetchWithRetry(
    url,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`
      },
      body: JSON.stringify(payload)
    },
    {
      timeoutMs: options.timeoutMs ?? 45_000,
      maxRetries: 2,
      baseDelayMs: 600,
      signal: options.signal,
      onRetry: options.onRetry
    }
  );

  const rawText = await response.text();
  let data: (T & { error?: string }) | null = null;
  try {
    data = JSON.parse(rawText) as T & { error?: string };
  } catch {
    if (response.status === 413) {
      throw new Error(
        'Attachment payload is too large for serverless deployment (4.5 MB limit). Try a smaller file or plain text.'
      );
    }
    throw new Error(
      `Unexpected API response (${response.status}). Ensure the HezaLab AI backend is deployed.`
    );
  }

  if (!response.ok) {
    throw new Error(data.error || fallbackError);
  }
  return data;
}

export const TeacherAiStudio: React.FC = () => {
  const {
    addGeneratedLab,
    moderateGeneratedLab,
    removeGeneratedLab,
    generatedLabs,
    startExperiment,
    classrooms,
    createAssignment,
    studentProfile,
    setRoute,
    showToast
  } = useApp();

  const [model, setModel] = useState<GemmaModelId>('gemma-4-31b-it');
  const [documents, setDocuments] = useState<UploadedDocumentPayload[]>([]);
  const [activeTags, setActiveTags] = useState<UploadedDocTag[]>(['experiment']);
  const [isDragging, setIsDragging] = useState(false);
  const [messages, setMessages] = useState<AiChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Upload your soft document (PDF, text, Markdown, CSV, or worksheet photo) covering an experiment, assignment, or quiz—or describe your lesson below. I am running Gemma 4 and can review your material and generate a complete interactive simulation, student assignment, and graded quiz.',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      modelUsed: 'gemma-4-31b-it'
    }
  ]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [retryStatus, setRetryStatus] = useState<string | null>(null);
  const [lastFailedAction, setLastFailedAction] = useState<
    | { type: 'chat'; prompt?: string }
    | { type: 'generate' }
    | null
  >(null);
  const [previewLab, setPreviewLab] = useState<GeneratedLabPackage | null>(
    () => generatedLabs[0] ?? null
  );
  const [previewTab, setPreviewTab] = useState<'sim' | 'assignment' | 'quiz'>('sim');
  const [assignClassId, setAssignClassId] = useState<string>(classrooms[0]?.id ?? '');
  const [publishedId, setPublishedId] = useState<string | null>(() => generatedLabs[0]?.id ?? null);
  const [editingDraft, setEditingDraft] = useState<boolean>(false);
  const [modNoteInput, setModNoteInput] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const importLabInputRef = useRef<HTMLInputElement>(null);
  const activeAbortRef = useRef<AbortController | null>(null);

  const handleCancelAiRequest = () => {
    activeAbortRef.current?.abort();
    activeAbortRef.current = null;
    setRetryStatus(null);
    setIsSending(false);
    setIsGenerating(false);
    showToast('AI request cancelled.', 'info');
  };

  const toggleTag = (tag: UploadedDocTag) => {
    setActiveTags(prev => {
      if (prev.includes(tag)) {
        return prev.length > 1 ? prev.filter(t => t !== tag) : prev;
      }
      return [...prev, tag];
    });
  };

  const handleFilesSelected = async (files: FileList | File[]) => {
    setErrorMsg(null);
    const list = Array.from(files).slice(0, 5 - documents.length);
    const added: UploadedDocumentPayload[] = [];

    for (const file of list) {
      if (file.size > MAX_FILE_BYTES) {
        setErrorMsg(`${file.name} exceeds the 5 MB soft document limit.`);
        continue;
      }
      const mimeType = inferMimeType(file);
      if (!ACCEPTED_MIME.has(mimeType)) {
        setErrorMsg(
          `Unsupported file format for ${file.name}. Please upload PDF, TXT, MD, CSV, PNG, JPG, or WEBP.`
        );
        continue;
      }

      try {
        if (mimeType.startsWith('text/') || TEXT_EXTENSIONS.test(file.name)) {
          const textContent = await file.text();
          added.push({
            id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: file.name,
            mimeType,
            sizeBytes: file.size,
            tags: [...activeTags],
            textContent
          });
        } else {
          const base64Data = await readFileAsBase64(file);
          added.push({
            id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: file.name,
            mimeType,
            sizeBytes: file.size,
            tags: [...activeTags],
            base64Data
          });
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : `Failed to load ${file.name}.`);
      }
    }

    if (added.length > 0) {
      setDocuments(prev => [...prev, ...added].slice(0, 5));
      showToast(`Attached ${added.length} soft document${added.length > 1 ? 's' : ''}`, 'success');
    }
  };

  const handleSendMessage = async (promptOverride?: string) => {
    const text = (promptOverride ?? input).trim();
    if (!text && documents.length === 0) return;

    setErrorMsg(null);
    setRetryStatus(null);
    setLastFailedAction(null);
    activeAbortRef.current?.abort();
    const controller = new AbortController();
    activeAbortRef.current = controller;

    const userMsg: AiChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text || `Please review the attached soft document(s): ${documents.map(d => d.name).join(', ')}`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      attachments: documents.map(d => ({ name: d.name, mimeType: d.mimeType, tags: d.tags }))
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    if (!promptOverride) setInput('');
    setIsSending(true);

    try {
      const data = await postAiJson<{ reply?: string; modelUsed?: GemmaModelId }>(
        '/api/ai/chat',
        {
          model,
          messages: nextMessages.map(m => ({ role: m.role, content: m.content })),
          documents
        },
        'Could not reach Gemma 4 chat endpoint.',
        {
          signal: controller.signal,
          onRetry: (attempt, _delayMs, reason) => {
            setRetryStatus(`Connection hiccup (${reason}). Retrying attempt ${attempt}...`);
          }
        }
      );
      if (!data.reply) {
        throw new Error('Could not reach Gemma 4 chat endpoint.');
      }

      setMessages(prev => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: data.reply!,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          modelUsed: data.modelUsed ?? model
        }
      ]);
    } catch (err) {
      if (isAbortError(err)) {
        setErrorMsg('Request cancelled. Your draft remains intact.');
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'AI chat request failed.');
        setLastFailedAction({ type: 'chat', prompt: text });
      }
    } finally {
      if (activeAbortRef.current === controller) {
        activeAbortRef.current = null;
      }
      setRetryStatus(null);
      setIsSending(false);
    }
  };

  const handleGenerateSimulation = async () => {
    if (documents.length === 0 && messages.length <= 1 && !input.trim()) {
      setErrorMsg('Upload a soft document or describe your experiment first.');
      return;
    }

    setErrorMsg(null);
    setRetryStatus(null);
    setLastFailedAction(null);
    activeAbortRef.current?.abort();
    const controller = new AbortController();
    activeAbortRef.current = controller;
    setIsGenerating(true);

    try {
      const data = await postAiJson<{ lab?: GeneratedLabPackage }>(
        '/api/ai/generate-simulation',
        {
          model,
          prompt: input.trim(),
          messages: messages.map(m => ({ role: m.role, content: m.content })),
          documents
        },
        'Failed to generate simulation blueprint.',
        {
          signal: controller.signal,
          timeoutMs: 60_000,
          onRetry: (attempt, _delayMs, reason) => {
            setRetryStatus(`Transient error (${reason}). Retrying generation (attempt ${attempt})...`);
          }
        }
      );
      if (!data.lab) {
        throw new Error('Failed to generate simulation blueprint.');
      }

      addGeneratedLab(data.lab);
      setPreviewLab(data.lab);
      setPreviewTab('sim');
      setPublishedId(data.lab.id);
      setMessages(prev => [
        ...prev,
        {
          id: `gen-${Date.now()}`,
          role: 'assistant',
          content: `Generated and saved "${data.lab!.title}" (${data.lab!.subject}, ${data.lab!.gradeLevel}) with ${data.lab!.simulation.controls.length} interactive controls, ${data.lab!.simulation.outputs.length} live readouts, a practical assignment draft, and ${data.lab!.questions.length} quiz questions. It is now available in Virtual Lab, Experiment Library, and Offline Downloads.`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          modelUsed: data.lab!.generatedByModel
        }
      ]);
      showToast(`Saved "${data.lab.title}" to Virtual Lab & Offline Library`, 'success');
    } catch (err) {
      if (isAbortError(err)) {
        setErrorMsg('Simulation generation cancelled.');
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Simulation generation failed.');
        setLastFailedAction({ type: 'generate' });
      }
    } finally {
      if (activeAbortRef.current === controller) {
        activeAbortRef.current = null;
      }
      setRetryStatus(null);
      setIsGenerating(false);
    }
  };

  const handlePublishLab = () => {
    if (!previewLab) return;
    addGeneratedLab(previewLab);
    setPublishedId(previewLab.id);
    showToast(`Synced "${previewLab.title}" to Virtual Lab & Offline Library`, 'success');
  };

  const handleImportSavedLab = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const imported = parseImportedGeneratedLabs(text);
      imported.forEach(addGeneratedLab);
      setPreviewLab(imported[0]);
      setPublishedId(imported[0].id);
      setPreviewTab('sim');
      showToast(
        `Imported ${imported.length} Heza AI simulation${imported.length === 1 ? '' : 's'}.`,
        'success'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not import simulation JSON file.');
    }
  };

  const handleToggleReviewed = async () => {
    if (!previewLab) return;
    const nextStatus = previewLab.reviewStatus === 'teacher-reviewed' ? 'pending_review' : 'approved';
    await moderateGeneratedLab(previewLab.id, nextStatus, modNoteInput, previewLab);
    const updated: GeneratedLabPackage = {
      ...previewLab,
      reviewStatus: nextStatus === 'approved' ? 'teacher-reviewed' : 'ai-unreviewed',
      moderationStatus: nextStatus,
      moderationNotes: modNoteInput.trim(),
      reviewedBy: nextStatus === 'approved' ? studentProfile.name || 'Educator' : undefined,
      reviewedAt: nextStatus === 'approved' ? new Date().toISOString() : undefined
    };
    setPreviewLab(updated);
    setPublishedId(updated.id);
  };

  const handleModerateAction = async (status: 'approved' | 'changes_requested' | 'rejected') => {
    if (!previewLab) return;
    await moderateGeneratedLab(previewLab.id, status, modNoteInput, previewLab);
    const updated: GeneratedLabPackage = {
      ...previewLab,
      reviewStatus: status === 'approved' ? 'teacher-reviewed' : 'ai-unreviewed',
      moderationStatus: status,
      moderationNotes: modNoteInput.trim(),
      reviewedBy: studentProfile.name || 'Educator',
      reviewedAt: new Date().toISOString()
    };
    setPreviewLab(updated);
    setPublishedId(updated.id);
  };

  const handleAssignToClass = async () => {
    if (!previewLab || !assignClassId) return;
    if (previewLab.reviewStatus !== 'teacher-reviewed') {
      setErrorMsg(
        'Please review the AI-generated objectives, apparatus, safety, formulas, and quiz answers and click "Approve AI Draft" before assigning to students.'
      );
      return;
    }
    if (publishedId !== previewLab.id) {
      addGeneratedLab(previewLab);
      setPublishedId(previewLab.id);
    }
    const ok = await createAssignment({
      title: previewLab.assignment.title,
      classroomId: assignClassId,
      experimentId: previewLab.id,
      dueDate: previewLab.assignment.dueDate,
      instructions: previewLab.assignment.instructions,
      standardCode: previewLab.curriculumRef,
      status: 'active'
    });
    if (ok) {
      showToast(`Assigned "${previewLab.assignment.title}" to classroom`, 'success');
    }
  };

  return (
    <div className="max-w-[1680px] mx-auto px-3 sm:px-6 py-6 space-y-5">
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-teal-600 dark:text-teal-400">
            <Sparkles className="w-4 h-4" />
            <span>Heza AI</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Convert Soft Documents into Interactive Simulations
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Attach experiment guides, assignments, or quizzes (PDF, TXT, MD, CSV, or images) and generate ready-to-run virtual labs with Gemma 4.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={importLabInputRef}
            type="file"
            accept=".json,application/json"
            onChange={e => void handleImportSavedLab(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => importLabInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import JSON</span>
          </button>
          <button
            type="button"
            onClick={() => setRoute('offline')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
            <span>Offline Library</span>
          </button>
          <label htmlFor="gemma-model-select" className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 ml-1">
            Model
          </label>
          <select
            id="gemma-model-select"
            value={model}
            onChange={e => setModel(e.target.value as GemmaModelId)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-900 dark:text-white"
          >
            <option value="gemma-4-31b-it">Gemma 4 31B (Best quality)</option>
            <option value="gemma-4-26b-a4b-it">Gemma 4 26B (Faster)</option>
            <option value="gemini-3.5-flash-lite">Gemini 3.5 Flash Lite (Fallback)</option>
          </select>
        </div>
      </div>

      {/* Saved Heza AI Simulations Quick-Connect Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
            Saved AI Labs ({generatedLabs.length}):
          </span>
          {generatedLabs.length === 0 ? (
            <span className="text-xs text-slate-500">
              Generated labs save here automatically and connect to Virtual Lab, Experiments, and Offline Downloads.
            </span>
          ) : (
            generatedLabs.map(lab => (
              <div
                key={lab.id}
                className={`inline-flex items-center rounded-lg border text-xs overflow-hidden ${
                  previewLab?.id === lab.id
                    ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-200'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setPreviewLab(lab);
                    setPreviewTab('sim');
                    setPublishedId(lab.id);
                  }}
                  className="px-2.5 py-1 font-semibold hover:bg-slate-100/80 dark:hover:bg-slate-800/80 truncate max-w-[200px]"
                >
                  {lab.title}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    removeGeneratedLab(lab.id);
                    if (previewLab?.id === lab.id) {
                      const next = generatedLabs.find(item => item.id !== lab.id) ?? null;
                      setPreviewLab(next);
                      setPublishedId(next?.id ?? null);
                    }
                    showToast(`Removed "${lab.title}".`, 'info');
                  }}
                  aria-label={`Remove ${lab.title}`}
                  className="px-1.5 py-1 border-l border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-600"
                >
                  ×
                </button>
              </div>
            ))
          )}
        </div>
        {generatedLabs.length > 0 && (
          <button
            type="button"
            onClick={() => setRoute('experiments')}
            className="text-xs font-semibold text-indigo-700 dark:text-indigo-400 hover:underline whitespace-nowrap shrink-0"
          >
            View in Experiment Library
          </button>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {lastFailedAction && (
              <button
                type="button"
                onClick={() => {
                  const action = lastFailedAction;
                  setLastFailedAction(null);
                  if (action.type === 'chat') void handleSendMessage(action.prompt);
                  else void handleGenerateSimulation();
                }}
                className="text-[11px] font-bold px-2.5 py-1 rounded-md bg-rose-600 text-white hover:bg-rose-500"
              >
                Retry
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setLastFailedAction(null);
              }}
              className="text-[11px] font-semibold underline"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left Panel: Document Upload + Multi-Turn AI Chat */}
        <section className="xl:col-span-5 flex flex-col bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
          {/* Document Drop Zone */}
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3 bg-slate-50/70 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                Soft Documents ({documents.length}/5)
              </span>
              <div className="flex items-center gap-1">
                {(['experiment', 'assignment', 'quiz'] as UploadedDocTag[]).map(tag => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold capitalize transition-colors ${
                      activeTags.includes(tag)
                        ? 'bg-teal-600 text-white'
                        : 'bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>

            <div
              onDragOver={e => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={e => {
                e.preventDefault();
                setIsDragging(false);
                if (e.dataTransfer.files?.length) {
                  void handleFilesSelected(e.dataTransfer.files);
                }
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`cursor-pointer rounded-lg border-2 border-dashed p-3.5 text-center transition-colors ${
                isDragging
                  ? 'border-teal-500 bg-teal-50/60 dark:bg-teal-950/30'
                  : 'border-slate-300 dark:border-slate-700 hover:border-teal-400'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.txt,.md,.markdown,.csv,.png,.jpg,.jpeg,.webp"
                className="hidden"
                onChange={e => {
                  if (e.target.files?.length) void handleFilesSelected(e.target.files);
                  e.target.value = '';
                }}
              />
              <Upload className="w-4 h-4 text-teal-600 mx-auto mb-1" />
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Drop PDF, TXT, MD, CSV, or worksheet image
              </div>
              <div className="text-[11px] text-slate-500">
                Up to 5 MB per file · Attached docs are tagged as {activeTags.join(', ')}
              </div>
            </div>

            {documents.length > 0 && (
              <ul className="space-y-1.5">
                {documents.map(doc => (
                  <li
                    key={doc.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                      <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                        {doc.name}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400 shrink-0">
                        {formatBytes(doc.sizeBytes)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDocuments(prev => prev.filter(d => d.id !== doc.id))}
                      aria-label={`Remove ${doc.name}`}
                      className="text-slate-400 hover:text-rose-600 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Chat Transcript */}
          <div className="h-[340px] overflow-y-auto p-4 space-y-3">
            {messages.map(msg => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[92%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-teal-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200/70 dark:border-slate-700'
                  }`}
                >
                  {msg.content}
                </div>
                <span className="text-[10px] font-mono text-slate-400 mt-1 px-1">
                  {msg.role === 'user' ? 'Teacher' : msg.modelUsed ?? 'Gemma 4'} · {msg.timestamp}
                </span>
              </div>
            ))}
            {(isSending || isGenerating) && (
              <div className="flex items-center justify-between gap-2 text-xs text-teal-600 dark:text-teal-400 px-1">
                <div className="flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  <span>
                    {retryStatus ||
                      (isGenerating
                        ? 'Gemma 4 is building your simulation, assignment, and quiz...'
                        : 'Gemma 4 is reading your message...')}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCancelAiRequest}
                  className="text-[11px] font-semibold px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>

          {/* Starter Prompts */}
          <div className="px-4 pb-2 flex flex-wrap gap-1.5">
            {STARTER_PROMPTS.map((prompt, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => void handleSendMessage(prompt)}
                disabled={isSending || isGenerating}
                className="text-left text-[10px] px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-teal-500 hover:text-teal-700 dark:hover:text-teal-300 disabled:opacity-50"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Composer + Generate Simulation Action */}
          <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="flex gap-2">
              <textarea
                rows={2}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSendMessage();
                  }
                }}
                placeholder="Ask Gemma 4 to refine objectives, variables, quiz difficulty, or rubric..."
                className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
              />
              <button
                type="button"
                onClick={() => void handleSendMessage()}
                disabled={isSending || isGenerating || (!input.trim() && documents.length === 0)}
                aria-label="Send message"
                className="px-3 rounded-lg bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white disabled:opacity-40 flex items-center justify-center shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => void handleGenerateSimulation()}
              disabled={isGenerating || isSending}
              className="w-full py-2.5 px-4 rounded-lg bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              {isGenerating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>
                {isGenerating ? 'Generating Simulation...' : 'Generate Interactive Simulation'}
              </span>
            </button>
          </div>
        </section>

        {/* Right Panel: Live Preview of Generated Simulation / Assignment / Quiz */}
        <section className="xl:col-span-7 space-y-4">
          {!previewLab ? (
            <div className="min-h-[540px] rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/60 flex flex-col items-center justify-center p-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-xl bg-teal-50 dark:bg-teal-950/50 text-teal-600 dark:text-teal-400 flex items-center justify-center">
                <Play className="w-6 h-6" />
              </div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Generated Simulation Preview
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md leading-relaxed">
                Upload your experiment sheet, assignment, or quiz PDF/text on the left and click{' '}
                <strong>Generate Interactive Simulation</strong>. Gemma 4 will build the live virtual workbench, assignment rubric, and student quiz right here.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Educator Moderation & Edit Banner */}
              <div
                className={`rounded-xl border px-4 py-3 space-y-2.5 text-xs ${
                  previewLab.reviewStatus === 'teacher-reviewed'
                    ? 'border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/80 dark:bg-indigo-950/30 text-indigo-950 dark:text-indigo-200'
                    : previewLab.moderationStatus === 'rejected'
                      ? 'border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200'
                      : 'border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5 max-w-2xl">
                    <div className="font-bold flex items-center gap-1.5">
                      {previewLab.reviewStatus === 'teacher-reviewed' ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                          <span>
                            Educator-Approved AI Draft
                            {previewLab.reviewedBy ? ` · Approved by ${previewLab.reviewedBy}` : ''}
                          </span>
                        </>
                      ) : (
                        <>
                          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                          <span>
                            Moderation Status: {(previewLab.moderationStatus ?? 'pending_review').replaceAll('_', ' ')}
                          </span>
                        </>
                      )}
                    </div>
                    <p className="text-[11px] opacity-90">
                      {previewLab.reviewStatus === 'teacher-reviewed'
                        ? 'AI-generated formulas are symbolic approximations (separate from deterministic core engines).'
                        : 'Verify objectives, safety cautions, formulas, and answer keys before approving for learners.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setEditingDraft(v => !v)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200"
                    >
                      {editingDraft ? 'Close Editor' : 'Edit Draft'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleReviewed()}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                        previewLab.reviewStatus === 'teacher-reviewed'
                          ? 'border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50'
                          : 'bg-emerald-700 hover:bg-emerald-600 text-white'
                      }`}
                    >
                      {previewLab.reviewStatus === 'teacher-reviewed' ? 'Approved ✓ (Revert)' : 'Approve AI Draft'}
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={modNoteInput}
                    onChange={e => setModNoteInput(e.target.value)}
                    placeholder="Moderation note (why approved, edits requested, or safety concern)…"
                    className="flex-1 min-w-[200px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => void handleModerateAction('changes_requested')}
                    className="px-2.5 py-1.5 rounded-lg border border-amber-400 text-xs font-semibold text-amber-900 dark:text-amber-200 hover:bg-amber-100/60"
                  >
                    Request Changes
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleModerateAction('rejected')}
                    className="px-2.5 py-1.5 rounded-lg border border-rose-300 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100/60"
                  >
                    Reject
                  </button>
                </div>

                {editingDraft && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-700">
                    <label className="space-y-1">
                      <span className="font-semibold">Edited Title</span>
                      <input
                        type="text"
                        value={previewLab.title}
                        onChange={e =>
                          setPreviewLab({ ...previewLab, title: e.target.value })
                        }
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-semibold">Curriculum Standard / Ref</span>
                      <input
                        type="text"
                        value={previewLab.curriculumRef}
                        onChange={e =>
                          setPreviewLab({ ...previewLab, curriculumRef: e.target.value })
                        }
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                      />
                    </label>
                    <label className="sm:col-span-2 space-y-1">
                      <span className="font-semibold">Safety Cautions (one per line)</span>
                      <textarea
                        rows={2}
                        value={(previewLab.safetyNotes ?? []).join('\n')}
                        onChange={e =>
                          setPreviewLab({
                            ...previewLab,
                            safetyNotes: e.target.value.split(/\r?\n/).map(s => s.trim()).filter(Boolean)
                          })
                        }
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 text-xs"
                      />
                    </label>
                  </div>
                )}
              </div>

              {/* Preview Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3">
                <div className="flex items-center gap-1">
                  {(
                    [
                      { id: 'sim', label: 'Simulation', Icon: Play },
                      { id: 'assignment', label: 'Assignment', Icon: BookOpen },
                      { id: 'quiz', label: `Quiz (${previewLab.questions.length})`, Icon: HelpCircle }
                    ] as const
                  ).map(({ id, label, Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setPreviewTab(id)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                        previewTab === id
                          ? 'bg-teal-600 text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePublishLab}
                    className="px-3.5 py-1.5 rounded-lg bg-slate-900 dark:bg-teal-600 hover:opacity-90 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      {publishedId === previewLab.id ? 'Saved in Lab' : 'Save to Lab'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      addGeneratedLab(previewLab);
                      setPublishedId(previewLab.id);
                      startExperiment(previewLab.id);
                    }}
                    className="px-3 py-1.5 rounded-lg border border-teal-500 text-teal-700 dark:text-teal-300 text-xs font-semibold hover:bg-teal-50 dark:hover:bg-teal-950/40 whitespace-nowrap"
                  >
                    Open in Virtual Lab
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      downloadGeneratedLabFile(previewLab);
                      showToast(`Downloaded "${previewLab.title}" for offline use.`, 'success');
                    }}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Offline</span>
                  </button>

                  {classrooms.length > 0 && (
                    <div className="flex items-center gap-1.5">
                      <select
                        aria-label="Select classroom to assign"
                        value={assignClassId}
                        onChange={e => setAssignClassId(e.target.value)}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1.5 text-[11px] font-semibold"
                      >
                        {classrooms.map(c => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => void handleAssignToClass()}
                        className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold whitespace-nowrap"
                      >
                        Assign
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {previewTab === 'sim' && <GeneratedSimulationView lab={previewLab} />}

              {previewTab === 'assignment' && (
                <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                  <div>
                    <span className="text-[11px] font-mono text-teal-600 dark:text-teal-400">
                      {previewLab.curriculumRef} · {previewLab.gradeLevel}
                    </span>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                      {previewLab.assignment.title}
                    </h2>
                    <p className="text-xs text-slate-500 mt-1">
                      Suggested due date: {previewLab.assignment.dueDate}
                    </p>
                  </div>
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    {previewLab.assignment.instructions}
                  </p>
                  <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-4">
                    <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                      Assessment Rubric
                    </h3>
                    <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                      {previewLab.assignment.rubricPoints.map((pt, i) => (
                        <li key={i} className="flex items-start gap-2.5">
                          <span className="font-mono font-bold text-teal-600">{i + 1}.</span>
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {previewTab === 'quiz' && (
                <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    Generated Student Quiz ({previewLab.questions.length} Questions)
                  </h2>
                  <div className="space-y-4">
                    {previewLab.questions.map((q, qi) => (
                      <div key={q.id || qi} className="space-y-2 pb-4 border-b border-slate-100 dark:border-slate-800 last:border-b-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-white">
                          {qi + 1}. {q.question}
                        </div>
                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                          {q.options.map((opt, oi) => (
                            <li
                              key={oi}
                              className={`p-2.5 rounded-lg border ${
                                oi === q.correctIndex
                                  ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 font-semibold'
                                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              {opt}
                            </li>
                          ))}
                        </ul>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Explanation: {q.explanation}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

        </section>
      </div>
    </div>
  );
};
