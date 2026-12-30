'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';

const ASK = 'docs:ask-ai';

const AISearch = dynamic(() => import('@/components/fumadocs/ai/search'), {
  ssr: false,
});

/** Opens the AI panel from anywhere, with a question already typed if there is one. */
export function askAI(question = '') {
  window.dispatchEvent(new CustomEvent(ASK, { detail: question }));
}

/** Holds the AI panel. Loads it the first time it is needed. */
export function AskAIHost() {
  const [open, setOpen] = useState<boolean>();
  const [question, setQuestion] = useState('');

  useEffect(() => {
    const show = (event: Event) => {
      setQuestion((event as CustomEvent<string>).detail);
      setOpen(true);
    };
    window.addEventListener(ASK, show);
    return () => window.removeEventListener(ASK, show);
  }, []);

  if (open === undefined) return null;
  return (
    <AISearch
      open={open}
      onOpenChange={setOpen}
      question={question}
      onAsked={() => setQuestion('')}
    />
  );
}
