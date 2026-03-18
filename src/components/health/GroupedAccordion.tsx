import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface GroupedAccordionProps<T> {
  items: T[];
  groupBy: (item: T) => string;
  groupLabel?: (key: string, items: T[]) => string;
  groupOrder?: string[];
  renderItem: (item: T) => React.ReactNode;
  defaultOpen?: boolean;
}

export default function GroupedAccordion<T>({
  items,
  groupBy,
  groupLabel,
  groupOrder,
  renderItem,
  defaultOpen = true,
}: GroupedAccordionProps<T>) {
  const groups = new Map<string, T[]>();
  items.forEach((item) => {
    const key = groupBy(item);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(item);
  });

  let orderedKeys = [...groups.keys()];
  if (groupOrder) {
    orderedKeys = groupOrder.filter((k) => groups.has(k));
    const remaining = [...groups.keys()].filter((k) => !groupOrder.includes(k));
    orderedKeys = [...orderedKeys, ...remaining];
  }

  const [openGroups, setOpenGroups] = useState<Set<string>>(
    defaultOpen ? new Set(orderedKeys) : new Set()
  );

  const toggle = (key: string) => {
    setOpenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  return (
    <div className="space-y-3">
      {orderedKeys.map((key) => {
        const groupItems = groups.get(key)!;
        const isOpen = openGroups.has(key);
        const label = groupLabel ? groupLabel(key, groupItems) : key;

        return (
          <div key={key} className="rounded-lg border border-border overflow-hidden">
            <button
              onClick={() => toggle(key)}
              className="flex items-center justify-between w-full px-4 py-3 bg-muted/40 hover:bg-muted/60 transition-colors text-left"
            >
              <div className="flex items-center gap-2">
                <span className="font-semibold text-sm text-foreground">{label}</span>
                <span className="text-xs text-muted-foreground rounded-full bg-muted px-2 py-0.5">
                  {groupItems.length}
                </span>
              </div>
              <ChevronDown
                className={cn(
                  "h-4 w-4 text-muted-foreground transition-transform duration-200",
                  isOpen && "rotate-180"
                )}
              />
            </button>
            {isOpen && (
              <div className="divide-y divide-border">
                {groupItems.map((item, i) => (
                  <div key={i}>{renderItem(item)}</div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
