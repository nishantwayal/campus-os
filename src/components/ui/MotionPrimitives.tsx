import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ToastMessage } from '@/app/CampusContext';

export const PageTransition: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className,
}) => {
  const reduced = useReducedMotion();
  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

interface SurfaceCardProps {
  children: React.ReactNode;
  className?: string;
  interactive?: boolean;
  onClick?: () => void;
}

export const SurfaceCard: React.FC<SurfaceCardProps> = ({
  children,
  className,
  interactive = false,
  onClick,
}) => {
  return (
    <div
      onClick={onClick}
      className={cn(
        'rounded-2xl border border-navy/10 bg-ivory-50 p-5 shadow-card dark:border-ivory/10 dark:bg-navy-800/90',
        interactive && 'card-3d-hover cursor-pointer hover:shadow-card-hover',
        className,
      )}
    >
      {children}
    </div>
  );
};

export const Badge: React.FC<{
  children: React.ReactNode;
  tone?: 'navy' | 'amber' | 'green' | 'slate' | 'red';
  className?: string;
}> = ({ children, tone = 'slate', className }) => {
  const tones = {
    navy: 'bg-navy/10 text-navy dark:bg-ivory/10 dark:text-ivory',
    amber: 'bg-amber/15 text-amber-600 dark:bg-amber/20 dark:text-amber-300',
    green: 'bg-campusGreen/15 text-campusGreen-600 dark:bg-campusGreen/20 dark:text-campusGreen-300',
    slate: 'bg-campusSlate/15 text-campusSlate-600 dark:bg-campusSlate/20 dark:text-campusSlate-200',
    red: 'bg-red-500/15 text-red-700 dark:bg-red-500/20 dark:text-red-300',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
};

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-navy/15 bg-ivory-50/70 px-6 py-12 text-center dark:border-ivory/15 dark:bg-navy-800/40">
    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-navy/5 text-navy dark:bg-ivory/10 dark:text-ivory">
      {icon}
    </div>
    <h3 className="font-display text-base font-semibold text-navy dark:text-ivory">{title}</h3>
    <p className="mt-1 max-w-md text-sm text-navy-400 dark:text-campusSlate-300">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const SkeletonBlock: React.FC<{ className?: string }> = ({ className }) => (
  <div
    className={cn('animate-pulse rounded-xl bg-navy/10 dark:bg-ivory/10', className)}
    aria-hidden="true"
  />
);

export const ToastViewport: React.FC<{
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => (
  <div
    className="pointer-events-none fixed bottom-20 right-4 z-50 flex w-full max-w-sm flex-col gap-2 md:bottom-5"
    aria-live="polite"
  >
    {toasts.map((t) => (
      <div
        key={t.id}
        className="pointer-events-auto flex items-start gap-3 rounded-2xl border border-navy/15 bg-ivory-50 p-3.5 shadow-card-hover dark:border-ivory/15 dark:bg-navy-800"
      >
        {t.type === 'success' && <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-campusGreen" />}
        {t.type === 'error' && <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />}
        {t.type === 'info' && <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber" />}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-navy dark:text-ivory">{t.title}</p>
          {t.description && (
            <p className="mt-0.5 text-xs text-navy-400 dark:text-campusSlate-300">{t.description}</p>
          )}
        </div>
        <button
          type="button"
          onClick={() => onDismiss(t.id)}
          className="rounded-lg p-1 text-navy-400 hover:bg-navy/5 dark:text-campusSlate-300"
          aria-label="Dismiss notification"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    ))}
  </div>
);

/**
 * Tasteful 3D layered campus crest illustration using CSS 3D perspective & transforms.
 */
export const Campus3DEmblem: React.FC = () => {
  const reduced = useReducedMotion();
  return (
    <div className="perspective-1000 hidden select-none sm:block">
      <motion.div
        whileHover={reduced ? undefined : { rotateY: -10, rotateX: 8, scale: 1.03 }}
        transition={{ type: 'spring', stiffness: 240, damping: 20 }}
        className="preserve-3d relative h-24 w-28 rounded-2xl border border-ivory/20 bg-gradient-to-br from-navy-600 to-navy-800 p-3 shadow-depth-3d"
      >
        <div className="absolute -right-2 -top-2 h-8 w-8 rounded-xl bg-amber shadow-md" />
        <div className="flex h-full flex-col justify-between text-ivory">
          <span className="font-mono text-[10px] uppercase tracking-widest text-amber-200">
            Campus OS
          </span>
          <div>
            <div className="font-display text-sm font-bold leading-tight">NMIET</div>
            <div className="text-[10px] text-campusSlate-200">Connected</div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
