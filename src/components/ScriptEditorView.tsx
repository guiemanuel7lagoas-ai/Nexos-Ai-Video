import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Loader2,
  Save,
  Sparkles,
} from 'lucide-react';
import type { ScriptData, VideoProject } from '../types/nexos';

interface ScriptEditorViewProps {
  project: VideoProject;
  isGenerating: boolean;
  onGenerateScript: () => Promise<void>;
  onSaveScript: (title: string, script: ScriptData) => Promise<void>;
  onGoToStoryboard: () => void;
}

export function ScriptEditorView({
  project,
  isGenerating,
  onGenerateScript,
  onSaveScript,
  onGoToStoryboard,
}: ScriptEditorViewProps) {
  const [title, setTitle] = useState(project.script?.optimizedTitle || project.title);
  const [hooks, setHooks] = useState<[string, string, string]>(
    project.script?.hooks || ['', '', '']
  );
  const [selectedHookIndex, setSelectedHookIndex] = useState<number>(
    project.script?.selectedHookIndex ?? 0
  );
  const [fullScript, setFullScript] = useState(project.script?.fullScript || '');
  const [narrationPtBr, setNarrationPtBr] = useState(project.script?.narrationPtBr || '');
  const [callToAction, setCallToAction] = useState(project.script?.callToAction || '');
  const [publishCaption, setPublishCaption] = useState(project.script?.publishCaption || '');
  const [hashtagsText, setHashtagsText] = useState(
    (project.script?.hashtags || []).join(' ')
  );
  const [retentionNotes, setRetentionNotes] = useState(
    project.script?.retentionNotes || ''
  );

  const [saving, setSaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (project.script) {
      setTitle(project.script.optimizedTitle || project.title);
      setHooks(project.script.hooks);
      setSelectedHookIndex(project.script.selectedHookIndex);
      setFullScript(project.script.fullScript);
      setNarrationPtBr(project.script.narrationPtBr);
      setCallToAction(project.script.callToAction);
      setPublishCaption(project.script.publishCaption);
      setHashtagsText(project.script.hashtags.join(' '));
      setRetentionNotes(project.script.retentionNotes);
    }
  }, [project.id, project.script, project.title]);

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore clipboard errors if blocked
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setSaveError(null);
    setSavedOk(false);
    try {
      const parsedTags = hashtagsText
        .split(/[\s,]+/)
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 20)
        .map((t) => (t.startsWith('#') ? t : `#${t}`));

      await onSaveScript(title.trim() || project.title, {
        optimizedTitle: title.trim() || project.title,
        hooks,
        selectedHookIndex,
        fullScript,
        narrationPtBr,
        callToAction,
        publishCaption,
        hashtags: parsedTags,
        retentionNotes,
      });
      setSavedOk(true);
      setTimeout(() => setSavedOk(false), 2200);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Erro ao salvar roteiro.');
    } finally {
      setSaving(false);
    }
  };

  if (isGenerating || project.processingStatus === 'generating_script') {
    return (
      <div className="bg-[#111115] border border-zinc-800 rounded-xl p-10 text-center space-y-4">
        <Loader2 className="w-8 h-8 text-violet-400 animate-spin mx-auto" />
        <div className="space-y-1">
          <h3 className="font-display text-lg font-semibold text-white">
            Gerando roteiro e storyboard com Gemini
          </h3>
          <p className="text-sm text-zinc-400 max-w-md mx-auto">
            Estruturando título, 3 opções de gancho, narração em português brasileiro, cenas
            temporizadas e prompts visuais para {project.platform}.
          </p>
        </div>
      </div>
    );
  }

  if (!project.script) {
    return (
      <div className="bg-[#111115] border border-zinc-800 rounded-xl p-10 text-center space-y-5">
        {project.processingStatus === 'error' && project.lastError ? (
          <div className="max-w-lg mx-auto p-3.5 bg-rose-950/40 border border-rose-800/60 rounded-lg flex items-start gap-2.5 text-left text-xs text-rose-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{project.lastError}</span>
          </div>
        ) : null}

        <div className="space-y-1.5">
          <h3 className="font-display text-lg font-semibold text-white">
            Nenhum roteiro gerado ainda
          </h3>
          <p className="text-sm text-zinc-400 max-w-lg mx-auto">
            Tema definido: <span className="text-zinc-200">{project.topic}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => void onGenerateScript()}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          <span>Gerar Roteiro com Gemini</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-[#111115] border border-zinc-800 rounded-xl p-4">
        <div className="space-y-0.5">
          <h2 className="font-display text-base font-semibold text-white">
            Roteiro Estruturado e Edição
          </h2>
          <p className="text-xs text-zinc-400">
            Ajuste qualquer bloco abaixo. Suas edições no roteiro não apagam cenas do storyboard.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {savedOk && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
              <Check className="w-3.5 h-3.5" />
              Salvo
            </span>
          )}
          <button
            type="button"
            onClick={onGoToStoryboard}
            className="px-3.5 py-2 text-xs font-medium text-zinc-200 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 rounded-lg transition-colors cursor-pointer"
          >
            Abrir Storyboard ({project.scenesCount})
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>Salvar Alterações</span>
          </button>
        </div>
      </div>

      {saveError && (
        <div className="p-3 bg-rose-950/40 border border-rose-800/60 rounded-lg text-xs text-rose-300">
          {saveError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Coluna principal */}
        <div className="lg:col-span-8 space-y-6">
          {/* Título Otimizado */}
          <div className="bg-[#111115] border border-zinc-800 rounded-xl p-5 space-y-2">
            <label htmlFor="script-title" className="block text-xs font-medium text-zinc-300">
              1. Título otimizado
            </label>
            <input
              id="script-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={200}
              className="w-full bg-[#09090B] border border-zinc-800 focus:border-violet-500 rounded-lg px-3.5 py-2.5 text-sm font-medium text-white focus:outline-none"
            />
          </div>

          {/* 3 Opções de Gancho */}
          <div className="bg-[#111115] border border-zinc-800 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-zinc-300">
                2. Três opções de gancho inicial (primeiros 3 segundos)
              </span>
              <span className="text-[11px] text-zinc-500">Selecione o gancho principal</span>
            </div>
            <div className="space-y-2.5">
              {hooks.map((hookText, idx) => {
                const selected = selectedHookIndex === idx;
                return (
                  <div
                    key={idx}
                    className={`p-3 rounded-lg border transition-colors ${
                      selected
                        ? 'bg-violet-600/10 border-violet-500/60'
                        : 'bg-[#09090B] border-zinc-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedHookIndex(idx)}
                        className="inline-flex items-center gap-2 text-xs font-medium text-zinc-200 cursor-pointer"
                      >
                        <span
                          className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                            selected ? 'border-violet-400 bg-violet-600' : 'border-zinc-600'
                          }`}
                        >
                          {selected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                        </span>
                        <span>Gancho {idx + 1}</span>
                      </button>
                      {selected && (
                        <span className="text-[11px] font-medium text-violet-300">
                          Selecionado
                        </span>
                      )}
                    </div>
                    <input
                      type="text"
                      value={hookText}
                      onChange={(e) => {
                        const next: [string, string, string] = [...hooks] as [string, string, string];
                        next[idx] = e.target.value;
                        setHooks(next);
                      }}
                      maxLength={350}
                      className="w-full bg-transparent text-sm text-zinc-100 focus:outline-none"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Roteiro Completo */}
          <div className="bg-[#111115] border border-zinc-800 rounded-xl p-5 space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="full-script" className="text-xs font-medium text-zinc-300">
                3. Roteiro completo estruturado
              </label>
              <button
                type="button"
                onClick={() => void handleCopy('fullScript', fullScript)}
                className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white cursor-pointer"
              >
                {copiedKey === 'fullScript' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey === 'fullScript' ? 'Copiado' : 'Copiar'}</span>
              </button>
            </div>
            <textarea
              id="full-script"
              value={fullScript}
              onChange={(e) => setFullScript(e.target.value)}
              rows={9}
              maxLength={12000}
              className="w-full bg-[#09090B] border border-zinc-800 focus:border-violet-500 rounded-lg p-3.5 text-sm text-zinc-100 leading-relaxed focus:outline-none"
            />
          </div>

          {/* Narração PT-BR */}
          <div className="bg-[#111115] border border-zinc-800 rounded-xl p-5 space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="narration-ptbr" className="text-xs font-medium text-zinc-300">
                4. Narração contínua em português brasileiro
              </label>
              <button
                type="button"
                onClick={() => void handleCopy('narration', narrationPtBr)}
                className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white cursor-pointer"
              >
                {copiedKey === 'narration' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey === 'narration' ? 'Copiado' : 'Copiar'}</span>
              </button>
            </div>
            <textarea
              id="narration-ptbr"
              value={narrationPtBr}
              onChange={(e) => setNarrationPtBr(e.target.value)}
              rows={6}
              maxLength={12000}
              className="w-full bg-[#09090B] border border-zinc-800 focus:border-violet-500 rounded-lg p-3.5 text-sm text-zinc-100 leading-relaxed focus:outline-none"
            />
          </div>
        </div>

        {/* Coluna lateral: CTA, Legenda, Hashtags e Notas */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-[#111115] border border-zinc-800 rounded-xl p-5 space-y-2">
            <label htmlFor="script-cta" className="block text-xs font-medium text-zinc-300">
              5. Chamada para ação (CTA)
            </label>
            <textarea
              id="script-cta"
              value={callToAction}
              onChange={(e) => setCallToAction(e.target.value)}
              rows={3}
              maxLength={400}
              className="w-full bg-[#09090B] border border-zinc-800 focus:border-violet-500 rounded-lg p-3 text-sm text-zinc-100 focus:outline-none"
            />
          </div>

          <div className="bg-[#111115] border border-zinc-800 rounded-xl p-5 space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="publish-caption" className="text-xs font-medium text-zinc-300">
                6. Legenda para publicação ({project.platform})
              </label>
              <button
                type="button"
                onClick={() => void handleCopy('caption', publishCaption)}
                className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white cursor-pointer"
              >
                {copiedKey === 'caption' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey === 'caption' ? 'Copiado' : 'Copiar'}</span>
              </button>
            </div>
            <textarea
              id="publish-caption"
              value={publishCaption}
              onChange={(e) => setPublishCaption(e.target.value)}
              rows={5}
              maxLength={2200}
              className="w-full bg-[#09090B] border border-zinc-800 focus:border-violet-500 rounded-lg p-3 text-sm text-zinc-100 focus:outline-none"
            />
          </div>

          <div className="bg-[#111115] border border-zinc-800 rounded-xl p-5 space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="script-hashtags" className="text-xs font-medium text-zinc-300">
                7. Hashtags relevantes
              </label>
              <button
                type="button"
                onClick={() => void handleCopy('hashtags', hashtagsText)}
                className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white cursor-pointer"
              >
                {copiedKey === 'hashtags' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey === 'hashtags' ? 'Copiado' : 'Copiar'}</span>
              </button>
            </div>
            <textarea
              id="script-hashtags"
              value={hashtagsText}
              onChange={(e) => setHashtagsText(e.target.value)}
              rows={3}
              placeholder="#produtividade #videoscurtos"
              className="w-full bg-[#09090B] border border-zinc-800 focus:border-violet-500 rounded-lg p-3 text-xs font-mono text-violet-300 focus:outline-none"
            />
          </div>

          <div className="bg-[#111115] border border-zinc-800 rounded-xl p-5 space-y-2">
            <label htmlFor="retention-notes" className="block text-xs font-medium text-zinc-300">
              8. Notas de ritmo e retenção
            </label>
            <textarea
              id="retention-notes"
              value={retentionNotes}
              onChange={(e) => setRetentionNotes(e.target.value)}
              rows={4}
              maxLength={1000}
              className="w-full bg-[#09090B] border border-zinc-800 focus:border-violet-500 rounded-lg p-3 text-xs text-zinc-300 leading-relaxed focus:outline-none"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
