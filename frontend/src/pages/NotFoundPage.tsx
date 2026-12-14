import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { Button } from '../components/common/Button';

export function NotFoundPage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center bg-[#120C08] text-[#F4EFE8]">
      <div className="w-16 h-16 rounded-2xl glass-amber-vivid flex items-center justify-center mb-4">
        <Compass className="w-8 h-8 text-[#FFB347]" />
      </div>
      <h1 className="font-display text-4xl font-extrabold">404</h1>
      <p className="text-sm text-[#C7B9AC] mt-2 max-w-md">
        This route drifted off the compass. Return to the home page or open your workspace.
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
