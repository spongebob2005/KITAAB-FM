import Link from "next/link";

export default function NotFound() {
  return (
    <div className="page grow pt-16 pb-16">
      <h1 className="display text-4xl">No tape here</h1>
      <p className="mt-4">
        This page doesn&apos;t exist. <Link className="link" href="/">Make a new tape</Link> or{" "}
        <Link className="link" href="/library">open your library</Link>.
      </p>
    </div>
  );
}
