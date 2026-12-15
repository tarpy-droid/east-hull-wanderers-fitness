import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { initializeApp } from "firebase/app";
import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, signOut
} from "firebase/auth";
import {
  getFirestore, collection, getDocs, addDoc, query, orderBy,
  doc, getDoc, setDoc, writeBatch
} from "firebase/firestore";
import {
  Trophy, Timer, Users, TrendingUp, LogIn, LogOut, Upload,
  UserRound, ShieldCheck, Activity, Footprints, CalendarDays
} from "lucide-react";
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid
} from "recharts";
import "./style.css";
import clubLogo from "./east-hull-logo.png";

const firebaseConfig = {
  apiKey: "AIzaSyAI91F6ZvlQzW2xcIFsf8wjFthtgWURvJM",
  authDomain: "east-hull-wanderers-fitness.firebaseapp.com",
  projectId: "east-hull-wanderers-fitness",
  storageBucket: "east-hull-wanderers-fitness.firebasestorage.app",
  messagingSenderId: "154061014971",
  appId: "1:154061014971:web:ef4336cc33aabe0e30a69e",
  measurementId: "G-VNCM59PLNK"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const groups = ["Under 9s", "Under 10s", "Under 11s", "Under 12s", "Under 13s", "Under 16s", "Under 18s", "Mens", "Coaches"];
const admins = (import.meta.env.VITE_ADMIN_EMAILS || "").split(",").map(x => x.trim().toLowerCase()).filter(Boolean);

const dateToday = () => new Date().toISOString().slice(0, 10);
const formatDuration = seconds => {
  const n = Number(seconds) || 0;
  const mins = Math.floor(n / 60);
  const secs = n % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
};
const toSeconds = value => {
  if (!value) return 0;
  const parts = String(value).split(":").map(Number);
  if (parts.length === 2) return (parts[0] || 0) * 60 + (parts[1] || 0);
  if (parts.length === 3) return (parts[0] || 0) * 3600 + (parts[1] || 0) * 60 + (parts[2] || 0);
  return Number(value) || 0;
};

function App() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [runners, setRunners] = useState([]);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState("home");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [authMode, setAuthMode] = useState("login");
  const [authForm, setAuthForm] = useState({ name: "", email: "", password: "", group: groups[0] });
  const [runForm, setRunForm] = useState({ distanceKm: "1", duration: "10:00", date: dateToday(), notes: "" });
  const [childForm, setChildForm] = useState({ name: "", group: groups[0] });

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async current => {
      setUser(current);
      if (current) {
        try {
          const snap = await getDoc(doc(db, "users", current.uid));
          setProfile(snap.exists() ? snap.data() : { name: current.email, email: current.email });
        } catch (e) {
          setMessage(e.message);
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const loadData = async () => {
    try {
      const [runnerSnap, resultSnap] = await Promise.all([
        getDocs(collection(db, "runners")),
        getDocs(query(collection(db, "results"), orderBy("date", "desc")))
      ]);
      setRunners(runnerSnap.docs.map(d => ({ id: d.id, ...d.data() })));
      setResults(resultSnap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (e) {
      try {
        const [runnerSnap, resultSnap] = await Promise.all([getDocs(collection(db, "runners")), getDocs(collection(db, "results"))]);
        setRunners(runnerSnap.docs.map(d => ({ id: d.id, ...d.data() })));
        setResults(resultSnap.docs.map(d => ({ id: d.id, ...d.data() })));
      } catch (err) { setMessage("Couldn't load club data. Check Firestore rules: " + err.message); }
    }
  };

  useEffect(() => { if (user) loadData(); }, [user]);

  const isAdmin = Boolean(user && admins.includes(user.email?.toLowerCase()));
  const myRunner = runners.find(r => r.userId === user?.uid);
  const myChildren = runners.filter(r => r.parentUid === user?.uid);
  const myResults = results.filter(r => r.runnerId === myRunner?.id || r.userId === user?.uid);
  const totalKm = results.reduce((sum, r) => sum + Number(r.distanceKm || 0), 0);
  const totalMinutes = results.reduce((sum, r) => sum + Number(r.durationSeconds || 0) / 60, 0);
  const activeRunners = new Set(results.map(r => r.runnerId || r.userId).filter(Boolean)).size;

  const runnerStats = runner => {
    const rows = results.filter(r => r.runnerId === runner.id || r.userId === runner.userId);
    return { km: rows.reduce((s, r) => s + Number(r.distanceKm || 0), 0), runs: rows.length, minutes: rows.reduce((s, r) => s + Number(r.durationSeconds || 0) / 60, 0) };
  };

  const leaderboard = useMemo(() => runners.map(r => ({ ...r, ...runnerStats(r) })).sort((a, b) => b.km - a.km), [runners, results]);

  const handleAuth = async e => {
    e.preventDefault(); setBusy(true); setMessage("");
    try {
      if (authMode === "register") {
        const credential = await createUserWithEmailAndPassword(auth, authForm.email.trim(), authForm.password);
        await setDoc(doc(db, "users", credential.user.uid), { name: authForm.name.trim(), email: authForm.email.trim().toLowerCase(), group: authForm.group, createdAt: new Date().toISOString() });
        await addDoc(collection(db, "runners"), { name: authForm.name.trim(), group: authForm.group, userId: credential.user.uid, createdAt: new Date().toISOString() });
        setMessage("Account created. Welcome to East Hull Wanderers Fitness!");
      } else await signInWithEmailAndPassword(auth, authForm.email.trim(), authForm.password);
    } catch (e) { setMessage(e.message); }
    finally { setBusy(false); }
  };

  const submitRun = async e => {
    e.preventDefault();
    if (!user || !myRunner) { setMessage("Please create/sign in to a runner account first."); return; }
    const distanceKm = Number(runForm.distanceKm);
    const durationSeconds = toSeconds(runForm.duration);
    if (!(distanceKm > 0) || !(durationSeconds > 0)) { setMessage("Enter a valid distance and run time."); return; }
    setBusy(true); setMessage("");
    try {
      await addDoc(collection(db, "results"), {
        runnerId: myRunner.id, userId: user.uid, runnerName: myRunner.name, group: myRunner.group,
        distanceKm, durationSeconds, date: runForm.date || dateToday(), notes: runForm.notes.trim(),
        createdAt: new Date().toISOString()
      });
      setMessage("Run submitted successfully!");
      setRunForm({ distanceKm: "1", duration: "10:00", date: dateToday(), notes: "" });
      await loadData();
    } catch (e) { setMessage(e.message); }
    finally { setBusy(false); }
  };

  const addChild = async e => {
    e.preventDefault();
    if (!user || !childForm.name.trim()) return;
    setBusy(true);
    try {
      await addDoc(collection(db, "runners"), { name: childForm.name.trim(), group: childForm.group, parentUid: user.uid, createdAt: new Date().toISOString() });
      setChildForm({ name: "", group: groups[0] });
      setMessage("Child runner profile added.");
      await loadData();
    } catch (e) { setMessage(e.message); }
    finally { setBusy(false); }
  };

  const uploadCsv = async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true); setMessage("");
    try {
      const text = await file.text();
      const lines = text.split(/\r?\n/).filter(line => line.trim());
      const headers = lines.shift().split(",").map(h => h.trim().toLowerCase());
      const index = key => headers.findIndex(h => h === key || h.includes(key));
      const nameI = index("name"), groupI = index("group"), distanceI = index("distance"), timeI = index("time"), dateI = index("date");
      const batch = writeBatch(db);
      let count = 0;
      for (const line of lines) {
        const cells = line.split(",").map(c => c.trim().replace(/^"|"$/g, ""));
        const name = cells[nameI >= 0 ? nameI : 0];
        if (!name) continue;
        const group = cells[groupI] || "Mens";
        const distanceKm = Number((cells[distanceI] || "0").replace(/[^\d.]/g, ""));
        const durationSeconds = toSeconds(cells[timeI] || "0");
        const date = cells[dateI] || dateToday();
        const ref = doc(collection(db, "results"));
        batch.set(ref, { runnerName: name, group, distanceKm, durationSeconds, date, imported: true, createdAt: new Date().toISOString() });
        count++;
      }
      await batch.commit();
      setMessage(`Imported ${count} results. Refreshing club data…`);
      await loadData();
    } catch (e) { setMessage("CSV import failed: " + e.message); }
    finally { setBusy(false); e.target.value = ""; }
  };

  const chartData = [...myResults].sort((a, b) => String(a.date).localeCompare(String(b.date))).map(r => ({ date: r.date, km: Number(r.distanceKm || 0) }));

  if (loading) return <main className="app-shell"><p>Loading East Hull Wanderers Fitness…</p></main>;

  return <div className="app-shell">
    <header className="topbar">
      <div className="brand">
        <img className="brand-logo" src={clubLogo} alt="East Hull Wanderers FC badge" />
        <div><strong>East Hull Wanderers</strong><span>Fitness Club</span></div>
      </div>
      <nav className="nav-links">
        {["home", "leaderboard", "profile"].map(p => <button key={p} className={page === p ? "nav-active" : ""} onClick={() => setPage(p)}>{p === "home" ? "Home" : p === "leaderboard" ? "Leaderboards" : "My Profile"}</button>)}
        {isAdmin && <button onClick={() => setPage("admin")}>Admin</button>}
      </nav>
      {user ? <button className="btn-secondary" onClick={() => signOut(auth)}><LogOut size={16}/> Sign out</button> : <button className="btn-primary" onClick={() => setPage("login")}><LogIn size={16}/> Sign in</button>}
    </header>

    {message && <div className="notice" role="status">{message}<button onClick={() => setMessage("")}>×</button></div>}

    {page === "home" && <>
      <section className="hero">
        <div><p className="eyebrow">FROM THE ESTUARY, WE RISE</p><h1>Stronger together.<br/>One run at a time.</h1><p>Track your runs, challenge your teammates and help East Hull Wanderers go further.</p>
          <div className="hero-actions"><button className="btn-primary" onClick={() => user ? setPage("profile") : setPage("login")}>{user ? "Log a run" : "Join the club"}</button><button className="btn-secondary" onClick={() => setPage("leaderboard")}>View leaderboard</button></div>
        </div>
        <img className="hero-logo" src={clubLogo} alt="East Hull Wanderers club badge"/>
      </section>
      <section className="stats-grid">
        <Stat icon={<Footprints/>} label="Total distance" value={`${totalKm.toFixed(1)} km`}/>
        <Stat icon={<Timer/>} label="Time running" value={`${Math.round(totalMinutes)} mins`}/>
        <Stat icon={<Activity/>} label="Runs logged" value={results.length}/>
        <Stat icon={<Users/>} label="Active runners" value={activeRunners}/>
      </section>
      <section className="content-grid">
        <div className="panel"><div className="section-heading"><h2><TrendingUp size={20}/> Club leaderboard</h2><button onClick={() => setPage("leaderboard")}>See all</button></div><Leaderboard rows={leaderboard.slice(0, 5)}/></div>
        <div className="panel"><div className="section-heading"><h2><CalendarDays size={20}/> Latest runs</h2></div>{results.slice(0, 6).map(r => <div className="activity-row" key={r.id}><div><strong>{r.runnerName || "Runner"}</strong><span>{r.date} · {r.group || "Club"}</span></div><strong>{Number(r.distanceKm || 0).toFixed(1)} km <small>{formatDuration(r.durationSeconds)}</small></strong></div>)}{!results.length && <p>No runs logged yet. Be the first!</p>}</div>
      </section>
    </>}

    {page === "login" && <section className="panel auth-panel"><h1>{authMode === "login" ? "Welcome back" : "Join the club"}</h1><p>East Hull Wanderers Fitness</p><form onSubmit={handleAuth} className="form-stack">
      {authMode === "register" && <><label>Full name<input required value={authForm.name} onChange={e => setAuthForm({...authForm, name:e.target.value})}/></label><label>Age group<select value={authForm.group} onChange={e => setAuthForm({...authForm, group:e.target.value})}>{groups.map(g => <option key={g}>{g}</option>)}</select></label></>}
      <label>Email<input type="email" required value={authForm.email} onChange={e => setAuthForm({...authForm, email:e.target.value})}/></label>
      <label>Password<input type="password" required minLength="6" value={authForm.password} onChange={e => setAuthForm({...authForm, password:e.target.value})}/></label>
      <button className="btn-primary" disabled={busy}>{busy ? "Please wait…" : authMode === "login" ? "Sign in" : "Create account"}</button>
    </form><button className="text-button" onClick={() => setAuthMode(authMode === "login" ? "register" : "login")}>{authMode === "login" ? "New here? Create an account" : "Already registered? Sign in"}</button></section>}

    {page === "leaderboard" && <section className="panel"><div className="section-heading"><h1><Trophy/> Club leaderboard</h1></div><Leaderboard rows={leaderboard}/><h2>Group leaderboards</h2>{groups.map(g => <div key={g}><h3>{g}</h3><Leaderboard rows={leaderboard.filter(r => r.group === g)}/></div>)}</section>}

    {page === "profile" && <section className="profile-layout"><div className="panel profile-card"><UserRound size={36}/><h1>{profile?.name || user?.email}</h1><p>{profile?.group || myRunner?.group || "Club runner"}</p><div className="profile-stats"><span><strong>{runnerStats(myRunner || {}).km.toFixed(1)}</strong> km</span><span><strong>{runnerStats(myRunner || {}).runs}</strong> runs</span><span><strong>{Math.round(runnerStats(myRunner || {}).minutes)}</strong> minutes</span></div></div>
      <div className="panel"><h2><Activity/> Log a run</h2>{!myRunner && <p>Your own runner profile wasn't found. Register a new runner account or ask an administrator to link your profile.</p>}<form className="form-stack" onSubmit={submitRun}><label>Distance (km)<input type="number" min="0.1" step="0.1" required value={runForm.distanceKm} onChange={e => setRunForm({...runForm,distanceKm:e.target.value})}/></label><label>Time (mm:ss or hh:mm:ss)<input required value={runForm.duration} onChange={e => setRunForm({...runForm,duration:e.target.value})}/></label><label>Date<input type="date" value={runForm.date} onChange={e => setRunForm({...runForm,date:e.target.value})}/></label><label>Notes (optional)<input value={runForm.notes} onChange={e => setRunForm({...runForm,notes:e.target.value})}/></label><button className="btn-primary" disabled={busy || !myRunner}>Submit run</button></form></div>
      <div className="panel"><h2><TrendingUp/> My distance progress</h2>{chartData.length ? <div className="chart"><ResponsiveContainer width="100%" height={260}><LineChart data={chartData}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="date"/><YAxis/><Tooltip/><Line type="monotone" dataKey="km" stroke="#65218b" strokeWidth={3}/></LineChart></ResponsiveContainer></div> : <p>Your progress chart will appear after you log your first run.</p>}</div>
      <div className="panel"><h2><Users/> Child runners</h2><form className="form-stack" onSubmit={addChild}><label>Child's name<input required value={childForm.name} onChange={e => setChildForm({...childForm,name:e.target.value})}/></label><label>Age group<select value={childForm.group} onChange={e => setChildForm({...childForm,group:e.target.value})}>{groups.map(g => <option key={g}>{g}</option>)}</select></label><button className="btn-secondary" disabled={busy}>Add child profile</button></form>{myChildren.map(c => <div className="activity-row" key={c.id}><strong>{c.name}</strong><span>{c.group}</span></div>)}</div>
      </section>}

    {page === "admin" && isAdmin && <section className="panel"><h1><ShieldCheck/> Admin tools</h1><p>Import results from a CSV file. Include columns for runner name, group, distance, time and date.</p><label className="upload-control"><Upload/> Choose CSV file<input type="file" accept=".csv,text/csv" onChange={uploadCsv} disabled={busy}/></label><p className="muted">CSV example header: name,group,distance,time,date</p><h2>Registered runners</h2><Leaderboard rows={leaderboard}/></section>}

    <footer className="footer"><img src={clubLogo} alt="" /><span>East Hull Wanderers Fitness · From the Estuary, We Rise.</span></footer>
  </div>;
}

function Stat({ icon, label, value }) {
  return <div className="stat-card"><div className="stat-icon">{icon}</div><span>{label}</span><strong>{value}</strong></div>;
}

function Leaderboard({ rows }) {
  if (!rows.length) return <p className="empty-state">No runner data yet.</p>;
  return <div className="table-wrap"><table className="leaderboard-table"><thead><tr><th>#</th><th>Runner</th><th>Group</th><th>Runs</th><th>Distance</th></tr></thead><tbody>{rows.map((r, i) => <tr key={r.id || `${r.name}-${i}`}><td>{i + 1}</td><td>{r.name || r.runnerName || "Runner"}</td><td>{r.group || "Club"}</td><td>{r.runs ?? 0}</td><td>{Number(r.km ?? r.distanceKm ?? 0).toFixed(1)} km</td></tr>)}</tbody></table></div>;
}

createRoot(document.getElementById("root")).render(<App />);
