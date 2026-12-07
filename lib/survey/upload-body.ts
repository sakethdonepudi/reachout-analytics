import "server-only";
import { gunzipSync } from "node:zlib";
import type { SurveyData } from "./types";

export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

export function gunzipSurveyUpload(buffer: Buffer): Buffer {
  const raw = gunzipSync(buffer, { maxOutputLength: MAX_UPLOAD_BYTES });
  if (raw.length > MAX_UPLOAD_BYTES) throw new Error("That file is larger than 15 MB after decompression.");
  return raw;
}

export function uploadWarning(state: string, data: SurveyData): string | undefined {
  return state === "karnataka" && !data.tracker ? "Uploaded, but the Live Tracker data was not found." : undefined;
}
