export type LLMRole = "system" | "user" | "assistant";

export interface LLMMessage {
  role: LLMRole;
  content: string;
}

export interface LLMRequestOptions {
  model?: string;
  temperature?: number;
  maxTokens?: number;
}

type ModelPurpose = "default" | "small" | "reasoning";
type LLMProvider = "deepseek" | "openai" | "generic";

const INVALID_API_KEY_MESSAGE = "API Key 无效，请检查 .env";

interface LLMRuntimeConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
}

interface ChatCompletionResponse {
  choices?: Array<{
    message?: {
      content?: string | null;
    };
  }>;
  error?: {
    message?: string;
  };
}

interface ChatCompletionStreamChunk {
  choices?: Array<{
    delta?: {
      content?: string | null;
    };
    message?: {
      content?: string | null;
    };
  }>;
  error?: {
    message?: string;
  };
}

function trimTrailingSlash(value: string): string {
  return value.replace(/\/+$/, "");
}

function env(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value || undefined;
}

function inferProvider(): LLMProvider {
  const explicit = env("LLM_PROVIDER")?.toLowerCase();
  if (explicit === "deepseek" || explicit === "openai") {
    return explicit;
  }

  const baseUrl = (
    env("LLM_BASE_URL") ||
    env("LLM_API_BASE_URL") ||
    env("DEEPSEEK_BASE_URL") ||
    env("OPENAI_BASE_URL") ||
    ""
  ).toLowerCase();
  const model = (env("LLM_MODEL") || env("DEEPSEEK_MODEL") || env("OPENAI_MODEL") || "").toLowerCase();
  const hasDeepSeekKey = Boolean(env("DEEPSEEK_API_KEY"));
  const hasOpenAIKey = Boolean(env("OPENAI_API_KEY"));

  if (baseUrl.includes("deepseek") || model.startsWith("deepseek") || (hasDeepSeekKey && !hasOpenAIKey)) {
    return "deepseek";
  }

  if (baseUrl.includes("openai") || (hasOpenAIKey && !hasDeepSeekKey)) {
    return "openai";
  }

  return "generic";
}

function defaultBaseUrl(provider: LLMProvider): string {
  if (provider === "deepseek") {
    return "https://api.deepseek.com";
  }

  return "https://api.openai.com/v1";
}

export function getLLMModel(purpose: ModelPurpose = "default"): string {
  const provider = inferProvider();

  if (purpose === "small") {
    return env("LLM_SMALL_MODEL") || getConfiguredModel(provider);
  }

  if (purpose === "reasoning") {
    return env("LLM_REASONING_MODEL") || getConfiguredModel(provider);
  }

  return getConfiguredModel(provider);
}

function getConfiguredModel(provider: LLMProvider): string {
  if (provider === "deepseek") {
    return env("LLM_MODEL") || env("DEEPSEEK_MODEL") || getProviderDefaultModel(provider);
  }

  if (provider === "openai") {
    return env("LLM_MODEL") || env("OPENAI_MODEL") || getProviderDefaultModel(provider);
  }

  return env("LLM_MODEL") || env("OPENAI_MODEL") || env("DEEPSEEK_MODEL") || getProviderDefaultModel(provider);
}

function getProviderDefaultModel(provider: LLMProvider): string {
  if (provider === "deepseek") {
    return "deepseek-chat";
  }

  return "gpt-4o-mini";
}

function getRuntimeConfig(model?: string): LLMRuntimeConfig {
  const provider = inferProvider();
  const apiKey = getApiKey(provider);

  if (!apiKey) {
    throw new Error("Missing LLM API key. Set LLM_API_KEY, OPENAI_API_KEY, or DEEPSEEK_API_KEY in .env.");
  }

  const rawBaseUrl = getBaseUrl(provider);

  return {
    apiKey,
    baseUrl: trimTrailingSlash(rawBaseUrl),
    model: model || getLLMModel(),
  };
}

function getApiKey(provider: LLMProvider): string | undefined {
  if (provider === "deepseek") {
    return env("DEEPSEEK_API_KEY") || env("LLM_API_KEY");
  }

  if (provider === "openai") {
    return env("OPENAI_API_KEY") || env("LLM_API_KEY");
  }

  return env("LLM_API_KEY") || env("DEEPSEEK_API_KEY") || env("OPENAI_API_KEY");
}

function getBaseUrl(provider: LLMProvider): string {
  if (provider === "deepseek") {
    return env("LLM_BASE_URL") || env("LLM_API_BASE_URL") || env("DEEPSEEK_BASE_URL") || defaultBaseUrl(provider);
  }

  if (provider === "openai") {
    return env("LLM_BASE_URL") || env("LLM_API_BASE_URL") || env("OPENAI_BASE_URL") || defaultBaseUrl(provider);
  }

  return (
    env("LLM_BASE_URL") ||
    env("LLM_API_BASE_URL") ||
    env("OPENAI_BASE_URL") ||
    env("DEEPSEEK_BASE_URL") ||
    defaultBaseUrl(provider)
  );
}

function chatCompletionsUrl(baseUrl: string): string {
  if (baseUrl.endsWith("/chat/completions")) {
    return baseUrl;
  }

  return `${baseUrl}/chat/completions`;
}

async function readError(response: Response): Promise<string> {
  const text = await response.text();
  if (!text) return `${response.status} ${response.statusText}`;

  try {
    const parsed = JSON.parse(text) as { error?: { message?: string }; message?: string };
    return sanitizeLLMMessage(parsed.error?.message || parsed.message || text, response.status);
  } catch {
    return sanitizeLLMMessage(text, response.status);
  }
}

function sanitizeLLMMessage(message: string, status?: number): string {
  const lower = message.toLowerCase();
  const isAuthError =
    status === 401 ||
    status === 403 ||
    lower.includes("api key") ||
    lower.includes("apikey") ||
    lower.includes("authentication") ||
    lower.includes("unauthorized") ||
    lower.includes("invalid key") ||
    lower.includes("invalid_api_key");

  if (isAuthError) {
    return INVALID_API_KEY_MESSAGE;
  }

  return message
    .replace(/sk-[A-Za-z0-9_-]+/g, "[redacted]")
    .replace(/\*{2,}[A-Za-z0-9]{4}/g, "[redacted]");
}

export function sanitizeLLMError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error || "生成失败");
  return sanitizeLLMMessage(message);
}

function buildRequestBody(messages: LLMMessage[], options: LLMRequestOptions, stream: boolean) {
  const body: Record<string, unknown> = {
    model: options.model || getLLMModel(),
    messages,
    stream,
  };

  if (typeof options.temperature === "number") {
    body.temperature = options.temperature;
  }

  if (typeof options.maxTokens === "number") {
    body.max_tokens = options.maxTokens;
  }

  return body;
}

export async function chatCompletion(messages: LLMMessage[], options: LLMRequestOptions = {}): Promise<string> {
  const config = getRuntimeConfig(options.model);
  const response = await fetch(chatCompletionsUrl(config.baseUrl), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(buildRequestBody(messages, { ...options, model: config.model }, false)),
  });

  if (!response.ok) {
    throw new Error(await readError(response));
  }

  const data = (await response.json()) as ChatCompletionResponse;
  if (data.error?.message) {
    throw new Error(data.error.message);
  }

  return data.choices?.[0]?.message?.content || "";
}

export async function* streamChatCompletion(
  messages: LLMMessage[],
  options: LLMRequestOptions = {}
): AsyncGenerator<string> {
  const config = getRuntimeConfig(options.model);
  const response = await fetch(chatCompletionsUrl(config.baseUrl), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(buildRequestBody(messages, { ...options, model: config.model }, true)),
  });

  if (!response.ok) {
    throw new Error(await readError(response));
  }

  if (!response.body) {
    throw new Error("LLM provider did not return a response body.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() || "";

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith(":")) continue;
      if (!line.startsWith("data:")) continue;

      const data = line.slice(5).trim();
      if (!data || data === "[DONE]") return;

      const parsed = JSON.parse(data) as ChatCompletionStreamChunk;
      if (parsed.error?.message) {
        throw new Error(sanitizeLLMMessage(parsed.error.message));
      }

      const content = parsed.choices?.[0]?.delta?.content || parsed.choices?.[0]?.message?.content;
      if (content) {
        yield content;
      }
    }
  }
}
