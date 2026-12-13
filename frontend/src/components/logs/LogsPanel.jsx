import { EmptyState } from '../ui/primitives.jsx';
import { IconButton } from '../ui/primitives.jsx';
import { PageHeader } from '../ui/primitives.jsx';
import { Button, Skeleton } from '../ui/primitives.jsx';
import React, { useState, useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import client from '../../api/client.js';
import { RefreshCw, Search, Filter, FileText, Activity } from 'lucide-react';

const PRIORITY_LABELS = { '': 'All', 'err': 'Error', 'warning': 'Warning', 'info': 'Info', 'debug': 'Debug' };
const PRIORITY_COLORS = { 0: 'text-red-400', 1: 'text-red-400', 2: 'text-red-400', 3: 'text-red-400', 4: 'text-yellow-400', 5: 'text-panel-text', 6: 'text-panel-text', 7: 'text-panel-muted' };

function formatTs(ts) {
  if (!ts) return '';
  return new Date(ts).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function formatBytes(b) {
  if (!b) return '0 B';
  const k = 1024, sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(Math.max(b,1)) / Math.log(k));
  return `${parseFloat((b / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

export default function LogsPanel() {
  const [tab, setTab] = useState('journal');
  const [unit, setUnit] = useState('');
  const [priority, setPriority] = useState('');
  const [search, setSearch] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [fileSearch, setFileSearch] = useState('');
  const bottomRef = useRef(null);

  const { data: unitsData } = useQuery({
    queryKey: ['log-units'],
    queryFn: () => client.get('/logs/units').then(r => r.data),
  });

  const { data: journalData, isLoading: journalLoading, refetch: refetchJournal, isError: journalError } = useQuery({
    queryKey: ['logs-journal', unit, priority, search],
    queryFn: () => client.get('/logs/journal', { params: { lines: 300, unit: unit || undefined, priority: priority || undefined, search: search || undefined } }).then(r => r.data),
    enabled: tab === 'journal',
    refetchInterval: 10000,
  });

  const { data: filesData, isLoading: filesLoading, isError: filesError, refetch: refetchFiles } = useQuery({
    queryKey: ['log-files'],
    queryFn: () => client.get('/logs/files').then(r => r.data),
    enabled: tab === 'files',
  });

  const { data: fileContent, isLoading: fileLoading, isError: fileError, refetch: refetchFile } = useQuery({
    queryKey: ['log-file', selectedFile, fileSearch],
    queryFn: () => client.get(`/logs/file/${selectedFile}`, { params: { lines: 300, search: fileSearch || undefined } }).then(r => r.data),
    enabled: !!selectedFile,
  });

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [journalData]);

  return (
    <div className="flex flex-col h-full">
      <PageHeader title="Logs" className="px-4 py-3" />
      {/* Header */}
      <div className="flex items-center gap-2 px-4 py-2 border-b border-panel-border bg-panel-surface shrink-0">
        <Button variant="ghost"
          onClick={() => setTab('journal')}
          className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded ${tab === 'journal' ? 'bg-panel-accent/20 text-panel-accent' : 'text-panel-muted hover:text-panel-text'}`}
        >
          <Activity size={14} /> Journal
        </Button>
        <Button variant="ghost"
          onClick={() => setTab('files')}
          className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded ${tab === 'files' ? 'bg-panel-accent/20 text-panel-accent' : 'text-panel-muted hover:text-panel-text'}`}
        >
          <FileText size={14} /> Log Files
        </Button>
        <div className="flex-1" />
        {tab === 'journal' && (
          <IconButton aria-label="Refresh" variant="ghost" onClick={refetchJournal} className="p-1 text-panel-muted hover:text-panel-text"><RefreshCw size={14} /></IconButton>
        )}
      </div>

      {tab === 'journal' && (
        <>
          {/* Filters */}
          <div className="flex items-center gap-2 px-4 py-2 border-b border-panel-border bg-panel-surface shrink-0 flex-wrap">
            <div className="flex items-center gap-1.5 bg-panel-bg border border-panel-border rounded px-2 py-1">
              <Search size={14} className="text-panel-muted" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search..."
                className="bg-transparent text-xs text-panel-text focus:outline-none w-32"
              />
            </div>
            <div className="flex items-center gap-1.5 bg-panel-bg border border-panel-border rounded px-2 py-1">
              <Filter size={14} className="text-panel-muted" />
              <select
                value={priority}
                onChange={e => setPriority(e.target.value)}
                className="bg-transparent text-xs text-panel-text focus:outline-none"
              >
                {Object.entries(PRIORITY_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            <select
              value={unit}
              onChange={e => setUnit(e.target.value)}
              className="bg-panel-bg border border-panel-border rounded px-2 py-1 text-xs text-panel-text focus:outline-none max-w-40"
            >
              <option value="">All services</option>
              {unitsData?.units?.map(u => <option key={u} value={u}>{u}</option>)}
            </select>
            <span className="text-panel-muted text-xs ml-auto">{journalData?.total ?? 0} lines</span>
          </div>

          {/* Log entries */}
          <div className="flex-1 overflow-y-auto font-mono text-xs px-4 py-2 space-y-0.5">
            {journalLoading ? (
              <Skeleton />
            ) : journalError ? <EmptyState title="Could not load journal" description="Check your connection and try again." action="Refresh" onAction={() => refetchJournal()} /> : !journalData?.entries?.length ? <EmptyState title="No log entries" description="Clear the filters or refresh to check for new entries." action="Clear and refresh" onAction={() => { setSearch(''); setUnit(''); setPriority(''); refetchJournal(); }} /> : journalData?.entries?.map((e, i) => (
              <div key={i} className="flex flex-col sm:flex-row sm:gap-2 hover:bg-panel-hover px-1 py-1 sm:py-0.5 rounded">
                <div className="flex gap-2 shrink-0 min-w-0">
                  <span className="text-panel-muted shrink-0 w-20">{formatTs(e.ts)}</span>
                  <span className="sm:w-28 truncate text-panel-muted">{e.unit}</span>
                </div>
                <span className={`flex-1 min-w-0 break-words ${PRIORITY_COLORS[e.priority] ?? 'text-panel-text'}`}>{e.msg}</span>
              </div>
            ))}
            <div ref={bottomRef} />
          </div>
        </>
      )}

      {tab === 'files' && (
        <div className="flex flex-col md:flex-row flex-1 min-h-0">
          {/* File list */}
          <div className="md:w-56 border-r border-panel-border overflow-y-auto shrink-0">
            {filesLoading ? (
              <Skeleton />
            ) : filesError ? <EmptyState title="Could not load log files" description="Check your connection and try again." action="Refresh" onAction={() => refetchFiles()} /> : !filesData?.files?.length ? <EmptyState title="No log files" description="Refresh to check for available log files." action="Refresh" onAction={() => refetchFiles()} /> : filesData?.files?.map(f => (
              <Button variant="ghost"
                key={f.name}
                onClick={() => { setSelectedFile(f.name); setFileSearch(''); }}
                className={`w-full text-left px-3 py-2 text-xs border-b border-panel-border/50 flex justify-between items-center ${selectedFile === f.name ? 'bg-panel-accent/10 text-panel-accent' : 'text-panel-text hover:bg-panel-hover'}`}
              >
                <span className="truncate">{f.name}</span>
                <span className="text-panel-muted ml-2 shrink-0">{formatBytes(f.size)}</span>
              </Button>
            ))}
          </div>

          {/* File content */}
          <div className="flex-1 flex flex-col min-h-0 min-w-0">
            {selectedFile ? (
              <>
                <div className="flex items-center gap-2 px-3 py-2 border-b border-panel-border bg-panel-surface shrink-0">
                  <Search size={14} className="text-panel-muted" />
                  <input
                    value={fileSearch}
                    onChange={e => setFileSearch(e.target.value)}
                    placeholder="Search in file..."
                    className="bg-transparent text-xs text-panel-text focus:outline-none flex-1"
                  />
                  <span className="text-panel-muted text-xs">{fileContent?.lines ?? 0} lines</span>
                </div>
                <pre className="flex-1 overflow-auto p-3 text-xs font-mono text-panel-text leading-5 whitespace-pre-wrap break-all">
                  {fileLoading ? <Skeleton /> : fileError ? <EmptyState title="Could not read this log" description="Refresh or select another log file." action="Refresh" onAction={() => refetchFile()} /> : fileContent?.content}
                </pre>
              </>
            ) : (
              <div className="flex items-center justify-center h-full text-panel-muted text-xs">Select a file on the left</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
