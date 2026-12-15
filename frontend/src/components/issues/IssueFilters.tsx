import { Search } from 'lucide-react';
import { Button } from '../common/Button';
import { PROGRAMMING_LANGUAGES } from '../../utils/constants';

export interface IssueFilterValues {
  q: string;
  language: string;
  difficulty: string;
  repository: string;
  requiredSkill: string;
  goodFirstIssue: boolean;
  helpWanted: boolean;
}

export function IssueFilters({
  values,
  onChange,
  onSubmit,
  loading,
}: {
  values: IssueFilterValues;
  onChange: (next: IssueFilterValues) => void;
  onSubmit: () => void;
  loading?: boolean;
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="rounded-lg border border-[#292929] bg-[#111111] p-4 space-y-3"
    >
      <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
        <div className="md:col-span-2 relative">
          <Search className="w-3.5 h-3.5 text-[#737373] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={values.q}
            onChange={(e) => onChange({ ...values, q: e.target.value })}
            placeholder="Search issue keywords (e.g. validation, aria, crash)..."
            className="w-full pl-8 pr-3 py-2 text-xs rounded-lg bg-[#0B0B0B] border border-[#292929] text-[#F5F5F5] placeholder-[#737373] outline-none focus:border-[#737373]"
          />
        </div>

        <select
          value={values.language}
          onChange={(e) => onChange({ ...values, language: e.target.value })}
          className="px-3 py-2 text-xs rounded-lg bg-[#0B0B0B] border border-[#292929] text-[#F5F5F5] outline-none"
        >
          <option value="all">All Languages</option>
          {PROGRAMMING_LANGUAGES.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>

        <select
          value={values.difficulty}
          onChange={(e) => onChange({ ...values, difficulty: e.target.value })}
          className="px-3 py-2 text-xs rounded-lg bg-[#0B0B0B] border border-[#292929] text-[#F5F5F5] outline-none"
        >
          <option value="all">All Difficulties</option>
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
        </select>

        <input
          value={values.repository}
          onChange={(e) => onChange({ ...values, repository: e.target.value })}
          placeholder="Repo (owner/name)"
          className="px-3 py-2 text-xs rounded-lg bg-[#0B0B0B] border border-[#292929] text-[#F5F5F5] placeholder-[#737373] outline-none focus:border-[#737373]"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-4 text-xs text-[#CCCCCC]">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={values.goodFirstIssue}
              onChange={(e) => onChange({ ...values, goodFirstIssue: e.target.checked })}
              className="rounded accent-[#F5F5F5]"
            />
            Good First Issue
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={values.helpWanted}
              onChange={(e) => onChange({ ...values, helpWanted: e.target.checked })}
              className="rounded accent-[#F5F5F5]"
            />
            Help Wanted
          </label>
          <input
            value={values.requiredSkill}
            onChange={(e) => onChange({ ...values, requiredSkill: e.target.value })}
            placeholder="Filter by required skill..."
            className="px-3 py-1.5 text-xs rounded-lg bg-[#0B0B0B] border border-[#292929] text-[#F5F5F5] placeholder-[#737373] outline-none focus:border-[#737373]"
          />
        </div>

        <Button type="submit" size="sm" loading={loading}>
          Find Matching Issues
        </Button>
      </div>
    </form>
  );
}
