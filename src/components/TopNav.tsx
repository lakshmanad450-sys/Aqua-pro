import { Plus } from 'lucide-react';
import { ActiveTab } from '../types/swim';

interface TopNavProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenLogModal: () => void;
}

const NAV_ITEMS: { id: ActiveTab; label: string }[] = [
  { id: 'performance', label: 'Performance' },
  { id: 'trends', label: 'Trends' },
  { id: 'logs', label: 'Timing Log' },
  { id: 'swimmers', label: 'Swimmers' },
  { id: 'fees-attendance', label: 'Fees & Attendance' },
  { id: 'ai-coach', label: 'Feedback & Workout' },
  { id: 'rankings-reports', label: 'Rankings & Reports' },
];

export function TopNav({ activeTab, onSelectTab, onOpenLogModal }: TopNavProps) {
  return (
    <header className="bg-navy-900 text-white border-b border-navy-800 sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('performance')}
          className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aqua-400 rounded-md"
        >
          AquaPulse <span className="text-aqua-400">Pro</span>
        </button>

        {/* Zone 2: Clean single-line text navigation */}
        <nav aria-label="Primary" className="hidden md:flex items-center gap-7">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-aqua-400 rounded-sm ${
                  isActive ? 'text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute bottom-0 inset-x-0 h-0.5 bg-aqua-400" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary CTA */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenLogModal}
            className="bg-aqua-500 hover:bg-aqua-400 text-navy-950 font-semibold px-4 py-2 rounded-lg text-sm transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
            Log Timing
          </button>
        </div>
      </div>

      {/* Compact mobile navigation row */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden border-t border-navy-800 px-4 flex items-center gap-5 overflow-x-auto"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`relative py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isActive ? 'text-aqua-400' : 'text-slate-300'
              }`}
            >
              {item.label}
              {isActive && (
                <span className="absolute bottom-0 inset-x-0 h-0.5 bg-aqua-400" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
