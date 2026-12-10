import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import createEngine, { type EngineModule } from "@/lib/hunter/cpp/engine";
import { CppSession } from "@/lib/hunter/cpp-session";
import { Session } from "@/lib/hunter/session";
import { runTestCase, TEST_CASES } from "@/lib/hunter/testcases";

let engine: EngineModule;
beforeAll(async () => {
  engine = await createEngine({
    locateFile: (path) => `/wasm/${path}`,
    wasmBinary: new Uint8Array(readFileSync("public/wasm/engine.wasm")),
  });
});

describe("C++ browser console", () => {
  it.each(TEST_CASES.map((test) => [test.name, test] as const))("passes shared case: %s", (_name, test) => {
    expect(runTestCase(test, () => new CppSession(engine)).failures).toEqual([]);
  });

  it("matches the original console through sorting, search, host risk, heatmap and report export", () => {
    const cpp = new CppSession(engine);
    const original = new Session();
    const inputs = ["1", "2", "3", "4", "1", "4", "2", "5", "1", "win10-pc", "2", "100203", "3", "6", "7", "9", "10"];
    for (const input of inputs) {
      cpp.submit(input);
      original.submit(input);
      expect(cpp.lines).toEqual(original.lines);
      expect(cpp.prompt).toBe(original.prompt);
      expect(cpp.takeDownload()).toEqual(original.takeDownload());
    }
    expect(cpp.exited).toBe(true);
    cpp.dispose();
  });

  it("loads edited events on the next load, not immediately", () => {
    const cpp = new CppSession(engine);
    cpp.submit("1");
    cpp.files["events.csv"] = "10:00:00,custom-host,test,42,analyst,custom detail\n";
    cpp.submit("5"); cpp.submit("1"); cpp.submit("custom-host");
    expect(cpp.outputText()).toContain('Not found: no event matches "custom-host".');
    cpp.submit("3"); cpp.submit("1"); cpp.submit("5"); cpp.submit("1"); cpp.submit("custom-host");
    expect(cpp.outputText()).toContain('1 match(es) for "custom-host":');
    cpp.dispose();
  });

  it("persists whitelist additions in the editable whitelist file", () => {
    const cpp = new CppSession(engine);
    for (const input of ["2", "8", "2", "ali", "100202"]) cpp.submit(input);
    expect(cpp.files["whitelist.txt"]).toBe("it-admin,100202\nali,100202\n");
    cpp.dispose();
  });
});
