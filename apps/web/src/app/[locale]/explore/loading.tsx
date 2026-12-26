import { CardGridSkeleton } from '@/components/ui/state-panel';

export default function ExploreLoading() {
  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="space-y-3">
        <div className="h-8 w-56 rounded-sm bg-surface-subtle" />
        <div className="h-5 w-full max-w-xl rounded-sm bg-surface-subtle" />
      </div>
      <div className="h-40 w-full rounded-md border border-border bg-surface" />
      <CardGridSkeleton count={6} />
    </div>
  );
}
