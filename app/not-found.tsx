import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="max-w-md text-center">
        <p className="font-serif text-6xl font-semibold text-plum-300">404</p>
        <h1 className="mt-2 font-serif text-2xl font-semibold text-plum-950">Page not found</h1>
        <p className="mt-2 text-sm text-plum-600">
          That page doesn&apos;t exist. Head back to plan or view your events.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            href="/"
            className="rounded-lg bg-plum-900 px-4 py-2.5 text-sm font-medium text-ivory-50 hover:bg-plum-800"
          >
            Home
          </Link>
          <Link
            href="/dashboard"
            className="rounded-lg border border-ivory-300 bg-white px-4 py-2.5 text-sm font-medium text-plum-800 hover:bg-ivory-100"
          >
            My events
          </Link>
        </div>
      </div>
    </div>
  );
}
