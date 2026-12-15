import { useState, type FormEvent } from 'react';
import { Loader2, Sparkles, X } from 'lucide-react';
import type { UserProfile, VideoPlatform } from '../types/nexos';

interface NewProjectModalProps {
  open: boolean;
  onClose: () => void;
  profile: UserProfile | null;
  onCreateProject: (
    data: {
      title: string;
      topic: string;
      platform: VideoPlatform;
      targetDurationSec: number;
      tone: string;
      targetAudience: string;
      objective: string;
    },
    autoGenerateScript: boolean
  ) => Promise<void>;
}

const PLATFORMS: VideoPlatform[] = ['TikTok', 'Instagram Reels', 'YouTube Shorts'];
const DURATIONS = [30, 45, 60];
const TONES = [
  'Direto e envolvente',
  'Educativo e didático',
  'Storytelling dinâmico',
  'Analítico e profissional',
  'Curioso e instigante',
];

export function NewProjectModal({
  open,
  onClose,
  profile,
  onCreateProject,
}: NewProjectModalProps) {
  const [topic, setTopic] = useState('');
  const [title, setTitle] = useState('');
  const [platform, setPlatform] = useState<VideoPlatform>(
    profile?.defaultPlatform || 'TikTok'
  );
  const [targetDurationSec, setTargetDurationSec] = useState<number>(
    profile?.defaultDurationSec || 45
  );
  const [tone, setTone] = useState(profile?.defaultTone || 'Direto e envolvente');
  const [targetAudience, setTargetAudience] = useState('');
  const [objective, setObjective] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent, autoGenerate: boolean) => {
    e.preventDefault();
    const cleanTopic = topic.trim();
    if (cleanTopic.length < 3) {
      setError('Descreva o tema ou ideia do vídeo (mínimo 3 caracteres).');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await onCreateProject(
        {
          title: title.trim() || cleanTopic.slice(0, 90),
          topic: cleanTopic,
          platform,
          targetDurationSec,
          tone,
          targetAudience: targetAudience.trim() || 'Público geral interessado no tema',
          objective: objective.trim(),
        },
        autoGenerate
      );
      setTopic('');
      setTitle('');
      setTargetAudience('');
      setObjective('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar o projeto.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-project-title"
    >
      <div className="w-full max-w-2xl bg-[#111115] border border-zinc-800 rounded-xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between">
          <div>
            <h2 id="new-project-title" className="font-display text-lg font-semibold text-white">
              Novo Projeto de Vídeo
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Informe o tema e as preferências para estruturar o roteiro vertical 9:16
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Fechar"
            className="p-2 text-zinc-400 hover:text-white rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => void handleSubmit(e, true)}
          className="p-6 space-y-5 overflow-y-auto"
        >
          <div>
            <label htmlFor="project-topic" className="block text-xs font-medium text-zinc-300 mb-1.5">
              Tema ou ideia do vídeo *
            </label>
            <textarea
              id="project-topic"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              rows={3}
              maxLength={600}
              required
              placeholder="Ex.: 3 hábitos simples para organizar suas finanças pessoais em menos de 10 minutos por semana"
              className="w-full bg-[#09090B] border border-zinc-800 focus:border-violet-500 rounded-lg px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none"
            />
            <div className="mt-1 flex justify-between text-[11px] text-zinc-500 tabular-nums">
              <span>Seja específico sobre o assunto principal.</span>
              <span>{topic.length}/600</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="project-platform" className="block text-xs font-medium text-zinc-300 mb-1.5">
                Plataforma principal
              </label>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#09090B] border border-zinc-800 rounded-lg">
                {PLATFORMS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPlatform(p)}
                    className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer truncate ${
                      platform === p
                        ? 'bg-violet-600 text-white'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                    title={p}
                  >
                    {p === 'Instagram Reels' ? 'Reels' : p === 'YouTube Shorts' ? 'Shorts' : 'TikTok'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Duração alvo (9:16)
              </label>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#09090B] border border-zinc-800 rounded-lg">
                {DURATIONS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setTargetDurationSec(sec)}
                    className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer tabular-nums ${
                      targetDurationSec === sec
                        ? 'bg-violet-600 text-white'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="project-tone" className="block text-xs font-medium text-zinc-300 mb-1.5">
                Tom da narração
              </label>
              <select
                id="project-tone"
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                className="w-full bg-[#09090B] border border-zinc-800 focus:border-violet-500 rounded-lg px-3 py-2 text-sm text-zinc-100 focus:outline-none"
              >
                {TONES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="project-audience" className="block text-xs font-medium text-zinc-300 mb-1.5">
                Público-alvo
              </label>
              <input
                id="project-audience"
                type="text"
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
                maxLength={160}
                placeholder="Ex.: Jovens profissionais, criadores iniciantes"
                className="w-full bg-[#09090B] border border-zinc-800 focus:border-violet-500 rounded-lg px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="project-title" className="block text-xs font-medium text-zinc-300 mb-1.5">
                Nome interno do projeto (opcional)
              </label>
              <input
                id="project-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={160}
                placeholder="Gerado automaticamente pela IA se vazio"
                className="w-full bg-[#09090B] border border-zinc-800 focus:border-violet-500 rounded-lg px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="project-objective" className="block text-xs font-medium text-zinc-300 mb-1.5">
                Objetivo do vídeo (opcional)
              </label>
              <input
                id="project-objective"
                type="text"
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
                maxLength={200}
                placeholder="Ex.: Gerar salvamentos, comentários ou cliques"
                className="w-full bg-[#09090B] border border-zinc-800 focus:border-violet-500 rounded-lg px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <div className="p-3 bg-rose-950/40 border border-rose-800/60 rounded-lg text-xs text-rose-300">
              {error}
            </div>
          )}

          <div className="pt-2 border-t border-zinc-800 flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={(e) => void handleSubmit(e, false)}
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-zinc-300 hover:text-white bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
            >
              Salvar só a ideia
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Criando e gerando...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Criar e Gerar Roteiro</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
