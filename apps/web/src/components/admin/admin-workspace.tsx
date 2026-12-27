'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { LogOut, MapPin, Plus, RefreshCw, ShieldAlert, ShieldCheck, Upload } from 'lucide-react';
import type {
  AdminOverviewDto,
  AdminUserDto,
  AdministrativeAreaSummaryDto,
  AuditLogDto,
  AuthUserDto,
  GeographyImportSummaryDto,
  MediaAssetDto,
  PlaceSubmissionDto,
  PlaceSummaryDto,
  ReportDto,
  ReviewDto,
  StoryDetailDto,
  UserRole,
} from '@explore-cambo/contracts';
import type { Dictionary } from '@/lib/i18n';
import { formatLocaleDate, type Locale } from '@/lib/i18n/config';
import { adminClient } from '@/lib/api/admin-client';
import { authClient } from '@/lib/api/planner-client';
import { AuthPanel } from '@/components/auth/auth-panel';
import { VerificationBadge } from '@/components/ui/verification-badge';

type AdminTab = 'overview' | 'geography' | 'places' | 'moderation' | 'media' | 'users' | 'audit';

export function AdminWorkspace({ locale, dictionary }: { locale: Locale; dictionary: Dictionary }) {
  const [checked, setChecked] = useState(false);
  const [user, setUser] = useState<AuthUserDto | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<AdminOverviewDto | null>(null);
  const [areas, setAreas] = useState<AdministrativeAreaSummaryDto[]>([]);
  const [places, setPlaces] = useState<PlaceSummaryDto[]>([]);
  const [reviews, setReviews] = useState<ReviewDto[]>([]);
  const [stories, setStories] = useState<StoryDetailDto[]>([]);
  const [submissions, setSubmissions] = useState<PlaceSubmissionDto[]>([]);
  const [reports, setReports] = useState<ReportDto[]>([]);
  const [media, setMedia] = useState<MediaAssetDto[]>([]);
  const [users, setUsers] = useState<AdminUserDto[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogDto[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Geography import state (admin only)
  const [geoJson, setGeoJson] = useState('');
  const [geoError, setGeoError] = useState<string | null>(null);
  const [geoResult, setGeoResult] = useState<GeographyImportSummaryDto | null>(null);

  // Create draft/pending place form state (moderator + admin)
  const [placeSlug, setPlaceSlug] = useState('');
  const [placeAreaId, setPlaceAreaId] = useState('');
  const [placeNameEn, setPlaceNameEn] = useState('');
  const [placeNameKm, setPlaceNameKm] = useState('');
  const [placeShortDescEn, setPlaceShortDescEn] = useState('');
  const [placeShortDescKm, setPlaceShortDescKm] = useState('');
  const [placeStatus, setPlaceStatus] = useState<'draft' | 'pending_review'>('draft');

  const isAdmin = Boolean(user?.roles.includes('admin'));
  const isStaff = Boolean(user?.roles.includes('admin') || user?.roles.includes('moderator'));

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice((prev) => (prev === msg ? null : prev)), 3000);
  };

  const loadAll = useCallback(async (currentUser: AuthUserDto) => {
    const staff = currentUser.roles.includes('admin') || currentUser.roles.includes('moderator');
    if (!staff) return;

    const [ov, ar, pl, rev, st, sub, rep, med] = await Promise.all([
      adminClient.getOverview(),
      adminClient.listAreas(),
      adminClient.listPlaces(),
      adminClient.listPendingReviews(),
      adminClient.listPendingStories(),
      adminClient.listPendingSubmissions(),
      adminClient.listOpenReports(),
      adminClient.listMedia(),
    ]);

    if (ov.ok) setOverview(ov.data);
    if (ar.ok) {
      setAreas(ar.data);
      setPlaceAreaId((prev) =>
        prev && ar.data.some((a) => a.id === prev) ? prev : (ar.data[0]?.id ?? ''),
      );
    }
    if (pl.ok) setPlaces(pl.data);
    if (rev.ok) setReviews(rev.data);
    if (st.ok) setStories(st.data);
    if (sub.ok) setSubmissions(sub.data);
    if (rep.ok) setReports(rep.data);
    if (med.ok) setMedia(med.data);

    if (currentUser.roles.includes('admin')) {
      const [us, logs] = await Promise.all([adminClient.listUsers(), adminClient.listAuditLogs()]);
      if (us.ok) setUsers(us.data);
      if (logs.ok) setAuditLogs(logs.data);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      const me = await authClient.me();
      if (!active) return;
      if (me.ok) {
        setUser(me.data);
        await loadAll(me.data);
      }
      setChecked(true);
    }
    bootstrap();
    return () => {
      active = false;
    };
  }, [loadAll]);

  if (!checked) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-48 animate-pulse rounded-md border border-border bg-surface" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
        <header className="space-y-2 text-center">
          <h1
            className={`text-3xl font-semibold text-primary sm:text-4xl ${
              locale === 'km' ? '' : 'font-serif'
            }`}
          >
            {dictionary.admin.title}
          </h1>
          <p className="mx-auto max-w-2xl text-sm text-muted">{dictionary.admin.subtitle}</p>
        </header>
        <AuthPanel
          dictionary={dictionary}
          onAuthenticated={async (authenticatedUser) => {
            setUser(authenticatedUser);
            await loadAll(authenticatedUser);
          }}
        />
      </div>
    );
  }

  if (!isStaff) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <div
          role="alert"
          className="space-y-3 rounded-md border border-danger-border bg-danger-bg p-6 text-danger-fg"
        >
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          <h1 className="text-xl font-semibold">{dictionary.admin.accessDeniedTitle}</h1>
          <p className="text-sm text-foreground">{dictionary.admin.accessDeniedBody}</p>
        </div>
      </div>
    );
  }

  const tabs: Array<{ key: AdminTab; label: string; adminOnly?: boolean }> = [
    { key: 'overview', label: dictionary.admin.tabOverview },
    { key: 'geography', label: dictionary.admin.tabGeography, adminOnly: true },
    { key: 'places', label: dictionary.admin.tabPlaces },
    { key: 'moderation', label: dictionary.admin.tabModeration },
    { key: 'media', label: dictionary.admin.tabMedia },
    { key: 'users', label: dictionary.admin.tabUsers, adminOnly: true },
    { key: 'audit', label: dictionary.admin.tabAudit, adminOnly: true },
  ];

  const handleGeographyImport = async (dryRun: boolean) => {
    setGeoError(null);
    setGeoResult(null);
    setError(null);

    let parsed: unknown;
    try {
      parsed = JSON.parse(geoJson);
    } catch {
      setGeoError(dictionary.admin.geoInvalidJsonError);
      return;
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      setGeoError(dictionary.admin.geoExpectedObjectError);
      return;
    }

    const payload: Record<string, unknown> = {
      ...(parsed as Record<string, unknown>),
      dryRun,
    };

    setBusy(true);
    const res = await adminClient.importGeography(payload);
    setBusy(false);

    if (!res.ok) {
      setGeoError(res.message);
      return;
    }

    setGeoResult(res.data);
    if (!dryRun) {
      flashNotice(dictionary.admin.actionDoneNotice);
      await loadAll(user);
    }
  };

  const handleCreatePlace = async (e: FormEvent) => {
    e.preventDefault();
    if (!placeAreaId || !placeSlug.trim() || !placeNameEn.trim()) return;

    const translations: Array<{
      locale: 'en' | 'km';
      name: string;
      shortDescription?: string | null;
    }> = [
      {
        locale: 'en',
        name: placeNameEn.trim(),
        shortDescription: placeShortDescEn.trim() || null,
      },
    ];

    if (placeNameKm.trim()) {
      translations.push({
        locale: 'km',
        name: placeNameKm.trim(),
        shortDescription: placeShortDescKm.trim() || null,
      });
    }

    setBusy(true);
    setError(null);
    const res = await adminClient.createPlace({
      slug: placeSlug.trim().toLowerCase(),
      areaId: placeAreaId,
      status: placeStatus,
      translations,
    });
    setBusy(false);

    if (!res.ok) {
      setError(res.message);
      return;
    }

    setPlaceSlug('');
    setPlaceNameEn('');
    setPlaceNameKm('');
    setPlaceShortDescEn('');
    setPlaceShortDescKm('');
    setPlaceStatus('draft');
    flashNotice(dictionary.admin.placeCreatedNotice);
    await loadAll(user);
  };

  const handleAction = async (fn: () => Promise<{ ok: boolean; message?: string }>) => {
    setBusy(true);
    setError(null);
    const res = await fn();
    setBusy(false);
    if (!res.ok) {
      setError(res.message ?? 'Action failed.');
      return;
    }
    flashNotice(dictionary.admin.actionDoneNotice);
    await loadAll(user);
  };

  const draftPendingPlaces = overview
    ? overview.placesByStatus.draft + overview.placesByStatus.pending_review
    : 0;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-6">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 rounded-sm bg-primary px-2.5 py-1 text-xs font-semibold text-surface">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{user.roles.join(', ')}</span>
          </div>
          <h1
            className={`text-3xl font-semibold text-primary sm:text-4xl ${
              locale === 'km' ? '' : 'font-serif'
            }`}
          >
            {dictionary.admin.title}
          </h1>
          <p className="max-w-2xl text-sm text-muted">{dictionary.admin.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => loadAll(user)}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-sm border border-border-strong bg-surface px-3 text-xs font-semibold text-foreground"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{dictionary.admin.refreshButton}</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              await authClient.logout();
              setUser(null);
            }}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-sm border border-border-strong bg-surface px-3 text-xs font-semibold text-foreground"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{dictionary.auth.signOutButton}</span>
          </button>
        </div>
      </header>

      {notice ? (
        <div
          role="status"
          className="rounded-sm border border-verified-border bg-verified-bg px-4 py-2.5 text-sm text-verified-fg"
        >
          {notice}
        </div>
      ) : null}
      {error ? (
        <div
          role="alert"
          className="rounded-sm border border-danger-border bg-danger-bg px-4 py-2.5 text-sm text-danger-fg"
        >
          {error}
        </div>
      ) : null}

      <div role="tablist" className="flex flex-wrap gap-2">
        {tabs.map((tab) => {
          if (tab.adminOnly && !isAdmin) return null;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.key)}
              className={`min-h-10 rounded-sm border px-4 text-xs font-semibold transition-colors ${
                active
                  ? 'border-primary bg-primary text-surface'
                  : 'border-border bg-surface text-foreground hover:border-primary'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Overview */}
      {activeTab === 'overview' && overview ? (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: dictionary.admin.statVerifiedPlaces, value: overview.placesByStatus.verified },
            { label: dictionary.admin.statDraftPlaces, value: draftPendingPlaces },
            { label: dictionary.admin.statAreas, value: overview.areasCount },
            { label: dictionary.admin.statUsers, value: overview.usersCount },
            { label: dictionary.admin.statPendingMod, value: overview.pendingModeration.total },
            { label: dictionary.admin.statOpenReports, value: overview.openReports },
            { label: dictionary.admin.statMediaPending, value: overview.mediaPendingReview },
          ].map((stat) => (
            <article key={stat.label} className="rounded-md border border-border bg-surface p-5">
              <p className="text-xs font-medium text-muted">{stat.label}</p>
              <p className="mt-2 font-mono text-3xl font-semibold text-primary">{stat.value}</p>
            </article>
          ))}
        </section>
      ) : null}

      {/* Geography import (Admin only) */}
      {activeTab === 'geography' && isAdmin ? (
        <section className="space-y-4 rounded-md border border-border bg-surface p-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-primary">
              <MapPin className="h-5 w-5" aria-hidden="true" />
              <h2 className="text-lg font-semibold">{dictionary.admin.geoImportHeading}</h2>
            </div>
            <p className="text-sm text-muted">{dictionary.admin.geoImportHint}</p>
          </div>

          {geoError ? (
            <div
              role="alert"
              className="rounded-sm border border-danger-border bg-danger-bg px-4 py-2.5 text-sm text-danger-fg"
            >
              {geoError}
            </div>
          ) : null}

          {geoResult ? (
            <div
              role="status"
              className="rounded-sm border border-verified-border bg-verified-bg px-4 py-2.5 text-sm text-verified-fg"
            >
              {(geoResult.dryRun
                ? dictionary.admin.geoImportResultDryRun
                : dictionary.admin.geoImportResultApplied
              )
                .replace('{version}', geoResult.versionLabel)
                .replace('{total}', String(geoResult.totalReceived))
                .replace('{created}', String(geoResult.createdCount))
                .replace('{updated}', String(geoResult.updatedCount))}
            </div>
          ) : null}

          <div className="space-y-1.5">
            <label htmlFor="admin-geo-json" className="block text-xs font-semibold text-foreground">
              {dictionary.admin.geoJsonLabel}
            </label>
            <textarea
              id="admin-geo-json"
              rows={12}
              value={geoJson}
              onChange={(e) => setGeoJson(e.target.value)}
              placeholder='{"source":{"versionLabel":"MEF-2025","publisher":"Ministry of Economy and Finance","title":"Cambodia Geographical List 2025"},"areas":[{"officialCode":"12","nameEn":"Phnom Penh","nameKm":"ភ្នំពេញ","areaType":"capital"}]}'
              className="w-full rounded-sm border border-border-strong bg-background p-3 font-mono text-xs text-foreground"
            />
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={busy || !geoJson.trim()}
              onClick={() => handleGeographyImport(true)}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-sm border border-primary bg-surface px-4 text-xs font-semibold text-primary hover:bg-surface-subtle disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>{dictionary.admin.geoDryRunButton}</span>
            </button>
            <button
              type="button"
              disabled={busy || !geoJson.trim()}
              onClick={() => handleGeographyImport(false)}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-sm bg-primary px-4 text-xs font-semibold text-surface hover:bg-primary-hover disabled:opacity-50"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>{dictionary.admin.geoImportButton}</span>
            </button>
          </div>
        </section>
      ) : null}

      {/* Places */}
      {activeTab === 'places' ? (
        <div className="space-y-6">
          <section className="space-y-4 rounded-md border border-border bg-surface p-6">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-primary">
                {dictionary.admin.createPlaceHeading}
              </h2>
              <p className="text-xs text-muted">{dictionary.admin.placeProvenanceHint}</p>
            </div>

            {areas.length === 0 ? (
              <p className="rounded-sm border border-border bg-background p-4 text-sm text-muted">
                {dictionary.admin.noAreasNote}
              </p>
            ) : (
              <form onSubmit={handleCreatePlace} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-1">
                    <label htmlFor="admin-place-slug" className="block text-xs font-semibold">
                      {dictionary.admin.placeSlugLabel}
                    </label>
                    <input
                      id="admin-place-slug"
                      type="text"
                      required
                      value={placeSlug}
                      onChange={(e) => setPlaceSlug(e.target.value)}
                      placeholder={dictionary.admin.placeSlugPlaceholder}
                      className="min-h-10 w-full rounded-sm border border-border-strong bg-background px-3 font-mono text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="admin-place-area" className="block text-xs font-semibold">
                      {dictionary.admin.placeAreaLabel}
                    </label>
                    <select
                      id="admin-place-area"
                      required
                      value={placeAreaId}
                      onChange={(e) => setPlaceAreaId(e.target.value)}
                      className="min-h-10 w-full rounded-sm border border-border-strong bg-background px-3 text-sm"
                    >
                      {areas.map((area) => (
                        <option key={area.id} value={area.id}>
                          {locale === 'km' ? area.nameKm : area.nameEn} ({area.officialCode})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="admin-place-status" className="block text-xs font-semibold">
                      {dictionary.admin.placeStatusLabel}
                    </label>
                    <select
                      id="admin-place-status"
                      value={placeStatus}
                      onChange={(e) => setPlaceStatus(e.target.value as 'draft' | 'pending_review')}
                      className="min-h-10 w-full rounded-sm border border-border-strong bg-background px-3 text-sm"
                    >
                      <option value="draft">{dictionary.admin.placeStatusDraft}</option>
                      <option value="pending_review">{dictionary.admin.placeStatusPending}</option>
                    </select>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label htmlFor="admin-place-name-en" className="block text-xs font-semibold">
                      {dictionary.admin.placeNameEnLabel}
                    </label>
                    <input
                      id="admin-place-name-en"
                      type="text"
                      required
                      value={placeNameEn}
                      onChange={(e) => setPlaceNameEn(e.target.value)}
                      className="min-h-10 w-full rounded-sm border border-border-strong bg-background px-3 text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="admin-place-name-km" className="block text-xs font-semibold">
                      {dictionary.admin.placeNameKmLabel}
                    </label>
                    <input
                      id="admin-place-name-km"
                      type="text"
                      value={placeNameKm}
                      onChange={(e) => setPlaceNameKm(e.target.value)}
                      className="min-h-10 w-full rounded-sm border border-border-strong bg-background px-3 text-sm"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label htmlFor="admin-place-desc-en" className="block text-xs font-semibold">
                      {dictionary.admin.placeShortDescEnLabel}
                    </label>
                    <input
                      id="admin-place-desc-en"
                      type="text"
                      maxLength={500}
                      value={placeShortDescEn}
                      onChange={(e) => setPlaceShortDescEn(e.target.value)}
                      className="min-h-10 w-full rounded-sm border border-border-strong bg-background px-3 text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="admin-place-desc-km" className="block text-xs font-semibold">
                      {dictionary.admin.placeShortDescKmLabel}
                    </label>
                    <input
                      id="admin-place-desc-km"
                      type="text"
                      maxLength={500}
                      value={placeShortDescKm}
                      onChange={(e) => setPlaceShortDescKm(e.target.value)}
                      className="min-h-10 w-full rounded-sm border border-border-strong bg-background px-3 text-sm"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-sm bg-primary px-4 text-xs font-semibold text-surface hover:bg-primary-hover disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>{dictionary.admin.createPlaceButton}</span>
                </button>
              </form>
            )}
          </section>

          <section className="overflow-x-auto rounded-md border border-border bg-surface">
            {places.length === 0 ? (
              <p className="p-6 text-sm text-muted">{dictionary.admin.noItemsNote}</p>
            ) : (
              <table className="w-full min-w-[600px] divide-y divide-border text-left text-sm">
                <thead className="bg-surface-subtle text-xs font-semibold uppercase text-muted">
                  <tr>
                    <th className="px-4 py-3">{dictionary.admin.placeTableColName}</th>
                    <th className="px-4 py-3">{dictionary.admin.placeTableColArea}</th>
                    <th className="px-4 py-3">{dictionary.admin.placeTableColStatus}</th>
                    <th className="px-4 py-3">{dictionary.admin.placeTableColVerification}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {places.map((place) => (
                    <tr key={place.id}>
                      <td className="px-4 py-3 font-medium text-foreground">{place.name}</td>
                      <td className="px-4 py-3 text-muted">
                        {locale === 'km' ? place.area.nameKm : place.area.nameEn}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">{place.status}</td>
                      <td className="px-4 py-3">
                        <VerificationBadge
                          status={place.verificationStatus}
                          dictionary={dictionary}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
      ) : null}

      {/* Moderation */}
      {activeTab === 'moderation' ? (
        <div className="space-y-6">
          <section className="space-y-3 rounded-md border border-border bg-surface p-6">
            <h2 className="text-lg font-semibold text-primary">
              {dictionary.admin.reviewsQueueHeading} ({reviews.length})
            </h2>
            {reviews.length === 0 ? (
              <p className="text-sm text-muted">{dictionary.admin.noItemsNote}</p>
            ) : (
              <ul className="space-y-3">
                {reviews.map((r) => (
                  <li
                    key={r.id}
                    className="flex flex-wrap items-start justify-between gap-3 rounded-sm border border-border bg-background p-4 text-sm"
                  >
                    <div className="space-y-1">
                      <p className="font-semibold">
                        {r.authorName} · {r.rating}/5
                      </p>
                      <p className="text-muted">{r.body ?? '—'}</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleAction(() => adminClient.moderateReview(r.id, 'approved'))
                        }
                        className="min-h-9 rounded-sm bg-primary px-3 text-xs font-semibold text-surface"
                      >
                        {dictionary.admin.approveAction}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleAction(() => adminClient.moderateReview(r.id, 'rejected'))
                        }
                        className="min-h-9 rounded-sm border border-danger-border bg-danger-bg px-3 text-xs font-semibold text-danger-fg"
                      >
                        {dictionary.admin.rejectAction}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="space-y-3 rounded-md border border-border bg-surface p-6">
            <h2 className="text-lg font-semibold text-primary">
              {dictionary.admin.storiesQueueHeading} ({stories.length})
            </h2>
            {stories.length === 0 ? (
              <p className="text-sm text-muted">{dictionary.admin.noItemsNote}</p>
            ) : (
              <ul className="space-y-3">
                {stories.map((s) => (
                  <li
                    key={s.id}
                    className="flex flex-wrap items-start justify-between gap-3 rounded-sm border border-border bg-background p-4 text-sm"
                  >
                    <div className="max-w-2xl space-y-1">
                      <p className="font-semibold">
                        {s.title} <span className="text-xs text-muted">({s.locale})</span>
                      </p>
                      <p className="text-xs text-muted">{s.authorName}</p>
                      <p className="line-clamp-3 text-xs text-foreground">{s.body}</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleAction(() => adminClient.moderateStory(s.id, 'approved'))
                        }
                        className="min-h-9 rounded-sm bg-primary px-3 text-xs font-semibold text-surface"
                      >
                        {dictionary.admin.approveAction}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleAction(() => adminClient.moderateStory(s.id, 'rejected'))
                        }
                        className="min-h-9 rounded-sm border border-danger-border bg-danger-bg px-3 text-xs font-semibold text-danger-fg"
                      >
                        {dictionary.admin.rejectAction}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="space-y-3 rounded-md border border-border bg-surface p-6">
            <h2 className="text-lg font-semibold text-primary">
              {dictionary.admin.submissionsQueueHeading} ({submissions.length})
            </h2>
            {submissions.length === 0 ? (
              <p className="text-sm text-muted">{dictionary.admin.noItemsNote}</p>
            ) : (
              <ul className="space-y-3">
                {submissions.map((sub) => (
                  <li
                    key={sub.id}
                    className="flex flex-wrap items-start justify-between gap-3 rounded-sm border border-border bg-background p-4 text-sm"
                  >
                    <div className="space-y-1">
                      <p className="font-semibold">{String(sub.payload.suggestedName ?? sub.id)}</p>
                      <p className="text-xs text-muted">{sub.submitterName}</p>
                      <p className="text-xs text-foreground">{String(sub.payload.notes ?? '')}</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleAction(() => adminClient.moderateSubmission(sub.id, 'approved'))
                        }
                        className="min-h-9 rounded-sm bg-primary px-3 text-xs font-semibold text-surface"
                      >
                        {dictionary.admin.approveAction}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleAction(() => adminClient.moderateSubmission(sub.id, 'rejected'))
                        }
                        className="min-h-9 rounded-sm border border-danger-border bg-danger-bg px-3 text-xs font-semibold text-danger-fg"
                      >
                        {dictionary.admin.rejectAction}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="space-y-3 rounded-md border border-border bg-surface p-6">
            <h2 className="text-lg font-semibold text-primary">
              {dictionary.admin.reportsQueueHeading} ({reports.length})
            </h2>
            {reports.length === 0 ? (
              <p className="text-sm text-muted">{dictionary.admin.noItemsNote}</p>
            ) : (
              <ul className="space-y-3">
                {reports.map((rep) => (
                  <li
                    key={rep.id}
                    className="flex flex-wrap items-start justify-between gap-3 rounded-sm border border-border bg-background p-4 text-sm"
                  >
                    <div className="space-y-1">
                      <p className="font-semibold">
                        {rep.entityType} · {rep.reason}
                      </p>
                      {rep.details ? <p className="text-xs text-muted">{rep.details}</p> : null}
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleAction(() => adminClient.resolveReport(rep.id, 'resolved'))
                        }
                        className="min-h-9 rounded-sm bg-primary px-3 text-xs font-semibold text-surface"
                      >
                        {dictionary.admin.resolveAction}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleAction(() => adminClient.resolveReport(rep.id, 'dismissed'))
                        }
                        className="min-h-9 rounded-sm border border-border bg-surface px-3 text-xs font-semibold text-foreground"
                      >
                        {dictionary.admin.dismissAction}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : null}

      {/* Media Rights */}
      {activeTab === 'media' ? (
        <section className="rounded-md border border-border bg-surface p-6">
          {media.length === 0 ? (
            <p className="text-sm text-muted">{dictionary.admin.noItemsNote}</p>
          ) : (
            <ul className="divide-y divide-border text-sm">
              {media.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="space-y-0.5">
                    <p className="font-medium text-foreground">{item.originalFilename}</p>
                    <p className="text-xs text-muted">
                      {item.rightsStatus} · {item.license ?? 'No license'} ·{' '}
                      {item.attribution ?? 'No attribution'}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleAction(() => adminClient.updateMediaRights(item.id, 'cleared'))
                      }
                      className="min-h-9 rounded-sm bg-primary px-3 text-xs font-semibold text-surface"
                    >
                      {dictionary.admin.clearRightsAction}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleAction(() => adminClient.updateMediaRights(item.id, 'restricted'))
                      }
                      className="min-h-9 rounded-sm border border-danger-border bg-danger-bg px-3 text-xs font-semibold text-danger-fg"
                    >
                      {dictionary.admin.restrictAction}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {/* Users & Roles (Admin only) */}
      {activeTab === 'users' && isAdmin ? (
        <section className="overflow-x-auto rounded-md border border-border bg-surface">
          {users.length === 0 ? (
            <p className="p-6 text-sm text-muted">{dictionary.admin.noItemsNote}</p>
          ) : (
            <table className="w-full min-w-[680px] divide-y divide-border text-left text-sm">
              <thead className="bg-surface-subtle text-xs font-semibold uppercase text-muted">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Roles</th>
                  <th className="px-4 py-3">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3 font-medium text-foreground">{u.displayName}</td>
                    <td className="px-4 py-3 text-xs text-muted">{u.email}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {u.roles.map((r) => (
                          <span
                            key={r}
                            className="rounded-sm bg-surface-subtle px-2 py-0.5 font-mono text-xs"
                          >
                            {r}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {(['moderator', 'admin'] as UserRole[]).map((roleCode) => {
                          const hasRole = u.roles.includes(roleCode);
                          return (
                            <button
                              key={roleCode}
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                handleAction(() =>
                                  hasRole
                                    ? adminClient.removeRole(u.id, roleCode)
                                    : adminClient.assignRole(u.id, roleCode),
                                )
                              }
                              className={`min-h-8 rounded-sm border px-2.5 text-xs font-medium ${
                                hasRole
                                  ? 'border-danger-border bg-danger-bg text-danger-fg'
                                  : 'border-border bg-surface text-foreground hover:border-primary'
                              }`}
                            >
                              {hasRole ? `- ${roleCode}` : `+ ${roleCode}`}
                            </button>
                          );
                        })}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      ) : null}

      {/* Audit Logs (Admin only) */}
      {activeTab === 'audit' && isAdmin ? (
        <section className="overflow-x-auto rounded-md border border-border bg-surface">
          {auditLogs.length === 0 ? (
            <p className="p-6 text-sm text-muted">{dictionary.admin.noItemsNote}</p>
          ) : (
            <table className="w-full min-w-[680px] divide-y divide-border text-left text-xs">
              <thead className="bg-surface-subtle font-semibold uppercase text-muted">
                <tr>
                  <th className="px-4 py-3">Time</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Entity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-4 py-2.5 text-muted">
                      {formatLocaleDate(log.createdAt, locale)}
                    </td>
                    <td className="px-4 py-2.5 font-mono font-medium text-foreground">
                      {log.action}
                    </td>
                    <td className="px-4 py-2.5 text-muted">{log.actorName ?? '—'}</td>
                    <td className="px-4 py-2.5 font-mono text-muted">{log.entityType}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      ) : null}
    </div>
  );
}
