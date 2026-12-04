"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const STORAGE_KEY = "agentic_timetable_personal_v1";

function slotKey(slot) {
  return `${slot.course}|${slot.day}|${slot.time}|${slot.unitCode || slot.value}`;
}

function formatFileSize(bytes) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function renderFormattedLine(line, lineIdx) {
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return (
    <span key={lineIdx}>
      {parts.map((part, i) => {
        if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
          return <strong key={i}>{part.slice(2, -2)}</strong>;
        }
        if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
          return <code key={i}>{part.slice(1, -1)}</code>;
        }
        return <span key={i}>{part}</span>;
      })}
      {"\n"}
    </span>
  );
}

function FormattedAgentText({ text }) {
  const lines = String(text || "").split("\n");
  return <>{lines.map((line, idx) => renderFormattedLine(line, idx))}</>;
}

function IconCalendar() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}

function IconBook() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    </svg>
  );
}

function IconClock() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}

function IconDoor() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M13 4h3a2 2 0 0 1 2 2v14" />
      <path d="M2 20h20" />
      <path d="M13 4v16" />
      <path d="M6 20V6a2 2 0 0 1 2-2h5" />
      <circle cx="10" cy="12" r="1" />
    </svg>
  );
}

function IconShield() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

function IconUpload() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="17 8 12 3 7 8" />
      <line x1="12" y1="3" x2="12" y2="15" />
    </svg>
  );
}

function IconSpark() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
    </svg>
  );
}

function SlotCard({ slot, saved, onToggleSave }) {
  const modeClass = `mode-${slot.mode || "in-person"}`;
  const badgeClass =
    slot.mode === "online"
      ? "badge-online"
      : slot.mode === "self-paced"
        ? "badge-selfpaced"
        : "badge-inperson";

  return (
    <div className={`slot-card ${modeClass}`}>
      <div className="slot-top">
        <span className="slot-code">{slot.unitCode || slot.course}</span>
        <button
          type="button"
          className={`save-btn ${saved ? "saved" : ""}`}
          onClick={() => onToggleSave(slot)}
          aria-label={saved ? `Remove ${slot.unitCode || slot.value} from My Schedule` : `Save ${slot.unitCode || slot.value} to My Schedule`}
        >
          {saved ? "✓ Saved" : "+ Save"}
        </button>
      </div>
      <div className="slot-title">{slot.unitName || slot.value}</div>
      <div className="slot-meta">
        <span className={`badge ${badgeClass}`}>{slot.venue || slot.mode}</span>
        {slot.lecturer ? <span>{slot.lecturer}</span> : null}
        <span>· {slot.course}</span>
      </div>
    </div>
  );
}

function WeeklyGrid({ slots, savedKeys, onToggleSave, emptyMessage, todayName }) {
  if (!slots.length) {
    return (
      <div className="card empty-state">
        <h3>No classes to display</h3>
        <p className="muted">{emptyMessage}</p>
      </div>
    );
  }

  const activeDays = DAYS.filter(
    (d) => (d !== "Saturday" && d !== "Sunday") || slots.some((s) => s.day === d)
  );
  const times = [...new Set(slots.map((s) => s.time).filter(Boolean))].sort();

  return (
    <div className="grid-scroll">
      <table className="weekly-grid">
        <thead>
          <tr>
            <th>Time</th>
            {activeDays.map((d) => {
              const isToday = todayName && d === todayName;
              return (
                <th key={d} className={isToday ? "is-today" : ""}>
                  {d}
                  {isToday ? <span className="today-pill">Today</span> : null}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {times.map((t) => (
            <tr key={t}>
              <td className="time-col">{t}</td>
              {activeDays.map((d) => {
                const isToday = todayName && d === todayName;
                const cellSlots = slots.filter((s) => s.day === d && s.time === t);
                return (
                  <td key={d} className={isToday ? "is-today-col" : ""}>
                    {cellSlots.map((slot) => (
                      <SlotCard
                        key={slotKey(slot)}
                        slot={slot}
                        saved={savedKeys.has(slotKey(slot))}
                        onToggleSave={onToggleSave}
                      />
                    ))}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SlotsTable({ slots, savedKeys, onToggleSave, emptyMessage }) {
  if (!slots.length) {
    return (
      <div className="card empty-state">
        <h3>No classes to display</h3>
        <p className="muted">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className="grid-scroll">
      <table className="data-table">
        <thead>
          <tr>
            <th>Day</th>
            <th>Time</th>
            <th>Course</th>
            <th>Unit</th>
            <th>Lecturer</th>
            <th>Venue</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {slots.map((s) => {
            const key = slotKey(s);
            const saved = savedKeys.has(key);
            const badgeClass =
              s.mode === "online"
                ? "badge-online"
                : s.mode === "self-paced"
                  ? "badge-selfpaced"
                  : "badge-inperson";
            return (
              <tr key={key}>
                <td><strong>{s.day}</strong></td>
                <td style={{ fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{s.time}</td>
                <td>{s.course}</td>
                <td>
                  <strong>{s.unitCode || ""}</strong> {s.unitName || s.value}
                </td>
                <td>{s.lecturer || "-"}</td>
                <td>
                  <span className={`badge ${badgeClass}`}>{s.venue || s.mode}</span>
                </td>
                <td>
                  <button
                    type="button"
                    className={`save-btn ${saved ? "saved" : ""}`}
                    onClick={() => onToggleSave(s)}
                  >
                    {saved ? "✓ Saved" : "+ Save"}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function TimetableWorkspace({
  initialStats,
  initialCourses,
  initialDefaultCourse,
  initialSlots
}) {
  const [activeTab, setActiveTab] = useState("explorer");
  const [stats, setStats] = useState(initialStats);
  const [courses, setCourses] = useState(initialCourses);
  const [todayName, setTodayName] = useState("");

  // Explorer filters & results
  const [courseFilter, setCourseFilter] = useState(initialDefaultCourse || "");
  const [queryFilter, setQueryFilter] = useState("");
  const [dayFilter, setDayFilter] = useState("");
  const [modeFilter, setModeFilter] = useState("");
  const [viewMode, setViewMode] = useState("grid");
  const [currentSlots, setCurrentSlots] = useState(initialSlots || []);
  const [explorerStatus, setExplorerStatus] = useState(
    `Showing ${(initialSlots || []).length} class${(initialSlots || []).length === 1 ? "" : "es"}${
      initialDefaultCourse ? ` for "${initialDefaultCourse}"` : ""
    }.`
  );

  // Personal schedule
  const [personalSlots, setPersonalSlots] = useState([]);
  const [personalClashData, setPersonalClashData] = useState(null);

  // Free rooms & clashes
  const [freeDay, setFreeDay] = useState("");
  const [freeTime, setFreeTime] = useState("");
  const [freeRooms, setFreeRooms] = useState(null);
  const [freeRoomsLoading, setFreeRoomsLoading] = useState(false);

  const [clashItemsInput, setClashItemsInput] = useState("");
  const [clashResult, setClashResult] = useState(null);
  const [clashLoading, setClashLoading] = useState(false);

  // Agent chat
  const [agentModeBadge, setAgentModeBadge] = useState("Tool-Calling Ready");
  const [chatInput, setChatInput] = useState("");
  const [chatSending, setChatSending] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: "welcome",
      role: "agent",
      text: "Hi! Ask me for your **course timetable**, **lecturer schedule**, **free study rooms**, or **unit clashes** in plain English.",
      steps: [],
      slots: []
    }
  ]);
  const sessionIdRef = useRef(`web-${Math.random().toString(36).slice(2, 10)}`);
  const chatEndRef = useRef(null);

  // Upload modal
  const [uploadOpen, setUploadOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadFeedback, setUploadFeedback] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const weekday = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][
      new Date().getDay()
    ];
    setTodayName(weekday);
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setPersonalSlots(parsed);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(personalSlots));
    } catch {
      // ignore storage errors
    }
  }, [personalSlots]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, chatSending]);

  useEffect(() => {
    if (activeTab !== "personal" || !personalSlots.length) {
      setPersonalClashData(null);
      return;
    }
    let cancelled = false;
    fetch("/api/clashes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: personalSlots })
    })
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) setPersonalClashData(data);
      })
      .catch(() => {
        if (!cancelled) setPersonalClashData(null);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab, personalSlots]);

  const savedKeys = useMemo(() => new Set(personalSlots.map(slotKey)), [personalSlots]);
  const displaySlots = currentSlots.slice(0, 120);
  const allDisplayedSaved =
    displaySlots.length > 0 && displaySlots.every((s) => savedKeys.has(slotKey(s)));

  const popularPrograms = useMemo(() => {
    const counts = new Map();
    for (const c of courses) {
      if (!c.program) continue;
      counts.set(c.program, (counts.get(c.program) || 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([prog]) => prog);
  }, [courses]);

  function toggleSaveSlot(slot) {
    const key = slotKey(slot);
    setPersonalSlots((prev) => {
      const exists = prev.some((s) => slotKey(s) === key);
      return exists ? prev.filter((s) => slotKey(s) !== key) : [...prev, slot];
    });
  }

  function saveAllDisplayed() {
    if (!displaySlots.length) return;
    setPersonalSlots((prev) => {
      const existing = new Set(prev.map(slotKey));
      const additions = displaySlots.filter((s) => !existing.has(slotKey(s)));
      return additions.length ? [...prev, ...additions] : prev;
    });
  }

  async function refreshDatasetMeta() {
    const [nextStats, nextCourses] = await Promise.all([
      fetch("/api/stats").then((r) => r.json()),
      fetch("/api/courses").then((r) => r.json())
    ]);
    setStats(nextStats);
    setCourses(nextCourses);
    const defaultCourse = nextCourses[0]?.course || "";
    setCourseFilter(defaultCourse);
    return defaultCourse;
  }

  async function runSearch(overrides = {}) {
    const course = overrides.course !== undefined ? overrides.course : courseFilter.trim();
    const q = overrides.q !== undefined ? overrides.q : queryFilter.trim();
    const day = overrides.day !== undefined ? overrides.day : dayFilter;
    const mode = overrides.mode !== undefined ? overrides.mode : modeFilter;

    const params = new URLSearchParams();
    if (course) params.set("course", course);
    if (q) params.set("q", q);
    if (day) params.set("day", day);
    if (mode) params.set("mode", mode);

    setExplorerStatus("Searching timetable...");
    try {
      const resp = await fetch(`/api/search?${params.toString()}`);
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Search failed");
      const slots = data.slots || [];
      setCurrentSlots(slots);
      const filtersUsed = [course && `"${course}"`, day, mode, q && `matching "${q}"`]
        .filter(Boolean)
        .join(" · ");
      setExplorerStatus(
        `Showing ${slots.length} class${slots.length === 1 ? "" : "es"}${
          filtersUsed ? ` (${filtersUsed})` : ""
        }.`
      );
    } catch (err) {
      setExplorerStatus(`Search failed: ${err.message}`);
    }
  }

  async function downloadIcs(slots, title) {
    if (!slots.length) {
      alert("No classes available to export.");
      return;
    }
    const resp = await fetch("/api/export/ics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slots, title })
    });
    if (!resp.ok) {
      alert("Failed to export calendar.");
      return;
    }
    const blob = await resp.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "timetable.ics";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function handleFindFreeRooms(overrides = {}) {
    const dayVal = overrides.day !== undefined ? overrides.day : freeDay;
    const timeVal = overrides.time !== undefined ? overrides.time : freeTime;
    if (overrides.day !== undefined) setFreeDay(overrides.day);
    if (overrides.time !== undefined) setFreeTime(overrides.time);

    setFreeRoomsLoading(true);
    try {
      const params = new URLSearchParams();
      if (dayVal) params.set("day", dayVal);
      if (timeVal) params.set("time", timeVal);
      const resp = await fetch(`/api/free-rooms?${params.toString()}`);
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Failed to load free rooms");
      setFreeRooms(data.availability || []);
    } catch (err) {
      setFreeRooms({ error: err.message });
    } finally {
      setFreeRoomsLoading(false);
    }
  }

  async function handleRunClashCheck(mode) {
    setClashLoading(true);
    try {
      if (mode === "system") {
        const resp = await fetch("/api/clashes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode: "system" })
        });
        const data = await resp.json();
        setClashResult({ kind: "system", data });
      } else {
        const items = clashItemsInput
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean);
        if (items.length < 2) {
          setClashResult({
            kind: "error",
            message: "Enter at least two comma-separated units or courses."
          });
          return;
        }
        const resp = await fetch("/api/clashes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items })
        });
        const data = await resp.json();
        setClashResult({ kind: "custom", data });
      }
    } catch (err) {
      setClashResult({ kind: "error", message: err.message });
    } finally {
      setClashLoading(false);
    }
  }

  async function sendAgentMessage(rawMessage) {
    const trimmed = rawMessage.trim();
    if (!trimmed || chatSending) return;

    const userMsg = {
      id: `u-${Date.now()}`,
      role: "user",
      text: trimmed,
      steps: [],
      slots: []
    };
    setMessages((prev) => [...prev, userMsg]);
    setChatSending(true);

    try {
      const resp = await fetch("/api/agent/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed, sessionId: sessionIdRef.current })
      });
      const res = await resp.json();
      if (!resp.ok) throw new Error(res.error || "Agent request failed");

      setAgentModeBadge(
        res.mode === "gemini" || res.mode === "openai"
          ? `LLM Agent (${res.mode})`
          : "Tool-Calling Agent"
      );

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "agent",
          text: res.reply,
          steps: res.steps || [],
          slots: res.slots || []
        }
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "agent",
          text: `Error: ${err.message}`,
          steps: [],
          slots: []
        }
      ]);
    } finally {
      setChatSending(false);
    }
  }

  async function handleUpload() {
    if (!selectedFile) {
      setUploadFeedback({ ok: false, text: "Please select a .pdf, .xlsx, or .xls file first." });
      return;
    }
    setUploading(true);
    setUploadFeedback({ ok: true, text: `Uploading and parsing ${selectedFile.name}...` });
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      const resp = await fetch("/api/upload", { method: "POST", body: formData });
      const res = await resp.json();
      if (!resp.ok) throw new Error(res.error || "Upload failed");

      const note = res.ephemeral ? " (active for current session)" : "";
      setUploadFeedback({
        ok: true,
        text: `Loaded ${res.courseCount} courses (${res.stats?.classCount || 0} classes) from ${res.filename}${note}!`
      });
      const nextDefault = await refreshDatasetMeta();
      await runSearch({ course: nextDefault, q: "", day: "", mode: "" });
      setTimeout(() => setUploadOpen(false), res.ephemeral ? 1300 : 800);
    } catch (err) {
      setUploadFeedback({ ok: false, text: `Upload failed: ${err.message}` });
    } finally {
      setUploading(false);
    }
  }

  const personalDayCount = useMemo(
    () => new Set(personalSlots.map((s) => s.day).filter(Boolean)).size,
    [personalSlots]
  );

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <Link href="/" className="brand">
            <div className="brand-icon">
              <IconCalendar />
            </div>
            <div>
              <h1>Agentic Timetable</h1>
              <p className="subtitle">
                Smart student schedule explorer, free-room finder &amp; AI timetable assistant
              </p>
            </div>
          </Link>

          <div className="topbar-actions">
            <span
              className="live-pill"
              title={`Active source: ${stats.metadata?.sourceFile || "structured.json"}`}
            >
              <span className="live-dot" aria-hidden="true" />
              {stats.courseCount} Courses · {stats.classCount} Classes
            </span>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setUploadFeedback(null);
                setSelectedFile(null);
                setUploadOpen(true);
              }}
            >
              <IconUpload />
              Upload PDF / Excel
            </button>
            <Link href="/about" className="btn btn-ghost">
              Guide &amp; API
            </Link>
          </div>
        </div>
      </header>

      <div className="page-shell">
        <section className="overview-strip" aria-label="Timetable overview">
          <div className="stat-card">
            <div className="stat-icon indigo">
              <IconBook />
            </div>
            <div>
              <div className="stat-value">{stats.courseCount} Courses</div>
              <div className="stat-label">Across {stats.programCount} degree &amp; diploma tracks</div>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon sky">
              <IconClock />
            </div>
            <div>
              <div className="stat-value">{stats.classCount} Classes</div>
              <div className="stat-label">
                {stats.modeCounts?.["in-person"] || 0} campus · {stats.modeCounts?.online || 0} online
              </div>
            </div>
          </div>

          <button
            type="button"
            className="stat-card clickable"
            onClick={() => setActiveTab("rooms")}
          >
            <div className="stat-icon emerald">
              <IconDoor />
            </div>
            <div>
              <div className="stat-value">{stats.physicalVenueCount} Rooms</div>
              <div className="stat-label">{stats.lecturerCount} lecturers · Check free rooms &rarr;</div>
            </div>
          </button>

          <button
            type="button"
            className="stat-card clickable"
            onClick={() => {
              setActiveTab("rooms");
              handleRunClashCheck("system");
            }}
          >
            <div className={`stat-icon ${(stats.systemClashes?.total || 0) === 0 ? "emerald" : "amber"}`}>
              <IconShield />
            </div>
            <div>
              <div className="stat-value">
                {(stats.systemClashes?.total || 0) === 0
                  ? "0 Clashes"
                  : `${stats.systemClashes.total} Conflicts`}
              </div>
              <div className="stat-label">Run live timetable audit &rarr;</div>
            </div>
          </button>
        </section>

        <main className="workspace">
          <section className="main-panel">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <nav className="tabs" role="tablist">
                <button
                  type="button"
                  className={`tab ${activeTab === "explorer" ? "active" : ""}`}
                  onClick={() => setActiveTab("explorer")}
                >
                  Timetable Explorer
                </button>
                <button
                  type="button"
                  className={`tab ${activeTab === "rooms" ? "active" : ""}`}
                  onClick={() => setActiveTab("rooms")}
                >
                  Free Rooms &amp; Clashes
                </button>
                <button
                  type="button"
                  className={`tab ${activeTab === "personal" ? "active" : ""}`}
                  onClick={() => setActiveTab("personal")}
                >
                  My Schedule <span className="pill-count">{personalSlots.length}</span>
                </button>
              </nav>

              <a href="#timetable-agent" className="btn btn-secondary btn-sm mobile-agent-jump" style={{ marginBottom: "14px" }}>
                <IconSpark />
                Ask AI Assistant
              </a>
            </div>

            {activeTab === "explorer" && (
              <div>
                <form
                  className="card filter-card"
                  onSubmit={(e) => {
                    e.preventDefault();
                    runSearch();
                  }}
                >
                  <div className="filter-grid">
                    <div className="field">
                      <label htmlFor="courseInput">Course / Track</label>
                      <input
                        id="courseInput"
                        list="courseList"
                        type="text"
                        placeholder="e.g. BBAM Y1S1, BBIT, BSCIT"
                        value={courseFilter}
                        onChange={(e) => setCourseFilter(e.target.value)}
                        autoComplete="off"
                      />
                      <datalist id="courseList">
                        {courses.map((c) => (
                          <option key={c.course} value={c.course} />
                        ))}
                      </datalist>
                    </div>

                    <div className="field">
                      <label htmlFor="queryInput">Unit, Lecturer, or Room</label>
                      <input
                        id="queryInput"
                        type="text"
                        placeholder="e.g. BAC 111, Samuel, L209"
                        value={queryFilter}
                        onChange={(e) => setQueryFilter(e.target.value)}
                        autoComplete="off"
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="daySelect">Day</label>
                      <select
                        id="daySelect"
                        value={dayFilter}
                        onChange={(e) => {
                          const next = e.target.value;
                          setDayFilter(next);
                          runSearch({ day: next });
                        }}
                      >
                        <option value="">All Days</option>
                        {DAYS.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="field">
                      <label htmlFor="modeSelect">Mode</label>
                      <select
                        id="modeSelect"
                        value={modeFilter}
                        onChange={(e) => {
                          const next = e.target.value;
                          setModeFilter(next);
                          runSearch({ mode: next });
                        }}
                      >
                        <option value="">All Modes</option>
                        <option value="in-person">In-Person</option>
                        <option value="online">Online</option>
                        <option value="self-paced">Self-Paced</option>
                      </select>
                    </div>
                  </div>

                  <div className="quick-bar">
                    <span className="quick-label">Quick pick:</span>
                    {todayName ? (
                      <button
                        type="button"
                        className={`chip ${dayFilter === todayName ? "active" : ""}`}
                        onClick={() => {
                          const nextDay = dayFilter === todayName ? "" : todayName;
                          setDayFilter(nextDay);
                          runSearch({ day: nextDay });
                        }}
                      >
                        Today ({todayName})
                      </button>
                    ) : null}
                    {popularPrograms.map((prog) => {
                      const isActive = courseFilter.toUpperCase() === prog.toUpperCase();
                      return (
                        <button
                          key={prog}
                          type="button"
                          className={`chip ${isActive ? "active" : ""}`}
                          onClick={() => {
                            setCourseFilter(prog);
                            runSearch({ course: prog });
                          }}
                        >
                          {prog}
                        </button>
                      );
                    })}
                  </div>

                  <div className="filter-actions">
                    <div className="btn-group">
                      <button type="submit" className="btn btn-primary">
                        Find Classes
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => {
                          setCourseFilter("");
                          setQueryFilter("");
                          setDayFilter("");
                          setModeFilter("");
                          runSearch({ course: "", q: "", day: "", mode: "" });
                        }}
                      >
                        Reset
                      </button>
                    </div>

                    <div className="btn-group">
                      {displaySlots.length > 0 ? (
                        <button
                          type="button"
                          className={`btn btn-sm ${allDisplayedSaved ? "btn-emerald" : "btn-secondary"}`}
                          onClick={saveAllDisplayed}
                          disabled={allDisplayedSaved}
                        >
                          {allDisplayedSaved
                            ? "✓ All Saved to Schedule"
                            : `+ Save All (${displaySlots.length})`}
                        </button>
                      ) : null}

                      <div className="segmented" role="group" aria-label="View mode">
                        <button
                          type="button"
                          className={`seg-btn ${viewMode === "grid" ? "active" : ""}`}
                          onClick={() => setViewMode("grid")}
                        >
                          Weekly Grid
                        </button>
                        <button
                          type="button"
                          className={`seg-btn ${viewMode === "table" ? "active" : ""}`}
                          onClick={() => setViewMode("table")}
                        >
                          Table
                        </button>
                      </div>

                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => downloadIcs(currentSlots, courseFilter || "Timetable")}
                      >
                        Export .ics
                      </button>
                    </div>
                  </div>
                </form>

                <div className="toolbar-meta">
                  <div className="status-bar">{explorerStatus}</div>
                  <div className="legend" aria-label="Delivery mode legend">
                    <span className="legend-item">
                      <span className="dot in-person" /> In-Person
                    </span>
                    <span className="legend-item">
                      <span className="dot online" /> Online
                    </span>
                    <span className="legend-item">
                      <span className="dot self-paced" /> Self-Paced
                    </span>
                  </div>
                </div>

                <div className="results-container">
                  {viewMode === "grid" ? (
                    <WeeklyGrid
                      slots={displaySlots}
                      savedKeys={savedKeys}
                      onToggleSave={toggleSaveSlot}
                      todayName={todayName}
                      emptyMessage="No classes matched those filters. Try resetting filters or asking the Timetable Agent."
                    />
                  ) : (
                    <SlotsTable
                      slots={displaySlots}
                      savedKeys={savedKeys}
                      onToggleSave={toggleSaveSlot}
                      emptyMessage="No classes matched those filters. Try resetting filters or asking the Timetable Agent."
                    />
                  )}
                </div>
              </div>
            )}

            {activeTab === "rooms" && (
              <div className="two-col">
                <div className="card">
                  <h2>Free Room Finder</h2>
                  <p className="muted" style={{ marginTop: "4px" }}>
                    Find quiet physical classrooms with no scheduled lectures for study or make-up classes.
                  </p>

                  <div className="quick-prompts" style={{ paddingBottom: "4px" }}>
                    {[
                      { label: "Morning (0800-1100)", time: "0800-1100" },
                      { label: "Midday (1100-1400)", time: "1100-1400" },
                      { label: "Afternoon (1400-1700)", time: "1400-1700" }
                    ].map((preset) => (
                      <button
                        key={preset.time}
                        type="button"
                        className={`chip ${freeTime === preset.time ? "active" : ""}`}
                        onClick={() =>
                          handleFindFreeRooms({
                            day: freeDay || (DAYS.slice(0, 5).includes(todayName) ? todayName : "Monday"),
                            time: preset.time
                          })
                        }
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  <div className="filter-grid compact">
                    <div className="field">
                      <label htmlFor="freeDaySelect">Day</label>
                      <select
                        id="freeDaySelect"
                        value={freeDay}
                        onChange={(e) => setFreeDay(e.target.value)}
                      >
                        <option value="">All Days</option>
                        {DAYS.slice(0, 5).map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label htmlFor="freeTimeSelect">Time Slot</label>
                      <select
                        id="freeTimeSelect"
                        value={freeTime}
                        onChange={(e) => setFreeTime(e.target.value)}
                      >
                        <option value="">All Slots</option>
                        {(stats.timeSlots?.length
                          ? stats.timeSlots
                          : ["0800-1100", "1100-1400", "1400-1700"]
                        ).map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={freeRoomsLoading}
                    onClick={() => handleFindFreeRooms()}
                  >
                    {freeRoomsLoading ? "Checking..." : "Find Available Rooms"}
                  </button>

                  <div className="stack-list">
                    {freeRooms?.error ? (
                      <div className="alert alert-danger">{freeRooms.error}</div>
                    ) : Array.isArray(freeRooms) ? (
                      freeRooms.slice(0, 12).map((slot) => (
                        <div key={`${slot.day}-${slot.time}`} className="mini-card">
                          <strong>
                            {slot.day} · {slot.time}
                          </strong>{" "}
                          <span className="muted">
                            ({slot.freeCount}/{slot.totalPhysicalVenues} rooms open)
                          </span>
                          <div className="room-chips">
                            {slot.freeVenues.slice(0, 18).map((r) => (
                              <span key={r} className="room-chip">
                                {r}
                              </span>
                            ))}
                            {slot.freeVenues.length > 18 ? (
                              <span className="muted">+{slot.freeVenues.length - 18} more</span>
                            ) : null}
                          </div>
                        </div>
                      ))
                    ) : null}
                  </div>
                </div>

                <div className="card">
                  <h2>Clash &amp; Conflict Auditor</h2>
                  <p className="muted" style={{ marginTop: "4px" }}>
                    Verify whether your retake or cross-track units overlap, or audit the whole campus schedule.
                  </p>
                  <div className="field" style={{ margin: "12px 0" }}>
                    <label htmlFor="clashItemsInput">Units or Courses (comma-separated)</label>
                    <input
                      id="clashItemsInput"
                      type="text"
                      placeholder="e.g. BAC 111, BEC 111, BCU 112"
                      value={clashItemsInput}
                      onChange={(e) => setClashItemsInput(e.target.value)}
                    />
                  </div>
                  <div className="btn-group">
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={clashLoading}
                      onClick={() => handleRunClashCheck("custom")}
                    >
                      Check Selection
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={clashLoading}
                      onClick={() => handleRunClashCheck("system")}
                    >
                      Audit Whole Timetable
                    </button>
                  </div>

                  <div className="stack-list">
                    {clashResult?.kind === "error" ? (
                      <div className="alert alert-danger">{clashResult.message}</div>
                    ) : clashResult?.kind === "system" ? (
                      clashResult.data.totalClashes === 0 ? (
                        <div className="alert alert-success">
                          0 venue or lecturer clashes found across the entire timetable!
                        </div>
                      ) : (
                        <>
                          <div className="alert alert-danger">
                            Found {clashResult.data.venueClashes.length} venue clash(es) and{" "}
                            {clashResult.data.lecturerClashes.length} lecturer clash(es).
                          </div>
                          {[...clashResult.data.venueClashes, ...clashResult.data.lecturerClashes]
                            .slice(0, 15)
                            .map((c, idx) => (
                              <div key={idx} className="mini-card">
                                <strong>
                                  {c.day} {c.time} ·{" "}
                                  {c.type === "venue" ? `Room ${c.venue}` : c.lecturer}
                                </strong>
                                <ul style={{ margin: "6px 0 0", paddingLeft: "18px", fontSize: "0.84rem" }}>
                                  {c.entries.map((e, i) => (
                                    <li key={i}>
                                      {e.course}: {e.unitCode || e.value} ({e.venue || "TBA"})
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            ))}
                        </>
                      )
                    ) : clashResult?.kind === "custom" ? (
                      clashResult.data.clashCount === 0 ? (
                        <div className="alert alert-success">
                          No clashes detected across {clashResult.data.evaluatedCount} matched
                          classes!
                        </div>
                      ) : (
                        clashResult.data.clashes.map((c, idx) => (
                          <div key={idx} className="mini-card">
                            <strong>
                              Conflict on {c.day} {c.time}
                            </strong>
                            <ul style={{ margin: "6px 0 0", paddingLeft: "18px", fontSize: "0.84rem" }}>
                              {c.slots.map((s, i) => (
                                <li key={i}>
                                  {s.unitCode || s.value} — {s.venue || "TBA"}
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))
                      )
                    ) : null}
                  </div>
                </div>
              </div>
            )}

            {activeTab === "personal" && (
              <div className="card">
                <div className="personal-header">
                  <div>
                    <h2>My Personal Timetable</h2>
                    <p className="muted" style={{ marginTop: "3px" }}>
                      {personalSlots.length
                        ? `${personalSlots.length} saved class${personalSlots.length === 1 ? "" : "es"} across ${personalDayCount} day${personalDayCount === 1 ? "" : "s"}. Clashes are checked automatically.`
                        : "Save classes from Explorer to build your personal week and sync to your phone calendar."}
                    </p>
                  </div>
                  <div className="btn-group">
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => downloadIcs(personalSlots, "My Personal Timetable")}
                    >
                      Sync Calendar (.ics)
                    </button>
                    {personalSlots.length > 0 ? (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => window.print()}
                      >
                        Print Week
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => setPersonalSlots([])}
                    >
                      Clear All
                    </button>
                  </div>
                </div>

                {personalSlots.length > 0 && personalClashData ? (
                  personalClashData.clashCount > 0 ? (
                    <div className="alert alert-danger">
                      <strong>Schedule Clash Detected ({personalClashData.clashCount}):</strong>
                      <ul style={{ margin: "6px 0 0", paddingLeft: "18px" }}>
                        {personalClashData.clashes.map((c, idx) => (
                          <li key={idx}>
                            <strong>
                              {c.day} {c.time}
                            </strong>
                            : {c.slots.map((s) => `${s.unitCode || s.value} (${s.course})`).join(" vs ")}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <div className="alert alert-success">
                      All clear! No schedule clashes across your {personalSlots.length} saved classes.
                    </div>
                  )
                ) : null}

                <WeeklyGrid
                  slots={personalSlots}
                  savedKeys={savedKeys}
                  onToggleSave={toggleSaveSlot}
                  todayName={todayName}
                  emptyMessage="You haven't saved any classes yet. Go to Timetable Explorer and click + Save on a class or + Save All for your course."
                />
              </div>
            )}
          </section>

          <aside id="timetable-agent" className="agent-panel card">
            <div className="agent-header">
              <div className="agent-title-row">
                <div className="agent-avatar">
                  <IconSpark />
                </div>
                <div>
                  <h2>Timetable Assistant</h2>
                  <span className="badge badge-accent">{agentModeBadge}</span>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() =>
                  setMessages([
                    {
                      id: `reset-${Date.now()}`,
                      role: "agent",
                      text: "Conversation cleared. Ask me about any course, unit, free room, or clash!",
                      steps: [],
                      slots: []
                    }
                  ])
                }
              >
                Clear
              </button>
            </div>

            <div className="quick-prompts">
              {[
                { label: "BBAM Y1S1", prompt: "Show BBAM Y1S1 timetable" },
                { label: "Classes today", prompt: "Show classes scheduled today" },
                { label: "Free rooms Tue AM", prompt: "Find free rooms on Tuesday 0800-1100" },
                { label: "Samuel Mbugua", prompt: "Show all classes by Samuel Mbugua" },
                { label: "Audit clashes", prompt: "Audit timetable clashes" }
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  className="chip"
                  onClick={() => sendAgentMessage(item.prompt)}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="chat-messages">
              {messages.map((m) => (
                <div key={m.id} className={`msg ${m.role === "user" ? "msg-user" : "msg-agent"}`}>
                  <div className="msg-bubble">
                    <FormattedAgentText text={m.text} />
                  </div>

                  {m.steps?.length ? (
                    <details className="tool-trace">
                      <summary>Agent tool calls ({m.steps.length})</summary>
                      <ul>
                        {m.steps.map((s, idx) => (
                          <li key={idx}>
                            <code>{s.tool}</code> — {s.summary}
                          </li>
                        ))}
                      </ul>
                    </details>
                  ) : null}

                  {m.slots?.length ? (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        setCurrentSlots(m.slots);
                        setExplorerStatus(`Loaded ${m.slots.length} classes from Timetable Assistant.`);
                        setActiveTab("explorer");
                      }}
                    >
                      Open {m.slots.length} classes in Explorer &rarr;
                    </button>
                  ) : null}
                </div>
              ))}
              {chatSending ? (
                <div className="msg msg-agent">
                  <div className="msg-bubble">
                    <div className="typing-dots" aria-label="Assistant is thinking">
                      <span />
                      <span />
                      <span />
                    </div>
                  </div>
                </div>
              ) : null}
              <div ref={chatEndRef} />
            </div>

            <form
              className="chat-input-row"
              onSubmit={(e) => {
                e.preventDefault();
                const msg = chatInput;
                setChatInput("");
                sendAgentMessage(msg);
              }}
            >
              <input
                type="text"
                placeholder="Ask e.g. 'BSCIT Y1S1' or 'Free room Tue 1100-1400'"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                autoComplete="off"
              />
              <button type="submit" className="btn btn-primary" disabled={chatSending}>
                {chatSending ? "..." : "Send"}
              </button>
            </form>
          </aside>
        </main>
      </div>

      {uploadOpen ? (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="uploadModalTitle">
          <div className="modal-backdrop" onClick={() => setUploadOpen(false)} />
          <div className="modal-card">
            <div className="modal-header">
              <h2 id="uploadModalTitle">Upload Timetable (PDF or Excel)</h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setUploadOpen(false)}
                aria-label="Close upload dialog"
              >
                &times;
              </button>
            </div>
            <p className="muted">
              Upload your university timetable as a <strong>PDF</strong> or{" "}
              <strong>Excel workbook</strong>. Search, free rooms, clash checks, and AI chat update immediately.
            </p>
            <div className="format-pills">
              <span className="badge badge-accent">.pdf (Grid or List PDF)</span>
              <span className="badge badge-inperson">.xlsx / .xls (Excel)</span>
            </div>

            <label
              className={`upload-dropzone ${dragging ? "dragging" : ""}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const dropped = e.dataTransfer?.files?.[0];
                if (dropped) {
                  setSelectedFile(dropped);
                  setUploadFeedback(null);
                }
              }}
            >
              <input
                type="file"
                accept=".pdf,.xls,.xlsx,application/pdf"
                onChange={(e) => {
                  setSelectedFile(e.target.files?.[0] || null);
                  setUploadFeedback(null);
                }}
              />
              <div style={{ color: "var(--primary)", marginBottom: "6px" }}>
                <IconUpload />
              </div>
              <div style={{ fontWeight: 600, fontSize: "0.92rem" }}>
                {selectedFile ? selectedFile.name : "Click to choose a file or drag & drop here"}
              </div>
              <p className="muted" style={{ marginTop: "4px" }}>
                {selectedFile
                  ? `${formatFileSize(selectedFile.size)} · Ready to parse`
                  : "Supports .pdf, .xlsx, .xls up to 15 MB"}
              </p>
            </label>

            <div className="upload-feedback">
              {uploadFeedback ? (
                <span style={{ color: uploadFeedback.ok ? "var(--emerald)" : "var(--danger)", fontWeight: 600 }}>
                  {uploadFeedback.text}
                </span>
              ) : null}
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-ghost" onClick={() => setUploadOpen(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={uploading}
                onClick={handleUpload}
              >
                {uploading ? "Parsing..." : "Upload & Parse"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
