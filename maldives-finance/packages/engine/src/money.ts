export function mvrToLaari(mvr: number): number {
  if (!Number.isFinite(mvr)) {
    throw new Error('Invalid MVR amount');
  }
  return Math.round(mvr * 100);
}

export function laariToMvr(laari: number): number {
  return laari / 100;
}

export function formatMvr(laari: number, opts?: { showSign?: boolean; masked?: boolean }): string {
  if (opts?.masked) {
    return 'MVR •••••';
  }
  const absMvr = Math.abs(laari) / 100;
  const formatted = absMvr.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (laari < 0) {
    return `-MVR ${formatted}`;
  }
  if (opts?.showSign && laari > 0) {
    return `+MVR ${formatted}`;
  }
  return `MVR ${formatted}`;
}
