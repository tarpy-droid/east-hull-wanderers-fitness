import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { initializeApp } from "firebase/app";
import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, signOut
} from "firebase/auth";
import {
  getFirestore, collection, getDocs, addDoc, query, orderBy,
  doc, getDoc, setDoc, updateDoc, where
} from "firebase/firestore";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { Trophy, Timer, Users, TrendingUp, LogIn, LogOut, Upload, UserRound, ShieldCheck } from "lucide-react";
import "./style.css";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};
const firebaseReady = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId);
const app = firebaseReady ? initializeApp(firebaseConfig) : null;
const auth = app ? getAuth(app) : null;
const db = app ? getFirestore(app) : null;
const groups = ["Under 10s Purples", "Under 11s", "Under 12s", "Under 13s", "Under 14s", "Under 15s", "Under 16s"];
const admins = (import.meta.env.VITE_ADMIN_EMAILS || "").split(",").map(x => x.trim().toLowerCase()).filter(Boolean);
const demoRows = [
  {id:"demo1",runnerName:"Sample Runner 1",group:groups[0],timeSeconds:592,date:"2026-12-06",runNumber:1},
  {id:"demo2",runnerName:"Sample Runner 2",group:groups[0],timeSeconds:638,date:"2026-12-06",runNumber:1},
  {id:"demo3",runnerName:"Sample Runner 3",group:groups[0],timeSeconds:671,date:"2026-12-06",runNumber:1},
  {id:"demo4",runnerName:"Sample Runner 1",group:groups[0],timeSeconds:565,date:"2026-12-13",runNumber:2},
  {id:"demo5",runnerName:"Sample Runner 2",group:groups[0],timeSeconds:621,date:"2026-12-13",runNumber:2}
];
const fmt = s => `${Math.floor(Number(s)/60)}:${String(Math.round(Number(s)%60)).padStart(2,"0")}`;
const cleanName = s => String(s || "").trim().replace(/\s+/g," ");

function App() {
  const [user,setUser] = useState(null), [profile,setProfile] = useState(null);
  const [rows,setRows] = useState(demoRows), [selectedGroup,setSelectedGroup] = useState(groups[0]);
  const [page,setPage] = useState("home"), [loading,setLoading] = useState(false);
  const [notice,setNotice] = useState("Demo mode: connect Firebase to activate accounts and live results.");
  const [authMode,setAuthMode] = useState("login"), [authEmail,setAuthEmail] = useState(""), [authPassword,setAuthPassword] = useState("");
  const [displayName,setDisplayName] = useState(""), [runnerGroup,setRunnerGroup] = useState(groups[0]);
  const [runnerName,setRunnerName] = useState(""), [runnerEmail,setRunnerEmail] = useState("");
  const [runDate,setRunDate] = useState(new Date().toISOString().slice(0,10));
  const [bulk,setBulk] = useState("Runner Name,Group,Time\nExample Runner,Under 10s Purples,10:42");
  const isAdmin = user && admins.includes(user.email?.toLowerCase());

  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, async u => {
      setUser(u);
      if (u) {
        const snap = await getDoc(doc(db,"users",u.uid));
        setProfile(snap.exists() ? snap.data() : null);
      } else setProfile(null);
    });
  }, []);

  async function refreshResults() {
    if (!db) return;
    const snap = await getDocs(query(collection(db,"results"),orderBy("date","desc")));
    setRows(snap.docs.map(d => ({id:d.id,...d.data()})));
  }
  useEffect(() => { if(db) refreshResults().catch(e=>setNotice(e.message)); }, []);

  async function submitAuth(e) {
    e.preventDefault(); setLoading(true);
    try {
      if (!auth) throw new Error("Firebase isn't configured yet. Follow SETUP.md to connect it.");
      let cred;
      if(authMode==="signup") cred = await createUserWithEmailAndPassword(auth,authEmail,authPassword);
      else cred = await signInWithEmailAndPassword(auth,authEmail,authPassword);
      if(authMode==="signup") {
        await setDoc(doc(db,"users",cred.user.uid),{displayName:cleanName(displayName),email:authEmail.toLowerCase(),role:"parent",childIds:[],createdAt:new Date().toISOString()});
      }
      setNotice("You're signed in."); setPage("profile");
    } catch(e) { setNotice(e.message); }
    finally { setLoading(false); }
  }

  async function addChild(e) {
    e.preventDefault();
    try {
      if(!db || !user) throw new Error("Please sign in with a connected Firebase account.");
      const ref = await addDoc(collection(db,"runners"),{name:cleanName(runnerName),group:runnerGroup,parentUid:user.uid,parentEmail:user.email,createdAt:new Date().toISOString()});
      const ids = profile?.childIds || [];
      await updateDoc(doc(db,"users",user.uid),{childIds:[...ids,ref.id]});
      setProfile({...profile,childIds:[...ids,ref.id]}); setRunnerName(""); setNotice("Child profile created.");
    } catch(e){setNotice(e.message);}
  }

  async function uploadResults(e) {
    e.preventDefault();
    try {
      if(!db || !isAdmin) throw new Error("Admin access requires Firebase and your email in VITE_ADMIN_EMAILS.");
      const lines=bulk.trim().split(/\r?\n/).filter(Boolean);
      const parsed=lines.slice(1).map(line=>{
        const parts=line.split(",").map(x=>x.trim());
        const [name,group,time]=parts;
        const bits=time.split(":").map(Number);
        const seconds=bits.length===2?bits[0]*60+bits[1]:Number(time);
        if(!name || !groups.includes(group) || !Number.isFinite(seconds) || seconds<=0) throw new Error(`Check this row: ${line}`);
        return {runnerName:cleanName(name),group,timeSeconds:seconds,date:runDate,createdAt:new Date().toISOString()};
      });
      for(const r of parsed) await addDoc(collection(db,"results"),r);
      await refreshResults(); setNotice(`${parsed.length} results uploaded and published.`);
    } catch(e){setNotice(e.message);}
  }

  const leaderboard=useMemo(()=>rows.filter(r=>r.group===selectedGroup).sort((a,b)=>a.timeSeconds-b.timeSeconds),[rows,selectedGroup]);
  const myResults=rows.filter(r=>(profile?.childIds||[]).some(id=>r.runnerId===id) || r.runnerEmail===user?.email);
  const best=leaderboard[0]?.timeSeconds;
  const count=rows.filter(r=>r.group===selectedGroup).length;

  return <div className="app">
    <header className="topbar">
      <div className="brand"><div className="crest">EHW</div><div><strong>East Hull Wanderers</strong><span>2K Running Challenge</span></div></div>
      <nav><button onClick={()=>setPage("home")}>Home</button><button onClick={()=>setPage("results")}>Results</button><button onClick={()=>setPage("profile")}>My Profile</button>{isAdmin&&<button onClick={()=>setPage("admin")}>Admin</button>}</nav>
      <div className="account">{user?<button className="outline" onClick={()=>signOut(auth)}><LogOut size={16}/> Sign out</button>:<button className="primary small" onClick={()=>setPage("login")}><LogIn size={16}/> Login</button>}</div>
    </header>
    <main>
      {!firebaseReady&&<div className="setup-banner"><ShieldCheck size={18}/><span><b>Preview mode</b> — pages and sample results are available. Accounts, profiles and uploads activate once Firebase is connected. See SETUP.md.</span></div>}
      <div className="notice">{notice}</div>
      {page==="home"&&<>
        <section className="hero"><div className="hero-copy"><span className="eyebrow">ST JOHN'S • 2KM • EVERY WEEK</span><h1>Run together.<br/><em>Get stronger.</em></h1><p>A weekly timed 2K for East Hull Wanderers players. Track your times, celebrate your progress and chase your personal best.</p><div className="hero-actions"><button className="primary" onClick={()=>setPage("results")}>View latest results <Trophy size={17}/></button><button className="outline" onClick={()=>setPage("login")}>Runner & parent login</button></div></div><div className="hero-art"><div className="big-2k">2<span>K</span></div><div className="art-tag">ONE CLUB. EVERY STEP.</div><div className="track"></div></div></section>
        <section className="stats"><div><Timer/><strong>2 kilometres</strong><span>Our marked St John's route</span></div><div><Users/><strong>All age groups</strong><span>Club-wide running challenge</span></div><div><TrendingUp/><strong>Every week</strong><span>See your progress over time</span></div></section>
        <section className="section-head"><div><span className="eyebrow">CLUB LEADERBOARD</span><h2>Pick your age group</h2><p>See the fastest recorded times for each group.</p></div><button className="outline" onClick={()=>setPage("results")}>All results</button></section>
        <div className="group-grid">{groups.map((g,i)=><button className="group-card" key={g} onClick={()=>{setSelectedGroup(g);setPage("results")}}><span className="group-number">0{i+1}</span><strong>{g}</strong><span>View times <span className="arrow">↗</span></span></button>)}</div>
        <section className="cta"><div><span className="eyebrow">YOUR JOURNEY STARTS HERE</span><h2>Every run counts.</h2><p>Sign in to follow your times and celebrate every improvement.</p></div><button className="primary" onClick={()=>setPage("login")}>Create an account <UserRound size={17}/></button></section>
      </>}
      {page==="results"&&<section className="content-panel"><div className="section-head"><div><span className="eyebrow">WEEKLY TIMED RUN</span><h2>Results & leaderboard</h2><p>Choose an age group to see recorded times.</p></div></div><div className="filters"><label>Age group<select value={selectedGroup} onChange={e=>setSelectedGroup(e.target.value)}>{groups.map(g=><option key={g}>{g}</option>)}</select></label><span>{count} recorded result{count===1?"":"s"}</span></div><div className="table-wrap"><table><thead><tr><th>Place</th><th>Runner</th><th>Time</th><th>Run date</th></tr></thead><tbody>{leaderboard.map((r,i)=><tr key={r.id}><td>{i===0?<span className="medal">1</span>:i+1}</td><td>{r.runnerName}</td><td className="time">{fmt(r.timeSeconds)}</td><td>{r.date}</td></tr>)}{!leaderboard.length&&<tr><td colSpan="4" className="empty">No results yet for this group.</td></tr>}</tbody></table></div></section>}
      {page==="login"&&<section className="auth-panel"><span className="eyebrow">RUNNER & PARENT PORTAL</span><h2>{authMode==="login"?"Welcome back":"Create your account"}</h2><p>Parents can register and manage their children's running profiles.</p><form onSubmit={submitAuth}><label>Email<input type="email" value={authEmail} onChange={e=>setAuthEmail(e.target.value)} required/></label>{authMode==="signup"&&<label>Your name<input value={displayName} onChange={e=>setDisplayName(e.target.value)} required/></label>}<label>Password<input type="password" minLength="6" value={authPassword} onChange={e=>setAuthPassword(e.target.value)} required/></label><button className="primary full" disabled={loading}>{loading?"Please wait…":authMode==="login"?"Login":"Create account"}</button></form><button className="text-button" onClick={()=>setAuthMode(authMode==="login"?"signup":"login")}>{authMode==="login"?"New here? Create a parent account":"Already registered? Login"}</button></section>}
      {page==="profile"&&<section className="content-panel"><span className="eyebrow">PERSONAL RUNNING RECORD</span><h2>My profile</h2>{!user?<p>Please <button className="text-button" onClick={()=>setPage("login")}>login or create an account</button> to view your profile and manage linked children.</p>:<><p>Signed in as <b>{user.email}</b></p><h3>Linked children</h3><form className="inline-form" onSubmit={addChild}><input placeholder="Child's name" value={runnerName} onChange={e=>setRunnerName(e.target.value)} required/><select value={runnerGroup} onChange={e=>setRunnerGroup(e.target.value)}>{groups.map(g=><option key={g}>{g}</option>)}</select><button className="primary">Add child</button></form><p className="small-note">A parent account can link multiple children. Ask the club admin to connect historical results to the child's profile.</p><h3>My results</h3><div className="table-wrap"><table><thead><tr><th>Date</th><th>Runner</th><th>Time</th></tr></thead><tbody>{myResults.map(r=><tr key={r.id}><td>{r.date}</td><td>{r.runnerName}</td><td className="time">{fmt(r.timeSeconds)}</td></tr>)}{!myResults.length&&<tr><td colSpan="3" className="empty">No linked results found yet.</td></tr>}</tbody></table></div></>}</section>}
      {page==="admin"&&<section className="content-panel"><span className="eyebrow">CLUB ADMINISTRATION</span><h2>Upload weekly results</h2><p>Paste CSV rows in the format Runner Name, Group, Time. Time can be mm:ss or seconds.</p><form onSubmit={uploadResults}><label>Run date<input type="date" value={runDate} onChange={e=>setRunDate(e.target.value)} required/></label><label>Results CSV<textarea rows="8" value={bulk} onChange={e=>setBulk(e.target.value)}/></label><button className="primary"><Upload size={17}/> Upload & publish results</button></form><p className="small-note">Admin access is granted to email addresses listed in VITE_ADMIN_EMAILS. For a production site, use a server-side admin role and restrictive Firestore rules—see SETUP.md.</p></section>}
    </main>
    <footer><div className="brand"><div className="crest">EHW</div><div><strong>East Hull Wanderers</strong><span>2K Running Challenge</span></div></div><p>Built for our club, our players and our community.</p><small>© East Hull Wanderers FC</small></footer>
  </div>;
}
createRoot(document.getElementById("root")).render(<App/>);
