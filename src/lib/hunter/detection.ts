// detection.ts - all pure logic of the Endpoint Threat Hunter.
// No UI code here: every function takes data in and returns data out.

import {
  CHAIN_MIN_TACTICS,
  EVENT_FIELDS,
  INVESTIGATE_SCORE,
  ISOLATE_SCORE,
  LEVEL_COUNT,
  LEVEL_NAMES,
  MAX_ALERTS,
  MAX_EVENTS,
  MAX_HOSTS,
  MAX_RULES,
  MAX_WHITELIST,
  NO_KEYWORD,
  RISK_POINTS,
  RULE_FIELDS,
  SAFE_MESSAGE,
  TACTIC_COUNT,
  TACTICS,
  WHITELIST_FIELDS,
} from "./constants";
import { Level } from "./types";
import type {
  Alert,
  DetectionResult,
  Event,
  EventSearchResult,
  HostScore,
  LoadResult,
  MenuChoice,
  ReportInput,
  Rule,
  RuleSearchResult,
  SafeLog,
  SortResult,
  WhitelistEntry,
} from "./types";

// safeAt: bounds-checked array read. Returns the fallback (and logs the
// "[safe]" message) instead of reading outside the array.
export function safeAt<T>(items: readonly T[], index: number, fallback: T, log?: SafeLog): T {
  if (!Number.isInteger(index) || index < 0 || index >= items.length) {
    if (log) log(SAFE_MESSAGE);
    return fallback;
  }
  const value = items[index];
  return value === undefined ? fallback : value;
}

// isNumeric: true only for a non-empty string made of digits 0-9
// (rejects text, decimals, signs and empty input).
export function isNumeric(text: string): boolean {
  if (text.length === 0 || text.length > 9) return false;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charAt(i);
    if (ch < "0" || ch > "9") return false;
  }
  return true;
}

// toNumber: converts a digit string (already checked by isNumeric) to an int.
export function toNumber(text: string): number {
  let value = 0;
  for (let i = 0; i < text.length; i++) {
    value = value * 10 + (text.charCodeAt(i) - 48);
  }
  return value;
}

// readMenuChoice: validates a menu answer. Rejects text, empty input,
// decimals and numbers outside low..high with a clear error message.
export function readMenuChoice(input: string, low: number, high: number): MenuChoice {
  const text = input.trim();
  const error = `Invalid input. Enter a number between ${low} and ${high}.`;
  if (!isNumeric(text)) return { ok: false, value: 0, error };
  const value = toNumber(text);
  if (value < low || value > high) return { ok: false, value: 0, error };
  return { ok: true, value, error: "" };
}

// containsText: our own substring matcher (no String.includes).
// Returns true when key appears anywhere inside text.
export function containsText(text: string, key: string): boolean {
  if (key.length === 0) return true;
  if (key.length > text.length) return false;
  for (let start = 0; start <= text.length - key.length; start++) {
    let matched = 0;
    while (matched < key.length && text.charAt(start + matched) === key.charAt(matched)) {
      matched++;
    }
    if (matched === key.length) return true;
  }
  return false;
}

// splitFields: splits a CSV line on commas into at most maxFields parts.
// The last field keeps any remaining commas (so "detail" can contain them).
export function splitFields(line: string, maxFields: number): string[] {
  const fields: string[] = [];
  let current = "";
  for (let i = 0; i < line.length; i++) {
    const ch = line.charAt(i);
    if (ch === "," && fields.length < maxFields - 1) {
      fields.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

// isValidTime: checks the HH:MM:SS format with 00-23, 00-59, 00-59.
export function isValidTime(time: string): boolean {
  if (time.length !== 8) return false;
  if (time.charAt(2) !== ":" || time.charAt(5) !== ":") return false;
  const hours = time.slice(0, 2);
  const minutes = time.slice(3, 5);
  const seconds = time.slice(6, 8);
  if (!isNumeric(hours) || !isNumeric(minutes) || !isNumeric(seconds)) return false;
  return toNumber(hours) < 24 && toNumber(minutes) < 60 && toNumber(seconds) < 60;
}

// parseLevel: turns "LOW"/"MEDIUM"/"HIGH"/"CRITICAL" into the Level enum,
// or null for an unknown level.
export function parseLevel(text: string): Level | null {
  for (let i = 0; i < LEVEL_COUNT; i++) {
    if (safeAt(LEVEL_NAMES, i, "") === text) return i as Level;
  }
  return null;
}

// levelName: the printable name of a level.
export function levelName(level: Level): string {
  return safeAt(LEVEL_NAMES, level, "UNKNOWN");
}

// riskPoints: the risk points a level is worth (LOW 1 ... CRITICAL 10).
export function riskPoints(level: Level): number {
  return safeAt(RISK_POINTS, level, 0);
}

// parseEventLine: builds an Event from one events.csv line, or null when the
// line is malformed (field count, time, empty host, non-numeric event_id).
export function parseEventLine(line: string): Event | null {
  const fields = splitFields(line, EVENT_FIELDS);
  if (fields.length !== EVENT_FIELDS) return null;
  const time = safeAt(fields, 0, "");
  const host = safeAt(fields, 1, "");
  const eventId = safeAt(fields, 3, "");
  if (!isValidTime(time) || host.length === 0 || !isNumeric(eventId)) return null;
  return {
    time,
    host,
    source: safeAt(fields, 2, ""),
    eventId: toNumber(eventId),
    user: safeAt(fields, 4, ""),
    detail: safeAt(fields, 5, ""),
  };
}

// parseRuleLine: builds a Rule from one rules.txt line, or null when the line
// is malformed (field count, non-numeric id/event_id, unknown level).
export function parseRuleLine(line: string): Rule | null {
  const fields = splitFields(line, RULE_FIELDS);
  if (fields.length !== RULE_FIELDS) return null;
  const id = safeAt(fields, 0, "");
  const level = parseLevel(safeAt(fields, 1, ""));
  const eventId = safeAt(fields, 4, "");
  if (!isNumeric(id) || level === null || !isNumeric(eventId)) return null;
  return {
    id: toNumber(id),
    level,
    technique: safeAt(fields, 2, ""),
    tactic: safeAt(fields, 3, ""),
    eventId: toNumber(eventId),
    keyword: safeAt(fields, 5, NO_KEYWORD),
    description: safeAt(fields, 6, ""),
  };
}

// parseWhitelistLine: builds a whitelist entry from "user,rule_id", or null.
export function parseWhitelistLine(line: string): WhitelistEntry | null {
  const fields = splitFields(line, WHITELIST_FIELDS);
  if (fields.length !== WHITELIST_FIELDS) return null;
  const user = safeAt(fields, 0, "");
  const ruleId = safeAt(fields, 1, "");
  if (user.length === 0 || !isNumeric(ruleId)) return null;
  return { user, ruleId: toNumber(ruleId) };
}

// loadLines: reads a file line by line. Good lines are stored (up to the
// array capacity), malformed lines are skipped and their numbers recorded.
export function loadLines<T>(
  content: string,
  parse: (line: string) => T | null,
  capacity: number,
  log?: SafeLog,
): LoadResult<T> {
  const items: T[] = [];
  const badLines: number[] = [];
  let truncated = false;
  let lineNumber = 0;
  let current = "";
  for (let i = 0; i <= content.length; i++) {
    const ch = i < content.length ? content.charAt(i) : "\n";
    if (ch !== "\n") {
      if (ch !== "\r") current += ch;
      continue;
    }
    lineNumber++;
    const line = current.trim();
    current = "";
    if (line.length === 0) continue;
    const parsed = parse(line);
    if (parsed === null) {
      badLines.push(lineNumber);
      continue;
    }
    if (items.length >= capacity) {
      if (log) log(SAFE_MESSAGE);
      truncated = true;
      break;
    }
    items.push(parsed);
  }
  return { items, badLines, truncated };
}

// loadEvents: parses the whole events file.
export function loadEvents(content: string, log?: SafeLog): LoadResult<Event> {
  return loadLines(content, parseEventLine, MAX_EVENTS, log);
}

// loadRules: parses the whole rules file.
export function loadRules(content: string, log?: SafeLog): LoadResult<Rule> {
  return loadLines(content, parseRuleLine, MAX_RULES, log);
}

// loadWhitelist: parses the whole whitelist file.
export function loadWhitelist(content: string, log?: SafeLog): LoadResult<WhitelistEntry> {
  return loadLines(content, parseWhitelistLine, MAX_WHITELIST, log);
}

// isWhitelisted: linear scan for a (user, rule_id) pair in the whitelist.
export function isWhitelisted(
  whitelist: readonly WhitelistEntry[],
  user: string,
  ruleId: number,
): boolean {
  for (let i = 0; i < whitelist.length; i++) {
    const entry = whitelist[i];
    if (entry !== undefined && entry.user === user && entry.ruleId === ruleId) return true;
  }
  return false;
}

// ruleMatches: an event matches a rule when the event IDs are equal and,
// if the rule has a keyword, the event detail contains it.
export function ruleMatches(event: Event, rule: Rule): boolean {
  if (event.eventId !== rule.eventId) return false;
  if (rule.keyword === NO_KEYWORD) return true;
  return containsText(event.detail, rule.keyword);
}

// runDetection: tests every event against every rule. Whitelisted matches
// are counted as suppressed, all other matches become alerts.
export function runDetection(
  events: readonly Event[],
  rules: readonly Rule[],
  whitelist: readonly WhitelistEntry[],
  log?: SafeLog,
): DetectionResult {
  const alerts: Alert[] = [];
  const suppressed: Alert[] = [];
  for (let e = 0; e < events.length; e++) {
    const event = events[e];
    if (event === undefined) continue;
    for (let r = 0; r < rules.length; r++) {
      const rule = rules[r];
      if (rule === undefined || !ruleMatches(event, rule)) continue;
      const alert: Alert = {
        level: rule.level,
        time: event.time,
        host: event.host,
        ruleId: rule.id,
        technique: rule.technique,
        tactic: rule.tactic,
        user: event.user,
        description: rule.description,
      };
      if (isWhitelisted(whitelist, event.user, rule.id)) {
        suppressed.push(alert);
      } else if (alerts.length >= MAX_ALERTS) {
        if (log) log(SAFE_MESSAGE);
      } else {
        alerts.push(alert);
      }
    }
  }
  return { alerts, suppressed };
}

// alertComesBefore: ordering used by both sorts. Higher level first;
// within the same level the earlier time first.
export function alertComesBefore(a: Alert, b: Alert): boolean {
  if (a.level !== b.level) return a.level > b.level;
  return a.time < b.time;
}

// bubbleSortAlerts: bubble sort on a copy of the alerts.
export function bubbleSortAlerts(alerts: readonly Alert[]): SortResult {
  const sorted = alerts.slice();
  let comparisons = 0;
  let moves = 0;
  for (let pass = 0; pass < sorted.length - 1; pass++) {
    let swapped = false;
    for (let i = 0; i < sorted.length - 1 - pass; i++) {
      const left = sorted[i];
      const right = sorted[i + 1];
      if (left === undefined || right === undefined) continue;
      comparisons++;
      if (alertComesBefore(right, left)) {
        sorted[i] = right;
        sorted[i + 1] = left;
        moves++;
        swapped = true;
      }
    }
    if (!swapped) break;
  }
  return { sorted, comparisons, moves };
}

// insertionSortAlerts: insertion sort on a copy of the alerts.
export function insertionSortAlerts(alerts: readonly Alert[]): SortResult {
  const sorted = alerts.slice();
  let comparisons = 0;
  let moves = 0;
  for (let i = 1; i < sorted.length; i++) {
    const key = sorted[i];
    if (key === undefined) continue;
    let j = i - 1;
    while (j >= 0) {
      const current = sorted[j];
      if (current === undefined) break;
      comparisons++;
      if (!alertComesBefore(key, current)) break;
      sorted[j + 1] = current;
      moves++;
      j--;
    }
    sorted[j + 1] = key;
  }
  return { sorted, comparisons, moves };
}

// countByLevel: fills an int array [LOW, MEDIUM, HIGH, CRITICAL] with counts.
export function countByLevel(alerts: readonly Alert[], log?: SafeLog): number[] {
  const counts: number[] = [];
  for (let i = 0; i < LEVEL_COUNT; i++) counts.push(0);
  for (let i = 0; i < alerts.length; i++) {
    const alert = alerts[i];
    if (alert === undefined) continue;
    if (alert.level < 0 || alert.level >= LEVEL_COUNT) {
      if (log) log(SAFE_MESSAGE);
      continue;
    }
    counts[alert.level] = safeAt(counts, alert.level, 0) + 1;
  }
  return counts;
}

// linearSearchEvents: checks every event in order; an event matches when its
// host or its detail contains the query (case-insensitive).
export function linearSearchEvents(events: readonly Event[], query: string): EventSearchResult {
  const matches: Event[] = [];
  let comparisons = 0;
  const key = query.toLowerCase();
  for (let i = 0; i < events.length; i++) {
    const event = events[i];
    if (event === undefined) continue;
    comparisons++;
    if (
      containsText(event.host.toLowerCase(), key) ||
      containsText(event.detail.toLowerCase(), key)
    ) {
      matches.push(event);
    }
  }
  return { matches, comparisons };
}

// sortRulesById: insertion sort of a copy of the rules, ascending by ID
// (binary search needs a sorted array).
export function sortRulesById(rules: readonly Rule[]): Rule[] {
  const sorted = rules.slice();
  for (let i = 1; i < sorted.length; i++) {
    const key = sorted[i];
    if (key === undefined) continue;
    let j = i - 1;
    while (j >= 0) {
      const current = sorted[j];
      if (current === undefined || current.id <= key.id) break;
      sorted[j + 1] = current;
      j--;
    }
    sorted[j + 1] = key;
  }
  return sorted;
}

// binarySearchRule: binary search by rule ID in a sorted array.
// Returns the index (or -1) and how many steps were needed.
export function binarySearchRule(sortedRules: readonly Rule[], id: number): RuleSearchResult {
  let low = 0;
  let high = sortedRules.length - 1;
  let steps = 0;
  while (low <= high) {
    steps++;
    const middle = low + Math.floor((high - low) / 2);
    const rule = sortedRules[middle];
    if (rule === undefined) break;
    if (rule.id === id) return { index: middle, steps };
    if (rule.id < id) low = middle + 1;
    else high = middle - 1;
  }
  return { index: -1, steps };
}

// tacticIndex: row number of a tactic in the heatmap, or -1 if unknown.
export function tacticIndex(tactic: string): number {
  for (let i = 0; i < TACTIC_COUNT; i++) {
    if (safeAt(TACTICS, i, "") === tactic) return i;
  }
  return -1;
}

// hostStatus: ISOLATE at ISOLATE_SCORE or more, INVESTIGATE at
// INVESTIGATE_SCORE or more, otherwise monitored.
export function hostStatus(score: number): string {
  if (score >= ISOLATE_SCORE) return "ISOLATE";
  if (score >= INVESTIGATE_SCORE) return "INVESTIGATE";
  return "monitored";
}

// buildHostScores: one row per host with alert count, summed risk points,
// distinct tactics, status and the attack-chain flag. Highest score first.
export function buildHostScores(alerts: readonly Alert[], log?: SafeLog): HostScore[] {
  const hosts: HostScore[] = [];
  for (let a = 0; a < alerts.length; a++) {
    const alert = alerts[a];
    if (alert === undefined) continue;
    let index = -1;
    for (let h = 0; h < hosts.length; h++) {
      const known = hosts[h];
      if (known !== undefined && known.host === alert.host) {
        index = h;
        break;
      }
    }
    if (index === -1) {
      if (hosts.length >= MAX_HOSTS) {
        if (log) log(SAFE_MESSAGE);
        continue;
      }
      hosts.push({
        host: alert.host,
        alertCount: 0,
        score: 0,
        tactics: [],
        status: "monitored",
        chain: false,
      });
      index = hosts.length - 1;
    }
    const entry = hosts[index];
    if (entry === undefined) continue;
    entry.alertCount++;
    entry.score += riskPoints(alert.level);
    let seen = false;
    for (let t = 0; t < entry.tactics.length; t++) {
      if (entry.tactics[t] === alert.tactic) seen = true;
    }
    if (!seen) entry.tactics.push(alert.tactic);
  }
  for (let h = 0; h < hosts.length; h++) {
    const entry = hosts[h];
    if (entry === undefined) continue;
    entry.status = hostStatus(entry.score);
    entry.chain = entry.tactics.length >= CHAIN_MIN_TACTICS;
  }
  for (let i = 1; i < hosts.length; i++) {
    const key = hosts[i];
    if (key === undefined) continue;
    let j = i - 1;
    while (j >= 0) {
      const current = hosts[j];
      if (current === undefined || current.score >= key.score) break;
      hosts[j + 1] = current;
      j--;
    }
    hosts[j + 1] = key;
  }
  return hosts;
}

// formatHostStatus: "ISOLATE + ATTACK CHAIN (Execution, Persistence, ...)".
export function formatHostStatus(host: HostScore): string {
  if (!host.chain) return host.status;
  return `${host.status} + ATTACK CHAIN (${host.tactics.join(", ")})`;
}

// buildHeatmap: 2-D array heatmap[TACTIC_COUNT][MAX_HOSTS] counting alerts
// per tactic (row) and host (column). Every index is bounds-checked.
export function buildHeatmap(
  alerts: readonly Alert[],
  hosts: readonly string[],
  log?: SafeLog,
): number[][] {
  const heatmap: number[][] = [];
  for (let t = 0; t < TACTIC_COUNT; t++) {
    const row: number[] = [];
    for (let h = 0; h < MAX_HOSTS; h++) row.push(0);
    heatmap.push(row);
  }
  for (let a = 0; a < alerts.length; a++) {
    const alert = alerts[a];
    if (alert === undefined) continue;
    const t = tacticIndex(alert.tactic);
    let h = -1;
    for (let i = 0; i < hosts.length; i++) {
      if (hosts[i] === alert.host) {
        h = i;
        break;
      }
    }
    if (t < 0 || t >= TACTIC_COUNT || h < 0 || h >= MAX_HOSTS) {
      if (log) log(SAFE_MESSAGE);
      continue;
    }
    const row = heatmap[t];
    if (row === undefined) continue;
    row[h] = safeAt(row, h, 0) + 1;
  }
  return heatmap;
}

// formatAlertLine: "[HIGH] 10:02:15 win10-pc T1059.001 Execution (student)".
export function formatAlertLine(alert: Alert): string {
  return `[${levelName(alert.level)}] ${alert.time} ${alert.host} ${alert.technique} ${alert.tactic} (${alert.user})`;
}

// formatSkipped: "Skipped 3 bad lines: 2, 5, 9".
export function formatSkipped(badLines: readonly number[]): string {
  const word = badLines.length === 1 ? "line" : "lines";
  return `Skipped ${badLines.length} bad ${word}: ${badLines.join(", ")}`;
}

// formatHostTable: console table of the host risk scores.
export function formatHostTable(hosts: readonly HostScore[]): string[] {
  const lines: string[] = [];
  lines.push(`${"Host".padEnd(14)}| ${"Alerts".padEnd(7)}| ${"Score".padEnd(6)}| Status`);
  lines.push("-".repeat(60));
  for (let i = 0; i < hosts.length; i++) {
    const host = hosts[i];
    if (host === undefined) continue;
    lines.push(
      `${host.host.padEnd(14)}| ${String(host.alertCount).padEnd(7)}| ${String(host.score).padEnd(6)}| ${formatHostStatus(host)}`,
    );
  }
  return lines;
}

// formatHeatmapGrid: console-style text grid of the heatmap.
export function formatHeatmapGrid(heatmap: readonly number[][], hosts: readonly string[]): string[] {
  const lines: string[] = [];
  let header = "Tactic".padEnd(22);
  const widths: number[] = [];
  for (let h = 0; h < hosts.length && h < MAX_HOSTS; h++) {
    const name = safeAt(hosts, h, "");
    const width = Math.max(name.length, 5) + 2;
    widths.push(width);
    header += name.padStart(width);
  }
  lines.push(header);
  lines.push("-".repeat(header.length));
  for (let t = 0; t < TACTIC_COUNT; t++) {
    const row = heatmap[t];
    if (row === undefined) continue;
    let line = safeAt(TACTICS, t, "").padEnd(22);
    for (let h = 0; h < widths.length; h++) {
      line += String(safeAt(row, h, 0)).padStart(safeAt(widths, h, 7));
    }
    lines.push(line);
  }
  return lines;
}

// buildReport: the full text of report.txt.
export function buildReport(input: ReportInput): string {
  const lines: string[] = [];
  lines.push("ENDPOINT THREAT HUNTER & MITRE ATT&CK MAPPER - REPORT");
  lines.push("(simulation - all data is invented)");
  lines.push("");
  lines.push("== SUMMARY ==");
  lines.push(`Events file: ${input.eventsFile}`);
  lines.push(`Events loaded: ${input.eventCount}`);
  lines.push(`Rules loaded: ${input.ruleCount}`);
  lines.push(`Whitelist entries: ${input.whitelistCount}`);
  lines.push(`Alerts raised: ${input.sortedAlerts.length}`);
  for (let i = LEVEL_COUNT - 1; i >= 0; i--) {
    lines.push(`  ${safeAt(LEVEL_NAMES, i, "").padEnd(9)}${safeAt(input.counts, i, 0)}`);
  }
  lines.push("");
  lines.push("== ALERTS (level, then time) ==");
  if (input.sortedAlerts.length === 0) lines.push("(none)");
  for (let i = 0; i < input.sortedAlerts.length; i++) {
    const a = input.sortedAlerts[i];
    if (a === undefined) continue;
    lines.push(
      `${levelName(a.level)} ${a.time} ${a.host} ${a.ruleId} ${a.technique} / ${a.tactic} ${a.user} - ${a.description}`,
    );
  }
  lines.push("");
  lines.push("== HOST RISK ==");
  for (const line of formatHostTable(input.hostScores)) lines.push(line);
  lines.push("");
  lines.push("== TACTIC x HOST HEATMAP ==");
  for (const line of input.heatmapLines) lines.push(line);
  lines.push("");
  lines.push("== SUPPRESSED BY WHITELIST ==");
  lines.push(`Suppressed by whitelist: ${input.suppressed.length}`);
  for (let i = 0; i < input.suppressed.length; i++) {
    const s = input.suppressed[i];
    if (s === undefined) continue;
    lines.push(`  (${s.time}, ${s.user}, rule ${s.ruleId})`);
  }
  lines.push("");
  lines.push("== BAD LINES SKIPPED ==");
  lines.push(
    `${input.eventsFile}: ${input.badEventLines.length === 0 ? "none" : formatSkipped(input.badEventLines)}`,
  );
  lines.push(
    `rules.txt: ${input.badRuleLines.length === 0 ? "none" : formatSkipped(input.badRuleLines)}`,
  );
  lines.push(
    `whitelist.txt: ${input.badWhitelistLines.length === 0 ? "none" : formatSkipped(input.badWhitelistLines)}`,
  );
  lines.push("");
  lines.push("== END OF REPORT ==");
  return lines.join("\n") + "\n";
}
