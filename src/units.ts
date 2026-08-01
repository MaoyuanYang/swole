import { useSyncExternalStore } from 'react';

export type Unit = 'kg' | 'lb';

const KEY = 'swole.unit';
const LB_PER_KG = 2.20462;

const listeners = new Set<() => void>();

export function getUnit(): Unit {
  return localStorage.getItem(KEY) === 'lb' ? 'lb' : 'kg';
}

export function setUnit(unit: Unit): void {
  localStorage.setItem(KEY, unit);
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useUnit(): [Unit, (u: Unit) => void] {
  return [useSyncExternalStore(subscribe, getUnit), setUnit];
}

export function toDisplay(kg: number, unit: Unit): number {
  const v = unit === 'kg' ? kg : kg * LB_PER_KG;
  return Math.round(v * 10) / 10;
}

export function fromDisplay(value: number, unit: Unit): number {
  const kg = unit === 'kg' ? value : value / LB_PER_KG;
  return Math.round(kg * 100) / 100;
}

export function formatWeight(kg: number, unit: Unit): string {
  return `${toDisplay(kg, unit)}${unit}`;
}

const BW_KEY = 'swole.bodyWeightKg';

export function getBodyWeight(): number {
  const v = parseFloat(localStorage.getItem(BW_KEY) ?? '');
  return Number.isNaN(v) ? 0 : v;
}

export function setBodyWeight(kg: number): void {
  if (kg > 0) localStorage.setItem(BW_KEY, String(kg));
  else localStorage.removeItem(BW_KEY);
  listeners.forEach((l) => l());
}

export function useBodyWeight(): [number, (kg: number) => void] {
  return [useSyncExternalStore(subscribe, getBodyWeight), setBodyWeight];
}
