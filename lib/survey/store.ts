import "server-only";
import { unstable_cache, revalidateTag } from "next/cache";
import { getMongo } from "@/lib/mongodb";
import type { SurveyData } from "./types";
import type { KaTrackerData } from "./ka-tracker";

const COLLECTION = "survey_dashboards";
const TRACKER_COLLECTION = "survey_trackers";
const MAX_DOC_BYTES = 15 * 1024 * 1024;

type SurveyDoc = {
  state: string;
  version: number;
  uploadedAt: string;
  active: boolean;
  fileName?: string;
  uploadedBy?: string;
  trackerStored?: boolean;
  data: SurveyData;
};
type SurveyTrackerDoc = { state: string; version: number; tracker: KaTrackerData; bytes: number };
export type SurveyVersionRow = { version: number; fileName: string; uploadedAt: string; uploadedBy?: string; active: boolean };

async function db() {
  const promise = getMongo();
  if (!promise) return null;
  return (await promise).db(process.env.MONGODB_DB || "reachout");
}

export async function getActiveSurvey(state: string): Promise<SurveyDoc | null> {
  const database = await db();
  if (!database) return null;
  try {
    return await database.collection<SurveyDoc>(COLLECTION).findOne({ state, active: true }, { projection: { _id: 0 } });
  } catch {
    return null;
  }
}

export function getSurveyCached(state: string) {
  return unstable_cache(() => getActiveSurvey(state), ["survey-dashboard", state], { tags: [`survey:${state}`] })();
}

/** The Live Tracker is kept in its own document so the dashboard stays under MongoDB's 16 MB limit. */
export async function getSurveyTracker(state: string, version: number): Promise<KaTrackerData | null> {
  const database = await db();
  if (!database) return null;
  const record = await database.collection<SurveyTrackerDoc>(TRACKER_COLLECTION).findOne({ state, version }, { projection: { _id: 0, tracker: 1 } });
  return record?.tracker ?? null;
}

export async function listSurveyVersions(state: string, limit = 10): Promise<SurveyVersionRow[]> {
  const database = await db();
  if (!database) return [];
  const rows = await database.collection<SurveyDoc>(COLLECTION).find({ state }, { projection: { data: 0 } }).sort({ version: -1 }).limit(limit).toArray();
  return rows.map((row) => ({ version: row.version, fileName: row.fileName ?? "dashboard.html", uploadedAt: row.uploadedAt, uploadedBy: row.uploadedBy, active: Boolean(row.active) }));
}

function assertDocumentSize(value: unknown, label: string) {
  const bytes = Buffer.byteLength(JSON.stringify(value), "utf8");
  if (bytes > MAX_DOC_BYTES) throw new Error(`${label} is ${(bytes / 1024 / 1024).toFixed(1)} MB, over MongoDB's 16 MB document limit.`);
  return bytes;
}

export async function publishSurvey(state: string, fileName: string, data: SurveyData, uploadedBy = "Owner") {
  const database = await db();
  if (!database) throw new Error("Database not configured");
  const collection = database.collection<SurveyDoc>(COLLECTION);
  const latest = await collection.find({ state }).sort({ version: -1 }).limit(1).next();
  const version = (latest?.version ?? 0) + 1;
  const { tracker, ...rest } = data;
  assertDocumentSize(rest, "Survey dashboard");
  const trackerBytes = tracker ? assertDocumentSize(tracker, "Karnataka Live Tracker") : 0;
  await collection.updateMany({ state, active: true }, { $set: { active: false } });
  await collection.insertOne({
    state,
    version,
    fileName,
    uploadedAt: new Date().toISOString(),
    uploadedBy,
    active: true,
    trackerStored: Boolean(tracker),
    data: rest as SurveyData,
  });
  if (tracker) {
    await database.collection<SurveyTrackerDoc>(TRACKER_COLLECTION).updateOne(
      { state, version },
      { $set: { state, version, tracker, bytes: trackerBytes } },
      { upsert: true },
    );
  }
  try {
    revalidateTag(`survey:${state}`);
  } catch {
    /* seed scripts run outside a request */
  }
  return version;
}

export async function rollbackSurvey(state: string, version: number) {
  const database = await db();
  if (!database) throw new Error("Database not configured");
  const collection = database.collection<SurveyDoc>(COLLECTION);
  const target = await collection.findOne({ state, version });
  if (!target) throw new Error("That survey version does not exist.");
  await collection.updateMany({ state }, { $set: { active: false } });
  await collection.updateOne({ state, version }, { $set: { active: true } });
  try {
    revalidateTag(`survey:${state}`);
  } catch {
    /* seed scripts run outside a request */
  }
  return true;
}
