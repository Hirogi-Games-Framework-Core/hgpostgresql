// Minimal typings for the FXServer Node runtime globals this resource uses.

declare function GetConvar(name: string, defaultValue: string): string;
declare function GetCurrentResourceName(): string;

// The FXServer Node runtime exposes the export-registration function as a
// global, but inside a CommonJS module the local `exports` object shadows it,
// so it must be reached via globalThis.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare type RegisterExport = (exportName: string, fn: (...args: any[]) => unknown) => void;
