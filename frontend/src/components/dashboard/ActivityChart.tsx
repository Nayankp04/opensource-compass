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
        <h3 className="text-sm font-bold text-[#F4EFE8]">{title}</h3>
        <span className="text-[11px] font-semibold text-[#FFB347] bg-[#F07D24]/18 px-2.5 py-0.5 rounded-full border border-[#FFB347]/25">
          Live Profile
        </span>
      </div>
      <div className="h-52 w-full">
        <ResponsiveContainer width="100%" height="100%">
          {variant === 'area' ? (
            <AreaChart data={data} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="amberAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#F07D24" stopOpacity={0.42} />
                  <stop offset="95%" stopColor="#F07D24" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(244,239,232,0.1)" vertical={false} />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 11, fill: '#D9BC85', fontWeight: 600 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#B8ABA0' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#18100B',
                  borderColor: 'rgba(255,179,71,0.4)',
                  borderRadius: '14px',
                  color: '#F4EFE8',
                  fontSize: '12px',
                }}
              />
              <Area
                type="monotone"
                dataKey="value"
                stroke="#FFB347"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#amberAreaGrad)"
              />
            </AreaChart>
          ) : (
            <BarChart data={data} margin={{ top: 4, right: 12, left: -16, bottom: 0 }}>
              <XAxis
                dataKey="name"
                tick={{ fontSize: 11, fill: '#D9BC85', fontWeight: 600 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#B8ABA0' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#18100B',
                  borderColor: 'rgba(255,179,71,0.4)',
                  borderRadius: '14px',
                  color: '#F4EFE8',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="value" radius={[10, 10, 0, 0]}>
                {data.map((entry, idx) => (
                  <Cell
                    key={entry.name}
                    fill={LANGUAGE_COLORS[entry.name] || (idx % 2 === 0 ? '#F07D24' : '#D9BC85')}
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
