"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { DatasetReplay } from "./DatasetReplay";
import { ModelEvaluation } from "./ModelEvaluation";
import { HfsTrend } from "./HfsTrend";
import { WorkflowHfsBreakdown } from "./WorkflowHfsBreakdown";
import { SECURITY_VIEWS, type SecurityView } from "@/lib/security-views";
import { Activity, AlertTriangle, ArrowLeft, ChevronRight, Clock3, Cpu, Database, Filter, Gauge, LockKeyhole, LogOut, RefreshCw, Search, Shield, ShieldAlert, ShieldCheck, X, Zap } from 'lucide-react';

type IoTEvent = {
  event_id: string;
  timestamp: string;
  device_id: string;
  event_type: string;
  technical_threat_score: number;
  human_friction_score: number;
  combined_risk_score: number;
  severity: "low" | "medium" | "high";
  reasons: string[];
  source: string;
  risk_note: string;
};

type Device = {
  device_id: string;
  name: string;
  device_type: string;
  location: string;
};

type Snapshot = {
  prototype_mode: string;
  disclaimer: string;
  devices: Device[];
  events: IoTEvent[];
  summary: {
    device_count: number;
    event_count: number;
    high_severity_count: number;
    medium_severity_count: number;
  };
};

type SeverityFilter = "all" | "low" | "medium" | "high";

const panel =
  "rounded-sm border border-[#D4DFEC] bg-[#FFFFFF]";
const severityStyle: Record<IoTEvent["severity"], string> = {
  low: "border-[#176548]/30 bg-[#176548]/10 text-[#176548]",
  medium: "border-[#825000]/30 bg-[#825000]/10 text-[#825000]",
  high: "border-[#A52A37]/30 bg-[#A52A37]/10 text-[#A52A37]",
};

function formatTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString([], {
        month: "short",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
}

function SeverityBadge({ severity }: { severity: IoTEvent["severity"] }) {
  const Icon =
    severity === "high"
      ? ShieldAlert
      : severity === "medium"
        ? AlertTriangle
        : ShieldCheck;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 text-xs font-semibold capitalize ${severityStyle[severity]}`}
    >
      <Icon size={13} />
      {severity}
    </span>
  );
}

function ScoreBar({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: "cyan" | "violet" | "rose";
}) {
  const colors = {
    cyan: "bg-[#0078D4]",
    violet: "bg-[#6653A1]",
    rose: "bg-[#A52A37]",
  };
  const safeValue = Math.max(0, Math.min(100, Number(value) || 0));

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="text-[#4B5F78]">{label}</span>
        <span className="font-mono font-semibold text-[#192B44]">
          {safeValue.toFixed(safeValue % 1 ? 1 : 0)}
          <span className="text-[#4B5F78]"> / 100</span>
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-sm bg-[#DFE8F3]">
        <div
          className={`h-full rounded-sm transition-all duration-500 ${colors[color]}`}
          style={{ width: `${safeValue}%` }}
        />
      </div>
    </div>
  );
}

function Metric({
  title,
  value,
  detail,
  icon,
  tone,
}: {
  title: string;
  value: number | string;
  detail: string;
  icon: React.ReactNode;
  tone: "cyan" | "rose" | "amber" | "emerald";
}) {
  const tones = {
    cyan: "bg-[#0078D4]/10 text-[#0078D4] ring-[#0078D4]/20",
    rose: "bg-[#A52A37]/10 text-[#A52A37] ring-rose-400/20",
    amber: "bg-[#825000]/10 text-[#825000] ring-[#825000]/20",
    emerald: "bg-[#176548]/10 text-[#176548] ring-[#176548]/20",
  };

  return (
    <div
      className={`${panel} p-4 transition duration-200  hover:border-[#9BADBF]`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-[#4B5F78]">{title}</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight text-[#192B44]">
            {value}
          </p>
        </div>
        <div className={`rounded-sm p-3 ring-1 ${tones[tone]}`}>{icon}</div>
      </div>
      <p className="mt-1 text-xs text-[#4B5F78]">{detail}</p>
    </div>
  );
}

export function IoTSecurityDashboard({ view = "overview", canResetEvents = false, demoMode = false }: {
  view?: SecurityView;
  canResetEvents?: boolean;
  demoMode?: boolean;
}) {
  const [data, setData] = useState<Snapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetNotice, setResetNotice] = useState("");
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [query, setQuery] = useState("");
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>("all");
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);

  async function handleSignOut() {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/iot-login';
  }

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/iot/snapshot", { cache: "no-store" });
      if (res.status === 401) {
        window.location.href = "/iot-login";
        return;
      }
      const body = await res.json();
      if (!res.ok) {
        throw new Error(body?.error || "Could not load IoT snapshot");
      }
      setData(body as Snapshot);
      setError("");
      setLastUpdated(new Date());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load IoT snapshot");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (view !== "replay" && view !== "models") void refresh();
  }, [refresh, view]);

  useEffect(() => {
    if (view !== "live" || refreshing || busy) return;
    const timer = window.setTimeout(() => void refresh(), 10000);
    return () => window.clearTimeout(timer);
  }, [busy, refresh, refreshing, view]);

  async function simulate() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/iot/simulate", { method: "POST" });
      if (res.status === 401) {
        window.location.href = "/iot-login";
        return;
      }
      const body = await res.json();
      if (!res.ok) {
        throw new Error(body?.error || "Simulation failed");
      }
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Simulation failed");
    } finally {
      setBusy(false);
    }
  }

  async function resetEvents() {
    if (!window.confirm("Reset shared IoT event history for all users in this environment? Registered devices will remain.")) {
      return;
    }

    setResetting(true);
    setResetNotice("");
    setError("");
    try {
      const response = await fetch("/api/iot/reset", { method: "POST" });
      if (response.status === 401) {
        window.location.href = "/iot-login";
        return;
      }
      if (response.status === 403) throw new Error("Admin access is required to reset IoT events.");
      if (!response.ok) throw new Error("Could not reset IoT events.");
      setSelectedEventId(null);
      setResetNotice("IoT event history reset to the demo baseline.");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not reset IoT events.");
    } finally {
      setResetting(false);
    }
  }

  const filteredEvents = useMemo(() => {
    const events = data?.events ?? [];
    const needle = query.trim().toLowerCase();
    return events.filter((event) => {
      const matchesSeverity = severityFilter === "all"
        ? view !== "threats" || event.severity !== "low"
        : event.severity === severityFilter;
      const matchesQuery =
        !needle ||
        [
          event.event_id,
          event.device_id,
          event.event_type,
          event.source,
          ...(event.reasons ?? []),
        ]
          .join(" ")
          .toLowerCase()
          .includes(needle);
      return matchesSeverity && matchesQuery;
    });
  }, [data?.events, query, severityFilter, view]);

  const selectedEvent =
    filteredEvents.find((event) => event.event_id === selectedEventId) ??
    data?.events.find((event) => event.event_id === selectedEventId) ??
    null;

  const averageRisk = useMemo(() => {
    const events = data?.events ?? [];
    if (!events.length) return 0;
    return Math.round(
      events.reduce((sum, event) => sum + event.combined_risk_score, 0) /
        events.length,
    );
  }, [data?.events]);

  const snapshotView = view !== "replay" && view !== "models";
  const title = SECURITY_VIEWS.find((item) => item.id === view)?.title;

  return (
    <div className="min-h-screen bg-white text-foreground">
      <header className="flex min-h-14 flex-wrap items-center justify-between gap-3 border-b bg-white px-5 py-2 text-[#24364B]">
        <Link href="/iot-security" className="flex items-center gap-3 font-semibold">
          <Shield size={21} className="text-primary" aria-hidden="true" /> HFME
          <span className="border-l border-border pl-3 text-sm font-normal">Security workspace</span>
        </Link>
        <button type="button" onClick={() => void handleSignOut()}
          className="flex items-center gap-2 rounded-sm px-3 py-2 text-sm hover:bg-secondary">
          <LogOut size={16} aria-hidden="true" /> Sign out
        </button>
      </header>
      <div className="md:grid md:min-h-[calc(100vh-3.5rem)] md:grid-cols-[13rem_minmax(0,1fr)]">
        <nav aria-label="Security workspace" className="flex flex-wrap gap-1 border-b bg-[#F1F3F6] p-3 md:block md:border-b-0 md:border-r md:py-6">
          {SECURITY_VIEWS.map(({ id, title: name, href, icon: Icon }) => (
            <Link key={id} href={href} aria-current={id === view ? "page" : undefined}
              className={`flex items-center gap-2.5 rounded-sm border-l-2 px-3 py-2.5 text-sm ${id === view ? "border-[#0078D4] bg-white font-semibold text-primary" : "border-transparent text-muted-foreground hover:bg-white"}`}>
              <Icon size={16} aria-hidden="true" /> {name}
            </Link>
          ))}
          {!demoMode && <Link href="/" className="flex items-center gap-2.5 px-3 py-2.5 text-sm text-primary md:mt-4">
            <ArrowLeft size={16} aria-hidden="true" /> Workflow workspace
          </Link>}
        </nav>
        <main className="min-w-0 space-y-5 px-4 py-7 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-4">
            <div>
              <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
              {snapshotView && <p className="mt-1 text-sm text-muted-foreground">
                {lastUpdated ? `Snapshot received ${lastUpdated.toLocaleTimeString()}` : "Waiting for a backend snapshot"}
                {view === "live" && " · Refreshes every 10 seconds"}
              </p>}
            </div>
            {snapshotView && <div className="flex flex-wrap gap-2">
                {view === "overview" && canResetEvents && (
                  <button type="button" onClick={() => void resetEvents()} disabled={loading || refreshing || busy || resetting}
                    className="rounded-sm border border-destructive/30 px-3.5 py-2.5 text-sm font-medium text-destructive hover:bg-red-50 disabled:opacity-50">
                    {resetting ? "Resetting…" : "Reset events"}
                  </button>
                )}
                <button
                  onClick={() => void refresh()}
                  disabled={refreshing || resetting}
                  className="inline-flex items-center gap-2 rounded-sm border border-[#D4DFEC] bg-[#FFFFFF] px-3.5 py-2.5 text-sm font-medium text-[#263B55] transition hover:border-[#9BADBF] hover:bg-[#F1F5FA] disabled:opacity-50"
                >
                  <RefreshCw
                    size={15}
                    className={refreshing ? "animate-spin" : ""}
                  />
                  Refresh
                </button>
                <button
                  onClick={() => void simulate()}
                  disabled={busy || refreshing || resetting}
                  className="inline-flex items-center gap-2 rounded-sm bg-[#0078D4] px-3.5 py-2.5 text-sm font-semibold text-[#FFFFFF] transition hover:bg-[#114882] disabled:cursor-wait disabled:opacity-50"
                >
                  <Zap size={15} aria-hidden="true" />
                  {busy ? "Generating…" : "Simulate event"}
                </button>

            </div>}
          </div>
          {resetNotice && <p role="status" className="text-sm text-muted-foreground">{resetNotice}</p>}
          {view === "replay" && <DatasetReplay />}
          {view === "models" && <ModelEvaluation demoMode={demoMode} />}
          {snapshotView && error && <p role="alert" className="border-l-2 border-destructive bg-red-50 p-3 text-sm text-destructive">{error}</p>}
          {snapshotView && loading && <p role="status" className="text-sm text-muted-foreground">Loading security data…</p>}
          {snapshotView && data && (
            <>
              {view === "overview" && <>
                <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <Metric
                    title="Registered devices"
                    value={data.summary.device_count}
                    detail="Devices in the demo inventory"
                    icon={<Cpu size={20} />}
                    tone="cyan"
                  />
                  <Metric
                    title="Recorded events"
                    value={data.summary.event_count}
                    detail="Events retained by the prototype"
                    icon={<Database size={20} />}
                    tone="emerald"
                  />
                  <Metric
                    title="High severity"
                    value={data.summary.high_severity_count}
                    detail="Events classified as high"
                    icon={<ShieldAlert size={20} />}
                    tone="rose"
                  />
                  <Metric
                    title="Average combined risk"
                    value={`${averageRisk}/100`}
                    detail="Average of events currently returned"
                    icon={<Gauge size={20} />}
                    tone="amber"
                  />
                </section>


                <div className="grid gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
                  <HfsTrend events={data.events} />
                  <section className="min-w-0 overflow-hidden rounded-sm border bg-white" aria-labelledby="recent-iot-events">
                    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b px-4 py-3">
                      <h2 id="recent-iot-events" className="font-semibold">Recent IoT events</h2>
                      <Link href="/iot-security/live" className="inline-flex items-center gap-1 rounded-sm px-2 py-1 text-sm font-medium text-primary hover:bg-secondary">
                        View live monitoring <ChevronRight size={15} aria-hidden="true" />
                      </Link>
                    </div>
                    {data.events.length ? (
                      <table className="w-full table-fixed text-left text-sm">
                        <thead className="border-b bg-[#F1F3F6] text-xs text-muted-foreground">
                          <tr>
                            <th scope="col" className="px-3 py-2 font-semibold sm:px-4">Event</th>
                            <th scope="col" className="w-24 px-2 py-2 font-semibold">Severity</th>
                            <th scope="col" className="w-12 px-2 py-2 text-right font-semibold sm:w-16 sm:pr-4">
                              <abbr title="Human Friction Score (out of 100)" className="no-underline">HFS</abbr>
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {[...data.events].sort((first, second) => Date.parse(second.timestamp) - Date.parse(first.timestamp))
                            .slice(0, 3).map((event) => (
                              <tr key={event.event_id} className="hover:bg-[#F6F9FC]">
                                <td className="px-3 py-2.5 sm:px-4">
                                  <p className="break-words font-medium">{event.event_type.replaceAll("_", " ")}</p>
                                  <time dateTime={event.timestamp} className="text-xs text-muted-foreground">{formatTime(event.timestamp)}</time>
                                </td>
                                <td className="px-2 py-2.5"><SeverityBadge severity={event.severity} /></td>
                                <td className="px-2 py-2.5 text-right font-medium tabular-nums sm:pr-4">{event.human_friction_score}</td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    ) : <p className="p-4 text-sm text-muted-foreground">No IoT events have been recorded yet.</p>}
                  </section>
                </div>
                <p className="text-sm text-muted-foreground">{data.disclaimer}</p>
              </>}
              {view === "hfs" && <>
                <HfsTrend events={data.events} />
                <section className="rounded-sm border p-4">
                  <h2 className="font-semibold">How to read these scores</h2>
                  <p className="mt-2 text-sm text-muted-foreground">IoT snapshots supply HFS as an event input. Combined risk uses 70% technical threat score and 30% HFS. Select an event below to inspect the returned values and reasons.</p>
                </section>
                {demoMode
                  ? <p className="text-sm text-muted-foreground">Workflow score contributions are available in the private workspace.</p>
                  : <WorkflowHfsBreakdown />}
              </>}
              {(view === "live" || view === "threats" || view === "hfs") && (
                <section className="grid gap-6 2xl:grid-cols-[minmax(0,1.65fr)_minmax(300px,0.85fr)]">
                  <div className={`${panel} overflow-hidden`}>
                    <div className="flex flex-col justify-between gap-3 border-b border-[#D4DFEC] p-4 sm:flex-row sm:items-center">
                      <div>
                        <h2 className="font-semibold text-[#192B44]">
                          Event log
                        </h2>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Inspect event sources, scores, and severity.
                        </p>
                      </div>
                      <span className="inline-flex w-fit items-center gap-2 rounded-sm border border-[#D4DFEC] px-3 py-1.5 text-xs text-[#4B5F78]">
                        <Activity size={13} className="text-[#0078D4]" />
                        {filteredEvents.length} visible
                      </span>
                    </div>

                    <div className="flex flex-col gap-3 border-b border-[#D4DFEC] p-4 sm:flex-row">
                      <label className="relative flex-1">
                        <Search
                          size={16}
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-[#4B5F78]"
                        />
                        <input
                          value={query}
                          onChange={(e) => setQuery(e.target.value)}
                          aria-label="Search events"
                          placeholder="Search device, event, reason…"
                          className="w-full rounded-sm border border-[#D4DFEC] bg-[#F5F8FC] py-2.5 pl-9 pr-3 text-sm text-[#263B55] outline-none placeholder:text-[#526782] focus:border-[#0078D4]/70"
                        />
                      </label>
                      <label className="flex items-center gap-2 rounded-sm border border-[#D4DFEC] bg-[#F5F8FC] px-3">
                        <Filter size={15} className="text-[#4B5F78]" />
                        <select
                          value={severityFilter}
                          onChange={(e) =>
                            setSeverityFilter(e.target.value as SeverityFilter)
                          }
                          className="bg-transparent py-2.5 text-sm text-[#192B44] outline-none"
                          aria-label="Filter by severity"
                        >
                          <option value="all" className="bg-[#F5F8FC]">
                            {view === "threats" ? "Medium and high" : "All severity"}
                          </option>
                          <option value="low" className="bg-[#F5F8FC]">
                            Low
                          </option>
                          <option value="medium" className="bg-[#F5F8FC]">
                            Medium
                          </option>
                          <option value="high" className="bg-[#F5F8FC]">
                            High
                          </option>
                        </select>
                      </label>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[760px] text-left text-sm">
                        <thead className="bg-[#FFFFFF] text-[10px] uppercase tracking-[0.15em] text-[#4B5F78]">
                          <tr>
                            <th className="px-5 py-3 font-semibold">
                              Event / time
                            </th>
                            <th className="px-4 py-3 font-semibold">Device</th>
                            <th className="px-4 py-3 font-semibold">
                              Threat severity
                            </th>
                            <th className="px-4 py-3 font-semibold">Threat</th>
                            <th className="px-4 py-3 font-semibold">HFS</th>
                            <th className="px-5 py-3 text-right font-semibold">
                              Risk
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#D4DFEC]">
                          {filteredEvents.map((event) => (
                            <tr
                              key={event.event_id}
                              className={`transition hover:bg-[#0078D4]/[0.04] ${selectedEventId === event.event_id ? "bg-[#0078D4]/[0.07]" : ""}`}
                            >
                              <td className="px-5 py-2.5">
                                <div className="flex items-start gap-3">
                                  <div
                                    className={`mt-0.5 rounded-sm p-2 ${event.severity === "high" ? "bg-[#A52A37]/10 text-[#A52A37]" : event.severity === "medium" ? "bg-[#825000]/10 text-[#825000]" : "bg-[#176548]/10 text-[#176548]"}`}
                                  >
                                    <Activity size={15} />
                                  </div>
                                  <div>
                                    <button type="button" onClick={() => setSelectedEventId(event.event_id)} className="text-left font-medium text-primary hover:underline">
                                      {event.event_type.replaceAll("_", " ")}
                                    </button>
                                    <p className="mt-1 text-xs text-[#4B5F78]">
                                      {formatTime(event.timestamp)}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-2.5 font-mono text-xs text-[#4B5F78]">
                                {event.device_id}
                              </td>
                              <td className="px-4 py-2.5">
                                <SeverityBadge severity={event.severity} />
                              </td>
                              <td className="px-4 py-2.5 font-mono text-[#314761]">
                                {event.technical_threat_score}
                              </td>
                              <td className="px-4 py-2.5 font-mono text-[#314761]">
                                {event.human_friction_score}
                              </td>
                              <td className="px-5 py-2.5 text-right">
                                <span
                                  className={`font-mono text-base font-semibold ${event.combined_risk_score >= 60 ? "text-[#A52A37]" : event.combined_risk_score >= 30 ? "text-[#825000]" : "text-[#176548]"}`}
                                >
                                  {event.combined_risk_score.toFixed(1)}
                                </span>
                                <span className="ml-1 text-xs text-[#526782]">
                                  /100
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {filteredEvents.length === 0 && (
                        <div className="p-10 text-center">
                          <Search
                            size={22}
                            className="mx-auto text-[#526782]"
                          />
                          <p className="mt-3 text-sm text-[#4B5F78]">
                            No matching events
                          </p>
                          <p className="mt-1 text-xs text-[#526782]">
                            Try another search term or severity filter.
                          </p>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center justify-between border-t border-[#D4DFEC] px-5 py-3 text-xs text-[#4B5F78]">
                      <span>Showing events returned by the API</span>
                      <span className="flex items-center gap-1.5">
                        <Clock3 size={13} /> Most recent first
                      </span>
                    </div>
                  </div>

                  <aside className="space-y-6">
                    <div className={`${panel} p-4`}>
                      <div className="flex items-center justify-between">
                        <h2 className="font-semibold text-[#192B44]">
                          Alert investigation
                        </h2>
                        <LockKeyhole size={17} className="text-[#4B5F78]" />
                      </div>
                      {selectedEvent ? (
                        <div className="mt-5 space-y-5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono text-xs text-[#4B5F78]">
                              #{selectedEvent.event_id}
                            </span>
                            <SeverityBadge severity={selectedEvent.severity} />
                          </div>
                          <div>
                            <p className="text-lg font-semibold text-[#192B44]">
                              {selectedEvent.event_type.replaceAll("_", " ")}
                            </p>
                            <p className="mt-1 text-xs text-[#4B5F78]">
                              {selectedEvent.device_id} ·{" "}
                              {formatTime(selectedEvent.timestamp)}
                            </p>
                          </div>
                          <div className="space-y-4 rounded-sm border border-[#D4DFEC] bg-[#F5F8FC] p-4">
                            <ScoreBar
                              label="Technical threat (70% weight)"
                              value={selectedEvent.technical_threat_score}
                              color="cyan"
                            />
                            <ScoreBar
                              label="Human friction - HFS (30% weight)"
                              value={selectedEvent.human_friction_score}
                              color="violet"
                            />
                            <ScoreBar
                              label="Combined risk (0.70 × Threat + 0.30 × HFS)"
                              value={selectedEvent.combined_risk_score}
                              color="rose"
                            />
                            <dl className="grid grid-cols-2 gap-3 border-t pt-3 text-xs">
                              <div><dt>Technical contribution (70%)</dt><dd className="mt-1 font-semibold">{(selectedEvent.technical_threat_score * 0.70).toFixed(2)} points</dd></div>
                              <div><dt>HFS contribution (30%)</dt><dd className="mt-1 font-semibold">{(selectedEvent.human_friction_score * 0.30).toFixed(2)} points</dd></div>
                            </dl>
                          </div>
                          <div>
                            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.15em] text-[#4B5F78]">
                              Triggered reasons
                            </p>
                            <ul className="space-y-2">
                              {(selectedEvent.reasons?.length
                                ? selectedEvent.reasons
                                : ["No reason details provided"]
                              ).map((reason, i) => (
                                <li
                                  key={`${reason}-${i}`}
                                  className="flex gap-2 text-sm leading-5 text-[#314761]"
                                >
                                  <ChevronRight
                                    size={15}
                                    className="mt-0.5 shrink-0 text-[#0078D4]"
                                  />
                                  {reason}
                                </li>
                              ))}
                            </ul>
                          </div>
                          <div className="rounded-sm border border-[#D4DFEC] bg-[#F1F5FA] p-3">
                            <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[#4B5F78]">
                              Source
                            </p>
                            <p className="mt-1 text-sm text-[#314761]">
                              {selectedEvent.source || "Not provided"}
                            </p>
                            {selectedEvent.risk_note && (
                              <p className="mt-2 text-xs leading-5 text-[#4B5F78]">
                                {selectedEvent.risk_note}
                              </p>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="py-10 text-center">
                          <ShieldCheck
                            size={28}
                            className="mx-auto text-[#526782]"
                          />
                          <p className="mt-3 text-sm text-[#314761]">
                            Select an event to investigate
                          </p>
                          <p className="mt-1 text-xs text-[#4B5F78]">
                            Scores and triggered reasons will appear here.
                          </p>
                        </div>
                      )}
                    </div>

                  </aside>
                </section>
              )}
              {view === "devices" && (
                <section className="overflow-x-auto rounded-sm border">
                  <table className="w-full whitespace-nowrap text-left text-sm">
                    <thead className="bg-[#F1F3F6]"><tr>
                      <th scope="col" className="px-4 py-3">Device</th><th scope="col" className="px-4 py-3">Identifier</th>
                      <th scope="col" className="px-4 py-3">Type</th><th scope="col" className="px-4 py-3">Location</th>
                    </tr></thead>
                    <tbody className="divide-y">
                      {data.devices.map((device) => (
                        <tr key={device.device_id}>
                          <td className="px-4 py-2.5 font-medium">{device.name}</td>
                          <td className="px-4 py-2.5 font-mono text-xs">{device.device_id}</td>
                          <td className="px-4 py-2.5">{device.device_type}</td>
                          <td className="px-4 py-2.5">{device.location}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!data.devices.length && <p className="p-4 text-sm text-muted-foreground">No devices were returned.</p>}
                </section>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
