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
import { LANGUAGE_COLORS } from '../../utils/constants';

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
      <div className="glass-card rounded-3xl p-5 flex items-center justify-center h-full min-h-[240px] text-sm text-[#64748B]">
        Connect or analyze a GitHub profile to view language distribution.
      </div>
    );
  }

  return (
    <div className="glass-card gradient-border-subtle rounded-3xl p-5 h-full flex flex-col justify-between">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-bold text-[#09090B] dark:text-white">{title}</h3>
        <span className="text-[11px] font-semibold text-[#6D28D9] bg-[#EDE9FE] dark:bg-[#8B5CF6]/20 px-2.5 py-0.5 rounded-full">
          Live Profile
        </span>
      </div>
      <div className="h-52 w-full">
        <ResponsiveContainer width="100%" height="100%">
          {variant === 'area' ? (
            <AreaChart data={data} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="lavenderAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(139,92,246,0.12)" vertical={false} />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 11, fill: '#09090B', fontWeight: 600 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#09090B' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#17152D',
                  borderColor: '#8B5CF6',
                  borderRadius: '14px',
                  color: '#fff',
                  fontSize: '12px',
                }}
              />
              <Area
                type="monotone"
                dataKey="value"
                stroke="#7C3AED"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#lavenderAreaGrad)"
              />
            </AreaChart>
          ) : (
            <BarChart data={data} margin={{ top: 4, right: 12, left: -16, bottom: 0 }}>
              <XAxis
                dataKey="name"
                tick={{ fontSize: 11, fill: '#09090B', fontWeight: 600 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#09090B' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#17152D',
                  borderColor: '#8B5CF6',
                  borderRadius: '14px',
                  color: '#fff',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="value" radius={[10, 10, 0, 0]}>
                {data.map((entry, idx) => (
                  <Cell
                    key={entry.name}
                    fill={LANGUAGE_COLORS[entry.name] || (idx % 2 === 0 ? '#8B5CF6' : '#22D3EE')}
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
