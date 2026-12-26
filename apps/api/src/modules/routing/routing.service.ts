import type { RouteEstimateDto, RouteMode } from '@explore-cambo/contracts';
import type { RouteCoordinate, RoutingProvider } from './routing.types.js';

/**
 * Default safe provider when no licensed external routing service is configured.
 * Per Explore Cambo product rules, travel times are never fabricated.
 */
export class UnconfiguredRoutingProvider implements RoutingProvider {
  readonly providerName = 'unconfigured';

  async estimateRoute(
    _origin: RouteCoordinate,
    _destination: RouteCoordinate,
    mode: RouteMode,
  ): Promise<RouteEstimateDto> {
    return {
      status: 'unavailable',
      mode,
      durationMinutes: null,
      distanceKm: null,
      isEstimate: true,
      isStale: false,
      source: null,
      retrievedAt: null,
      warning:
        'Travel time and distance are not confirmed because no routing provider is configured.',
    };
  }
}

export class RoutingService {
  constructor(private readonly provider: RoutingProvider = new UnconfiguredRoutingProvider()) {}

  estimate(
    origin: RouteCoordinate,
    destination: RouteCoordinate,
    mode: RouteMode,
  ): Promise<RouteEstimateDto> {
    return this.provider.estimateRoute(origin, destination, mode);
  }
}
