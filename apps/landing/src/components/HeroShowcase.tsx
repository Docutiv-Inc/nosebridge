import { Code2Icon, GlassesIcon, PlusIcon, VideoIcon } from 'lucide-react';
import { type ReactNode, useState } from 'react';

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
  notes: { bridge: string; tapIt: string };
  files: Record<Tab, string>;
  status: string[];
  /** Highlighted code for each tab, rendered by Astro and passed in as named slots. */
  display?: ReactNode;
  camera?: ReactNode;
  simulated?: ReactNode;
}

/**
 * The hero's code window and, next to it, a pair of glasses showing what that
 * code does. The display tab's counter is live: the button works like the
 * JSX says.
 */
export default function HeroShowcase(props: Props) {
  const { labels, notes, files, status, display, camera, simulated } = props;
  const [tab, setTab] = useState<Tab>('display');
  const code: Record<Tab, ReactNode> = { display, camera, simulated };
  const tabs = [
    { value: 'display', label: labels.display, Icon: Code2Icon },
    { value: 'camera', label: labels.camera, Icon: VideoIcon },
    { value: 'simulated', label: labels.simulated, Icon: GlassesIcon },
  ] as const;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:gap-14">
      <Tabs
        value={tab}
        onValueChange={(v) => setTab(v as Tab)}
        className="order-2 min-w-0 gap-0 lg:order-1"
      >
        <div className="overflow-hidden rounded-2xl border bg-card shadow-[0_30px_80px_-30px] shadow-black/25 dark:shadow-black/70">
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
              className="h-[22rem] overflow-auto bg-code p-4 data-[state=active]:animate-in data-[state=active]:fade-in-0 data-[state=active]:duration-300 sm:h-[24rem]"
            >
              {code[value]}
            </TabsContent>
          ))}
        </div>
      </Tabs>

      <div className="order-1 min-w-0 lg:order-2">
        <Glasses tab={tab} labels={labels} notes={notes} status={status} />
      </div>
    </div>
  );
}

// The drawing's box. The right lens holds the display (Meta Ray-Ban Display
// glasses have one, on the right).
const VIEW = { w: 640, h: 250 };
const LEFT_LENS =
  'M48 52 Q46 38 62 38 L272 38 Q290 38 288 56 L280 150 Q274 208 218 208 L110 208 Q58 208 52 156 Z';
const RIGHT_LENS =
  'M592 52 Q594 38 578 38 L368 38 Q350 38 352 56 L360 150 Q366 208 422 208 L530 208 Q582 208 588 156 Z';

function Glasses({
  tab,
  labels,
  notes,
  status,
}: Pick<Props, 'labels' | 'notes' | 'status'> & { tab: Tab }) {
  return (
    <figure className="relative mx-auto w-full max-w-[38rem] pt-16 pb-14 @container">
      {/* Margin note: the product's namesake. */}
      <div
        aria-hidden="true"
        className="absolute top-0 left-1/2 flex -translate-x-[15%] items-start gap-1 text-coral"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 60 60"
          className="ink-now mt-4 h-12 w-12 -scale-x-100"
          style={{ ['--ink-delay' as string]: '900ms' }}
        >
          <path pathLength={1} strokeWidth={2.5} d="M8 6 C 30 4, 46 18, 40 50" />
          <path pathLength={1} strokeWidth={2.5} d="M32 42 L40 52 L47 41" />
        </svg>
        <span className="font-hand text-2xl leading-none whitespace-nowrap animate-enter [--enter-delay:700ms]">
          {notes.bridge}
        </span>
      </div>

      <div className="relative" style={{ aspectRatio: `${VIEW.w} / ${VIEW.h}` }}>
        <svg
          viewBox={`0 0 ${VIEW.w} ${VIEW.h}`}
          className="absolute inset-0 size-full text-brand"
          role="img"
          aria-label={labels.onGlasses}
        >
          <defs>
            <linearGradient id="nb-lens" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#2b2b2b" />
              <stop offset="1" stopColor="#0d0d0d" />
            </linearGradient>
            <linearGradient id="nb-sheen" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#fff" stopOpacity="0" />
              <stop offset="0.5" stopColor="#fff" stopOpacity="0.09" />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
            <clipPath id="nb-lenses">
              <path d={LEFT_LENS} />
              <path d={RIGHT_LENS} />
            </clipPath>
          </defs>
          {/* Lenses, then a soft sheen across both. */}
          <path d={LEFT_LENS} fill="url(#nb-lens)" />
          <path d={RIGHT_LENS} fill="url(#nb-lens)" />
          <g clipPath="url(#nb-lenses)">
            <polygon points="70,250 150,250 330,0 250,0" fill="url(#nb-sheen)" />
            <polygon points="400,250 450,250 630,0 580,0" fill="url(#nb-sheen)" />
          </g>
          {/* Frame. */}
          <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
            <path d={LEFT_LENS} strokeWidth={14} />
            <path d={RIGHT_LENS} strokeWidth={14} />
            <path d="M286 66 Q320 40 354 66" strokeWidth={13} />
            <path d="M46 50 L14 46" strokeWidth={12} />
            <path d="M594 50 L626 46" strokeWidth={12} />
          </g>
          {/* Camera on the left, capture LED on the right: it lights while streaming. */}
          <circle cx="74" cy="60" r="7" fill="#3a3a3a" stroke="#555" strokeWidth="2" />
          <circle cx="74" cy="60" r="2.5" fill="#777" />
          <circle
            cx="566"
            cy="58"
            r="4.5"
            className={cn(
              'transition-[fill,opacity] duration-500',
              tab === 'camera' ? 'animate-live fill-white' : 'fill-neutral-600',
            )}
          />
        </svg>

        {/* The world behind the left lens. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-[18%] left-[10%] h-[64%] w-[32%] overflow-hidden rounded-[18%]"
        >
          <div className="animate-drift absolute -top-1/4 -left-1/4 size-3/4 rounded-full bg-neutral-400/20 blur-2xl" />
        </div>

        {/* The display, in the right lens. Sized in container units so it scales with the drawing. */}
        <div className="absolute top-[21%] left-[58%] h-[56%] w-[32%] text-neutral-50">
          <div key={tab} className="size-full animate-in fade-in-0 zoom-in-[0.97] duration-300">
            {tab === 'display' && <CounterHud labels={labels} />}
            {tab === 'camera' && <CameraHud labels={labels} />}
            {tab === 'simulated' && <SimulatedHud labels={labels} status={status} />}
          </div>
        </div>
      </div>

      {tab === 'display' && (
        <div
          aria-hidden="true"
          className="absolute right-[6%] bottom-0 flex items-end gap-1 text-coral"
        >
          <span className="font-hand text-2xl leading-none whitespace-nowrap animate-enter [--enter-delay:500ms]">
            {notes.tapIt}
          </span>
          <svg
            aria-hidden="true"
            viewBox="0 0 50 50"
            className="ink-now mb-3 h-10 w-10"
            style={{ ['--ink-delay' as string]: '700ms' }}
          >
            <path pathLength={1} strokeWidth={2.5} d="M4 44 C 20 42, 34 30, 36 8" />
            <path pathLength={1} strokeWidth={2.5} d="M28 15 L36 6 L43 16" />
          </svg>
        </div>
      )}
    </figure>
  );
}

function CounterHud({ labels }: Pick<Props, 'labels'>) {
  const [count, setCount] = useState(0);
  return (
    <div className="flex size-full flex-col justify-center gap-[2.2cqw]">
      <p className="text-[4.6cqw] leading-none font-semibold tracking-tight" aria-live="polite">
        <span
          key={count}
          className="inline-block tabular-nums animate-in fade-in-0 slide-in-from-bottom-1 duration-200"
        >
          {count}
        </span>{' '}
        {labels.taps}
      </p>
      <button
        type="button"
        onClick={() => setCount((c) => c + 1)}
        className="inline-flex h-[6.4cqw] w-fit items-center gap-[1cqw] rounded-full bg-white/12 px-[3cqw] text-[2.5cqw] font-medium ring-1 ring-white/15 transition hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-highlight focus-visible:outline-none active:scale-95"
      >
        <PlusIcon className="size-[2.8cqw]" />
        {labels.tap}
      </button>
      <span className="sr-only">{labels.tryIt}</span>
    </div>
  );
}

function CameraHud({ labels }: Pick<Props, 'labels'>) {
  const corner = 'absolute size-[3cqw] border-white/80';
  return (
    <div className="relative size-full">
      <span className={cn(corner, 'top-0 left-0 rounded-tl-sm border-t-2 border-l-2')} />
      <span className={cn(corner, 'top-0 right-0 rounded-tr-sm border-t-2 border-r-2')} />
      <span className={cn(corner, 'bottom-0 left-0 rounded-bl-sm border-b-2 border-l-2')} />
      <span className={cn(corner, 'right-0 bottom-0 rounded-br-sm border-r-2 border-b-2')} />
      <span className="absolute top-[18%] left-1/2 inline-flex -translate-x-1/2 items-center gap-[0.8cqw] rounded-full bg-coral px-[1.4cqw] py-[0.3cqw] text-[1.8cqw] font-bold tracking-wider text-white uppercase">
        <span className="animate-live size-[1cqw] rounded-full bg-white" />
        {labels.live}
      </span>
      <span className="absolute bottom-[14%] left-1/2 -translate-x-1/2 font-mono text-[1.9cqw] whitespace-nowrap text-neutral-300">
        {labels.streaming}
      </span>
    </div>
  );
}

function SimulatedHud({ labels, status }: Pick<Props, 'labels' | 'status'>) {
  return (
    <div className="flex size-full flex-col justify-center gap-[1.4cqw]">
      <span className="w-fit rounded-full border border-white/25 px-[1.2cqw] text-[1.7cqw] font-medium tracking-wide text-neutral-300 uppercase">
        {labels.simulatedTag}
      </span>
      <span className="truncate text-[2.6cqw] font-semibold">{labels.simulatedDevice}</span>
      <ul className="flex flex-col gap-[0.6cqw] font-mono text-[1.8cqw] text-neutral-300">
        {status.map((line, i) => (
          <li
            key={line}
            className="flex items-center gap-[1cqw] animate-in fade-in-0 slide-in-from-left-1 fill-mode-both duration-300"
            style={{ animationDelay: `${150 + i * 160}ms` }}
          >
            <span className="size-[1cqw] shrink-0 rounded-full bg-highlight" />
            {line}
          </li>
        ))}
      </ul>
    </div>
  );
}
