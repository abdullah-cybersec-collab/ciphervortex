import { useEffect, useRef, useState } from "react";

import type { ConsoleLine, HeatmapView, LineKind } from "@/lib/hunter/session";
import type { ConsoleSession } from "@/lib/hunter/cpp-session";

const LINE_CLASS: Record<LineKind, string> = {
  out: "text-foreground",
  input: "text-primary",
  error: "text-destructive",
  ok: "text-primary",
  dim: "text-muted-foreground",
  safe: "text-warning",
  title: "text-primary font-bold",
  critical: "text-critical font-bold",
  high: "text-destructive",
  medium: "text-warning",
  low: "text-info",
  heatmap: "",
};

function HeatmapGrid({ heat }: { heat: HeatmapView }) {
  return (
    <div className="my-2 inline-block rounded-md border border-border bg-card p-3">
      <div className="mb-2 text-xs text-muted-foreground">
        Coloured heatmap (darker = more alerts)
      </div>
      <table className="border-separate border-spacing-1 text-xs">
        <thead>
          <tr>
            <th className="pr-3 text-left font-normal text-muted-foreground">Tactic</th>
            {heat.hosts.map((host) => (
              <th key={host} className="px-2 font-normal whitespace-nowrap text-muted-foreground">
                {host}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {heat.tactics.map((tactic, t) => (
            <tr key={tactic}>
              <td className="pr-3 text-foreground">{tactic}</td>
              {heat.hosts.map((host, h) => {
                const count = heat.cells[t]?.[h] ?? 0;
                const strength = heat.max > 0 ? Math.round((count / heat.max) * 100) : 0;
                return (
                  <td
                    key={host}
                    title={`${tactic} / ${host}: ${count}`}
                    className={
                      count === 0
                        ? "h-7 w-20 rounded-sm border border-border text-center text-muted-foreground"
                        : strength > 50
                          ? "h-7 w-20 rounded-sm text-center font-bold text-foreground"
                          : "h-7 w-20 rounded-sm text-center font-bold text-background"
                    }
                    style={
                      count === 0
                        ? undefined
                        : {
                            backgroundColor: `color-mix(in oklab, var(--heat-high) ${strength}%, var(--heat-low))`,
                          }
                    }
                  >
                    {count}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Line({ line }: { line: ConsoleLine }) {
  if (line.heat !== null) return <HeatmapGrid heat={line.heat} />;
  return <div className={`min-h-5 whitespace-pre ${LINE_CLASS[line.kind]}`}>{line.text}</div>;
}

export function ConsoleView({
  session,
  onSubmit,
  onRestart,
}: {
  session: ConsoleSession;
  onSubmit: (text: string) => void;
  onRestart: () => void;
}) {
  const [value, setValue] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const lastId = session.lines.at(-1)?.id ?? 0;

  useEffect(() => {
    const box = scrollRef.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [lastId]);

  return (
    <div
      ref={scrollRef}
      data-testid="console"
      onClick={() => inputRef.current?.focus()}
      className="h-full cursor-text overflow-auto bg-background p-4 text-sm leading-5"
    >
      {session.lines.map((line) => (
        <Line key={line.id} line={line} />
      ))}
      {session.exited ? (
        <div className="mt-3 flex items-center gap-3">
          <span className="text-muted-foreground">Program ended.</span>
          <button
            type="button"
            onClick={onRestart}
            className="rounded-sm border border-primary px-3 py-1 text-primary hover:bg-primary hover:text-primary-foreground"
          >
            Restart
          </button>
        </div>
      ) : (
        <form
          className="mt-1 flex items-center"
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit(value);
            setValue("");
          }}
        >
          <label htmlFor="console-input" className="shrink-0 whitespace-pre text-foreground">
            {session.prompt}
          </label>
          <input
            id="console-input"
            ref={inputRef}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            autoFocus
            className="min-w-0 flex-1 bg-transparent text-primary caret-primary outline-hidden"
          />
        </form>
      )}
    </div>
  );
}
