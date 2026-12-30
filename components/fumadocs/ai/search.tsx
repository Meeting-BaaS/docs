'use client';
import Link from 'fumadocs-core/link';
import { useEffectEvent } from 'fumadocs-core/utils/use-effect-event';
import defaultMdxComponents from 'fumadocs-ui/mdx';
import { ArrowUp, RefreshCw, Square, X } from 'lucide-react';
import {
  type FormEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react';
import { CodeFigure } from '@/components/article/code-figure';
import {
  AIProvider,
  type MessageRecord,
  useAI,
  useAIMessages,
} from './context';
import type { Processor } from './markdown-processor';

interface AISearchProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Asked as soon as the panel is ready. */
  question?: string;
  /** Called once `question` has been sent. */
  onAsked?: () => void;
}

/** Answers from these docs (app/api/chat). The conversation outlives the panel. */
export default function AISearch(props: AISearchProps) {
  return (
    <AIProvider type="ai-sdk" loadEngine={props.open}>
      <Panel {...props} />
    </AIProvider>
  );
}

function Panel({ open, onOpenChange, question, onAsked }: AISearchProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { engine, loading, onSubmit, regenerateLast, clearMessages } = useAI();
  const messages = useAIMessages();

  useEffect(() => {
    if (!open) dialog.current?.close();
    else if (!dialog.current?.open) dialog.current?.showModal();
  }, [open]);

  const ask = useEffectEvent((text: string) => {
    onSubmit(text);
    onAsked?.();
  });

  useEffect(() => {
    if (open && engine && question) ask(question);
  }, [open, engine, question]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="ask-title"
      className="ask tone-flood"
      onClose={() => onOpenChange(false)}
      onClick={(event) => {
        if (event.target === dialog.current) onOpenChange(false);
      }}
    >
      <header className="ask-head">
        <h2 id="ask-title">Ask Bass</h2>
        <div className="flex">
          {messages.length > 0 && !loading && (
            <>
              <button
                type="button"
                className="round-button"
                onClick={regenerateLast}
              >
                <RefreshCw aria-hidden="true" className="size-4" />
                Retry
              </button>
              <button
                type="button"
                className="round-button"
                onClick={clearMessages}
              >
                Clear
              </button>
            </>
          )}
          <button
            type="button"
            aria-label="Close"
            className="round-button"
            onClick={() => onOpenChange(false)}
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>
      </header>
      {messages.length > 0 && <Answers messages={messages} />}
      <Question open={open} />
      <p className="ask-note">
        Answers come from these docs. AI can be wrong, so check the pages it
        cites.
      </p>
    </dialog>
  );
}

function Question({ open }: { open: boolean }) {
  const input = useRef<HTMLTextAreaElement>(null);
  const { loading, onSubmit, abortAnswer } = useAI();
  const [text, setText] = useState('');

  useEffect(() => {
    if (open && !loading) input.current?.focus();
  }, [open, loading]);

  const send = (event?: FormEvent) => {
    event?.preventDefault();
    if (loading || !text.trim()) return;
    onSubmit(text.trim());
    setText('');
  };

  return (
    <form onSubmit={send}>
      <textarea
        ref={input}
        rows={1}
        aria-label="Your question"
        placeholder={loading ? 'Answering…' : 'How do I get a transcript?'}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (
            event.key !== 'Enter' ||
            event.shiftKey ||
            event.nativeEvent.isComposing
          )
            return;
          event.preventDefault();
          send();
        }}
      />
      {loading ? (
        <button type="button" className="round-button" onClick={abortAnswer}>
          <Square aria-hidden="true" className="size-4" />
          Stop
        </button>
      ) : (
        <button
          type="submit"
          aria-label="Ask"
          className="round-button"
          disabled={!text.trim()}
        >
          <ArrowUp aria-hidden="true" className="size-5" />
        </button>
      )}
    </form>
  );
}

function Answers({ messages }: { messages: MessageRecord[] }) {
  const list = useRef<HTMLDivElement>(null);

  // Follows the answer as it is written, unless the reader scrolled back up.
  useEffect(() => {
    const element = list.current;
    if (!element) return;
    let following = true;
    const onScroll = () => {
      following =
        element.scrollHeight - element.scrollTop - element.clientHeight < 60;
    };
    const watch = new MutationObserver(() => {
      if (following) element.scrollTop = element.scrollHeight;
    });
    element.scrollTop = element.scrollHeight;
    element.addEventListener('scroll', onScroll);
    watch.observe(element, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    return () => {
      element.removeEventListener('scroll', onScroll);
      watch.disconnect();
    };
  }, []);

  return (
    <div ref={list} className="ask-answers" aria-live="polite">
      {messages.map((message, index) => (
        <div key={index} data-role={message.role}>
          {message.role === 'user' ? (
            message.content
          ) : (
            <div className="prose-article">
              <Markdown text={message.content} />
            </div>
          )}
          {message.references && message.references.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1">
              {message.references.map((reference) => (
                <li key={reference.url}>
                  <Link
                    href={reference.url}
                    className="underline underline-offset-4"
                  >
                    {reference.title}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
}

let processor: Processor | undefined;
const rendered = new Map<string, ReactNode>();

function Markdown({ text }: { text: string }) {
  const [content, setContent] = useState<ReactNode>(rendered.get(text));

  useEffect(() => {
    let current = true;
    void (async () => {
      const { createProcessor } = await import('./markdown-processor');
      processor ??= createProcessor();
      const result =
        rendered.get(text) ??
        (await processor
          .process(text, {
            ...defaultMdxComponents,
            pre: CodeFigure,
            img: undefined, // use JSX
          })
          .catch(() => text));
      rendered.set(text, result);
      if (current) setContent(result);
    })();
    return () => {
      current = false;
    };
  }, [text]);

  return content ?? text;
}
