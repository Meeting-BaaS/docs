import {
  Children,
  Fragment,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from 'react';
import { TabList, TabPanel } from './tab-list';

interface TabProps {
  value?: string;
  title?: string;
  children?: ReactNode;
}

interface TabsProps {
  /** Tab names. Left out, they come from the tabs themselves. */
  items?: string[];
  groupId?: string;
  persist?: boolean;
  children: ReactNode;
}

/** The tabs themselves. Code fences marked `tab="…"` arrive inside a fragment. */
function collect(children: ReactNode): ReactElement<TabProps>[] {
  return Children.toArray(children).flatMap((child) => {
    if (!isValidElement<TabProps>(child)) return [];
    return child.type === Fragment ? collect(child.props.children) : [child];
  });
}

export function Tabs({ items, groupId, persist, children }: TabsProps) {
  const tabs = collect(children);
  const names = tabs.map(
    ({ props }, index) =>
      props.title ?? props.value ?? items?.[index] ?? `${index + 1}`,
  );

  return (
    <TabList items={names} groupId={groupId} persist={persist}>
      {tabs.map((tab, index) => (
        <TabPanel key={names[index]} value={names[index]}>
          {tab.props.children}
        </TabPanel>
      ))}
    </TabList>
  );
}

/** Only carries its props; `Tabs` draws it. */
export function Tab({ children }: TabProps) {
  return <>{children}</>;
}

/** Neighbouring code fences marked `tab="…"`. Their list of names is redundant. */
export function CodeTabs({ children }: { children: ReactNode }) {
  return <Tabs>{collect(children).filter((tab) => tab.props.value)}</Tabs>;
}
