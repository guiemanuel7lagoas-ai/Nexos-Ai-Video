import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  CopyPlus,
  Film,
  Image as ImageIcon,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { requestRefineScene } from '../services/apiService';
import type { StoryboardScene, VideoProject } from '../types/nexos';

interface StoryboardViewProps {
  project: VideoProject;
  scenes: StoryboardScene[];
  loadingScenes: boolean;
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

const TRANSITION_OPTIONS = [
  'Corte seco',
  'Zoom rápido',
  'Deslizar lateral',
  'Dissolver suave',
  'Corte no ritmo da fala',
  'Flash de transição',
];

export function StoryboardView({
  project,
  scenes,
  loadingScenes,
  onUpdateScene,
  onAddScene,
  onDuplicateScene,
  onDeleteScene,
  onReorderScenes,
}: StoryboardViewProps) {
  const [selectedSceneId, setSelectedSceneId] = useState<string | null>(null);
  const [draft, setDraft] = useState<StoryboardScene | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [refineInstruction, setRefineInstruction] = useState('');
  const [refining, setRefining] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (scenes.length === 0) {
      setSelectedSceneId(null);
      setDraft(null);
      return;
    }
    const found = scenes.find((s) => s.id === selectedSceneId) || scenes[0];
    setSelectedSceneId(found.id);
    setDraft({ ...found });
  }, [scenes, selectedSceneId]);

  const totalDuration = scenes.reduce((acc, s) => acc + s.durationSec, 0);

  const handleSaveCurrentScene = async () => {
    if (!draft) return;
    setSavingId(draft.id);
    setErrorMsg(null);
    setSavedNotice(false);
    try {
      const nextAll = scenes.map((s) => (s.id === draft.id ? draft : s));
      await onUpdateScene(
        draft.id,
        {
          title: draft.title,
          durationSec: draft.durationSec,
          narration: draft.narration,
          visualDescription: draft.visualDescription,
          mediaPrompt: draft.mediaPrompt,
          onScreenText: draft.onScreenText,
          transition: draft.transition,
        },
        nextAll
      );
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao salvar cena.');
    } finally {
      setSavingId(null);
    }
  };

  const handleRefineWithAI = async () => {
    if (!draft || !refineInstruction.trim()) return;
    setRefining(true);
    setErrorMsg(null);
    try {
      const neighboringSummary = scenes
        .filter((s) => s.id !== draft.id)
        .map((s) => `Cena ${s.order} (${s.durationSec}s): ${s.title} — ${s.narration}`)
        .join('\n');

      const refined = await requestRefineScene({
        projectTopic: project.topic,
        platform: project.platform,
        tone: project.tone,
        instruction: refineInstruction.trim(),
        targetScene: {
          order: draft.order,
          title: draft.title,
          durationSec: draft.durationSec,
          narration: draft.narration,
          visualDescription: draft.visualDescription,
          mediaPrompt: draft.mediaPrompt,
          onScreenText: draft.onScreenText,
          transition: draft.transition,
        },
        neighboringScenesSummary: neighboringSummary,
      });

      const updatedDraft: StoryboardScene = {
        ...draft,
        title: refined.title,
        durationSec: refined.durationSec,
        narration: refined.narration,
        visualDescription: refined.visualDescription,
        mediaPrompt: refined.mediaPrompt,
        onScreenText: refined.onScreenText,
        transition: refined.transition,
      };
      setDraft(updatedDraft);
      const nextAll = scenes.map((s) => (s.id === draft.id ? updatedDraft : s));
      await onUpdateScene(draft.id, refined, nextAll);
      setRefineInstruction('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao refinar cena com IA.');
    } finally {
      setRefining(false);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= scenes.length) return;
    const copy = [...scenes];
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIdx, 0, moved);
    await onReorderScenes(copy);
  };

  const handleCopyPrompt = async (prompt: string) => {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 1800);
    } catch {
      // ignore
    }
  };

  if (loadingScenes) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-24 bg-[#111115] border border-zinc-800 rounded-xl animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-[#111115] border border-zinc-800 rounded-xl p-4">
        <div>
          <h2 className="font-display text-base font-semibold text-white">
            Storyboard por Cenas (9:16)
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5 tabular-nums">
            {scenes.length} cena{scenes.length === 1 ? '' : 's'} · Duração estimada total:{' '}
            <span className="text-zinc-200 font-medium">{totalDuration}s</span> (alvo:{' '}
            {project.targetDurationSec}s)
          </p>
        </div>

        <button
          type="button"
          onClick={() => void onAddScene()}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Adicionar Cena</span>
        </button>
      </div>

      {errorMsg && (
        <div className="p-3 bg-rose-950/40 border border-rose-800/60 rounded-lg text-xs text-rose-300">
          {errorMsg}
        </div>
      )}

      {scenes.length === 0 ? (
        <div className="bg-[#111115] border border-zinc-800 rounded-xl p-10 text-center space-y-4">
          <p className="text-sm text-zinc-300">
            Este projeto ainda não possui cenas no storyboard.
          </p>
          <p className="text-xs text-zinc-500 max-w-md mx-auto">
            Gere um roteiro na aba anterior para criar as cenas automaticamente ou adicione a primeira cena manualmente.
          </p>
          <button
            type="button"
            onClick={() => void onAddScene()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-violet-600 hover:bg-violet-500 rounded-lg cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Criar Cena 1</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Lista ordenada de cenas */}
          <div className="xl:col-span-5 space-y-2.5">
            {scenes.map((scene, index) => {
              const isSelected = draft?.id === scene.id;
              return (
                <div
                  key={scene.id}
                  onClick={() => {
                    setSelectedSceneId(scene.id);
                    setConfirmDeleteId(null);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedSceneId(scene.id);
                    }
                  }}
                  className={`p-4 rounded-xl border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-violet-600/10 border-violet-500/70'
                      : 'bg-[#111115] border-zinc-800 hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-xs text-zinc-400 tabular-nums">
                        <span className="font-mono font-semibold text-violet-300">
                          {String(scene.order).padStart(2, '0')}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{scene.durationSec}s</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{scene.transition}</span>
                      </div>
                      <h3 className="text-sm font-semibold text-white mt-1 truncate">
                        {scene.title}
                      </h3>
                      <p className="text-xs text-zinc-400 mt-1 line-clamp-2 leading-relaxed">
                        {scene.narration || scene.visualDescription || 'Sem descrição ainda'}
                      </p>
                    </div>

                    <div
                      className="flex flex-col gap-1 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => void handleMove(index, -1)}
                        aria-label="Mover cena para cima"
                        className="p-1 text-zinc-500 hover:text-zinc-200 disabled:opacity-25 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={index === scenes.length - 1}
                        onClick={() => void handleMove(index, 1)}
                        aria-label="Mover cena para baixo"
                        className="p-1 text-zinc-500 hover:text-zinc-200 disabled:opacity-25 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Inspetor + Prévia 9:16 da cena selecionada */}
          {draft && (
            <div className="xl:col-span-7 bg-[#111115] border border-zinc-800 rounded-xl p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-zinc-800">
                <div>
                  <p className="text-xs text-violet-400 font-mono tabular-nums">
                    CENA {String(draft.order).padStart(2, '0')}
                  </p>
                  <h3 className="font-display text-lg font-semibold text-white">
                    {draft.title}
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void onDuplicateScene(draft)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-300 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 rounded-lg cursor-pointer"
                  >
                    <CopyPlus className="w-3.5 h-3.5" />
                    <span>Duplicar</span>
                  </button>

                  {confirmDeleteId === draft.id ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          void onDeleteScene(draft.id);
                          setConfirmDeleteId(null);
                        }}
                        className="px-3 py-1.5 text-xs font-medium text-white bg-rose-600 hover:bg-rose-500 rounded-lg cursor-pointer"
                      >
                        Confirmar exclusão
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1.5 text-xs text-zinc-400 hover:text-white cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(draft.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-400 hover:text-rose-400 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Excluir</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                {/* Preview vertical 9:16 do quadro */}
                <div className="md:col-span-4 space-y-2">
                  <p className="text-[11px] font-medium text-zinc-400">
                    Prévia de enquadramento 9:16
                  </p>
                  <div className="aspect-[9/16] w-full max-w-[220px] mx-auto md:mx-0 bg-[#09090B] border border-zinc-800 rounded-xl p-3.5 flex flex-col justify-between relative overflow-hidden">
                    <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500 tabular-nums">
                      <span>CENA {String(draft.order).padStart(2, '0')}</span>
                      <span>{draft.durationSec}s</span>
                    </div>

                    <div className="my-auto text-center space-y-2.5 px-1">
                      {draft.onScreenText ? (
                        <p className="font-display text-sm font-bold text-white leading-snug bg-black/75 border border-zinc-700/80 rounded-lg px-2.5 py-2">
                          {draft.onScreenText}
                        </p>
                      ) : (
                        <p className="text-xs text-zinc-600">Sem texto na tela</p>
                      )}
                      <p className="text-[11px] text-zinc-400 leading-relaxed line-clamp-4">
                        {draft.visualDescription || 'Adicione a descrição visual da cena'}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-between text-[10px] text-zinc-500">
                      <span className="truncate">{draft.transition}</span>
                      <span className="inline-flex items-center gap-1 shrink-0">
                        {draft.mediaAssetType === 'video' ? (
                          <Film className="w-3 h-3" />
                        ) : (
                          <ImageIcon className="w-3 h-3" />
                        )}
                        <span>Fase 3</span>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Campos editáveis da cena */}
                <div className="md:col-span-8 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-zinc-300 mb-1">
                        Título da cena
                      </label>
                      <input
                        type="text"
                        value={draft.title}
                        onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                        maxLength={140}
                        className="w-full bg-[#09090B] border border-zinc-800 focus:border-violet-500 rounded-lg px-3 py-2 text-sm text-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1">
                        Duração (seg)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={60}
                        value={draft.durationSec}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            durationSec: Math.min(60, Math.max(1, Number(e.target.value) || 1)),
                          })
                        }
                        className="w-full bg-[#09090B] border border-zinc-800 focus:border-violet-500 rounded-lg px-3 py-2 text-sm text-white tabular-nums focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1">
                      Narração da cena (PT-BR)
                    </label>
                    <textarea
                      rows={3}
                      value={draft.narration}
                      onChange={(e) => setDraft({ ...draft, narration: e.target.value })}
                      maxLength={2000}
                      className="w-full bg-[#09090B] border border-zinc-800 focus:border-violet-500 rounded-lg p-3 text-sm text-zinc-100 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1">
                        Texto na tela
                      </label>
                      <input
                        type="text"
                        value={draft.onScreenText}
                        onChange={(e) => setDraft({ ...draft, onScreenText: e.target.value })}
                        maxLength={300}
                        placeholder="Frase curta de impacto"
                        className="w-full bg-[#09090B] border border-zinc-800 focus:border-violet-500 rounded-lg px-3 py-2 text-sm text-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1">
                        Transição recomendada
                      </label>
                      <select
                        value={
                          TRANSITION_OPTIONS.includes(draft.transition)
                            ? draft.transition
                            : 'custom'
                        }
                        onChange={(e) => {
                          if (e.target.value !== 'custom') {
                            setDraft({ ...draft, transition: e.target.value });
                          }
                        }}
                        className="w-full bg-[#09090B] border border-zinc-800 focus:border-violet-500 rounded-lg px-3 py-2 text-sm text-white focus:outline-none"
                      >
                        {TRANSITION_OPTIONS.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                        {!TRANSITION_OPTIONS.includes(draft.transition) && (
                          <option value="custom">{draft.transition}</option>
                        )}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1">
                      Descrição visual
                    </label>
                    <textarea
                      rows={2}
                      value={draft.visualDescription}
                      onChange={(e) =>
                        setDraft({ ...draft, visualDescription: e.target.value })
                      }
                      maxLength={2000}
                      className="w-full bg-[#09090B] border border-zinc-800 focus:border-violet-500 rounded-lg p-3 text-sm text-zinc-200 focus:outline-none"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-medium text-zinc-300">
                        Prompt para geração de imagem / vídeo (9:16)
                      </label>
                      <button
                        type="button"
                        onClick={() => void handleCopyPrompt(draft.mediaPrompt)}
                        className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white cursor-pointer"
                      >
                        {copiedPrompt ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedPrompt ? 'Copiado' : 'Copiar prompt'}</span>
                      </button>
                    </div>
                    <textarea
                      rows={3}
                      value={draft.mediaPrompt}
                      onChange={(e) => setDraft({ ...draft, mediaPrompt: e.target.value })}
                      maxLength={2000}
                      className="w-full bg-[#09090B] border border-zinc-800 focus:border-violet-500 rounded-lg p-3 text-xs font-mono text-zinc-300 focus:outline-none"
                    />
                    <p className="text-[11px] text-zinc-500 mt-1">
                      Mídia associada:{' '}
                      {draft.mediaAssetName
                        ? draft.mediaAssetName
                        : 'Aguardando módulo de geração e importação de mídia (Fase 3)'}
                    </p>
                  </div>

                  <div className="pt-2 flex items-center justify-end gap-3">
                    {savedNotice && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                        <Check className="w-3.5 h-3.5" />
                        Cena atualizada
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleSaveCurrentScene()}
                      disabled={savingId === draft.id}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {savingId === draft.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Save className="w-3.5 h-3.5" />
                      )}
                      <span>Salvar Cena</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Refinamento contextual com Gemini apenas para esta cena */}
              <div className="pt-4 border-t border-zinc-800 space-y-2.5">
                <label className="block text-xs font-medium text-zinc-300">
                  Refinar apenas esta cena com Gemini (mantém coerência com as demais)
                </label>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={refineInstruction}
                    onChange={(e) => setRefineInstruction(e.target.value)}
                    placeholder="Ex.: Deixe a fala mais direta e sugira um close de câmera com texto mais curto"
                    className="flex-1 bg-[#09090B] border border-zinc-800 focus:border-violet-500 rounded-lg px-3.5 py-2 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={refining || !refineInstruction.trim()}
                    onClick={() => void handleRefineWithAI()}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-zinc-800 hover:bg-violet-600 border border-zinc-700 hover:border-violet-500 rounded-lg transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    {refining ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span>{refining ? 'Refinando...' : 'Refinar Cena'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
