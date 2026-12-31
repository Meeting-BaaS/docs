import { docs } from '@/.source/server';
import type { InferMetaType, InferPageType } from 'fumadocs-core/source';
import { loader } from 'fumadocs-core/source';
import { lucideIconsPlugin } from 'fumadocs-core/source/lucide-icons';
import { createOpenAPI } from 'fumadocs-openapi/server';
import { createAPIPage } from 'fumadocs-openapi/ui';
import {
  renderOperationLayout,
  renderWebhookLayout,
} from '@/components/openapi/layouts';
import { codeThemes } from './code-theme';
import { methodNames } from './method-names';

export const source = loader({
  baseUrl: '/',
  source: docs.toFumadocsSource(),
  plugins: [lucideIconsPlugin(), methodNames()],
});

const openapiServer = createOpenAPI({
  proxyUrl: 'https://proxy.meetingbaas.com/api/',
  input: [
    './openapi.json',
    './openapi-v2.json',
    './speaking-bots-openapi.json',
  ],
});

export const openapi = {
  server: openapiServer,
  createProxy: openapiServer.createProxy,
  APIPage: createAPIPage(openapiServer, {
    shikiOptions: { themes: codeThemes },
    content: { renderOperationLayout, renderWebhookLayout },
  }),
};

export type Page = InferPageType<typeof source>;
export type Meta = InferMetaType<typeof source>;
