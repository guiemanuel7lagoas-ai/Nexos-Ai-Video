import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  GeminiServiceError,
  generateVideoScript,
  refineStoryboardScene,
  validateGenerateInput,
} from './server/geminiService.ts';
import type { GeneratedSceneDraft, VideoPlatform } from './src/types/nexos.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'NEXOS VIDEO AI',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  app.get('/api/capabilities', (_req, res) => {
    const geminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
    res.json({
      phase: 1,
      modules: {
        scriptGeneration: {
          available: geminiConfigured,
          provider: 'Gemini (gemini-4-hydrogen)',
          reason: geminiConfigured
            ? 'Ativo via proxy seguro no servidor'
            : 'GEMINI_API_KEY não configurada em Settings > Secrets',
        },
        storyboardManagement: {
          available: true,
          provider: 'Cloud Firestore',
          reason: 'Edição, duplicação, reordenação e exclusão de cenas',
        },
        mediaGeneration: {
          available: false,
          plannedPhase: 3,
          reason: 'Integração Gemini Image / Veo planejada para a Fase 3',
        },
        voiceNarration: {
          available: false,
          plannedPhase: 3,
          reason: 'Síntese TTS PT-BR planejada para a Fase 3',
        },
        videoEditorAndMp4Export: {
          available: false,
          plannedPhase: 4,
          reason: 'Linha do tempo e renderização MP4 planejadas para as Fases 4 e 5',
        },
      },
    });
  });

  app.post('/api/scripts/generate', async (req, res) => {
    try {
      const input = validateGenerateInput(req.body);
      const result = await generateVideoScript(input);
      res.json(result);
    } catch (err) {
      if (err instanceof GeminiServiceError) {
        res.status(err.statusCode).json({
          error: err.message,
          code: err.code,
        });
        return;
      }
      const message = err instanceof Error ? err.message : 'Erro interno ao gerar roteiro.';
      res.status(500).json({ error: message, code: 'INTERNAL_ERROR' });
    }
  });

  app.post('/api/scenes/refine', async (req, res) => {
    try {
      const body = req.body as Record<string, unknown> | undefined;
      if (!body || typeof body !== 'object') {
        res.status(400).json({ error: 'Corpo da requisição inválido.', code: 'INVALID_INPUT' });
        return;
      }

      const projectTopic =
        typeof body.projectTopic === 'string' ? body.projectTopic.trim().slice(0, 600) : '';
      const platform = body.platform as VideoPlatform;
      const tone = typeof body.tone === 'string' ? body.tone.trim().slice(0, 80) : 'Direto';
      const instruction =
        typeof body.instruction === 'string' ? body.instruction.trim().slice(0, 600) : '';
      const targetScene = body.targetScene as GeneratedSceneDraft | undefined;
      const neighboringScenesSummary =
        typeof body.neighboringScenesSummary === 'string'
          ? body.neighboringScenesSummary.slice(0, 3000)
          : '';

      if (!projectTopic || !instruction || !targetScene) {
        res.status(400).json({
          error: 'Informe a instrução de ajuste e os dados da cena para refinar.',
          code: 'INVALID_INPUT',
        });
        return;
      }

      const refined = await refineStoryboardScene({
        projectTopic,
        platform,
        tone,
        instruction,
        targetScene,
        neighboringScenesSummary,
      });

      res.json({ scene: refined });
    } catch (err) {
      if (err instanceof GeminiServiceError) {
        res.status(err.statusCode).json({
          error: err.message,
          code: err.code,
        });
        return;
      }
      const message = err instanceof Error ? err.message : 'Erro interno ao refinar cena.';
      res.status(500).json({ error: message, code: 'INTERNAL_ERROR' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NEXOS VIDEO AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
