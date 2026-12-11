import { CONFIG } from './config';

/** Drains in superposition, regenerates in a basis state; clamped to 0..coherenceMax. */
export const stepCoherence = (c: number, inSuper: boolean, gdt: number): number =>
  inSuper
    ? Math.max(0, c - CONFIG.coherenceDrainRate * gdt)
    : Math.min(CONFIG.coherenceMax, c + CONFIG.coherenceRegenRate * gdt);

export const coherenceFraction = (c: number): number => c / CONFIG.coherenceMax;

export const isCoherenceLow = (c: number): boolean =>
  coherenceFraction(c) < CONFIG.coherenceLowFraction;
