import type { LoaderPlugin } from 'fumadocs-core/source';
import { MethodName } from '@/components/shell/method-name';

/** Puts the HTTP verb after the name of every endpoint page in the contents. */
export function methodNames(): LoaderPlugin {
  return {
    name: 'method-names',
    transformPageTree: {
      file(node, path) {
        const file = path ? this.storage.read(path) : undefined;
        if (file?.format !== 'page') return node;
        const api = (
          file.data as { _openapi?: { method?: string; webhook?: boolean } }
        )._openapi;
        if (!api?.method) return node;
        return {
          ...node,
          name: (
            <>
              <span>{node.name}</span>
              <MethodName method={api.webhook ? 'hook' : api.method} />
            </>
          ),
        };
      },
    },
  };
}
