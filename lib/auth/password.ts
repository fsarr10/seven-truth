import { hash, verify } from '@node-rs/argon2';

const ARGON2_OPTIONS = {
  memoryCost: 19456,
  timeCost: 2,
  outputLen: 32,
  parallelism: 1,
};

export async function hashPassword(plainText: string): Promise<string> {
  if (!plainText || plainText.length < 8) {
    throw new Error('Le mot de passe doit contenir au moins 8 caractères.');
  }
  return hash(plainText, ARGON2_OPTIONS);
}

export async function verifyPassword(
  passwordHash: string,
  plainText: string
): Promise<boolean> {
  if (!passwordHash || !plainText) return false;
  try {
    return await verify(passwordHash, plainText);
  } catch {
    return false;
  }
}
