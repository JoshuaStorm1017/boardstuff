import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="font-display text-5xl font-bold tracking-tight">
        4<span className="text-accent">0</span>4
      </h1>
      <p className="max-w-sm text-sm text-ink-soft">
        That board (or page) doesn&rsquo;t exist — maybe it was deleted, or the link is stale.
      </p>
      <Link
        href="/"
        className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-ink hover:bg-accent-strong"
      >
        Back to your boards
      </Link>
    </div>
  );
}
