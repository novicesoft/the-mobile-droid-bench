/** Everything the app remembers, kept in this browser's local storage. */

import { useSyncExternalStore } from 'react';
import type { Message, ModelSettings } from '../assistant/client';
import { DEFAULT_MODEL } from '../assistant/client';
import type { Proposal } from '../assistant/tools';
import { DEFAULT_RIG, type Rig } from '../core/rig';
import { emptyPatch } from '../core/template';

export interface SavedPatch {
  id: string;
  text: string;
  changed: number;
}

export type ChatItem =
  | { kind: 'user' | 'assistant' | 'error'; text: string }
  | { kind: 'proposal'; proposal: Proposal; patchId: string };

export interface State {
  patches: SavedPatch[];
  currentId: string;
  model: ModelSettings;
  rig: Rig;
  otherModules: string;
  /** What the model has seen, without the system prompt. */
  messages: Message[];
  /** What the user sees of the conversation. */
  chat: ChatItem[];
  /** The last patch text that the model knows. */
  sharedPatch: string;
}

const PREFIX = 'droid-bench:';

function initialState(): State {
  const id = crypto.randomUUID();
  return {
    patches: [{ id, text: emptyPatch(DEFAULT_RIG), changed: Date.now() }],
    currentId: id,
    model: DEFAULT_MODEL,
    rig: DEFAULT_RIG,
    otherModules: '',
    messages: [],
    chat: [],
    sharedPatch: '',
  };
}

function restore(): State {
  const state = initialState();
  const stored: Record<string, unknown> = {};
  for (const key of Object.keys(state)) {
    try {
      const value = localStorage.getItem(PREFIX + key);
      if (value !== null) stored[key] = JSON.parse(value);
    } catch {
      // Unreadable entries fall back to their initial value.
    }
  }
  const restored = { ...state, ...stored };
  if (!restored.patches.length) restored.patches = state.patches;
  if (!restored.patches.some((p) => p.id === restored.currentId))
    restored.currentId = restored.patches[0]!.id;
  return restored;
}

let state = restore();
const listeners = new Set<() => void>();

export const getState = (): State => state;

export function update(change: Partial<State>): void {
  state = { ...state, ...change };
  for (const [key, value] of Object.entries(change)) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch {
      // Storage can be full or switched off. The app keeps working until it is closed.
    }
  }
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function useStore<T>(select: (state: State) => T): T {
  return useSyncExternalStore(subscribe, () => select(state));
}

export const currentPatch = ({ patches, currentId }: State): SavedPatch =>
  patches.find((p) => p.id === currentId) ?? patches[0]!;

export function editPatch(text: string): void {
  const { patches, currentId } = state;
  update({
    patches: patches.map((p) => (p.id === currentId ? { ...p, text, changed: Date.now() } : p)),
  });
}

/** Adds a patch and opens it. An empty patch that was open before is replaced. */
export function addPatch(text: string): string {
  const id = crypto.randomUUID();
  const kept = state.patches.filter(
    (p) => p.id !== state.currentId || p.text.trim() !== emptyPatch(state.rig).trim(),
  );
  update({ patches: [{ id, text, changed: Date.now() }, ...kept], currentId: id });
  return id;
}

/** Opens a saved patch, or adds it again if it was deleted in the meantime. */
export function openPatch(id: string, fallback: string): void {
  if (state.patches.some((p) => p.id === id)) update({ currentId: id });
  else addPatch(fallback);
}

export function deletePatch(id: string): void {
  const patches = state.patches.filter((p) => p.id !== id);
  if (!patches.length) {
    update({ patches: [] });
    addPatch(emptyPatch(state.rig));
  } else {
    update({ patches, currentId: id === state.currentId ? patches[0]!.id : state.currentId });
  }
}

export const addChat = (item: ChatItem): void => update({ chat: [...state.chat, item] });
