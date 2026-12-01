// constants.ts - every "magic number" of the program lives here.

// Array capacities (fixed-size arrays in the C++ version).
export const MAX_EVENTS = 500;
export const MAX_RULES = 100;
export const MAX_WHITELIST = 100;
export const MAX_ALERTS = 1000;
export const MAX_HOSTS = 10;

// Severity levels.
export const LEVEL_COUNT = 4;
export const LEVEL_NAMES: readonly string[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];
// Risk points per level, indexed by Level: LOW 1, MEDIUM 3, HIGH 5, CRITICAL 10.
export const RISK_POINTS: readonly number[] = [1, 3, 5, 10];

// Host risk thresholds.
export const CHAIN_MIN_TACTICS = 3;
export const ISOLATE_SCORE = 15;
export const INVESTIGATE_SCORE = 10;

// MITRE ATT&CK tactics (rows of the heatmap).
export const TACTICS: readonly string[] = [
  "Reconnaissance",
  "Resource Development",
  "Initial Access",
  "Execution",
  "Persistence",
  "Privilege Escalation",
  "Defense Evasion",
  "Credential Access",
  "Discovery",
  "Lateral Movement",
  "Collection",
  "Command and Control",
  "Exfiltration",
  "Impact",
];
export const TACTIC_COUNT = 14;

// File formats.
export const EVENT_FIELDS = 6;
export const RULE_FIELDS = 7;
export const WHITELIST_FIELDS = 2;
export const NO_KEYWORD = "-";

// Menu ranges.
export const MENU_MIN = 1;
export const MENU_MAX = 10;

// Message printed when a bounds check triggers.
export const SAFE_MESSAGE = "[safe] index out of range prevented";
