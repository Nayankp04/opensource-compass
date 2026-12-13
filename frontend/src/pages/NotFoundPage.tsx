import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { Button } from '../components/common/Button';

export function NotFoundPage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center bg-[#F5F3FF] dark:bg-[#11132B]">
      <div className="w-16 h-16 rounded-2xl bg-[#17152D] flex items-center justify-center mb-4">
        <Compass className="w-8 h-8 text-[#22D3EE]" />
      </div>
      <h1 className="text-4xl font-extrabold">404</h1>
      <p className="text-sm text-[#64748B] dark:text-slate-400 mt-2 max-w-md">
        This route drifted off the compass. Return to the home page or open your dashboard.
      </p>
      <div className="flex gap-3 mt-6">
        <Link to="/">
          <Button variant="secondary">Home</Button>
        </Link>
        <Link to="/dashboard">
          <Button>Dashboard</Button>
        </Link>
      </div>
    </div>
  );
}
