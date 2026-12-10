import { useState } from "react";

import { runTestCase, TEST_CASES } from "@/lib/hunter/testcases";
import type { TestOutcome } from "@/lib/hunter/testcases";
import type { ConsoleSession } from "@/lib/hunter/cpp-session";

export function TestCasesTab({ createSession }: { createSession: () => ConsoleSession }) {
  const [results, setResults] = useState<Record<string, TestOutcome>>({});
  const passed = TEST_CASES.filter((test) => results[test.id]?.pass === true).length;

  const runAll = () => {
    const next: Record<string, TestOutcome> = {};
    for (const test of TEST_CASES) next[test.id] = runTestCase(test, createSession);
    setResults(next);
  };

  return (
    <div className="h-full overflow-auto p-4 text-sm">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={runAll}
          className="rounded-sm bg-primary px-3 py-1.5 font-bold text-primary-foreground hover:bg-primary/85"
        >
          Run all
        </button>
        <span className="text-muted-foreground" data-testid="test-summary">
          {passed} / {TEST_CASES.length} passed
        </span>
        <span className="text-xs text-muted-foreground">
          Each test starts a fresh program, types the inputs and checks the output.
        </span>
      </div>

      <ul className="flex flex-col gap-3">
        {TEST_CASES.map((test) => {
          const result = results[test.id];
          return (
            <li key={test.id} className="rounded-md border border-border bg-card p-3">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                <div className="min-w-0">
                  <div className="font-bold text-foreground">{test.name}</div>
                  <div className="truncate text-xs text-muted-foreground">
                    Inputs: {test.inputs.map((input) => (input === "" ? "(empty)" : input)).join(", ")}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  {result ? (
                    <span
                      className={
                        result.pass ? "font-bold text-primary" : "font-bold text-destructive"
                      }
                    >
                      {result.pass ? "PASS" : "FAIL"}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">not run</span>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setResults((old) => ({ ...old, [test.id]: runTestCase(test, createSession) }))
                    }
                    aria-label={`Run ${test.name}`}
                    className="rounded-sm border border-primary px-3 py-1 text-primary hover:bg-primary hover:text-primary-foreground"
                  >
                    Run
                  </button>
                </div>
              </div>

              <div className="mt-2 text-xs text-muted-foreground">Expected output:</div>
              <ul className="text-xs text-foreground">
                {test.expected.map((item) => (
                  <li key={item.text} className="whitespace-pre-wrap">
                    {item.times > 1 ? `${item.times}x ` : ""}
                    {item.text}
                  </li>
                ))}
              </ul>

              {result ? (
                <>
                  {result.failures.map((failure) => (
                    <div key={failure} className="mt-1 text-xs text-destructive">
                      {failure}
                    </div>
                  ))}
                  <details className="mt-2 text-xs">
                    <summary className="cursor-pointer text-muted-foreground">Actual output</summary>
                    <pre className="mt-1 max-h-64 overflow-auto rounded-sm bg-background p-2 text-foreground">
                      {result.output}
                    </pre>
                  </details>
                </>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
