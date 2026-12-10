import { useState } from "react";

import {
  CHAIN_MIN_TACTICS,
  INVESTIGATE_SCORE,
  ISOLATE_SCORE,
  MAX_HOSTS,
  RISK_POINTS,
  TACTIC_COUNT,
} from "@/lib/hunter/constants";
import type { FileName } from "@/lib/hunter/session";
import type { ConsoleSession } from "@/lib/hunter/cpp-session";

type Slot = "events" | "rules" | "whitelist";

export function FilesPanel({ session, onChange }: { session: ConsoleSession; onChange: () => void }) {
  const [slot, setSlot] = useState<Slot>("events");
  const names: Record<Slot, FileName> = {
    events: session.eventsFileName,
    rules: "rules.txt",
    whitelist: "whitelist.txt",
  };
  const current = names[slot];
  const slots: Slot[] = ["events", "rules", "whitelist"];

  return (
    <aside className="flex min-h-full flex-col gap-3 border-border bg-card p-3 text-xs lg:border-r">
      <h2 className="text-sm font-bold text-primary">Files</h2>
      <ul className="flex flex-col gap-1">
        {slots.map((item) => (
          <li key={item}>
            <button
              type="button"
              onClick={() => setSlot(item)}
              aria-pressed={slot === item}
              className={
                slot === item
                  ? "w-full rounded-sm bg-secondary px-2 py-1 text-left text-primary"
                  : "w-full rounded-sm px-2 py-1 text-left text-foreground hover:bg-secondary"
              }
            >
              {slot === item ? "> " : "  "}
              {names[item]}
            </button>
          </li>
        ))}
      </ul>

      <label htmlFor="file-editor" className="text-muted-foreground">
        {current} (editable)
      </label>
      <textarea
        id="file-editor"
        value={session.files[current]}
        onChange={(event) => {
          session.files[current] = event.target.value;
          onChange();
        }}
        spellCheck={false}
        wrap="off"
        className="h-56 min-h-32 w-full resize-y rounded-sm border border-input bg-background p-2 leading-5 text-foreground outline-hidden focus:border-primary lg:flex-1"
      />
      <p className="text-muted-foreground">
        Edits take effect the next time you load the file (option 1 or 2).
      </p>

      <button
        type="button"
        onClick={() => {
          session.useBadEvents = !session.useBadEvents;
          setSlot("events");
          onChange();
        }}
        className="rounded-sm border border-primary px-2 py-1.5 text-primary hover:bg-primary hover:text-primary-foreground"
      >
        {session.useBadEvents ? "Use events.csv" : "Use events_bad.csv"}
      </button>

      <label className="flex cursor-pointer items-center gap-2 text-foreground">
        <input
          type="checkbox"
          checked={session.simulateMissing}
          onChange={(event) => {
            session.simulateMissing = event.target.checked;
            onChange();
          }}
          className="size-4 accent-primary"
        />
        Simulate missing file
      </label>

      <div className="border-t border-border pt-3 text-muted-foreground">
        <div className="mb-1 text-foreground">constants.hpp</div>
        <div>MAX_HOSTS = {MAX_HOSTS}</div>
        <div>TACTIC_COUNT = {TACTIC_COUNT}</div>
        <div>CHAIN_MIN_TACTICS = {CHAIN_MIN_TACTICS}</div>
        <div>ISOLATE_SCORE = {ISOLATE_SCORE}</div>
        <div>INVESTIGATE_SCORE = {INVESTIGATE_SCORE}</div>
        <div>RISK_POINTS = {RISK_POINTS.join(", ")}</div>
      </div>
    </aside>
  );
}
