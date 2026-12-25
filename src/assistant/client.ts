/** Minimal client for OpenAI-compatible chat APIs such as DeepSeek. */

export interface ToolCall {
  id: string;
  type: 'function';
  function: { name: string; arguments: string };
}

export type Message =
  | { role: 'system' | 'user'; content: string }
  | {
      role: 'assistant';
      content: string | null;
      /** DeepSeek requires this to be sent back unchanged in later requests. */
      reasoning_content?: string;
      tool_calls?: ToolCall[];
    }
  | { role: 'tool'; tool_call_id: string; content: string };

export interface ToolDefinition {
  type: 'function';
  function: { name: string; description: string; parameters: object };
}

export interface ModelSettings {
  apiKey: string;
  baseUrl: string;
  model: string;
  effort: 'low' | 'high';
}

export const DEFAULT_MODEL: ModelSettings = {
  apiKey: '',
  baseUrl: 'https://api.deepseek.com',
  model: 'deepseek-flash',
  effort: 'high',
};

export class ApiError extends Error {}

const REASONS: Record<number, string> = {
  401: 'The API key was not accepted. Check it in the settings.',
  402: 'Your account has no credit left. Top it up with the provider.',
  404: 'The model or address was not found. Check both in the settings.',
  429: 'The provider is limiting requests right now. Wait a moment and try again.',
};

export async function complete(
  settings: ModelSettings,
  messages: Message[],
  tools: ToolDefinition[],
  signal?: AbortSignal,
): Promise<Extract<Message, { role: 'assistant' }>> {
  let response: Response;
  try {
    response = await fetch(`${settings.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${settings.apiKey}`,
      },
      body: JSON.stringify({
        model: settings.model,
        messages,
        tools,
        reasoning_effort: settings.effort,
      }),
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError('The assistant could not be reached. Check your internet connection.');
  }
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    const known = REASONS[response.status];
    throw new ApiError(
      known ??
        (response.status >= 500
          ? 'The provider has a problem right now. Try again in a few minutes.'
          : `The provider refused the request (${response.status}). ${detail.slice(0, 300)}`),
    );
  }
  const data = (await response.json()) as {
    choices?: { message?: Extract<Message, { role: 'assistant' }> }[];
  };
  const message = data.choices?.[0]?.message;
  if (!message) throw new ApiError('The provider sent an empty answer. Try again.');
  return message;
}
