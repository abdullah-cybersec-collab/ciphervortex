// types.ts - data shapes shared by the whole program (mirrors the C++ structs).

// Severity of a rule or alert. The numeric value is also the array index
// used by RISK_POINTS, LEVEL_NAMES and countByLevel.
export enum Level {
  LOW = 0,
  MEDIUM = 1,
  HIGH = 2,
  CRITICAL = 3,
}

// One line of events.csv: HH:MM:SS,host,source,event_id,user,detail
export interface Event {
  time: string;
  host: string;
  source: string;
  eventId: number;
  user: string;
  detail: string;
}

// One line of rules.txt: id,level,technique,tactic,event_id,keyword,description
export interface Rule {
  id: number;
  level: Level;
  technique: string;
  tactic: string;
  eventId: number;
  keyword: string;
  description: string;
}

// One line of whitelist.txt: user,rule_id
export interface WhitelistEntry {
  user: string;
  ruleId: number;
}

// An alert raised when an event matches a rule and is not whitelisted.
export interface Alert {
  level: Level;
  time: string;
  host: string;
  ruleId: number;
  technique: string;
  tactic: string;
  user: string;
  description: string;
}

// Result of reading one file: the good records plus the bad line numbers.
export interface LoadResult<T> {
  items: T[];
  badLines: number[];
  truncated: boolean;
}

export interface MenuChoice {
  ok: boolean;
  value: number;
  error: string;
}

export interface DetectionResult {
  alerts: Alert[];
  suppressed: Alert[];
}

export interface SortResult {
  sorted: Alert[];
  comparisons: number;
  moves: number;
}

export interface EventSearchResult {
  matches: Event[];
  comparisons: number;
}

export interface RuleSearchResult {
  index: number;
  steps: number;
}

export interface HostScore {
  host: string;
  alertCount: number;
  score: number;
  tactics: string[];
  status: string;
  chain: boolean;
}

export interface ReportInput {
  eventsFile: string;
  eventCount: number;
  ruleCount: number;
  whitelistCount: number;
  sortedAlerts: Alert[];
  counts: number[];
  hostScores: HostScore[];
  heatmapLines: string[];
  suppressed: Alert[];
  badEventLines: number[];
  badRuleLines: number[];
  badWhitelistLines: number[];
}

// Called whenever a bounds check stops an out-of-range array access.
export type SafeLog = (message: string) => void;
