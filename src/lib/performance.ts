/**
 * Performance monitoring utilities for tracking app metrics
 */

export interface PerformanceMetrics {
  navigationStart: number;
  domContentLoaded: number;
  loadComplete: number;
  routeChangeTime: number;
  apiResponseTime: number;
}

/**
 * Get Core Web Vitals metrics
 */
export function getCoreWebVitals(): Partial<PerformanceMetrics> {
  if (typeof window === "undefined") return {};

  const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming;

  return {
    navigationStart: navigation?.domContentLoadedEventEnd ?? 0,
    loadComplete: navigation?.loadEventEnd ?? 0,
  };
}

/**
 * Measure route change performance
 */
export function measureRouteChange(routePath: string): void {
  if (typeof window === "undefined") return;

  const mark = `route-change-${routePath}-${Date.now()}`;
  performance.mark(mark);

  // Log in development
  if (process.env.NODE_ENV === "development") {
    console.debug(`📍 Route: ${routePath}`);
  }
}

/**
 * Measure API call performance
 */
export function measureAPICall(endpoint: string, duration: number): void {
  if (typeof window === "undefined") return;

  // Log slow API calls
  if (duration > 1000 && process.env.NODE_ENV === "development") {
    console.warn(`⚠️ Slow API: ${endpoint} (${duration}ms)`);
  }
}

/**
 * Report metrics to analytics (if configured)
 */
export function reportMetrics(metrics: Partial<PerformanceMetrics>): void {
  if (typeof window === "undefined") return;

  // This would integrate with your analytics service
  // Example: sendToAnalytics({ type: 'performance', ...metrics })
  if (process.env.NODE_ENV === "development") {
    console.debug("📊 Metrics:", metrics);
  }
}
