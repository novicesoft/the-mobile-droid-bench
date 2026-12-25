import { useEffect, useRef, useState } from 'react';
import type { Proposal, Workbench } from '../assistant/tools';
import { Markdown } from './Markdown';
import { openPatch, update, useStore } from './store';
import { useAssistant } from './useAssistant';

const SUGGESTIONS = [
  'A chord follower: I send in a melody and get three-note chords, with a knob for the key and one for the mode.',
  'An eight-step sequencer on the sliders, where the buttons change its direction and length.',
  'Four slow LFOs that influence each other and never repeat exactly.',
  'What could I do with my modules that I have probably not thought of yet?',
];

const hasTouch = () => matchMedia('(pointer: coarse)').matches;

export function Describe({
  bench,
  onOpen,
}: {
  bench: Omit<Workbench, 'rig'>;
  onOpen: (view: 'patch' | 'simulate') => void;
}) {
  const { status, send, retry, stop, reset } = useAssistant(bench);
  const chat = useStore((s) => s.chat);
  const hasKey = useStore((s) => s.model.apiKey !== '');
  const [draft, setDraft] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const busy = status !== '';

  useEffect(() => {
    if (chat.length || busy) end.current?.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }, [chat.length, busy]);

  const submit = () => {
    const text = draft.trim();
    if (!text || busy) return;
    setDraft('');
    send(text);
  };

  return (
    <section className="pane describe" aria-label="Describe">
      <div className="chat">
        {!hasKey && <KeyForm />}
        {chat.length === 0 && (
          <div className="welcome">
            <h2>What should your DROID do?</h2>
            <p>
              Describe it in your own words. The patch is checked and tried out before you get it.
            </p>
            <ul className="choices">
              {SUGGESTIONS.map((text) => (
                <li key={text}>
                  <button onClick={() => setDraft(text)}>{text}</button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {chat.map((item, i) => {
          if (item.kind === 'proposal')
            return (
              <ProposalCard
                key={i}
                proposal={item.proposal}
                onOpen={(view) => {
                  openPatch(item.patchId, item.proposal.patch);
                  onOpen(view);
                }}
                onIdea={setDraft}
              />
            );
          if (item.kind === 'error')
            return (
              <div key={i} className="message error" role="alert">
                <p>{item.text}</p>
                {i === chat.length - 1 && <button onClick={retry}>Try again</button>}
              </div>
            );
          return (
            <div key={i} className={`message ${item.kind}`}>
              {item.kind === 'user' ? <p>{item.text}</p> : <Markdown text={item.text} />}
            </div>
          );
        })}
        {busy && <Progress status={status} onStop={stop} />}
        <div ref={end} />
      </div>
      <form
        className="composer"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <div className="grow" data-text={draft}>
          <textarea
            rows={1}
            value={draft}
            aria-label="Your idea"
            placeholder={chat.length ? 'Ask for a change' : 'Describe a function or an idea'}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
              if (hasTouch() && !event.metaKey && !event.ctrlKey) return;
              event.preventDefault();
              submit();
            }}
          />
        </div>
        <button className="primary" disabled={busy || !hasKey || !draft.trim()}>
          Send
        </button>
      </form>
      {chat.length > 0 && !busy && (
        <button className="quiet reset" onClick={reset}>
          Start a new conversation
        </button>
      )}
    </section>
  );
}

function Progress({ status, onStop }: { status: string; onStop: () => void }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className="progress">
      <span className="led" />
      <span role="status">{status}</span>
      <span className="time">{seconds} s</span>
      <button className="quiet" onClick={onStop}>
        Stop
      </button>
    </div>
  );
}

function ProposalCard({
  proposal,
  onOpen,
  onIdea,
}: {
  proposal: Proposal;
  onOpen: (view: 'patch' | 'simulate') => void;
  onIdea: (idea: string) => void;
}) {
  const { title, summary, labels, limits, ideas } = proposal;
  return (
    <article className="proposal">
      <h3>{title}</h3>
      <p>{summary}</p>
      {labels.length > 0 && (
        <dl>
          {labels.map(({ register, short, text }) => (
            <div key={register}>
              <dt className="register">{register}</dt>
              <dd>{text || short}</dd>
            </div>
          ))}
        </dl>
      )}
      {limits.length > 0 && (
        <>
          <h4>Good to know</h4>
          <ul>
            {limits.map((limit) => (
              <li key={limit}>{limit}</li>
            ))}
          </ul>
        </>
      )}
      <div className="sheet-actions">
        <button className="primary" onClick={() => onOpen('simulate')}>
          Try it
        </button>
        <button onClick={() => onOpen('patch')}>Show the patch</button>
      </div>
      {ideas.length > 0 && (
        <>
          <h4>Where it could go next</h4>
          <ul className="choices">
            {ideas.map((idea) => (
              <li key={idea}>
                <button onClick={() => onIdea(idea)}>{idea}</button>
              </li>
            ))}
          </ul>
        </>
      )}
    </article>
  );
}

function KeyForm() {
  const model = useStore((s) => s.model);
  const [key, setKey] = useState('');
  return (
    <form
      className="key-form"
      onSubmit={(event) => {
        event.preventDefault();
        update({ model: { ...model, apiKey: key.trim() } });
      }}
    >
      <h2>Connect the assistant</h2>
      <p>
        It runs on DeepSeek with your own key, which you create on{' '}
        <a href="https://platform.deepseek.com/api_keys" target="_blank" rel="noreferrer">
          platform.deepseek.com
        </a>
        . The key stays in this browser and is only sent to DeepSeek. Building and simulating
        patches works without it.
      </p>
      <div className="row">
        <input
          type="password"
          aria-label="DeepSeek API key"
          placeholder="sk-…"
          autoComplete="off"
          value={key}
          onChange={(event) => setKey(event.target.value)}
        />
        <button className="primary" disabled={!key.trim()}>
          Connect
        </button>
      </div>
    </form>
  );
}
