declare module '*/generated/engine.js' {
  export interface EngineModule {
    HEAPF32: Float32Array;
    cwrap(name: string, result: 'string' | 'number' | null, args: ('string' | 'number')[]): never;
  }
  export default function create(options?: { wasmBinary?: ArrayBufferLike }): Promise<EngineModule>;
}
