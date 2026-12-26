import { AlertTriangle, CheckCircle2, CircleHelp, Clock, Users } from 'lucide-react';
import type { VerificationStatus } from '@explore-cambo/contracts';
import type { Dictionary } from '@/lib/i18n';

const STYLE_BY_STATUS: Record<
  VerificationStatus,
  { bg: string; fg: string; border: string; Icon: typeof CheckCircle2 }
> = {
  verified: {
    bg: 'bg-verified-bg',
    fg: 'text-verified-fg',
    border: 'border-verified-border',
    Icon: CheckCircle2,
  },
  estimated: {
    bg: 'bg-estimated-bg',
    fg: 'text-estimated-fg',
    border: 'border-estimated-border',
    Icon: Clock,
  },
  community_reported: {
    bg: 'bg-estimated-bg',
    fg: 'text-estimated-fg',
    border: 'border-estimated-border',
    Icon: Users,
  },
  stale: {
    bg: 'bg-stale-bg',
    fg: 'text-stale-fg',
    border: 'border-stale-border',
    Icon: AlertTriangle,
  },
  unknown: {
    bg: 'bg-unknown-bg',
    fg: 'text-unknown-fg',
    border: 'border-unknown-border',
    Icon: CircleHelp,
  },
};

export function VerificationBadge({
  status,
  dictionary,
}: {
  status: VerificationStatus;
  dictionary: Dictionary;
}) {
  const { bg, fg, border, Icon } = STYLE_BY_STATUS[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 text-xs font-medium ${bg} ${fg} ${border}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{dictionary.verification[status]}</span>
    </span>
  );
}
