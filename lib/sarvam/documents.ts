import "server-only";
import { pagesToText, tidy, type Page } from "../text";
import { sarvam } from "./client";

export type SourceFile = { data: Uint8Array; filename: string; contentType: string };

/** Document AI: starts reading a PDF or photos of book pages. Returns the job id. */
export async function startParse(files: SourceFile[], language: string): Promise<string> {
  const job = await sarvam().docAi.parse({
    file: files,
    language,
    output_format: "md",
    digital_text: true, // use a PDF's own text when it has any, OCR when it doesn't
    auto_orient: true, // phone photos are often sideways
  });
  return job.job_id;
}

export type ParseProgress =
  | { state: "running"; done: number; total: number }
  | { state: "failed"; message: string }
  | { state: "done"; text: string };

/** Document AI: checks a job, and returns the cleaned chapter text once it finishes. */
export async function checkParse(jobId: string): Promise<ParseProgress> {
  const job = await sarvam().docAi.getStatus(jobId);
  if (job.status === "failed" || job.status === "rejected") {
    return { state: "failed", message: job.error?.message ?? "Document AI could not read this file." };
  }
  if (job.status !== "completed" && job.status !== "partially_completed") {
    return { state: "running", done: job.usage?.pages_processed ?? 0, total: job.usage?.pages_total ?? 0 };
  }
  const results = await sarvam().docAi.getResults(jobId);
  const documents = "documents" in results ? (results.documents as { pages?: Page[] }[]) : [];
  return { state: "done", text: tidy(pagesToText(documents.flatMap((d) => d.pages ?? []))) };
}
