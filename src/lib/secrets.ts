import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import * as webpushNS from "web-push";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const webpush: typeof webpushNS = (webpushNS as any).default ?? webpushNS;

export const STORAGE_DIR = process.env.STORAGE_DIR || path.join(process.cwd(), "storage");

type Secrets = { encKey: string; vapidPublic: string; vapidPrivate: string };
let cached: Secrets | null = null;

/** Server-side secrets are generated once and kept in the storage dir (never in the DB, never public). */
export function getSecrets(): Secrets {
  if (cached) return cached;
  fs.mkdirSync(STORAGE_DIR, { recursive: true });
  const file = path.join(STORAGE_DIR, ".secrets.json");
  let data: Partial<Secrets> = {};
  try {
    data = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {}
  let changed = false;
  if (!data.encKey) {
    data.encKey = crypto.randomBytes(32).toString("hex");
    changed = true;
  }
  if (!data.vapidPublic || !data.vapidPrivate) {
    const k = webpush.generateVAPIDKeys();
    data.vapidPublic = k.publicKey;
    data.vapidPrivate = k.privateKey;
    changed = true;
  }
  if (changed) fs.writeFileSync(file, JSON.stringify(data), { mode: 0o600 });
  cached = {
    encKey: process.env.ENCRYPTION_KEY || data.encKey!,
    vapidPublic: process.env.VAPID_PUBLIC_KEY || data.vapidPublic!,
    vapidPrivate: process.env.VAPID_PRIVATE_KEY || data.vapidPrivate!,
  };
  return cached;
}

function key(): Buffer {
  return crypto.createHash("sha256").update(getSecrets().encKey).digest();
}

export function encrypt(plain: string | null | undefined): string | null {
  if (!plain) return null;
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv.toString("base64"), c.getAuthTag().toString("base64"), enc.toString("base64")].join(".");
}

export function decrypt(payload: string | null | undefined): string {
  if (!payload) return "";
  try {
    const [iv, tag, data] = payload.split(".").map((p) => Buffer.from(p, "base64"));
    const d = crypto.createDecipheriv("aes-256-gcm", key(), iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(data), d.final()]).toString("utf8");
  } catch {
    return "";
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  try {
    const [, saltHex, hashHex] = stored.split("$");
    const hash = crypto.scryptSync(password, Buffer.from(saltHex, "hex"), 64, { N: 16384, r: 8, p: 1 });
    const expected = Buffer.from(hashHex, "hex");
    return expected.length === hash.length && crypto.timingSafeEqual(hash, expected);
  } catch {
    return false;
  }
}
