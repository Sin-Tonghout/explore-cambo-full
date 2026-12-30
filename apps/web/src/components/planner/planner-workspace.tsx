'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  CopyPlus,
  Lock,
  LogOut,
  MapPin,
  Plus,
  RefreshCw,
  Share2,
  Trash2,
  Unlock,
  Wallet,
  X,
} from 'lucide-react';
import type {
  AdministrativeAreaSummaryDto,
  AuthUserDto,
  Currency,
  ExpenseSplitType,
  ExpenseStatus,
  RecommendationWarningDto,
  TripBudgetSummaryDto,
  TripDetailDto,
  TripPace,
  TripShareLinkDto,
  TripSummaryDto,
} from '@explore-cambo/contracts';
import type { Dictionary } from '@/lib/i18n';
import type { Locale } from '@/lib/i18n/config';
import { authClient, plannerClient } from '@/lib/api/planner-client';
import { AuthPanel } from '@/components/auth/auth-panel';
import { PlaceMap, type MapPlacePoint } from '@/components/map/place-map';

export function PlannerWorkspace({
  locale,
  dictionary,
}: {
  locale: Locale;
  dictionary: Dictionary;
}) {
  const [authChecked, setAuthChecked] = useState(false);
  const [user, setUser] = useState<AuthUserDto | null>(null);
  const [provinces, setProvinces] = useState<AdministrativeAreaSummaryDto[]>([]);
  const [trips, setTrips] = useState<TripSummaryDto[]>([]);
  const [activeTrip, setActiveTrip] = useState<TripDetailDto | null>(null);
  const [selectedDayId, setSelectedDayId] = useState<string>('');
  const [warnings, setWarnings] = useState<RecommendationWarningDto[]>([]);
  const [budget, setBudget] = useState<TripBudgetSummaryDto | null>(null);
  const [budgetTravelers, setBudgetTravelers] = useState(1);
  const [shareLinks, setShareLinks] = useState<TripShareLinkDto[]>([]);
  const [latestShareUrl, setLatestShareUrl] = useState<string | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);
  const [conflictActive, setConflictActive] = useState(false);
  const [confirmDeleteTrip, setConfirmDeleteTrip] = useState(false);
  const [showRegenPreview, setShowRegenPreview] = useState(false);
  const [showDayMap, setShowDayMap] = useState(false);
  const regenTriggerRef = useRef<HTMLButtonElement | null>(null);
  const regenCancelRef = useRef<HTMLButtonElement | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Create trip form state
  const [createMode, setCreateMode] = useState<'blank' | 'generate'>('blank');
  const [newTitle, setNewTitle] = useState('');
  const [newAreaId, setNewAreaId] = useState('');
  const [newDuration, setNewDuration] = useState(3);
  const [newStartDate, setNewStartDate] = useState('');
  const [newPace, setNewPace] = useState<TripPace>('balanced');
  const [newTravelers, setNewTravelers] = useState(1);

  // Add activity state
  const [actTitle, setActTitle] = useState('');
  const [actCost, setActCost] = useState('');
  const [actCurrency, setActCurrency] = useState<Currency>('USD');
  const [actNotes, setActNotes] = useState('');

  // Add expense state
  const [expCategory, setExpCategory] = useState('transport');
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expCurrency, setExpCurrency] = useState<Currency>('USD');
  const [expSplit, setExpSplit] = useState<ExpenseSplitType>('shared');
  const [expStatus, setExpStatus] = useState<ExpenseStatus>('estimated');

  // Share link expiry state
  const [shareDays, setShareDays] = useState('7');

  const flashSuccess = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage((prev) => (prev === msg ? null : prev)), 3000);
  };

  const loadTripExtras = useCallback(async (tripId: string, travelers: number) => {
    const [budgetRes, linksRes] = await Promise.all([
      plannerClient.getBudget(tripId, travelers),
      plannerClient.listShareLinks(tripId),
    ]);
    if (budgetRes.ok) setBudget(budgetRes.data);
    if (linksRes.ok) setShareLinks(linksRes.data);
  }, []);

  const openTrip = useCallback(
    async (tripId: string) => {
      setErrorMessage(null);
      setConflictActive(false);
      setConfirmDeleteTrip(false);
      setLatestShareUrl(null);

      const res = await plannerClient.getTrip(tripId);
      if (!res.ok) {
        setErrorMessage(res.message);
        return;
      }
      setActiveTrip(res.data);
      setWarnings(res.data.warnings);
      setSelectedDayId((prev) =>
        res.data.days.some((d) => d.id === prev) ? prev : (res.data.days[0]?.id ?? ''),
      );
      await loadTripExtras(res.data.id, budgetTravelers);
    },
    [budgetTravelers, loadTripExtras],
  );

  const refreshTripList = useCallback(async () => {
    const listRes = await plannerClient.listTrips();
    if (listRes.ok) {
      setTrips(listRes.data);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      const [meRes, provRes] = await Promise.all([authClient.me(), plannerClient.listProvinces()]);
      if (!active) return;

      if (provRes.ok) {
        setProvinces(provRes.data);
        if (provRes.data.length === 0) {
          setCreateMode('blank');
        } else {
          setNewAreaId(provRes.data[0]!.id);
          setCreateMode('generate');
        }
      }

      if (meRes.ok) {
        setUser(meRes.data);
        const listRes = await plannerClient.listTrips();
        if (!active) return;
        if (listRes.ok) {
          setTrips(listRes.data);
          if (listRes.data[0]) {
            await openTrip(listRes.data[0].id);
          }
        }
      }
      setAuthChecked(true);
    }
    bootstrap();
    return () => {
      active = false;
    };
  }, []);

  const closeRegenPreview = useCallback(() => {
    setShowRegenPreview(false);
    regenTriggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!showRegenPreview) return;
    regenCancelRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeRegenPreview();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showRegenPreview, closeRegenPreview]);

  const handleMutationError = (res: { status: number; code: string; message: string }) => {
    if (res.status === 409) {
      setConflictActive(true);
      setErrorMessage(dictionary.planner.conflictBannerBody);
      return;
    }
    setErrorMessage(res.message);
  };

  const handleCreateTrip = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMessage(null);

    if (createMode === 'generate' && newAreaId) {
      const res = await plannerClient.generateTrip({
        title: newTitle.trim() || undefined,
        areaIds: [newAreaId],
        durationDays: newDuration,
        startDate: newStartDate || undefined,
        travelerCount: newTravelers,
        pace: newPace,
        locale,
      });
      setBusy(false);
      if (!res.ok) {
        handleMutationError(res);
        return;
      }
      setActiveTrip(res.data.trip);
      setWarnings(res.data.warnings);
      setSelectedDayId(res.data.trip.days[0]?.id ?? '');
      setBudgetTravelers(newTravelers);
      setNewTitle('');
      await refreshTripList();
      await loadTripExtras(res.data.trip.id, newTravelers);
      flashSuccess(dictionary.planner.savedSuccess);
      return;
    }

    const res = await plannerClient.createTrip({
      title: newTitle.trim() || 'Cambodia Trip',
      startDate: newStartDate || null,
      durationDays: newDuration,
      destinationAreaIds: newAreaId ? [newAreaId] : [],
    });
    setBusy(false);
    if (!res.ok) {
      handleMutationError(res);
      return;
    }
    setActiveTrip(res.data);
    setWarnings(res.data.warnings);
    setSelectedDayId(res.data.days[0]?.id ?? '');
    setNewTitle('');
    await refreshTripList();
    await loadTripExtras(res.data.id, budgetTravelers);
    flashSuccess(dictionary.planner.savedSuccess);
  };

  const handleAddActivity = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeTrip || !selectedDayId || !actTitle.trim()) return;
    setBusy(true);
    setErrorMessage(null);

    const parsedCost = actCost.trim() ? Number(actCost) : null;
    const res = await plannerClient.addActivity(activeTrip.id, {
      expectedVersion: activeTrip.version,
      dayId: selectedDayId,
      titleSnapshot: actTitle.trim(),
      notes: actNotes.trim() || null,
      estimatedCost: parsedCost !== null && Number.isFinite(parsedCost) ? parsedCost : null,
      currency: parsedCost !== null && Number.isFinite(parsedCost) ? actCurrency : null,
    });
    setBusy(false);

    if (!res.ok) {
      handleMutationError(res);
      return;
    }
    setActiveTrip(res.data);
    setWarnings(res.data.warnings);
    setActTitle('');
    setActCost('');
    setActNotes('');
    flashSuccess(dictionary.planner.savedSuccess);
  };

  const handleToggleLock = async (activityId: string, currentlyLocked: boolean) => {
    if (!activeTrip) return;
    setBusy(true);
    const res = await plannerClient.updateActivity(activeTrip.id, activityId, {
      expectedVersion: activeTrip.version,
      isLocked: !currentlyLocked,
    });
    setBusy(false);
    if (!res.ok) {
      handleMutationError(res);
      return;
    }
    setActiveTrip(res.data);
    setWarnings(res.data.warnings);
    flashSuccess(dictionary.planner.savedSuccess);
  };

  const handleMoveOrder = async (dayId: string, fromIndex: number, direction: -1 | 1) => {
    if (!activeTrip) return;
    const day = activeTrip.days.find((d) => d.id === dayId);
    if (!day) return;
    const toIndex = fromIndex + direction;
    if (toIndex < 0 || toIndex >= day.activities.length) return;

    const ids = day.activities.map((a) => a.id);
    const [moved] = ids.splice(fromIndex, 1);
    ids.splice(toIndex, 0, moved!);

    setBusy(true);
    const res = await plannerClient.reorderActivities(activeTrip.id, {
      expectedVersion: activeTrip.version,
      days: activeTrip.days.map((d) => ({
        dayId: d.id,
        activityIds: d.id === dayId ? ids : d.activities.map((a) => a.id),
      })),
    });
    setBusy(false);
    if (!res.ok) {
      handleMutationError(res);
      return;
    }
    setActiveTrip(res.data);
    setWarnings(res.data.warnings);
    flashSuccess(dictionary.planner.savedSuccess);
  };

  const handleMoveToDay = async (activityId: string, targetDayId: string) => {
    if (!activeTrip) return;
    setBusy(true);
    const res = await plannerClient.updateActivity(activeTrip.id, activityId, {
      expectedVersion: activeTrip.version,
      dayId: targetDayId,
    });
    setBusy(false);
    if (!res.ok) {
      handleMutationError(res);
      return;
    }
    setActiveTrip(res.data);
    setWarnings(res.data.warnings);
    flashSuccess(dictionary.planner.savedSuccess);
  };

  const handleDeleteActivity = async (activityId: string) => {
    if (!activeTrip) return;
    setBusy(true);
    const res = await plannerClient.deleteActivity(activeTrip.id, activityId, activeTrip.version);
    setBusy(false);
    if (!res.ok) {
      handleMutationError(res);
      return;
    }
    setActiveTrip(res.data);
    setWarnings(res.data.warnings);
    flashSuccess(dictionary.planner.savedSuccess);
  };

  const handleRegenerateDay = async () => {
    if (!activeTrip || !selectedDayId) return;
    setShowRegenPreview(false);
    setBusy(true);
    const res = await plannerClient.regenerateDay(activeTrip.id, selectedDayId, {
      expectedVersion: activeTrip.version,
      pace: newPace,
      locale,
    });
    setBusy(false);
    if (!res.ok) {
      handleMutationError(res);
      return;
    }
    setActiveTrip(res.data.trip);
    setWarnings(res.data.warnings);
    flashSuccess(dictionary.planner.savedSuccess);
  };

  const handleDuplicateTrip = async () => {
    if (!activeTrip) return;
    setBusy(true);
    const res = await plannerClient.duplicateTrip(activeTrip.id);
    setBusy(false);
    if (!res.ok) {
      handleMutationError(res);
      return;
    }
    await refreshTripList();
    setActiveTrip(res.data);
    setSelectedDayId(res.data.days[0]?.id ?? '');
    await loadTripExtras(res.data.id, budgetTravelers);
    flashSuccess(dictionary.planner.savedSuccess);
  };

  const handleDeleteTrip = async () => {
    if (!activeTrip) return;
    setBusy(true);
    const res = await plannerClient.deleteTrip(activeTrip.id);
    setBusy(false);
    if (!res.ok) {
      handleMutationError(res);
      return;
    }
    setConfirmDeleteTrip(false);
    setActiveTrip(null);
    setBudget(null);
    setShareLinks([]);
    await refreshTripList();
  };

  const handleAddExpense = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeTrip || !expDesc.trim() || !expAmount.trim()) return;
    const amount = Number(expAmount);
    if (!Number.isFinite(amount) || amount < 0) return;
    setBusy(true);
    const res = await plannerClient.createExpense(activeTrip.id, {
      dayId: selectedDayId || null,
      category: expCategory,
      description: expDesc.trim(),
      amount,
      currency: expCurrency,
      splitType: expSplit,
      status: expStatus,
    });
    setBusy(false);
    if (!res.ok) {
      handleMutationError(res);
      return;
    }
    setExpDesc('');
    setExpAmount('');
    await loadTripExtras(activeTrip.id, budgetTravelers);
    flashSuccess(dictionary.planner.savedSuccess);
  };

  const handleDeleteExpense = async (expenseId: string) => {
    if (!activeTrip) return;
    setBusy(true);
    const res = await plannerClient.deleteExpense(activeTrip.id, expenseId);
    setBusy(false);
    if (!res.ok) {
      handleMutationError(res);
      return;
    }
    await loadTripExtras(activeTrip.id, budgetTravelers);
  };

  const handleCreateShareLink = async () => {
    if (!activeTrip) return;
    const days = Number.parseInt(shareDays, 10);
    setBusy(true);
    const res = await plannerClient.createShareLink(
      activeTrip.id,
      Number.isFinite(days) && days > 0 ? days : undefined,
    );
    setBusy(false);
    if (!res.ok) {
      handleMutationError(res);
      return;
    }
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    setLatestShareUrl(`${origin}/${locale}/shared/${res.data.token}`);
    setCopiedShare(false);
    await loadTripExtras(activeTrip.id, budgetTravelers);
  };

  const handleCopyShareUrl = async () => {
    if (!latestShareUrl || typeof navigator === 'undefined') return;
    await navigator.clipboard.writeText(latestShareUrl).catch(() => {});
    setCopiedShare(true);
  };

  const handleRevokeShareLink = async (shareId: string) => {
    if (!activeTrip) return;
    setBusy(true);
    const res = await plannerClient.revokeShareLink(activeTrip.id, shareId);
    setBusy(false);
    if (!res.ok) {
      handleMutationError(res);
      return;
    }
    await loadTripExtras(activeTrip.id, budgetTravelers);
  };

  const handleSignOut = async () => {
    await authClient.logout();
    setUser(null);
    setTrips([]);
    setActiveTrip(null);
    setBudget(null);
    setShareLinks([]);
  };

  if (!authChecked) {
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
            {dictionary.planner.title}
          </h1>
          <p className="mx-auto max-w-2xl text-sm text-muted sm:text-base">
            {dictionary.planner.subtitle}
          </p>
        </header>
        <AuthPanel
          dictionary={dictionary}
          onAuthenticated={async (authenticatedUser) => {
            setUser(authenticatedUser);
            const listRes = await plannerClient.listTrips();
            if (listRes.ok) {
              setTrips(listRes.data);
              if (listRes.data[0]) {
                await openTrip(listRes.data[0].id);
              }
            }
          }}
        />
      </div>
    );
  }

  const activeDay = activeTrip?.days.find((d) => d.id === selectedDayId) ?? activeTrip?.days[0];
  const canEdit = activeTrip?.permission === 'edit';

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-6">
        <div className="space-y-2">
          <h1
            className={`text-3xl font-semibold text-primary sm:text-4xl ${
              locale === 'km' ? '' : 'font-serif'
            }`}
          >
            {dictionary.planner.title}
          </h1>
          <p className="max-w-2xl text-sm text-muted">{dictionary.planner.suggestionNotice}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs text-muted">
            {dictionary.auth.signedInAs}{' '}
            <span className="font-semibold text-foreground">{user.displayName}</span>
          </span>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-sm border border-border-strong bg-surface px-3 text-xs font-semibold text-foreground hover:bg-surface-subtle"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{dictionary.auth.signOutButton}</span>
          </button>
        </div>
      </header>

      {/* Banners */}
      {statusMessage ? (
        <div
          role="status"
          className="rounded-sm border border-verified-border bg-verified-bg px-4 py-2.5 text-sm font-medium text-verified-fg"
        >
          {statusMessage}
        </div>
      ) : null}

      {conflictActive && activeTrip ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-stale-border bg-stale-bg px-4 py-3 text-sm text-stale-fg"
        >
          <div>
            <p className="font-semibold">{dictionary.planner.conflictBannerTitle}</p>
            <p className="text-xs">{dictionary.planner.conflictBannerBody}</p>
          </div>
          <button
            type="button"
            onClick={() => openTrip(activeTrip.id)}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-sm bg-primary px-4 text-xs font-semibold text-surface"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{dictionary.planner.reloadButton}</span>
          </button>
        </div>
      ) : errorMessage ? (
        <div
          role="alert"
          className="rounded-sm border border-danger-border bg-danger-bg px-4 py-3 text-sm text-danger-fg"
        >
          {errorMessage}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left Sidebar: Trip List + New Trip Form */}
        <aside className="space-y-6">
          <section className="space-y-3 rounded-md border border-border bg-surface p-5">
            <h2 className="text-base font-semibold text-foreground">
              {dictionary.planner.yourTripsHeading}
            </h2>
            {trips.length === 0 ? (
              <p className="text-sm text-muted">{dictionary.planner.noTripsBody}</p>
            ) : (
              <ul className="space-y-2">
                {trips.map((trip) => (
                  <li key={trip.id}>
                    <button
                      type="button"
                      onClick={() => openTrip(trip.id)}
                      aria-current={activeTrip?.id === trip.id ? 'true' : undefined}
                      className={`flex min-h-11 w-full flex-col items-start rounded-sm border px-3 py-2 text-left text-sm transition-colors ${
                        activeTrip?.id === trip.id
                          ? 'border-primary bg-primary text-surface'
                          : 'border-border bg-background text-foreground hover:border-primary'
                      }`}
                    >
                      <span className="font-semibold">{trip.title}</span>
                      <span
                        className={`text-xs ${
                          activeTrip?.id === trip.id ? 'text-ivory-50/80' : 'text-muted'
                        }`}
                      >
                        {trip.dayCount} {dictionary.planner.dayCountUnit} · v{trip.version}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="space-y-4 rounded-md border border-border bg-surface p-5">
            <h2 className="text-base font-semibold text-foreground">
              {dictionary.planner.createTripHeading}
            </h2>
            <div className="grid grid-cols-2 gap-1 rounded-sm border border-border bg-background p-1">
              <button
                type="button"
                onClick={() => setCreateMode('blank')}
                className={`min-h-9 rounded-sm text-xs font-semibold ${
                  createMode === 'blank' ? 'bg-primary text-surface' : 'text-foreground'
                }`}
              >
                {dictionary.planner.modeBlank}
              </button>
              <button
                type="button"
                disabled={provinces.length === 0}
                onClick={() => setCreateMode('generate')}
                className={`min-h-9 rounded-sm text-xs font-semibold disabled:opacity-50 ${
                  createMode === 'generate' ? 'bg-primary text-surface' : 'text-foreground'
                }`}
              >
                {dictionary.planner.modeGenerate}
              </button>
            </div>

            <form onSubmit={handleCreateTrip} className="space-y-3">
              <div className="space-y-1">
                <label htmlFor="new-trip-title" className="block text-xs font-semibold">
                  {dictionary.planner.tripTitleLabel}
                </label>
                <input
                  id="new-trip-title"
                  type="text"
                  required={createMode === 'blank'}
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder={dictionary.planner.tripTitlePlaceholder}
                  className="min-h-10 w-full rounded-sm border border-border-strong bg-surface px-3 text-sm"
                />
              </div>

              {provinces.length === 0 ? (
                <p className="text-xs text-muted">{dictionary.planner.noProvincesNote}</p>
              ) : (
                <div className="space-y-1">
                  <label htmlFor="new-trip-area" className="block text-xs font-semibold">
                    {dictionary.planner.destinationLabel}
                  </label>
                  <select
                    id="new-trip-area"
                    value={newAreaId}
                    onChange={(e) => setNewAreaId(e.target.value)}
                    className="min-h-10 w-full rounded-sm border border-border-strong bg-surface px-3 text-sm"
                  >
                    {provinces.map((p) => (
                      <option key={p.id} value={p.id}>
                        {locale === 'km' ? p.nameKm : p.nameEn}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="new-trip-days" className="block text-xs font-semibold">
                    {dictionary.planner.durationDaysLabel}
                  </label>
                  <input
                    id="new-trip-days"
                    type="number"
                    min={1}
                    max={30}
                    value={newDuration}
                    onChange={(e) => setNewDuration(Number(e.target.value) || 1)}
                    className="min-h-10 w-full rounded-sm border border-border-strong bg-surface px-3 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="new-trip-date" className="block text-xs font-semibold">
                    {dictionary.planner.startDateLabel}
                  </label>
                  <input
                    id="new-trip-date"
                    type="date"
                    value={newStartDate}
                    onChange={(e) => setNewStartDate(e.target.value)}
                    className="min-h-10 w-full rounded-sm border border-border-strong bg-surface px-2 text-sm"
                  />
                </div>
              </div>

              {createMode === 'generate' ? (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label htmlFor="new-trip-pace" className="block text-xs font-semibold">
                      {dictionary.planner.paceLabel}
                    </label>
                    <select
                      id="new-trip-pace"
                      value={newPace}
                      onChange={(e) => setNewPace(e.target.value as TripPace)}
                      className="min-h-10 w-full rounded-sm border border-border-strong bg-surface px-2 text-xs"
                    >
                      <option value="relaxed">{dictionary.planner.paceRelaxed}</option>
                      <option value="balanced">{dictionary.planner.paceBalanced}</option>
                      <option value="packed">{dictionary.planner.pacePacked}</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="new-trip-travelers" className="block text-xs font-semibold">
                      {dictionary.planner.travelersLabel}
                    </label>
                    <input
                      id="new-trip-travelers"
                      type="number"
                      min={1}
                      max={50}
                      value={newTravelers}
                      onChange={(e) => setNewTravelers(Number(e.target.value) || 1)}
                      className="min-h-10 w-full rounded-sm border border-border-strong bg-surface px-3 text-sm"
                    />
                  </div>
                </div>
              ) : null}

              <button
                type="submit"
                disabled={busy}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-sm bg-primary px-4 text-sm font-semibold text-surface hover:bg-primary-hover disabled:opacity-60"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>
                  {busy
                    ? dictionary.planner.generating
                    : createMode === 'generate'
                      ? dictionary.planner.generateButton
                      : dictionary.planner.createBlankButton}
                </span>
              </button>
            </form>
          </section>
        </aside>

        {/* Main Workspace: Active Trip Editor + Budget + Share */}
        <div className="space-y-6 lg:col-span-2">
          {!activeTrip ? (
            <div className="rounded-md border border-border bg-surface p-8 text-center">
              <h2 className="text-lg font-semibold text-primary">
                {dictionary.planner.noTripsTitle}
              </h2>
              <p className="mt-2 text-sm text-muted">{dictionary.planner.noTripsBody}</p>
            </div>
          ) : (
            <>
              {/* Active Trip Header */}
              <section className="space-y-4 rounded-md border border-border bg-surface p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-sm bg-surface-subtle px-2 py-0.5 font-mono text-xs text-muted">
                        {dictionary.planner.versionLabel} {activeTrip.version}
                      </span>
                      {activeTrip.startDate ? (
                        <span className="text-xs text-muted">{activeTrip.startDate}</span>
                      ) : null}
                    </div>
                    <h2 className="mt-1 font-serif text-2xl font-semibold text-primary">
                      {activeTrip.title}
                    </h2>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleDuplicateTrip}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-sm border border-border-strong bg-surface px-3 text-xs font-semibold text-foreground hover:bg-surface-subtle"
                    >
                      <CopyPlus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{dictionary.planner.duplicateButton}</span>
                    </button>
                    {activeTrip.ownerId === user.id ? (
                      !confirmDeleteTrip ? (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteTrip(true)}
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-sm border border-danger-border bg-danger-bg px-3 text-xs font-semibold text-danger-fg"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{dictionary.planner.deleteTripButton}</span>
                        </button>
                      ) : (
                        <div className="flex items-center gap-2 rounded-sm border border-danger-border bg-danger-bg px-3 py-1.5 text-xs">
                          <span className="text-danger-fg">
                            {dictionary.planner.confirmDeleteTrip}
                          </span>
                          <button
                            type="button"
                            onClick={handleDeleteTrip}
                            className="rounded-sm bg-danger-fg px-2.5 py-1 font-semibold text-surface"
                          >
                            {dictionary.planner.confirmButton}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteTrip(false)}
                            className="rounded-sm border border-border bg-surface px-2.5 py-1 font-semibold text-foreground"
                          >
                            {dictionary.planner.cancelButton}
                          </button>
                        </div>
                      )
                    ) : null}
                  </div>
                </div>

                {/* Day Tabs */}
                <div
                  role="tablist"
                  aria-label={dictionary.planner.dayLabel}
                  className="flex flex-wrap gap-2 border-t border-border pt-4"
                >
                  {activeTrip.days.map((day) => {
                    const selected = activeDay?.id === day.id;
                    return (
                      <button
                        key={day.id}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => setSelectedDayId(day.id)}
                        className={`inline-flex min-h-10 items-center gap-1.5 rounded-sm border px-3 text-xs font-semibold transition-colors ${
                          selected
                            ? 'border-primary bg-primary text-surface'
                            : 'border-border bg-background text-foreground hover:border-primary'
                        }`}
                      >
                        <span>
                          {dictionary.planner.dayLabel} {day.dayNumber}
                        </span>
                        {day.date ? <span className="opacity-80">({day.date})</span> : null}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Warnings */}
              {warnings.length > 0 ? (
                <section
                  aria-label={dictionary.planner.warningsHeading}
                  className="space-y-2 rounded-md border border-estimated-border bg-estimated-bg p-4 text-sm text-estimated-fg"
                >
                  <div className="flex items-center gap-2 font-semibold">
                    <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                    <span>{dictionary.planner.warningsHeading}</span>
                  </div>
                  <ul className="list-inside list-disc space-y-1 text-xs">
                    {warnings.slice(0, 8).map((w, idx) => (
                      <li key={`${w.code}-${idx}`}>{w.message}</li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {/* Active Day Timeline + Keyboard Reorder */}
              {activeDay ? (
                <section className="space-y-4 rounded-md border border-border bg-surface p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-semibold text-primary">
                        {dictionary.planner.dayLabel} {activeDay.dayNumber}
                      </h3>
                      {canEdit ? (
                        <p className="text-xs text-muted">{dictionary.planner.regenerateHint}</p>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        aria-expanded={showDayMap}
                        onClick={() => setShowDayMap((prev) => !prev)}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-sm border border-border-strong bg-surface px-3 text-xs font-semibold text-foreground hover:border-primary"
                      >
                        <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {showDayMap
                            ? dictionary.planner.hideMapToggle
                            : dictionary.planner.showMapToggle}
                        </span>
                      </button>
                      {canEdit && activeTrip.destinations.length > 0 ? (
                        <button
                          ref={regenTriggerRef}
                          type="button"
                          disabled={busy}
                          onClick={() => setShowRegenPreview(true)}
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-sm border border-primary bg-surface px-3 text-xs font-semibold text-primary hover:bg-surface-subtle"
                        >
                          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{dictionary.planner.regenerateDayButton}</span>
                        </button>
                      ) : null}
                    </div>
                  </div>

                  {showDayMap ? (
                    <PlaceMap
                      locale={locale}
                      labels={dictionary.map}
                      points={activeDay.activities
                        .filter((act) => act.placeSlug)
                        .map((act): MapPlacePoint => ({
                          id: act.id,
                          slug: act.placeSlug ?? act.id,
                          name: act.titleSnapshot,
                          areaLabel: `${dictionary.planner.dayLabel} ${activeDay.dayNumber}`,
                          latitude: act.latitude ?? null,
                          longitude: act.longitude ?? null,
                        }))}
                    />
                  ) : null}

                  {activeDay.activities.length === 0 ? (
                    <div className="rounded-sm border border-border bg-background p-5 text-sm text-muted">
                      <p className="font-semibold text-foreground">
                        {dictionary.planner.noActivitiesTitle}
                      </p>
                      <p className="mt-1">{dictionary.planner.noActivitiesBody}</p>
                    </div>
                  ) : (
                    <ol className="space-y-3">
                      {activeDay.activities.map((act, idx) => (
                        <li
                          key={act.id}
                          className="space-y-3 rounded-sm border border-border bg-background p-4"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-xs text-muted">#{idx + 1}</span>
                                <h4 className="text-sm font-semibold text-foreground">
                                  {act.titleSnapshot}
                                </h4>
                                {act.isLocked ? (
                                  <span className="inline-flex items-center gap-1 rounded-sm bg-verified-bg px-2 py-0.5 text-[11px] font-medium text-verified-fg">
                                    <Lock className="h-3 w-3" aria-hidden="true" />
                                    <span>{dictionary.planner.lockedBadge}</span>
                                  </span>
                                ) : null}
                                {act.isUserEdited ? (
                                  <span className="rounded-sm bg-estimated-bg px-2 py-0.5 text-[11px] font-medium text-estimated-fg">
                                    {dictionary.planner.editedBadge}
                                  </span>
                                ) : null}
                              </div>
                              {act.estimatedCost && act.currency ? (
                                <p className="font-mono text-xs text-primary">
                                  {act.estimatedCost} {act.currency}
                                </p>
                              ) : null}
                              {act.notes ? <p className="text-xs text-muted">{act.notes}</p> : null}
                            </div>
                          </div>

                          {canEdit ? (
                            <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                              <button
                                type="button"
                                disabled={busy || idx === 0}
                                onClick={() => handleMoveOrder(activeDay.id, idx, -1)}
                                className="inline-flex min-h-9 items-center gap-1 rounded-sm border border-border bg-surface px-2.5 text-xs font-medium text-foreground disabled:opacity-40"
                              >
                                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>{dictionary.planner.moveUpAction}</span>
                              </button>
                              <button
                                type="button"
                                disabled={busy || idx === activeDay.activities.length - 1}
                                onClick={() => handleMoveOrder(activeDay.id, idx, 1)}
                                className="inline-flex min-h-9 items-center gap-1 rounded-sm border border-border bg-surface px-2.5 text-xs font-medium text-foreground disabled:opacity-40"
                              >
                                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>{dictionary.planner.moveDownAction}</span>
                              </button>

                              {activeTrip.days.length > 1 ? (
                                <label className="inline-flex items-center gap-1.5 text-xs text-muted">
                                  <span>{dictionary.planner.moveToDayLabel}</span>
                                  <select
                                    value={activeDay.id}
                                    disabled={busy}
                                    onChange={(e) => handleMoveToDay(act.id, e.target.value)}
                                    className="min-h-9 rounded-sm border border-border bg-surface px-2 text-xs text-foreground"
                                  >
                                    {activeTrip.days.map((d) => (
                                      <option key={d.id} value={d.id}>
                                        {dictionary.planner.dayLabel} {d.dayNumber}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                              ) : null}

                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleToggleLock(act.id, act.isLocked)}
                                className="inline-flex min-h-9 items-center gap-1 rounded-sm border border-border bg-surface px-2.5 text-xs font-medium text-foreground"
                              >
                                {act.isLocked ? (
                                  <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                                ) : (
                                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                                )}
                                <span>
                                  {act.isLocked
                                    ? dictionary.planner.unlockAction
                                    : dictionary.planner.lockAction}
                                </span>
                              </button>

                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleDeleteActivity(act.id)}
                                className="inline-flex min-h-9 items-center gap-1 rounded-sm border border-danger-border bg-danger-bg px-2.5 text-xs font-medium text-danger-fg"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>{dictionary.planner.removeActivityAction}</span>
                              </button>
                            </div>
                          ) : null}
                        </li>
                      ))}
                    </ol>
                  )}

                  {canEdit ? (
                    <form
                      onSubmit={handleAddActivity}
                      className="space-y-3 border-t border-border pt-4"
                    >
                      <h4 className="text-sm font-semibold text-foreground">
                        {dictionary.planner.addActivityHeading}
                      </h4>
                      <div className="grid gap-3 sm:grid-cols-4">
                        <input
                          type="text"
                          required
                          placeholder={dictionary.planner.activityTitleLabel}
                          aria-label={dictionary.planner.activityTitleLabel}
                          value={actTitle}
                          onChange={(e) => setActTitle(e.target.value)}
                          className="min-h-10 rounded-sm border border-border-strong bg-surface px-3 text-sm sm:col-span-2"
                        />
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          placeholder={dictionary.planner.activityCostLabel}
                          aria-label={dictionary.planner.activityCostLabel}
                          value={actCost}
                          onChange={(e) => setActCost(e.target.value)}
                          className="min-h-10 rounded-sm border border-border-strong bg-surface px-3 text-sm"
                        />
                        <select
                          aria-label={dictionary.planner.currencyLabel}
                          value={actCurrency}
                          onChange={(e) => setActCurrency(e.target.value as Currency)}
                          className="min-h-10 rounded-sm border border-border-strong bg-surface px-3 text-sm"
                        >
                          <option value="USD">USD</option>
                          <option value="KHR">KHR</option>
                        </select>
                      </div>
                      <div className="flex flex-wrap gap-3">
                        <input
                          type="text"
                          placeholder={dictionary.planner.activityNotesLabel}
                          aria-label={dictionary.planner.activityNotesLabel}
                          value={actNotes}
                          onChange={(e) => setActNotes(e.target.value)}
                          className="min-h-10 flex-1 rounded-sm border border-border-strong bg-surface px-3 text-sm"
                        />
                        <button
                          type="submit"
                          disabled={busy}
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-sm bg-primary px-4 text-sm font-semibold text-surface hover:bg-primary-hover"
                        >
                          <Plus className="h-4 w-4" aria-hidden="true" />
                          <span>{dictionary.planner.addActivityButton}</span>
                        </button>
                      </div>
                    </form>
                  ) : null}
                </section>
              ) : null}

              {/* Budget Panel */}
              <section className="space-y-4 rounded-md border border-border bg-surface p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Wallet className="h-5 w-5 text-primary" aria-hidden="true" />
                    <h3 className="text-lg font-semibold text-primary">
                      {dictionary.planner.budgetHeading}
                    </h3>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs text-muted">
                    <span>{dictionary.planner.budgetTravelersLabel}</span>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={budgetTravelers}
                      onChange={async (e) => {
                        const count = Math.max(1, Number(e.target.value) || 1);
                        setBudgetTravelers(count);
                        await loadTripExtras(activeTrip.id, count);
                      }}
                      className="min-h-9 w-16 rounded-sm border border-border-strong bg-surface px-2 text-sm text-foreground"
                    />
                  </label>
                </div>

                <p className="text-xs text-muted">{dictionary.planner.budgetStopNote}</p>

                {budget && budget.totalsByCurrency.length > 0 ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {budget.totalsByCurrency.map((row) => (
                      <div
                        key={row.currency}
                        className="rounded-sm border border-border bg-background p-4 text-sm"
                      >
                        <p className="font-mono text-lg font-semibold text-primary">
                          {row.combinedTotal} {row.currency}
                        </p>
                        <p className="mt-1 text-xs text-muted">
                          {dictionary.planner.estimatedLabel}: {row.estimatedTotal} ·{' '}
                          {dictionary.planner.actualLabel}: {row.actualTotal}
                        </p>
                        <p className="text-xs text-muted">
                          {dictionary.planner.perPersonLabel}: {row.perPersonTotal} {row.currency}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted">{dictionary.planner.noExpensesNote}</p>
                )}

                {budget?.exchangeRate && budget.convertedTotals ? (
                  <div className="rounded-sm border border-verified-border bg-verified-bg p-3 text-xs text-verified-fg">
                    <p className="font-semibold">
                      {dictionary.planner.convertedHeading}: {budget.convertedTotals.USD.total} USD
                      {' / '}
                      {budget.convertedTotals.KHR.total} KHR
                    </p>
                    <p className="mt-0.5">
                      {dictionary.planner.exchangeRateLabel}: 1 {budget.exchangeRate.baseCurrency} ={' '}
                      {budget.exchangeRate.rate} {budget.exchangeRate.quoteCurrency} (
                      {budget.exchangeRate.source}, {budget.exchangeRate.effectiveDate})
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-muted">{dictionary.planner.noRateNote}</p>
                )}

                {budget && budget.expenses.length > 0 ? (
                  <ul className="divide-y divide-border text-sm">
                    {budget.expenses.map((exp) => (
                      <li
                        key={exp.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                      >
                        <div>
                          <p className="font-medium text-foreground">{exp.description}</p>
                          <p className="text-xs text-muted">
                            {exp.category.toLowerCase() === 'transport' ? dictionary.planner.transportCategory : exp.category} ·{' '}
                            {exp.splitType === 'shared'
                              ? dictionary.planner.sharedLabel
                              : dictionary.planner.perPersonLabel}{' '}
                            ·{' '}
                            {exp.status === 'actual'
                              ? dictionary.planner.actualLabel
                              : dictionary.planner.estimatedLabel}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-sm font-semibold text-primary">
                            {exp.amount} {exp.currency}
                          </span>
                          {canEdit ? (
                            <button
                              type="button"
                              onClick={() => handleDeleteExpense(exp.id)}
                              aria-label={dictionary.planner.deleteExpenseAction}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-sm border border-danger-border bg-danger-bg text-danger-fg"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : null}

                {canEdit ? (
                  <form
                    onSubmit={handleAddExpense}
                    className="space-y-3 border-t border-border pt-4"
                  >
                    <h4 className="text-sm font-semibold text-foreground">
                      {dictionary.planner.addExpenseHeading}
                    </h4>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <input
                        type="text"
                        required
                        placeholder={dictionary.planner.expenseCategoryLabel}
                        aria-label={dictionary.planner.expenseCategoryLabel}
                        value={expCategory}
                        onChange={(e) => setExpCategory(e.target.value)}
                        className="min-h-10 rounded-sm border border-border-strong bg-surface px-3 text-sm"
                      />
                      <input
                        type="text"
                        required
                        placeholder={dictionary.planner.expenseDescriptionLabel}
                        aria-label={dictionary.planner.expenseDescriptionLabel}
                        value={expDesc}
                        onChange={(e) => setExpDesc(e.target.value)}
                        className="min-h-10 rounded-sm border border-border-strong bg-surface px-3 text-sm sm:col-span-2"
                      />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-5">
                      <input
                        type="number"
                        required
                        min={0}
                        step="0.01"
                        placeholder={dictionary.planner.expenseAmountLabel}
                        aria-label={dictionary.planner.expenseAmountLabel}
                        value={expAmount}
                        onChange={(e) => setExpAmount(e.target.value)}
                        className="min-h-10 rounded-sm border border-border-strong bg-surface px-3 text-sm"
                      />
                      <select
                        aria-label={dictionary.planner.currencyLabel}
                        value={expCurrency}
                        onChange={(e) => setExpCurrency(e.target.value as Currency)}
                        className="min-h-10 rounded-sm border border-border-strong bg-surface px-2 text-sm"
                      >
                        <option value="USD">USD</option>
                        <option value="KHR">KHR</option>
                      </select>
                      <select
                        aria-label={dictionary.planner.expenseSplitLabel}
                        value={expSplit}
                        onChange={(e) => setExpSplit(e.target.value as ExpenseSplitType)}
                        className="min-h-10 rounded-sm border border-border-strong bg-surface px-2 text-sm"
                      >
                        <option value="shared">{dictionary.planner.sharedLabel}</option>
                        <option value="per_person">{dictionary.planner.perPersonLabel}</option>
                      </select>
                      <select
                        aria-label={dictionary.planner.expenseStatusLabel}
                        value={expStatus}
                        onChange={(e) => setExpStatus(e.target.value as ExpenseStatus)}
                        className="min-h-10 rounded-sm border border-border-strong bg-surface px-2 text-sm"
                      >
                        <option value="estimated">{dictionary.planner.estimatedLabel}</option>
                        <option value="actual">{dictionary.planner.actualLabel}</option>
                      </select>
                      <button
                        type="submit"
                        disabled={busy}
                        className="inline-flex min-h-10 items-center justify-center rounded-sm bg-primary px-3 text-xs font-semibold text-surface hover:bg-primary-hover"
                      >
                        {dictionary.planner.addExpenseButton}
                      </button>
                    </div>
                  </form>
                ) : null}
              </section>

              {/* Share Links */}
              {canEdit ? (
                <section className="space-y-4 rounded-md border border-border bg-surface p-6">
                  <div className="flex items-center gap-2">
                    <Share2 className="h-5 w-5 text-primary" aria-hidden="true" />
                    <h3 className="text-lg font-semibold text-primary">
                      {dictionary.planner.shareHeading}
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-end gap-3">
                    <div className="space-y-1">
                      <label htmlFor="share-expiry" className="block text-xs font-semibold">
                        {dictionary.planner.shareExpiryLabel}
                      </label>
                      <input
                        id="share-expiry"
                        type="number"
                        min={1}
                        max={365}
                        value={shareDays}
                        onChange={(e) => setShareDays(e.target.value)}
                        className="min-h-10 w-24 rounded-sm border border-border-strong bg-surface px-3 text-sm"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleCreateShareLink}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-sm bg-primary px-4 text-sm font-semibold text-surface hover:bg-primary-hover"
                    >
                      <Share2 className="h-4 w-4" aria-hidden="true" />
                      <span>{dictionary.planner.createShareButton}</span>
                    </button>
                  </div>

                  {latestShareUrl ? (
                    <div className="space-y-2 rounded-sm border border-estimated-border bg-estimated-bg p-3 text-xs">
                      <p className="font-medium text-estimated-fg">
                        {dictionary.planner.shareOneTimeNote}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          readOnly
                          value={latestShareUrl}
                          className="min-h-9 flex-1 rounded-sm border border-border bg-surface px-2 font-mono text-xs text-foreground"
                        />
                        <button
                          type="button"
                          onClick={handleCopyShareUrl}
                          className="inline-flex min-h-9 items-center gap-1 rounded-sm bg-primary px-3 font-semibold text-surface"
                        >
                          {copiedShare ? (
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>
                            {copiedShare
                              ? dictionary.planner.copiedLabel
                              : dictionary.planner.copyLinkButton}
                          </span>
                        </button>
                      </div>
                    </div>
                  ) : null}

                  {shareLinks.length === 0 ? (
                    <p className="text-sm text-muted">{dictionary.planner.noShareLinksNote}</p>
                  ) : (
                    <ul className="divide-y divide-border text-xs">
                      {shareLinks.map((link) => (
                        <li
                          key={link.id}
                          className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`rounded-sm px-2 py-0.5 font-medium ${
                                link.revokedAt
                                  ? 'bg-danger-bg text-danger-fg'
                                  : 'bg-verified-bg text-verified-fg'
                              }`}
                            >
                              {link.revokedAt
                                ? dictionary.planner.revokedBadge
                                : dictionary.planner.activeBadge}
                            </span>
                            <span className="text-muted">
                              {link.expiresAt
                                ? `${dictionary.planner.shareExpiryLabel}: ${link.expiresAt.slice(0, 10)}`
                                : dictionary.planner.activeBadge}
                            </span>
                          </div>
                          {!link.revokedAt ? (
                            <button
                              type="button"
                              onClick={() => handleRevokeShareLink(link.id)}
                              className="rounded-sm border border-danger-border bg-danger-bg px-2.5 py-1 font-semibold text-danger-fg"
                            >
                              {dictionary.planner.revokeShareButton}
                            </button>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              ) : null}
            </>
          )}
        </div>
      </div>

      {/* Day regeneration preview dialog */}
      {showRegenPreview && activeDay ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/50 p-4"
          onClick={closeRegenPreview}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="regen-preview-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg space-y-5 rounded-md border border-border bg-surface p-6 text-foreground shadow-lg"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <h2 id="regen-preview-title" className="text-lg font-semibold text-primary">
                  {dictionary.planner.regenPreviewTitle} ({dictionary.planner.dayLabel}{' '}
                  {activeDay.dayNumber})
                </h2>
                <p className="text-sm text-muted">{dictionary.planner.regenPreviewBody}</p>
              </div>
              <button
                type="button"
                onClick={closeRegenPreview}
                aria-label={dictionary.planner.cancelButton}
                className="inline-flex h-9 w-9 items-center justify-center rounded-sm border border-border bg-background text-foreground hover:bg-surface-subtle"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {(() => {
              const protectedActs = activeDay.activities.filter(
                (a) => a.isLocked || a.isUserEdited,
              );
              const replaceableActs = activeDay.activities.filter(
                (a) => !a.isLocked && !a.isUserEdited,
              );
              return (
                <div className="space-y-4 text-sm">
                  <div className="space-y-2 rounded-sm border border-verified-border bg-verified-bg p-3">
                    <h3 className="flex items-center gap-1.5 text-xs font-semibold text-verified-fg">
                      <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {dictionary.planner.regenProtectedHeading} ({protectedActs.length})
                      </span>
                    </h3>
                    {protectedActs.length === 0 ? (
                      <p className="text-xs text-muted">{dictionary.planner.regenNoneProtected}</p>
                    ) : (
                      <ul className="space-y-1 text-xs text-foreground">
                        {protectedActs.map((act) => (
                          <li key={act.id} className="flex flex-wrap items-center gap-2">
                            <span className="font-medium">{act.titleSnapshot}</span>
                            {act.isLocked ? (
                              <span className="rounded-sm bg-surface px-1.5 py-0.5 text-[10px] font-semibold text-verified-fg">
                                {dictionary.planner.lockedBadge}
                              </span>
                            ) : null}
                            {act.isUserEdited ? (
                              <span className="rounded-sm bg-surface px-1.5 py-0.5 text-[10px] font-semibold text-estimated-fg">
                                {dictionary.planner.editedBadge}
                              </span>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="space-y-2 rounded-sm border border-estimated-border bg-estimated-bg p-3">
                    <h3 className="flex items-center gap-1.5 text-xs font-semibold text-estimated-fg">
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {dictionary.planner.regenReplaceableHeading} ({replaceableActs.length})
                      </span>
                    </h3>
                    {replaceableActs.length === 0 ? (
                      <p className="text-xs text-muted">
                        {dictionary.planner.regenNoneReplaceable}
                      </p>
                    ) : (
                      <ul className="list-inside list-disc space-y-1 text-xs text-foreground">
                        {replaceableActs.map((act) => (
                          <li key={act.id}>{act.titleSnapshot}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              );
            })()}

            <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
              <button
                ref={regenCancelRef}
                type="button"
                onClick={closeRegenPreview}
                className="min-h-10 rounded-sm border border-border-strong bg-surface px-4 text-xs font-semibold text-foreground hover:bg-surface-subtle"
              >
                {dictionary.planner.cancelButton}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleRegenerateDay}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-sm bg-primary px-4 text-xs font-semibold text-surface hover:bg-primary-hover disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{dictionary.planner.regenConfirmButton}</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
