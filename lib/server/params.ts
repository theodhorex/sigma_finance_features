import type { Entity } from "@/lib/types/dashboard";

export const ENTITIES: readonly Entity[] = ["all", "robotics", "store", "project"];

export class ParamError extends Error {}

export function intParam(raw: string | null, name: string, min: number, max: number, fallback?: number): number {
  if (raw === null || raw === "") {
    if (fallback !== undefined) return fallback;
    throw new ParamError(`Parameter "${name}" wajib diisi.`);
  }
  if (!/^-?\d+$/.test(raw)) throw new ParamError(`Parameter "${name}" harus bilangan bulat.`);
  const v = Number(raw);
  if (v < min || v > max) throw new ParamError(`Parameter "${name}" harus antara ${min} dan ${max}.`);
  return v;
}

export function entityParam(raw: string | null): Entity {
  if (raw === null || raw === "") return "all";
  if (!ENTITIES.includes(raw as Entity)) throw new ParamError(`Parameter "entity" harus salah satu: ${ENTITIES.join(", ")}.`);
  return raw as Entity;
}

export function enumParam<T extends string>(raw: string | null, name: string, allowed: readonly T[], fallback?: T): T {
  if (raw === null || raw === "") {
    if (fallback !== undefined) return fallback;
    throw new ParamError(`Parameter "${name}" wajib diisi.`);
  }
  if (!allowed.includes(raw as T)) throw new ParamError(`Parameter "${name}" harus salah satu: ${allowed.join(", ")}.`);
  return raw as T;
}
