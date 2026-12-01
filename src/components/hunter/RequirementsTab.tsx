import { REQUIREMENTS } from "@/lib/hunter/requirements";

export function RequirementsTab({ done }: { done: readonly number[] }) {
  return (
    <div className="h-full overflow-auto p-4 text-sm">
      <p className="mb-4 text-muted-foreground">
        {done.length} / {REQUIREMENTS.length} demonstrated. Each requirement is ticked when you use
        the matching feature in the console.
      </p>
      <ul className="flex flex-col gap-2">
        {REQUIREMENTS.map((item) => {
          const ticked = done.includes(item.id);
          return (
            <li
              key={item.id}
              className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-3 rounded-md border border-border bg-card px-3 py-2"
            >
              <span className={ticked ? "font-bold text-primary" : "text-muted-foreground"}>
                {ticked ? "[x]" : "[ ]"} R{item.id}
              </span>
              <span className="min-w-0">
                <span className={ticked ? "text-foreground" : "text-muted-foreground"}>
                  {item.title}
                </span>
                <span className="ml-2 text-xs text-muted-foreground">({item.how})</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
