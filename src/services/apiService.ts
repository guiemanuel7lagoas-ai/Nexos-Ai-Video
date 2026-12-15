import type {
  GenerateScriptInput,
  GenerateScriptResult,
  GeneratedSceneDraft,
  StoryboardScene,
  VideoPlatform,
  VideoProject,
} from '../types/nexos';

export interface BackendCapabilities {
  phase: number;
  modules: {
    scriptGeneration: { available: boolean; provider: string; reason: string };
    storyboardManagement: { available: boolean; provider: string; reason: string };
    mediaGeneration: { available: boolean; plannedPhase: number; reason: string };
    voiceNarration: { available: boolean; plannedPhase: number; reason: string };
    videoEditorAndMp4Export: { available: boolean; plannedPhase: number; reason: string };
  };
}

export async function fetchBackendCapabilities(): Promise<BackendCapabilities> {
  const res = await fetch('/api/capabilities');
  if (!res.ok) {
    throw new Error('Não foi possível verificar os serviços do servidor.');
  }
  return (await res.json()) as BackendCapabilities;
}

export async function requestGenerateScript(
  input: GenerateScriptInput
): Promise<GenerateScriptResult> {
  const res = await fetch('/api/scripts/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });

  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
  } & Partial<GenerateScriptResult>;

  if (!res.ok) {
    throw new Error(data.error || `Falha no servidor ao gerar roteiro (HTTP ${res.status}).`);
  }

  if (!data.script || !Array.isArray(data.scenes)) {
    throw new Error('Resposta incompleta recebida do gerador de roteiros.');
  }

  return data as GenerateScriptResult;
}

export async function requestRefineScene(payload: {
  projectTopic: string;
  platform: VideoPlatform;
  tone: string;
  instruction: string;
  targetScene: GeneratedSceneDraft;
  neighboringScenesSummary: string;
}): Promise<GeneratedSceneDraft> {
  const res = await fetch('/api/scenes/refine', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    scene?: GeneratedSceneDraft;
  };

  if (!res.ok || !data.scene) {
    throw new Error(data.error || `Falha ao refinar cena (HTTP ${res.status}).`);
  }

  return data.scene;
}

export function downloadScriptAsTxt(project: VideoProject, scenes: StoryboardScene[]): void {
  const lines: string[] = [];
  lines.push(`NEXOS VIDEO AI — ROTEIRO E STORYBOARD`);
  lines.push(`Projeto: ${project.title}`);
  lines.push(`Tema: ${project.topic}`);
  lines.push(`Plataforma: ${project.platform} | Proporção: ${project.aspectRatio} | Duração estimada: ${project.estimatedTotalSec || project.targetDurationSec}s`);
  lines.push(`Tom: ${project.tone} | Público-alvo: ${project.targetAudience}`);
  lines.push('');

  if (project.script) {
    lines.push('=== TÍTULO OTIMIZADO ===');
    lines.push(project.script.optimizedTitle);
    lines.push('');
    lines.push('=== OPÇÕES DE GANCHO INICIAL ===');
    project.script.hooks.forEach((h, idx) => {
      const marker = idx === project.script?.selectedHookIndex ? '[SELECIONADO] ' : '';
      lines.push(`${idx + 1}. ${marker}${h}`);
    });
    lines.push('');
    lines.push('=== ROTEIRO COMPLETO ===');
    lines.push(project.script.fullScript);
    lines.push('');
    lines.push('=== NARRAÇÃO (PT-BR) ===');
    lines.push(project.script.narrationPtBr);
    lines.push('');
    lines.push('=== CHAMADA PARA AÇÃO (CTA) ===');
    lines.push(project.script.callToAction);
    lines.push('');
    lines.push('=== LEGENDA PARA PUBLICAÇÃO ===');
    lines.push(project.script.publishCaption);
    lines.push('');
    lines.push('=== HASHTAGS ===');
    lines.push(project.script.hashtags.join(' '));
    lines.push('');
  }

  if (scenes.length > 0) {
    lines.push('=== STORYBOARD POR CENAS ===');
    scenes.forEach((s) => {
      lines.push(`\n[CENA ${s.order}] ${s.title} (${s.durationSec}s)`);
      lines.push(`Narração: ${s.narration}`);
      lines.push(`Texto na tela: ${s.onScreenText || '—'}`);
      lines.push(`Visual: ${s.visualDescription}`);
      lines.push(`Prompt de mídia: ${s.mediaPrompt}`);
      lines.push(`Transição: ${s.transition}`);
    });
  }

  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = project.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/gi, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  a.href = url;
  a.download = `${safeName || 'nexos_roteiro'}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
