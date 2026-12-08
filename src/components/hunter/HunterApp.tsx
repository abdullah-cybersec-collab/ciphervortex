import { useReducer, useState } from "react";

import { REQUIREMENTS } from "@/lib/hunter/requirements";
import { Session } from "@/lib/hunter/session";
import { AccountControls } from "@/components/account/AccountControls";

import { ConsoleView } from "./ConsoleView";
import { FilesPanel } from "./FilesPanel";
import { RequirementsTab } from "./RequirementsTab";
import { TestCasesTab } from "./TestCasesTab";

type Tab = "console" | "tests" | "requirements";

function saveFile(name: string, content: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: "text/plain" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function HunterApp() {
  const [session, setSession] = useState(() => new Session());
  const [, refresh] = useReducer((count: number) => count + 1, 0);
  const [tab, setTab] = useState<Tab>("console");

  const submit = (text: string) => {
    session.submit(text);
    const file = session.takeDownload();
    if (file) saveFile(file.name, file.content);
    refresh();
  };

  const restart = () => {
    const next = new Session();
    next.files = session.files;
    next.useBadEvents = session.useBadEvents;
    next.simulateMissing = session.simulateMissing;
    setSession(next);
  };

  const tabs: { id: Tab; label: string }[] = [
    { id: "console", label: "Console" },
    { id: "tests", label: "Test cases" },
    {
      id: "requirements",
      label: `Requirements R1-R10 (${session.requirements.length}/${REQUIREMENTS.length})`,
    },
  ];

  return (
    <main className="flex min-h-screen flex-col bg-background font-mono text-foreground lg:h-screen">
      <header className="hunter-enter flex items-center gap-3 border-b border-border bg-card px-4 py-2">
        <span className="flex shrink-0 gap-1.5" aria-hidden="true">
          <span className="size-3 rounded-full bg-destructive" />
          <span className="size-3 rounded-full bg-warning" />
          <span className="size-3 rounded-full bg-primary" />
        </span>
        <h1 className="min-w-0 truncate text-sm text-foreground">
          threat_hunter.exe - Endpoint Threat Hunter &amp; MITRE ATT&amp;CK Mapper
        </h1>
        <AccountControls />
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[19rem_minmax(0,1fr)]">
        <div className="order-2 min-h-0 lg:order-1 lg:overflow-auto">
          <FilesPanel session={session} onChange={refresh} />
        </div>

        <section className="order-1 flex min-h-0 min-w-0 flex-col lg:order-2">
          <div role="tablist" className="flex flex-wrap border-b border-border bg-card text-xs">
            {tabs.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                onClick={() => setTab(item.id)}
                className={
                  tab === item.id
                    ? "border-b-2 border-primary px-4 py-2 text-primary"
                    : "border-b-2 border-transparent px-4 py-2 text-muted-foreground hover:text-foreground"
                }
              >
                {item.label}
              </button>
            ))}
          </div>

          <div key={tab} className="hunter-enter h-[70vh] min-h-0 lg:h-auto lg:flex-1">
            {tab === "console" ? (
              <ConsoleView session={session} onSubmit={submit} onRestart={restart} />
            ) : tab === "tests" ? (
              <TestCasesTab />
            ) : (
              <RequirementsTab done={session.requirements} />
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
