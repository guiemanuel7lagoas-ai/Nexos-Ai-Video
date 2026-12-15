import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FolderOpen,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { BackendCapabilities } from '../services/apiService';
import { timestampToMillis } from '../services/firestoreService';
import type { PipelineStage, UserProfile, VideoPlatform, VideoProject } from '../types/nexos';

interface DashboardViewProps {
  mode: 'dashboard' | 'projects';
  projects: VideoProject[];
  loadingProjects: boolean;
  profile: UserProfile | null;
  capabilities: BackendCapabilities | null;
  onNewProject: () => void;
  onOpenProject: (projectId: string) => void;
  onDeleteProject: (projectId: string) => Promise<void>;
}

const STAGE_LABELS: Record<PipelineStage, string> = {
  idea: 'Ideia',
  script: 'Roteiro',
  storyboard: 'Storyboard',
  media: 'Mídia',
  narration: 'Narração',
  subtitles: 'Legendas',
  editing: 'Edição',
  export: 'Exportação',
};

function formatRelativeDate(ts: unknown): string {
  const ms = timestampToMillis(ts);
  if (!ms) return 'Agora';
  const diffMin = Math.floor((Date.now() - ms) / 60000);
  if (diffMin < 1) return 'Agora';
  if (diffMin < 60) return `Há ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `Há ${diffHours}h`;
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
  }).format(new Date(ms));
}

function renderStatusBadge(project: VideoProject) {
  if (project.processingStatus === 'generating_script') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-violet-300">
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
        <span>Gerando roteiro</span>
      </span>
    );
  }
  if (project.processingStatus === 'error') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-400">
        <AlertCircle className="w-3.5 h-3.5" />
        <span>Erro no processo</span>
      </span>
    );
  }
  if (project.processingStatus === 'ready' && project.scenesCount > 0) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
        <CheckCircle2 className="w-3.5 h-3.5" />
        <span>Storyboard pronto</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400">
      <Clock className="w-3.5 h-3.5" />
      <span>Rascunho</span>
    </span>
  );
}

export function DashboardView({
  mode,
  projects,
  loadingProjects,
  profile,
  capabilities,
  onNewProject,
  onOpenProject,
  onDeleteProject,
}: DashboardViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'in_progress' | 'ready' | 'error'>('all');
  const [platformFilter, setPlatformFilter] = useState<'all' | VideoPlatform>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const metrics = useMemo(() => {
    const totalProjects = projects.length;
    const readyProjects = projects.filter((p) => p.script != null).length;
    const totalScenes = projects.reduce((acc, p) => acc + (p.scenesCount || 0), 0);
    const totalDuration = projects.reduce(
      (acc, p) => acc + (p.estimatedTotalSec || p.targetDurationSec || 0),
      0
    );
    return {
      totalProjects,
      readyProjects,
      totalScenes,
      totalDuration,
    };
  }, [projects]);

  const inProgressProjects = useMemo(
    () =>
      projects.filter(
        (p) => p.processingStatus === 'generating_script' || p.processingStatus === 'idle' || p.processingStatus === 'error'
      ),
    [projects]
  );

  const filteredProjects = useMemo(() => {
    return projects.filter((p) => {
      if (statusFilter === 'in_progress' && p.processingStatus !== 'generating_script' && p.processingStatus !== 'idle') {
        return false;
      }
      if (statusFilter === 'ready' && p.processingStatus !== 'ready') {
        return false;
      }
      if (statusFilter === 'error' && p.processingStatus !== 'error') {
        return false;
      }
      if (platformFilter !== 'all' && p.platform !== platformFilter) {
        return false;
      }
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        return (
          p.title.toLowerCase().includes(q) ||
          p.topic.toLowerCase().includes(q) ||
          p.platform.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [projects, statusFilter, platformFilter, searchTerm]);

  const handleConfirmDelete = async (projectId: string) => {
    setDeletingId(projectId);
    try {
      await onDeleteProject(projectId);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            {mode === 'dashboard' ? 'Painel de Produção' : 'Biblioteca de Projetos'}
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            {mode === 'dashboard'
              ? 'Acompanhe seus roteiros, projetos em andamento e consumo real da conta.'
              : 'Gerencie, filtre e retome qualquer projeto salvo na sua conta.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onNewProject}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Novo Projeto</span>
        </button>
      </div>

      {/* Real usage metrics (single-elevation 4-column strip) */}
      <section aria-label="Indicadores de utilização" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#111115] border border-zinc-800 rounded-xl p-5">
          <p className="text-xs text-zinc-400">Projetos ativos</p>
          <p className="font-display text-2xl font-bold text-white mt-2 tabular-nums">
            {loadingProjects ? '—' : metrics.totalProjects}
          </p>
          <p className="text-xs text-zinc-500 mt-1 tabular-nums">
            {metrics.readyProjects} com roteiro gerado
          </p>
        </div>

        <div className="bg-[#111115] border border-zinc-800 rounded-xl p-5">
          <p className="text-xs text-zinc-400">Roteiros gerados (histórico)</p>
          <p className="font-display text-2xl font-bold text-white mt-2 tabular-nums">
            {profile?.scriptsGeneratedCount ?? metrics.readyProjects}
          </p>
          <p className="text-xs text-zinc-500 mt-1">Motor Gemini ativo</p>
        </div>

        <div className="bg-[#111115] border border-zinc-800 rounded-xl p-5">
          <p className="text-xs text-zinc-400">Cenas em storyboard</p>
          <p className="font-display text-2xl font-bold text-white mt-2 tabular-nums">
            {loadingProjects ? '—' : metrics.totalScenes}
          </p>
          <p className="text-xs text-zinc-500 mt-1">Formato vertical 9:16</p>
        </div>

        <div className="bg-[#111115] border border-zinc-800 rounded-xl p-5">
          <p className="text-xs text-zinc-400">Tempo roteirizado</p>
          <p className="font-display text-2xl font-bold text-white mt-2 tabular-nums">
            {loadingProjects ? '—' : `${metrics.totalDuration}s`}
          </p>
          <p className="text-xs text-zinc-500 mt-1">Soma das cenas planejadas</p>
        </div>
      </section>

      {mode === 'dashboard' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Projetos em andamento */}
          <div className="lg:col-span-7 bg-[#111115] border border-zinc-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-white">
                Projetos em andamento
              </h2>
              <span className="text-xs text-zinc-500 tabular-nums">
                {inProgressProjects.length} pendente{inProgressProjects.length === 1 ? '' : 's'}
              </span>
            </div>

            {loadingProjects ? (
              <div className="space-y-3">
                {[1, 2].map((i) => (
                  <div key={i} className="h-14 bg-zinc-900/70 rounded-lg animate-pulse" />
                ))}
              </div>
            ) : inProgressProjects.length === 0 ? (
              <div className="py-6 text-center space-y-2 border border-dashed border-zinc-800 rounded-lg">
                <p className="text-sm text-zinc-400">
                  Nenhum projeto aguardando geração de roteiro no momento.
                </p>
                <button
                  type="button"
                  onClick={onNewProject}
                  className="text-xs font-medium text-violet-400 hover:text-violet-300 cursor-pointer"
                >
                  Iniciar um novo projeto agora
                </button>
              </div>
            ) : (
              <div className="divide-y divide-zinc-800/80">
                {inProgressProjects.slice(0, 4).map((proj) => (
                  <div
                    key={proj.id}
                    className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onOpenProject(proj.id)}
                        className="text-sm font-medium text-zinc-100 hover:text-violet-300 truncate block text-left cursor-pointer"
                      >
                        {proj.title}
                      </button>
                      <div className="flex items-center gap-2 text-xs text-zinc-500 mt-0.5">
                        <span>{proj.platform}</span>
                        <span aria-hidden="true">·</span>
                        <span>Etapa: {STAGE_LABELS[proj.pipelineStage]}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{proj.targetDurationSec}s</span>
                      </div>
                    </div>
                    <div className="shrink-0 flex items-center gap-3">
                      {renderStatusBadge(proj)}
                      <button
                        type="button"
                        onClick={() => onOpenProject(proj.id)}
                        className="px-3 py-1.5 text-xs font-medium text-zinc-200 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 rounded-md transition-colors cursor-pointer"
                      >
                        Abrir
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Status de processamento e módulos */}
          <div className="lg:col-span-5 bg-[#111115] border border-zinc-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-white">
                Status do Pipeline IA
              </h2>
              <span className="text-xs text-zinc-500">Fase 1 ativa</span>
            </div>

            <div className="divide-y divide-zinc-800/80 text-sm">
              <div className="py-3 first:pt-0 flex items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-zinc-200">Gerador de Roteiros</p>
                  <p className="text-xs text-zinc-500">
                    {capabilities?.modules.scriptGeneration.provider || 'Gemini API no servidor'}
                  </p>
                </div>
                <span
                  className={`text-xs font-medium ${
                    capabilities?.modules.scriptGeneration.available === false
                      ? 'text-amber-400'
                      : 'text-emerald-400'
                  }`}
                >
                  {capabilities?.modules.scriptGeneration.available === false
                    ? 'Chave pendente'
                    : 'Operacional'}
                </span>
              </div>

              <div className="py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-zinc-200">Storyboard & Cenas</p>
                  <p className="text-xs text-zinc-500">Persistência em Cloud Firestore</p>
                </div>
                <span className="text-xs font-medium text-emerald-400">Operacional</span>
              </div>

              <div className="py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-zinc-200">Mídia & Narração PT-BR</p>
                  <p className="text-xs text-zinc-500">Prompts prontos no storyboard</p>
                </div>
                <span className="text-xs text-zinc-500">Fase 3</span>
              </div>

              <div className="py-3 last:pb-0 flex items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-zinc-200">Editor & Exportação MP4</p>
                  <p className="text-xs text-zinc-500">Exportação TXT já disponível</p>
                </div>
                <span className="text-xs text-zinc-500">Fases 4–5</span>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Projetos recentes / Histórico de vídeos */}
      <section className="bg-[#111115] border border-zinc-800 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-zinc-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-white">
              {mode === 'dashboard' ? 'Projetos recentes e histórico' : 'Todos os projetos'}
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Clique em um projeto para editar o roteiro, ajustar cenas do storyboard ou exportar
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar por tema ou título..."
                className="bg-[#09090B] border border-zinc-800 focus:border-violet-500 rounded-lg pl-8 pr-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none w-52 sm:w-60"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#09090B] border border-zinc-800 rounded-lg">
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'in_progress', label: 'Em andamento' },
                  { id: 'ready', label: 'Prontos' },
                  { id: 'error', label: 'Erros' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    statusFilter === tab.id
                      ? 'bg-zinc-800 text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <select
              aria-label="Filtrar por plataforma"
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value as 'all' | VideoPlatform)}
              className="bg-[#09090B] border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-300 focus:outline-none focus:border-violet-500"
            >
              <option value="all">Todas plataformas</option>
              <option value="TikTok">TikTok</option>
              <option value="Instagram Reels">Instagram Reels</option>
              <option value="YouTube Shorts">YouTube Shorts</option>
            </select>
          </div>
        </div>

        {loadingProjects ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((row) => (
              <div key={row} className="h-12 bg-zinc-900/70 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="py-14 px-6 text-center space-y-3">
            <div className="w-10 h-10 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center mx-auto text-zinc-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-zinc-200">
                {projects.length === 0
                  ? 'Você ainda não criou nenhum projeto'
                  : 'Nenhum projeto encontrado para esse filtro'}
              </p>
              <p className="text-xs text-zinc-500 max-w-md mx-auto">
                {projects.length === 0
                  ? 'Informe um tema e deixe a inteligência artificial estruturar o roteiro completo e o storyboard cena a cena.'
                  : 'Tente limpar a busca ou selecionar outro filtro de status.'}
              </p>
            </div>
            {projects.length === 0 && (
              <button
                type="button"
                onClick={onNewProject}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Criar primeiro projeto</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-800/80 text-[11px] font-medium text-zinc-500">
                  <th className="py-3 px-5">Projeto / Tema</th>
                  <th className="py-3 px-4">Plataforma</th>
                  <th className="py-3 px-4">Etapa</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Cenas</th>
                  <th className="py-3 px-4 text-right">Duração</th>
                  <th className="py-3 px-4 text-right">Atualizado</th>
                  <th className="py-3 px-5 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70 text-sm">
                {filteredProjects.map((proj) => (
                  <tr
                    key={proj.id}
                    className="hover:bg-zinc-900/40 transition-colors group"
                  >
                    <td className="py-3.5 px-5 max-w-xs">
                      <button
                        type="button"
                        onClick={() => onOpenProject(proj.id)}
                        className="font-medium text-zinc-100 hover:text-violet-300 text-left truncate block w-full cursor-pointer"
                      >
                        {proj.title}
                      </button>
                      <p className="text-xs text-zinc-500 truncate mt-0.5">{proj.topic}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-zinc-300 whitespace-nowrap">
                      {proj.platform}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-zinc-400 whitespace-nowrap">
                      {STAGE_LABELS[proj.pipelineStage]}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">{renderStatusBadge(proj)}</td>
                    <td className="py-3.5 px-4 text-xs text-zinc-300 text-right tabular-nums whitespace-nowrap">
                      {proj.scenesCount}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-zinc-300 text-right tabular-nums whitespace-nowrap">
                      {proj.estimatedTotalSec || proj.targetDurationSec}s
                    </td>
                    <td className="py-3.5 px-4 text-xs text-zinc-500 text-right whitespace-nowrap">
                      {formatRelativeDate(proj.updatedAt)}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      {confirmDeleteId === proj.id ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={deletingId === proj.id}
                            onClick={() => void handleConfirmDelete(proj.id)}
                            className="px-2.5 py-1 text-xs font-medium text-white bg-rose-600 hover:bg-rose-500 rounded-md cursor-pointer"
                          >
                            {deletingId === proj.id ? 'Excluindo...' : 'Confirmar'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 text-xs text-zinc-400 hover:text-white cursor-pointer"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenProject(proj.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-200 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 rounded-md transition-colors cursor-pointer"
                          >
                            <FolderOpen className="w-3.5 h-3.5" />
                            <span>Abrir</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(proj.id)}
                            aria-label={`Excluir ${proj.title}`}
                            className="p-1.5 text-zinc-500 hover:text-rose-400 rounded-md transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
