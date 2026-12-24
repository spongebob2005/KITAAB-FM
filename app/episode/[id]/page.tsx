import type { Metadata } from "next";
import { Player } from "@/components/player";

export const metadata: Metadata = { title: "Episode" };

export default async function EpisodePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Player key={id} id={id} />;
}
