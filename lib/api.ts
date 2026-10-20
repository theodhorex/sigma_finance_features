// Satu-satunya titik akses data UI (server). Memakai data layer lib/server/dashboard.ts (query SQL ke MySQL).
// Komponen client (mis. ChartCard) mengambil data lewat route handler /api/dashboard/chart.
import "server-only";
import type { ChartResponse, DashboardResponse, Entity, NavigationResponse } from "@/lib/types/dashboard";
import * as dashboard from "@/lib/server/dashboard";

export function getDashboard(month: number, year: number, entity: Entity): Promise<DashboardResponse> {
  return dashboard.getDashboard(month, year, entity);
}

export function getChart(mode: "monthly" | "yearly", month: number, year: number, entity: Entity): Promise<ChartResponse> {
  return dashboard.getChart(mode, year, month, entity);
}

export function getNavigation(): Promise<NavigationResponse> {
  return dashboard.getNavigation();
}
