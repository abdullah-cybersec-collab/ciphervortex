import { useEffect, useReducer, useRef, useState } from "react";

import { CppSession, loadCppEngine } from "@/lib/hunter/cpp-session";
import type { EngineModule } from "@/lib/hunter/cpp/engine";
import { AccountControls } from "@/components/account/AccountControls";
import { Button } from "@/components/ui/button";

import { ConsoleView } from "./ConsoleView";
import { FilesPanel } from "./FilesPanel";
import { TestCasesTab } from "./TestCasesTab";

type Tab = "console" | "tests";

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
  const [session, setSession] = useState<CppSession | null>(null);
  const [engine, setEngine] = useState<EngineModule | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const activeSession = useRef<CppSession | null>(null);
  const [, refresh] = useReducer((count: number) => count + 1, 0);
  const [tab, setTab] = useState<Tab>("console");

  useEffect(() => {
    let cancelled = false;
    setError("");
    loadCppEngine().then((module) => {
      if (cancelled) return;
      const next = new CppSession(module);
      activeSession.current = next;
      setEngine(module);
      setSession(next);
    }).catch(() => {
      if (!cancelled) setError("The console could not start. Please try again.");
    });
    return () => {
      cancelled = true;
      activeSession.current?.dispose();
      activeSession.current = null;
    };
  }, [attempt]);

  const submit = (text: string) => {
    if (!session) return;
    session.submit(text);
    const file = session.takeDownload();
    if (file) saveFile(file.name, file.content);
    refresh();
  };

  const restart = () => {
    if (!session || !engine) return;
    const next = new CppSession(engine);
    next.files = session.files;
    next.useBadEvents = session.useBadEvents;
    next.simulateMissing = session.simulateMissing;
    session.dispose();
    activeSession.current = next;
    setSession(next);
  };

  const tabs: { id: Tab; label: string }[] = [
    { id: "console", label: "Console" },
    { id: "tests", label: "Test cases" },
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
          {session ? <FilesPanel session={session} onChange={refresh} /> : null}
        </div>

        <section className="order-1 flex min-h-0 min-w-0 flex-col lg:order-2">
          <div role="tablist" className="flex flex-wrap border-b border-border bg-card text-xs">
            {tabs.map((item) => (
              <Button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                variant="ghost"
                onClick={() => setTab(item.id)}
                className={
                  tab === item.id
                    ? "h-auto rounded-none border-b-2 border-primary px-4 py-2 text-xs font-normal text-primary"
                    : "h-auto rounded-none border-b-2 border-transparent px-4 py-2 text-xs font-normal text-muted-foreground hover:text-foreground"
                }
              >
                {item.label}
              </Button>
            ))}
          </div>

          <div key={tab} className="hunter-enter h-[70vh] min-h-0 lg:h-auto lg:flex-1">
            {!session || !engine ? (
              <div role={error ? "alert" : "status"} className="p-4 text-sm text-muted-foreground">
                {error || "Starting console…"}
                {error ? <Button variant="outline" className="ml-3" onClick={() => setAttempt((value) => value + 1)}>Try again</Button> : null}
              </div>
            ) : tab === "console" ? (
              <ConsoleView session={session} onSubmit={submit} onRestart={restart} />
            ) : (
              <TestCasesTab createSession={() => new CppSession(engine)} />
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
