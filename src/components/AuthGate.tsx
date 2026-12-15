import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { ArrowRight, Clapperboard, Film, Layers, Sparkles } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';

export function AuthGate() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Não foi possível concluir o login com o Google.';
      if (msg.includes('popup-closed-by-user')) {
        setError('A janela de login foi fechada antes da conclusão.');
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 flex flex-col justify-between px-6 py-8 md:px-12">
      <header className="max-w-6xl w-full mx-auto flex items-center justify-between gap-8 py-2">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <div className="w-8 h-8 rounded-lg bg-violet-600 flex items-center justify-center text-white">
            <Clapperboard className="w-4 h-4" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight text-white">
            NEXOS VIDEO AI
          </span>
        </div>
        <span className="text-xs text-zinc-500 hidden sm:inline whitespace-nowrap">
          Produção automatizada de vídeos curtos 9:16
        </span>
      </header>

      <main className="max-w-5xl w-full mx-auto my-auto py-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-7 space-y-6">
          <p className="text-xs font-medium text-violet-400 tracking-wide">
            Estúdio de Roteiro e Storyboard com IA
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white leading-[1.1] text-balance">
            Transforme ideias em projetos de vídeo estruturados.
          </h1>
          <p className="text-base text-zinc-400 leading-relaxed max-w-xl">
            Crie roteiros otimizados para retenção no TikTok, Instagram Reels e YouTube Shorts,
            com divisão automática por cenas, narração em português brasileiro e storyboard
            editável salvo na nuvem.
          </p>

          <div className="pt-2 space-y-3">
            <button
              type="button"
              onClick={handleSignIn}
              disabled={loading}
              className="inline-flex items-center justify-center gap-3 px-6 py-3 text-sm font-semibold text-white bg-violet-600 hover:bg-violet-500 disabled:opacity-60 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{loading ? 'Conectando conta...' : 'Entrar com Google'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            {error && (
              <p className="text-xs text-rose-400 max-w-md" role="alert">
                {error}
              </p>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#111115] border border-zinc-800 rounded-xl p-6 space-y-5">
          <h2 className="font-display text-sm font-semibold text-zinc-200">
            Fluxo disponível na Fase 1
          </h2>
          <div className="divide-y divide-zinc-800/80">
            <div className="py-3.5 first:pt-0 flex items-start gap-3">
              <Sparkles className="w-4 h-4 text-violet-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-sm font-medium text-zinc-100">Roteiros com Gemini AI</p>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Título otimizado, 3 ganchos iniciais, narração PT-BR, CTA, legenda e hashtags.
                </p>
              </div>
            </div>
            <div className="py-3.5 flex items-start gap-3">
              <Layers className="w-4 h-4 text-violet-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-sm font-medium text-zinc-100">Storyboard automático 9:16</p>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Edite, duplique, reordene ou refine cenas individuais sem perder o contexto.
                </p>
              </div>
            </div>
            <div className="py-3.5 last:pb-0 flex items-start gap-3">
              <Film className="w-4 h-4 text-violet-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-sm font-medium text-zinc-100">Base modular para mídia e edição</p>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Prompts visuais e marcações de tempo prontos para as próximas fases de produção.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="max-w-6xl w-full mx-auto pt-6 border-t border-zinc-900 flex flex-wrap items-center justify-between gap-4 text-xs text-zinc-500">
        <span>NEXOS VIDEO AI</span>
        <span>Formato vertical 1080 × 1920 (9:16)</span>
      </footer>
    </div>
  );
}
