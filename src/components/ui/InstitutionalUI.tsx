import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Info, Search } from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

export function BrandAccentBar({ className = '' }: { className?: string }) {
  return (
    <div className={`grid grid-cols-2 h-[3px] shrink-0 ${className}`} aria-hidden="true">
      <div className="bg-brand-green" />
      <div className="bg-brand-blue" />
    </div>
  );
}

export function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  return (
    <nav
      aria-label="Breadcrumb"
      className="flex flex-wrap items-center gap-2 text-xs font-medium text-ink-muted"
    >
      {items.map((item, idx) => (
        <span key={`${item.label}-${idx}`} className="inline-flex items-center gap-2">
          {idx > 0 && <span aria-hidden="true">/</span>}
          {item.to ? (
            <Link to={item.to} className="hover:text-brand-green transition-colors">
              {item.label}
            </Link>
          ) : (
            <span className="text-ink" aria-current="page">
              {item.label}
            </span>
          )}
        </span>
      ))}
    </nav>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="bg-surface border border-border-hairline rounded-lg p-10 text-center flex flex-col items-center gap-2">
      <p className="text-sm font-semibold text-ink">{title}</p>
      {description && (
        <p className="text-sm text-ink-muted max-w-md">{description}</p>
      )}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function GridSkeleton({
  count = 6,
  cols = 3,
  heightClass = 'h-56',
  label = 'Loading records',
}: {
  count?: number;
  cols?: 2 | 3;
  heightClass?: string;
  label?: string;
}) {
  const gridCols =
    cols === 2 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';
  return (
    <div
      role="status"
      aria-label={label}
      className={`grid ${gridCols} gap-6 animate-pulse`}
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          aria-hidden="true"
          className={`${heightClass} rounded-md border border-border-hairline bg-surface-muted p-6 flex flex-col justify-between`}
        >
          <div className="space-y-3">
            <div className="h-3 w-24 rounded bg-border-hairline/70" />
            <div className="h-5 w-4/5 rounded bg-border-hairline/70" />
            <div className="h-3 w-full rounded bg-border-hairline/60" />
            <div className="h-3 w-2/3 rounded bg-border-hairline/60" />
          </div>
          <div className="h-3 w-20 rounded bg-border-hairline/70" />
        </div>
      ))}
    </div>
  );
}

export function TableEmptyRow({
  colSpan,
  message = 'No matching records found.',
}: {
  colSpan: number;
  message?: string;
}) {
  return (
    <tr>
      <td
        colSpan={colSpan}
        className="px-4 py-10 text-center text-xs text-ink-subtle"
      >
        {message}
      </td>
    </tr>
  );
}

export function AlertBanner({
  tone = 'info',
  title,
  children,
}: {
  tone?: 'info' | 'success' | 'warning' | 'danger';
  title?: string;
  children: React.ReactNode;
}) {
  const styles = {
    info: 'bg-status-info-bg border-status-info/25 text-status-info',
    success: 'bg-status-success-bg border-status-success/25 text-status-success',
    warning: 'bg-status-warning-bg border-status-warning/25 text-status-warning',
    danger: 'bg-status-danger-bg border-status-danger/25 text-status-danger',
  }[tone];
  const Icon =
    tone === 'success' ? CheckCircle2 : tone === 'danger' ? AlertCircle : Info;

  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={`rounded-md border px-4 py-3 text-sm flex items-start gap-2.5 ${styles}`}
    >
      <Icon className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
      <div className="min-w-0 leading-relaxed">
        {title && <p className="font-semibold">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder,
  ariaLabel,
  className = '',
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  ariaLabel: string;
  className?: string;
}) {
  return (
    <div className={`relative flex items-center ${className}`}>
      <Search
        className="w-4 h-4 text-ink-subtle absolute left-3 pointer-events-none"
        aria-hidden="true"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className="w-full rounded-md border border-border-control bg-surface pl-9 pr-3 py-2 text-xs text-ink font-normal placeholder:text-ink-subtle focus:border-brand-green"
      />
    </div>
  );
}

export function Pagination({
  page,
  totalPages,
  onPageChange,
  ariaLabel = 'Pagination',
}: {
  page: number;
  totalPages: number;
  onPageChange: (next: number) => void;
  ariaLabel?: string;
}) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label={ariaLabel} className="flex items-center justify-center gap-2 pt-2">
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onPageChange(Math.max(1, page - 1))}
        className="px-3.5 py-2 rounded-md border border-border-control bg-surface text-xs font-semibold text-ink hover:bg-surface-muted disabled:bg-surface-disabled disabled:text-ink-disabled disabled:border-border-disabled cursor-pointer disabled:cursor-not-allowed"
      >
        Previous
      </button>
      <span className="text-xs text-ink-muted tabular-nums px-2">
        Page {page} of {totalPages}
      </span>
      <button
        type="button"
        disabled={page >= totalPages}
        onClick={() => onPageChange(Math.min(totalPages, page + 1))}
        className="px-3.5 py-2 rounded-md border border-border-control bg-surface text-xs font-semibold text-ink hover:bg-surface-muted disabled:bg-surface-disabled disabled:text-ink-disabled disabled:border-border-disabled cursor-pointer disabled:cursor-not-allowed"
      >
        Next
      </button>
    </nav>
  );
}

export function FormattedProse({
  text,
  className = '',
}: {
  text?: string | null;
  className?: string;
}) {
  if (!text) return null;
  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (paragraphs.length === 0) return null;
  return (
    <div className={`flex flex-col gap-4 max-w-[68ch] text-base text-ink-muted leading-relaxed ${className}`}>
      {paragraphs.map((para, idx) => (
        <p key={idx} className="whitespace-pre-line">
          {para}
        </p>
      ))}
    </div>
  );
}
