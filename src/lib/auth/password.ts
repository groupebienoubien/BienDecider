import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const format = "scrypt$15$8$1";
const options = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

export function validPasswordLength(password: string): boolean {
  const length = [...password].length;
  return length >= 8 && length <= 200;
}

function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 64, options, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  if (!validPasswordLength(password)) throw new RangeError("Invalid password length.");
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return `${format}$${salt.toString("base64url")}$${key.toString("base64url")}`;
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  if (!validPasswordLength(password) || !hash.startsWith(`${format}$`)) return false;
  const [encodedSalt, encodedKey, extra] = hash.slice(format.length + 1).split("$");
  if (!encodedSalt || !encodedKey || extra !== undefined) return false;
  const salt = Buffer.from(encodedSalt, "base64url");
  const key = Buffer.from(encodedKey, "base64url");
  if (salt.length !== 16 || key.length !== 64 ||
      salt.toString("base64url") !== encodedSalt || key.toString("base64url") !== encodedKey) return false;
  return timingSafeEqual(await derive(password, salt), key);
}
