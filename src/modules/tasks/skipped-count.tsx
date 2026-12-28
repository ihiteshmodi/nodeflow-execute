// Follows a "3 of 5 done" count, when some of the rest were given up.
export function SkippedCount({ count }: { count: number }) {
  return count > 0 ? <span className="text-skip"> · {count} won&apos;t do</span> : null;
}
