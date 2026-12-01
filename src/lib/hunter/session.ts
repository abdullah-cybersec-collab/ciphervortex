// session.ts - the console program itself: the menu loop as a small state
// machine. It holds no UI code; the React console only prints `lines` and
// passes each typed line to `submit`.

import { LEVEL_COUNT, LEVEL_NAMES, MAX_WHITELIST, MENU_MAX, MENU_MIN, TACTICS } from "./constants";
import {
  binarySearchRule,
  bubbleSortAlerts,
  buildHeatmap,
  buildHostScores,
  buildReport,
  countByLevel,
  formatAlertLine,
  formatHeatmapGrid,
  formatHostTable,
  formatSkipped,
  insertionSortAlerts,
  isNumeric,
  isWhitelisted,
  levelName,
  linearSearchEvents,
  loadEvents,
  loadRules,
  loadWhitelist,
  readMenuChoice,
  runDetection,
  safeAt,
  sortRulesById,
  toNumber,
} from "./detection";
import { SAMPLE_EVENTS, SAMPLE_EVENTS_BAD, SAMPLE_RULES, SAMPLE_WHITELIST } from "./samples";
import type { Alert, Event, Rule, WhitelistEntry } from "./types";

export type FileName = "events.csv" | "events_bad.csv" | "rules.txt" | "whitelist.txt";

export type LineKind =
  | "out"
  | "input"
  | "error"
  | "ok"
  | "dim"
  | "safe"
  | "title"
  | "critical"
  | "high"
  | "medium"
  | "low"
  | "heatmap";

export interface HeatmapView {
  hosts: string[];
  tactics: string[];
  cells: number[][];
  max: number;
}

export interface ConsoleLine {
  id: number;
  kind: LineKind;
  text: string;
  heat: HeatmapView | null;
}

export interface Download {
  name: string;
  content: string;
}

type Mode =
  | "main"
  | "sort"
  | "search"
  | "searchQuery"
  | "searchRule"
  | "whitelist"
  | "whitelistUser"
  | "whitelistRule"
  | "whitelistRemove"
  | "exited";

const MAX_LINES = 800;
const LEVEL_KINDS: readonly LineKind[] = ["low", "medium", "high", "critical"];

export function defaultFiles(): Record<FileName, string> {
  return {
    "events.csv": SAMPLE_EVENTS,
    "events_bad.csv": SAMPLE_EVENTS_BAD,
    "rules.txt": SAMPLE_RULES,
    "whitelist.txt": SAMPLE_WHITELIST,
  };
}

export class Session {
  files: Record<FileName, string> = defaultFiles();
  useBadEvents = false;
  simulateMissing = false;

  lines: ConsoleLine[] = [];
  requirements: number[] = [];

  private events: Event[] = [];
  private rules: Rule[] = [];
  private whitelist: WhitelistEntry[] = [];
  private alerts: Alert[] = [];
  private suppressed: Alert[] = [];
  private eventsLoaded = false;
  private rulesLoaded = false;
  private detectionRun = false;
  private loadedEventsFile = "events.csv";
  private badEventLines: number[] = [];
  private badRuleLines: number[] = [];
  private badWhitelistLines: number[] = [];
  private mode: Mode = "main";
  private pendingUser = "";
  private nextId = 1;
  private download: Download | null = null;

  constructor() {
    this.printBanner();
    this.printMenu();
  }

  // ---------- public API used by the console UI ----------

  get exited(): boolean {
    return this.mode === "exited";
  }

  get eventsFileName(): FileName {
    return this.useBadEvents ? "events_bad.csv" : "events.csv";
  }

  get prompt(): string {
    switch (this.mode) {
      case "main":
        return `Enter choice (${MENU_MIN}-${MENU_MAX}): `;
      case "sort":
        return "Enter choice (1-2): ";
      case "search":
        return "Enter choice (1-3): ";
      case "searchQuery":
        return "Enter host or keyword: ";
      case "searchRule":
      case "whitelistRule":
        return "Enter rule ID: ";
      case "whitelist":
        return "Enter choice (1-4): ";
      case "whitelistUser":
        return "Enter user: ";
      case "whitelistRemove":
        return "Enter entry number to remove: ";
      case "exited":
        return "";
    }
  }

  // Handles one typed line. Never throws.
  submit(raw: string): void {
    if (this.mode === "exited") return;
    this.print(this.prompt + raw, "input");
    try {
      this.dispatch(raw);
    } catch {
      this.print("Unexpected error handled safely. Returning to the menu.", "error");
      this.mode = "main";
      this.printMenu();
    }
    if (this.lines.length > MAX_LINES) {
      this.lines.splice(0, this.lines.length - MAX_LINES);
    }
  }

  // Returns (once) the file produced by the last export.
  takeDownload(): Download | null {
    const file = this.download;
    this.download = null;
    return file;
  }

  outputText(): string {
    const parts: string[] = [];
    for (const line of this.lines) parts.push(line.text);
    return parts.join("\n");
  }

  // ---------- printing ----------

  private print(text: string, kind: LineKind = "out"): void {
    this.lines.push({ id: this.nextId, kind, text, heat: null });
    this.nextId++;
  }

  private safeLog = (message: string): void => {
    this.print(message, "safe");
  };

  private mark(requirement: number): void {
    for (const done of this.requirements) {
      if (done === requirement) return;
    }
    this.requirements.push(requirement);
  }

  private printBanner(): void {
    this.print("==============================================", "title");
    this.print(" Endpoint Threat Hunter & MITRE ATT&CK Mapper", "title");
    this.print(" Simulation - all data is invented", "dim");
    this.print("==============================================", "title");
  }

  private printMenu(): void {
    this.print("");
    this.print("MAIN MENU", "title");
    this.print(" 1  Load events");
    this.print(" 2  Load rules and whitelist");
    this.print(" 3  Run detection");
    this.print(" 4  Show alerts (sorted)");
    this.print(" 5  Search");
    this.print(" 6  Host risk and attack chain");
    this.print(" 7  Tactic x host heatmap");
    this.print(" 8  Manage whitelist");
    this.print(" 9  Export report");
    this.print("10  Exit");
  }

  private printSearchMenu(): void {
    this.print("");
    this.print("SEARCH", "title");
    this.print(" 1  Linear search events by host or keyword");
    this.print(" 2  Binary search rule by ID");
    this.print(" 3  Back");
  }

  private printWhitelistMenu(): void {
    this.print("");
    this.print("MANAGE WHITELIST", "title");
    this.print(" 1  View");
    this.print(" 2  Add (user, rule_id)");
    this.print(" 3  Remove");
    this.print(" 4  Back");
  }

  private backToMain(): void {
    this.mode = "main";
    this.printMenu();
  }

  // ---------- input dispatch ----------

  private dispatch(raw: string): void {
    switch (this.mode) {
      case "main":
        this.handleMain(raw);
        return;
      case "sort":
        this.handleSort(raw);
        return;
      case "search":
        this.handleSearchMenu(raw);
        return;
      case "searchQuery":
        this.handleSearchQuery(raw);
        return;
      case "searchRule":
        this.handleSearchRule(raw);
        return;
      case "whitelist":
        this.handleWhitelistMenu(raw);
        return;
      case "whitelistUser":
        this.handleWhitelistUser(raw);
        return;
      case "whitelistRule":
        this.handleWhitelistRule(raw);
        return;
      case "whitelistRemove":
        this.handleWhitelistRemove(raw);
        return;
      case "exited":
        return;
    }
  }

  private handleMain(raw: string): void {
    const choice = readMenuChoice(raw, MENU_MIN, MENU_MAX);
    if (!choice.ok) {
      this.print(choice.error, "error");
      return;
    }
    this.mark(1);
    switch (choice.value) {
      case 1:
        this.loadEventsFile();
        this.printMenu();
        return;
      case 2:
        this.loadRulesAndWhitelist();
        this.printMenu();
        return;
      case 3:
        this.detect();
        this.printMenu();
        return;
      case 4:
        this.startSort();
        return;
      case 5:
        this.mode = "search";
        this.printSearchMenu();
        return;
      case 6:
        this.showHostRisk();
        this.printMenu();
        return;
      case 7:
        this.showHeatmap();
        this.printMenu();
        return;
      case 8:
        this.mode = "whitelist";
        this.printWhitelistMenu();
        return;
      case 9:
        this.exportReport();
        this.printMenu();
        return;
      default:
        this.print("Goodbye", "ok");
        this.mode = "exited";
        return;
    }
  }

  // ---------- option 1 and 2: loading ----------

  private clearDetection(): void {
    this.alerts = [];
    this.suppressed = [];
    this.detectionRun = false;
  }

  private loadEventsFile(): void {
    const name = this.eventsFileName;
    if (this.simulateMissing) {
      this.print(`Error: cannot open ${name} (file not found).`, "error");
      return;
    }
    const result = loadEvents(this.files[name], this.safeLog);
    this.events = result.items;
    this.badEventLines = result.badLines;
    this.loadedEventsFile = name;
    this.eventsLoaded = result.items.length > 0;
    this.clearDetection();
    if (result.items.length === 0 && result.badLines.length === 0) {
      this.print(`Warning: ${name} is empty.`, "safe");
    }
    this.print(`${result.items.length} events loaded from ${name}.`, "ok");
    if (result.badLines.length > 0) this.print(formatSkipped(result.badLines), "safe");
    if (result.truncated) this.print("File is longer than MAX_EVENTS; extra lines ignored.", "safe");
    this.mark(2);
  }

  private loadRulesAndWhitelist(): void {
    if (this.simulateMissing) {
      this.print("Error: cannot open rules.txt (file not found).", "error");
      return;
    }
    const rules = loadRules(this.files["rules.txt"], this.safeLog);
    const whitelist = loadWhitelist(this.files["whitelist.txt"], this.safeLog);
    this.rules = rules.items;
    this.badRuleLines = rules.badLines;
    this.whitelist = whitelist.items;
    this.badWhitelistLines = whitelist.badLines;
    this.rulesLoaded = rules.items.length > 0;
    this.clearDetection();
    if (rules.items.length === 0 && rules.badLines.length === 0) {
      this.print("Warning: rules.txt is empty.", "safe");
    }
    this.print(`${rules.items.length} rules loaded from rules.txt.`, "ok");
    if (rules.badLines.length > 0) this.print(formatSkipped(rules.badLines), "safe");
    this.print(`${whitelist.items.length} whitelist entries loaded from whitelist.txt.`, "ok");
    if (whitelist.badLines.length > 0) this.print(formatSkipped(whitelist.badLines), "safe");
    this.mark(3);
  }

  // ---------- option 3: detection ----------

  private detect(): void {
    if (!this.eventsLoaded || !this.rulesLoaded) {
      this.print("Load events and rules first.", "error");
      return;
    }
    const result = runDetection(this.events, this.rules, this.whitelist, this.safeLog);
    this.alerts = result.alerts;
    this.suppressed = result.suppressed;
    this.detectionRun = true;
    this.print(
      `Detection complete: ${this.events.length} events checked against ${this.rules.length} rules.`,
      "ok",
    );
    this.print(`Alerts raised: ${this.alerts.length}`);
    this.print(`Suppressed by whitelist: ${this.suppressed.length}`);
    for (const s of this.suppressed) {
      this.print(`  (${s.time}, ${s.user}, rule ${s.ruleId})`, "dim");
    }
    this.print("Use option 4 to list the alerts.", "dim");
    this.mark(4);
  }

  private needsDetection(): boolean {
    if (this.detectionRun) return false;
    this.print("Run detection first (option 3).", "error");
    return true;
  }

  // ---------- option 4: sorted alerts ----------

  private startSort(): void {
    if (this.needsDetection()) {
      this.printMenu();
      return;
    }
    if (this.alerts.length === 0) {
      this.print("No alerts were raised.");
      this.printMenu();
      return;
    }
    this.mode = "sort";
    this.print("");
    this.print("SORT ALGORITHM", "title");
    this.print(" 1  Bubble sort");
    this.print(" 2  Insertion sort");
  }

  private handleSort(raw: string): void {
    const choice = readMenuChoice(raw, 1, 2);
    if (!choice.ok) {
      this.print(choice.error, "error");
      return;
    }
    const bubble = choice.value === 1;
    const result = bubble ? bubbleSortAlerts(this.alerts) : insertionSortAlerts(this.alerts);
    this.print(
      `Algorithm: ${bubble ? "Bubble sort" : "Insertion sort"} (${result.comparisons} comparisons, ${result.moves} ${bubble ? "swaps" : "shifts"})`,
      "ok",
    );
    for (const alert of result.sorted) {
      this.print(formatAlertLine(alert), safeAt(LEVEL_KINDS, alert.level, "out"));
    }
    const counts = countByLevel(this.alerts, this.safeLog);
    const parts: string[] = [];
    for (let i = LEVEL_COUNT - 1; i >= 0; i--) {
      parts.push(`${safeAt(LEVEL_NAMES, i, "")} ${safeAt(counts, i, 0)}`);
    }
    this.print(`Counts by level: ${parts.join(" | ")}`);
    this.mark(5);
    this.backToMain();
  }

  // ---------- option 5: search ----------

  private handleSearchMenu(raw: string): void {
    const choice = readMenuChoice(raw, 1, 3);
    if (!choice.ok) {
      this.print(choice.error, "error");
      return;
    }
    if (choice.value === 3) {
      this.backToMain();
      return;
    }
    if (choice.value === 1) {
      if (!this.eventsLoaded) {
        this.print("No events loaded. Use option 1 first.", "error");
        this.printSearchMenu();
        return;
      }
      this.mode = "searchQuery";
      return;
    }
    if (!this.rulesLoaded) {
      this.print("No rules loaded. Use option 2 first.", "error");
      this.printSearchMenu();
      return;
    }
    this.print("Rules sorted by ID (sortRulesById):", "dim");
    const sorted = sortRulesById(this.rules);
    for (let i = 0; i < sorted.length; i++) {
      const rule = sorted[i];
      if (rule === undefined) continue;
      this.print(`  [${i}] ${rule.id}  ${levelName(rule.level).padEnd(9)}${rule.description}`, "dim");
    }
    this.mode = "searchRule";
  }

  private handleSearchQuery(raw: string): void {
    const query = raw.trim();
    this.mode = "search";
    if (query.length === 0) {
      this.print("Search text cannot be empty.", "error");
      this.printSearchMenu();
      return;
    }
    const result = linearSearchEvents(this.events, query);
    this.print(`Algorithm: Linear search (${result.comparisons} comparisons)`, "ok");
    if (result.matches.length === 0) {
      this.print(`Not found: no event matches "${query}".`);
    } else {
      this.print(`${result.matches.length} match(es) for "${query}":`);
      for (const e of result.matches) {
        this.print(`  ${e.time} ${e.host} ${e.source} ${e.eventId} ${e.user} ${e.detail}`);
      }
    }
    this.mark(6);
    this.printSearchMenu();
  }

  private handleSearchRule(raw: string): void {
    const text = raw.trim();
    this.mode = "search";
    if (!isNumeric(text)) {
      this.print("Invalid rule ID. Enter a whole number.", "error");
      this.printSearchMenu();
      return;
    }
    const id = toNumber(text);
    const sorted = sortRulesById(this.rules);
    const result = binarySearchRule(sorted, id);
    this.print(`Algorithm: Binary search (${result.steps} step(s))`, "ok");
    const rule = result.index >= 0 ? sorted[result.index] : undefined;
    if (rule === undefined) {
      this.print(`Not found: rule ${id} is not in the list.`);
    } else {
      this.print(`Found rule ${rule.id} at index ${result.index} after ${result.steps} step(s):`);
      this.print(
        `  ${rule.id} ${levelName(rule.level)} ${rule.technique} / ${rule.tactic} - ${rule.description}`,
      );
    }
    this.mark(6);
    this.printSearchMenu();
  }

  // ---------- option 6 and 7: host risk and heatmap ----------

  private showHostRisk(): void {
    if (this.needsDetection()) return;
    const hosts = buildHostScores(this.alerts, this.safeLog);
    if (hosts.length === 0) {
      this.print("No alerts, so no host is at risk.");
    } else {
      for (const line of formatHostTable(hosts)) this.print(line);
    }
    this.mark(7);
  }

  private showHeatmap(): void {
    if (this.needsDetection()) return;
    const scores = buildHostScores(this.alerts, this.safeLog);
    if (scores.length === 0) {
      this.print("No alerts to map.");
      this.mark(8);
      return;
    }
    const hosts: string[] = [];
    for (const score of scores) hosts.push(score.host);
    const heatmap = buildHeatmap(this.alerts, hosts, this.safeLog);
    for (const line of formatHeatmapGrid(heatmap, hosts)) this.print(line);
    let max = 0;
    const cells: number[][] = [];
    for (const row of heatmap) {
      const visible = row.slice(0, hosts.length);
      for (const value of visible) {
        if (value > max) max = value;
      }
      cells.push(visible);
    }
    this.lines.push({
      id: this.nextId,
      kind: "heatmap",
      text: "[coloured heatmap]",
      heat: { hosts, tactics: TACTICS.slice(), cells, max },
    });
    this.nextId++;
    this.mark(8);
  }

  // ---------- option 8: whitelist manager ----------

  private printWhitelist(): void {
    if (this.whitelist.length === 0) {
      this.print("Whitelist is empty.");
      return;
    }
    for (let i = 0; i < this.whitelist.length; i++) {
      const entry = this.whitelist[i];
      if (entry === undefined) continue;
      this.print(`  ${i + 1}. ${entry.user}, ${entry.ruleId}`);
    }
  }

  private saveWhitelistFile(): void {
    let text = "";
    for (const entry of this.whitelist) text += `${entry.user},${entry.ruleId}\n`;
    this.files["whitelist.txt"] = text;
  }

  private handleWhitelistMenu(raw: string): void {
    const choice = readMenuChoice(raw, 1, 4);
    if (!choice.ok) {
      this.print(choice.error, "error");
      return;
    }
    switch (choice.value) {
      case 1:
        this.printWhitelist();
        this.mark(9);
        this.printWhitelistMenu();
        return;
      case 2:
        this.mode = "whitelistUser";
        return;
      case 3:
        if (this.whitelist.length === 0) {
          this.print("Whitelist is empty. Nothing to remove.");
          this.printWhitelistMenu();
          return;
        }
        this.printWhitelist();
        this.mode = "whitelistRemove";
        return;
      default:
        this.backToMain();
        return;
    }
  }

  private handleWhitelistUser(raw: string): void {
    const user = raw.trim();
    if (user.length === 0 || user.indexOf(",") !== -1) {
      this.print("Invalid user. It cannot be empty or contain a comma.", "error");
      this.mode = "whitelist";
      this.printWhitelistMenu();
      return;
    }
    this.pendingUser = user;
    this.mode = "whitelistRule";
  }

  private handleWhitelistRule(raw: string): void {
    const text = raw.trim();
    this.mode = "whitelist";
    if (!isNumeric(text)) {
      this.print("Invalid rule ID. Enter a whole number. Entry not added.", "error");
      this.printWhitelistMenu();
      return;
    }
    const ruleId = toNumber(text);
    const found = binarySearchRule(sortRulesById(this.rules), ruleId);
    if (found.index < 0) {
      this.print(`Rule ${ruleId} does not exist in the loaded rules. Entry not added.`, "error");
    } else if (isWhitelisted(this.whitelist, this.pendingUser, ruleId)) {
      this.print("That entry is already in the whitelist.", "error");
    } else if (this.whitelist.length >= MAX_WHITELIST) {
      this.safeLog("[safe] index out of range prevented");
      this.print("Whitelist is full. Entry not added.", "error");
    } else {
      this.whitelist.push({ user: this.pendingUser, ruleId });
      this.saveWhitelistFile();
      this.print(`Added ${this.pendingUser}, ${ruleId}. Run detection again (option 3) to apply.`, "ok");
      this.mark(9);
    }
    this.pendingUser = "";
    this.printWhitelistMenu();
  }

  private handleWhitelistRemove(raw: string): void {
    const text = raw.trim();
    this.mode = "whitelist";
    if (!isNumeric(text)) {
      this.print("Invalid input. Enter the number of an entry. Nothing removed.", "error");
      this.printWhitelistMenu();
      return;
    }
    const index = toNumber(text) - 1;
    const entry = safeAt<WhitelistEntry | null>(this.whitelist, index, null, this.safeLog);
    if (entry === null) {
      this.print("No entry with that number. Nothing removed.", "error");
    } else {
      this.whitelist.splice(index, 1);
      this.saveWhitelistFile();
      this.print(`Removed ${entry.user}, ${entry.ruleId}. Run detection again (option 3) to apply.`, "ok");
      this.mark(9);
    }
    this.printWhitelistMenu();
  }

  // ---------- option 9: export ----------

  private exportReport(): void {
    if (this.needsDetection()) return;
    const sorted = bubbleSortAlerts(this.alerts).sorted;
    const scores = buildHostScores(this.alerts, this.safeLog);
    const hosts: string[] = [];
    for (const score of scores) hosts.push(score.host);
    const heatmap = buildHeatmap(this.alerts, hosts, this.safeLog);
    const content = buildReport({
      eventsFile: this.loadedEventsFile,
      eventCount: this.events.length,
      ruleCount: this.rules.length,
      whitelistCount: this.whitelist.length,
      sortedAlerts: sorted,
      counts: countByLevel(this.alerts, this.safeLog),
      hostScores: scores,
      heatmapLines: formatHeatmapGrid(heatmap, hosts),
      suppressed: this.suppressed,
      badEventLines: this.badEventLines,
      badRuleLines: this.badRuleLines,
      badWhitelistLines: this.badWhitelistLines,
    });
    this.print("----- report.txt -----", "dim");
    const reportLines = content.split("\n");
    for (let i = 0; i < reportLines.length - 1; i++) {
      this.print(safeAt(reportLines, i, ""));
    }
    this.print("----- end of preview -----", "dim");
    this.print("Report written to report.txt (download started).", "ok");
    this.download = { name: "report.txt", content };
    this.mark(10);
  }
}
