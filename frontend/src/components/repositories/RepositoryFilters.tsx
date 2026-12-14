import { Search } from 'lucide-react';
import { Button } from '../common/Button';
import { PROGRAMMING_LANGUAGES } from '../../utils/constants';

export interface RepositoryFilterValues {
  q: string;
  language: string;
  technology: string;
  difficulty: string;
  topic: string;
  minStars: number;
  category: string;
  activity: 'active' | 'recent' | 'any';
  beginnerFriendly: boolean;
}

export function RepositoryFilters({
  values,
  onChange,
  onSubmit,
  loading,
}: {
  values: RepositoryFilterValues;
  onChange: (next: RepositoryFilterValues) => void;
  onSubmit: () => void;
  loading?: boolean;
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="glass-card rounded-3xl p-5 space-y-3.5"
    >
      <div className="grid grid-cols-1 md:grid-cols-6 gap-3">
        <div className="md:col-span-2 relative">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={values.q}
            onChange={(e) => onChange({ ...values, q: e.target.value })}
            placeholder="Search keyword or repo (e.g. react, fastapi, cli)..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-xl reading-surface outline-none focus:border-[#FFB347]"
          />
        </div>

        <select
          value={values.language}
          onChange={(e) => onChange({ ...values, language: e.target.value })}
          className="px-3 py-2 text-sm rounded-xl reading-surface outline-none"
        >
          <option value="all">All Languages</option>
          {PROGRAMMING_LANGUAGES.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>

        <input
          value={values.technology}
          onChange={(e) => onChange({ ...values, technology: e.target.value })}
          placeholder="Technology (e.g. docker, nextjs)"
          className="px-3 py-2 text-sm rounded-xl reading-surface outline-none focus:border-[#FFB347]"
        />

        <select
          value={values.difficulty}
          onChange={(e) => onChange({ ...values, difficulty: e.target.value })}
          className="px-3 py-2 text-sm rounded-xl reading-surface outline-none"
        >
          <option value="all">All Difficulties</option>
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
        </select>

        <select
          value={values.activity}
          onChange={(e) =>
            onChange({ ...values, activity: e.target.value as RepositoryFilterValues['activity'] })
          }
          className="px-3 py-2 text-sm rounded-xl reading-surface outline-none"
        >
          <option value="any">Any Activity</option>
          <option value="active">Active (30d)</option>
          <option value="recent">Recently Updated (90d)</option>
        </select>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {['all', 'web', 'ai', 'cli', 'developer-tools', 'backend'].map((cat) => (
            <button
              type="button"
              key={cat}
              onClick={() => onChange({ ...values, category: cat })}
              className={`px-3 py-1 rounded-full text-xs font-semibold capitalize transition cursor-pointer ${
                values.category === cat
                  ? 'bg-gradient-to-r from-[#F07D24] to-[#FFB347] text-[#120C08] shadow-sm'
                  : 'reading-surface text-[#64748B] dark:text-slate-300 hover:border-[#FFB347]'
              }`}
            >
              {cat === 'all' ? 'All Domains' : cat.replace('-', ' ')}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={values.beginnerFriendly}
              onChange={(e) => onChange({ ...values, beginnerFriendly: e.target.checked })}
              className="rounded accent-[#F07D24]"
            />
            Beginner Friendly
          </label>
          <select
            value={values.minStars}
            onChange={(e) => onChange({ ...values, minStars: Number(e.target.value) })}
            className="px-2.5 py-1.5 text-xs rounded-xl reading-surface outline-none"
          >
            <option value={0}>Any Stars</option>
            <option value={50}>50+ Stars</option>
            <option value={250}>250+ Stars</option>
            <option value={1000}>1,000+ Stars</option>
            <option value={5000}>5,000+ Stars</option>
          </select>
          <Button type="submit" size="sm" loading={loading}>
            Search GitHub
          </Button>
        </div>
      </div>
    </form>
  );
}
