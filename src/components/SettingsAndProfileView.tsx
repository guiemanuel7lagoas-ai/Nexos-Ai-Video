import { useState, type FormEvent } from 'react';
import { Check, Loader2, LogOut, Save } from 'lucide-react';
import type { BackendCapabilities } from '../services/apiService';
import type { UserProfile, VideoPlatform, VideoProject } from '../types/nexos';

interface SettingsAndProfileViewProps {
  mode: 'settings' | 'profile';
  profile: UserProfile | null;
  projects: VideoProject[];
  capabilities: BackendCapabilities | null;
  onSavePreferences: (updates: {
    displayName: string;
    defaultPlatform: VideoPlatform;
    defaultDurationSec: number;
    defaultTone: string;
    defaultNiche: string;
  }) => Promise<void>;
  onSignOut: () => void;
}

const PLATFORMS: VideoPlatform[] = ['TikTok', 'Instagram Reels', 'YouTube Shorts'];
const TONES = [
  'Direto e envolvente',
  'Educativo e didático',
  'Storytelling dinâmico',
  'Analítico e profissional',
  'Curioso e instigante',
];

export function SettingsAndProfileView({
  mode,
  profile,
  projects,
  capabilities,
  onSavePreferences,
  onSignOut,
}: SettingsAndProfileViewProps) {
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [defaultPlatform, setDefaultPlatform] = useState<VideoPlatform>(
    profile?.defaultPlatform || 'TikTok'
  );
  const [defaultDurationSec, setDefaultDurationSec] = useState<number>(
    profile?.defaultDurationSec || 45
  );
  const [defaultTone, setDefaultTone] = useState(
    profile?.defaultTone || 'Direto e envolvente'
  );
  const [defaultNiche, setDefaultNiche] = useState(profile?.defaultNiche || '');
  const [saving, setSaving] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedFeedback(false);
    try {
      await onSavePreferences({
        displayName: displayName || profile?.displayName || 'Criador',
        defaultPlatform,
        defaultDurationSec,
        defaultTone,
        defaultNiche,
      });
      setSavedFeedback(true);
      setTimeout(() => setSavedFeedback(false), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar preferências.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
          {mode === 'settings' ? 'Configurações de Produção' : 'Perfil e Utilização'}
        </h1>
        <p className="text-sm text-zinc-400 mt-1">
          {mode === 'settings'
            ? 'Defina seus padrões de formato e acompanhe os serviços conectados ao servidor.'
            : 'Gerencie sua conta autenticada e visualize os indicadores reais da sua produção.'}
        </p>
      </div>

      {/* Área de perfil */}
      <section className="bg-[#111115] border border-zinc-800 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {profile?.photoURL ? (
            <img
              src={profile.photoURL}
              alt={profile.displayName}
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-full object-cover border border-zinc-700"
            />
          ) : (
            <div className="w-14 h-14 rounded-full bg-zinc-800 flex items-center justify-center text-base font-bold text-white">
              {(profile?.displayName || 'NX').slice(0, 2).toUpperCase()}
            </div>
          )}
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              {profile?.displayName || 'Criador'}
            </h2>
            <p className="text-sm text-zinc-400">{profile?.email}</p>
            <p className="text-xs text-zinc-500 mt-1 tabular-nums">
              {projects.length} projetos ativos · {profile?.scriptsGeneratedCount ?? 0} roteiros gerados
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-zinc-300 hover:text-rose-400 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 rounded-lg transition-colors cursor-pointer self-start sm:self-auto"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Encerrar sessão</span>
        </button>
      </section>

      {/* Preferências padrão */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="bg-[#111115] border border-zinc-800 rounded-xl p-6 space-y-5"
      >
        <div>
          <h2 className="font-display text-base font-semibold text-white">
            Padrões para novos projetos
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Essas preferências preenchem automaticamente novos projetos criados por você.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="pref-name" className="block text-xs font-medium text-zinc-300 mb-1.5">
              Nome de exibição
            </label>
            <input
              id="pref-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={100}
              className="w-full bg-[#09090B] border border-zinc-800 focus:border-violet-500 rounded-lg px-3.5 py-2 text-sm text-zinc-100 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="pref-niche" className="block text-xs font-medium text-zinc-300 mb-1.5">
              Nicho principal de conteúdo
            </label>
            <input
              id="pref-niche"
              type="text"
              value={defaultNiche}
              onChange={(e) => setDefaultNiche(e.target.value)}
              maxLength={80}
              placeholder="Ex.: Finanças, Tecnologia, Saúde"
              className="w-full bg-[#09090B] border border-zinc-800 focus:border-violet-500 rounded-lg px-3.5 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="pref-platform" className="block text-xs font-medium text-zinc-300 mb-1.5">
              Plataforma padrão (9:16)
            </label>
            <select
              id="pref-platform"
              value={defaultPlatform}
              onChange={(e) => setDefaultPlatform(e.target.value as VideoPlatform)}
              className="w-full bg-[#09090B] border border-zinc-800 focus:border-violet-500 rounded-lg px-3.5 py-2 text-sm text-zinc-100 focus:outline-none"
            >
              {PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="pref-duration" className="block text-xs font-medium text-zinc-300 mb-1.5">
              Duração alvo padrão (segundos)
            </label>
            <select
              id="pref-duration"
              value={defaultDurationSec}
              onChange={(e) => setDefaultDurationSec(Number(e.target.value))}
              className="w-full bg-[#09090B] border border-zinc-800 focus:border-violet-500 rounded-lg px-3.5 py-2 text-sm text-zinc-100 focus:outline-none tabular-nums"
            >
              <option value={30}>30 segundos</option>
              <option value={45}>45 segundos</option>
              <option value={60}>60 segundos</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="pref-tone" className="block text-xs font-medium text-zinc-300 mb-1.5">
              Tom de comunicação padrão
            </label>
            <select
              id="pref-tone"
              value={defaultTone}
              onChange={(e) => setDefaultTone(e.target.value)}
              className="w-full bg-[#09090B] border border-zinc-800 focus:border-violet-500 rounded-lg px-3.5 py-2 text-sm text-zinc-100 focus:outline-none"
            >
              {TONES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <p className="text-xs text-rose-400" role="alert">
            {error}
          </p>
        )}

        <div className="pt-2 flex items-center justify-end gap-3">
          {savedFeedback && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
              <Check className="w-3.5 h-3.5" />
              Preferências salvas
            </span>
          )}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>Salvar preferências</span>
          </button>
        </div>
      </form>

      {/* Arquitetura e disponibilidade real das APIs */}
      <section className="bg-[#111115] border border-zinc-800 rounded-xl p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-white">
          Integrações e módulos da plataforma
        </h2>
        <div className="divide-y divide-zinc-800/80 text-sm">
          <div className="py-3 first:pt-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p className="font-medium text-zinc-200">Gemini API (Geração de Roteiros)</p>
              <p className="text-xs text-zinc-500">
                {capabilities?.modules.scriptGeneration.reason || 'Verificando servidor...'}
              </p>
            </div>
            <span
              className={`text-xs font-medium ${
                capabilities?.modules.scriptGeneration.available ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {capabilities?.modules.scriptGeneration.available ? 'Configurado no servidor' : 'Aguardando chave'}
            </span>
          </div>

          <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p className="font-medium text-zinc-200">Geração de Imagens e Clipes (Veo / Gemini Image)</p>
              <p className="text-xs text-zinc-500">
                {capabilities?.modules.mediaGeneration.reason || 'Integração estruturada para a Fase 3'}
              </p>
            </div>
            <span className="text-xs text-zinc-500">Fase 3</span>
          </div>

          <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p className="font-medium text-zinc-200">Síntese de Narração PT-BR</p>
              <p className="text-xs text-zinc-500">
                {capabilities?.modules.voiceNarration.reason || 'Integração estruturada para a Fase 3'}
              </p>
            </div>
            <span className="text-xs text-zinc-500">Fase 3</span>
          </div>

          <div className="py-3 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p className="font-medium text-zinc-200">Linha do Tempo e Exportação MP4</p>
              <p className="text-xs text-zinc-500">
                {capabilities?.modules.videoEditorAndMp4Export.reason || 'Planejado para as Fases 4 e 5'}
              </p>
            </div>
            <span className="text-xs text-zinc-500">Fases 4–5</span>
          </div>
        </div>
      </section>
    </div>
  );
}
