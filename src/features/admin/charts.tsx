import {
  ArcElement, BarElement, CategoryScale, Chart as ChartJS, Filler, Legend, LinearScale, LineElement, PointElement, Tooltip, type ChartOptions,
} from 'chart.js';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import { formatCompactPrice, formatPrice } from '@/lib/format';
import { PALETTE } from './chartUtils';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Filler, Tooltip, Legend);
ChartJS.defaults.font.family = '"Inter Variable", ui-sans-serif, system-ui, sans-serif';
ChartJS.defaults.color = '#78716c';


const moneyAxis: ChartOptions<'line' | 'bar'>['scales'] = {
  x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkipPadding: 16 } },
  y: { beginAtZero: true, suggestedMax: 1000, grid: { color: '#f5f5f4' }, border: { display: false }, ticks: { precision: 0, maxTicksLimit: 6, callback: (v) => formatCompactPrice(Number(v)) } },
};

export function RevenueLine({ labels, values, height = 280 }: { labels: string[]; values: number[]; height?: number }) {
  return (
    <div style={{ height }}>
      <Line
        data={{
          labels,
          datasets: [{ data: values, borderColor: '#5e2d52', backgroundColor: 'rgba(94,45,82,0.08)', fill: true, tension: 0.35, pointRadius: 0, pointHoverRadius: 4, borderWidth: 2 }],
        }}
        options={{
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => formatPrice(c.parsed.y) } } },
          scales: moneyAxis as ChartOptions<'line'>['scales'],
        }}
      />
    </div>
  );
}

export function RevenueBars({ labels, values, height = 280 }: { labels: string[]; values: number[]; height?: number }) {
  return (
    <div style={{ height }}>
      <Bar
        data={{ labels, datasets: [{ data: values, backgroundColor: '#a85a96', hoverBackgroundColor: '#5e2d52', borderRadius: 6, maxBarThickness: 48 }] }}
        options={{
          maintainAspectRatio: false,
          plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => formatPrice(c.parsed.y) } } },
          scales: moneyAxis as ChartOptions<'bar'>['scales'],
        }}
      />
    </div>
  );
}

export function Donut({ data, height = 260, format = (v: number) => String(v) }: { data: Record<string, number>; height?: number; format?: (v: number) => string }) {
  const labels = Object.keys(data);
  return (
    <div style={{ height }}>
      <Doughnut
        data={{ labels, datasets: [{ data: labels.map((l) => data[l] ?? 0), backgroundColor: PALETTE, borderWidth: 2, borderColor: '#fff' }] }}
        options={{
          maintainAspectRatio: false,
          cutout: '65%',
          plugins: {
            legend: { position: 'bottom', labels: { boxWidth: 10, boxHeight: 10, usePointStyle: true, padding: 14 } },
            tooltip: { callbacks: { label: (c) => `${c.label}: ${format(Number(c.parsed))}` } },
          },
        }}
      />
    </div>
  );
}
