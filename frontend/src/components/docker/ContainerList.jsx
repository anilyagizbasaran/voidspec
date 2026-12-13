import { EmptyState } from '../ui/primitives.jsx';
import { Skeleton } from '../ui/primitives.jsx';
import { IconButton } from '../ui/primitives.jsx';
import { PageHeader } from '../ui/primitives.jsx';
import { Button } from '../ui/primitives.jsx';
import React, { useMemo, useState } from 'react';
import {
  useContainers, useImages, useImageAction,
  useDockerGroups, useGroupMutation, useGroupAction,
} from '../../hooks/useDocker.js';
import ContainerCard from './ContainerCard.jsx';
import { toast } from '../ui/Toast.jsx';
import {
  RefreshCw, Download, Trash2, Package, ChevronRight, Play, Square, RotateCcw,
  FolderPlus, Pencil, Search, X, Check,
} from 'lucide-react';

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

const COLLAPSE_KEY = 'sp-docker-collapsed-v1';

function loadCollapsed() {
  try { return new Set(JSON.parse(localStorage.getItem(COLLAPSE_KEY)) || []); } catch { return new Set(); }
}

function saveCollapsed(set) {
  try { localStorage.setItem(COLLAPSE_KEY, JSON.stringify([...set])); } catch { /* yoksay */ }
}

// Gruplama: önce kullanıcının oluşturduğu gruplar (oluşturma sırasıyla), sonra
// compose projeleri (alfabetik), en sonda compose dışında çalışanlar.
function buildSections(containers, groupState) {
  const groups = groupState?.groups || [];
  const assign = groupState?.assign || {};
  const custom = new Map(groups.map(g => [g.id, { key: `g:${g.id}`, kind: 'custom', group: g, name: g.name, items: [] }]));
  const compose = new Map();
  const loose = { key: 'none', kind: 'none', name: 'Standalone', items: [] };

  for (const c of containers) {
    const gid = assign[c.name];
    if (gid && custom.has(gid)) {
      custom.get(gid).items.push(c);
    } else if (c.project) {
      if (!compose.has(c.project)) compose.set(c.project, { key: `p:${c.project}`, kind: 'compose', name: c.project, items: [] });
      compose.get(c.project).items.push(c);
    } else {
      loose.items.push(c);
    }
  }

  const byName = (a, b) => a.name.localeCompare(b.name);
  for (const s of [...custom.values(), ...compose.values(), loose]) s.items.sort(byName);
  return [
    ...custom.values(),
    ...[...compose.values()].sort(byName),
    ...(loose.items.length ? [loose] : []),
  ];
}

function GroupNameInput({ initial = '', placeholder, onSubmit, onCancel, busy }) {
  const [value, setValue] = useState(initial);
  return (
    <form
      onSubmit={e => { e.preventDefault(); if (value.trim()) onSubmit(value.trim()); }}
      className="flex items-center gap-1.5"
    >
      <input
        autoFocus
        value={value}
        maxLength={40}
        onChange={e => setValue(e.target.value)}
        onKeyDown={e => e.key === 'Escape' && onCancel()}
        placeholder={placeholder}
        aria-label="Group name"
        className="w-44 bg-panel-bg border border-panel-border rounded px-2.5 py-1 text-sm text-panel-text focus:outline-none focus:border-panel-accent"
      />
      <IconButton aria-label="Save" variant="ghost" type="submit" disabled={busy || !value.trim()} title="Save"
        className="p-1.5 rounded text-panel-accent hover:bg-panel-accent/10 disabled:opacity-40">
        <Check size={14} />
      </IconButton>
      <IconButton aria-label="Cancel" variant="ghost" type="button" onClick={onCancel} title="Cancel"
        className="p-1.5 rounded text-panel-muted hover:text-panel-text hover:bg-panel-hover">
        <X size={14} />
      </IconButton>
    </form>
  );
}

function GroupSection({ section, collapsed, onToggle, groupState, onAssign }) {
  const groupMut = useGroupMutation();
  const groupAction = useGroupAction();
  const [renaming, setRenaming] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const { items } = section;
  const running = items.filter(c => c.state === 'running').length;
  const canStart = items.some(c => c.state !== 'running');
  const canStop = items.some(c => c.state === 'running' && !c.self);
  const led = !items.length ? 'led-off' : running === items.length ? 'led-ok' : running === 0 ? 'led-crit' : 'led-warn';

  const ACTION_DONE = { start: 'started', stop: 'stopped', restart: 'restarted' };

  function runAction(action) {
    groupAction.mutate({ action, containers: items }, {
      onSuccess: ({ total, failed }) => {
        if (failed.length) toast.error(`Action failed for ${failed.join(', ')}.`, section.name);
        else toast.success(`${total} container(s) ${ACTION_DONE[action]}.`, section.name);
      },
      onError: e => toast.error(e.message, section.name),
    });
  }

  function rename(name) {
    groupMut.mutate({ op: 'rename', id: section.group.id, name }, {
      onSuccess: () => setRenaming(false),
      onError: e => toast.error(e.response?.data?.error || e.message, 'Could not rename group'),
    });
  }

  function remove() {
    if (!confirmDelete) {
      setConfirmDelete(true);
      setTimeout(() => setConfirmDelete(false), 3000);
      return;
    }
    groupMut.mutate({ op: 'delete', id: section.group.id }, {
      onSuccess: () => toast.success('Containers moved back to their default groups.', `${section.name} deleted`),
      onError: e => toast.error(e.response?.data?.error || e.message, 'Could not delete group'),
    });
  }

  const busy = groupAction.isPending;
  const btn = 'flex items-center gap-1.5 px-2 py-1 text-xs rounded text-panel-muted transition-colors disabled:opacity-40';

  return (
    <section className="bg-panel-surface/40 border border-panel-border rounded-md">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5">
        {renaming ? (
          <GroupNameInput initial={section.name} onSubmit={rename} onCancel={() => setRenaming(false)} busy={groupMut.isPending} />
        ) : (
          <Button variant="ghost"
            onClick={onToggle}
            aria-expanded={!collapsed}
            className="flex items-center gap-2 min-w-0 text-left rounded px-1 -mx-1"
          >
            <ChevronRight size={14} className={`text-panel-muted shrink-0 transition-transform ${collapsed ? '' : 'rotate-90'}`} />
            <span className="text-panel-text font-semibold text-[15px] truncate">{section.name}</span>
            {section.kind === 'compose' && <span className="text-panel-muted-2 text-xs shrink-0">compose project</span>}
          </Button>
        )}

        <span className="flex items-center gap-1.5 text-xs text-panel-muted shrink-0">
          <span className={`led ${led}`} />
          {items.length ? `${running}/${items.length} running` : 'Empty'}
        </span>

        <div className="ml-auto flex items-center gap-0.5">
          {canStart && (
            <Button variant="ghost" onClick={() => runAction('start')} disabled={busy} className={`${btn} hover:text-panel-green hover:bg-panel-green/10`}>
              <Play size={14} /> Start all
            </Button>
          )}
          {canStop && (
            <>
              <Button variant="ghost" onClick={() => runAction('restart')} disabled={busy} className={`${btn} hover:text-panel-yellow hover:bg-panel-yellow/10`}>
                <RotateCcw size={14} /> Restart
              </Button>
              <Button variant="ghost" onClick={() => runAction('stop')} disabled={busy} className={`${btn} hover:text-panel-red hover:bg-panel-red/10`}>
                <Square size={14} /> Stop all
              </Button>
            </>
          )}
          {section.kind === 'custom' && !renaming && (
            <>
              <span className="w-px h-4 bg-panel-border mx-1" />
              <IconButton variant="ghost" onClick={() => setRenaming(true)} title="Rename group" aria-label="Rename group"
                className="p-1.5 rounded text-panel-muted hover:text-panel-text hover:bg-panel-hover">
                <Pencil size={14} />
              </IconButton>
              <Button variant="ghost" onClick={remove} title="Delete group"
                className={`flex items-center gap-1 p-1.5 rounded text-xs transition-colors ${confirmDelete ? 'bg-panel-red text-white' : 'text-panel-muted hover:text-panel-red hover:bg-panel-red/10'}`}>
                <Trash2 size={14} /> {confirmDelete && 'Delete group?'}
              </Button>
            </>
          )}
        </div>
      </header>

      {!collapsed && (
        <div className="px-3 pb-3">
          {items.length ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-3">
              {items.map(c => (
                <ContainerCard key={c.id} container={c} groups={groupState?.groups || []}
                  assignedGroupId={groupState?.assign?.[c.name] || null} onAssign={onAssign} />
              ))}
            </div>
          ) : (
            <p className="text-panel-muted text-sm py-3">
              This group is empty. To move a container here, pick “{section.name}” in the group menu on its card.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

export default function ContainerList() {
  const { data: containers, isLoading: cLoading, isError: cError, refetch: refetchC } = useContainers();
  const { data: images, isLoading: iLoading, isError: iError, refetch: refetchI } = useImages();
  const { data: groupState } = useDockerGroups();
  const groupMut = useGroupMutation();
  const { mutate: imageAction } = useImageAction();
  const [pullImage, setPullImage] = useState('');
  const [tab, setTab] = useState('containers');
  const [pulling, setPulling] = useState(false);
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState('');
  const [collapsed, setCollapsed] = useState(loadCollapsed);

  const running = containers?.filter(c => c.state === 'running').length || 0;

  const sections = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = (containers || []).filter(c => !q
      || c.name.toLowerCase().includes(q)
      || c.image.toLowerCase().includes(q)
      || (c.project || '').toLowerCase().includes(q));
    const all = buildSections(list, groupState);
    // Arama yaparken boş kalan grupları gizle; normalde boş özel grup görünür kalsın.
    return q ? all.filter(s => s.items.length) : all;
  }, [containers, groupState, query]);

  function toggle(key) {
    setCollapsed(prev => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      saveCollapsed(next);
      return next;
    });
  }

  function createGroup(name) {
    groupMut.mutate({ op: 'create', name }, {
      onSuccess: () => { setCreating(false); toast.success('Use the group menu on a container card to move containers here.', `${name} created`); },
      onError: e => toast.error(e.response?.data?.error || e.message, 'Could not create group'),
    });
  }

  function assign(container, groupId) {
    groupMut.mutate({ op: 'assign', container, groupId }, {
      onError: e => toast.error(e.response?.data?.error || e.message, 'Could not move container'),
    });
  }

  async function handlePull() {
    if (!pullImage.trim()) return;
    setPulling(true);
    imageAction({ action: 'pull', image: pullImage.trim() }, {
      onSettled: () => { setPulling(false); setPullImage(''); refetchI(); },
    });
  }

  const tabCls = active => `text-sm px-3 py-1.5 rounded ${active ? 'bg-panel-accent/15 text-panel-accent' : 'text-panel-muted hover:text-panel-text'}`;

  return (
    <div className="flex flex-col gap-4 h-full overflow-auto">
      <PageHeader
        title="Docker"
        actions={(
          <IconButton variant="ghost" onClick={() => { refetchC(); refetchI(); }} title="Refresh" aria-label="Refresh">
            <RefreshCw size={16} />
          </IconButton>
        )}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" onClick={() => setTab('containers')} className={tabCls(tab === 'containers')}>
          Containers
          {containers && <span className="ml-2 text-xs text-panel-muted">{running}/{containers.length} running</span>}
        </Button>
        <Button variant="ghost" onClick={() => setTab('images')} className={tabCls(tab === 'images')}>
          Images
          {images && <span className="ml-2 text-xs text-panel-muted">{images.length}</span>}
        </Button>

        {tab === 'containers' && (
          <div className="w-full sm:w-auto sm:ml-auto flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-none">
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-panel-muted pointer-events-none" />
              <input
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search containers"
                aria-label="Search containers"
                className="w-full sm:w-48 bg-panel-bg border border-panel-border rounded pl-8 pr-2.5 py-1 text-sm text-panel-text focus:outline-none focus:border-panel-accent"
              />
            </div>
            {creating ? (
              <GroupNameInput placeholder="Group name, e.g. WordPick" onSubmit={createGroup}
                onCancel={() => setCreating(false)} busy={groupMut.isPending} />
            ) : (
              <Button variant="secondary" onClick={() => setCreating(true)}>
                <FolderPlus size={14} /> New group
              </Button>
            )}
          </div>
        )}
      </div>

      {tab === 'containers' && (
        cLoading ? (
          <Skeleton />
        ) : cError ? (
          <EmptyState title="Could not load containers" description="Check that the Docker service is running, then try again." action="Refresh" onAction={() => refetchC()} />
        ) : !containers?.length ? (
          <EmptyState title="No containers on this server" description="Deploy a container on your server, then refresh this list." action="Refresh" onAction={() => refetchC()} />
        ) : !sections.length ? (
          <EmptyState title="No matching containers" description="Try a different name, image, or project." action="Clear search" onAction={() => setQuery('')} />
        ) : (
          <div className="flex flex-col gap-3">
            {sections.map(s => (
              <GroupSection key={s.key} section={s}
                collapsed={!query && collapsed.has(s.key)}
                onToggle={() => toggle(s.key)}
                groupState={groupState} onAssign={assign} />
            ))}
          </div>
        )
      )}

      {tab === 'images' && (
        <div className="flex flex-col gap-3">
          <div className="flex gap-2">
            <input
              type="text"
              value={pullImage}
              onChange={e => setPullImage(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handlePull()}
              placeholder="nginx:latest, ubuntu:22.04, ..."
              className="flex-1 bg-panel-bg border border-panel-border rounded px-3 py-1.5 text-sm text-panel-text focus:outline-none focus:border-panel-accent"
            />
            <Button variant="secondary" onClick={handlePull} disabled={pulling || !pullImage.trim()}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded disabled:opacity-50">
              <Download size={14} />
              {pulling ? 'Pulling…' : 'Pull image'}
            </Button>
          </div>

          {iLoading ? (
            <Skeleton />
          ) : iError ? (
            <EmptyState title="Could not load images" description="Check the Docker service and try again." action="Refresh" onAction={() => refetchI()} />
          ) : (
            <div className="flex flex-col gap-2">
              {images?.map(img => (
                <div key={img.id} className="bg-panel-surface border border-panel-border rounded-md p-3 flex items-center gap-3">
                  <Package size={14} className="text-panel-muted shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm text-panel-text truncate font-mono">{img.tags?.[0] || '<none>'}</div>
                    <div className="text-xs text-panel-muted">{img.shortId}, {formatBytes(img.size)}</div>
                  </div>
                  <IconButton variant="ghost" onClick={() => imageAction({ action: 'remove', id: img.id })} title="Remove image" aria-label="Remove image"
                    className="text-panel-muted hover:text-panel-red p-1 rounded hover:bg-panel-hover">
                    <Trash2 size={14} />
                  </IconButton>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
