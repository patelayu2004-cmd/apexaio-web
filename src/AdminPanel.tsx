import { useCallback, useEffect, useMemo, useState } from "react";
import apexLogo from "./assets/apexaio.png";

const LICENSE_API = "https://license-server-production-a7b21078.up.railway.app";
const ADMIN_SESSION_KEY = "apexaio_web_admin_pass";

type LicenseRecord = {
  key: string;
  holderName: string;
  discord?: string;
  note?: string;
  modules: string[];
  machineId: string;
  deviceHost?: string;
  createdAt: string;
  activatedAt?: string;
  lastSeenAt?: string;
  expiresAt: string;
  revoked: boolean;
  resetsUsed: number;
  quotaTotal?: number;
  quotaUsed?: number;
  eventUsage?: Record<string, number>;
  maxEntries?: number;
};

type AuditEvent = {
  id: string;
  timestamp: string;
  action: string;
  key: string;
  holder?: string;
  machineId?: string;
  detail: string;
};

type AdminData = {
  licenses: LicenseRecord[];
  audit: AuditEvent[];
  stats: {
    total: number;
    active: number;
    unbound: number;
    revoked: number;
    expired: number;
    blocked: number;
  };
};

const MODULES = [
  { id: "district", label: "District" },
  { id: "apple", label: "Apple India" },
  { id: "nike", label: "Nike IN" },
  { id: "ticketgenie", label: "TicketGenie" },
  { id: "thumpn", label: "Thumpn" },
  { id: "bms", label: "BookMyShow" },
];

const DURATIONS = [
  { label: "7 Days", days: 7 },
  { label: "30 Days", days: 30 },
  { label: "90 Days", days: 90 },
  { label: "Lifetime", days: 3650 },
];

function statusOf(l: LicenseRecord): "active" | "unbound" | "revoked" | "expired" {
  if (l.revoked) return "revoked";
  if (new Date(l.expiresAt).getTime() < Date.now()) return "expired";
  return l.machineId ? "active" : "unbound";
}

function shortId(id: string): string {
  if (!id) return "Unbound";
  return id.length > 16 ? `${id.slice(0, 8)}…${id.slice(-6)}` : id;
}

function daysLeft(iso: string): string {
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return "Expired";
  const d = Math.ceil(ms / 86400000);
  return d > 1000 ? "Lifetime" : `${d}d left`;
}

export function AdminPanel({ onBack }: { onBack: () => void }) {
  const [adminPass, setAdminPass] = useState(
    () => sessionStorage.getItem(ADMIN_SESSION_KEY) ?? "",
  );
  const [passInput, setPassInput] = useState("");
  const [authErr, setAuthErr] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [data, setData] = useState<AdminData | null>(null);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<"all" | "active" | "unbound" | "revoked" | "expired">("all");
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  // Create key modal
  const [createOpen, setCreateOpen] = useState(false);
  const [holderName, setHolderName] = useState("");
  const [discord, setDiscord] = useState("");
  const [note, setNote] = useState("");
  const [days, setDays] = useState(30);
  const [quotaTotal, setQuotaTotal] = useState(0);
  const [maxEntries, setMaxEntries] = useState(0);
  const [modules, setModules] = useState<string[]>(["district"]);
  const [prebindHwid, setPrebindHwid] = useState("");
  const [createdKey, setCreatedKey] = useState<string | null>(null);

  // Edit Limits modal
  const [limitsTarget, setLimitsTarget] = useState<LicenseRecord | null>(null);
  const [editQuota, setEditQuota] = useState(0);
  const [editMaxEntries, setEditMaxEntries] = useState(0);
  const [resetUsed, setResetUsed] = useState(false);

  // Change / Bind HWID modal
  const [hwidTarget, setHwidTarget] = useState<LicenseRecord | null>(null);
  const [editHwid, setEditHwid] = useState("");

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2800);
  }, []);

  const apiCall = useCallback(
    async <T,>(path: string, init?: RequestInit, passOverride?: string): Promise<T> => {
      const res = await fetch(`${LICENSE_API}${path}`, {
        ...init,
        headers: {
          "Content-Type": "application/json",
          "X-Admin-Password": passOverride ?? adminPass,
          ...(init?.headers ?? {}),
        },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.ok === false) {
        throw new Error(json.error || `HTTP ${res.status}`);
      }
      return json as T;
    },
    [adminPass],
  );

  const loadData = useCallback(async () => {
    if (!adminPass) return;
    setLoading(true);
    try {
      const res = await apiCall<AdminData>("/api/admin/licenses");
      setData(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load licenses";
      if (msg.toLowerCase().includes("password") || msg.includes("401")) {
        sessionStorage.removeItem(ADMIN_SESSION_KEY);
        setAdminPass("");
        setAuthErr("Session expired — enter admin password.");
      } else {
        notify(msg);
      }
    } finally {
      setLoading(false);
    }
  }, [adminPass, apiCall, notify]);

  useEffect(() => {
    if (adminPass) void loadData();
  }, [adminPass, loadData]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!passInput.trim()) return;
    setAuthLoading(true);
    setAuthErr(null);
    try {
      await apiCall("/api/admin/auth", {
        method: "POST",
        body: JSON.stringify({ password: passInput.trim() }),
      }, passInput.trim());
      sessionStorage.setItem(ADMIN_SESSION_KEY, passInput.trim());
      setAdminPass(passInput.trim());
      setPassInput("");
    } catch (err) {
      setAuthErr(err instanceof Error ? err.message : "Invalid admin password");
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await apiCall<{ ok: boolean; license: LicenseRecord }>(
        "/api/admin/licenses/create",
        {
          method: "POST",
          body: JSON.stringify({
            holderName: holderName.trim() || "Member",
            discord: discord.trim(),
            note: note.trim(),
            days,
            modules: modules.length ? modules : ["district"],
            prebindMachineId: prebindHwid.trim(),
            quotaTotal: Number(quotaTotal) || 0,
            maxEntries: Number(maxEntries) || 0,
          }),
        },
      );
      setCreatedKey(res.license.key);
      setHolderName("");
      setDiscord("");
      setNote("");
      setPrebindHwid("");
      notify(`Created key ${res.license.key}`);
      await loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Create failed");
    }
  }

  async function doAction(
    key: string,
    action: string,
    extra: Record<string, unknown> = {},
  ) {
    try {
      await apiCall("/api/admin/licenses/action", {
        method: "POST",
        body: JSON.stringify({ key, action, ...extra }),
      });
      notify(`Updated ${key}`);
      await loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Action failed");
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.licenses ?? []).filter((l) => {
      const st = statusOf(l);
      if (filter !== "all" && st !== filter) return false;
      if (!q) return true;
      return [l.key, l.holderName, l.discord, l.machineId, l.deviceHost, l.note]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [data, filter, search]);

  if (!adminPass) {
    return (
      <div className="gate-wrap">
        <form className="gate-card" onSubmit={(e) => void handleLogin(e)}>
          <img src={apexLogo} alt="Apex AIO" className="gate-logo" />
          <div className="eyebrow" style={{ marginBottom: 0 }}>
            apexaio.in · Admin Console
          </div>
          <h1>License Admin Login</h1>
          <p>
            Manage machine-ID bound keys, set ticket &amp; queue limits, reset HWIDs, and revoke
            access.
          </p>
          <input
            type="password"
            placeholder="Admin password"
            value={passInput}
            onChange={(e) => setPassInput(e.target.value)}
            autoFocus
          />
          {authErr && <div className="gate-err">{authErr}</div>}
          <button type="submit" className="btn btn-primary btn-lg" disabled={authLoading}>
            {authLoading ? "Verifying…" : "Open Admin Panel →"}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onBack}>
            ← Back to apexaio.in
          </button>
        </form>
      </div>
    );
  }

  const stats = data?.stats ?? { total: 0, active: 0, unbound: 0, revoked: 0, expired: 0, blocked: 0 };

  return (
    <div style={{ minHeight: "100vh", paddingBottom: 60 }}>
      <header className="nav-wrap">
        <div className="container nav">
          <div className="brand">
            <img src={apexLogo} alt="Apex AIO" />
            <span>Apex AIO Admin</span>
            <span className="brand-tag">Railway Live</span>
          </div>
          <div className="nav-actions">
            <button type="button" className="btn btn-ghost" onClick={onBack}>
              ← Site
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => void loadData()}>
              {loading ? "Syncing…" : "↻ Refresh"}
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                sessionStorage.removeItem(ADMIN_SESSION_KEY);
                setAdminPass("");
              }}
            >
              Lock
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setCreatedKey(null);
                setCreateOpen(true);
              }}
            >
              + New License Key
            </button>
          </div>
        </div>
      </header>

      <div className="container" style={{ paddingTop: 28 }}>
        {/* KPIs */}
        <div className="stats-grid" style={{ margin: "0 0 22px" }}>
          <div className="stat-card" style={{ borderTop: "2px solid var(--apex-bright)" }}>
            <div className="stat-lbl">Total Keys</div>
            <div className="stat-val">{stats.total}</div>
            <div className="stat-lbl" style={{ fontFamily: "var(--mono)", fontSize: 11.5 }}>
              {stats.expired} expired · {stats.revoked} revoked
            </div>
          </div>
          <div className="stat-card" style={{ borderTop: "2px solid #22c55e" }}>
            <div className="stat-lbl">Active Bound Devices</div>
            <div className="stat-val">{stats.active}</div>
            <div className="stat-lbl" style={{ fontFamily: "var(--mono)", fontSize: 11.5 }}>
              Locked to 1 Machine ID
            </div>
          </div>
          <div className="stat-card" style={{ borderTop: "2px solid #60a5fa" }}>
            <div className="stat-lbl">Unbound / Ready</div>
            <div className="stat-val">{stats.unbound}</div>
            <div className="stat-lbl" style={{ fontFamily: "var(--mono)", fontSize: 11.5 }}>
              Binds on first run
            </div>
          </div>
          <div className="stat-card" style={{ borderTop: "2px solid #ef4444" }}>
            <div className="stat-lbl">Foreign Device Blocks</div>
            <div className="stat-val">{stats.blocked}</div>
            <div className="stat-lbl" style={{ fontFamily: "var(--mono)", fontSize: 11.5 }}>
              Unauthorized HWID attempts
            </div>
          </div>
        </div>

        {/* Keys Table */}
        <div className="mockup-inner" style={{ marginBottom: 22 }}>
          <div
            style={{
              padding: "14px 18px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              flexWrap: "wrap",
              borderBottom: "1px solid var(--border)",
            }}
          >
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {(["all", "active", "unbound", "revoked", "expired"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  className={filter === f ? "btn btn-primary" : "btn btn-ghost"}
                  style={{ height: 30, padding: "0 11px", fontSize: 12 }}
                  onClick={() => setFilter(f)}
                >
                  {f.charAt(0).toUpperCase() + f.slice(1)}
                </button>
              ))}
            </div>
            <input
              type="text"
              placeholder="Search key, holder, Discord, HWID…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{
                height: 34,
                width: 260,
                padding: "0 12px",
                borderRadius: 9,
                background: "var(--bg-surface)",
                border: "1px solid var(--border-strong)",
                color: "var(--text)",
                fontSize: 13,
              }}
            />
          </div>

          <div style={{ overflowX: "auto" }}>
            <table className="mockup-table">
              <thead>
                <tr>
                  <th>License Key</th>
                  <th>Holder</th>
                  <th>Limits (ATC / Queue)</th>
                  <th>Bound Machine ID</th>
                  <th>Expiry</th>
                  <th>Status</th>
                  <th style={{ textAlign: "right" }}>Controls</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: "center", padding: 34 }}>
                      No keys yet — click <strong>+ New License Key</strong> to issue one for your
                      friend.
                    </td>
                  </tr>
                ) : (
                  filtered.map((l) => {
                    const st = statusOf(l);
                    const tone =
                      st === "active"
                        ? "pill-green"
                        : st === "unbound"
                          ? "pill-blue"
                          : st === "revoked"
                            ? "pill-ember"
                            : "pill-soon";
                    const qLabel =
                      l.quotaTotal && l.quotaTotal > 0
                        ? `${l.quotaTotal} / event`
                        : "∞ / event";
                    const evCount = l.eventUsage ? Object.keys(l.eventUsage).length : 0;
                    const eLabel =
                      l.maxEntries && l.maxEntries > 0
                        ? `${l.maxEntries} max entries${evCount ? ` · ${evCount} ev` : ""}`
                        : `∞ entries${evCount ? ` · ${evCount} ev` : ""}`;
                    return (
                      <tr key={l.key}>
                        <td className="mono strong">
                          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                            <span>{l.key}</span>
                            <button
                              type="button"
                              className="btn btn-ghost"
                              style={{ height: 24, padding: "0 7px", fontSize: 11 }}
                              onClick={() => {
                                void navigator.clipboard.writeText(l.key);
                                notify(`Copied ${l.key}`);
                              }}
                            >
                              Copy
                            </button>
                          </div>
                          <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 3 }}>
                            {(l.modules ?? []).join(" · ")}
                          </div>
                        </td>
                        <td>
                          <div style={{ color: "var(--text)", fontWeight: 600 }}>
                            {l.holderName}
                          </div>
                          <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                            {l.discord || l.note || "—"}
                          </div>
                        </td>
                        <td className="mono" style={{ fontSize: 12 }}>
                          <div style={{ color: "var(--text)" }}>{qLabel}</div>
                          <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{eLabel}</div>
                          {l.eventUsage && Object.keys(l.eventUsage).length > 0 && (
                            <div style={{ marginTop: 4, display: "flex", flexDirection: "column", gap: 2 }}>
                              {Object.entries(l.eventUsage).map(([ev, cnt]) => (
                                <div key={ev} style={{ fontSize: 10.5, color: "var(--apex-gold)" }} title={ev}>
                                  {ev.length > 22 ? `${ev.slice(0, 22)}…` : ev}: {cnt}/{l.quotaTotal && l.quotaTotal > 0 ? l.quotaTotal : "∞"}
                                </div>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="mono" style={{ fontSize: 12 }}>
                          <div
                            style={{ color: l.machineId ? "var(--apex-gold)" : "var(--text-muted)" }}
                            title={l.machineId || "Binds on first run"}
                          >
                            {shortId(l.machineId)}
                          </div>
                          <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                            {l.deviceHost || "Binds on 1st run"} · resets: {l.resetsUsed}
                          </div>
                        </td>
                        <td className="mono" style={{ fontSize: 12 }}>
                          <div>{daysLeft(l.expiresAt)}</div>
                          <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                            {new Date(l.expiresAt).toLocaleDateString()}
                          </div>
                        </td>
                        <td>
                          <span className={`pill ${tone}`}>
                            {st === "active" ? "Bound" : st}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: "flex", gap: 5, justifyContent: "flex-end", flexWrap: "wrap" }}>
                            <button
                              type="button"
                              className="btn btn-ghost"
                              style={{ height: 26, padding: "0 8px", fontSize: 11.5 }}
                              onClick={() => {
                                setLimitsTarget(l);
                                setEditQuota(l.quotaTotal ?? 0);
                                setEditMaxEntries(l.maxEntries ?? 0);
                                setResetUsed(false);
                              }}
                            >
                              Limits
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost"
                              style={{ height: 26, padding: "0 8px", fontSize: 11.5 }}
                              onClick={() => {
                                setHwidTarget(l);
                                setEditHwid(l.machineId || "");
                              }}
                            >
                              HWID
                            </button>
                            {l.machineId && (
                              <button
                                type="button"
                                className="btn btn-ghost"
                                style={{ height: 26, padding: "0 8px", fontSize: 11.5 }}
                                onClick={() => void doAction(l.key, "reset_hwid")}
                              >
                                Reset
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn-ghost"
                              style={{ height: 26, padding: "0 8px", fontSize: 11.5 }}
                              onClick={() => void doAction(l.key, "extend", { days: 30 })}
                            >
                              +30d
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost"
                              style={{
                                height: 26,
                                padding: "0 8px",
                                fontSize: 11.5,
                                color: l.revoked ? "#4ade80" : "#f87171",
                              }}
                              onClick={() => void doAction(l.key, "toggle_revoke")}
                            >
                              {l.revoked ? "Restore" : "Revoke"}
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost"
                              style={{ height: 26, padding: "0 7px", fontSize: 11.5, color: "#f87171" }}
                              onClick={() => {
                                if (confirm(`Delete ${l.key}?`)) void doAction(l.key, "delete");
                              }}
                            >
                              ✕
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Security Audit */}
        <div className="mockup-inner" style={{ padding: 18 }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
            <strong>Live Security &amp; Activation Audit Feed</strong>
            <span style={{ fontFamily: "var(--mono)", fontSize: 12, color: "var(--text-muted)" }}>
              {(data?.audit ?? []).length} events
            </span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 240, overflowY: "auto", fontFamily: "var(--mono)", fontSize: 12 }}>
            {(data?.audit ?? []).slice(0, 35).map((ev) => {
              const bad = ev.action.startsWith("blocked") || ev.action === "revoked";
              return (
                <div
                  key={ev.id}
                  style={{
                    display: "flex",
                    gap: 10,
                    padding: "7px 10px",
                    borderRadius: 8,
                    background: bad ? "rgba(239,68,68,0.09)" : "rgba(255,255,255,0.025)",
                    border: `1px solid ${bad ? "rgba(239,68,68,0.28)" : "var(--border)"}`,
                  }}
                >
                  <span style={{ color: "var(--text-muted)" }}>
                    {new Date(ev.timestamp).toLocaleTimeString()}
                  </span>
                  <span style={{ fontWeight: 700, minWidth: 96, color: bad ? "#f87171" : "var(--apex-gold)" }}>
                    {ev.action.toUpperCase()}
                  </span>
                  <strong style={{ color: "var(--text)" }}>{ev.key}</strong>
                  <span style={{ color: "var(--text-dim)" }}>{ev.detail}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Create Key Modal */}
      {createOpen && (
        <div className="modal-backdrop" onClick={() => setCreateOpen(false)}>
          <div className="modal" style={{ maxWidth: 490 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h3>Issue Machine-Bound Key</h3>
              <button type="button" className="btn btn-ghost" style={{ height: 30, padding: "0 10px" }} onClick={() => setCreateOpen(false)}>
                ✕
              </button>
            </div>
            {createdKey ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <p style={{ color: "#4ade80", fontSize: 13.5 }}>
                  Key ready! Share it with your friend — it locks to their PC on first run.
                </p>
                <div
                  style={{
                    padding: 16,
                    textAlign: "center",
                    fontFamily: "var(--mono)",
                    fontSize: 20,
                    fontWeight: 800,
                    color: "var(--apex-gold)",
                    background: "var(--bg-surface)",
                    border: "1px solid rgba(255,107,26,0.4)",
                    borderRadius: 12,
                  }}
                >
                  {createdKey}
                </div>
                <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      void navigator.clipboard.writeText(createdKey);
                      notify("Copied key!");
                    }}
                  >
                    Copy Key
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={() => setCreateOpen(false)}>
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={(e) => void handleCreate(e)} style={{ display: "flex", flexDirection: "column", gap: 11 }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  <input placeholder="Holder name (e.g. Rohan)" value={holderName} onChange={(e) => setHolderName(e.target.value)} required />
                  <input placeholder="Discord (optional)" value={discord} onChange={(e) => setDiscord(e.target.value)} />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  <div>
                    <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginBottom: 4 }}>Ticket/ATC Limit per Event (0 = ∞)</div>
                    <input type="number" min={0} value={quotaTotal} onChange={(e) => setQuotaTotal(Number(e.target.value))} />
                  </div>
                  <div>
                    <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginBottom: 4 }}>Max Queue Entries (0 = ∞)</div>
                    <input type="number" min={0} value={maxEntries} onChange={(e) => setMaxEntries(Number(e.target.value))} />
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginBottom: 5 }}>Duration</div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {DURATIONS.map((d) => (
                      <button
                        key={d.days}
                        type="button"
                        className={days === d.days ? "btn btn-primary" : "btn btn-ghost"}
                        style={{ height: 30, padding: "0 10px", fontSize: 12 }}
                        onClick={() => setDays(d.days)}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginBottom: 5 }}>Modules</div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {MODULES.map((m) => {
                      const on = modules.includes(m.id);
                      return (
                        <button
                          key={m.id}
                          type="button"
                          className={on ? "btn btn-primary" : "btn btn-ghost"}
                          style={{ height: 28, padding: "0 10px", fontSize: 11.5 }}
                          onClick={() =>
                            setModules((prev) =>
                              prev.includes(m.id) ? prev.filter((x) => x !== m.id) : [...prev, m.id],
                            )
                          }
                        >
                          {m.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <input
                  placeholder="Pre-bind Machine ID (optional — blank = bind on 1st use)"
                  value={prebindHwid}
                  onChange={(e) => setPrebindHwid(e.target.value)}
                  style={{ fontFamily: "var(--mono)", fontSize: 12 }}
                />
                <input placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
                <button type="submit" className="btn btn-primary">
                  Generate Key
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Set Limits Modal */}
      {limitsTarget && (
        <div className="modal-backdrop" onClick={() => setLimitsTarget(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h3>Set Limits · {limitsTarget.key}</h3>
              <button type="button" className="btn btn-ghost" style={{ height: 30, padding: "0 10px" }} onClick={() => setLimitsTarget(null)}>
                ✕
              </button>
            </div>
            <div>
              <div style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 4 }}>
                Ticket / ATC Limit per Event (0 = ∞, also caps max account logins)
              </div>
              <input type="number" min={0} value={editQuota} onChange={(e) => setEditQuota(Number(e.target.value))} />
            </div>
            <div>
              <div style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 4 }}>Max Queue Entries (0 = unlimited)</div>
              <input type="number" min={0} value={editMaxEntries} onChange={(e) => setEditMaxEntries(Number(e.target.value))} />
            </div>
            {limitsTarget.eventUsage && Object.keys(limitsTarget.eventUsage).length > 0 && (
              <div style={{ fontSize: 11.5, fontFamily: "var(--mono)", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 10, padding: "8px 10px", display: "flex", flexDirection: "column", gap: 3 }}>
                <div style={{ color: "var(--text-muted)", marginBottom: 2 }}>Live per-event usage:</div>
                {Object.entries(limitsTarget.eventUsage).map(([ev, cnt]) => (
                  <div key={ev} style={{ color: "var(--apex-gold)" }}>
                    {ev}: {cnt}/{limitsTarget.quotaTotal && limitsTarget.quotaTotal > 0 ? limitsTarget.quotaTotal : "∞"}
                  </div>
                ))}
              </div>
            )}
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--text-dim)" }}>
              <input type="checkbox" style={{ width: 16, height: 16 }} checked={resetUsed} onChange={(e) => setResetUsed(e.target.checked)} />
              Reset all per-event usage counts to 0 (lifetime total: {limitsTarget.quotaUsed ?? 0})
            </label>
            <button
              type="button"
              className="btn btn-primary"
              onClick={async () => {
                await doAction(limitsTarget.key, "set_limits", {
                  quotaTotal: editQuota,
                  maxEntries: editMaxEntries,
                  resetUsed,
                });
                setLimitsTarget(null);
              }}
            >
              Save Limits
            </button>
          </div>
        </div>
      )}

      {/* Change / Bind HWID Modal */}
      {hwidTarget && (
        <div className="modal-backdrop" onClick={() => setHwidTarget(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h3>Change Machine ID · {hwidTarget.key}</h3>
              <button type="button" className="btn btn-ghost" style={{ height: 30, padding: "0 10px" }} onClick={() => setHwidTarget(null)}>
                ✕
              </button>
            </div>
            <p style={{ fontSize: 13, color: "var(--text-dim)" }}>
              Paste a new 64-char Machine ID to lock this key directly, or clear it to unbind.
            </p>
            <input
              placeholder="Machine ID (leave empty to unbind)"
              value={editHwid}
              onChange={(e) => setEditHwid(e.target.value)}
              style={{ fontFamily: "var(--mono)", fontSize: 12 }}
            />
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={async () => {
                  await doAction(hwidTarget.key, "reset_hwid");
                  setHwidTarget(null);
                }}
              >
                Unbind HWID
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={async () => {
                  if (!editHwid.trim()) {
                    await doAction(hwidTarget.key, "reset_hwid");
                  } else {
                    await doAction(hwidTarget.key, "bind_hwid", { machineId: editHwid.trim() });
                  }
                  setHwidTarget(null);
                }}
              >
                Save Machine ID
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          style={{
            position: "fixed",
            bottom: 22,
            right: 22,
            background: "var(--bg-elevated)",
            border: "1px solid rgba(255,107,26,0.45)",
            padding: "10px 16px",
            borderRadius: 10,
            fontSize: 13,
            fontWeight: 600,
            zIndex: 80,
          }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}
