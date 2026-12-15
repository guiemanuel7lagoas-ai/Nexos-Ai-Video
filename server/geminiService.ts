import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  GenerateScriptInput,
  GenerateScriptResult,
  GeneratedSceneDraft,
  VideoPlatform,
} from '../src/types/nexos.ts';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new GeminiServiceError(
      'GEMINI_API_KEY não configurada no servidor. Configure a chave em Settings > Secrets para gerar roteiros com IA.',
      503,
      'API_KEY_MISSING'
    );
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export class GeminiServiceError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode = 500, code = 'GEMINI_ERROR') {
    super(message);
    this.name = 'GeminiServiceError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('503') ||
        msg.includes('500') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('DEADLINE_EXCEEDED');
      if (!isTransient || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
    }
  }
  throw lastError;
}

function mapGeminiError(err: unknown): GeminiServiceError {
  if (err instanceof GeminiServiceError) return err;
  const raw = err instanceof Error ? err.message : String(err);

  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return new GeminiServiceError(
      'Chave da API Gemini inválida ou sem permissão. Verifique sua chave no painel Settings > Secrets.',
      403,
      'API_KEY_INVALID'
    );
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return new GeminiServiceError(
      'Limite de requisições ou cota da API Gemini atingido no momento. Tente novamente em instantes ou revise seu plano em Settings > Secrets.',
      429,
      'RESOURCE_EXHAUSTED'
    );
  }
  if (raw.includes('NOT_FOUND') || raw.includes('404')) {
    return new GeminiServiceError(
      'Modelo Gemini indisponível na configuração atual. Verifique o modelo configurado no servidor.',
      404,
      'MODEL_NOT_FOUND'
    );
  }
  return new GeminiServiceError(
    `Falha ao comunicar com a API Gemini: ${raw}`,
    502,
    'UPSTREAM_ERROR'
  );
}

const VALID_PLATFORMS: readonly VideoPlatform[] = [
  'TikTok',
  'Instagram Reels',
  'YouTube Shorts',
];

export function validateGenerateInput(body: unknown): GenerateScriptInput {
  if (!body || typeof body !== 'object') {
    throw new GeminiServiceError('Corpo da requisição inválido.', 400, 'INVALID_INPUT');
  }
  const input = body as Record<string, unknown>;
  const topic = typeof input.topic === 'string' ? input.topic.trim() : '';
  if (topic.length < 3 || topic.length > 600) {
    throw new GeminiServiceError(
      'Informe um tema entre 3 e 600 caracteres para gerar o roteiro.',
      400,
      'INVALID_TOPIC'
    );
  }

  const platform = input.platform as VideoPlatform;
  if (!VALID_PLATFORMS.includes(platform)) {
    throw new GeminiServiceError(
      'Plataforma inválida. Escolha TikTok, Instagram Reels ou YouTube Shorts.',
      400,
      'INVALID_PLATFORM'
    );
  }

  const targetDurationSec = Number(input.targetDurationSec);
  if (!Number.isFinite(targetDurationSec) || targetDurationSec < 15 || targetDurationSec > 120) {
    throw new GeminiServiceError(
      'Duração alvo deve estar entre 15 e 120 segundos.',
      400,
      'INVALID_DURATION'
    );
  }

  const tone =
    typeof input.tone === 'string' && input.tone.trim().length > 0
      ? input.tone.trim().slice(0, 80)
      : 'Direto e envolvente';

  const targetAudience =
    typeof input.targetAudience === 'string'
      ? input.targetAudience.trim().slice(0, 160)
      : 'Público geral interessado no tema';

  const objective =
    typeof input.objective === 'string' ? input.objective.trim().slice(0, 200) : '';

  return {
    topic,
    platform,
    targetDurationSec: Math.round(targetDurationSec),
    tone,
    targetAudience,
    objective,
  };
}

export async function generateVideoScript(
  input: GenerateScriptInput
): Promise<GenerateScriptResult> {
  const ai = getGeminiClient();

  const systemInstruction = `Você é o motor de roteiro e direção criativa do NEXOS VIDEO AI, especialista em vídeos curtos verticais (9:16) para TikTok, Instagram Reels e YouTube Shorts.

Regras obrigatórias de qualidade e integridade:
1. Idioma: português brasileiro natural, fluido, falado e pronto para locução (evite jargões artificiais ou tom robótico).
2. Veracidade estrita: NÃO invente estatísticas, percentuais, estudos científicos, citações de pesquisas, nomes de universidades ou fontes que não existam. Se o tema pedir explicação conceitual, use raciocínio lógico, exemplos práticos do cotidiano ou fatos amplamente consolidados sem fabricar números precisos.
3. Retenção e ritmo: O primeiro gancho deve capturar atenção nos primeiros 2 a 3 segundos. As cenas devem ter ritmo dinâmico (entre 3 e 10 segundos por cena), somando aproximadamente a duração alvo solicitada.
4. Coesão narrativa: Cada cena do storyboard deve dar continuidade exata à cena anterior, formando um arco claro: Gancho -> Desenvolvimento -> Virada/Valor -> Chamada para Ação (CTA).
5. Prompts de mídia: Em cada cena, escreva "mediaPrompt" em inglês descritivo e cinematográfico para geração futura de imagem/vídeo vertical 9:16 (especificando sujeito, enquadramento, iluminação, movimento de câmera e atmosfera), alinhado com "visualDescription" em português.`;

  const userPrompt = `Crie um projeto completo de vídeo curto vertical (formato 9:16) com as seguintes especificações:
- Tema: ${input.topic}
- Plataforma principal: ${input.platform}
- Duração total desejada: ${input.targetDurationSec} segundos
- Tom de comunicação: ${input.tone}
- Público-alvo: ${input.targetAudience || 'Público geral no Brasil'}
${input.objective ? `- Objetivo principal: ${input.objective}` : ''}

Entregue exatamente:
1. Título otimizado para descoberta e clique.
2. Exatamente 3 opções distintas de gancho inicial (hooks de 2 a 3 segundos).
3. Roteiro completo estruturado (com marcações claras de ritmo).
4. Texto corrido da narração em português brasileiro (pronto para leitura ou TTS).
5. Divisão automática em 5 a 8 cenas sequenciais, cuja soma de durações se aproxime de ${input.targetDurationSec} segundos.
6. Para cada cena: título curto, duração estimada (em segundos), narração da cena, descrição visual em português, prompt de mídia em inglês para 9:16, texto curto na tela (máx. 8 palavras) e transição recomendada.
7. Chamada para ação (CTA) alinhada à plataforma ${input.platform}.
8. Legenda pronta para publicação na plataforma.
9. De 5 a 10 hashtags relevantes sem excesso.
10. Notas de retenção e ritmo.`;

  try {
    const response = await withRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: userPrompt,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              optimizedTitle: {
                type: Type.STRING,
                description: 'Título curto e otimizado para o vídeo.',
              },
              hooks: {
                type: Type.ARRAY,
                description: 'Exatamente 3 opções de gancho inicial de 2-3 segundos.',
                items: { type: Type.STRING },
              },
              fullScript: {
                type: Type.STRING,
                description: 'Roteiro completo formatado com seções e marcações de ritmo.',
              },
              narrationPtBr: {
                type: Type.STRING,
                description: 'Texto integral da narração em português brasileiro natural.',
              },
              callToAction: {
                type: Type.STRING,
                description: 'Chamada para ação final.',
              },
              publishCaption: {
                type: Type.STRING,
                description: 'Legenda recomendada para publicação.',
              },
              hashtags: {
                type: Type.ARRAY,
                description: 'Lista de 5 a 10 hashtags relevantes iniciando com #.',
                items: { type: Type.STRING },
              },
              retentionNotes: {
                type: Type.STRING,
                description: 'Orientações práticas de ritmo e retenção de audiência.',
              },
              scenes: {
                type: Type.ARRAY,
                description: 'Lista ordenada de 5 a 8 cenas do storyboard.',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    order: { type: Type.INTEGER },
                    title: { type: Type.STRING },
                    durationSec: { type: Type.NUMBER },
                    narration: { type: Type.STRING },
                    visualDescription: { type: Type.STRING },
                    mediaPrompt: { type: Type.STRING },
                    onScreenText: { type: Type.STRING },
                    transition: { type: Type.STRING },
                  },
                  required: [
                    'order',
                    'title',
                    'durationSec',
                    'narration',
                    'visualDescription',
                    'mediaPrompt',
                    'onScreenText',
                    'transition',
                  ],
                },
              },
            },
            required: [
              'optimizedTitle',
              'hooks',
              'fullScript',
              'narrationPtBr',
              'callToAction',
              'publishCaption',
              'hashtags',
              'retentionNotes',
              'scenes',
            ],
          },
        },
      })
    );

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      throw new GeminiServiceError(
        'O modelo não retornou conteúdo para o roteiro. Tente refinar o tema.',
        502,
        'EMPTY_RESPONSE'
      );
    }

    const parsed = JSON.parse(rawText) as {
      optimizedTitle?: string;
      hooks?: string[];
      fullScript?: string;
      narrationPtBr?: string;
      callToAction?: string;
      publishCaption?: string;
      hashtags?: string[];
      retentionNotes?: string;
      scenes?: Array<Partial<GeneratedSceneDraft>>;
    };

    const rawHooks = Array.isArray(parsed.hooks)
      ? parsed.hooks.map((h) => String(h).trim()).filter(Boolean)
      : [];
    while (rawHooks.length < 3) {
      rawHooks.push(
        rawHooks[0] || `Descubra o ponto essencial sobre ${input.topic.slice(0, 60)}.`
      );
    }
    const hooks: [string, string, string] = [
      rawHooks[0].slice(0, 350),
      rawHooks[1].slice(0, 350),
      rawHooks[2].slice(0, 350),
    ];

    const rawScenes = Array.isArray(parsed.scenes) ? parsed.scenes : [];
    if (rawScenes.length === 0) {
      throw new GeminiServiceError(
        'O roteiro gerado não trouxe cenas válidas para o storyboard.',
        502,
        'INVALID_SCENES'
      );
    }

    const scenes: GeneratedSceneDraft[] = rawScenes.slice(0, 12).map((scene, idx) => {
      const dur = Number(scene.durationSec);
      return {
        order: idx + 1,
        title: String(scene.title || `Cena ${idx + 1}`).trim().slice(0, 140),
        durationSec:
          Number.isFinite(dur) && dur >= 1 && dur <= 60 ? Math.round(dur) : 5,
        narration: String(scene.narration || '').trim().slice(0, 2000),
        visualDescription: String(scene.visualDescription || '').trim().slice(0, 2000),
        mediaPrompt: String(scene.mediaPrompt || '').trim().slice(0, 2000),
        onScreenText: String(scene.onScreenText || '').trim().slice(0, 300),
        transition: String(scene.transition || 'Corte seco').trim().slice(0, 80),
      };
    });

    const estimatedTotalSec = scenes.reduce((acc, s) => acc + s.durationSec, 0);

    const hashtags = (Array.isArray(parsed.hashtags) ? parsed.hashtags : [])
      .map((tag) => String(tag).trim())
      .filter(Boolean)
      .slice(0, 15)
      .map((tag) => (tag.startsWith('#') ? tag : `#${tag}`).slice(0, 80));

    return {
      script: {
        optimizedTitle: String(parsed.optimizedTitle || input.topic)
          .trim()
          .slice(0, 200),
        hooks,
        selectedHookIndex: 0,
        fullScript: String(parsed.fullScript || '').trim().slice(0, 12000),
        narrationPtBr: String(parsed.narrationPtBr || '').trim().slice(0, 12000),
        callToAction: String(parsed.callToAction || '').trim().slice(0, 400),
        publishCaption: String(parsed.publishCaption || '').trim().slice(0, 2200),
        hashtags,
        retentionNotes: String(parsed.retentionNotes || '').trim().slice(0, 1000),
      },
      scenes,
      estimatedTotalSec,
    };
  } catch (err) {
    throw mapGeminiError(err);
  }
}

export interface RefineSceneInput {
  projectTopic: string;
  platform: VideoPlatform;
  tone: string;
  instruction: string;
  targetScene: GeneratedSceneDraft;
  neighboringScenesSummary: string;
}

export async function refineStoryboardScene(
  input: RefineSceneInput
): Promise<GeneratedSceneDraft> {
  const ai = getGeminiClient();

  const prompt = `Você está refinando UMA única cena dentro de um storyboard do NEXOS VIDEO AI, mantendo consistência absoluta com as demais cenas para evitar contradições.

Contexto do projeto:
- Tema: ${input.projectTopic}
- Plataforma: ${input.platform}
- Tom: ${input.tone}
- Resumo das outras cenas do projeto:
${input.neighboringScenesSummary || 'Sem outras cenas informadas.'}

Cena atual (Ordem ${input.targetScene.order}):
- Título: ${input.targetScene.title}
- Duração: ${input.targetScene.durationSec}s
- Narração: ${input.targetScene.narration}
- Descrição visual: ${input.targetScene.visualDescription}
- Prompt de mídia: ${input.targetScene.mediaPrompt}
- Texto na tela: ${input.targetScene.onScreenText}
- Transição: ${input.targetScene.transition}

Instrução de ajuste do criador:
${input.instruction}

Regras: Não invente fatos ou estatísticas. Mantenha o texto na tela curto e direto, narração em português brasileiro natural, e mediaPrompt em inglês otimizado para vídeo vertical 9:16.`;

  try {
    const response = await withRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              durationSec: { type: Type.NUMBER },
              narration: { type: Type.STRING },
              visualDescription: { type: Type.STRING },
              mediaPrompt: { type: Type.STRING },
              onScreenText: { type: Type.STRING },
              transition: { type: Type.STRING },
            },
            required: [
              'title',
              'durationSec',
              'narration',
              'visualDescription',
              'mediaPrompt',
              'onScreenText',
              'transition',
            ],
          },
        },
      })
    );

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      throw new GeminiServiceError('Resposta vazia ao refinar cena.', 502, 'EMPTY_RESPONSE');
    }

    const parsed = JSON.parse(rawText) as Partial<GeneratedSceneDraft>;
    const dur = Number(parsed.durationSec);

    return {
      order: input.targetScene.order,
      title: String(parsed.title || input.targetScene.title).trim().slice(0, 140),
      durationSec:
        Number.isFinite(dur) && dur >= 1 && dur <= 60
          ? Math.round(dur)
          : input.targetScene.durationSec,
      narration: String(parsed.narration || '').trim().slice(0, 2000),
      visualDescription: String(parsed.visualDescription || '').trim().slice(0, 2000),
      mediaPrompt: String(parsed.mediaPrompt || '').trim().slice(0, 2000),
      onScreenText: String(parsed.onScreenText || '').trim().slice(0, 300),
      transition: String(parsed.transition || 'Corte seco').trim().slice(0, 80),
    };
  } catch (err) {
    throw mapGeminiError(err);
  }
}
