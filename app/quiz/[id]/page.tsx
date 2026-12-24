import type { Metadata } from "next";
import { Quiz } from "@/components/quiz";

export const metadata: Metadata = { title: "Recall quiz" };

export default async function QuizPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Quiz key={id} chapterId={id} />;
}
