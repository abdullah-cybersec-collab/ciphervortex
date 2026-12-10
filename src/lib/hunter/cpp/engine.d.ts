export interface EngineModule {
  ccall(name: string, result: "number" | "string" | null, types: string[], args: (string | number)[]): number | string | null;
}
export default function createEngine(options: {
  locateFile: (path: string) => string;
  wasmBinary?: Uint8Array;
}): Promise<EngineModule>;