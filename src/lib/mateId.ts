import { randomInt } from "crypto";

/**
 * Unambiguous 31-character alphabet excluding visually confusing glyphs:
 * 0, O, 1, I, L
 */
export const MATE_ID_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const MATE_ID_LENGTH = 6;
const ROOM_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

export function generateCandidateMateId(): string {
  let result = "";
  for (let i = 0; i < MATE_ID_LENGTH; i++) {
    result += MATE_ID_ALPHABET[randomInt(0, MATE_ID_ALPHABET.length)];
  }
  return result;
}

export function normalizeMateId(input: string): string {
  return input.trim().toUpperCase();
}

export function isValidMateId(input: string): boolean {
  const normalized = normalizeMateId(input);
  if (normalized.length !== MATE_ID_LENGTH) return false;
  for (const ch of normalized) {
    if (!MATE_ID_ALPHABET.includes(ch)) return false;
  }
  return true;
}

export async function generateUniqueMateId(
  existsCheck: (candidate: string) => Promise<boolean>,
  maxAttempts = 25
): Promise<string> {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const candidate = generateCandidateMateId();
    const exists = await existsCheck(candidate);
    if (!exists) {
      return candidate;
    }
  }
  throw new Error("Failed to generate a unique 6-character mateId after maximum retries.");
}

export function generateRoomCode(): string {
  let part1 = "";
  let part2 = "";
  for (let i = 0; i < 4; i++) {
    part1 += ROOM_ALPHABET[randomInt(0, ROOM_ALPHABET.length)];
  }
  for (let i = 0; i < 3; i++) {
    part2 += ROOM_ALPHABET[randomInt(0, ROOM_ALPHABET.length)];
  }
  return `mm-${part1}-${part2}`;
}

export function extractRoomCode(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/(mm-[a-z0-9]{4}-[a-z0-9]{3})/i);
  if (match) return match[1].toLowerCase();
  return trimmed.toLowerCase();
}
