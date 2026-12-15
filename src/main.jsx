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

  useEffect(() => onAuthStateChanged(auth, async current => {
    setUser(current);
    if (current) {
      try {
        const snap = await getDoc(doc(db, "users", current.uid));
        setProfile(snap.exists() ? snap.data() : { name: current.email, email: current.email });
      } catch (e) { setMessage(e.message); }
    } else setProfile(null);
    setLoading(false);
  }), []);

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
