import { CheckIcon, LanguagesIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface Props {
  label: string;
  current: string;
  options: { locale: string; label: string; href: string }[];
}

/** Links to this page in the other languages. Hidden while the site has one. */
export default function LanguageSwitcher({ label, current, options }: Props) {
  if (options.length < 2) return null;
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={label}>
          <LanguagesIcon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>{label}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {options.map((o) => (
          <DropdownMenuItem key={o.locale} asChild>
            <a href={o.href} hrefLang={o.locale} lang={o.locale}>
              {o.label}
              {o.locale === current && <CheckIcon className="ml-auto" />}
            </a>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
