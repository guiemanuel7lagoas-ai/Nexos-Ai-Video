import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { AlertTriangle, Menu, Plus, X } from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { NewProjectModal } from './components/NewProjectModal';
import { ProjectWorkspace } from './components/ProjectWorkspace';
import { SettingsAndProfileView } from './components/SettingsAndProfileView';
import { Sidebar, type AppSection } from './components/Sidebar';
import { auth } from './lib/firebase';
import {
  fetchBackendCapabilities,
  requestGenerateScript,
  type BackendCapabilities,
} from './services/apiService';
import {
  addSceneToProject,
  createProject,
  deleteProjectWithScenes,
  deleteSceneFromProject,
  duplicateSceneInProject,
  ensureUserProfile,
  reorderProjectScenes,
  saveGeneratedScriptAndScenes,
  subscribeProjectScenes,
  subscribeUserProfile,
  subscribeUserProjects,
  updateProjectMetadata,
  updateProjectProcessingState,
  updateProjectScript,
  updateSingleScene,
  updateUserPreferences,
} from './services/firestoreService';
import type {
  ScriptData,
  StoryboardScene,
  UserProfile,
  VideoPlatform,
  VideoProject,
} from './types/nexos';

function NexosAppShell() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [projects, setProjects] = useState<VideoProject[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [capabilities, setCapabilities] = useState<BackendCapabilities | null>(null);

  const [activeSection, setActiveSection] = useState<AppSection>('dashboard');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [scenes, setScenes] = useState<StoryboardScene[]>([]);
  const [loadingScenes, setLoadingScenes] = useState(false);

  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [generatingProjectId, setGeneratingProjectId] = useState<string | null>(null);
  const [globalError, setGlobalError] = useState<string | null>(null);

  useEffect(() => {
    void fetchBackendCapabilities()
      .then(setCapabilities)
      .catch(() => {
        // capabilities indicator remains null if unreachable
      });
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setProfile(null);
        setProjects([]);
        setSelectedProjectId(null);
        setScenes([]);
        setLoadingProjects(false);
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    setLoadingProjects(true);

    void ensureUserProfile(user).catch((err) => {
      setGlobalError(err instanceof Error ? err.message : 'Erro ao inicializar perfil.');
    });

    const unsubProfile = subscribeUserProfile(
      user.uid,
      (p) => setProfile(p),
      (err) => setGlobalError(err.message)
    );

    const unsubProjects = subscribeUserProjects(
      user.uid,
      (list) => {
        setProjects(list);
        setLoadingProjects(false);
      },
      (err) => {
        setGlobalError(err.message);
        setLoadingProjects(false);
      }
    );

    return () => {
      unsubProfile();
      unsubProjects();
    };
  }, [authReady, user]);

  useEffect(() => {
    if (!authReady || !user || !selectedProjectId) {
      setScenes([]);
      setLoadingScenes(false);
      return;
    }

    setLoadingScenes(true);
    const unsubScenes = subscribeProjectScenes(
      user.uid,
      selectedProjectId,
      (items) => {
        setScenes(items);
        setLoadingScenes(false);
      },
      (err) => {
        setGlobalError(err.message);
        setLoadingScenes(false);
      }
    );

    return unsubScenes;
  }, [authReady, user, selectedProjectId]);

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) || null,
    [projects, selectedProjectId]
  );

  const handleGenerateScriptForProject = async (
    proj: VideoProject,
    objective = ''
  ): Promise<void> => {
    if (!user) return;
    setGeneratingProjectId(proj.id);
    setGlobalError(null);
    try {
      await updateProjectProcessingState(proj.id, 'generating_script', null);
      const result = await requestGenerateScript({
        topic: proj.topic,
        platform: proj.platform,
        targetDurationSec: proj.targetDurationSec,
        tone: proj.tone,
        targetAudience: proj.targetAudience,
        objective,
      });
      await saveGeneratedScriptAndScenes(user.uid, proj.id, result);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Erro desconhecido ao gerar roteiro com Gemini.';
      setGlobalError(msg);
      await updateProjectProcessingState(proj.id, 'error', msg).catch(() => {});
    } finally {
      setGeneratingProjectId(null);
    }
  };

  const handleCreateProject = async (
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
  ) => {
    if (!user) return;
    const created = await createProject(user.uid, data);
    setSelectedProjectId(created.id);
    setActiveSection('projects');
    if (autoGenerateScript) {
      void handleGenerateScriptForProject(created, data.objective);
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    if (!user) return;
    await deleteProjectWithScenes(user.uid, projectId);
    if (selectedProjectId === projectId) {
      setSelectedProjectId(null);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#09090B] flex items-center justify-center">
        <div className="text-sm text-zinc-400">Carregando NEXOS VIDEO AI...</div>
      </div>
    );
  }

  if (!user) {
    return <AuthGate />;
  }

  const breadcrumbLabel = selectedProject
    ? `Projetos / ${selectedProject.title}`
    : activeSection === 'dashboard'
    ? 'Painel Geral'
    : activeSection === 'projects'
    ? 'Meus Projetos'
    : activeSection === 'settings'
    ? 'Configurações'
    : 'Perfil e Uso';

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 flex">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={(sec) => {
          setActiveSection(sec);
          setSelectedProjectId(null);
        }}
        onNewProject={() => setNewProjectOpen(true)}
        onSignOut={() => void handleSignOut()}
        profile={profile}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract (Desktop & Mobile) */}
        <header className="h-14 border-b border-zinc-800/90 bg-[#0D0D11]/90 px-4 sm:px-8 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menu"
              className="lg:hidden p-2 -ml-2 text-zinc-400 hover:text-white rounded-md cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-xs font-medium text-zinc-400 truncate">
              {breadcrumbLabel}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setNewProjectOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Novo Projeto</span>
            </button>
          </div>
        </header>

        {/* Global Error Banner (never hidden) */}
        {globalError && (
          <div className="mx-4 sm:mx-8 mt-4 p-3.5 bg-rose-950/40 border border-rose-800/70 rounded-xl flex items-start justify-between gap-3 text-xs text-rose-200">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span className="break-words">{globalError}</span>
            </div>
            <button
              type="button"
              onClick={() => setGlobalError(null)}
              aria-label="Dispensar aviso"
              className="text-rose-300 hover:text-white shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8 max-w-7xl w-full mx-auto">
          {selectedProject ? (
            <ProjectWorkspace
              key={selectedProject.id}
              project={selectedProject}
              scenes={scenes}
              loadingScenes={loadingScenes}
              isGeneratingScript={generatingProjectId === selectedProject.id}
              onBack={() => setSelectedProjectId(null)}
              onGenerateScript={() => handleGenerateScriptForProject(selectedProject)}
              onSaveScript={(title: string, script: ScriptData) =>
                updateProjectScript(selectedProject.id, title, script, 'script')
              }
              onUpdateProjectMetadata={(updates) =>
                updateProjectMetadata(selectedProject.id, updates)
              }
              onUpdateScene={(sceneId, patch, nextAll) =>
                updateSingleScene(selectedProject.id, sceneId, patch, nextAll)
              }
              onAddScene={() => addSceneToProject(user.uid, selectedProject.id, scenes)}
              onDuplicateScene={(scene) =>
                duplicateSceneInProject(user.uid, selectedProject.id, scene, scenes)
              }
              onDeleteScene={(sceneId) =>
                deleteSceneFromProject(selectedProject.id, sceneId, scenes)
              }
              onReorderScenes={(reordered) =>
                reorderProjectScenes(selectedProject.id, reordered)
              }
            />
          ) : activeSection === 'dashboard' || activeSection === 'projects' ? (
            <DashboardView
              mode={activeSection}
              projects={projects}
              loadingProjects={loadingProjects}
              profile={profile}
              capabilities={capabilities}
              onNewProject={() => setNewProjectOpen(true)}
              onOpenProject={(id) => setSelectedProjectId(id)}
              onDeleteProject={handleDeleteProject}
            />
          ) : (
            <SettingsAndProfileView
              mode={activeSection}
              profile={profile}
              projects={projects}
              capabilities={capabilities}
              onSavePreferences={(updates) => updateUserPreferences(user.uid, updates)}
              onSignOut={() => void handleSignOut()}
            />
          )}
        </main>
      </div>

      <NewProjectModal
        open={newProjectOpen}
        onClose={() => setNewProjectOpen(false)}
        profile={profile}
        onCreateProject={handleCreateProject}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <NexosAppShell />
    </ErrorBoundary>
  );
}
