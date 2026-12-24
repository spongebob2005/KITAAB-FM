import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-6xl px-5 pt-16">
      <h1 className="display text-4xl">No station here</h1>
      <p className="mt-4">
        This page doesn&apos;t exist. <Link className="link" href="/">Start a new chapter</Link> or{" "}
        <Link className="link" href="/library">open your library</Link>.
      </p>
    </div>
  );
}
