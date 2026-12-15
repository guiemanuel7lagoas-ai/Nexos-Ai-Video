import { useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  Download,
  FileText,
  Layers,
  Loader2,
  RefreshCw,
  Save,
  SlidersHorizontal,
} from 'lucide-react';
import { downloadScriptAsTxt } from '../services/apiService';
import type {
  PipelineStage,
  ScriptData,
  StoryboardScene,
  VideoPlatform,
  VideoProject,
} from '../types/nexos';
import { ScriptEditorView } from './ScriptEditorView';
import { StoryboardView } from './StoryboardView';

interface ProjectWorkspaceProps {
  project: VideoProject;
  scenes: StoryboardScene[];
  loadingScenes: boolean;
  isGeneratingScript: boolean;
  onBack: () => void;
  onGenerateScript: () => Promise<void>;
  onSaveScript: (title: string, script: ScriptData) => Promise<void>;
  onUpdateProjectMetadata: (updates: {
    title: string;
    topic: string;
    platform: VideoPlatform;
    targetDurationSec: number;
    tone: string;
    targetAudience: string;
  }) => Promise<void>;
  onUpdateScene: (
    sceneId: string,
    patch: Partial<StoryboardScene>,
    nextAllScenes: StoryboardScene[]
  ) => Promise<void>;
  onAddScene: () => Promise<void>;
  onDuplicateScene: (scene: StoryboardScene) => Promise<void>;
  onDeleteScene: (sceneId: string) => Promise<void>;
  onReorderScenes: (reordered: StoryboardScene[]) => Promise<void>;
}

const PIPELINE_STEPS: Array<{ id: PipelineStage; label: string; phase: number }> = [
  { id: 'idea', label: 'Ideia', phase: 1 },
  { id: 'script', label: 'Roteiro', phase: 1 },
  { id: 'storyboard', label: 'Storyboard', phase: 1 },
  { id: 'media', label: 'Mídia', phase: 3 },
  { id: 'narration', label: 'Narração', phase: 3 },
  { id: 'subtitles', label: 'Legendas', phase: 4 },
  { id: 'editing', label: 'Edição', phase: 4 },
  { id: 'export', label: 'Exportação', phase: 5 },
];

export function ProjectWorkspace({
  project,
  scenes,
  loadingScenes,
  isGeneratingScript,
  onBack,
  onGenerateScript,
  onSaveScript,
  onUpdateProjectMetadata,
  onUpdateScene,
  onAddScene,
  onDuplicateScene,
  onDeleteScene,
  onReorderScenes,
}: ProjectWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<'script' | 'storyboard' | 'config'>(
    project.script ? 'script' : 'script'
  );

  // Project config form state
  const [metaTitle, setMetaTitle] = useState(project.title);
  const [metaTopic, setMetaTopic] = useState(project.topic);
  const [metaPlatform, setMetaPlatform] = useState<VideoPlatform>(project.platform);
  const [metaDuration, setMetaDuration] = useState(project.targetDurationSec);
  const [metaTone, setMetaTone] = useState(project.tone);
  const [metaAudience, setMetaAudience] = useState(project.targetAudience);
  const [savingMeta, setSavingMeta] = useState(false);
  const [metaSaved, setMetaSaved] = useState(false);

  const currentStageIndex = PIPELINE_STEPS.findIndex((s) => s.id === project.pipelineStage);

  const handleSaveMeta = async (e: FormEvent) => {
    e.preventDefault();
    setSavingMeta(true);
    setMetaSaved(false);
    try {
      await onUpdateProjectMetadata({
        title: metaTitle,
        topic: metaTopic,
        platform: metaPlatform,
        targetDurationSec: metaDuration,
        tone: metaTone,
        targetAudience: metaAudience,
      });
      setMetaSaved(true);
      setTimeout(() => setMetaSaved(false), 2000);
    } finally {
      setSavingMeta(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header do projeto */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Voltar ao painel</span>
          </button>
          <h1 className="font-display text-2xl font-bold text-white truncate">
            {project.title}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
            <span>{project.platform}</span>
            <span aria-hidden="true">·</span>
            <span>{project.aspectRatio} (1080×1920)</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              Alvo: {project.targetDurationSec}s
            </span>
            <span aria-hidden="true">·</span>
            <span>Tom: {project.tone}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={isGeneratingScript || project.processingStatus === 'generating_script'}
            onClick={() => void onGenerateScript()}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-zinc-200 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 rounded-lg transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            {isGeneratingScript ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            <span>{project.script ? 'Regenerar Roteiro IA' : 'Gerar Roteiro IA'}</span>
          </button>

          <button
            type="button"
            disabled={!project.script && scenes.length === 0}
            onClick={() => downloadScriptAsTxt(project, scenes)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-violet-600 hover:bg-violet-500 disabled:opacity-40 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exportar TXT</span>
          </button>
        </div>
      </div>

      {/* Pipeline visual progress (modular architecture 1 -> 8) */}
      <div className="bg-[#111115] border border-zinc-800 rounded-xl p-4 overflow-x-auto">
        <div className="flex items-center justify-between min-w-[680px] gap-2">
          {PIPELINE_STEPS.map((step, index) => {
            const isCompleted = index <= currentStageIndex && project.script != null;
            const isActive = step.id === project.pipelineStage;
            const isFuturePhase = step.phase > 1;
            return (
              <div key={step.id} className="flex-1 flex items-center gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-6 h-6 rounded-full text-[11px] font-mono flex items-center justify-center shrink-0 tabular-nums border ${
                      isActive
                        ? 'bg-violet-600 border-violet-500 text-white'
                        : isCompleted
                        ? 'bg-emerald-600/20 border-emerald-500/50 text-emerald-300'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-500'
                    }`}
                  >
                    {isCompleted && !isActive ? '✓' : index + 1}
                  </span>
                  <div className="min-w-0">
                    <p
                      className={`text-xs font-medium truncate ${
                        isActive
                          ? 'text-white'
                          : isFuturePhase
                          ? 'text-zinc-500'
                          : 'text-zinc-300'
                      }`}
                    >
                      {step.label}
                    </p>
                    <p className="text-[10px] text-zinc-600">
                      {isFuturePhase ? `Fase ${step.phase}` : 'Disponível'}
                    </p>
                  </div>
                </div>
                {index < PIPELINE_STEPS.length - 1 && (
                  <div className="h-px flex-1 bg-zinc-800" aria-hidden="true" />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Sub-navigation tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#111115] border border-zinc-800 rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('script')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'script'
              ? 'bg-violet-600 text-white'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Roteiro IA</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('storyboard')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
            activeTab === 'storyboard'
              ? 'bg-violet-600 text-white'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Storyboard ({scenes.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('config')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'config'
              ? 'bg-violet-600 text-white'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>Configurações do Projeto</span>
        </button>
      </div>

      {activeTab === 'script' && (
        <ScriptEditorView
          project={project}
          isGenerating={isGeneratingScript}
          onGenerateScript={onGenerateScript}
          onSaveScript={onSaveScript}
          onGoToStoryboard={() => setActiveTab('storyboard')}
        />
      )}

      {activeTab === 'storyboard' && (
        <StoryboardView
          project={project}
          scenes={scenes}
          loadingScenes={loadingScenes}
          onUpdateScene={onUpdateScene}
          onAddScene={onAddScene}
          onDuplicateScene={onDuplicateScene}
          onDeleteScene={onDeleteScene}
          onReorderScenes={onReorderScenes}
        />
      )}

      {activeTab === 'config' && (
        <form
          onSubmit={(e) => void handleSaveMeta(e)}
          className="bg-[#111115] border border-zinc-800 rounded-xl p-6 space-y-5 max-w-2xl"
        >
          <div>
            <h2 className="font-display text-base font-semibold text-white">
              Parâmetros do Projeto
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Ajuste tema, plataforma ou duração alvo para novas gerações de roteiro.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Título do projeto
              </label>
              <input
                type="text"
                value={metaTitle}
                onChange={(e) => setMetaTitle(e.target.value)}
                required
                maxLength={160}
                className="w-full bg-[#09090B] border border-zinc-800 focus:border-violet-500 rounded-lg px-3.5 py-2 text-sm text-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Tema central
              </label>
              <textarea
                rows={3}
                value={metaTopic}
                onChange={(e) => setMetaTopic(e.target.value)}
                required
                maxLength={600}
                className="w-full bg-[#09090B] border border-zinc-800 focus:border-violet-500 rounded-lg p-3.5 text-sm text-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Plataforma
                </label>
                <select
                  value={metaPlatform}
                  onChange={(e) => setMetaPlatform(e.target.value as VideoPlatform)}
                  className="w-full bg-[#09090B] border border-zinc-800 focus:border-violet-500 rounded-lg px-3 py-2 text-sm text-white focus:outline-none"
                >
                  <option value="TikTok">TikTok</option>
                  <option value="Instagram Reels">Instagram Reels</option>
                  <option value="YouTube Shorts">YouTube Shorts</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Duração alvo (segundos)
                </label>
                <input
                  type="number"
                  min={15}
                  max={120}
                  value={metaDuration}
                  onChange={(e) =>
                    setMetaDuration(Math.min(120, Math.max(15, Number(e.target.value) || 30)))
                  }
                  className="w-full bg-[#09090B] border border-zinc-800 focus:border-violet-500 rounded-lg px-3 py-2 text-sm text-white tabular-nums focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Tom
                </label>
                <input
                  type="text"
                  value={metaTone}
                  onChange={(e) => setMetaTone(e.target.value)}
                  maxLength={80}
                  className="w-full bg-[#09090B] border border-zinc-800 focus:border-violet-500 rounded-lg px-3 py-2 text-sm text-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Público-alvo
                </label>
                <input
                  type="text"
                  value={metaAudience}
                  onChange={(e) => setMetaAudience(e.target.value)}
                  maxLength={160}
                  className="w-full bg-[#09090B] border border-zinc-800 focus:border-violet-500 rounded-lg px-3 py-2 text-sm text-white focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            {metaSaved && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                <Check className="w-3.5 h-3.5" />
                Salvo
              </span>
            )}
            <button
              type="submit"
              disabled={savingMeta}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
            >
              {savingMeta ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>Salvar Configurações</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
