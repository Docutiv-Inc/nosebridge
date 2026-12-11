import CopyButton from '@/components/CopyButton';

interface Props {
  command: string;
  label: string;
  copyLabel: string;
  copiedLabel: string;
}

/** The hero's install line: a shell prompt with a copy button. */
export default function InstallCommand({ command, label, copyLabel, copiedLabel }: Props) {
  return (
    <div className="flex h-11 w-full max-w-xl items-center gap-3 rounded-lg border bg-code pr-1.5 pl-4 font-mono text-[13px] shadow-xs">
      <span className="text-muted-foreground select-none" aria-hidden="true">
        $
      </span>
      <code className="min-w-0 flex-1 truncate">
        <span className="sr-only">{label}: </span>
        {command}
      </code>
      <CopyButton text={command} label={copyLabel} copiedLabel={copiedLabel} />
    </div>
  );
}
