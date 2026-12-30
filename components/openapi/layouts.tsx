import type { ReactNode } from 'react';

interface OperationSlots {
  header: ReactNode;
  description: ReactNode;
  apiExample: ReactNode;
  apiPlayground: ReactNode;
  authSchemes: ReactNode;
  paremeters: ReactNode;
  body: ReactNode;
  responses: ReactNode;
  callbacks: ReactNode;
}

/** The call and its answer, on ink. Stays in view while the fields scroll. */
function Example({ children }: { children: ReactNode }) {
  return (
    <div className="endpoint-example">
      <div className="tone-ink">{children}</div>
    </div>
  );
}

/** One endpoint: what it takes on the left, the example beside it. */
export function renderOperationLayout(slots: OperationSlots) {
  return (
    <div className="endpoint">
      <div>
        {slots.header}
        {slots.description}
        {slots.apiPlayground}
      </div>
      <Example>{slots.apiExample}</Example>
      <div>
        {slots.authSchemes}
        {slots.paremeters}
        {slots.body}
        {slots.responses}
        {slots.callbacks}
      </div>
    </div>
  );
}

interface WebhookSlots {
  header: ReactNode;
  description: ReactNode;
  authSchemes: ReactNode;
  paremeters: ReactNode;
  body: ReactNode;
  requests: ReactNode;
  responses: ReactNode;
  callbacks: ReactNode;
}

/** One webhook, laid out like an endpoint. */
export function renderWebhookLayout(slots: WebhookSlots) {
  return (
    <div className="endpoint">
      <div>
        {slots.header}
        {slots.description}
      </div>
      <Example>{slots.requests}</Example>
      <div>
        {slots.authSchemes}
        {slots.paremeters}
        {slots.body}
        {slots.responses}
        {slots.callbacks}
      </div>
    </div>
  );
}
