import { ownEpisode, route } from "@/lib/api";
import { db, rows, signAudio } from "@/lib/db";
import type { SavedDoubt } from "@/lib/views";

type Row = { id: string; question_text: string; answer_text: string; answer_audio_url: string | null };

/** Everything the listener has asked about this tape, newest first. */
export const GET = route(async (_request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { episode } = await ownEpisode((await params).id);
  const doubts = await rows<Row[]>(
    db()
      .from("doubts")
      .select("id, question_text, answer_text, answer_audio_url")
      .eq("episode_id", episode.id)
      .order("created_at", { ascending: false })
      .limit(50),
  );
  const urls = await signAudio(doubts.map((d) => d.answer_audio_url));
  const view: SavedDoubt[] = doubts.map((d) => ({
    id: d.id,
    question: d.question_text,
    answer: d.answer_text,
    url: urls.get(d.answer_audio_url ?? "") ?? null,
  }));
  return Response.json(view);
});
