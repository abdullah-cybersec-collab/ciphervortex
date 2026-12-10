// testcases.ts - scripted runs of the console program with expected output.
// Each case starts a fresh session, types the inputs and checks the output.

import { Session } from "./session";
import type { ConsoleSession } from "./cpp-session";

export interface Expectation {
  text: string;
  times: number;
}

export interface TestOutcome {
  pass: boolean;
  output: string;
  failures: string[];
}

export interface TestCase {
  id: string;
  name: string;
  inputs: string[];
  expected: Expectation[];
  setup: (session: ConsoleSession) => void;
}

// countOccurrences: how many times needle appears in haystack.
function countOccurrences(haystack: string, needle: string): number {
  let count = 0;
  let from = haystack.indexOf(needle);
  while (from !== -1) {
    count++;
    from = haystack.indexOf(needle, from + needle.length);
  }
  return count;
}

const noSetup = (): void => {};

export const TEST_CASES: TestCase[] = [
  {
    id: "invalid-menu",
    name: "Invalid menu input",
    inputs: ["abc", "", "3.5", "11", "0", "-2"],
    expected: [{ text: "Invalid input. Enter a number between 1 and 10.", times: 6 }],
    setup: noSetup,
  },
  {
    id: "detect-too-early",
    name: "Detection before loading",
    inputs: ["3"],
    expected: [{ text: "Load events and rules first.", times: 1 }],
    setup: noSetup,
  },
  {
    id: "missing-file",
    name: "Missing file",
    inputs: ["1", "2"],
    expected: [
      { text: "Error: cannot open events.csv (file not found).", times: 1 },
      { text: "Error: cannot open rules.txt (file not found).", times: 1 },
    ],
    setup: (session) => {
      session.simulateMissing = true;
    },
  },
  {
    id: "bad-file",
    name: "events_bad.csv",
    inputs: ["1"],
    expected: [
      { text: "12 events loaded from events_bad.csv.", times: 1 },
      { text: "Skipped 4 bad lines: 3, 6, 9, 13", times: 1 },
    ],
    setup: (session) => {
      session.useBadEvents = true;
    },
  },
  {
    id: "empty-file",
    name: "Empty file",
    inputs: ["1", "2", "3"],
    expected: [
      { text: "Warning: events.csv is empty.", times: 1 },
      { text: "0 events loaded from events.csv.", times: 1 },
      { text: "Load events and rules first.", times: 1 },
    ],
    setup: (session) => {
      session.files["events.csv"] = "";
    },
  },
  {
    id: "sample-results",
    name: "Sample files give the expected alerts",
    inputs: ["1", "2", "3", "4", "1", "6"],
    expected: [
      { text: "Alerts raised: 6", times: 1 },
      { text: "Suppressed by whitelist: 1", times: 1 },
      { text: "(11:30:00, it-admin, rule 100202)", times: 1 },
      { text: "[CRITICAL] 10:03:00 ubuntu-srv T1098 Persistence (root)", times: 1 },
      { text: "[HIGH] 10:02:15 win10-pc T1059.001 Execution (student)", times: 1 },
      { text: "[MEDIUM] 12:15:20 hr-laptop T1053.005 Persistence (ali)", times: 1 },
      { text: "ISOLATE + ATTACK CHAIN (Execution, Persistence, Defense Evasion)", times: 1 },
    ],
    setup: noSetup,
  },
  {
    id: "whitelist",
    name: "Whitelist add / remove",
    inputs: ["1", "2", "3", "8", "2", "ali", "100202", "4", "3", "8", "3", "2", "4", "3"],
    expected: [
      { text: "Added ali, 100202.", times: 1 },
      { text: "Alerts raised: 5", times: 1 },
      { text: "Suppressed by whitelist: 2", times: 1 },
      { text: "Removed ali, 100202.", times: 1 },
      { text: "Alerts raised: 6", times: 2 },
      { text: "Suppressed by whitelist: 1", times: 2 },
    ],
    setup: noSetup,
  },
  {
    id: "whitelist-invalid",
    name: "Whitelist rejects bad entries",
    inputs: ["2", "8", "2", "", "2", "ali", "999999", "3", "99", "4"],
    expected: [
      { text: "Invalid user. It cannot be empty or contain a comma.", times: 1 },
      { text: "Rule 999999 does not exist in the loaded rules. Entry not added.", times: 1 },
      { text: "[safe] index out of range prevented", times: 1 },
      { text: "No entry with that number. Nothing removed.", times: 1 },
    ],
    setup: noSetup,
  },
  {
    id: "search-found",
    name: "Search found",
    inputs: ["1", "2", "5", "1", "win10-pc", "2", "100203", "3"],
    expected: [
      { text: "Algorithm: Linear search (12 comparisons)", times: 1 },
      { text: '6 match(es) for "win10-pc":', times: 1 },
      { text: "Found rule 100203 at index 3 after 3 step(s):", times: 1 },
    ],
    setup: noSetup,
  },
  {
    id: "search-not-found",
    name: "Search not found",
    inputs: ["1", "2", "5", "1", "nohost", "2", "999999", "3"],
    expected: [
      { text: 'Not found: no event matches "nohost".', times: 1 },
      { text: "Not found: rule 999999 is not in the list.", times: 1 },
    ],
    setup: noSetup,
  },
];

// runTestCase: plays one case and compares the output with what is expected.
export function runTestCase(test: TestCase, createSession: () => ConsoleSession = () => new Session()): TestOutcome {
  const failures: string[] = [];
  const session = createSession();
  test.setup(session);
  const before = session.lines.length;
  try {
    for (const input of test.inputs) session.submit(input);
  } catch {
    failures.push("The program crashed.");
  }
  const parts: string[] = [];
  for (let i = before; i < session.lines.length; i++) {
    const line = session.lines[i];
    if (line !== undefined) parts.push(line.text);
  }
  const output = parts.join("\n");
  for (const expectation of test.expected) {
    const seen = countOccurrences(output, expectation.text);
    if (seen !== expectation.times) {
      failures.push(`Expected "${expectation.text}" ${expectation.times}x, saw ${seen}x.`);
    }
  }
  if (session.prompt.length === 0) failures.push("The prompt did not return.");
  session.dispose?.();
  return { pass: failures.length === 0, output, failures };
}
