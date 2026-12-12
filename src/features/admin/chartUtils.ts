export const PALETTE = ['#5e2d52', '#ec8a14', '#a85a96', '#0f766e', '#2563eb', '#d0670e', '#c27fb2', '#64748b'];

/** "2026-12-12" -> "12 Dec" */
export const shortDay = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** The API returns only days that had sales; fill the gaps with zero so the chart shows real time. */
export function fillDays(dates: string[], values: number[], days: number, today = new Date()) {
  const byDay = new Map(dates.map((d, i) => [d, values[i] ?? 0]));
  const labels: string[] = [];
  const series: number[] = [];
  for (let i = days; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    const key = isoDay(d);
    labels.push(key);
    series.push(byDay.get(key) ?? 0);
  }
  return { labels, series };
}

/** "2026-12" -> "Dec 2026" */
export const monthLabel = (ym: string) => {
  const [y, m] = ym.split('-').map(Number);
  return y && m ? new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) : ym;
};
