import type { ConsoleLine, Download, FileName } from "./session";
import { SAMPLE_EVENTS, SAMPLE_EVENTS_BAD, SAMPLE_RULES, SAMPLE_WHITELIST } from "./samples";
import type { EngineModule } from "./cpp/engine";

export interface ConsoleSession {
  files: Record<FileName, string>;
  useBadEvents: boolean;
  simulateMissing: boolean;
  lines: ConsoleLine[];
  readonly prompt: string;
  readonly exited: boolean;
  readonly eventsFileName: FileName;
  submit(raw: string): void;
  takeDownload(): Download | null;
  outputText(): string;
  dispose?(): void;
}

interface Snapshot {
  files: Record<FileName, string>;
  lines: ConsoleLine[];
  prompt: string;
  exited: boolean;
  download: Download | null;
}

// Loaded only by an effect; the Wasm binary never enters the server bundle.
let modulePromise: Promise<EngineModule> | undefined;
export function loadCppEngine(): Promise<EngineModule> {
  if (!modulePromise) {
    modulePromise = import("./cpp/engine.js")
      .then(({ default: createEngine }) => createEngine({ locateFile: (path) => `${import.meta.env.BASE_URL}wasm/${path}` }))
      .catch((error: unknown) => { modulePromise = undefined; throw error; });
  }
  return modulePromise;
}

export class CppSession implements ConsoleSession {
  files: Record<FileName, string> = {
    "events.csv": SAMPLE_EVENTS,
    "events_bad.csv": SAMPLE_EVENTS_BAD,
    "rules.txt": SAMPLE_RULES,
    "whitelist.txt": SAMPLE_WHITELIST,
  };
  useBadEvents = false;
  simulateMissing = false;
  lines: ConsoleLine[] = [];
  prompt = "";
  exited = false;
  private download: Download | null = null;
  private pointer: number;

  constructor(private engine: EngineModule) {
    const pointer = engine.ccall("hunter_create", "number", ["string"], [this.config()]);
    if (typeof pointer !== "number" || pointer === 0) throw new Error("The C++ console could not start.");
    this.pointer = pointer;
    this.read();
  }

  get eventsFileName(): FileName { return this.useBadEvents ? "events_bad.csv" : "events.csv"; }
  private config(): string {
    return JSON.stringify({ files: this.files, useBadEvents: this.useBadEvents, simulateMissing: this.simulateMissing });
  }
  private read(): void {
    const value = this.engine.ccall("hunter_snapshot", "string", ["number"], [this.pointer]);
    if (typeof value !== "string") throw new Error("The C++ console returned no output.");
    const snapshot = JSON.parse(value) as Snapshot;
    this.lines = snapshot.lines;
    this.files = snapshot.files;
    this.prompt = snapshot.prompt;
    this.exited = snapshot.exited;
    this.download = snapshot.download;
  }
  submit(raw: string): void {
    if (this.pointer === 0) throw new Error("The C++ console has been closed.");
    this.engine.ccall("hunter_submit", null, ["number", "string", "string"], [this.pointer, raw, this.config()]);
    this.read();
  }
  takeDownload(): Download | null { const file = this.download; this.download = null; return file; }
  outputText(): string { return this.lines.map((line) => line.text).join("\n"); }
  dispose(): void {
    if (this.pointer === 0) return;
    this.engine.ccall("hunter_delete", null, ["number"], [this.pointer]);
    this.pointer = 0;
  }
}
