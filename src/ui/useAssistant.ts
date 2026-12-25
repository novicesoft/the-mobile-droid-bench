import { useRef, useState } from 'react';
import { runTurn } from '../assistant/agent';
import { ApiError } from '../assistant/client';
import { systemPrompt } from '../assistant/prompt';
import type { Workbench } from '../assistant/tools';
import { parsePatch } from '../core/patch';
import { addChat, addPatch, currentPatch, getState, update } from './store';

/** Keeps the screen of a phone on, because it drops connections once it is locked. */
async function keepAwake(): Promise<() => void> {
  try {
    const lock = await navigator.wakeLock.request('screen');
    return () => void lock.release();
  } catch {
    return () => {};
  }
}

export function useAssistant(bench: Omit<Workbench, 'rig'>) {
  const [status, setStatus] = useState('');
  const abort = useRef<AbortController>(undefined);

  /** Continues the conversation from the last message that both sides know. */
  const run = async () => {
    const { model, rig, otherModules, messages } = getState();
    const controller = new AbortController();
    abort.current = controller;
    setStatus('Thinking');
    const release = await keepAwake();
    try {
      const reply = await runTurn({
        settings: model,
        messages: [
          { role: 'system', content: systemPrompt(bench.firmware, rig, otherModules) },
          ...messages,
        ],
        bench: { ...bench, rig },
        onStatus: setStatus,
        onProgress: (all) => update({ messages: all.slice(1) }),
        onProposal: (proposal) => {
          const patchId = addPatch(proposal.patch);
          update({ sharedPatch: proposal.patch });
          addChat({ kind: 'proposal', proposal, patchId });
        },
        signal: controller.signal,
      });
      if (reply.trim()) addChat({ kind: 'assistant', text: reply });
    } catch (error) {
      if (!controller.signal.aborted) {
        const text =
          error instanceof ApiError ? error.message : 'Something went wrong. Please try again.';
        if (!(error instanceof ApiError)) console.error(error);
        addChat({ kind: 'error', text });
      }
    } finally {
      release();
      setStatus('');
    }
  };

  const send = (text: string) => {
    const state = getState();
    const { text: patch } = currentPatch(state);
    const isNews = patch !== state.sharedPatch && parsePatch(patch).circuits.length > 0;
    const context = isNews ? `\n\nPatch that is open in the app:\n\`\`\`\n${patch}\`\`\`` : '';
    update({
      messages: [...state.messages, { role: 'user', content: text + context }],
      chat: [...state.chat, { kind: 'user', text }],
      sharedPatch: patch,
    });
    void run();
  };

  const retry = () => {
    update({ chat: getState().chat.filter((item) => item.kind !== 'error') });
    void run();
  };

  return {
    status,
    send,
    retry,
    stop: () => abort.current?.abort(),
    reset: () => update({ messages: [], chat: [], sharedPatch: '' }),
  };
}
