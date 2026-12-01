import { describe, expect, it } from "vitest";

import {
  bubbleSortAlerts,
  buildHeatmap,
  buildHostScores,
  containsText,
  formatAlertLine,
  formatHostStatus,
  insertionSortAlerts,
  levelName,
  loadEvents,
  loadRules,
  loadWhitelist,
  readMenuChoice,
  runDetection,
  tacticIndex,
} from "@/lib/hunter/detection";
import {
  SAMPLE_EVENTS,
  SAMPLE_EVENTS_BAD,
  SAMPLE_RULES,
  SAMPLE_WHITELIST,
} from "@/lib/hunter/samples";
import { runTestCase, TEST_CASES } from "@/lib/hunter/testcases";

function detectSamples() {
  const events = loadEvents(SAMPLE_EVENTS).items;
  const rules = loadRules(SAMPLE_RULES).items;
  const whitelist = loadWhitelist(SAMPLE_WHITELIST).items;
  return runDetection(events, rules, whitelist);
}

describe("Endpoint Threat Hunter rules", () => {
  it("rejects text, empty input, decimals and out-of-range menu choices", () => {
    for (const bad of ["abc", "", "3.5", "0", "11", "-1", " "]) {
      const result = readMenuChoice(bad, 1, 10);
      expect(result.ok).toBe(false);
      expect(result.error).toBe("Invalid input. Enter a number between 1 and 10.");
    }
    expect(readMenuChoice("10", 1, 10)).toEqual({ ok: true, value: 10, error: "" });
  });

  it("matches keywords with its own substring matcher", () => {
    expect(containsText("powershell.exe -enc VwBy...", "-enc")).toBe(true);
    expect(containsText("excel.exe opened payroll.xlsx", "-enc")).toBe(false);
  });

  it("loads 12 events, 6 rules and 1 whitelist entry from the samples", () => {
    expect(loadEvents(SAMPLE_EVENTS).items).toHaveLength(12);
    expect(loadRules(SAMPLE_RULES).items).toHaveLength(6);
    expect(loadWhitelist(SAMPLE_WHITELIST).items).toHaveLength(1);
  });

  it("skips malformed lines and reports their line numbers", () => {
    const result = loadEvents(SAMPLE_EVENTS_BAD);
    expect(result.items).toHaveLength(12);
    expect(result.badLines).toEqual([3, 6, 9, 13]);
    expect(loadRules("1,SEVERE,T1,Execution,1,-,x\n").badLines).toEqual([1]);
  });

  it("raises the expected alerts in the expected order with either sort", () => {
    const { alerts, suppressed } = detectSamples();
    const expected = [
      "CRITICAL 10:03:00 ubuntu-srv 100300 T1098 / Persistence root",
      "HIGH 10:02:15 win10-pc 100200 T1059.001 / Execution student",
      "HIGH 10:05:30 win10-pc 100203 T1543.003 / Persistence student",
      "HIGH 10:06:10 win10-pc 100201 T1136.001 / Persistence student",
      "HIGH 10:08:45 win10-pc 100205 T1070.001 / Defense Evasion student",
      "MEDIUM 12:15:20 hr-laptop 100202 T1053.005 / Persistence ali",
    ];
    for (const sorted of [bubbleSortAlerts(alerts).sorted, insertionSortAlerts(alerts).sorted]) {
      expect(
        sorted.map(
          (a) =>
            `${levelName(a.level)} ${a.time} ${a.host} ${a.ruleId} ${a.technique} / ${a.tactic} ${a.user}`,
        ),
      ).toEqual(expected);
    }
    expect(suppressed.map((s) => `${s.time} ${s.user} ${s.ruleId}`)).toEqual([
      "11:30:00 it-admin 100202",
    ]);
    const first = bubbleSortAlerts(alerts).sorted[1];
    expect(first && formatAlertLine(first)).toBe(
      "[HIGH] 10:02:15 win10-pc T1059.001 Execution (student)",
    );
  });

  it("scores hosts and flags the attack chain", () => {
    const hosts = buildHostScores(detectSamples().alerts);
    expect(
      hosts.map((h) => `${h.host} | ${h.alertCount} | ${h.score} | ${formatHostStatus(h)}`),
    ).toEqual([
      "win10-pc | 4 | 20 | ISOLATE + ATTACK CHAIN (Execution, Persistence, Defense Evasion)",
      "ubuntu-srv | 1 | 10 | INVESTIGATE",
      "hr-laptop | 1 | 3 | monitored",
    ]);
  });

  it("fills the tactic x host heatmap", () => {
    const { alerts } = detectSamples();
    const hosts = ["win10-pc", "ubuntu-srv", "hr-laptop"];
    const heat = buildHeatmap(alerts, hosts);
    const cell = (tactic: string, host: number) => heat[tacticIndex(tactic)]?.[host];
    expect(cell("Execution", 0)).toBe(1);
    expect(cell("Persistence", 0)).toBe(2);
    expect(cell("Defense Evasion", 0)).toBe(1);
    expect(cell("Persistence", 1)).toBe(1);
    expect(cell("Persistence", 2)).toBe(1);
    expect(heat.flat().reduce((sum, n) => sum + n, 0)).toBe(6);
  });

  it("prevents out-of-range indexes instead of crashing", () => {
    const { alerts } = detectSamples();
    const logged: string[] = [];
    buildHeatmap(alerts, [], (m) => logged.push(m));
    expect(logged).toHaveLength(6);
    expect(logged[0]).toBe("[safe] index out of range prevented");
  });

  it.each(TEST_CASES.map((t) => [t.name, t] as const))("console test case passes: %s", (_n, t) => {
    expect(runTestCase(t).failures).toEqual([]);
  });
});
