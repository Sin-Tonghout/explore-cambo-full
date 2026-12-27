'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Link2, Pencil, Plus, Save, ShieldCheck, X } from 'lucide-react';
import type {
  AdministrativeAreaSummaryDto,
  PlaceDetailDto,
  PlaceStatus,
  PlaceSummaryDto,
  SourceDto,
  VerificationStatus,
} from '@explore-cambo/contracts';
import type { Dictionary } from '@/lib/i18n';
import { formatLocaleDate, type Locale } from '@/lib/i18n/config';
import { adminClient } from '@/lib/api/admin-client';
import { VerificationBadge } from '@/components/ui/verification-badge';

interface AdminPlacesPanelProps {
  locale: Locale;
  dictionary: Dictionary;
  areas: AdministrativeAreaSummaryDto[];
  places: PlaceSummaryDto[];
  sources: SourceDto[];
  busy: boolean;
  setBusy: (busy: boolean) => void;
  onNotice: (message: string) => void;
  onError: (message: string | null) => void;
  onRefresh: () => Promise<void>;
}

interface TranslationFormState {
  name: string;
  shortDescription: string;
  description: string;
  history: string;
  accessibilityNotes: string;
}

function emptyTranslation(): TranslationFormState {
  return { name: '', shortDescription: '', description: '', history: '', accessibilityNotes: '' };
}

function fromPlaceTranslation(place: PlaceDetailDto, targetLocale: Locale): TranslationFormState {
  const tr = place.translations.find((t) => t.locale === targetLocale);
  if (!tr) return emptyTranslation();
  return {
    name: tr.name,
    shortDescription: tr.shortDescription ?? '',
    description: tr.description ?? '',
    history: tr.history ?? '',
    accessibilityNotes: tr.accessibilityNotes ?? '',
  };
}

export function AdminPlacesPanel({
  locale,
  dictionary,
  areas,
  places,
  sources,
  busy,
  setBusy,
  onNotice,
  onError,
  onRefresh,
}: AdminPlacesPanelProps) {
  // Create draft/pending place state
  const [placeSlug, setPlaceSlug] = useState('');
  const [placeAreaId, setPlaceAreaId] = useState(areas[0]?.id ?? '');
  const [placeNameEn, setPlaceNameEn] = useState('');
  const [placeNameKm, setPlaceNameKm] = useState('');
  const [placeShortDescEn, setPlaceShortDescEn] = useState('');
  const [placeShortDescKm, setPlaceShortDescKm] = useState('');
  const [placeStatus, setPlaceStatus] = useState<'draft' | 'pending_review'>('draft');

  // Edit place state
  const [editingPlace, setEditingPlace] = useState<PlaceDetailDto | null>(null);
  const [loadingPlaceId, setLoadingPlaceId] = useState<string | null>(null);
  const [editSlug, setEditSlug] = useState('');
  const [editAreaId, setEditAreaId] = useState('');
  const [editStatus, setEditStatus] = useState<PlaceStatus>('draft');
  const [editLat, setEditLat] = useState('');
  const [editLng, setEditLng] = useState('');
  const [editEn, setEditEn] = useState<TranslationFormState>(emptyTranslation());
  const [editKm, setEditKm] = useState<TranslationFormState>(emptyTranslation());

  // Source creation state
  const [sourcePublisher, setSourcePublisher] = useState('');
  const [sourceTitle, setSourceTitle] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [sourceType, setSourceType] = useState('official_website');

  // Verification record attachment state
  const [verSourceId, setVerSourceId] = useState(sources[0]?.id ?? '');
  const [verStatus, setVerStatus] = useState<VerificationStatus>('verified');
  const [verNotes, setVerNotes] = useState('');

  useEffect(() => {
    setPlaceAreaId((prev) =>
      prev && areas.some((a) => a.id === prev) ? prev : (areas[0]?.id ?? ''),
    );
  }, [areas]);

  useEffect(() => {
    setVerSourceId((prev) =>
      prev && sources.some((s) => s.id === prev) ? prev : (sources[0]?.id ?? ''),
    );
  }, [sources]);

  useEffect(() => {
    if (!editingPlace) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setEditingPlace(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingPlace]);

  const hydrateEditor = (detail: PlaceDetailDto) => {
    setEditingPlace(detail);
    setEditSlug(detail.slug);
    setEditAreaId(detail.area.id);
    setEditStatus(detail.status);
    setEditLat(detail.latitude !== null ? String(detail.latitude) : '');
    setEditLng(detail.longitude !== null ? String(detail.longitude) : '');
    setEditEn(fromPlaceTranslation(detail, 'en'));
    setEditKm(fromPlaceTranslation(detail, 'km'));
  };

  const openEditor = async (placeId: string) => {
    onError(null);
    setLoadingPlaceId(placeId);
    const res = await adminClient.getPlace(placeId);
    setLoadingPlaceId(null);
    if (!res.ok) {
      onError(res.message);
      return;
    }
    hydrateEditor(res.data);
  };

  const handleCreatePlace = async (e: FormEvent) => {
    e.preventDefault();
    if (!placeAreaId || !placeSlug.trim() || !placeNameEn.trim()) return;

    const translations: Array<{
      locale: Locale;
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
    onError(null);
    const res = await adminClient.createPlace({
      slug: placeSlug.trim().toLowerCase(),
      areaId: placeAreaId,
      status: placeStatus,
      translations,
    });
    setBusy(false);

    if (!res.ok) {
      onError(res.message);
      return;
    }

    setPlaceSlug('');
    setPlaceNameEn('');
    setPlaceNameKm('');
    setPlaceShortDescEn('');
    setPlaceShortDescKm('');
    setPlaceStatus('draft');
    onNotice(dictionary.admin.placeCreatedNotice);
    await onRefresh();
  };

  const handleSavePlace = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingPlace || !editSlug.trim() || !editAreaId) return;

    const latRaw = editLat.trim();
    const lngRaw = editLng.trim();
    let latitude: number | null = null;
    let longitude: number | null = null;

    if (latRaw !== '' || lngRaw !== '') {
      const parsedLat = Number(latRaw);
      const parsedLng = Number(lngRaw);
      if (
        latRaw === '' ||
        lngRaw === '' ||
        !Number.isFinite(parsedLat) ||
        !Number.isFinite(parsedLng) ||
        parsedLat < -90 ||
        parsedLat > 90 ||
        parsedLng < -180 ||
        parsedLng > 180
      ) {
        onError(dictionary.admin.placeCoordsPairError);
        return;
      }
      latitude = parsedLat;
      longitude = parsedLng;
    }

    const translations = [];
    if (editEn.name.trim()) {
      translations.push({
        locale: 'en' as const,
        name: editEn.name.trim(),
        shortDescription: editEn.shortDescription.trim() || null,
        description: editEn.description.trim() || null,
        history: editEn.history.trim() || null,
        accessibilityNotes: editEn.accessibilityNotes.trim() || null,
      });
    }
    if (editKm.name.trim()) {
      translations.push({
        locale: 'km' as const,
        name: editKm.name.trim(),
        shortDescription: editKm.shortDescription.trim() || null,
        description: editKm.description.trim() || null,
        history: editKm.history.trim() || null,
        accessibilityNotes: editKm.accessibilityNotes.trim() || null,
      });
    }

    if (translations.length === 0) return;

    setBusy(true);
    onError(null);
    const res = await adminClient.updatePlace(editingPlace.id, {
      slug: editSlug.trim().toLowerCase(),
      areaId: editAreaId,
      status: editStatus,
      latitude,
      longitude,
      translations,
    });
    setBusy(false);

    if (!res.ok) {
      onError(res.message);
      return;
    }

    hydrateEditor(res.data);
    onNotice(dictionary.admin.placeUpdatedNotice);
    await onRefresh();
  };

  const handleCreateSource = async (e: FormEvent) => {
    e.preventDefault();
    if (!sourcePublisher.trim() || !sourceTitle.trim() || !sourceType.trim()) return;

    setBusy(true);
    onError(null);
    const res = await adminClient.createSource({
      publisher: sourcePublisher.trim(),
      title: sourceTitle.trim(),
      sourceUrl: sourceUrl.trim() || null,
      sourceType: sourceType.trim(),
      accessedAt: new Date().toISOString(),
    });
    setBusy(false);

    if (!res.ok) {
      onError(res.message);
      return;
    }

    setSourcePublisher('');
    setSourceTitle('');
    setSourceUrl('');
    setVerSourceId(res.data.id);
    onNotice(dictionary.admin.sourceCreatedNotice);
    await onRefresh();
  };

  const handleAttachVerification = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingPlace) return;

    setBusy(true);
    onError(null);
    const res = await adminClient.createVerification({
      entityType: 'place',
      entityId: editingPlace.id,
      sourceId: verSourceId || null,
      status: verStatus,
      verifiedAt: verStatus === 'verified' ? new Date().toISOString() : null,
      notes: verNotes.trim() || null,
    });
    setBusy(false);

    if (!res.ok) {
      onError(res.message);
      return;
    }

    setVerNotes('');
    onNotice(dictionary.admin.verificationCreatedNotice);
    const refreshed = await adminClient.getPlace(editingPlace.id);
    if (refreshed.ok) hydrateEditor(refreshed.data);
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      {/* Create draft/pending place */}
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

      {/* Edit place & provenance */}
      {editingPlace ? (
        <section
          aria-label={dictionary.admin.editPlaceHeading}
          className="space-y-6 rounded-md border border-primary bg-surface p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-primary">
                {dictionary.admin.editPlaceHeading}: {editingPlace.name}
              </h2>
              <p className="font-mono text-xs text-muted">{editingPlace.id}</p>
            </div>
            <button
              type="button"
              onClick={() => setEditingPlace(null)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-sm border border-border-strong bg-background px-3 text-xs font-semibold text-foreground hover:bg-surface-subtle"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{dictionary.admin.closeEditorAction}</span>
            </button>
          </div>

          <form onSubmit={handleSavePlace} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1">
                <label htmlFor="edit-place-slug" className="block text-xs font-semibold">
                  {dictionary.admin.placeSlugLabel}
                </label>
                <input
                  id="edit-place-slug"
                  type="text"
                  required
                  value={editSlug}
                  onChange={(e) => setEditSlug(e.target.value)}
                  className="min-h-10 w-full rounded-sm border border-border-strong bg-background px-3 font-mono text-sm"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="edit-place-area" className="block text-xs font-semibold">
                  {dictionary.admin.placeAreaLabel}
                </label>
                <select
                  id="edit-place-area"
                  required
                  value={editAreaId}
                  onChange={(e) => setEditAreaId(e.target.value)}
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
                <label htmlFor="edit-place-status" className="block text-xs font-semibold">
                  {dictionary.admin.placeStatusLabel}
                </label>
                <select
                  id="edit-place-status"
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as PlaceStatus)}
                  className="min-h-10 w-full rounded-sm border border-border-strong bg-background px-3 text-sm"
                >
                  <option value="draft">{dictionary.admin.placeStatusDraft}</option>
                  <option value="pending_review">{dictionary.admin.placeStatusPending}</option>
                  <option value="verified">{dictionary.admin.placeStatusVerified}</option>
                  <option value="stale">{dictionary.admin.placeStatusStale}</option>
                  <option value="rejected">{dictionary.admin.placeStatusRejected}</option>
                  <option value="archived">{dictionary.admin.placeStatusArchived}</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <label htmlFor="edit-place-lat" className="block text-xs font-semibold">
                    {dictionary.admin.placeLatLabel}
                  </label>
                  <input
                    id="edit-place-lat"
                    type="number"
                    step="any"
                    min={-90}
                    max={90}
                    value={editLat}
                    onChange={(e) => setEditLat(e.target.value)}
                    className="min-h-10 w-full rounded-sm border border-border-strong bg-background px-3 font-mono text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="edit-place-lng" className="block text-xs font-semibold">
                    {dictionary.admin.placeLngLabel}
                  </label>
                  <input
                    id="edit-place-lng"
                    type="number"
                    step="any"
                    min={-180}
                    max={180}
                    value={editLng}
                    onChange={(e) => setEditLng(e.target.value)}
                    className="min-h-10 w-full rounded-sm border border-border-strong bg-background px-3 font-mono text-sm"
                  />
                </div>
              </div>
              <p className="text-xs text-muted">{dictionary.admin.placeCoordsHint}</p>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <fieldset className="space-y-3 rounded-sm border border-border bg-background p-4">
                <legend className="px-1 text-xs font-semibold text-primary">
                  {dictionary.admin.translationEnHeading}
                </legend>
                <div className="space-y-1">
                  <label htmlFor="edit-en-name" className="block text-xs font-semibold">
                    {dictionary.admin.placeNameEnLabel}
                  </label>
                  <input
                    id="edit-en-name"
                    type="text"
                    required={!editKm.name.trim()}
                    value={editEn.name}
                    onChange={(e) => setEditEn({ ...editEn, name: e.target.value })}
                    className="min-h-10 w-full rounded-sm border border-border-strong bg-surface px-3 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="edit-en-short" className="block text-xs font-semibold">
                    {dictionary.admin.placeShortDescEnLabel}
                  </label>
                  <input
                    id="edit-en-short"
                    type="text"
                    maxLength={500}
                    value={editEn.shortDescription}
                    onChange={(e) => setEditEn({ ...editEn, shortDescription: e.target.value })}
                    className="min-h-10 w-full rounded-sm border border-border-strong bg-surface px-3 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="edit-en-desc" className="block text-xs font-semibold">
                    {dictionary.admin.placeDescriptionLabel}
                  </label>
                  <textarea
                    id="edit-en-desc"
                    rows={3}
                    value={editEn.description}
                    onChange={(e) => setEditEn({ ...editEn, description: e.target.value })}
                    className="w-full rounded-sm border border-border-strong bg-surface p-2.5 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="edit-en-history" className="block text-xs font-semibold">
                    {dictionary.admin.placeHistoryLabel}
                  </label>
                  <textarea
                    id="edit-en-history"
                    rows={2}
                    value={editEn.history}
                    onChange={(e) => setEditEn({ ...editEn, history: e.target.value })}
                    className="w-full rounded-sm border border-border-strong bg-surface p-2.5 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="edit-en-access" className="block text-xs font-semibold">
                    {dictionary.admin.placeAccessibilityLabel}
                  </label>
                  <textarea
                    id="edit-en-access"
                    rows={2}
                    value={editEn.accessibilityNotes}
                    onChange={(e) => setEditEn({ ...editEn, accessibilityNotes: e.target.value })}
                    className="w-full rounded-sm border border-border-strong bg-surface p-2.5 text-sm"
                  />
                </div>
              </fieldset>

              <fieldset className="space-y-3 rounded-sm border border-border bg-background p-4">
                <legend className="px-1 text-xs font-semibold text-primary">
                  {dictionary.admin.translationKmHeading}
                </legend>
                <div className="space-y-1">
                  <label htmlFor="edit-km-name" className="block text-xs font-semibold">
                    {dictionary.admin.placeNameKmLabel}
                  </label>
                  <input
                    id="edit-km-name"
                    type="text"
                    required={!editEn.name.trim()}
                    value={editKm.name}
                    onChange={(e) => setEditKm({ ...editKm, name: e.target.value })}
                    className="min-h-10 w-full rounded-sm border border-border-strong bg-surface px-3 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="edit-km-short" className="block text-xs font-semibold">
                    {dictionary.admin.placeShortDescKmLabel}
                  </label>
                  <input
                    id="edit-km-short"
                    type="text"
                    maxLength={500}
                    value={editKm.shortDescription}
                    onChange={(e) => setEditKm({ ...editKm, shortDescription: e.target.value })}
                    className="min-h-10 w-full rounded-sm border border-border-strong bg-surface px-3 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="edit-km-desc" className="block text-xs font-semibold">
                    {dictionary.admin.placeDescriptionLabel}
                  </label>
                  <textarea
                    id="edit-km-desc"
                    rows={3}
                    value={editKm.description}
                    onChange={(e) => setEditKm({ ...editKm, description: e.target.value })}
                    className="w-full rounded-sm border border-border-strong bg-surface p-2.5 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="edit-km-history" className="block text-xs font-semibold">
                    {dictionary.admin.placeHistoryLabel}
                  </label>
                  <textarea
                    id="edit-km-history"
                    rows={2}
                    value={editKm.history}
                    onChange={(e) => setEditKm({ ...editKm, history: e.target.value })}
                    className="w-full rounded-sm border border-border-strong bg-surface p-2.5 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="edit-km-access" className="block text-xs font-semibold">
                    {dictionary.admin.placeAccessibilityLabel}
                  </label>
                  <textarea
                    id="edit-km-access"
                    rows={2}
                    value={editKm.accessibilityNotes}
                    onChange={(e) => setEditKm({ ...editKm, accessibilityNotes: e.target.value })}
                    className="w-full rounded-sm border border-border-strong bg-surface p-2.5 text-sm"
                  />
                </div>
              </fieldset>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-sm bg-primary px-4 text-xs font-semibold text-surface hover:bg-primary-hover disabled:opacity-50"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>{dictionary.admin.savePlaceButton}</span>
            </button>
          </form>

          {/* Provenance & verification */}
          <div className="space-y-5 border-t border-border pt-5">
            <h3 className="text-base font-semibold text-primary">
              {dictionary.admin.provenanceSectionHeading}
            </h3>

            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase text-muted">
                {dictionary.admin.existingVerificationsHeading} ({editingPlace.verifications.length}
                )
              </h4>
              {editingPlace.verifications.length === 0 ? (
                <p className="text-sm text-muted">{dictionary.admin.noVerificationsNote}</p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {editingPlace.verifications.map((ver) => (
                    <li
                      key={ver.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-border bg-background p-3"
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <VerificationBadge status={ver.status} dictionary={dictionary} />
                          <span className="font-medium text-foreground">
                            {ver.source ? `${ver.source.publisher} — ${ver.source.title}` : '—'}
                          </span>
                        </div>
                        {ver.notes ? <p className="text-muted">{ver.notes}</p> : null}
                      </div>
                      {ver.verifiedAt ? (
                        <span className="text-muted">
                          {formatLocaleDate(ver.verifiedAt, locale)}
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              <form
                onSubmit={handleCreateSource}
                className="space-y-3 rounded-sm border border-border bg-background p-4"
              >
                <h4 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                  <Link2 className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>{dictionary.admin.addSourceHeading}</span>
                </h4>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label htmlFor="src-publisher" className="block text-xs font-semibold">
                      {dictionary.admin.sourcePublisherLabel}
                    </label>
                    <input
                      id="src-publisher"
                      type="text"
                      required
                      value={sourcePublisher}
                      onChange={(e) => setSourcePublisher(e.target.value)}
                      className="min-h-9 w-full rounded-sm border border-border-strong bg-surface px-2.5 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="src-type" className="block text-xs font-semibold">
                      {dictionary.admin.sourceTypeLabel}
                    </label>
                    <input
                      id="src-type"
                      type="text"
                      required
                      value={sourceType}
                      onChange={(e) => setSourceType(e.target.value)}
                      className="min-h-9 w-full rounded-sm border border-border-strong bg-surface px-2.5 text-xs"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label htmlFor="src-title" className="block text-xs font-semibold">
                    {dictionary.admin.sourceTitleLabel}
                  </label>
                  <input
                    id="src-title"
                    type="text"
                    required
                    value={sourceTitle}
                    onChange={(e) => setSourceTitle(e.target.value)}
                    className="min-h-9 w-full rounded-sm border border-border-strong bg-surface px-2.5 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="src-url" className="block text-xs font-semibold">
                    {dictionary.admin.sourceUrlLabel}
                  </label>
                  <input
                    id="src-url"
                    type="url"
                    value={sourceUrl}
                    onChange={(e) => setSourceUrl(e.target.value)}
                    placeholder="https://"
                    className="min-h-9 w-full rounded-sm border border-border-strong bg-surface px-2.5 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-sm border border-primary bg-surface px-3 text-xs font-semibold text-primary hover:bg-surface-subtle disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{dictionary.admin.createSourceButton}</span>
                </button>
              </form>

              <form
                onSubmit={handleAttachVerification}
                className="space-y-3 rounded-sm border border-border bg-background p-4"
              >
                <h4 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                  <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>{dictionary.admin.attachVerificationHeading}</span>
                </h4>
                {sources.length === 0 ? (
                  <p className="text-xs text-muted">{dictionary.admin.noSourcesNote}</p>
                ) : null}
                <div className="space-y-1">
                  <label htmlFor="ver-source" className="block text-xs font-semibold">
                    {dictionary.admin.selectSourceLabel}
                  </label>
                  <select
                    id="ver-source"
                    value={verSourceId}
                    onChange={(e) => setVerSourceId(e.target.value)}
                    className="min-h-9 w-full rounded-sm border border-border-strong bg-surface px-2.5 text-xs"
                  >
                    <option value="">—</option>
                    {sources.map((src) => (
                      <option key={src.id} value={src.id}>
                        {src.publisher} — {src.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label htmlFor="ver-status" className="block text-xs font-semibold">
                    {dictionary.admin.verificationStatusLabel}
                  </label>
                  <select
                    id="ver-status"
                    value={verStatus}
                    onChange={(e) => setVerStatus(e.target.value as VerificationStatus)}
                    className="min-h-9 w-full rounded-sm border border-border-strong bg-surface px-2.5 text-xs"
                  >
                    <option value="verified">{dictionary.verification.verified}</option>
                    <option value="community_reported">
                      {dictionary.verification.community_reported}
                    </option>
                    <option value="estimated">{dictionary.verification.estimated}</option>
                    <option value="unknown">{dictionary.verification.unknown}</option>
                    <option value="stale">{dictionary.verification.stale}</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label htmlFor="ver-notes" className="block text-xs font-semibold">
                    {dictionary.admin.verificationNotesLabel}
                  </label>
                  <input
                    id="ver-notes"
                    type="text"
                    value={verNotes}
                    onChange={(e) => setVerNotes(e.target.value)}
                    className="min-h-9 w-full rounded-sm border border-border-strong bg-surface px-2.5 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy || (verStatus === 'verified' && !verSourceId)}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-sm bg-primary px-3 text-xs font-semibold text-surface hover:bg-primary-hover disabled:opacity-50"
                >
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{dictionary.admin.attachVerificationButton}</span>
                </button>
              </form>
            </div>
          </div>
        </section>
      ) : loadingPlaceId ? (
        <div className="rounded-md border border-border bg-surface p-6 text-sm text-muted">
          {dictionary.admin.loadingPlaceNote}
        </div>
      ) : null}

      {/* Places table */}
      <section className="overflow-x-auto rounded-md border border-border bg-surface">
        {places.length === 0 ? (
          <p className="p-6 text-sm text-muted">{dictionary.admin.noItemsNote}</p>
        ) : (
          <table className="w-full min-w-[680px] divide-y divide-border text-left text-sm">
            <thead className="bg-surface-subtle text-xs font-semibold uppercase text-muted">
              <tr>
                <th className="px-4 py-3">{dictionary.admin.placeTableColName}</th>
                <th className="px-4 py-3">{dictionary.admin.placeTableColArea}</th>
                <th className="px-4 py-3">{dictionary.admin.placeTableColStatus}</th>
                <th className="px-4 py-3">{dictionary.admin.placeTableColVerification}</th>
                <th className="px-4 py-3">{dictionary.admin.placeTableColActions}</th>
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
                    <VerificationBadge status={place.verificationStatus} dictionary={dictionary} />
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      disabled={busy || loadingPlaceId === place.id}
                      onClick={() => openEditor(place.id)}
                      className="inline-flex min-h-8 items-center gap-1 rounded-sm border border-border-strong bg-background px-2.5 text-xs font-semibold text-foreground hover:border-primary disabled:opacity-50"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{dictionary.admin.editPlaceAction}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
