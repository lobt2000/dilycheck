import { exampleParticipants } from './exampleReceipt';

export type GroupSetup =
  | { kind: 'none' }
  | { kind: 'create'; canReuse: boolean; previousNames: string[] }
  | { kind: 'choose'; previousNames: string[] };

export function namesForNewSplit(keepNames: string[]): string[] {
  return uniquePersonNames(keepNames);
}

export function uniquePersonNames(names: string[]): string[] {
  const seen = new Set<string>();
  const next: string[] = [];
  for (const raw of names) {
    const name = raw.trim();
    if (!name || seen.has(name)) continue;
    seen.add(name);
    next.push(name);
  }
  return next;
}

export function isSeededExampleGroup(names: string[]): boolean {
  if (names.length !== exampleParticipants.length) return false;
  return names.every((name, index) => name === exampleParticipants[index].name);
}

export function groupSetupForNewSplit(
  previousNames: string[],
): { kind: 'create' } | { kind: 'choose'; previousNames: string[] } {
  const previous = uniquePersonNames(previousNames);
  if (previous.length === 0) return { kind: 'create' };
  return { kind: 'choose', previousNames: previous };
}

export function needsGroupSetup(split: { itemCount: number; peopleCount: number } | null): boolean {
  return !!split && split.itemCount > 0 && split.peopleCount === 0;
}

export function usablePreviousNames(source: string | undefined, names: string[]): string[] {
  if (!source || source === 'example') return [];
  const previous = uniquePersonNames(names);
  if (previous.length === 0 || isSeededExampleGroup(previous)) return [];
  return previous;
}
