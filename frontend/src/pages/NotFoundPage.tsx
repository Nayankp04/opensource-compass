import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { Button } from '../components/common/Button';

export function NotFoundPage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center bg-[#050505] bg-dot-grid text-[#F5F5F5]">
      <div className="w-12 h-12 rounded-xl border border-[#292929] bg-[#111111] flex items-center justify-center mb-4">
        <Compass className="w-6 h-6 text-[#F5F5F5]" />
      </div>
      <h1 className="text-3xl font-medium font-mono text-[#F5F5F5]">404</h1>
      <p className="text-xs text-[#999999] mt-2 max-w-sm leading-relaxed">
        This route drifted off the compass. Return to the home page or open your workspace.
      </p>
      <div className="flex gap-2.5 mt-6">
        <Link to="/">
          <Button variant="secondary" size="sm">Home</Button>
        </Link>
        <Link to="/dashboard">
          <Button size="sm">Dashboard</Button>
        </Link>
      </div>
    </div>
  );
}
