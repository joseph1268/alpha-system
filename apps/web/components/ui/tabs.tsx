'use client';
import * as T from '@radix-ui/react-tabs';
import { cn } from '@/lib/utils';

export const Tabs = T.Root;
export const TabsContent = T.Content;

export function TabsList({ className, ...props }: T.TabsListProps) {
  return (
    <T.List
      className={cn('flex w-full gap-1 overflow-x-auto border-b border-metal/70 [scrollbar-width:none]', className)}
      {...props}
    />
  );
}

export function TabsTrigger({ className, ...props }: T.TabsTriggerProps) {
  return (
    <T.Trigger
      className={cn(
        '-mb-px whitespace-nowrap border-b-2 border-transparent px-3 py-2.5 text-sm text-mist transition-colors hover:text-ice data-[state=active]:border-brand-light data-[state=active]:text-ice cursor-pointer',
        className,
      )}
      {...props}
    />
  );
}
