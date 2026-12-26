import type { Dictionary } from './types';

export const enDictionary: Dictionary = {
  meta: {
    siteTitle: 'Explore Cambo — Discover Cambodia with confidence',
    siteDescription:
      'Bilingual Khmer and English travel platform for discovering Cambodia with source-verified destination facts and editable trip planning.',
    skipToContent: 'Skip to main content',
  },
  brand: {
    name: 'Explore Cambo',
    tagline: 'Discover Cambodia. Plan with confidence.',
    switchToEn: 'EN',
    switchToKm: 'ខ្មែរ',
    languageLabel: 'Language',
  },
  nav: {
    home: 'Home',
    explore: 'Explore',
    planner: 'Planner',
    stories: 'Stories',
    saved: 'Saved',
    primaryAria: 'Primary navigation',
    mobileAria: 'Mobile navigation',
  },
  footer: {
    description:
      'A trustworthy bilingual guide to Cambodia built around official geography, transparent sources, and traveler-controlled planning.',
    discoverHeading: 'Explore',
    trustHeading: 'Data & Transparency',
    dataSourceNote:
      'Administrative hierarchies align with the official Cambodia Geographical List published by the Ministry of Economy and Finance open data portal.',
    transparencyNote:
      'Opening hours, ticket prices, and travel details are labeled Verified, Estimated, Stale, or Not confirmed. Unknown facts are never invented.',
    copyright: 'Explore Cambo',
  },
  verification: {
    verified: 'Verified',
    community_reported: 'Community reported',
    estimated: 'Estimated',
    unknown: 'Not confirmed',
    stale: 'Needs re-verification',
  },
  areaTypes: {
    capital: 'Capital',
    province: 'Province',
    municipality: 'Municipality',
    district: 'District',
    khan: 'Khan',
    commune: 'Commune',
    sangkat: 'Sangkat',
    village: 'Village',
  },
  weekdays: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  common: {
    search: 'Search',
    searchPlaceholder: 'Search destinations, provinces, or places',
    clearAll: 'Clear all filters',
    applyFilters: 'Apply filters',
    retry: 'Try again',
    backToExplore: 'Back to Explore',
    previousPage: 'Previous',
    nextPage: 'Next',
    pageStatus: 'Page {page} of {totalPages}',
    notConfirmed: 'Not confirmed',
    estimated: 'Estimated',
    confirmed: 'Confirmed',
    closed: 'Closed',
    loading: 'Loading destinations...',
    viewDetails: 'View details',
    translationFallbackNotice:
      'Khmer text is not yet available for this place. Showing English content instead.',
    sourceLabel: 'Source',
    lastVerifiedLabel: 'Last verified',
    officialCodeLabel: 'Code',
    errorOfflineTitle: 'Unable to reach the Explore Cambo API',
    errorOfflineDescription:
      'Destination data could not be loaded right now. Check that the API server is running and try again.',
    errorUnexpectedTitle: 'Something went wrong',
    errorUnexpectedDescription: 'We could not complete this request. Please try again shortly.',
  },
  home: {
    eyebrow: 'Bilingual Travel Guide · Khmer & English',
    heroTitle: 'Discover Cambodia. Plan with confidence.',
    heroSubtitle:
      'Explore destinations grounded in official Cambodian geography, clear verification labels, and practical planning details without invented certainty.',
    primaryCta: 'Explore Cambodia',
    secondaryCta: 'Plan a trip',
    pillarsHeading: 'Built for trustworthy travel planning',
    pillarGeographyTitle: 'Official Geography',
    pillarGeographyBody:
      'Versioned administrative areas preserving official codes, Khmer and English names, and explicit area types.',
    pillarTrustTitle: 'Source-Aware Facts',
    pillarTrustBody:
      'Hours, prices, and visitor notes display verification status and source links right beside each fact.',
    pillarPlannerTitle: 'Editable Planning',
    pillarPlannerBody:
      'Rule-based itineraries where locked stops and manual traveler edits are never silently overwritten.',
    regionsHeading: 'Regions & Provinces',
    regionsSubtitle:
      'Browse Cambodia by official capital and provinces. Only imported official records are shown here.',
    regionsEmptyTitle: 'No official provinces imported yet',
    regionsEmptyBody:
      'Import the verified Cambodia Geographical List to populate capitals, provinces, districts, khans, communes, and sangkats.',
    plannerBandEyebrow: 'Smart Trip Planner',
    plannerBandTitle: 'Build a realistic day-by-day route',
    plannerBandBody:
      'Start with destinations, duration, budget in USD or KHR, and pace. Generated suggestions stay transparent about missing hours or estimates.',
    plannerBandCta: 'Explore destinations first',
  },
  explore: {
    title: 'Explore Cambodia',
    subtitle:
      'Search published destinations and filter by administrative area, category, or interest. Filters never expand your geographic scope automatically.',
    searchLabel: 'Keyword',
    areaLabel: 'Region or area',
    allAreas: 'All imported areas',
    includeDescendantsLabel: 'Include sub-areas inside the selected region',
    categoryLabel: 'Category',
    allCategories: 'All categories',
    interestLabel: 'Interest',
    allInterests: 'All interests',
    activeFiltersHeading: 'Active filters',
    noActiveFilters: 'No filters active',
    removeFilterPrefix: 'Remove filter',
    resultsSingular: '1 destination found',
    resultsPlural: '{count} destinations found',
    emptyTitle: 'No matching destinations yet',
    emptyBody:
      'No verified destinations match your current filters. Try clearing filters, searching another keyword, or expanding to include sub-areas.',
    browseProvincesAction: 'View provinces',
    expandScopeAction: 'Include sub-areas',
    viewModeLabel: 'Display mode',
    listView: 'List',
    mapView: 'Map',
    bboxFilterLabel: 'Map area',
  },
  map: {
    regionLabel: 'Interactive destination map',
    markerListHeading: 'Places on this map',
    noCoordinatesTitle: 'No mapped coordinates for these results',
    noCoordinatesBody:
      'These destinations do not have confirmed latitude and longitude yet. Browse the list view below for details.',
    unconfiguredTitle: 'Map tiles not configured yet',
    unconfiguredBody:
      'Configure a licensed MapLibre style URL (NEXT_PUBLIC_MAP_STYLE_URL) to enable interactive tiles. The accessible list of destinations remains available below.',
    loadErrorTitle: 'Map tiles could not be loaded',
    loadErrorBody:
      'The map provider did not respond. You can still browse every destination in the list below.',
    openPlace: 'Open place',
    coordinatesPrefix: 'Coords',
    attributionFallback: 'Map attribution will appear when a licensed tile provider is configured.',
  },
  area: {
    breadcrumbLabel: 'Area breadcrumb',
    sourceHeading: 'Geography dataset source',
    publisherLabel: 'Publisher',
    versionLabel: 'Dataset version',
    importedAtLabel: 'Imported on',
    licenseLabel: 'License',
    childrenHeading: 'Sub-areas',
    childrenEmptyTitle: 'No sub-areas listed',
    childrenEmptyBody: 'No active child administrative areas are imported under this area.',
    placesHeading: 'Verified places in this area',
    placesEmptyTitle: 'No published places directly in this area',
    placesEmptyBody:
      'Places may be located inside sub-areas or awaiting editorial review and source verification.',
    exploreWithDescendants: 'Search places including sub-areas',
    notFoundTitle: 'Administrative area not found',
    notFoundBody:
      'This administrative area could not be found. It may be inactive or removed from the current dataset.',
  },
  place: {
    breadcrumbLabel: 'Place breadcrumb',
    overviewHeading: 'Overview',
    historyHeading: 'Historical & cultural context',
    practicalHeading: 'Practical information',
    openingHoursHeading: 'Opening hours',
    costsHeading: 'Ticket & cost information',
    accessibilityHeading: 'Accessibility notes',
    locationHeading: 'Location',
    coordinatesLabel: 'Coordinates',
    provenanceHeading: 'Verification & sources',
    noVerifiedSourceNote: 'No source record has been attached to this place yet.',
    noOpeningHoursNote: 'Opening hours are not confirmed.',
    noCostsNote: 'Ticket or entry costs are not confirmed.',
    noAccessibilityNote: 'Accessibility details have not been verified yet.',
    noCoordinatesNote: 'Exact coordinates are not confirmed yet.',
    openExternalSource: 'Open source',
    relatedHeading: 'Related places',
    relatedEmptyBody: 'No other published places share this area or category yet.',
    notFoundTitle: 'Destination not found',
    notFoundBody:
      'This destination does not exist or has not yet passed editorial verification for public display.',
    statusStaleNotice:
      'Information for this destination is marked for re-verification. Confirm hours and costs locally before visiting.',
  },
  comingSoon: {
    plannerTitle: 'Trip Planner Workspace',
    plannerBody:
      'The interactive rule-based itinerary builder, keyboard-accessible timeline editor, map sync, and USD/KHR budget tracker are scheduled for Phases 7 and 8.',
    storiesTitle: 'Travel Stories',
    storiesBody:
      'Community stories and editorial guides will appear here once moderation workflows and verified destination content launch in Phase 9.',
    savedTitle: 'Saved Places & Trips',
    savedBody:
      'Favorites and saved itineraries are linked to your traveler account and will launch alongside the planner workspace.',
    phaseLabel: 'Coming in a later phase',
    returnAction: 'Explore destinations',
  },
};
