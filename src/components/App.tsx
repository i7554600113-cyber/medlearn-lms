"use client";
import { useEffect, useState, useCallback } from "react";

type User = { id: string; name: string; email: string; phone: string; whatsapp: string; role: string; isActive: boolean; isVerified: boolean; avatarUrl?: string | null; address?: string | null; qualification?: string | null };

async function api(path: string, opts: any = {}) {
  const res = await fetch(path, { ...opts, headers: { "Content-Type": "application/json", ...(opts.headers || {}) } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}

const KIND_LABEL: Record<string, string> = { PDF: "PDF Notes", SLIDES: "Lecture Slides", VIDEO: "Video Lecture", YOUTUBE: "YouTube Video", LINK: "External Resource", NOTES: "Study Notes", PAST_PAPER: "Past Paper", IMPORTANT_QS: "Important Questions" };

export default function App() {
  const [me, setMe] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [view, setView] = useState("dashboard");
  const [authMode, setAuthMode] = useState<"login" | "register" | "forgot" | "setup">("login");
  const [msg, setMsg] = useState<{ type: string; text: string } | null>(null);
  const [semesters, setSemesters] = useState<any[]>([]);

  const loadMe = useCallback(async () => {
    try {
      const d = await api("/api/auth/me");
      setMe(d.user ? d : null);
    } catch { setMe(null); }
  }, []);

  const loadSemesters = useCallback(async () => {
    try { const d = await api("/api/semesters"); setSemesters(d.semesters || []); } catch {}
  }, []);

  useEffect(() => {
    (async () => {
      try { const s = await api("/api/setup"); setNeedsSetup(s.needsSetup); } catch {}
      await loadMe();
      await loadSemesters();
      setLoading(false);
    })();
  }, [loadMe, loadSemesters]);

  const refresh = async () => { await loadMe(); await loadSemesters(); };

  if (loading) return <div style={{ padding: 40, textAlign: "center" }}>Loading Study House…</div>;

  if (!me) {
    return <AuthScreen mode={authMode} setMode={setAuthMode} needsSetup={needsSetup} onDone={refresh} msg={msg} setMsg={setMsg} />;
  }
  return <Shell me={me} semesters={semesters} view={view} setView={setView} onLogout={async () => { await api("/api/auth/logout", { method: "POST" }); setMe(null); setView("dashboard"); }} refresh={refresh} msg={msg} setMsg={setMsg} />;
}

/* ---------------- AUTH ---------------- */
function AuthScreen({ mode, setMode, needsSetup, onDone, msg, setMsg }: any) {
  const [f, setF] = useState<any>({});
  const [otp, setOtp] = useState("");
  const [otpInfo, setOtpInfo] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [showOtp, setShowOtp] = useState(false);
  const [resetEmail, setResetEmail] = useState("");

  const err = (e: any) => setMsg({ type: "error", text: e.message });
  const set = (k: string, v: any) => setF((p: any) => ({ ...p, [k]: v }));

  async function register(e: any) {
    e.preventDefault(); setBusy(true); setMsg(null);
    try {
      const d = await api("/api/auth/register", { method: "POST", body: JSON.stringify(f) });
      setOtpInfo(d); setShowOtp(true);
      setMsg({ type: "ok", text: d.message });
    } catch (e: any) { err(e); } finally { setBusy(false); }
  }
  async function verify(e: any) {
    e.preventDefault(); setBusy(true);
    try {
      await api("/api/auth/verify-otp", { method: "POST", body: JSON.stringify({ email: f.email, code: otp, purpose: "REGISTER" }) });
      setMsg({ type: "ok", text: "Gmail verified! Please log in." }); setShowOtp(false); setMode("login");
    } catch (e: any) { err(e); } finally { setBusy(false); }
  }
  async function login(e: any) {
    e.preventDefault(); setBusy(true); setMsg(null);
    try { await api("/api/auth/login", { method: "POST", body: JSON.stringify(f) }); await onDone(); }
    catch (e: any) {
      if (e.message.includes("verify")) { setShowOtp(true); setOtpInfo({ emailed: false }); }
      err(e);
    } finally { setBusy(false); }
  }
  async function forgot(e: any) {
    e.preventDefault(); setBusy(true); setMsg(null);
    try {
      const d = await api("/api/auth/forgot", { method: "POST", body: JSON.stringify({ email: resetEmail }) });
      setOtpInfo(d); setResetEmail(resetEmail); setShowOtp(true); setMsg({ type: "ok", text: d.message });
    } catch (e: any) { err(e); } finally { setBusy(false); }
  }
  async function resetPw(e: any) {
    e.preventDefault(); setBusy(true);
    try {
      await api("/api/auth/reset", { method: "POST", body: JSON.stringify({ email: resetEmail, code: otp, password: f.password, confirmPassword: f.confirmPassword }) });
      setMsg({ type: "ok", text: "Password reset. Please log in." }); setShowOtp(false); setMode("login");
    } catch (e: any) { err(e); } finally { setBusy(false); }
  }
  async function setup(e: any) {
    e.preventDefault(); setBusy(true); setMsg(null);
    try { await api("/api/setup", { method: "POST", body: JSON.stringify(f) }); await onDone(); }
    catch (e: any) { err(e); } finally { setBusy(false); }
  }

  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, background: "linear-gradient(135deg,#0b2a5b,#1e5aa8)" }}>
      <div style={{ display: "flex", maxWidth: 920, width: "100%", background: "#fff", borderRadius: 16, overflow: "hidden", boxShadow: "0 20px 60px rgba(0,0,0,.3)" }}>
        <div style={{ flex: 1, background: "#0b2a5b", color: "#fff", padding: 32, display: "flex", flexDirection: "column", justifyContent: "center" }} className="hide-mobile">
          <h1 style={{ fontSize: 34, margin: "0 0 8px" }}>Study House</h1>
          <p style={{ color: "#bfdbfe", lineHeight: 1.6 }}>Learn Smarter. Practice Better.<br />Medical &amp; BS students — Anatomy, Physiology, Biochemistry and more.</p>
          <p style={{ color: "#93c5fd", fontSize: 13 }}>Student • Teacher • Admin portals<br />Semesters • Quizzes • AI Tutor • Mind Maps</p>
        </div>
        <div style={{ flex: 1, padding: 28 }}>
          <div style={{ textAlign: "center", marginBottom: 8 }}><img src="/logo.png" alt="Study House" style={{ width: 190, maxWidth: "80%" }} /></div>
          <h2 style={{ color: "#0b2a5b", marginTop: 0 }}>
            {needsSetup ? "Create the first Admin" : mode === "register" ? "Create student account" : mode === "forgot" ? "Forgot password" : mode === "setup" ? "Admin setup" : "Welcome back"}
          </h2>
          {msg && <div className={`alert alert-${msg.type === "error" ? "error" : "ok"}`}>{msg.text}</div>}
          {needsSetup ? (
            <form onSubmit={setup}>
              <label>Full name</label><input value={f.name || ""} onChange={(e) => set("name", e.target.value)} required />
              <label>Gmail address</label><input type="email" value={f.email || ""} onChange={(e) => set("email", e.target.value)} required />
              <label>Phone</label><input value={f.phone || ""} onChange={(e) => set("phone", e.target.value)} />
              <label>Password</label><input type="password" value={f.password || ""} onChange={(e) => set("password", e.target.value)} required />
              <button className="btn" disabled={busy} style={{ marginTop: 16, width: "100%" }}>Create admin &amp; continue</button>
            </form>
          ) : showOtp ? (
            <form onSubmit={mode === "forgot" ? resetPw : verify}>
              <p style={{ fontSize: 14 }}>Enter the 6-digit code sent to <b>{mode === "forgot" ? resetEmail : f.email}</b>.</p>
              {otpInfo && !otpInfo.emailed && (
                <div className="alert alert-warn">
                  <b>No mail server connected</b> — OTP is shown here for testing; set SMTP env vars for real email delivery (see DEPLOY.md).<br />
                  {otpInfo.demoCode && <>Your code: <b style={{ fontSize: 22, letterSpacing: 4 }}>{otpInfo.demoCode}</b></>}
                </div>
              )}
              {otpInfo && otpInfo.emailed && <div className="alert alert-info">Code sent to your Gmail. It expires in 10 minutes.</div>}
              <label>6-digit code</label>
              <input value={otp} onChange={(e) => setOtp(e.target.value)} maxLength={6} placeholder="123456" required />
              {mode === "forgot" && (<>
                <label>New password</label><input type="password" value={f.password || ""} onChange={(e) => set("password", e.target.value)} required />
                <label>Confirm new password</label><input type="password" value={f.confirmPassword || ""} onChange={(e) => set("confirmPassword", e.target.value)} required />
              </>)}
              <button className="btn" disabled={busy} style={{ marginTop: 16, width: "100%" }}>{mode === "forgot" ? "Reset password" : "Verify & activate"}</button>
              <button type="button" className="btn btn-ghost" style={{ marginTop: 8, width: "100%" }} onClick={async () => {
                try {
                  const d = await api("/api/auth/resend-otp", { method: "POST", body: JSON.stringify({ email: mode === "forgot" ? resetEmail : f.email, purpose: mode === "forgot" ? "RESET" : "REGISTER" }) });
                  setOtpInfo(d); setMsg({ type: "ok", text: d.message });
                } catch (e: any) { err(e); }
              }}>Resend code</button>
              <p style={{ textAlign: "center" }}><a href="#" onClick={(e) => { e.preventDefault(); setShowOtp(false); }}>Back</a></p>
            </form>
          ) : mode === "register" ? (
            <form onSubmit={register}>
              <label>Full name</label><input value={f.name || ""} onChange={(e) => set("name", e.target.value)} required />
              <label>Gmail address</label><input type="email" value={f.email || ""} onChange={(e) => set("email", e.target.value)} required />
              <label>Phone number</label><input value={f.phone || ""} onChange={(e) => set("phone", e.target.value)} required />
              <label>WhatsApp number</label><input value={f.whatsapp || ""} onChange={(e) => set("whatsapp", e.target.value)} required />
              <label>Password</label><input type="password" value={f.password || ""} onChange={(e) => set("password", e.target.value)} required />
              <label>Confirm password</label><input type="password" value={f.confirmPassword || ""} onChange={(e) => set("confirmPassword", e.target.value)} required />
              <button className="btn" disabled={busy} style={{ marginTop: 16, width: "100%" }}>Register &amp; send OTP</button>
              <p style={{ textAlign: "center", fontSize: 14 }}>Already have an account? <a href="#" onClick={(e) => { e.preventDefault(); setMode("login"); }}>Log in</a></p>
            </form>
          ) : mode === "forgot" ? (
            <form onSubmit={forgot}>
              <label>Gmail address</label><input type="email" value={resetEmail} onChange={(e) => setResetEmail(e.target.value)} required />
              <button className="btn" disabled={busy} style={{ marginTop: 16, width: "100%" }}>Send reset code</button>
              <p style={{ textAlign: "center", fontSize: 14 }}><a href="#" onClick={(e) => { e.preventDefault(); setMode("login"); }}>Back to login</a></p>
            </form>
          ) : (
            <form onSubmit={login}>
              <label>Gmail address</label><input type="email" value={f.email || ""} onChange={(e) => set("email", e.target.value)} required />
              <label>Password</label><input type="password" value={f.password || ""} onChange={(e) => set("password", e.target.value)} required />
              <button className="btn" disabled={busy} style={{ marginTop: 16, width: "100%" }}>Log in</button>
              <p style={{ textAlign: "center", fontSize: 14 }}>
                <a href="#" onClick={(e) => { e.preventDefault(); setMode("forgot"); }}>Forgot password?</a>
                {" · "}<a href="#" onClick={(e) => { e.preventDefault(); setMode("register"); }}>New student? Register</a>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------------- SHELL ---------------- */
function Shell({ me, semesters, view, setView, onLogout, refresh, msg, setMsg }: any) {
  const role = me.user.role;
  const nav: [string, string][] =
    role === "ADMIN"
      ? [["dashboard", "Overview"], ["students", "Students"], ["teachers", "Teachers"], ["enrollments", "Enrollments"], ["semesters", "Semesters & Subjects"], ["materials", "📁 Materials Dashboard"], ["upload", "📤 Upload Material"], ["announcements", "Announcements"], ["whatsapp", "WhatsApp Groups"], ["results", "Results"], ["mindmaps", "Mind Maps"], ["profile", "My Profile"]]
      : role === "TEACHER"
        ? [["dashboard", "Dashboard"], ["subjects", "My Subjects"], ["materials", "📁 Materials Dashboard"], ["results", "Quiz Results"], ["announcements", "Announcements"], ["mindmaps", "Mind Maps"], ["profile", "My Profile"]]
        : [["dashboard", "Dashboard"], ["subjects", "My Courses"], ["quizzes", "Quizzes & Results"], ["tutor", "AI Tutor"], ["mindmaps", "Mind Maps"], ["notes", "My Ideas & Notes"], ["announcements", "Announcements"], ["profile", "My Profile"]];
  return (
    <div className="sidebar-wrap" style={{ display: "flex", minHeight: "100vh" }}>
      <aside className="sidebar" style={{ width: 240, background: "#0b2a5b", color: "#fff", padding: 18, display: "flex", flexDirection: "column" }}>
        <div style={{ fontSize: 22, fontWeight: 800, marginBottom: 4 }}>Study House</div>
        <div style={{ color: "#93c5fd", fontSize: 12, marginBottom: 18 }}>Medical &amp; BS Students</div>
        {nav.map(([k, label]) => (
          <button key={k} className={`navbtn ${view === k ? "active" : ""}`} onClick={() => setView(k)}>{label}</button>
        ))}
        <div style={{ marginTop: "auto", paddingTop: 16 }}>
          <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 8 }}>
            {me.user.avatarUrl
              ? <img src={me.user.avatarUrl} alt="" style={{ width: 36, height: 36, borderRadius: "50%", objectFit: "cover" }} />
              : <div style={{ width: 36, height: 36, borderRadius: "50%", background: "#1e40af", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800 }}>{me.user.name.charAt(0)}</div>}
            <div style={{ fontSize: 13, color: "#bfdbfe" }}>{me.user.name}<br />{me.user.email}<br /><span className="badge badge-info">{role}</span></div>
          </div>
          <button className="btn btn-light" style={{ width: "100%" }} onClick={onLogout}>Log out</button>
        </div>
      </aside>
      <main style={{ flex: 1, padding: 20, maxWidth: 1100 }}>
        {msg && <div className={`alert alert-${msg.type === "error" ? "error" : "ok"}`}>{msg.text}<span style={{ float: "right", cursor: "pointer" }} onClick={() => setMsg(null)}>✕</span></div>}
        <ViewRouter me={me} semesters={semesters} view={view} setView={setView} refresh={refresh} setMsg={setMsg} />
      </main>
    </div>
  );
}

function ViewRouter({ me, semesters, view, setView, refresh, setMsg }: any) {
  const role = me.user.role;
  if (view === "profile") return <ProfileView me={me} refresh={refresh} setMsg={setMsg} />;
  if (view === "announcements") return <AnnouncementsView me={me} setMsg={setMsg} />;
  if (view === "tutor") return <TutorView setMsg={setMsg} />;
  if (view === "mindmaps") return <MindMapsView me={me} semesters={semesters} setMsg={setMsg} />;
  if (view === "notes") return <NotesView me={me} semesters={semesters} setMsg={setMsg} />;
  if (view === "materials" && (role === "ADMIN" || role === "TEACHER")) return <MaterialsView me={me} setView={setView} setMsg={setMsg} />;
  if (role === "ADMIN") {
    if (view === "students") return <StudentsView setMsg={setMsg} />;
    if (view === "teachers") return <TeachersView semesters={semesters} setMsg={setMsg} />;
    if (view === "enrollments") return <EnrollmentsView setMsg={setMsg} refresh={refresh} />;
    if (view === "semesters") return <SemestersView semesters={semesters} setMsg={setMsg} refresh={refresh} />;
    if (view === "whatsapp") return <WhatsAppView semesters={semesters} setMsg={setMsg} />;
    if (view === "upload") return <AdminUploadView semesters={semesters} setMsg={setMsg} />;
    if (view === "results") return <ResultsView me={me} setMsg={setMsg} />;
    return <AdminDashboard me={me} setView={setView} />;
  }
  if (role === "TEACHER") {
    if (view === "subjects") return <TeacherSubjectsView me={me} setMsg={setMsg} />;
    if (view === "results") return <ResultsView me={me} setMsg={setMsg} />;
    return <TeacherDashboard me={me} />;
  }
  // student
  if (view === "subjects") return <StudentCoursesView me={me} semesters={semesters} setMsg={setMsg} />;
  if (view === "quizzes") return <StudentQuizzesView me={me} semesters={semesters} setMsg={setMsg} />;
  return <StudentDashboard me={me} semesters={semesters} setView={setView} refresh={refresh} setMsg={setMsg} />;
}

/* ---------------- SHARED SMALL VIEWS ---------------- */
function MaterialsView({ me, setView, setMsg }: any) {
  const [list, setList] = useState<any[]>([]);
  const [filter, setFilter] = useState("ALL");
  const load = useCallback(async () => {
    try { const d = await api("/api/materials"); setList(d.materials || []); } catch (e: any) { setMsg({ type: "error", text: e.message }); }
  }, [setMsg]);
  useEffect(() => { load(); }, [load]);
  const isTeacher = me.user.role === "TEACHER";
  const counts = (k: string) => list.filter((m: any) => k === "ALL" ? true : k === "PDF_SLIDES" ? (m.kind === "PDF" || m.kind === "SLIDES") : m.kind === k).length;
  const shown = list.filter((m: any) => filter === "ALL" ? true : filter === "PDF_SLIDES" ? (m.kind === "PDF" || m.kind === "SLIDES") : m.kind === filter);
  const iconFor = (kind: string) => kind === "PDF" ? "📕" : kind === "SLIDES" ? "📊" : kind === "VIDEO" || kind === "YOUTUBE" ? "🎬" : kind === "PAST_PAPER" ? "📝" : "📄";
  return (
    <div>
      <h2 style={{ color: "#0b2a5b" }}>📁 Materials Dashboard</h2>
      <p style={{ color: "#64748b" }}>All uploaded PDFs, slides, videos and notes — {isTeacher ? "for your assigned subjects" : "across all subjects"}.</p>
      <div className="grid grid-3">
        <div className="stat"><b>{counts("PDF")}</b><span>📕 PDF Notes</span></div>
        <div className="stat"><b>{counts("SLIDES")}</b><span>📊 Lecture Slides</span></div>
        <div className="stat"><b>{counts("ALL")}</b><span>All materials</span></div>
        <div className="stat"><b>{counts("VIDEO") + counts("YOUTUBE")}</b><span>🎬 Videos</span></div>
        <div className="stat"><b>{counts("PAST_PAPER")}</b><span>📝 Past Papers</span></div>
        <div className="stat"><b>{counts("NOTES") + counts("IMPORTANT_QS")}</b><span>📄 Notes &amp; Questions</span></div>
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "12px 0" }}>
        {[["ALL", "All"], ["PDF_SLIDES", "📕📊 PDF & Slides"], ["PDF", "📕 PDF only"], ["SLIDES", "📊 Slides only"], ["VIDEO", "🎬 Videos"]].map(([k, label]: any) => (
          <button key={k} className={`btn ${filter === k ? "" : "btn-light"}`} style={{ padding: "6px 12px" }} onClick={() => setFilter(k)}>{label}</button>
        ))}
        <button className="btn" style={{ marginLeft: "auto" }} onClick={() => setView(isTeacher ? "subjects" : "upload")}>📤 Upload PDF / Slides</button>
      </div>
      {shown.length === 0 && <div className="card">No materials found for this filter yet.</div>}
      {shown.map((m: any) => (
        <div key={m.id} className="card">
          <span style={{ fontSize: 20 }}>{iconFor(m.kind)}</span> <span className="badge badge-info">{KIND_LABEL[m.kind] || m.kind}</span> <b>{m.title}</b>
          <div style={{ color: "#64748b", fontSize: 13, marginTop: 4 }}>{m.subjectName} • {m.semesterName} • By {m.uploadedBy?.name} • {new Date(m.createdAt).toLocaleString()}</div>
          {m.description && <p style={{ margin: "6px 0" }}>{m.description}</p>}
          <div style={{ marginTop: 8, display: "flex", gap: 8, flexWrap: "wrap" }}>
            {m.url && <a className="btn btn-light" href={m.url} target="_blank" rel="noreferrer">Open link ↗</a>}
            {m.fileData && <a className="btn btn-light" href={m.fileData} download={m.fileName || "file"}>⬇ Download {m.fileName || "file"}</a>}
            <button className="btn btn-danger" style={{ padding: "6px 12px" }} onClick={async () => {
              if (!confirm("Delete this material?")) return;
              try { await api(`/api/materials?id=${m.id}`, { method: "DELETE" }); setMsg({ type: "ok", text: "Material deleted." }); load(); }
              catch (e: any) { setMsg({ type: "error", text: e.message }); }
            }}>Delete</button>
          </div>
        </div>
      ))}
    </div>
  );
}

function AdminUploadView({ semesters, setMsg }: any) {
  const [semId, setSemId] = useState<string>(semesters[0]?.id || "");
  const [picked, setPicked] = useState<any>(null);
  const [materials, setMaterials] = useState<any[]>([]);
  const [f, setF] = useState({ title: "", kind: "PDF", url: "", description: "" });
  const [fileName, setFileName] = useState("");
  const [fileData, setFileData] = useState("");
  const load = useCallback(async (subjectId: string) => {
    const d = await api(`/api/materials?subjectId=${subjectId}`); setMaterials(d.materials || []);
  }, []);
  useEffect(() => { if (picked) load(picked.id); }, [picked, load]);
  const sem = semesters.find((s: any) => s.id === semId) || semesters[0];
  if (!picked) return (
    <div>
      <h2 style={{ color: "#0b2a5b" }}>📤 Upload Material</h2>
      <p style={{ color: "#64748b" }}>Choose a semester, then tap a subject to upload PDF, slides, videos or notes.</p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "12px 0" }}>
        {semesters.map((s: any) => (
          <button key={s.id} className={`btn ${sem && s.id === sem.id ? "" : "btn-light"}`} style={{ padding: "6px 12px" }} onClick={() => setSemId(s.id)}>{s.name}</button>
        ))}
      </div>
      <div className="grid grid-2">
        {(sem?.subjects || []).map((s: any) => (
          <button key={s.id} className="card" style={{ textAlign: "left", cursor: "pointer" }} onClick={() => setPicked({ ...s, semesterName: sem.name })}>
            <span style={{ fontSize: 22 }}>📤</span> <b style={{ color: "#0b2a5b", fontSize: 17 }}>{s.name}</b><br /><small style={{ color: "#64748b" }}>{sem.name} • Tap to upload PDF / Slides</small>
          </button>
        ))}
      </div>
    </div>
  );
  return (
    <div>
      <button className="btn btn-ghost" onClick={() => setPicked(null)}>← All subjects</button>
      <h2 style={{ color: "#0b2a5b" }}>{picked.name} — {picked.semesterName}</h2>
      <div className="card" id="upload-form">
        <b>📤 Upload material</b>
        <form onSubmit={async (e) => {
          e.preventDefault();
          try {
            await api("/api/materials", { method: "POST", body: JSON.stringify({ ...f, subjectId: picked.id, fileData, fileName }) });
            setMsg({ type: "ok", text: "Material uploaded." }); setF({ title: "", kind: "PDF", url: "", description: "" }); setFileData(""); setFileName(""); load(picked.id);
          } catch (e: any) { setMsg({ type: "error", text: e.message }); }
        }}>
          <label>Title</label><input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} required />
          <label>Type</label>
          <select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>
            {Object.keys(KIND_LABEL).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
          </select>
          <label>YouTube / external link (optional)</label><input value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} placeholder="https://…" />
          <label>Upload file (optional, max ~5 MB — PDF, slides, video)</label>
          <input type="file" onChange={(e) => {
            const file = e.target.files?.[0]; if (!file) return;
            const r = new FileReader();
            r.onload = () => { setFileData(String(r.result)); setFileName(file.name); };
            r.readAsDataURL(file);
          }} />
          {fileName && <small>Selected: {fileName}</small>}
          <label>Description</label><textarea rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
          <button className="btn" style={{ marginTop: 10 }}>📤 Upload material</button>
        </form>
      </div>
      {materials.length === 0 && <div className="card">No study material uploaded for this subject yet.</div>}
      {materials.map((m: any) => (
        <div key={m.id} className="card">
          <span className="badge badge-info">{KIND_LABEL[m.kind] || m.kind}</span> <b>{m.title}</b>
          <div style={{ marginTop: 6 }}>
            {m.url && <a href={m.url} target="_blank" rel="noreferrer">Open link ↗</a>}
            {m.fileData && <a className="btn btn-light" style={{ marginLeft: 8, padding: "6px 12px" }} href={m.fileData} download={m.fileName || "file"}>⬇ Download {m.fileName || "file"}</a>}
            <button className="btn btn-danger" style={{ marginLeft: 8, padding: "6px 12px" }} onClick={async () => {
              if (!confirm("Delete this material?")) return;
              await api(`/api/materials?id=${m.id}`, { method: "DELETE" }); load(picked.id);
            }}>Delete</button>
          </div>
        </div>
      ))}
    </div>
  );
}

function ProfileView({ me, refresh, setMsg }: any) {
  const [f, setF] = useState({ name: me.user.name, phone: me.user.phone, whatsapp: me.user.whatsapp, address: me.user.address || "", qualification: me.user.qualification || "", description: me.user.description || "" });
  const [avatarUrl, setAvatarUrl] = useState<string | null>(me.user.avatarUrl || null);
  const [avatarMsg, setAvatarMsg] = useState("");
  const [cvName, setCvName] = useState<string | null>(me.user.cvName || null);
  const [cvData, setCvData] = useState<string | undefined>(undefined);
  const [cvMsg, setCvMsg] = useState("");
  const onCv = (e: any) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { setCvMsg("CV file is too large — max 5 MB."); return; }
    const reader = new FileReader();
    reader.onload = () => { setCvData(String(reader.result)); setCvName(file.name); setCvMsg(""); };
    reader.readAsDataURL(file);
  };
  const onPic = (e: any) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) { setAvatarMsg("Please choose an image file (JPG or PNG)."); return; }
    if (file.size > 2 * 1024 * 1024) { setAvatarMsg("Picture is too large — max 2 MB."); return; }
    const reader = new FileReader();
    reader.onload = () => { setAvatarUrl(String(reader.result)); setAvatarMsg(""); };
    reader.readAsDataURL(file);
  };
  const save = async (e: any) => {
    e.preventDefault();
    try {
      const path = me.user.role === "TEACHER" ? "/api/teachers" : "/api/students";
      await api(path, { method: "PATCH", body: JSON.stringify({ id: me.user.id, ...f, avatarUrl: avatarUrl || "", ...(cvData !== undefined ? { cvData, cvName: cvName || "" } : {}) }) });
      setMsg({ type: "ok", text: "Profile updated." }); await refresh();
    } catch (e: any) { setMsg({ type: "error", text: e.message }); }
  };
  return (
    <div className="card">
      <h2 style={{ color: "#0b2a5b", marginTop: 0 }}>My Profile</h2>
      <div style={{ display: "flex", gap: 16, alignItems: "center", marginBottom: 12 }}>
        {avatarUrl
          ? <img src={avatarUrl} alt="Profile picture" style={{ width: 72, height: 72, borderRadius: "50%", objectFit: "cover" }} />
          : <div style={{ width: 72, height: 72, borderRadius: "50%", background: "#0b2a5b", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 28, fontWeight: 800 }}>{me.user.name.charAt(0)}</div>}
        <div><b style={{ fontSize: 18 }}>{me.user.name}</b><br />{me.user.email}<br /><span className="badge badge-info">{me.user.role}</span></div>
      </div>
      <label>Profile picture</label>
      <input type="file" accept="image/*" onChange={onPic} />
      <small style={{ color: "#64748b", display: "block", marginTop: 4 }}>JPG or PNG, max 2 MB. It shows on your profile, dashboard and sidebar.</small>
      {avatarMsg && <div style={{ color: "#b91c1c", marginTop: 4 }}>{avatarMsg}</div>}
      {avatarUrl && <button type="button" className="btn btn-light" style={{ marginTop: 8 }} onClick={() => setAvatarUrl(null)}>Remove picture</button>}
      <form onSubmit={save} style={{ marginTop: 12 }}>
        <label>Full name</label><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <label>Phone number</label><input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
        <label>WhatsApp number</label><input value={f.whatsapp} onChange={(e) => setF({ ...f, whatsapp: e.target.value })} />
        {me.user.role === "TEACHER" && (<><label>Qualification / lecture details</label><input value={f.qualification} onChange={(e) => setF({ ...f, qualification: e.target.value })} /></>)}
        <label>Address</label><input value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} />
        {(me.user.role === "ADMIN" || me.user.role === "TEACHER") && (<>
          <label>Description / About</label>
          <textarea rows={3} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Write a short description about yourself…" />
          <label>📄 CV</label>
          {cvName ? (
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <span>📄 {cvName}</span>
              {cvData === undefined && <a className="btn btn-light" style={{ padding: "6px 12px" }} href={`/api/cv?userId=${me.user.id}`}>⬇ Download CV</a>}
              {cvData !== undefined && cvData !== "" && <small style={{ color: "#64748b" }}>Save changes to upload this CV.</small>}
              <button type="button" className="btn btn-light" style={{ padding: "6px 12px" }} onClick={() => { setCvData(""); setCvName(null); }}>Remove CV</button>
            </div>
          ) : <small style={{ color: "#64748b", display: "block" }}>No CV uploaded yet.</small>}
          <input type="file" accept=".pdf,.doc,.docx,application/pdf" onChange={onCv} />
          <small style={{ color: "#64748b", display: "block", marginTop: 4 }}>PDF or Word file, max 5 MB.</small>
          {cvMsg && <div style={{ color: "#b91c1c", marginTop: 4 }}>{cvMsg}</div>}
        </>)}
        <button className="btn" style={{ marginTop: 14 }}>Save changes</button>
      </form>
    </div>
  );
}

function AnnouncementsView({ me, setMsg }: any) {
  const [list, setList] = useState<any[]>([]);
  const [f, setF] = useState({ title: "", body: "", semesterId: "" });
  const [semesters, setSemesters] = useState<any[]>([]);
  const load = useCallback(async () => {
    const d = await api("/api/announcements"); setList(d.announcements || []);
    const s = await api("/api/semesters"); setSemesters(s.semesters || []);
  }, []);
  useEffect(() => { load(); }, [load]);
  const post = async (e: any) => {
    e.preventDefault();
    try { await api("/api/announcements", { method: "POST", body: JSON.stringify(f) }); setF({ title: "", body: "", semesterId: "" }); setMsg({ type: "ok", text: "Announcement published." }); load(); }
    catch (e: any) { setMsg({ type: "error", text: e.message }); }
  };
  return (
    <div>
      <h2 style={{ color: "#0b2a5b" }}>Announcements</h2>
      {(me.user.role === "ADMIN" || me.user.role === "TEACHER") && (
        <form className="card" onSubmit={post}>
          <label>Title</label><input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} required />
          <label>Message</label><textarea rows={3} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} required />
          <label>Target semester (optional — leave empty for everyone)</label>
          <select value={f.semesterId} onChange={(e) => setF({ ...f, semesterId: e.target.value })}>
            <option value="">All students</option>
            {semesters.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <button className="btn" style={{ marginTop: 12 }}>Publish announcement</button>
        </form>
      )}
      {list.length === 0 && <div className="card">No announcements yet.</div>}
      {list.map((a: any) => (
        <div key={a.id} className="card">
          <b>{a.title}</b> {a.semester && <span className="badge badge-info">{a.semester.name}</span>}
          <p style={{ margin: "6px 0" }}>{a.body}</p>
          <small style={{ color: "#64748b" }}>By {a.author?.name} • {new Date(a.createdAt).toLocaleString()}</small>
        </div>
      ))}
    </div>
  );
}

function TutorView({ setMsg }: any) {
  const [q, setQ] = useState("");
  const [subject, setSubject] = useState("Anatomy");
  const [lang, setLang] = useState("en");
  const [res, setRes] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const ask = async (e: any) => {
    e.preventDefault(); setBusy(true); setRes(null);
    try { const d = await api("/api/ai-tutor", { method: "POST", body: JSON.stringify({ question: q, subject, lang }) }); setRes(d); }
    catch (e: any) { setMsg({ type: "error", text: e.message }); } finally { setBusy(false); }
  };
  return (
    <div>
      <h2 style={{ color: "#0b2a5b" }}>AI Tutor</h2>
      <form className="card" onSubmit={ask}>
        <div style={{ display: "flex", gap: 8 }}>
          <select value={subject} onChange={(e) => setSubject(e.target.value)} style={{ maxWidth: 180 }}>
            {["Anatomy", "Physiology", "Biochemistry", "English", "Computer", "Pakistan Studies", "Fehm-ul-Quran", "Islamiat"].map((s) => <option key={s}>{s}</option>)}
          </select>
          <select value={lang} onChange={(e) => setLang(e.target.value)} style={{ maxWidth: 160 }}>
            <option value="en">English</option>
            <option value="ur">English + Urdu summary</option>
          </select>
        </div>
        <label>Ask an academic question</label>
        <textarea rows={3} value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. Explain how the heart pumps blood, step by step" required />
        <button className="btn" disabled={busy} style={{ marginTop: 12 }}>{busy ? "Thinking…" : "Ask AI Tutor"}</button>
      </form>
      {res && (
        <div className="card">
          <div className={res.aiLive ? "alert alert-ok" : "alert alert-warn"}>
            {res.aiLive ? "Answered by live AI (Gemini)." : "Study-bank answer — no AI API key configured. Set GEMINI_API_KEY for live AI answers. This is not a live model response."}
            {res.aiError && <><br />{res.aiError}</>}
          </div>
          <h3 style={{ color: "#0b2a5b" }}>{res.title}</h3>
          <p style={{ whiteSpace: "pre-wrap", lineHeight: 1.7 }}>{res.answer}</p>
          {res.mcqs?.length > 0 && (
            <div>
              <h4>Practice MCQs</h4>
              {res.mcqs.map((m: any, i: number) => (
                <div key={i} style={{ border: "1px solid #e2e8f0", borderRadius: 8, padding: 10, marginBottom: 8 }}>
                  <b>Q{i + 1}. {m.q}</b>
                  <ol type="A" style={{ margin: "6px 0" }}>{m.options.map((o: string, j: number) => <li key={j}>{o}</li>)}</ol>
                  <small style={{ color: "#166534" }}>Answer: {String.fromCharCode(65 + m.answer)} — {m.explain}</small>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------------- STUDENT ---------------- */
function StudentDashboard({ me, semesters, setView, refresh, setMsg }: any) {
  const [ann, setAnn] = useState<any[]>([]);
  const [notes, setNotes] = useState<any[]>([]);
  const [groups, setGroups] = useState<any[]>([]);
  const [attempts, setAttempts] = useState<any[]>([]);
  const [progress, setProgress] = useState<string[]>([]);
  useEffect(() => {
    (async () => {
      try { setAnn((await api("/api/announcements")).announcements || []); } catch {}
      try { setNotes((await api("/api/notifications")).notifications || []); } catch {}
      try { setGroups((await api("/api/whatsapp")).groups || []); } catch {}
      try { setAttempts((await api("/api/attempts")).attempts || []); } catch {}
      try { setProgress((await api("/api/progress")).studiedMaterialIds || []); } catch {}
    })();
  }, []);
  const approved = (me.enrollments || []).filter((e: any) => e.status === "APPROVED");
  const pending = (me.enrollments || []).filter((e: any) => e.status === "PENDING");
  const rejected = (me.enrollments || []).filter((e: any) => e.status === "REJECTED");
  const totalSubjects = approved.reduce((n: number, e: any) => n + (e.semester?.subjects?.length || 0), 0);
  return (
    <div>
      <h2 style={{ color: "#0b2a5b" }}>Welcome, {me.user.name} 👋</h2>
      <div className="card" style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
        {me.user.avatarUrl
          ? <img src={me.user.avatarUrl} alt="Profile picture" style={{ width: 64, height: 64, borderRadius: "50%", objectFit: "cover" }} />
          : <div style={{ width: 64, height: 64, borderRadius: "50%", background: "#0b2a5b", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 26, fontWeight: 800 }}>{me.user.name.charAt(0)}</div>}
        <div>
          <b>{me.user.name}</b> • {me.user.email}<br />
          📞 {me.user.phone} • 💬 {me.user.whatsapp}<br />
          {approved.length > 0 ? <>Enrolled: <b>{approved.map((e: any) => e.semester.name).join(", ")}</b> <span className="badge badge-approved">Approved</span></> : "Not enrolled in any semester yet."}
          {pending.length > 0 && <> • <span className="badge badge-pending">Pending: {pending.map((e: any) => e.semester.name).join(", ")}</span></>}
          {rejected.length > 0 && <> • <span className="badge badge-rejected">Rejected: {rejected.map((e: any) => e.semester.name).join(", ")}</span></>}
        </div>
      </div>
      <div className="grid grid-3">
        <div className="stat"><b>{approved.length}</b><span>Approved semesters</span></div>
        <div className="stat"><b>{totalSubjects}</b><span>Available subjects</span></div>
        <div className="stat"><b>{progress.length}</b><span>Materials studied</span></div>
        <div className="stat"><b>{attempts.length}</b><span>Quizzes taken</span></div>
        <div className="stat"><b>{attempts.length ? Math.round((attempts.reduce((s: number, a: any) => s + a.score / Math.max(a.total, 1), 0) / attempts.length) * 100) : 0}%</b><span>Average quiz score</span></div>
        <div className="stat"><b>{notes.filter((n: any) => !n.is_read).length}</b><span>Unread notifications</span></div>
      </div>
      {groups.length > 0 && (
        <div className="card"><b>WhatsApp groups</b><br />{groups.map((g: any) => <span key={g.id} style={{ marginRight: 12 }}><a href={g.link} target="_blank" rel="noreferrer">Join {g.semester?.name} group ↗</a></span>)}</div>
      )}
      <div className="card">
        <b>Request semester enrollment</b>
        <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
          {semesters.map((s: any) => {
            const enr = (me.enrollments || []).find((e: any) => e.semester.id === s.id);
            return (
              <button key={s.id} className="btn btn-ghost" disabled={!!enr}
                onClick={async () => {
                  try { await api("/api/enrollments", { method: "POST", body: JSON.stringify({ semesterId: s.id }) }); setMsg({ type: "ok", text: `Enrollment request sent for ${s.name}. Wait for admin approval.` }); await refresh(); }
                  catch (e: any) { setMsg({ type: "error", text: e.message }); }
                }}>
                {s.name} {enr ? `— ${enr.status}` : "— Request"}
              </button>
            );
          })}
        </div>
        <p style={{ fontSize: 13, color: "#64748b" }}>Courses, materials and quizzes unlock only after the admin approves your enrollment.</p>
      </div>
      <div className="grid grid-2">
        <div className="card">
          <b>Announcements</b>
          {ann.slice(0, 4).map((a: any) => <div key={a.id} style={{ marginTop: 8 }}><b>{a.title}</b><br /><small>{a.body}</small></div>)}
          {ann.length === 0 && <p style={{ color: "#64748b" }}>No announcements yet.</p>}
        </div>
        <div className="card">
          <b>Recent quiz results</b>
          {attempts.slice(0, 4).map((a: any) => <div key={a.id} style={{ marginTop: 8 }}>{a.quiz?.title} — <b>{a.score}/{a.total}</b> {a.passed ? <span className="badge badge-approved">Passed</span> : <span className="badge badge-rejected">Failed</span>}</div>)}
          {attempts.length === 0 && <p style={{ color: "#64748b" }}>No quiz attempts yet. <a href="#" onClick={(e) => { e.preventDefault(); setView("quizzes"); }}>Take a quiz</a></p>}
        </div>
      </div>
    </div>
  );
}

function SubjectPicker({ me, semesters, onPick }: any) {
  const approved = (me.enrollments || []).filter((e: any) => e.status === "APPROVED");
  if (!approved.length) return <div className="card">Your enrollment is not approved yet. Request a semester from the Dashboard and wait for admin approval.</div>;
  return (
    <div className="grid grid-2">
      {approved.flatMap((e: any) => (e.semester.subjects || []).map((s: any) => (
        <button key={s.id} className="card" style={{ textAlign: "left", cursor: "pointer" }} onClick={() => onPick(s, e.semester)}>
          <b style={{ color: "#0b2a5b", fontSize: 17 }}>{s.name}</b><br /><small style={{ color: "#64748b" }}>{e.semester.name}</small>
        </button>
      )))}
    </div>
  );
}

function StudentCoursesView({ me, semesters, setMsg }: any) {
  const [picked, setPicked] = useState<any>(null);
  const [materials, setMaterials] = useState<any[]>([]);
  const [studied, setStudied] = useState<string[]>([]);
  const [f, setF] = useState({ title: "", kind: "PDF", url: "", description: "" });
  const load = useCallback(async (subjectId: string) => {
    const d = await api(`/api/materials?subjectId=${subjectId}`); setMaterials(d.materials || []);
    const p = await api("/api/progress"); setStudied(p.studiedMaterialIds || []);
  }, []);
  useEffect(() => { if (picked) load(picked.id); }, [picked, load]);
  if (!picked) return (<div><h2 style={{ color: "#0b2a5b" }}>My Courses</h2><SubjectPicker me={me} semesters={semesters} onPick={(s: any) => setPicked(s)} /></div>);
  return (
    <div>
      <button className="btn btn-ghost" onClick={() => setPicked(null)}>← All subjects</button>
      <h2 style={{ color: "#0b2a5b" }}>{picked.name}</h2>
      {materials.length === 0 && <div className="card">No study material uploaded for this subject yet.</div>}
      {materials.map((m: any) => (
        <div key={m.id} className="card">
          <span className="badge badge-info">{KIND_LABEL[m.kind] || m.kind}</span> <b>{m.title}</b>
          <p style={{ margin: "6px 0" }}>{m.description || ""}</p>
          <small style={{ color: "#64748b" }}>By {m.uploadedBy?.name} • {new Date(m.createdAt).toLocaleString()}</small>
          <div style={{ marginTop: 8, display: "flex", gap: 8, flexWrap: "wrap" }}>
            {m.url && <a className="btn btn-light" href={m.url} target="_blank" rel="noreferrer">Open link ↗</a>}
            {m.fileData && <a className="btn btn-light" href={m.fileData} download={m.fileName || "file"}>Download {m.fileName || "file"}</a>}
            <button className="btn btn-green" disabled={studied.includes(m.id)} onClick={async () => {
              await api("/api/progress", { method: "POST", body: JSON.stringify({ materialId: m.id }) });
              setStudied([...studied, m.id]);
            }}>{studied.includes(m.id) ? "✓ Studied" : "Mark studied"}</button>
          </div>
        </div>
      ))}
    </div>
  );
}

function StudentQuizzesView({ me, semesters, setMsg }: any) {
  const [picked, setPicked] = useState<any>(null);
  const [quizzes, setQuizzes] = useState<any[]>([]);
  const [running, setRunning] = useState<any>(null);
  const [attempts, setAttempts] = useState<any[]>([]);
  const load = useCallback(async (subjectId: string) => {
    const d = await api(`/api/quizzes?subjectId=${subjectId}`); setQuizzes(d.quizzes || []);
    const a = await api("/api/attempts"); setAttempts(a.attempts || []);
  }, []);
  useEffect(() => { if (picked) load(picked.id); }, [picked, load]);
  if (running) return <QuizRunner quiz={running} setMsg={setMsg} onDone={() => { setRunning(null); load(picked.id); }} />;
  if (!picked) return (<div><h2 style={{ color: "#0b2a5b" }}>Quizzes &amp; Results</h2><SubjectPicker me={me} semesters={semesters} onPick={(s: any) => setPicked(s)} />
    <div className="card" style={{ marginTop: 16 }}><b>My result history</b>
      {attempts.map((a: any) => <div key={a.id} style={{ marginTop: 6 }}>{a.quiz?.title} ({a.quiz?.subject?.name}) — <b>{a.score}/{a.total}</b> {a.passed ? <span className="badge badge-approved">Passed</span> : <span className="badge badge-rejected">Failed</span>} <small style={{ color: "#64748b" }}>{new Date(a.createdAt).toLocaleString()}</small></div>)}
      {attempts.length === 0 && <p style={{ color: "#64748b" }}>No attempts yet.</p>}
    </div></div>);
  return (
    <div>
      <button className="btn btn-ghost" onClick={() => setPicked(null)}>← All subjects</button>
      <h2 style={{ color: "#0b2a5b" }}>{picked.name} — Quizzes</h2>
      {quizzes.length === 0 && <div className="card">No quizzes for this subject yet.</div>}
      {quizzes.map((q: any) => (
        <div key={q.id} className="card">
          <b>{q.title}</b><br />
          <small style={{ color: "#64748b" }}>{q.questions?.length || 0} questions • {q.durationMin} min • Total {q.totalMarks} • Passing {q.passingMarks} • By {q.createdBy?.name}</small>
          <div style={{ marginTop: 8 }}><button className="btn" onClick={async () => {
            try { const d = await api(`/api/quizzes?id=${q.id}`); setRunning(d.quiz); }
            catch (e: any) { setMsg({ type: "error", text: e.message }); }
          }}>Start test</button></div>
        </div>
      ))}
    </div>
  );
}

function QuizRunner({ quiz, setMsg, onDone }: any) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [timeLeft, setTimeLeft] = useState(quiz.durationMin * 60);
  const [result, setResult] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const submit = useCallback(async () => {
    if (busy || result) return;
    setBusy(true);
    try {
      const d = await api("/api/attempts", { method: "POST", body: JSON.stringify({ quizId: quiz.id, answers: Object.entries(answers).map(([questionId, chosen]) => ({ questionId, chosen })) }) });
      setResult(d);
    } catch (e: any) { setMsg({ type: "error", text: e.message }); }
    setBusy(false);
  }, [answers, busy, result, quiz.id]);
  useEffect(() => {
    if (result) return;
    const t = setInterval(() => {
      setTimeLeft((s: number) => {
        if (s <= 1) { clearInterval(t); submit(); return 0; }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [result, submit]);
  const mm = Math.floor(timeLeft / 60), ss = timeLeft % 60;
  if (result) {
    const att = result.attempt;
    return (
      <div>
        <h2 style={{ color: "#0b2a5b" }}>Result — {quiz.title}</h2>
        <div className={`alert ${result.passed ? "alert-ok" : "alert-error"}`} style={{ fontSize: 18 }}>
          You scored <b>{att.score} / {att.total}</b> — {result.passed ? "Passed ✅" : "Failed ❌"} (passing: {quiz.passingMarks})
        </div>
        {att.review?.map((r: any, i: number) => (
          <div key={i} className="card" style={{ borderLeft: `4px solid ${r.correct ? "#15803d" : "#b91c1c"}` }}>
            <b>Q{i + 1}. {r.text}</b>
            <div style={{ marginTop: 6 }}>{Object.entries(r.options).map(([k, v]: any) => (
              <div key={k} style={{ color: k === r.correctAnswer ? "#166534" : k === r.chosen ? "#991b1b" : "#334155" }}>
                {k}. {v} {k === r.correctAnswer ? "✓ correct" : k === r.chosen ? "✗ your answer" : ""}
              </div>
            ))}</div>
          </div>
        ))}
        <button className="btn" onClick={onDone}>Back to quizzes</button>
      </div>
    );
  }
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h2 style={{ color: "#0b2a5b" }}>{quiz.title}</h2>
        <span className="badge badge-pending" style={{ fontSize: 16 }}>⏱ {mm}:{String(ss).padStart(2, "0")}</span>
      </div>
      <p style={{ color: "#64748b" }}>Auto-submits when time runs out. {quiz.questions?.length} questions.</p>
      {quiz.questions?.map((q: any, i: number) => (
        <div key={q.id} className="card">
          <b>Q{i + 1}. {q.text}</b>
          {(["A", "B", "C", "D"] as const).map((k) => (
            <label key={k} style={{ display: "flex", gap: 8, alignItems: "center", fontWeight: 400, margin: "6px 0" }}>
              <input type="radio" style={{ width: "auto" }} name={q.id} checked={answers[q.id] === k} onChange={() => setAnswers({ ...answers, [q.id]: k })} />
              {k}. {q["option" + k]}
            </label>
          ))}
        </div>
      ))}
      <button className="btn btn-green" disabled={busy} onClick={submit}>{busy ? "Submitting…" : "Submit test"}</button>
    </div>
  );
}

/* ---------------- TEACHER ---------------- */
function TeacherDashboard({ me }: any) {
  const subjects = (me.assignments || []).map((a: any) => a.subject);
  return (
    <div>
      <h2 style={{ color: "#0b2a5b" }}>Welcome, {me.user.name}</h2>
      <div className="card">
        <b>{me.user.name}</b> • {me.user.email}<br />📞 {me.user.phone}<br />
        {me.user.qualification && <>Qualification: {me.user.qualification}<br /></>}
        {me.user.address && <>Address: {me.user.address}<br /></>}
      </div>
      <div className="card">
        <b>Assigned subjects ({subjects.length})</b>
        {subjects.length === 0 && <p style={{ color: "#64748b" }}>No subjects assigned yet. Ask the admin to assign subjects to you.</p>}
        {subjects.map((s: any) => <div key={s.id} style={{ marginTop: 6 }}>{s.name} <span className="badge badge-info">{s.semester?.name}</span></div>)}
      </div>
    </div>
  );
}

function TeacherSubjectsView({ me, setMsg }: any) {
  const [picked, setPicked] = useState<any>(null);
  const [materials, setMaterials] = useState<any[]>([]);
  const [quizzes, setQuizzes] = useState<any[]>([]);
  const [f, setF] = useState({ title: "", kind: "PDF", url: "", description: "" });
  const [fileName, setFileName] = useState("");
  const [fileData, setFileData] = useState("");
  const [qf, setQf] = useState({ title: "", durationMin: 10, passingMarks: 5 });
  const [qs, setQs] = useState<any[]>([{ text: "", optionA: "", optionB: "", optionC: "", optionD: "", correct: "A" }]);
  const load = useCallback(async (subjectId: string) => {
    const d = await api(`/api/materials?subjectId=${subjectId}`); setMaterials(d.materials || []);
    const q = await api(`/api/quizzes?subjectId=${subjectId}`); setQuizzes(q.quizzes || []);
  }, []);
  useEffect(() => { if (picked) load(picked.id); }, [picked, load]);
  const subjects = (me.assignments || []).map((a: any) => a.subject);
  if (!picked) return (
    <div>
      <h2 style={{ color: "#0b2a5b" }}>My Subjects</h2>
      {subjects.length === 0 && <div className="card">No subjects assigned yet.</div>}
      <div className="grid grid-2">
        {subjects.map((s: any) => (
          <button key={s.id} className="card" style={{ textAlign: "left", cursor: "pointer" }} onClick={() => setPicked(s)}>
            <span style={{ fontSize: 22 }}>📤</span> <b style={{ color: "#0b2a5b", fontSize: 17 }}>{s.name}</b><br /><small style={{ color: "#64748b" }}>{s.semester?.name} • Tap to upload PDF / Slides</small>
          </button>
        ))}
      </div>
    </div>
  );
  return (
    <div>
      <button className="btn btn-ghost" onClick={() => setPicked(null)}>← My subjects</button>
      <h2 style={{ color: "#0b2a5b" }}>{picked.name} — {picked.semester?.name}</h2>
      <button className="btn" style={{ marginBottom: 12 }} onClick={() => document.getElementById("upload-form")?.scrollIntoView({ behavior: "smooth" })}>📤 Upload PDF / Slides</button>
      <div className="card" id="upload-form">
        <b>📤 Upload material</b>
        <form onSubmit={async (e) => {
          e.preventDefault();
          try {
            await api("/api/materials", { method: "POST", body: JSON.stringify({ ...f, subjectId: picked.id, fileData, fileName }) });
            setMsg({ type: "ok", text: "Material uploaded." }); setF({ title: "", kind: "PDF", url: "", description: "" }); setFileData(""); setFileName(""); load(picked.id);
          } catch (e: any) { setMsg({ type: "error", text: e.message }); }
        }}>
          <label>Title</label><input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} required />
          <label>Type</label>
          <select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>
            {Object.keys(KIND_LABEL).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
          </select>
          <label>YouTube / external link (optional)</label><input value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} placeholder="https://…" />
          <label>Upload file (optional, max ~5 MB — PDF, slides, video)</label>
          <input type="file" onChange={(e) => {
            const file = e.target.files?.[0]; if (!file) return;
            const r = new FileReader();
            r.onload = () => { setFileData(String(r.result)); setFileName(file.name); };
            r.readAsDataURL(file);
          }} />
          {fileName && <small>Selected: {fileName}</small>}
          <label>Description</label><textarea rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
          <button className="btn" style={{ marginTop: 10 }}>Upload material</button>
        </form>
      </div>
      {materials.map((m: any) => (
        <div key={m.id} className="card">
          <span className="badge badge-info">{KIND_LABEL[m.kind] || m.kind}</span> <b>{m.title}</b>
          <div style={{ marginTop: 6 }}>
            {m.url && <a href={m.url} target="_blank" rel="noreferrer">Open link ↗</a>}
            {m.fileData && <a className="btn btn-light" style={{ marginLeft: 8, padding: "6px 12px" }} href={m.fileData} download={m.fileName || "file"}>⬇ Download {m.fileName || "file"}</a>}
            <button className="btn btn-danger" style={{ marginLeft: 8, padding: "6px 12px" }} onClick={async () => {
              if (!confirm("Delete this material?")) return;
              await api(`/api/materials?id=${m.id}`, { method: "DELETE" }); load(picked.id);
            }}>Delete</button>
          </div>
        </div>
      ))}
      <div className="card">
        <b>Create MCQ test / quiz</b>
        <label>Quiz title</label><input value={qf.title} onChange={(e) => setQf({ ...qf, title: e.target.value })} placeholder="e.g. Anatomy Quiz 1" />
        <div style={{ display: "flex", gap: 8 }}>
          <div style={{ flex: 1 }}><label>Duration (min)</label><input type="number" value={qf.durationMin} onChange={(e) => setQf({ ...qf, durationMin: Number(e.target.value) })} /></div>
          <div style={{ flex: 1 }}><label>Passing marks</label><input type="number" value={qf.passingMarks} onChange={(e) => setQf({ ...qf, passingMarks: Number(e.target.value) })} /></div>
        </div>
        {qs.map((q, i) => (
          <div key={i} style={{ border: "1px solid #e2e8f0", borderRadius: 8, padding: 10, marginTop: 10 }}>
            <b>Question {i + 1}</b>
            <input value={q.text} onChange={(e) => { const c = [...qs]; c[i].text = e.target.value; setQs(c); }} placeholder="Question text" />
            {(["A", "B", "C", "D"] as const).map((k) => (
              <input key={k} value={q["option" + k]} onChange={(e) => { const c = [...qs]; c[i]["option" + k] = e.target.value; setQs(c); }} placeholder={`Option ${k}`} />
            ))}
            <label>Correct answer</label>
            <select value={q.correct} onChange={(e) => { const c = [...qs]; c[i].correct = e.target.value; setQs(c); }}>
              <option>A</option><option>B</option><option>C</option><option>D</option>
            </select>
          </div>
        ))}
        <button className="btn btn-light" style={{ marginTop: 8 }} onClick={() => setQs([...qs, { text: "", optionA: "", optionB: "", optionC: "", optionD: "", correct: "A" }])}>+ Add question</button>
        <button className="btn" style={{ marginTop: 8, marginLeft: 8 }} onClick={async () => {
          try {
            await api("/api/quizzes", { method: "POST", body: JSON.stringify({ title: qf.title, subjectId: picked.id, durationMin: qf.durationMin, totalMarks: qs.length, passingMarks: qf.passingMarks, questions: qs }) });
            setMsg({ type: "ok", text: "Quiz created." }); setQf({ title: "", durationMin: 10, passingMarks: 5 }); setQs([{ text: "", optionA: "", optionB: "", optionC: "", optionD: "", correct: "A" }]); load(picked.id);
          } catch (e: any) { setMsg({ type: "error", text: e.message }); }
        }}>Create quiz</button>
      </div>
      <div className="card">
        <b>Quizzes in this subject</b>
        {quizzes.map((q: any) => <div key={q.id} style={{ marginTop: 6 }}>{q.title} — {q.questions?.length || 0} questions • {q.durationMin} min</div>)}
        {quizzes.length === 0 && <p style={{ color: "#64748b" }}>No quizzes yet.</p>}
      </div>
    </div>
  );
}

/* ---------------- ADMIN ---------------- */
function AdminDashboard({ me, setView }: any) {
  const [stats, setStats] = useState<any>(null);
  useEffect(() => { api("/api/admin").then(setStats).catch(() => {}); }, []);
  return (
    <div>
      <h2 style={{ color: "#0b2a5b" }}>Admin Overview</h2>
      {stats && (
        <div className="grid grid-3">
          <div className="stat"><b>{stats.counts.students}</b><span>Students</span></div>
          <div className="stat"><b>{stats.counts.teachers}</b><span>Teachers</span></div>
          <div className="stat"><b>{stats.counts.pendingEnrollments}</b><span>Pending enrollments</span></div>
          <div className="stat"><b>{stats.counts.quizzes}</b><span>Quizzes</span></div>
          <div className="stat"><b>{stats.counts.materials}</b><span>Materials</span></div>
          <div className="stat"><b>{stats.mail?.configured ? "✓ On" : "✗ Off"}</b><span>Real email OTP (SMTP)</span></div>
        </div>
      )}
      {stats && !stats.mail?.configured && (
        <div className="alert alert-warn"><b>No mail server connected.</b> OTP codes are shown on screen for testing. To send real emails, set SMTP env vars in Railway (see DEPLOY.md): Gmail App Password → SMTP_USER / SMTP_PASS.</div>
      )}
      {stats && !stats.aiLive && (
        <div className="alert alert-info">AI Tutor is running on the built-in study bank. Set GEMINI_API_KEY in Railway for live AI answers.</div>
      )}
      <div className="card">
        <b>Quick actions</b>
        <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
          <button className="btn" onClick={() => setView("enrollments")}>Review enrollments</button>
          <button className="btn" onClick={() => setView("teachers")}>Add teacher</button>
          <button className="btn" onClick={() => setView("students")}>Manage students</button>
          <button className="btn" onClick={() => setView("announcements")}>New announcement</button>
          <button className="btn" onClick={() => setView("upload")}>📤 Upload material</button>
        </div>
      </div>
      {stats?.recentAttempts?.length > 0 && (
        <div className="card"><b>Recent quiz attempts</b>
          {stats.recentAttempts.map((a: any) => <div key={a.id} style={{ marginTop: 6 }}>{a.student?.name} — {a.quiz?.title}: <b>{a.score}/{a.total}</b> {a.passed ? "✅" : "❌"}</div>)}
        </div>
      )}
    </div>
  );
}

function StudentsView({ setMsg }: any) {
  const [q, setQ] = useState("");
  const [list, setList] = useState<any[]>([]);
  const load = useCallback(async () => {
    const d = await api(`/api/students${q ? `?q=${encodeURIComponent(q)}` : ""}`); setList(d.students || []);
  }, [q]);
  useEffect(() => { load(); }, [load]);
  return (
    <div>
      <h2 style={{ color: "#0b2a5b" }}>Students ({list.length})</h2>
      <input placeholder="Search by name, Gmail or phone…" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="card" style={{ marginTop: 12, overflowX: "auto" }}>
        <table><thead><tr><th>Name</th><th>Gmail</th><th>Phone / WhatsApp</th><th>Semester</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>{list.map((s: any) => (
            <tr key={s.id}>
              <td>{s.name}<br /><small style={{ color: "#64748b" }}>{s.isVerified ? "✓ Verified" : "Unverified"}</small></td>
              <td>{s.email}</td>
              <td>{s.phone}<br />{s.whatsapp}</td>
              <td>{(s.enrollments || []).map((e: any) => <div key={e.id}>{e.semester.name} — <span className={`badge badge-${e.status.toLowerCase()}`}>{e.status}</span></div>)}</td>
              <td>{s.isActive ? <span className="badge badge-approved">Active</span> : <span className="badge badge-rejected">Deactivated</span>}</td>
              <td><button className="btn btn-ghost" style={{ padding: "6px 10px" }} onClick={async () => {
                try { await api("/api/students", { method: "PATCH", body: JSON.stringify({ id: s.id, isActive: !s.isActive }) }); setMsg({ type: "ok", text: s.isActive ? "Student deactivated." : "Student activated." }); load(); }
                catch (e: any) { setMsg({ type: "error", text: e.message }); }
              }}>{s.isActive ? "Deactivate" : "Activate"}</button>
              <button className="btn btn-ghost" style={{ padding: "6px 10px", color: "#b91c1c", marginLeft: 6 }} onClick={async () => {
                if (!confirm(`Delete student ${s.name} (${s.email}) permanently? This cannot be undone.`)) return;
                try { await api(`/api/students?id=${s.id}`, { method: "DELETE" }); setMsg({ type: "ok", text: "Student deleted." }); load(); }
                catch (e: any) { setMsg({ type: "error", text: e.message }); }
              }}>Delete</button></td>
            </tr>
          ))}</tbody></table>
        {list.length === 0 && <p style={{ color: "#64748b" }}>No students registered yet.</p>}
      </div>
    </div>
  );
}

function TeachersView({ semesters, setMsg }: any) {
  const [list, setList] = useState<any[]>([]);
  const [f, setF] = useState({ name: "", email: "", phone: "", whatsapp: "", password: "", qualification: "", address: "" });
  const [sel, setSel] = useState<string[]>([]);
  const load = useCallback(async () => { const d = await api("/api/teachers"); setList(d.teachers || []); }, []);
  useEffect(() => { load(); }, [load]);
  const allSubjects = semesters.flatMap((s: any) => s.subjects.map((sub: any) => ({ ...sub, semName: s.name })));
  return (
    <div>
      <h2 style={{ color: "#0b2a5b" }}>Teachers</h2>
      <form className="card" onSubmit={async (e) => {
        e.preventDefault();
        try {
          await api("/api/teachers", { method: "POST", body: JSON.stringify({ ...f, subjectIds: sel }) });
          setMsg({ type: "ok", text: "Teacher added." }); setF({ name: "", email: "", phone: "", whatsapp: "", password: "", qualification: "", address: "" }); setSel([]); load();
        } catch (e: any) { setMsg({ type: "error", text: e.message }); }
      }}>
        <b>Add teacher</b>
        <label>Full name</label><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required />
        <label>Gmail</label><input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />
        <label>Phone</label><input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
        <label>WhatsApp</label><input value={f.whatsapp} onChange={(e) => setF({ ...f, whatsapp: e.target.value })} />
        <label>Temporary password</label><input type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required />
        <label>Qualification / lecture details</label><input value={f.qualification} onChange={(e) => setF({ ...f, qualification: e.target.value })} />
        <label>Address</label><input value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} />
        <label>Assign subjects</label>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {allSubjects.map((s: any) => (
            <button type="button" key={s.id} className={`btn ${sel.includes(s.id) ? "" : "btn-light"}`} style={{ padding: "6px 10px" }}
              onClick={() => setSel(sel.includes(s.id) ? sel.filter((x) => x !== s.id) : [...sel, s.id])}>
              {s.name} ({s.semName})
            </button>
          ))}
        </div>
        <button className="btn" style={{ marginTop: 12 }}>Add teacher</button>
      </form>
      {list.map((t: any) => (
        <div key={t.id} className="card">
          <b>{t.name}</b> • {t.email} • {t.phone}<br />
          <small style={{ color: "#64748b" }}>{t.qualification || ""} {t.isActive ? "" : "— DEACTIVATED"}</small><br />
          Assigned: {(t.assignments || []).map((a: any) => `${a.subject.name} (${a.subject.semester?.name})`).join(", ") || "None"}
          {t.description && <div style={{ marginTop: 6 }}>{t.description}</div>}
          {t.cvName && <div style={{ marginTop: 6 }}><a className="btn btn-light" style={{ padding: "6px 12px" }} href={`/api/cv?userId=${t.id}`}>📄 Download CV ({t.cvName})</a></div>}
          <div style={{ marginTop: 8 }}>
            <button className="btn btn-ghost" style={{ padding: "6px 10px" }} onClick={async () => {
              try { await api("/api/teachers", { method: "PATCH", body: JSON.stringify({ id: t.id, isActive: !t.isActive }) }); setMsg({ type: "ok", text: t.isActive ? "Teacher deactivated." : "Teacher activated." }); load(); }
              catch (e: any) { setMsg({ type: "error", text: e.message }); }
            }}>{t.isActive ? "Deactivate" : "Activate"}</button>
            <button className="btn btn-ghost" style={{ padding: "6px 10px", color: "#b91c1c", marginLeft: 6 }} onClick={async () => {
              if (!confirm(`Delete teacher ${t.name} (${t.email}) permanently? This cannot be undone.`)) return;
              try { await api(`/api/teachers?id=${t.id}`, { method: "DELETE" }); setMsg({ type: "ok", text: "Teacher deleted." }); load(); }
              catch (e: any) { setMsg({ type: "error", text: e.message }); }
            }}>Delete</button>
          </div>
        </div>
      ))}
      {list.length === 0 && <p style={{ color: "#64748b" }}>No teachers yet.</p>}
    </div>
  );
}

function EnrollmentsView({ setMsg, refresh }: any) {
  const [list, setList] = useState<any[]>([]);
  const load = useCallback(async () => { const d = await api("/api/enrollments"); setList(d.enrollments || []); }, []);
  useEffect(() => { load(); }, [load]);
  const decide = async (id: string, status: string) => {
    try { await api("/api/enrollments", { method: "PATCH", body: JSON.stringify({ id, status }) }); setMsg({ type: "ok", text: `Enrollment ${status.toLowerCase()}.` }); load(); refresh(); }
    catch (e: any) { setMsg({ type: "error", text: e.message }); }
  };
  return (
    <div>
      <h2 style={{ color: "#0b2a5b" }}>Enrollment Requests</h2>
      {list.length === 0 && <div className="card">No enrollment requests yet.</div>}
      {list.map((e: any) => (
        <div key={e.id} className="card">
          <b>{e.user.name}</b> ({e.user.email}) — {e.semester.name} <span className={`badge badge-${e.status.toLowerCase()}`}>{e.status}</span><br />
          <small style={{ color: "#64748b" }}>📞 {e.user.phone} • 💬 {e.user.whatsapp} • {new Date(e.createdAt).toLocaleString()}</small>
          {e.status === "PENDING" && (
            <div style={{ marginTop: 8, display: "flex", gap: 8 }}>
              <button className="btn btn-green" onClick={() => decide(e.id, "APPROVED")}>Approve</button>
              <button className="btn btn-danger" onClick={() => decide(e.id, "REJECTED")}>Reject</button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function SemestersView({ semesters, setMsg, refresh }: any) {
  const [f, setF] = useState({ name: "", description: "", subjects: "" });
  return (
    <div>
      <h2 style={{ color: "#0b2a5b" }}>Semesters &amp; Subjects</h2>
      {semesters.map((s: any) => (
        <div key={s.id} className="card">
          <b>{s.name}</b>
          <div style={{ marginTop: 6, display: "flex", flexWrap: "wrap", gap: 6 }}>
            {(s.subjects || []).map((sub: any) => <span key={sub.id} className="badge badge-info">{sub.name}</span>)}
          </div>
        </div>
      ))}
      <form className="card" onSubmit={async (e) => {
        e.preventDefault();
        try {
          await api("/api/semesters", { method: "POST", body: JSON.stringify({ name: f.name, description: f.description, subjects: f.subjects.split(",").map((x) => x.trim()).filter(Boolean) }) });
          setMsg({ type: "ok", text: "Semester created." }); setF({ name: "", description: "", subjects: "" }); refresh();
        } catch (e: any) { setMsg({ type: "error", text: e.message }); }
      }}>
        <b>Create new semester</b>
        <label>Name</label><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Semester 3" required />
        <label>Description</label><input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        <label>Subjects (comma separated)</label><input value={f.subjects} onChange={(e) => setF({ ...f, subjects: e.target.value })} placeholder="Anatomy, Physiology, …" />
        <button className="btn" style={{ marginTop: 10 }}>Create semester</button>
      </form>
    </div>
  );
}

function WhatsAppView({ semesters, setMsg }: any) {
  const [groups, setGroups] = useState<any[]>([]);
  const [f, setF] = useState({ semesterId: "", link: "" });
  const load = useCallback(async () => { const d = await api("/api/whatsapp"); setGroups(d.groups || []); }, []);
  useEffect(() => { load(); }, [load]);
  return (
    <div>
      <h2 style={{ color: "#0b2a5b" }}>WhatsApp Groups</h2>
      <form className="card" onSubmit={async (e) => {
        e.preventDefault();
        try { await api("/api/whatsapp", { method: "POST", body: JSON.stringify(f) }); setMsg({ type: "ok", text: "Group link saved." }); setF({ semesterId: "", link: "" }); load(); }
        catch (e: any) { setMsg({ type: "error", text: e.message }); }
      }}>
        <label>Semester</label>
        <select value={f.semesterId} onChange={(e) => setF({ ...f, semesterId: e.target.value })} required>
          <option value="">Choose…</option>
          {semesters.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <label>WhatsApp group invite link</label><input value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} placeholder="https://chat.whatsapp.com/…" required />
        <button className="btn" style={{ marginTop: 10 }}>Save link</button>
      </form>
      {groups.map((g: any) => <div key={g.id} className="card"><b>{g.semester?.name}</b> — <a href={g.link} target="_blank" rel="noreferrer">{g.link}</a></div>)}
      {groups.length === 0 && <p style={{ color: "#64748b" }}>No group links yet. Links are shown only to approved students of that semester.</p>}
    </div>
  );
}

function ResultsView({ me, setMsg }: any) {
  const [attempts, setAttempts] = useState<any[]>([]);
  useEffect(() => { api("/api/attempts").then((d) => setAttempts(d.attempts || [])).catch((e: any) => setMsg({ type: "error", text: e.message })); }, []);
  const avg = attempts.length ? Math.round(attempts.reduce((s: number, a: any) => s + a.score / Math.max(a.total, 1), 0) / attempts.length * 100) : 0;
  return (
    <div>
      <h2 style={{ color: "#0b2a5b" }}>Quiz Results</h2>
      <div className="grid grid-3">
        <div className="stat"><b>{attempts.length}</b><span>Total attempts</span></div>
        <div className="stat"><b>{avg}%</b><span>Average score</span></div>
        <div className="stat"><b>{attempts.filter((a: any) => a.passed).length}</b><span>Passed</span></div>
      </div>
      <div className="card" style={{ overflowX: "auto" }}>
        <table><thead><tr><th>Student</th><th>Quiz</th><th>Score</th><th>Result</th><th>Date</th></tr></thead>
          <tbody>{attempts.map((a: any) => (
            <tr key={a.id}><td>{a.student?.name}<br /><small>{a.student?.email}</small></td><td>{a.quiz?.title}</td><td><b>{a.score}/{a.total}</b></td><td>{a.passed ? <span className="badge badge-approved">Passed</span> : <span className="badge badge-rejected">Failed</span>}</td><td>{new Date(a.createdAt).toLocaleString()}</td></tr>
          ))}</tbody></table>
        {attempts.length === 0 && <p style={{ color: "#64748b" }}>No quiz attempts yet.</p>}
      </div>
    </div>
  );
}

/* ---------------- MIND MAPS & NOTES ---------------- */
function MindMapsView({ me, semesters, setMsg }: any) {
  const [maps, setMaps] = useState<any[]>([]);
  const [title, setTitle] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [nodes, setNodes] = useState([{ id: "root", label: "Main topic", parentId: null as string | null }]);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const load = useCallback(async () => { const d = await api("/api/mindmaps"); setMaps(d.mindMaps || []); }, []);
  useEffect(() => { load(); }, [load]);
  const allSubjects = semesters.flatMap((s: any) => s.subjects.map((sub: any) => ({ ...sub, semName: s.name })));
  const addNode = (parentId: string | null) => {
    const label = prompt("Branch label:");
    if (!label) return;
    setNodes([...nodes, { id: "n" + Date.now(), label, parentId }]);
  };
  return (
    <div>
      <h2 style={{ color: "#0b2a5b" }}>Mind Maps</h2>
      <div className="card">
        <b>Create a mind map</b>
        <label>Title</label><input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. The Heart" />
        <label>Subject (optional)</label>
        <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
          <option value="">—</option>
          {allSubjects.map((s: any) => <option key={s.id} value={s.id}>{s.name} ({s.semName})</option>)}
        </select>
        <div style={{ marginTop: 10, border: "1px solid #e2e8f0", borderRadius: 8, padding: 10 }}>
          {nodes.filter((n) => !n.parentId).map((root) => (
            <div key={root.id}>
              <b>🧠 {root.label}</b> <button className="btn btn-light" style={{ padding: "4px 8px" }} onClick={() => addNode(root.id)}>+ branch</button>
              {nodes.filter((n) => n.parentId === root.id).map((n) => (
                <div key={n.id} style={{ marginLeft: 24, marginTop: 6 }}>
                  └ {n.label} <button className="btn btn-light" style={{ padding: "4px 8px" }} onClick={() => addNode(n.id)}>+ sub-branch</button>
                  {nodes.filter((x) => x.parentId === n.id).map((x) => <div key={x.id} style={{ marginLeft: 24 }}>└ {x.label}</div>)}
                </div>
              ))}
            </div>
          ))}
        </div>
        <button className="btn" style={{ marginTop: 10 }} onClick={async () => {
          if (!title.trim()) { setMsg({ type: "error", text: "Give the mind map a title." }); return; }
          try {
            await api("/api/mindmaps", { method: "POST", body: JSON.stringify({ title, subjectId, nodes, isShared: me.user.role !== "STUDENT" }) });
            setMsg({ type: "ok", text: "Mind map saved." }); setTitle(""); setNodes([{ id: "root", label: "Main topic", parentId: null }]); load();
          } catch (e: any) { setMsg({ type: "error", text: e.message }); }
        }}>Save mind map</button>
      </div>
      {maps.map((m: any) => {
        const roots = (m.nodes || []).filter((n: any) => !n.parentId);
        const isOpen = open[m.id] !== false;
        return (
          <div key={m.id} className="card">
            <b>{m.title}</b> {m.subject && <span className="badge badge-info">{m.subject.name}</span>} {m.isShared && <span className="badge badge-approved">Shared</span>}
            <small style={{ color: "#64748b" }}> by {m.owner?.name} {m.ownerId === me.user.id ? "(mine)" : ""}</small>
            <button className="btn btn-ghost" style={{ float: "right", padding: "4px 10px" }} onClick={() => setOpen({ ...open, [m.id]: !isOpen })}>{isOpen ? "Collapse" : "Expand"}</button>
            {isOpen && roots.map((r: any) => (
              <div key={r.id} style={{ marginTop: 8 }}>
                <b>🧠 {r.label}</b>
                {(m.nodes || []).filter((n: any) => n.parentId === r.id).map((n: any) => (
                  <div key={n.id} style={{ marginLeft: 24, marginTop: 4 }}>
                    └ {n.label}
                    {(m.nodes || []).filter((x: any) => x.parentId === n.id).map((x: any) => <div key={x.id} style={{ marginLeft: 24 }}>└ {x.label}</div>)}
                  </div>
                ))}
              </div>
            ))}
            {(m.ownerId === me.user.id || me.user.role === "ADMIN") && (
              <button className="btn btn-danger" style={{ marginTop: 8, padding: "6px 12px" }} onClick={async () => {
                if (!confirm("Delete this mind map?")) return;
                await api(`/api/mindmaps?id=${m.id}`, { method: "DELETE" }); load();
              }}>Delete</button>
            )}
          </div>
        );
      })}
      {maps.length === 0 && <p style={{ color: "#64748b" }}>No mind maps yet.</p>}
    </div>
  );
}

function NotesView({ me, semesters, setMsg }: any) {
  const [notes, setNotes] = useState<any[]>([]);
  const [f, setF] = useState({ title: "", body: "", subjectId: "" });
  const [editId, setEditId] = useState<string | null>(null);
  const load = useCallback(async () => { const d = await api("/api/notes"); setNotes(d.notes || []); }, []);
  useEffect(() => { load(); }, [load]);
  const allSubjects = semesters.flatMap((s: any) => s.subjects.map((sub: any) => ({ ...sub, semName: s.name })));
  const save = async (e: any) => {
    e.preventDefault();
    try {
      if (editId) await api("/api/notes", { method: "PATCH", body: JSON.stringify({ id: editId, ...f }) });
      else await api("/api/notes", { method: "POST", body: JSON.stringify(f) });
      setMsg({ type: "ok", text: "Note saved — private to you." });
      setF({ title: "", body: "", subjectId: "" }); setEditId(null); load();
    } catch (e: any) { setMsg({ type: "error", text: e.message }); }
  };
  return (
    <div>
      <h2 style={{ color: "#0b2a5b" }}>My Ideas &amp; Notes</h2>
      <div className="alert alert-info">Private — only you can see these notes.</div>
      <form className="card" onSubmit={save}>
        <label>Title</label><input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="e.g. Revision points — Heart" required />
        <label>Subject (optional)</label>
        <select value={f.subjectId} onChange={(e) => setF({ ...f, subjectId: e.target.value })}>
          <option value="">—</option>
          {allSubjects.map((s: any) => <option key={s.id} value={s.id}>{s.name} ({s.semName})</option>)}
        </select>
        <label>Your idea / note</label><textarea rows={4} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} required />
        <button className="btn" style={{ marginTop: 10 }}>{editId ? "Update note" : "Save note"}</button>
        {editId && <button type="button" className="btn btn-ghost" style={{ marginLeft: 8 }} onClick={() => { setEditId(null); setF({ title: "", body: "", subjectId: "" }); }}>Cancel edit</button>}
      </form>
      {notes.map((n: any) => (
        <div key={n.id} className="card">
          <b>{n.title}</b> {n.subject && <span className="badge badge-info">{n.subject.name}</span>}
          <p style={{ whiteSpace: "pre-wrap" }}>{n.body}</p>
          <small style={{ color: "#64748b" }}>{new Date(n.updatedAt).toLocaleString()}</small>
          <div style={{ marginTop: 8, display: "flex", gap: 8 }}>
            <button className="btn btn-light" style={{ padding: "6px 12px" }} onClick={() => { setEditId(n.id); setF({ title: n.title, body: n.body, subjectId: n.subjectId || "" }); }}>Edit</button>
            <button className="btn btn-danger" style={{ padding: "6px 12px" }} onClick={async () => {
              if (!confirm("Delete this note?")) return;
              await api(`/api/notes?id=${n.id}`, { method: "DELETE" }); load();
            }}>Delete</button>
          </div>
        </div>
      ))}
      {notes.length === 0 && <p style={{ color: "#64748b" }}>No notes yet — write your first idea above.</p>}
    </div>
  );
}
