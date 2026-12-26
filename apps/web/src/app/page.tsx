import { Compass, MapPin, ShieldCheck } from 'lucide-react';

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col justify-center px-4 py-12 sm:px-6 lg:px-8">
      <header className="mb-12 border-b border-border pb-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-sm bg-primary text-surface">
              <Compass className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-serif text-xl font-semibold tracking-tight text-primary">
                Explore Cambo
              </p>
              <p className="font-khmer-copy text-sm text-muted" lang="km">
                រុករកកម្ពុជា · ផែនការធ្វើដំណើរដែលអាចទុកចិត្តបាន
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-2 rounded-sm border border-border bg-surface px-3 py-1.5 text-xs font-medium text-primary">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Foundation (Phase 1)
          </span>
        </div>
      </header>

      <section aria-labelledby="hero-heading" className="space-y-6">
        <p className="text-sm font-medium uppercase tracking-wider text-muted">
          Bilingual Travel Platform · Khmer &amp; English
        </p>
        <h1
          id="hero-heading"
          className="font-serif text-4xl font-semibold leading-tight text-primary sm:text-5xl"
        >
          Discover Cambodia. Plan with confidence.
        </h1>
        <p className="font-khmer-copy max-w-2xl text-lg text-foreground" lang="km">
          ស្វែងរកទីកន្លែងទេសចរណ៍នៅទូទាំងប្រទេសកម្ពុជា និងរៀបចំផែនការធ្វើដំណើរជាមួយព័ត៌មានមានប្រភពច្បាស់លាស់។
        </p>
        <p className="max-w-2xl text-base leading-relaxed text-muted">
          This is the Phase 1 workspace foundation. Destination records, official administrative
          geography, interactive maps, and the trip planner will appear here only after they are
          sourced, verified, and wired to the versioned API.
        </p>
      </section>

      <section aria-label="Core platform pillars" className="mt-12 grid gap-4 sm:grid-cols-3">
        <article className="rounded-md border border-border bg-surface p-6">
          <MapPin className="mb-3 h-5 w-5 text-primary" aria-hidden="true" />
          <h2 className="text-base font-semibold text-foreground">Official Geography</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Versioned administrative hierarchy preserving official codes, Khmer and English names,
            and area types.
          </p>
        </article>
        <article className="rounded-md border border-border bg-surface p-6">
          <ShieldCheck className="mb-3 h-5 w-5 text-primary" aria-hidden="true" />
          <h2 className="text-base font-semibold text-foreground">Source-Aware Facts</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Opening hours, ticket prices, and travel estimates clearly distinguish verified,
            estimated, stale, and unknown states.
          </p>
        </article>
        <article className="rounded-md border border-border bg-surface p-6">
          <Compass className="mb-3 h-5 w-5 text-primary" aria-hidden="true" />
          <h2 className="text-base font-semibold text-foreground">Editable Planning</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Rule-based day-by-day itineraries where locked stops and manual traveler edits are never
            silently overwritten.
          </p>
        </article>
      </section>
    </main>
  );
}
