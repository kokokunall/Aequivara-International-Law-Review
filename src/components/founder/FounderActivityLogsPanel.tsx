import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, RefreshCw, Search } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import {
  FirebaseDependencyBanner,
  WorkspaceSkeleton,
} from '../dashboard/DashboardModal';
import { formatFounderApiError, formatTimestamp, type AuditLogEntry } from './founderTypes';

export function FounderActivityLogsPanel() {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isIamError, setIsIamError] = useState(false);
  const [query, setQuery] = useState('');
  const [targetFilter, setTargetFilter] = useState('all');

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ logs: AuditLogEntry[] }>('/api/founder/admin/activity-logs');
      setLogs(res.logs || []);
      setIsIamError(false);
    } catch (err) {
      const formatted = formatFounderApiError(err);
      setError(formatted.message);
      setIsIamError(formatted.isIamUnavailable);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((entry) => {
      if (targetFilter !== 'all' && entry.targetType !== targetFilter) return false;
      if (!q) return true;
      return (
        entry.action.toLowerCase().includes(q) ||
        entry.actorEmail.toLowerCase().includes(q) ||
        entry.targetRecord.toLowerCase().includes(q)
      );
    });
  }, [logs, query, targetFilter]);

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#E5DFD3] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#9C7932]">
              Immutable Server-Side Audit Trail
            </p>
            <h2 className="font-serif text-2xl font-semibold text-[#0B192C]">
              Platform Activity Logs ({filtered.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => void loadLogs()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#D8D0C1] text-[#0B192C] hover:bg-[#FAF8F3] cursor-pointer"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            <span>Refresh Logs</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-8 relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#5B6676]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter audit events by action, actor email, or record ID..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-[#D8D0C1] bg-[#FAF8F3] focus:bg-white focus:outline-none focus:border-[#0B192C]"
            />
          </div>
          <div className="md:col-span-4">
            <select
              value={targetFilter}
              onChange={(e) => setTargetFilter(e.target.value)}
              aria-label="Filter by entity type"
              className="w-full px-3 py-2 text-xs border border-[#D8D0C1] bg-[#FAF8F3]"
            >
              <option value="all">All Record Types</option>
              <option value="user">User Accounts</option>
              <option value="manuscript">Manuscripts</option>
              <option value="article">Publications</option>
              <option value="teamMember">Team Members</option>
              <option value="platformSettings">Website Settings</option>
            </select>
          </div>
        </div>
      </div>

      {error && (
        <FirebaseDependencyBanner
          message={
            isIamError
              ? `${error} — Immutable audit logs are stored in Cloud Firestore (auditLogs) with client writes blocked.`
              : error
          }
        />
      )}

      {loading ? (
        <WorkspaceSkeleton rows={3} />
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-[#E5DFD3] p-8 text-center text-xs text-[#5B6676] space-y-2">
          <Activity size={24} className="mx-auto text-[#9C7932]" />
          <p>No administrative activity logs match your filter yet.</p>
        </div>
      ) : (
        <div className="bg-white border border-[#E5DFD3] divide-y divide-[#EFECE2]">
          {filtered.map((entry) => (
            <div key={entry.id} className="p-4 sm:p-5 space-y-1.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] uppercase px-2 py-0.5 bg-[#0B192C] text-[#FAF8F3]">
                    {entry.action}
                  </span>
                  <span className="font-semibold text-[#0B192C]">{entry.actorEmail}</span>
                  <span className="font-mono text-[#5B6676]">
                    → {entry.targetType}/{entry.targetRecord}
                  </span>
                </div>
                <span className="font-mono text-[11px] text-[#5B6676] tabular-nums">
                  {formatTimestamp(entry.timestamp)}
                </span>
              </div>
              {entry.metadata && Object.keys(entry.metadata).length > 0 && (
                <pre className="p-2.5 bg-[#FAF8F3] border border-[#E5DFD3] font-mono text-[11px] text-[#333D4B] overflow-x-auto">
                  {JSON.stringify(entry.metadata)}
                </pre>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
