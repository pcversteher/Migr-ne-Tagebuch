export const pct = (v: number | null | undefined) => (v == null ? '–' : `${Math.round(v * 100)} %`);
export const num1 = (v: number | null | undefined) => (v == null ? '–' : v.toFixed(1).replace('.', ','));
