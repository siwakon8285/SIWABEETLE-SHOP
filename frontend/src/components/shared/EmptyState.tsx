import Link from 'next/link';

interface EmptyStateProps {
  icon: string;
  title: string;
  description?: string;
  actionLabel?: string;
  actionHref?: string;
}

export default function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  actionHref,
}: EmptyStateProps) {
  const hasAction = actionLabel && actionHref;

  return (
    <div className="rounded-2xl border border-light-moss/20 bg-[#0a1a0f]/80 px-5 py-10 text-center shadow-[0_18px_45px_rgba(0,0,0,0.35)] backdrop-blur-[18px]">
      <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-light-moss/25 bg-light-moss/10 shadow-[0_0_28px_rgba(139,195,74,0.12)]">
        <span className="text-4xl">{icon}</span>
      </div>
      <h3 className="text-lg font-bold text-white">{title}</h3>
      {description && (
        <p className="mx-auto mt-2 max-w-[280px] text-sm leading-6 text-white/55">
          {description}
        </p>
      )}
      {hasAction && (
        <Link
          href={actionHref}
          className="btn-primary mt-6 inline-flex items-center justify-center px-6 py-[10px]"
        >
          {actionLabel}
        </Link>
      )}
    </div>
  );
}
