import { env } from '@/lib/env'

// Model provider behind an interface so the assistant can run without a key,
// and so tests can inject a fake. Server only.

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface AiProvider {
  complete(messages: ChatMessage[]): Promise<string>
}

class OpenAiProvider implements AiProvider {
  constructor(private readonly apiKey: string, private readonly model: string) {}
  async complete(messages: ChatMessage[]) {
    const { default: OpenAI } = await import('openai')
    const client = new OpenAI({ apiKey: this.apiKey, timeout: 20_000, maxRetries: 1 })
    const res = await client.chat.completions.create({ model: this.model, messages, max_tokens: 600, temperature: 0.2 })
    return res.choices[0]?.message?.content ?? ''
  }
}

let override: AiProvider | null | undefined

/** For tests: force a provider, or null for "no provider". */
export function setProviderForTests(p: AiProvider | null | undefined) {
  override = p
}

export function getProvider(): AiProvider | null {
  if (override !== undefined) return override
  const { OPENAI_API_KEY, AI_MODEL } = env()
  return OPENAI_API_KEY ? new OpenAiProvider(OPENAI_API_KEY, AI_MODEL) : null
}
