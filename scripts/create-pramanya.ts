/**
 * One-off production account for the Pramanya Strategy client.
 *
 * Run with a production connection string in MONGODB_URI:
 *   MONGODB_URI="..." npx tsx --conditions react-server scripts/create-user1.ts
 *
 * The script refuses to touch an existing user1. It never sets or prints a
 * password: the account is created with an unusable hash and must be given a
 * temporary password by an owner before first sign-in.
 */
import { randomBytes, randomUUID } from "node:crypto";
import { hash } from "@node-rs/argon2";
import { MongoClient } from "mongodb";

const USERNAME = "pramanya";
const DISPLAY_NAME = "Pramanya Strategy";
const POLICY = "ka-client";
const ARGON = { memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const;

type UserRow = { _id: string; [key: string]: unknown };

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error("MONGODB_URI is required. Nothing was changed.");
    process.exitCode = 1;
    return;
  }
  const client = new MongoClient(uri, { maxPoolSize: 2 });
  try {
    await client.connect();
    const users = client.db(process.env.MONGODB_DB || "reachout").collection<UserRow>("users");
    await users.createIndex({ username: 1 }, { unique: true }).catch(() => {});
    const existing = await users.findOne({ username: USERNAME });
    if (existing) {
      console.error(`${USERNAME} already exists. Nothing was changed.`);
      process.exitCode = 1;
      return;
    }
    const now = new Date();
    // The generated secret is hashed immediately and never printed or stored.
    const discarded = randomBytes(32).toString("base64url");
    const passwordHash = await hash(discarded, ARGON);
    await users.insertOne({
      _id: randomUUID(),
      username: USERNAME,
      displayName: DISPLAY_NAME,
      organisation: null,
      role: "client",
      passwordHash,
      totpSecret: null,
      totpEnabled: false,
      totpRequired: false,
      recoveryCodes: [],
      lastTotpStep: null,
      status: "active",
      mustChangePassword: true,
      viewPolicy: POLICY,
      failedLogins: 0,
      lockedUntil: null,
      createdBy: null,
      createdAt: now,
      lastLoginAt: null,
      lastLoginDevice: null,
      knownDevices: [],
    });
    console.log(`${USERNAME} created, policy ${POLICY}, password not set`);
  } catch (error) {
    if (typeof error === "object" && error && "code" in error && (error as { code?: number }).code === 11000) {
      console.error(`${USERNAME} already exists. Nothing was changed.`);
    } else {
      console.error(error instanceof Error ? error.message : "The account could not be created.");
    }
    process.exitCode = 1;
  } finally {
    await client.close().catch(() => {});
  }
}

void main();
