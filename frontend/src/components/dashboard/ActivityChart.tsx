import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const MONO_SHADES = ['#F5F5F5', '#D4D4D4', '#A3A3A3', '#737373', '#525252', '#404040'];

export function ActivityChart({
  data,
  title = 'Language Distribution',
  variant = 'bar',
}: {
  data: Array<{ name: string; value: number }>;
  title?: string;
  variant?: 'bar' | 'area';
}) {
  if (!data || data.length === 0) {
    return (
      <div className="rounded-lg border border-[#292929] bg-[#111111] p-5 flex items-center justify-center h-full min-h-[220px] text-xs text-[#999999]">
        Connect or analyze a GitHub profile to view language distribution.
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-[#292929] bg-[#151515] p-4 h-full flex flex-col justify-between">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-xs font-medium text-[#F5F5F5]">{title}</h3>
        <span className="text-[11px] font-medium text-[#999999] bg-[#111111] px-2 py-0.5 rounded-md border border-[#292929]">
          Live Profile
        </span>
      </div>
      <div className="h-48 w-full">
        <ResponsiveContainer width="100%" height="100%">
          {variant === 'area' ? (
            <AreaChart data={data} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="monoAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#E5E5E5" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#E5E5E5" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#222222" vertical={false} />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 11, fill: '#999999' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#737373' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#111111',
                  borderColor: '#292929',
                  borderRadius: '8px',
                  color: '#F5F5F5',
                  fontSize: '12px',
                }}
              />
              <Area
                type="monotone"
                dataKey="value"
                stroke="#F5F5F5"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#monoAreaGrad)"
              />
            </AreaChart>
          ) : (
            <BarChart data={data} margin={{ top: 4, right: 12, left: -16, bottom: 0 }}>
              <XAxis
                dataKey="name"
                tick={{ fontSize: 11, fill: '#999999' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#737373' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#111111',
                  borderColor: '#292929',
                  borderRadius: '8px',
                  color: '#F5F5F5',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                {data.map((entry, idx) => (
                  <Cell
                    key={entry.name}
                    fill={MONO_SHADES[idx % MONO_SHADES.length]}
                  />
                ))}
              </Bar>
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}
