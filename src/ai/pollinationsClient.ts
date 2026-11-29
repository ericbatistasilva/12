export const POLLINATIONS_CHAT_ENDPOINT = 'https://gen.pollinations.ai/v1/chat/completions';
export const POLLINATIONS_DEFAULT_MODEL = 'openai/gpt-5.4-nano';
export const POLLINATIONS_SITE_URL = 'https://pollinations.ai';

export interface WorldGuideContext {
  worldName: string;
  mode: 'survival' | 'creative';
  biome: string;
  clockLabel: string;
  period: string;
  moonPhase: string;
  dayCount: number;
  health: number;
  hunger: number;
  selectedItem: string;
}

export interface PolliConnectElement extends HTMLElement {
  apiKey?: string | null;
}

export interface PollinationsChatResponse {
  choices?: Array<{
    message?: {
      content?: string | null;
    };
  }>;
  error?: {
    message?: string;
  };
}

export function buildGuideSystemPrompt(ctx: WorldGuideContext): string {
  const modeLabel = ctx.mode === 'survival' ? 'Sobrevivência' : 'Criativo';
  return [
    'Você é o Guia IA do BlockWorld 3D, um jogo voxel estilo Minecraft no navegador.',
    'Responda em português do Brasil de forma objetiva, prática e curta (máximo 4 linhas).',
    `Contexto atual do jogador: Mundo "${ctx.worldName}", Modo ${modeLabel}, Bioma ${ctx.biome}, Dia ${ctx.dayCount} (${ctx.clockLabel} - ${ctx.period}, Lua: ${ctx.moonPhase}), Vida ${Math.round(ctx.health)}/20, Fome ${Math.round(ctx.hunger)}/20, Item na mão: ${ctx.selectedItem}.`,
    'No jogo existem 8 mobs (Ovelha, Porco, Vaca, Galinha de dia; Zumbi, Esqueleto, Creeper e Aranha à noite), ferramentas de madeira até diamante, Bancada de Trabalho, Fornalha, minérios (carvão, ferro, ouro, diamante) e Bedrock na base.'
  ].join(' ');
}

export class PollinationsGuideClient {
  private apiKey: string | null = null;
  private readonly fetchImpl: typeof fetch;

  constructor(fetchImpl: typeof fetch = globalThis.fetch.bind(globalThis)) {
    this.fetchImpl = fetchImpl;
  }

  public setApiKey(key: string | null | undefined): void {
    const trimmed = typeof key === 'string' ? key.trim() : '';
    this.apiKey = trimmed.length > 0 ? trimmed : null;
  }

  public isConnected(): boolean {
    return this.apiKey !== null;
  }

  public getApiKey(): string | null {
    return this.apiKey;
  }

  public async askWorldGuide(question: string, ctx: WorldGuideContext): Promise<string> {
    if (!this.apiKey) {
      throw new Error('Conecte sua conta Pollinations.ai usando o botão "Connect" para usar o Guia IA.');
    }

    const userPrompt = question.trim();
    if (!userPrompt) {
      throw new Error('Digite uma pergunta ou clique em "Gerar Missão do Bioma".');
    }

    const response = await this.fetchImpl(POLLINATIONS_CHAT_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`
      },
      body: JSON.stringify({
        model: POLLINATIONS_DEFAULT_MODEL,
        max_tokens: 220,
        messages: [
          { role: 'system', content: buildGuideSystemPrompt(ctx) },
          { role: 'user', content: userPrompt }
        ]
      })
    });

    if (!response.ok) {
      let detail = `Erro HTTP ${response.status}`;
      try {
        const errJson = (await response.json()) as PollinationsChatResponse;
        if (errJson.error?.message) {
          detail = errJson.error.message;
        }
      } catch {
        // Mantém mensagem HTTP padrão
      }
      throw new Error(`Pollinations API: ${detail}`);
    }

    const data = (await response.json()) as PollinationsChatResponse;
    const reply = data.choices?.[0]?.message?.content?.trim();
    if (!reply) {
      throw new Error('A IA do Pollinations retornou uma resposta vazia. Tente novamente.');
    }
    return reply;
  }

  public async generateSurvivalQuest(ctx: WorldGuideContext): Promise<string> {
    return this.askWorldGuide(
      `Crie 1 missão rápida e divertida de sobrevivência para o bioma ${ctx.biome} no período ${ctx.period} (${ctx.moonPhase}), indicando o objetivo e a dica principal.`,
      ctx
    );
  }
}
