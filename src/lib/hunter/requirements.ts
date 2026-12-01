// requirements.ts - the R1-R10 checklist. Each one is ticked by the session
// when the matching feature is used in the console.

export interface Requirement {
  id: number;
  title: string;
  how: string;
}

export const REQUIREMENTS: Requirement[] = [
  { id: 1, title: "Menu loop with validated input", how: "Enter any valid menu choice" },
  { id: 2, title: "Load events and skip malformed lines", how: "Option 1" },
  { id: 3, title: "Load rules and whitelist", how: "Option 2" },
  { id: 4, title: "Detection with whitelist suppression", how: "Option 3" },
  { id: 5, title: "Sort alerts (bubble / insertion sort)", how: "Option 4" },
  { id: 6, title: "Search (linear / binary search)", how: "Option 5" },
  { id: 7, title: "Host risk score and attack chain", how: "Option 6" },
  { id: 8, title: "Tactic x host heatmap (2-D array)", how: "Option 7" },
  { id: 9, title: "Manage whitelist", how: "Option 8" },
  { id: 10, title: "Export report to a file", how: "Option 9" },
];
