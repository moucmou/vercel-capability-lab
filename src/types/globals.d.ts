export {};

declare global {
  var __CAP_INSTRUMENTATION__:
    | { loadedAt: string; runtime: string }
    | undefined;
}
