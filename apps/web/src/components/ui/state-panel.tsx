import { AlertCircle, Compass, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-md border border-border bg-surface p-6 sm:p-8">
      <span className="inline-flex h-10 w-10 items-center justify-center rounded-sm bg-surface-subtle text-primary">
        <Compass className="h-5 w-5" aria-hidden="true" />
      </span>
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
      <p className="max-w-xl text-sm leading-relaxed text-muted">{description}</p>
      {action ? <div className="mt-2 flex flex-wrap gap-3">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  title,
  description,
  retryHref,
  retryLabel,
}: {
  title: string;
  description: string;
  retryHref: string;
  retryLabel: string;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-3 rounded-md border border-danger-border bg-danger-bg p-6 sm:p-8"
    >
      <span className="inline-flex h-10 w-10 items-center justify-center rounded-sm bg-surface text-danger-fg">
        <AlertCircle className="h-5 w-5" aria-hidden="true" />
      </span>
      <h3 className="text-base font-semibold text-danger-fg">{title}</h3>
      <p className="max-w-xl text-sm leading-relaxed text-foreground">{description}</p>
      <Link
        href={retryHref}
        className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-sm border border-primary bg-primary px-4 py-2 text-sm font-medium text-surface transition-colors hover:bg-primary-hover"
      >
        <RefreshCw className="h-4 w-4" aria-hidden="true" />
        <span>{retryLabel}</span>
      </Link>
    </div>
  );
}

export function CardGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div aria-busy="true" aria-live="polite" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="flex flex-col gap-3 rounded-md border border-border bg-surface p-6"
        >
          <div className="h-5 w-24 rounded-sm bg-surface-subtle" />
          <div className="h-6 w-3/4 rounded-sm bg-surface-subtle" />
          <div className="h-4 w-full rounded-sm bg-surface-subtle" />
          <div className="h-4 w-2/3 rounded-sm bg-surface-subtle" />
        </div>
      ))}
    </div>
  );
}
