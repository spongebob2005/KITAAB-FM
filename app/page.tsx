import { Composer } from "@/components/composer";
import { RecallBand } from "@/components/recall-band";
import { SAMPLES } from "@/lib/samples";

export default async function Home({ searchParams }: { searchParams: Promise<{ chapter?: string | string[] }> }) {
  const { chapter } = await searchParams;
  const samples = SAMPLES.map(({ id, title, about }) => ({ id, title, about }));
  return (
    <>
      <Composer samples={samples} initialChapter={typeof chapter === "string" ? chapter : null} />
      <RecallBand />
    </>
  );
}
