import { AlertTriangle, X } from 'lucide-react';

interface ConfirmClearModalProps {
  recordCount: number;
  onClose: () => void;
  onConfirm: () => void;
}

export function ConfirmClearModal({
  recordCount,
  onClose,
  onConfirm,
}: ConfirmClearModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-clear-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/60 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="w-10 h-10 rounded-lg bg-red-50 text-red-600 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <h2
            id="confirm-clear-title"
            className="text-base font-bold text-navy-900 mt-4"
          >
            Clear all timing records?
          </h2>
          <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
            This will permanently delete all{' '}
            <span className="font-mono font-semibold text-navy-900 tabular-nums">
              {recordCount}
            </span>{' '}
            saved swim timings from this browser. Your 25-swimmer roster will stay intact, and you can restore sample data anytime.
          </p>

          <div className="mt-6 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onConfirm();
                onClose();
              }}
              className="h-10 px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-semibold cursor-pointer"
            >
              Clear All Records
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
