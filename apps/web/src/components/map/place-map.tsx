'use client';

import 'maplibre-gl/dist/maplibre-gl.css';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, ArrowRight, MapPin } from 'lucide-react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { localeHref, type Locale } from '@/lib/i18n/config';

export interface MapPlacePoint {
  id: string;
  slug: string;
  name: string;
  areaLabel: string;
  latitude: number | null;
  longitude: number | null;
}

export interface PlaceMapLabels {
  regionLabel: string;
  markerListHeading: string;
  noCoordinatesTitle: string;
  noCoordinatesBody: string;
  unconfiguredTitle: string;
  unconfiguredBody: string;
  loadErrorTitle: string;
  loadErrorBody: string;
  openPlace: string;
  coordinatesPrefix: string;
  attributionFallback: string;
}

const CAMBODIA_DEFAULT_CENTER: [number, number] = [104.916, 12.5657];
const CAMBODIA_DEFAULT_ZOOM = 6.2;

export function PlaceMap({
  points,
  locale,
  labels,
  compact = false,
  returnQuery,
}: {
  points: MapPlacePoint[];
  locale: Locale;
  labels: PlaceMapLabels;
  compact?: boolean;
  returnQuery?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [mapFailed, setMapFailed] = useState(false);

  const styleUrl = process.env.NEXT_PUBLIC_MAP_STYLE_URL?.trim() ?? '';
  const customAttribution = process.env.NEXT_PUBLIC_MAP_ATTRIBUTION?.trim() ?? '';

  const mappedPoints = useMemo(
    () =>
      points.filter(
        (point): point is MapPlacePoint & { latitude: number; longitude: number } =>
          point.latitude !== null &&
          point.longitude !== null &&
          Number.isFinite(point.latitude) &&
          Number.isFinite(point.longitude),
      ),
    [points],
  );

  useEffect(() => {
    if (!styleUrl || !containerRef.current) {
      return;
    }

    let cancelled = false;

    async function init() {
      const maplibre = await import('maplibre-gl');
      maplibre.setWorkerUrl('/maplibre/maplibre-gl-worker.mjs');
      if (cancelled || !containerRef.current) return;

      try {
        const first = mappedPoints[0];
        const map = new maplibre.Map({
          container: containerRef.current,
          style: styleUrl,
          center: first ? [first.longitude, first.latitude] : CAMBODIA_DEFAULT_CENTER,
          zoom: compact && first ? 12 : CAMBODIA_DEFAULT_ZOOM,
          attributionControl: false,
        });

        map.addControl(
          new maplibre.AttributionControl({
            compact: false,
            customAttribution: customAttribution || undefined,
          }),
        );
        map.addControl(new maplibre.NavigationControl({ showCompass: true }), 'top-right');

        map.on('error', () => {
          if (!cancelled) setMapFailed(true);
        });

        const bounds = new maplibre.LngLatBounds();
        for (const point of mappedPoints) {
          const popupContent = document.createElement('div');
          popupContent.className = 'text-xs';

          const titleEl = document.createElement('p');
          titleEl.className = 'font-semibold';
          titleEl.textContent = point.name;
          popupContent.appendChild(titleEl);

          const areaEl = document.createElement('p');
          areaEl.textContent = point.areaLabel;
          popupContent.appendChild(areaEl);

          const popup = new maplibre.Popup({ offset: 20 }).setDOMContent(popupContent);
          new maplibre.Marker({ color: '#173D35' })
            .setLngLat([point.longitude, point.latitude])
            .setPopup(popup)
            .addTo(map);

          bounds.extend([point.longitude, point.latitude]);
        }

        if (!compact && mappedPoints.length > 1) {
          map.fitBounds(bounds, { padding: 48, maxZoom: 13 });
        }

        mapRef.current = map;
      } catch {
        if (!cancelled) setMapFailed(true);
      }
    }

    init().catch(() => {
      if (!cancelled) setMapFailed(true);
    });

    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [styleUrl, customAttribution, mappedPoints, compact]);

  const buildPlaceHref = (slug: string) => {
    const base = localeHref(locale, `/places/${slug}`);
    return returnQuery ? `${base}?${returnQuery}` : base;
  };

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-md border border-border bg-surface">
        {!styleUrl ? (
          <div className="flex flex-col items-start gap-2.5 p-6">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-sm bg-estimated-bg text-estimated-fg">
              <MapPin className="h-4 w-4" aria-hidden="true" />
            </span>
            <h3 className="text-sm font-semibold text-foreground">{labels.unconfiguredTitle}</h3>
            <p className="max-w-2xl text-sm leading-relaxed text-muted">
              {labels.unconfiguredBody}
            </p>
            <p className="text-xs text-muted">{labels.attributionFallback}</p>
          </div>
        ) : mapFailed ? (
          <div role="alert" className="flex flex-col items-start gap-2.5 p-6">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-sm bg-danger-bg text-danger-fg">
              <AlertCircle className="h-4 w-4" aria-hidden="true" />
            </span>
            <h3 className="text-sm font-semibold text-danger-fg">{labels.loadErrorTitle}</h3>
            <p className="max-w-2xl text-sm leading-relaxed text-muted">{labels.loadErrorBody}</p>
          </div>
        ) : (
          <div
            ref={containerRef}
            role="region"
            aria-label={labels.regionLabel}
            className={compact ? 'h-64 w-full' : 'h-[420px] w-full'}
          />
        )}
      </div>

      {/* Accessible keyboard-navigable list equivalent of all map markers */}
      {!compact ? (
        mappedPoints.length === 0 ? (
          <div className="rounded-md border border-border bg-surface p-5 text-sm text-muted">
            <p className="font-semibold text-foreground">{labels.noCoordinatesTitle}</p>
            <p className="mt-1">{labels.noCoordinatesBody}</p>
          </div>
        ) : (
          <section
            aria-label={labels.markerListHeading}
            className="rounded-md border border-border bg-surface p-5"
          >
            <h3 className="mb-3 text-sm font-semibold text-foreground">
              {labels.markerListHeading} ({mappedPoints.length})
            </h3>
            <ul className="divide-y divide-border">
              {mappedPoints.map((point) => (
                <li
                  key={point.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-medium text-foreground">{point.name}</p>
                    <p className="text-xs text-muted">
                      {point.areaLabel} · {labels.coordinatesPrefix}:{' '}
                      <span className="font-mono">
                        {point.latitude.toFixed(5)}, {point.longitude.toFixed(5)}
                      </span>
                    </p>
                  </div>
                  <Link
                    href={buildPlaceHref(point.slug)}
                    className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-sm border border-border-strong bg-background px-3 text-xs font-semibold text-primary hover:border-primary"
                  >
                    <span>{labels.openPlace}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )
      ) : null}
    </div>
  );
}
