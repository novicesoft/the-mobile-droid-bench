import { complete, type Message, type ModelSettings } from './client';
import { TOOLS, runTool, toolStatus, type Proposal, type Workbench } from './tools';

const MAX_ROUNDS = 24;

export interface TurnOptions {
  settings: ModelSettings;
  messages: Message[];
  bench: Workbench;
  onStatus: (status: string) => void;
  /** Called with a conversation that can be continued later, even if the turn fails afterwards. */
  onProgress: (messages: Message[]) => void;
  onProposal: (proposal: Proposal) => void;
  signal?: AbortSignal;
}

/** Runs one user request until the model answers without calling another tool. */
export async function runTurn(options: TurnOptions): Promise<string> {
  const { settings, bench, onStatus, onProgress, onProposal, signal } = options;
  const messages = [...options.messages];

  for (let round = 0; round < MAX_ROUNDS; round++) {
    onStatus(round === 0 ? 'Thinking' : 'Thinking about the next step');
    const answer = await complete(settings, messages, TOOLS, signal);
    messages.push(answer);

    for (const call of answer.tool_calls ?? []) {
      let content: string;
      try {
        const args = JSON.parse(call.function.arguments || '{}') as Record<string, unknown>;
        onStatus(toolStatus(call.function.name, args));
        // Let the browser show the status before the engine blocks the thread.
        await new Promise((resolve) => setTimeout(resolve));
        const result = runTool(call.function.name, args, bench);
        if (result.proposal) onProposal(result.proposal);
        content = result.content;
      } catch (error) {
        content = `The call failed: ${error instanceof Error ? error.message : String(error)}`;
      }
      messages.push({ role: 'tool', tool_call_id: call.id, content });
    }
    onProgress([...messages]);
    if (!answer.tool_calls?.length) return answer.content ?? '';
  }
  return 'I stopped because this took too many steps. Send "continue" to go on, or try a smaller request.';
}
