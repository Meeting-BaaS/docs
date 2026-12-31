import { Suspense } from 'react';
import { CurrentHome } from '@/components/formats/current-home';
import { DockHome } from '@/components/formats/dock-home';
import { HandbookHome } from '@/components/formats/handbook-home';
import { WorkbenchHome } from '@/components/formats/workbench-home';

// Each on its own, so one that arrives late does not disturb the others.
export default function DocsHome() {
  return (
    <>
      <Suspense>
        <CurrentHome />
      </Suspense>
      <Suspense>
        <DockHome />
      </Suspense>
      <Suspense>
        <WorkbenchHome />
      </Suspense>
      <Suspense>
        <HandbookHome />
      </Suspense>
    </>
  );
}
