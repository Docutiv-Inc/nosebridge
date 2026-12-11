import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';

interface Props {
  items: { q: string; a: string }[];
}

/** The FAQ: numbered rows under a solid top rule. */
export default function Faq({ items }: Props) {
  return (
    <Accordion type="single" collapsible className="w-full border-t border-foreground">
      {items.map((item, i) => (
        <AccordionItem key={item.q} value={`item-${i}`} className="border-line last:border-b">
          <AccordionTrigger className="items-center gap-4 py-6 text-left text-lg font-semibold tracking-tight hover:no-underline sm:text-xl [&[data-state=open]>.faq-n]:text-coral">
            <span className="faq-n w-7 shrink-0 font-mono text-xs font-medium text-muted-foreground transition-colors">
              {String(i + 1).padStart(2, '0')}
            </span>
            <span className="flex-1">{item.q}</span>
          </AccordionTrigger>
          <AccordionContent className="pr-8 pl-11 text-[15px] leading-relaxed text-muted-foreground">
            {item.a}
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
