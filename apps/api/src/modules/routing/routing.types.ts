import type { RouteEstimateDto, RouteMode } from '@explore-cambo/contracts';

export interface RouteCoordinate {
  latitude: number;
  longitude: number;
}

export interface RoutingProvider {
  readonly providerName: string;
  estimateRoute(
    origin: RouteCoordinate,
    destination: RouteCoordinate,
    mode: RouteMode,
  ): Promise<RouteEstimateDto>;
}
