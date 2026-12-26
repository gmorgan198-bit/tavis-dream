/** The problem report lives in index.html, so it works even when this file cannot load. */
interface Trouble { log: string[]; note(what: string, why: unknown): void; fail(what: string, why: unknown): void; show(title: string, advice: string): void; text(): string }
export const trouble = (window as unknown as { trouble: Trouble }).trouble;
