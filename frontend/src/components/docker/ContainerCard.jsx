import { Button, StatusBadge } from '../ui/primitives.jsx';
import React, { useState } from 'react';
import { Play, Square, RotateCcw, Trash2, ScrollText, ShieldCheck } from 'lucide-react';
import { useContainerAction } from '../../hooks/useDocker.js';
import ContainerLogs from './ContainerLogs.jsx';

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  const k = 1024, s = ['B','KB','MB','GB'];
  const i = Math.floor(Math.log(Math.max(bytes,1)) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k,i)).toFixed(1))} ${s[i]}`;
}

const STATE_CFG = {
  running: { led: 'led-ok',   label: 'Running' },
  exited:  { led: 'led-crit', label: 'Exited' },
  paused:  { led: 'led-warn', label: 'Paused' },
  created: { led: 'led-off',  label: 'Created' },
};

export default function ContainerCard({ container, groups = [], assignedGroupId = null, onAssign }) {
  const { mutate: action, isPending } = useContainerAction();
  const [showLogs, setShowLogs] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const isRunning = container.state === 'running';
  const cfg = STATE_CFG[container.state] || STATE_CFG.created;
  const ports = container.ports?.filter(p => p.PublicPort) || [];

  function handleAction(act) {
    if (act === 'remove' && !confirmRemove) {
      setConfirmRemove(true);
      setTimeout(() => setConfirmRemove(false), 3000);
      return;
    }
    action({ action: act, id: container.id });
    setConfirmRemove(false);
  }

  return (
    <div className="bg-panel-surface border border-panel-border rounded-md overflow-hidden flex flex-col">
      <div className="p-3 flex flex-col gap-2 flex-1">
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className={`led ${cfg.led} shrink-0`} />
            <span className="text-panel-text font-medium text-sm truncate font-mono">{container.name}</span>
            {container.self && (
              <span title="The panel's own container: it cannot be stopped or removed from here"
                className="flex items-center gap-1 text-xs text-panel-muted shrink-0">
                <ShieldCheck size={14} /> Panel
              </span>
            )}
          </div>
          {!isRunning && <StatusBadge status={container.state === 'exited' ? 'danger' : container.state === 'paused' ? 'warning' : 'neutral'}>{cfg.label}</StatusBadge>}
        </div>

        {/* Image */}
        <div className="text-panel-muted text-xs font-mono truncate">{container.image}</div>

        {/* Stats row (only when running) */}
        {isRunning && (
          <div className="grid grid-cols-3 gap-1.5 text-xs">
            <div className="bg-panel-bg rounded px-2 py-1">
              <div className="text-panel-muted text-xs mb-0.5">CPU</div>
              <div className={`font-medium tabular-nums ${(container.cpu||0) > 50 ? 'text-panel-red' : (container.cpu||0) > 20 ? 'text-panel-yellow' : 'text-panel-text'}`}>
                {container.cpu?.toFixed(1) ?? '0.0'}%
              </div>
            </div>
            <div className="bg-panel-bg rounded px-2 py-1">
              <div className="text-panel-muted text-xs mb-0.5">Memory</div>
              <div className="font-medium tabular-nums text-panel-text">{formatBytes(container.memory?.used)}</div>
            </div>
            <div className="bg-panel-bg rounded px-2 py-1">
              <div className="text-panel-muted text-xs mb-0.5">Ports</div>
              <div className="font-medium tabular-nums text-panel-text truncate">
                {ports.length ? ports.map(p => p.PublicPort).join(', ') : '—'}
              </div>
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-1 mt-auto pt-2 border-t border-panel-border/50">
          {isRunning ? (!container.self && (
            <Button variant="danger" onClick={() => handleAction('stop')} disabled={isPending}
              className="flex items-center gap-1 px-2 py-1.5 text-xs whitespace-nowrap text-panel-muted rounded transition-colors">
              <Square size={14} /> Stop
            </Button>
          )) : (
            <Button variant="secondary" onClick={() => handleAction('start')} disabled={isPending}
              className="flex items-center gap-1 px-2 py-1.5 text-xs whitespace-nowrap text-panel-muted rounded transition-colors">
              <Play size={14} /> Start
            </Button>
          )}
          <Button variant="ghost" onClick={() => handleAction('restart')} disabled={isPending}
            className="flex items-center gap-1 px-2 py-1.5 text-xs whitespace-nowrap text-panel-muted hover:text-panel-yellow hover:bg-panel-yellow/10 rounded transition-colors">
            <RotateCcw size={14} /> Restart
          </Button>
          <Button variant="ghost" onClick={() => setShowLogs(v => !v)}
            className={`flex items-center gap-1 px-2 py-1.5 text-xs whitespace-nowrap rounded transition-colors ${showLogs ? 'text-panel-cyan bg-panel-cyan/10' : 'text-panel-muted hover:text-panel-cyan hover:bg-panel-cyan/10'}`}>
            <ScrollText size={14} /> Logs
          </Button>
          {onAssign && (
            <select
              value={assignedGroupId || ''}
              onChange={e => onAssign(container.name, e.target.value || null)}
              aria-label={`Change group of ${container.name}`}
              title="Change group"
              className="ml-auto max-w-[10rem] min-w-0 bg-panel-bg border border-panel-border rounded px-1.5 py-1 text-xs text-panel-muted hover:text-panel-text focus:outline-none focus:border-panel-accent"
            >
              <option value="">{container.project ? `Automatic: ${container.project}` : 'Automatic'}</option>
              {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          )}
          {!container.self && (
          <Button variant="ghost" onClick={() => handleAction('remove')} disabled={isPending}
            title="Remove container" aria-label="Remove container"
            className={`${onAssign ? '' : 'ml-auto'} flex items-center gap-1 px-2 py-1.5 text-xs whitespace-nowrap rounded transition-colors ${
              confirmRemove ? 'text-white bg-panel-red' : 'text-panel-muted hover:text-panel-red hover:bg-panel-red/10'
            }`}>
            <Trash2 size={14} />
            {confirmRemove ? 'Silinsin mi?' : ''}
          </Button>
          )}
        </div>
      </div>

      {showLogs && (
        <div className="border-t border-panel-border">
          <ContainerLogs id={container.id} />
        </div>
      )}
    </div>
  );
}
