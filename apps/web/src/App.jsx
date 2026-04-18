import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  BarChart3,
  ChevronRight,
  Home,
  LockKeyhole,
  LogOut,
  Radio,
  ShieldCheck,
  UserPlus,
  Users,
  Vote
} from "lucide-react";
import { io } from "socket.io-client";

const API_BASE = "http://localhost:4000/api";
const socket = io("http://localhost:4000", { autoConnect: true });
const SESSION_STORAGE_KEY = "election-officer-session-token";

function groupByConstituency(results) {
  return results.reduce((acc, item) => {
    if (!acc[item.constituency_id]) {
      acc[item.constituency_id] = {
        constituencyId: item.constituency_id,
        constituencyName: item.constituency_name,
        constituencyTotalVotes: Number(item.constituency_total_votes || 0),
        constituencyCountedVotes: Number(item.constituency_counted_votes || 0),
        constituencyRemainingVotes: Number(item.constituency_remaining_votes || 0),
        candidates: []
      };
    }

    acc[item.constituency_id].candidates.push(item);
    return acc;
  }, {});
}

function LiveStatus({ connected }) {
  return (
    <div className="inline-flex w-full items-center justify-center gap-3 rounded-full border border-white/10 bg-slate-950/40 px-4 py-2 text-sm text-ink sm:w-auto sm:justify-start">
      <span
        className={`h-3 w-3 rounded-full ${connected ? "bg-accent animate-pulse" : "bg-red-400"}`}
      />
      <span>{connected ? "Live updates connected" : "Connecting to live feed"}</span>
    </div>
  );
}

function Sidebar({ activeView, setActiveView, officerSession }) {
  const items = [
    {
      id: "home",
      label: "Home",
      description: "View live poll results",
      icon: Home
    },
    {
      id: "officer",
      label: officerSession ? "Officer Panel" : "Officer Access",
      description: officerSession ? "Update constituency votes" : "Login or signup",
      icon: ShieldCheck
    }
  ];

  return (
    <aside className="rounded-[2rem] border border-white/10 bg-panel/80 p-5 shadow-glow">
      <div className="mb-8">
        <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-slate-950/35 px-4 py-2 text-[11px] uppercase tracking-[0.35em] text-highlight sm:text-sm">
          <Radio size={14} />
          Election Hub
        </p>
        <h1 className="font-display text-4xl leading-none">Command Center</h1>
        <p className="mt-3 text-sm leading-6 text-slate-300">
          Separate spaces for the public dashboard and protected officer workflow.
        </p>
      </div>

      <nav className="space-y-3">
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveView(item.id)}
              className={`w-full rounded-[1.6rem] border px-4 py-4 text-left transition ${
                active
                  ? "border-accent/40 bg-accent/10"
                  : "border-white/10 bg-white/5 hover:bg-white/10"
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`rounded-2xl border p-3 ${
                    active
                      ? "border-accent/30 bg-accent/15 text-accent"
                      : "border-white/10 bg-slate-950/35 text-ink"
                  }`}
                >
                  <Icon size={18} />
                </div>
                <div className="min-w-0">
                  <p className="text-base font-semibold text-ink">{item.label}</p>
                  <p className="mt-1 text-sm text-muted">{item.description}</p>
                </div>
              </div>
            </button>
          );
        })}
      </nav>
    </aside>
  );
}

function StatCard({ icon: Icon, label, value, detail }) {
  return (
    <div className="rounded-[1.75rem] border border-white/10 bg-slate-950/35 p-5 shadow-glow">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted">{label}</p>
        <Icon size={18} className="text-highlight" />
      </div>
      <p className="mt-3 text-3xl font-semibold text-ink">{value}</p>
      <p className="mt-2 text-sm text-muted">{detail}</p>
    </div>
  );
}

function HeroCards({ connected, stats }) {
  return (
    <section className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.6fr)]">
      <div className="rounded-[2rem] border border-white/10 bg-white/5 p-5 shadow-glow sm:p-7">
        <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-slate-950/35 px-4 py-2 text-[11px] uppercase tracking-[0.35em] text-highlight sm:text-sm">
          <Radio size={14} />
          National Election Control Room
        </p>
        <h2 className="max-w-4xl font-display text-4xl leading-[0.95] sm:text-5xl lg:text-6xl">
          Live Results, streamed from constituency officers in real time.
        </h2>
        <p className="mt-5 max-w-3xl text-sm leading-6 text-slate-300 sm:text-base">
           See the result of voting
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
        <StatCard
          icon={Users}
          label="Connected viewers"
          value={stats.connectedViewers.toLocaleString()}
          detail={`${stats.totalConstituencies} constituencies live`}
        />
        <StatCard
          icon={Vote}
          label="Votes counted"
          value={stats.totalCountedVotes.toLocaleString()}
          detail={`${stats.turnoutPercentage}% of ${stats.totalPossibleVotes.toLocaleString()} total allowed votes`}
        />
        <div className="rounded-[1.75rem] border border-white/10 bg-slate-950/35 p-5 shadow-glow">
          <p className="text-sm text-muted">Live status</p>
          <div className="mt-3">
            <LiveStatus connected={connected} />
          </div>
        </div>
      </div>
    </section>
  );
}

function ActivityTicker({ activity }) {
  const entries = activity.length
    ? activity
    : [{ message: "Awaiting the next verified constituency update." }];
  const tickerEntries = [...entries, ...entries];

  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/5">
      <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3 text-sm text-muted">
        <Activity size={16} />
        <span>Latest Activity</span>
      </div>
      <div className="overflow-hidden whitespace-nowrap px-4 py-3">
        <div className="ticker-track inline-flex min-w-max items-center gap-8">
          {tickerEntries.map((item, index) => (
            <span
              key={`${item.createdAt || item.created_at || item.message}-${index}`}
              className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-slate-950/35 px-4 py-2 text-sm text-ink"
            >
              <span className="h-2 w-2 rounded-full bg-accent" />
              {item.message ||
                `${item.officer_name} just updated ${item.constituency_name}`}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function ViewerDashboard({ data, activity, connected, stats }) {
  const grouped = useMemo(() => Object.values(groupByConstituency(data)), [data]);

  return (
    <section className="space-y-5">
      <HeroCards connected={connected} stats={stats} />

      <div className="space-y-2">
        <p className="text-xs uppercase tracking-[0.35em] text-highlight sm:text-sm">
          Home
        </p>
        <h2 className="font-display text-3xl leading-none sm:text-4xl">
          Live Constituency Results
        </h2>
      </div>

      <ActivityTicker activity={activity} />

      <div className="rounded-[2rem] border border-white/10 bg-panel/80 shadow-glow">
        <div className="grid gap-4 p-4 sm:p-6 lg:grid-cols-2 2xl:grid-cols-3">
          {grouped.map((constituency) => {
            const sortedCandidates = [...constituency.candidates].sort(
              (a, b) => Number(b.vote_count) - Number(a.vote_count)
            );

            return (
              <article
                key={constituency.constituencyId}
                className="rounded-[1.6rem] border border-white/10 bg-white/5 p-5"
              >
                <div className="mb-5 flex items-center justify-between gap-4">
                  <div>
                    <h3 className="text-xl font-semibold text-ink">
                      {constituency.constituencyName}
                    </h3>
                    <p className="mt-1 text-xs uppercase tracking-[0.22em] text-muted">
                      {constituency.constituencyCountedVotes.toLocaleString()} counted /{" "}
                      {constituency.constituencyTotalVotes.toLocaleString()} total
                    </p>
                  </div>
                  <div className="rounded-full border border-white/10 bg-slate-950/35 p-2 text-highlight">
                    <BarChart3 size={18} />
                  </div>
                </div>

                <div className="mb-5 rounded-2xl border border-white/10 bg-slate-950/35 px-4 py-3">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-muted">Remaining votes</span>
                    <span className="font-semibold text-ink">
                      {constituency.constituencyRemainingVotes.toLocaleString()}
                    </span>
                  </div>
                </div>

                <div className="space-y-5">
                  {sortedCandidates.map((candidate, index) => {
                    const totalVotes = Number(candidate.constituency_total_votes || 0);
                    const voteCount = Number(candidate.vote_count || 0);
                    const widthPercent = totalVotes
                      ? Math.min((voteCount / totalVotes) * 100, 100)
                      : 0;

                    return (
                      <div key={candidate.candidate_id} className="space-y-2">
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-ink">
                              {candidate.party_name}
                            </p>
                            <p className="truncate text-xs text-muted">
                              {candidate.candidate_name}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-lg font-semibold text-ink">
                              {voteCount.toLocaleString()}
                            </p>
                            <p className="text-[11px] uppercase tracking-[0.2em] text-muted">
                              {candidate.vote_share}% / #{index + 1}
                            </p>
                          </div>
                        </div>
                        <div className="h-3 rounded-full bg-white/10">
                          <div
                            className="h-3 rounded-full bg-gradient-to-r from-highlight via-amber-400 to-accent transition-all duration-700"
                            style={{
                              width: `${widthPercent}%`
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function OfficerAuthCard({
  constituencies,
  authMode,
  setAuthMode,
  authForm,
  setAuthForm,
  onSubmit,
  authError
}) {
  return (
    <section className="rounded-[2rem] border border-white/10 bg-panel/80 p-5 shadow-glow sm:p-6">
      <div className="mb-6 flex items-start gap-4">
        <div className="rounded-2xl border border-white/10 bg-slate-950/35 p-3 text-accent">
          {authMode === "login" ? <LockKeyhole size={20} /> : <UserPlus size={20} />}
        </div>
        <div className="min-w-0">
          <p className="text-xs uppercase tracking-[0.35em] text-highlight sm:text-sm">
            Officer Access
          </p>
          <h2 className="mt-2 font-display text-3xl leading-none">
            {authMode === "login" ? "Officer Login" : "Officer Signup"}
          </h2>
          <p className="mt-3 text-sm text-slate-300">
            Authenticate separately here before entering the protected update console.
          </p>
        </div>
      </div>

      <div className="mb-5 grid grid-cols-2 rounded-full border border-white/10 bg-white/5 p-1 text-sm">
        <button
          type="button"
          className={`rounded-full px-4 py-2.5 ${authMode === "login" ? "bg-accent font-semibold text-slate-900" : "text-ink"}`}
          onClick={() => setAuthMode("login")}
        >
          Login
        </button>
        <button
          type="button"
          className={`rounded-full px-4 py-2.5 ${authMode === "signup" ? "bg-accent font-semibold text-slate-900" : "text-ink"}`}
          onClick={() => setAuthMode("signup")}
        >
          Signup
        </button>
      </div>

      <form className="space-y-4" onSubmit={onSubmit}>
        {authMode === "signup" ? (
          <>
            <input
              className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-ink outline-none placeholder:text-slate-400"
              placeholder="Officer name"
              value={authForm.officerName}
              onChange={(event) =>
                setAuthForm((current) => ({ ...current, officerName: event.target.value }))
              }
            />
            <select
              className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-ink outline-none"
              value={authForm.constituencyId}
              onChange={(event) =>
                setAuthForm((current) => ({ ...current, constituencyId: event.target.value }))
              }
            >
              <option value="">Assigned constituency</option>
              {constituencies.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </>
        ) : null}

        <input
          className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-ink outline-none placeholder:text-slate-400"
          placeholder="Email address"
          type="email"
          value={authForm.email}
          onChange={(event) =>
            setAuthForm((current) => ({ ...current, email: event.target.value }))
          }
        />
        <input
          className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-ink outline-none placeholder:text-slate-400"
          placeholder="Password"
          type="password"
          value={authForm.password}
          onChange={(event) =>
            setAuthForm((current) => ({ ...current, password: event.target.value }))
          }
        />

        {authError ? (
          <p className="rounded-2xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-200">
            {authError}
          </p>
        ) : null}

        <button
          type="submit"
          className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 py-3.5 font-semibold text-slate-900 transition hover:brightness-110"
        >
          {authMode === "login" ? "Login as Officer" : "Create Officer Account"}
          <ChevronRight size={16} />
        </button>
      </form>
    </section>
  );
}

function OfficerPanel({
  officerSession,
  data,
  onVoteSubmitted,
  onLogout,
  authToken,
  message
}) {
  const [form, setForm] = useState({
    candidateId: "",
    votes: ""
  });

  const selectedCandidates = data.filter(
    (item) => String(item.constituency_id) === String(officerSession.constituencyId)
  );
  const constituencySummary = selectedCandidates[0];

  async function handleSubmit(event) {
    event.preventDefault();

    const response = await fetch(`${API_BASE}/votes/update`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`
      },
      body: JSON.stringify({
        candidateId: Number(form.candidateId),
        votes: Number(form.votes)
      })
    });

    const result = await response.json();
    onVoteSubmitted(result, response.ok);

    if (response.ok) {
      setForm({ candidateId: "", votes: "" });
    }
  }

  return (
    <section className="space-y-5">
      <section className="rounded-[2rem] border border-white/10 bg-white/5 p-5 shadow-glow sm:p-7">
        <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-slate-950/35 px-4 py-2 text-[11px] uppercase tracking-[0.35em] text-highlight sm:text-sm">
          <ShieldCheck size={14} />
          Officer Workspace
        </p>
        <h2 className="font-display text-4xl leading-none sm:text-5xl">
          Protected update lane for constituency officers.
        </h2>
        <p className="mt-4 max-w-3xl text-sm leading-6 text-slate-300 sm:text-base">
          This area is intentionally separate from the public home dashboard so officer
          workflows stay focused and secure.
        </p>
      </section>

      <section className="rounded-[2rem] border border-white/10 bg-panel/80 p-5 shadow-glow sm:p-6">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="rounded-2xl border border-white/10 bg-slate-950/35 p-3 text-accent">
              <ShieldCheck size={20} />
            </div>
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-[0.35em] text-highlight sm:text-sm">
                Authenticated Officer
              </p>
              <h3 className="mt-2 font-display text-3xl leading-none">
                Secure Vote Update Console
              </h3>
              <p className="mt-3 text-sm text-slate-300">
                Signed in as {officerSession.officerName} for constituency #
                {officerSession.constituencyId}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center justify-center gap-2 rounded-full border border-white/10 px-4 py-2.5 text-sm text-ink"
          >
            <LogOut size={16} />
            Logout
          </button>
        </div>

        {constituencySummary ? (
          <div className="mb-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
              <p className="text-xs uppercase tracking-[0.22em] text-muted">Total votes fixed</p>
              <p className="mt-2 text-xl font-semibold text-ink">
                {Number(constituencySummary.constituency_total_votes).toLocaleString()}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
              <p className="text-xs uppercase tracking-[0.22em] text-muted">Counted so far</p>
              <p className="mt-2 text-xl font-semibold text-ink">
                {Number(constituencySummary.constituency_counted_votes).toLocaleString()}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
              <p className="text-xs uppercase tracking-[0.22em] text-muted">Remaining votes</p>
              <p className="mt-2 text-xl font-semibold text-ink">
                {Number(constituencySummary.constituency_remaining_votes).toLocaleString()}
              </p>
            </div>
          </div>
        ) : null}

        <form className="grid gap-4 lg:grid-cols-[1fr_220px_auto]" onSubmit={handleSubmit}>
          <select
            className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-ink outline-none"
            value={form.candidateId}
            onChange={(event) =>
              setForm((current) => ({ ...current, candidateId: event.target.value }))
            }
          >
            <option value="">Select candidate</option>
            {selectedCandidates.map((candidate) => (
              <option key={candidate.candidate_id} value={candidate.candidate_id}>
                {candidate.candidate_name} - {candidate.party_name}
              </option>
            ))}
          </select>

          <input
            className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-ink outline-none placeholder:text-slate-400"
            placeholder="Votes to add"
            type="number"
            min="1"
            value={form.votes}
            onChange={(event) =>
              setForm((current) => ({ ...current, votes: event.target.value }))
            }
          />

          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-accent px-5 py-3.5 font-semibold text-slate-900 transition hover:brightness-110"
          >
            Publish Update
            <ChevronRight size={16} />
          </button>
        </form>

        {message ? (
          <div className="mt-4 rounded-2xl border border-accent/30 bg-accent/10 px-4 py-3 text-sm text-accent">
            {message}
          </div>
        ) : null}
      </section>
    </section>
  );
}

export default function App() {
  const [activeView, setActiveView] = useState("home");
  const [constituencies, setConstituencies] = useState([]);
  const [results, setResults] = useState([]);
  const [activity, setActivity] = useState([]);
  const [connected, setConnected] = useState(false);
  const [message, setMessage] = useState("");
  const [stats, setStats] = useState({
    connectedViewers: 0,
    totalConstituencies: 0,
    totalCountedVotes: 0,
    totalPossibleVotes: 0,
    turnoutPercentage: 0
  });
  const [authMode, setAuthMode] = useState("login");
  const [authError, setAuthError] = useState("");
  const [authToken, setAuthToken] = useState(() => localStorage.getItem(SESSION_STORAGE_KEY) || "");
  const [officerSession, setOfficerSession] = useState(null);
  const [authForm, setAuthForm] = useState({
    officerName: "",
    constituencyId: "",
    email: "",
    password: ""
  });

  useEffect(() => {
    async function loadInitialData() {
      const [constituenciesResponse, dashboardResponse] = await Promise.all([
        fetch(`${API_BASE}/constituencies`),
        fetch(`${API_BASE}/dashboard`)
      ]);

      const constituencyData = await constituenciesResponse.json();
      const dashboardData = await dashboardResponse.json();

      setConstituencies(constituencyData);
      setResults(dashboardData.results);
      setActivity(
        dashboardData.activity.map((item) => ({
          ...item,
          message: `${item.officer_name} just updated ${item.constituency_name}`
        }))
      );
      setStats(dashboardData.stats);
    }

    loadInitialData();

    socket.on("connect", () => setConnected(true));
    socket.on("disconnect", () => setConnected(false));
    socket.on("presence:update", (event) => {
      setStats((current) => ({
        ...current,
        connectedViewers: Number(event.connectedViewers || 0)
      }));
    });
    socket.on("results:update", (event) => {
      setResults((current) =>
        current.map((item) =>
          item.candidate_id === event.candidateId &&
          item.constituency_id === event.constituencyId
            ? {
                ...item,
                vote_count: event.totalVotes,
                last_updated: event.lastUpdated,
                constituency_total_votes: event.constituencyTotalVotes,
                constituency_counted_votes: event.constituencyCountedVotes,
                constituency_remaining_votes: event.constituencyRemainingVotes,
                vote_share: event.constituencyTotalVotes
                  ? Number(
                      ((Number(event.totalVotes) / Number(event.constituencyTotalVotes)) * 100).toFixed(2)
                    )
                  : 0
              }
            : item.candidate_id !== event.candidateId &&
                item.constituency_id === event.constituencyId
              ? {
                  ...item,
                  constituency_total_votes: event.constituencyTotalVotes,
                  constituency_counted_votes: event.constituencyCountedVotes,
                  constituency_remaining_votes: event.constituencyRemainingVotes
                }
              : item
        )
      );
      setStats((current) => ({
        ...current,
        totalCountedVotes:
          Number(current.totalCountedVotes || 0) + Number(event.activity?.votes || 0),
        turnoutPercentage: current.totalPossibleVotes
          ? Number(
              (
                ((Number(current.totalCountedVotes || 0) + Number(event.activity?.votes || 0)) /
                  Number(current.totalPossibleVotes)) *
                100
              ).toFixed(2)
            )
          : 0
      }));
    });
    socket.on("activity:update", (event) => {
      setActivity((current) => [event, ...current].slice(0, 10));
    });

    return () => {
      socket.off("connect");
      socket.off("disconnect");
      socket.off("presence:update");
      socket.off("results:update");
      socket.off("activity:update");
    };
  }, []);

  useEffect(() => {
    async function loadSession() {
      if (!authToken) {
        setOfficerSession(null);
        return;
      }

      const response = await fetch(`${API_BASE}/officer/session`, {
        headers: {
          Authorization: `Bearer ${authToken}`
        }
      });

      if (!response.ok) {
        localStorage.removeItem(SESSION_STORAGE_KEY);
        setAuthToken("");
        setOfficerSession(null);
        return;
      }

      setOfficerSession(await response.json());
    }

    loadSession();
  }, [authToken]);

  async function handleAuthSubmit(event) {
    event.preventDefault();
    setAuthError("");

    const endpoint = authMode === "login" ? "/officer/login" : "/officer/signup";

    const payload =
      authMode === "login"
        ? {
            email: authForm.email,
            password: authForm.password
          }
        : {
            officerName: authForm.officerName,
            email: authForm.email,
            password: authForm.password,
            constituencyId: Number(authForm.constituencyId)
          };

    const response = await fetch(`${API_BASE}${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    const result = await response.json();

    if (!response.ok) {
      setAuthError(result.message || "Unable to authenticate officer.");
      return;
    }

    localStorage.setItem(SESSION_STORAGE_KEY, result.sessionToken);
    setAuthToken(result.sessionToken);
    setOfficerSession(result.officer);
    setActiveView("officer");
    setMessage(
      authMode === "login"
        ? `Welcome back, ${result.officer.officerName}.`
        : `Officer account created for ${result.officer.officerName}.`
    );
    setAuthForm({
      officerName: "",
      constituencyId: "",
      email: "",
      password: ""
    });
  }

  async function handleLogout() {
    if (authToken) {
      await fetch(`${API_BASE}/officer/logout`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${authToken}`
        }
      });
    }

    localStorage.removeItem(SESSION_STORAGE_KEY);
    setAuthToken("");
    setOfficerSession(null);
    setActiveView("officer");
    setMessage("Officer signed out.");
  }

  return (
    <main className="min-h-screen px-3 py-4 text-ink sm:px-5 sm:py-6 lg:px-8">
      <div className="mx-auto grid max-w-[1600px] gap-6 xl:grid-cols-[300px_minmax(0,1fr)]">
        <Sidebar
          activeView={activeView}
          setActiveView={setActiveView}
          officerSession={officerSession}
        />

        <div className="space-y-6">
          {activeView === "home" ? (
            <ViewerDashboard
              data={results}
              activity={activity}
              connected={connected}
              stats={stats}
            />
          ) : officerSession ? (
            <OfficerPanel
              officerSession={officerSession}
              data={results}
              authToken={authToken}
              onLogout={handleLogout}
              onVoteSubmitted={(result, ok) =>
                setMessage(result.message || (ok ? "Vote update submitted." : "Vote update failed."))
              }
              message={message}
            />
          ) : (
            <OfficerAuthCard
              constituencies={constituencies}
              authMode={authMode}
              setAuthMode={setAuthMode}
              authForm={authForm}
              setAuthForm={setAuthForm}
              onSubmit={handleAuthSubmit}
              authError={authError}
            />
          )}
        </div>
      </div>
    </main>
  );
}
