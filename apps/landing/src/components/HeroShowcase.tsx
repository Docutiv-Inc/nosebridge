import { BatteryMediumIcon, Code2Icon, PlusIcon, VideoIcon, GlassesIcon } from 'lucide-react';
import { type ReactNode, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';

type Tab = 'display' | 'camera' | 'simulated';

interface Props {
  labels: {
    display: string;
    camera: string;
    simulated: string;
    onGlasses: string;
    taps: string;
    tap: string;
    tryIt: string;
    live: string;
    streaming: string;
    simulatedDevice: string;
    simulatedTag: string;
  };
  files: Record<Tab, string>;
  log: { call: string; result: string }[];
  /** Highlighted code for each tab, rendered by Astro and passed in as named slots. */
  display?: ReactNode;
  camera?: ReactNode;
  simulated?: ReactNode;
}

/**
 * The hero's code window and, next to it, what that code does on the glasses.
 * The display tab's counter is live: the button works like the JSX says.
 */
export default function HeroShowcase({ labels, files, log, display, camera, simulated }: Props) {
  const [tab, setTab] = useState<Tab>('display');
  const code: Record<Tab, ReactNode> = { display, camera, simulated };
  const tabs = [
    { value: 'display', label: labels.display, Icon: Code2Icon },
    { value: 'camera', label: labels.camera, Icon: VideoIcon },
    { value: 'simulated', label: labels.simulated, Icon: GlassesIcon },
  ] as const;

  return (
    <div className="relative">
      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)} className="gap-0">
        <div className="overflow-hidden rounded-xl border bg-card shadow-2xl shadow-black/[0.06] dark:shadow-black/50">
          <div className="flex h-12 items-center justify-between gap-2 border-b px-2">
            <TabsList variant="line" className="h-full">
              {tabs.map(({ value, label, Icon }) => (
                <TabsTrigger key={value} value={value} className="px-2.5 text-[13px]">
                  <Icon className="size-3.5" />
                  {label}
                </TabsTrigger>
              ))}
            </TabsList>
            <span className="hidden truncate pr-2 font-mono text-xs text-muted-foreground sm:block">
              {files[tab]}
            </span>
          </div>
          {tabs.map(({ value }) => (
            <TabsContent
              key={value}
              value={value}
              className="h-[23rem] overflow-auto bg-code p-4 data-[state=active]:animate-in data-[state=active]:fade-in-0 data-[state=active]:duration-300 sm:h-[25rem]"
            >
              {code[value]}
            </TabsContent>
          ))}
        </div>
      </Tabs>

      <div className="relative mx-auto mt-4 w-full max-w-[19rem] lg:absolute lg:right-auto lg:-bottom-12 lg:-left-14 lg:mt-0 lg:w-[18rem]">
        <GlassesPanel tab={tab} labels={labels} log={log} />
      </div>
    </div>
  );
}

function GlassesPanel({ tab, labels, log }: Pick<Props, 'labels' | 'log'> & { tab: Tab }) {
  return (
    // Always dark: it stands for light projected over the world, not for the page.
    <div className="rounded-2xl bg-neutral-950 p-3 text-neutral-50 shadow-2xl ring-1 shadow-black/30 ring-white/10">
      <div className="mb-2 flex items-center justify-between px-1">
        <span className="text-[11px] font-medium tracking-wide text-neutral-400 uppercase">
          {labels.onGlasses}
        </span>
        <span className="flex gap-1" aria-hidden="true">
          <span className="size-1.5 rounded-full bg-neutral-700" />
          <span className="size-1.5 rounded-full bg-neutral-700" />
        </span>
      </div>
      <div className="relative h-40 overflow-hidden rounded-xl bg-gradient-to-br from-neutral-800 via-neutral-900 to-neutral-950">
        {/* The world behind the lens: two soft shapes drifting slowly. */}
        <div
          aria-hidden="true"
          className="animate-drift absolute -top-10 -left-6 size-36 rounded-full bg-neutral-500/25 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="animate-drift absolute -right-8 -bottom-12 size-40 rounded-full bg-neutral-300/10 blur-2xl [animation-delay:-9s]"
        />
        <div key={tab} className="relative h-full animate-in fade-in-0 zoom-in-[0.98] duration-300">
          {tab === 'display' && <CounterPreview labels={labels} />}
          {tab === 'camera' && <CameraPreview labels={labels} />}
          {tab === 'simulated' && <SimulatedPreview labels={labels} log={log} />}
        </div>
      </div>
    </div>
  );
}

function CounterPreview({ labels }: Pick<Props, 'labels'>) {
  const [count, setCount] = useState(0);
  return (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="flex flex-col gap-3">
        <p className="text-2xl font-semibold tracking-tight" aria-live="polite">
          <span key={count} className="inline-block tabular-nums animate-in fade-in-0 slide-in-from-bottom-1 duration-200">
            {count}
          </span>{' '}
          {labels.taps}
        </p>
        <button
          type="button"
          onClick={() => setCount((c) => c + 1)}
          className="inline-flex h-9 w-fit items-center gap-1.5 rounded-full bg-white/10 px-4 text-sm font-medium ring-1 ring-white/10 backdrop-blur transition hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:outline-none active:scale-95"
        >
          <PlusIcon className="size-4" />
          {labels.tap}
        </button>
      </div>
      <p className="text-[11px] text-neutral-400">{labels.tryIt}</p>
    </div>
  );
}

function CameraPreview({ labels }: Pick<Props, 'labels'>) {
  const corner = 'absolute size-4 border-white/70';
  return (
    <div className="relative h-full">
      <span className={cn(corner, 'top-3 left-3 rounded-tl-md border-t-2 border-l-2')} />
      <span className={cn(corner, 'top-3 right-3 rounded-tr-md border-t-2 border-r-2')} />
      <span className={cn(corner, 'bottom-3 left-3 rounded-bl-md border-b-2 border-l-2')} />
      <span className={cn(corner, 'right-3 bottom-3 rounded-br-md border-r-2 border-b-2')} />
      <span className="absolute top-4 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-black/40 px-2 py-0.5 text-[10px] font-semibold tracking-wider uppercase backdrop-blur">
        <span className="animate-live size-1.5 rounded-full bg-white" />
        {labels.live}
      </span>
      <span className="absolute bottom-4 left-1/2 -translate-x-1/2 font-mono text-[11px] text-neutral-300">
        {labels.streaming}
      </span>
    </div>
  );
}

function SimulatedPreview({ labels, log }: Pick<Props, 'labels' | 'log'>) {
  return (
    <div className="flex h-full flex-col gap-2 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-xs font-medium">{labels.simulatedDevice}</span>
        <span className="flex items-center gap-1.5">
          <BatteryMediumIcon className="size-3.5 text-neutral-400" />
          <Badge variant="outline" className="border-white/15 px-1.5 text-[10px] text-neutral-300">
            {labels.simulatedTag}
          </Badge>
        </span>
      </div>
      <ol className="flex flex-col gap-1 font-mono text-[10.5px] leading-snug">
        {log.map((line, i) => (
          <li
            key={line.call}
            className="flex justify-between gap-2 animate-in fade-in-0 slide-in-from-left-1 fill-mode-both duration-300"
            style={{ animationDelay: `${120 + i * 140}ms` }}
          >
            <span className="truncate text-neutral-300">{line.call}</span>
            <span className="shrink-0 text-neutral-500">→ {line.result}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
