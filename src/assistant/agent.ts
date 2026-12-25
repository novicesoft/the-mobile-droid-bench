import { complete, type Message, type ModelSettings } from './client';
import { TOOLS, runTool, toolStatus, type Proposal, type Workbench } from './tools';

const MAX_ROUNDS = 24;

export interface TurnResult {
  /** The conversation including everything the model needs to see next time. */
  messages: Message[];
  reply: string;
  proposal?: Proposal;
}

/** Runs one user request until the model answers without calling another tool. */
export async function runTurn(options: {
  settings: ModelSettings;
  messages: Message[];
  bench: Workbench;
  onStatus: (status: string) => void;
  signal?: AbortSignal;
}): Promise<TurnResult> {
  const { settings, bench, onStatus, signal } = options;
  const messages = [...options.messages];
  let proposal: Proposal | undefined;

  for (let round = 0; round < MAX_ROUNDS; round++) {
    onStatus(round === 0 ? 'Thinking' : 'Thinking about the next step');
    const answer = await complete(settings, messages, TOOLS, signal);
    messages.push(answer);
    if (!answer.tool_calls?.length)
      return { messages, reply: answer.content ?? '', ...(proposal ? { proposal } : {}) };

    for (const call of answer.tool_calls) {
      let content: string;
      try {
        const args = JSON.parse(call.function.arguments || '{}') as Record<string, unknown>;
        onStatus(toolStatus(call.function.name, args));
        // Let the browser show the status before the engine blocks the thread.
        await new Promise((resolve) => setTimeout(resolve));
        const result = runTool(call.function.name, args, bench);
        proposal = result.proposal ?? proposal;
        content = result.content;
      } catch (error) {
        content = `The call failed: ${error instanceof Error ? error.message : String(error)}`;
      }
      messages.push({ role: 'tool', tool_call_id: call.id, content });
    }
  }
  return {
    messages,
    reply: proposal
      ? ''
      : 'I could not finish this in a reasonable number of steps. Try a smaller request first.',
    ...(proposal ? { proposal } : {}),
  };
}
