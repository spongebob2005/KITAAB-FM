import type { Metadata } from "next";
import { Player } from "@/components/player";

export const metadata: Metadata = { title: "Episode" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ part?: string | string[] }> };

export default async function EpisodePage({ params, searchParams }: Props) {
  const { id } = await params;
  const { part } = await searchParams;
  return <Player key={`${id} ${part}`} id={id} part={typeof part === "string" && /^\d{1,2}$/.test(part) ? Number(part) : undefined} />;
}
