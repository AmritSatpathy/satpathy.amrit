import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container-page flex min-h-[60vh] flex-col items-center justify-center text-center">
      <p className="font-mono text-sm text-accent">404</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink">
        Page not found
      </h1>
      <p className="mt-3 text-muted">
        That page doesn&apos;t exist or has moved.
      </p>
      <Link href="/" className="mt-6 text-sm font-medium text-accent hover:underline">
        Back home →
      </Link>
    </div>
  );
}
