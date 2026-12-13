import { ExternalLink, Github } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DeveloperProfile, UserRecord } from '../../types/user';
import { Button } from '../common/Button';

export function SkillsCard({
  user,
  profile,
}: {
  user: UserRecord | null;
  profile: DeveloperProfile | null;
}) {
  const ghUser = profile?.githubUsername || user?.githubUsername;
  const languages = profile?.programmingLanguages || [];
  const skills = profile?.skills || profile?.declaredSkills || [];

  return (
    <div className="glass-card gradient-border-subtle rounded-3xl p-5 space-y-4 h-full">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <img
            src={user?.avatar || 'https://avatars.githubusercontent.com/u/583231?v=4'}
            alt={user?.displayName || 'Avatar'}
            className="w-12 h-12 rounded-2xl object-cover border-2 border-[#8B5CF6]/50 shadow-md"
          />
          <div>
            <h3 className="font-bold text-base text-[#17152D] dark:text-white">
              {user?.displayName || 'Developer'}
            </h3>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              {ghUser ? `@${ghUser}` : 'GitHub not linked yet'} ·{' '}
              <span className="capitalize font-semibold text-[#6D28D9] dark:text-[#22D3EE]">
                {profile?.experienceLevel || 'intermediate'}
              </span>
            </p>
          </div>
        </div>

        {ghUser && (
          <a
            href={`https://github.com/${ghUser}`}
            target="_blank"
            rel="noreferrer"
            className="p-2 rounded-xl reading-surface text-[#17152D] dark:text-white hover:text-[#6D28D9] transition"
            title="Open GitHub Profile"
          >
            <ExternalLink className="w-4 h-4" />
          </a>
        )}
      </div>

      <div>
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-1.5">
          Languages
        </p>
        <div className="flex flex-wrap gap-1.5">
          {languages.length > 0 ? (
            languages.map((lang) => (
              <span
                key={lang}
                className="px-2.5 py-1 rounded-full text-xs font-semibold bg-[#8B5CF6]/14 text-[#6D28D9] dark:text-purple-300"
              >
                {lang}
              </span>
            ))
          ) : (
            <span className="text-xs text-[#64748B]">No languages set yet.</span>
          )}
        </div>
      </div>

      <div>
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-1.5">
          Technical Skills
        </p>
        <div className="flex flex-wrap gap-1.5">
          {skills.length > 0 ? (
            skills.slice(0, 8).map((skill) => (
              <span
                key={skill}
                className="px-2.5 py-1 rounded-full text-xs font-medium bg-[#22D3EE]/14 text-[#09090B] dark:text-[#A78BFA]"
              >
                {skill}
              </span>
            ))
          ) : (
            <span className="text-xs text-[#09090B] dark:text-slate-300">
              No skills detected yet — run GitHub profile analysis to inspect your stack.
            </span>
          )}
        </div>
      </div>

      <Link
        to="/profile"
        className="mt-1 inline-flex items-center justify-center gap-2 w-full rounded-full px-4 py-2 text-xs font-semibold bg-white/60 dark:bg-transparent border border-[#6D28D9]/25 text-[#09090B] dark:text-white hover:bg-white/90 transition"
      >
        <Github className="w-4 h-4" aria-hidden="true" />
        Analyze / Edit Skill Profile
      </Link>
    </div>
  );
}
