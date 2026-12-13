import React, { forwardRef, useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';

export const Button = forwardRef(function Button({ variant = 'secondary', size = 'md', loading = false, disabled, className = '', children, type = 'button', ...props }, ref) {
  return <button ref={ref} type={type} disabled={disabled || loading} aria-busy={loading || undefined} className={`ui-button ui-button--${variant} ui-button--${size} ${className}`} {...props}>{loading && <span aria-hidden="true">...</span>}{children}</button>;
});

export const IconButton = forwardRef(function IconButton({ 'aria-label': label, children, className = '', ...props }, ref) {
  if (!label) throw new Error('IconButton requires an aria-label');
  return <Button ref={ref} variant="ghost" {...props} aria-label={label} title={props.title || label} className={`ui-icon-button ${className}`}>{children}</Button>;
});

export function PageHeader({ title, count, subtitle, actions, children, className = '' }) {
  return <header className={`ui-page-header ${className}`}><div className="min-w-0"><h2 className="ui-page-title">{title || children}{count != null && <span className="text-panel-muted text-sm tabular-nums">{count}</span>}</h2>{subtitle && <p className="text-sm text-panel-muted mt-1">{subtitle}</p>}</div>{actions && <div className="ui-toolbar">{actions}</div>}</header>;
}

export function Dialog({ onClose, title, children, className = '' }) {
  const ref = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;
  const id = useId();
  useEffect(() => {
    const previous = document.activeElement;
    const node = ref.current;
    const focusable = () => [...node.querySelectorAll('button, input, select, textarea, a[href], [tabindex]')].filter(el => !el.disabled && el.tabIndex >= 0 && el.getClientRects().length);
    (focusable()[0] || node).focus();
    function keydown(event) {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close.current(); }
      if (event.key === 'Tab') {
        const items = focusable();
        const first = items[0]; const last = items.at(-1);
        if (!first) { event.preventDefault(); node.focus(); }
        else if (event.shiftKey && (document.activeElement === first || document.activeElement === node)) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    }
    node.addEventListener('keydown', keydown);
    return () => { node.removeEventListener('keydown', keydown); if (previous?.isConnected) previous.focus(); };
  }, []);
  return createPortal(<div className="ui-dialog-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}><section ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={id} className={`ui-dialog ${className}`}><span id={id} className="sr-only">{title}</span>{children}</section></div>, document.body);
}

export function EmptyState({ title, description, action, onAction }) {
  return <div className="ui-empty-state"><p className="text-sm font-medium text-panel-text">{title}</p>{description && <p className="text-sm text-panel-muted max-w-lg">{description}</p>}{action && <Button size="sm" onClick={onAction}>{action}</Button>}</div>;
}

export function Skeleton({ rows = 4 }) {
  return <div role="status" aria-label="Loading" className="ui-skeleton"><span className="sr-only">Loading</span>{Array.from({ length: rows }, (_, i) => <div key={i} className="h-4 rounded bg-panel-hover" style={{ width: i % 2 ? '75%' : '100%' }} />)}</div>;
}

export function StatusBadge({ status = 'neutral', children }) {
  return <span className={`ui-status ui-status--${status}`}><span aria-hidden="true" className={`led ${({ success: 'led-ok', warning: 'led-warn', danger: 'led-crit' })[status] || 'led-off'}`} />{children}</span>;
}

export function Table({ className = '', compact = false, children, ...props }) {
  return <table className={`ui-table ${compact ? 'ui-table--compact' : ''} ${className}`} {...props}>{children}</table>;
}

export function SkeletonRows({ rows = 6, columns = 1 }) {
  return <>{Array.from({ length: rows }, (_, i) => <tr key={i}><td colSpan={columns}><Skeleton rows={1} /></td></tr>)}</>;
}
