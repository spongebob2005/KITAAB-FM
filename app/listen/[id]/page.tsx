import type { Metadata } from "next";
import { Player } from "@/components/player";
import { languageOf } from "@/lib/config";
import { listenerOf, SAMPLE_TAPE, sharedEpisode } from "@/lib/episode-view";

type Props = { params: Promise<{ id: string }> };

/** The title shows in the preview when a link is sent to a friend. Search engines are asked to leave it alone. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const shared = id === SAMPLE_TAPE.id ? null : await sharedEpisode(id).catch(() => null);
  const tape = id === SAMPLE_TAPE.id ? SAMPLE_TAPE : shared?.episode;
  if (!tape) return { title: "Tape", robots: { index: false } };
  const title = tape.title ?? shared?.chapter.title ?? "Tape";
  const from = shared && (await listenerOf(shared.owner).catch(() => null));
  const description = `${from ? `From ${from.name}: a` : "A"} ${tape.minutes}-minute tape in ${languageOf(tape.language).name}. Two hosts talk a chapter through.`;
  return { title, description, robots: { index: false }, openGraph: { title, description, siteName: "Kitaab FM" } };
}

export default async function ListenPage({ params }: Props) {
  const { id } = await params;
  return <Player key={id} id={id} guest />;
}
