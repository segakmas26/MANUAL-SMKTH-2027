import { GoogleGenAI, type GenerateContentParameters, type GenerateContentResponse } from '@google/genai';

const MODEL_PRIORITY = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'] as const;

const modelCooldownUntil = new Map<string, number>();
const quotaLoggedForWindow = new Set<string>();

export function hasConfiguredGeminiKey(): boolean {
  const key = process.env.GEMINI_API_KEY;
  return Boolean(key && key !== 'MY_GEMINI_API_KEY' && key.trim().length >= 10);
}

export function getSharedGenAIClient(): GoogleGenAI | null {
  if (!hasConfiguredGeminiKey()) return null;
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY!,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function parseQuotaCooldownMs(err: unknown): number {
  const msg = err instanceof Error ? err.message : String(err);
  const retryMatch = msg.match(/"retryDelay"\s*:\s*"(\d+)s"/i) || msg.match(/retry in\s+(?:(\d+)h)?(?:(\d+)m)?(\d+)/i);
  if (retryMatch) {
    if (retryMatch.length === 2) {
      const secs = Number(retryMatch[1]);
      if (Number.isFinite(secs) && secs > 0) {
        return Math.min(secs * 1000, 6 * 60 * 60 * 1000);
      }
    } else if (retryMatch.length >= 4) {
      const h = Number(retryMatch[1] || 0);
      const m = Number(retryMatch[2] || 0);
      const s = Number(retryMatch[3] || 0);
      const totalMs = (h * 3600 + m * 60 + s) * 1000;
      if (totalMs > 0) return Math.min(totalMs, 6 * 60 * 60 * 1000);
    }
  }
  return 15 * 60 * 1000;
}

function isQuotaOrRateLimitError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.toLowerCase().includes('quota') ||
    msg.toLowerCase().includes('rate limit')
  );
}

export function isAnyGeminiModelAvailable(): boolean {
  if (!hasConfiguredGeminiKey()) return false;
  const now = Date.now();
  return MODEL_PRIORITY.some((m) => (modelCooldownUntil.get(m) || 0) <= now);
}

/**
 * Generates Gemini content with automatic model fallback and quota cooldown protection.
 * Returns null cleanly when API key is missing, quota is cooling down, or remote call fails
 * so callers immediately use deterministic grounded manual synthesis without spamming runtime errors.
 */
export async function generateContentSafe(
  params: Omit<GenerateContentParameters, 'model'> & { preferredModel?: string }
): Promise<GenerateContentResponse | null> {
  const ai = getSharedGenAIClient();
  if (!ai) return null;

  const now = Date.now();
  const candidates = params.preferredModel
    ? [params.preferredModel, ...MODEL_PRIORITY.filter((m) => m !== params.preferredModel)]
    : [...MODEL_PRIORITY];

  for (const model of candidates) {
    const blockedUntil = modelCooldownUntil.get(model) || 0;
    if (blockedUntil > now) continue;

    try {
      const { preferredModel: _ignored, ...rest } = params;
      const timeoutMs = 10000;
      const result = await Promise.race([
        ai.models.generateContent({
          ...rest,
          model,
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error(`GEMINI_TIMEOUT_${timeoutMs}ms`)), timeoutMs)
        ),
      ]);
      return result;
    } catch (err) {
      if (isQuotaOrRateLimitError(err)) {
        const cooldownMs = parseQuotaCooldownMs(err);
        modelCooldownUntil.set(model, Date.now() + cooldownMs);
        if (!quotaLoggedForWindow.has(model)) {
          quotaLoggedForWindow.add(model);
          console.warn(
            `Gemini quota reached for ${model}; activating deterministic manual fallback (${Math.round(cooldownMs / 60000)}m cooldown).`
          );
        }
        continue;
      }

      const shortMsg = err instanceof Error ? err.message.slice(0, 180) : String(err).slice(0, 180);
      if (shortMsg.includes('503') || shortMsg.includes('UNAVAILABLE') || shortMsg.includes('GEMINI_TIMEOUT')) {
        modelCooldownUntil.set(model, Date.now() + 2 * 60 * 1000);
      }
      console.warn(`Gemini call fallback (${model}): ${shortMsg}`);
      continue;
    }
  }

  return null;
}
