import crypto from "crypto";
import { getDb } from "../lib/mongo.js";
import { redis } from "../lib/redis.js";

const SESSION_TTL_SECONDS = 60 * 60 * 8;

function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const derivedKey = crypto
    .scryptSync(password, salt, 64)
    .toString("hex");

  return `${salt}:${derivedKey}`;
}

function verifyPassword(password, storedHash) {
  const [salt, expectedHash] = storedHash.split(":");
  const derivedKey = crypto.scryptSync(password, salt, 64).toString("hex");

  return crypto.timingSafeEqual(
    Buffer.from(expectedHash, "hex"),
    Buffer.from(derivedKey, "hex")
  );
}

async function writeSession(sessionToken, officer) {
  const payload = {
    officerId: officer.id,
    officerName: officer.name,
    email: officer.email,
    constituencyId: officer.constituency_id,
    loggedInAt: new Date().toISOString()
  };

  await redis.set(
    `officer:session:${sessionToken}`,
    JSON.stringify(payload),
    "EX",
    SESSION_TTL_SECONDS
  );

  return payload;
}

export async function registerOfficer({ name, email, password, constituencyId }) {
  const db = await getDb();
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedName = name.trim();

  const existingOfficer = await db
    .collection("officers")
    .findOne({ email: normalizedEmail });

  if (existingOfficer) {
    throw new Error("An officer account with this email already exists.");
  }

  const officerCount = await db.collection("officers").countDocuments();
  const officer = {
    id: officerCount + 1,
    name: normalizedName,
    email: normalizedEmail,
    constituency_id: Number(constituencyId),
    password_hash: hashPassword(password),
    created_at: new Date().toISOString()
  };

  await db.collection("officers").insertOne(officer);

  const sessionToken = `session-${crypto.randomUUID()}`;
  const session = await writeSession(sessionToken, officer);

  return {
    sessionToken,
    officer: {
      officerId: session.officerId,
      officerName: session.officerName,
      email: session.email,
      constituencyId: session.constituencyId
    }
  };
}

export async function loginOfficer({ email, password }) {
  const db = await getDb();
  const normalizedEmail = email.trim().toLowerCase();

  const officer = await db
    .collection("officers")
    .findOne({ email: normalizedEmail });

  if (!officer || !verifyPassword(password, officer.password_hash)) {
    throw new Error("Invalid email or password.");
  }

  const sessionToken = `session-${crypto.randomUUID()}`;
  const session = await writeSession(sessionToken, officer);

  return {
    sessionToken,
    officer: {
      officerId: session.officerId,
      officerName: session.officerName,
      email: session.email,
      constituencyId: session.constituencyId
    }
  };
}

export async function getOfficerSession(sessionToken) {
  if (!sessionToken) {
    return null;
  }

  const session = await redis.get(`officer:session:${sessionToken}`);
  return session ? JSON.parse(session) : null;
}

export async function deleteOfficerSession(sessionToken) {
  if (!sessionToken) {
    return;
  }

  await redis.del(`officer:session:${sessionToken}`);
}
