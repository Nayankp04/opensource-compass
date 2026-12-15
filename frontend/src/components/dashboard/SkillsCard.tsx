import { ExternalLink, Github } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DeveloperProfile, UserRecord } from '../../types/user';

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
    <div className="rounded-lg border border-[#292929] bg-[#111111] p-5 space-y-4 h-full flex flex-col justify-between">
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#292929]">
          <div className="flex items-center gap-3">
            <img
              src={user?.avatar || 'https://avatars.githubusercontent.com/u/583231?v=4'}
              alt={user?.displayName || 'Avatar'}
              className="w-10 h-10 rounded-lg object-cover border border-[#292929]"
            />
            <div>
              <h3 className="font-medium text-sm text-[#F5F5F5]">
                {user?.displayName || 'Developer'}
              </h3>
              <p className="text-xs text-[#999999]">
                {ghUser ? `@${ghUser}` : 'GitHub not linked'} ·{' '}
                <span className="capitalize text-[#CCCCCC]">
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
              className="p-1.5 rounded-md border border-[#292929] bg-[#151515] text-[#999999] hover:text-[#F5F5F5] transition"
              title="Open GitHub Profile"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>

        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#999999] mb-2">
            Languages
          </p>
          <div className="flex flex-wrap gap-1.5">
            {languages.length > 0 ? (
              languages.map((lang) => (
                <span
                  key={lang}
                  className="px-2.5 py-0.5 rounded-md text-xs font-medium bg-[#151515] border border-[#292929] text-[#F5F5F5]"
                >
                  {lang}
                </span>
              ))
            ) : (
              <span className="text-xs text-[#737373]">No languages set yet.</span>
            )}
          </div>
        </div>

        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#999999] mb-2">
            Technical Skills
          </p>
          <div className="flex flex-wrap gap-1.5">
            {skills.length > 0 ? (
              skills.slice(0, 8).map((skill) => (
                <span
                  key={skill}
                  className="px-2.5 py-0.5 rounded-md text-xs bg-[#151515] border border-[#292929] text-[#CCCCCC]"
                >
                  {skill}
                </span>
              ))
            ) : (
              <span className="text-xs text-[#999999]">
                No skills detected yet — run GitHub profile analysis to inspect your stack.
              </span>
            )}
          </div>
        </div>
      </div>

      <Link
        to="/profile"
        className="mt-2 inline-flex items-center justify-center gap-2 w-full rounded-lg px-4 py-2 text-xs font-medium bg-[#151515] border border-[#292929] text-[#F5F5F5] hover:bg-[#1C1C1C] transition"
      >
        <Github className="w-3.5 h-3.5" aria-hidden="true" />
        Analyze / Edit Skill Profile
      </Link>
    </div>
  );
}
