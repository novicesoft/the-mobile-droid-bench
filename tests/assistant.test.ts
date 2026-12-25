/** Integration tests: the assistant works with the real engine and a scripted model. */

import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { runTurn } from '../src/assistant/agent';
import { DEFAULT_MODEL, type Message, type ToolCall } from '../src/assistant/client';
import { systemPrompt } from '../src/assistant/prompt';
import type { Proposal, Workbench } from '../src/assistant/tools';
import { parsePatch } from '../src/core/patch';
import { DEFAULT_RIG } from '../src/core/rig';
import { createEngine, firmware } from './helpers';

type Answer = Partial<Extract<Message, { role: 'assistant' }>>;

let bench: Workbench;
beforeAll(async () => {
  bench = { firmware, rig: DEFAULT_RIG, engine: await createEngine() };
});
afterEach(() => vi.unstubAllGlobals());

const call = (name: string, args: unknown): ToolCall => ({
  id: `call-${name}`,
  type: 'function',
  function: { name, arguments: typeof args === 'string' ? args : JSON.stringify(args) },
});

/** Replaces the network with a model that gives the answers one after the other. */
function script(...answers: (Answer | Response)[]) {
  const requests: { messages: Message[]; model: string }[] = [];
  vi.stubGlobal('fetch', (_url: string, init: RequestInit) => {
    requests.push(JSON.parse(init.body as string) as (typeof requests)[number]);
    const answer = answers.shift();
    if (answer instanceof Response) return Promise.resolve(answer);
    const message = { role: 'assistant', content: null, ...answer };
    return Promise.resolve(Response.json({ choices: [{ message }] }));
  });
  return requests;
}

function turn(text = 'Give me a slow wave') {
  const proposals: Proposal[] = [];
  const statuses: string[] = [];
  let progress: Message[] = [];
  const reply = runTurn({
    settings: { ...DEFAULT_MODEL, apiKey: 'test' },
    messages: [{ role: 'user', content: text }],
    bench,
    onStatus: (status) => statuses.push(status),
    onProgress: (messages) => (progress = messages),
    onProposal: (proposal) => proposals.push(proposal),
  });
  return { reply, proposals, statuses, progress: () => progress };
}

const toolResult = (messages: Message[], index = -1) =>
  messages.filter((m) => m.role === 'tool').at(index)!.content;

const DELIVERY = {
  title: 'Slow wave',
  patch: '# Wave\n[lfo]\n    hz = P1.1\n    sine = O1',
  summary: 'A slow sine wave.',
  controls: [
    { register: 'p1.1', short: 'SPEED OF IT', text: 'Speed\nof the wave' },
    { register: 'O1', short: 'WAVE', text: 'Sine wave' },
    { register: 'P9.1', short: 'NO', text: 'Does not exist' },
  ],
  limits: [],
  ideas: ['Add a second wave.'],
};

describe('assistant', () => {
  it('delivers a complete patch for the rig of the user', async () => {
    script({ tool_calls: [call('deliver_patch', DELIVERY)] }, { content: 'Have fun.' });
    const { reply, proposals } = turn();
    expect(await reply).toBe('Have fun.');
    const patch = parsePatch(proposals[0]!.patch);
    expect(patch.title).toBe('Slow wave');
    expect(patch.controllers.map((c) => c.name)).toEqual(DEFAULT_RIG.controllers);
    expect(patch.labels).toEqual([
      { register: 'P1.1', short: 'SPEED OF', text: 'Speed of the wave' },
      { register: 'O1', short: 'WAVE', text: 'Sine wave' },
    ]);
  });

  it('sends errors back to the model instead of delivering a broken patch', async () => {
    const broken = { ...DELIVERY, patch: '[lfo]\n    speed = P1.1\n    sine = O1' };
    const requests = script(
      { tool_calls: [call('deliver_patch', broken)] },
      { tool_calls: [call('deliver_patch', DELIVERY)] },
      { content: 'Done.' },
    );
    const { reply, proposals } = turn();
    await reply;
    expect(proposals).toHaveLength(1);
    const first = toolResult(requests[1]!.messages);
    expect(first).toContain('"delivered":false');
    expect(first).toContain('speed = P1.1');
  });

  it('measures patches in the simulator', async () => {
    const requests = script(
      {
        tool_calls: [
          call('simulate_patch', {
            patch: '[copy]\n    input = I1 * P1.1\n    output = O1',
            steps: [{ set: { I1: 4, 'P1.1': 0.5 }, ms: 20 }],
            read: ['O1', 'O99'],
          }),
        ],
      },
      { content: 'It works.' },
    );
    await turn().reply;
    const result = JSON.parse(toolResult(requests[1]!.messages)) as {
      unknown: string[];
      steps: { O1: { end: number } }[];
    };
    expect(result.steps[0]!.O1.end).toBe(2);
    expect(result.unknown).toEqual(['O99']);
  });

  it('returns the reasoning to the provider, which rejects the request otherwise', async () => {
    const requests = script(
      { reasoning_content: 'Hm.', tool_calls: [call('read_circuits', { names: ['lfo'] })] },
      { content: 'An LFO is a slow wave.' },
    );
    const { reply, statuses } = turn();
    await reply;
    expect(requests[1]!.messages[1]).toMatchObject({ reasoning_content: 'Hm.' });
    expect(toolResult(requests[1]!.messages)).toContain('# lfo');
    expect(statuses).toContain('Reading about lfo');
  });

  it('survives malformed tool calls', async () => {
    const requests = script(
      { tool_calls: [call('check_patch', '{"patch": '), call('fly', {})] },
      { content: 'Sorry.' },
    );
    expect(await turn().reply).toBe('Sorry.');
    expect(toolResult(requests[1]!.messages, 0)).toContain('The call failed');
    expect(toolResult(requests[1]!.messages, 1)).toContain('no tool called "fly"');
  });

  it('keeps finished steps when the connection fails later', async () => {
    script(
      { tool_calls: [call('read_circuits', { names: ['lfo'] })] },
      new Response('', { status: 503 }),
    );
    const { reply, progress } = turn();
    await expect(reply).rejects.toThrow('The provider has a problem');
    expect(progress().map((m) => m.role)).toEqual(['user', 'assistant', 'tool']);
  });

  it.each([
    [401, 'API key'],
    [402, 'credit'],
    [429, 'Wait'],
  ])('explains status %i', async (status, hint) => {
    script(new Response('', { status }));
    await expect(turn().reply).rejects.toThrow(hint);
  });
});

describe('system prompt', () => {
  it('describes the rig and leaves out circuits that need other hardware', () => {
    const prompt = systemPrompt(firmware, DEFAULT_RIG, 'Lapsus Os');
    expect(prompt).toContain('Controller 5: P8S8');
    expect(prompt).toContain('Lapsus Os');
    expect(prompt).toContain('- minifonion:');
    expect(prompt).not.toContain('- motorfader:');
  });
});
