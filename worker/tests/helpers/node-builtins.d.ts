declare module 'node:child_process' {
  export function execFileSync(
    file: string,
    args: readonly string[],
    options: { input?: string; encoding: 'utf-8' },
  ): string
}

declare module 'node:fs' {
  export function mkdtempSync(prefix: string): string
  export function rmSync(path: string, options?: { recursive?: boolean; force?: boolean }): void
}

declare module 'node:os' {
  export function tmpdir(): string
}

declare module 'node:path' {
  export function join(...paths: string[]): string
}
