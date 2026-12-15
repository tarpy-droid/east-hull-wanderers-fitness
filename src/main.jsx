
import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { initializeApp } from "firebase/app";
import {
  getAuth,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut
} from "firebase/auth";
import {
  getFirestore,
  collection,
  getDocs,
  addDoc,
  query,
  orderBy,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  where,
  writeBatch
} from "firebase/firestore";
import {
  Trophy,
  Timer,
  Users,
  TrendingUp,
  LogIn,
  LogOut,
  Upload,
  UserRound,
  ShieldCheck,
  Footprints,
  Bike,
  Activity,
  Award,
  CalendarDays
} from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid
} from "recharts";
import "./style.css";
import clubLogo from "./assets/east-hull-wanderers-logo.png";

const firebaseConfig = {
  apiKey: "AIzaSyAI91F6ZvlQzW2xcIFsf8wjFthtgWURvJM",
  authDomain: "east-hull-wanderers-fitness.firebaseapp.com",
  projectId: "east-hull-wanderers-fitness",
  storageBucket: "east-hull-wanderers-fitness.firebasestorage.app",
  messagingSenderId: "154061014971",
  appId: "1:154061014971:web:ef4336cc33aabe0e30a69e",
  measurementId: "G-VNCM59PLNK"
};

const firebaseReady = Boolean(
  firebaseConfig.apiKey &&
  firebaseConfig.projectId &&
  firebaseConfig.appId
);

const app = firebaseReady ? initializeApp(firebaseConfig) : null;
const auth = app ? getAuth(app) : null;
const db = app ? getFirestore(app) : null;

const activityTypes = ["Running", "Cycling", "Walking"];

const groups = [
  "Under 9s",
  "Under 10s",
  "Under 11s",
  "Under 12s",
  "Under 13s",
  "Under 16s",
  "Under 18s",
  "Mens",
  "Coaches"
];

const admins = (
  import.meta.env.VITE_ADMIN_EMAILS || ""
)
  .split(",")
  .map(x => x.trim().toLowerCase())
  .filter(Boolean);

const demoRows = [
  {
    id: "demo1",
    runnerName: "Sample Runner 1",
    group: "Under 10s",
    timeSeconds: 592,
    date: "2026-12-06"
  },
  {
    id: "demo2",
    runnerName: "Sample Runner 2",
    group: "Under 10s",
    timeSeconds: 638,
    date: "2026-12-06"
  },
  {
    id: "demo3",
    runnerName: "Sample Runner 3",
    group: "Under 11s",
    timeSeconds: 671,
    date: "2026-12-06"
  },
  {
    id: "demo4",
    runnerName: "Sample Runner 1",
    group: "Under 10s",
    timeSeconds: 565,
    date: "2026-12-13"
  },
  {
    id: "demo5",
    runnerName: "Sample Runner 2",
    group: "Under 10s",
    timeSeconds: 621,
    date: "2026-12-13"
  }
];

const fmt = seconds =>
  `${Math.floor(Number(seconds) / 60)}:${String(
    Math.round(Number(seconds) % 60)
  ).padStart(2, "0")}`;

const cleanName = name =>
  String(name || "").trim().replace(/\s+/g, " ");

function App() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [rows, setRows] = useState(demoRows);
  const [selectedGroup, setSelectedGroup] = useState("Overall Club");
  const [page, setPage] = useState("home");
  const [loading, setLoading] = useState(false);

  const [notice, setNotice] = useState(
    "Welcome to East Hull Wanderers Fitness."
  );

  const [authMode, setAuthMode] = useState("login");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [displayName, setDisplayName] = useState("");

  const [runnerName, setRunnerName] = useState("");
  const [runnerGroup, setRunnerGroup] = useState(groups[0]);
  const [myRunnerGroup, setMyRunnerGroup] = useState("Mens");
  const [myRunTime, setMyRunTime] = useState("");
  const [myRunDistance, setMyRunDistance] = useState("2");
  const [myActivity, setMyActivity] = useState("Running");
  const [selectedActivity, setSelectedActivity] = useState("Running");
  const [childActivities, setChildActivities] = useState({});
  const [childDistances, setChildDistances] = useState({});
  const [children, setChildren] = useState([]);
  const [allRunners, setAllRunners] = useState([]);
  const [selectedAdminRunner, setSelectedAdminRunner] = useState(null);
  const [selectedPublicRunner, setSelectedPublicRunner] = useState(null);
  const openPlayerProfile = (runner) => {
    if (!runner) return;
    setSelectedPublicRunner({ ...runner, name: runner.name || runner.runnerName });
    setSelectedAdminRunner(isAdmin ? runner : null);
    setPage("player");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const [runnerLoadError, setRunnerLoadError] = useState("");
  const [coachGroup, setCoachGroup] = useState("Under 9s");
  const [childTimes, setChildTimes] = useState({});

  const [runDate, setRunDate] = useState(
    new Date().toISOString().slice(0, 10)
  );

  const [bulk, setBulk] = useState(
    "Runner Name,Group,Time\nExample Runner,Under 10s,10:42"
  );

  const currentEmail = (user?.email || "").trim().toLowerCase();
  const isAdmin = Boolean(currentEmail && admins.includes(currentEmail));
  const isCoach = Boolean(profile?.role === "coach" || profile?.role === "admin" || isAdmin);

  useEffect(() => {
    if (!auth) return;

    return onAuthStateChanged(auth, async currentUser => {
      setUser(currentUser);

      if (currentUser) {
        try {
          const snapshot = await getDoc(
            doc(db, "users", currentUser.uid)
          );
          const userProfile = snapshot.exists() ? snapshot.data() : null;
          setProfile(userProfile);

          const childSnapshot = await getDocs(query(
            collection(db, "runners"),
            where("parentUid", "==", currentUser.uid)
          ));
          setChildren(childSnapshot.docs
            .map(item => ({ id: item.id, ...item.data() }))
            .filter(item => !item.isAdultRunner));
        } catch (error) {
          setProfile(null);
          setChildren([]);
          setNotice(`Could not load your profile: ${error.message}`);
        }
      } else {
        setProfile(null);
        setChildren([]);
      }
    });
  }, []);

  async function refreshRunners() {
    if (!db || !user || !isAdmin) return;
    setRunnerLoadError("");
    try {
      const snapshot = await getDocs(collection(db, "runners"));
      setAllRunners(snapshot.docs.map(item => ({ id: item.id, ...item.data() })));
    } catch (error) {
      setAllRunners([]);
      setRunnerLoadError(error.message || "Could not load runner profiles.");
      throw error;
    }
  }

  useEffect(() => {
    if (user && isAdmin) refreshRunners().catch(() => {});
  }, [user, isAdmin]);

  async function changeRunnerGroup(runnerId, nextGroup) {
    if (!db || !isAdmin || !groups.includes(nextGroup)) return;
    try {
      await updateDoc(doc(db, "runners", runnerId), { group: nextGroup });
      setAllRunners(current => current.map(r => r.id === runnerId ? { ...r, group: nextGroup } : r));
      setNotice("Runner group updated. Existing results retain their recorded group; new runs use the updated group.");
    } catch (error) { setNotice(`Could not update runner: ${error.message}`); }
  }

  async function removeRunner(runner) {
    if (!db || !isAdmin) return;
    if (!window.confirm(`Delete the runner profile for ${runner.name}? Their historical results will remain in the database.`)) return;
    try {
      await deleteDoc(doc(db, "runners", runner.id));
      setAllRunners(current => current.filter(item => item.id !== runner.id));
      setNotice("Runner profile deleted. Historical result records were retained.");
    } catch (error) { setNotice(`Could not delete runner: ${error.message}`); }
  }

  async function toggleStarting11(runner) {
    if (!db || !isAdmin) return;
    const next = !runner.starting11Badge;
    try {
      const badgeAwardedAt = next ? new Date().toISOString().slice(0, 10) : null;
      await updateDoc(doc(db, "runners", runner.id), { starting11Badge: next, starting11BadgeDate: badgeAwardedAt });
      setAllRunners(current => current.map(item => item.id === runner.id ? { ...item, starting11Badge: next, starting11BadgeDate: badgeAwardedAt } : item));
      setSelectedAdminRunner(current => current?.id === runner.id ? { ...current, starting11Badge: next, starting11BadgeDate: badgeAwardedAt } : current);
      setNotice(`${runner.name}: Starting 11 badge ${next ? "awarded" : "revoked"}.`);
    } catch (error) { setNotice(`Could not update badge: ${error.message}`); }
  }

  async function editResult(result) {
    if (!db || !isAdmin) return;
    const timeText = window.prompt(`Correct time for ${result.runnerName} (mm:ss or seconds):`, fmt(result.timeSeconds));
    if (timeText === null) return;
    const distanceText = window.prompt("Correct distance in kilometres:", String(result.distanceKm || 2));
    if (distanceText === null) return;
    const dateText = window.prompt("Correct date (YYYY-MM-DD):", result.date || runDate);
    if (dateText === null) return;
    const parts = String(timeText).trim().split(":").map(Number);
    const seconds = parts.length === 2 ? parts[0] * 60 + parts[1] : Number(timeText);
    const distanceKm = Number(distanceText);
    if (!Number.isFinite(seconds) || seconds <= 0 || !Number.isFinite(distanceKm) || distanceKm <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(dateText)) {
      setNotice("Invalid edit. Enter a positive time, positive distance and date in YYYY-MM-DD format.");
      return;
    }
    try {
      await updateDoc(doc(db, "results", result.id), { timeSeconds: seconds, distanceKm, date: dateText });
      await refreshResults();
      setNotice(`Result for ${result.runnerName} updated.`);
    } catch (error) { setNotice(`Could not edit result: ${error.message}`); }
  }

  async function removeResult(result) {
    if (!db || !isAdmin) return;
    if (!window.confirm(`Delete the result for ${result.runnerName} on ${result.date}? This cannot be undone.`)) return;
    try {
      await deleteDoc(doc(db, "results", result.id));
      await refreshResults();
      setNotice("Result deleted.");
    } catch (error) { setNotice(`Could not delete result: ${error.message}`); }
  }

  async function refreshResults() {
    if (!db) return;

    const snapshot = await getDocs(
      query(collection(db, "results"), orderBy("date", "desc"))
    );

    setRows(
      snapshot.docs.map(item => ({
        id: item.id,
        ...item.data()
      }))
    );
  }

  useEffect(() => {
    if (db) {
      refreshResults().catch(error =>
        setNotice(error.message)
      );
    }
  }, []);

  async function submitAuth(event) {
    event.preventDefault();
    setLoading(true);

    try {
      if (!auth || !db) {
        throw new Error("Firebase is not configured yet. See SETUP.md.");
      }

      if (authMode === "signup") {
        const credential = await createUserWithEmailAndPassword(
          auth,
          authEmail.trim(),
          authPassword
        );

        // Parent accounts are not assigned to an age group or runner profile.
        // Age-group membership is created only when the parent adds a child.
        await setDoc(doc(db, "users", credential.user.uid), {
          email: credential.user.email,
          displayName: cleanName(displayName),
          ownRunnerId: null,
          childIds: [],
          role: "parent",
          createdAt: new Date().toISOString()
        });
      } else {
        await signInWithEmailAndPassword(auth, authEmail.trim(), authPassword);
      }

      setNotice("Successfully signed in.");
      setPage("profile");
    } catch (error) {
      setNotice(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function createMyRunner() {
    try {
      if (!db || !user) throw new Error("Please sign in first.");
      if (profile?.ownRunnerId) {
        setNotice("Your runner profile already exists.");
        return;
      }

      const runnerRef = doc(collection(db, "runners"));
      const userRef = doc(db, "users", user.uid);
      const batch = writeBatch(db);

      batch.set(runnerRef, {
        name: cleanName(profile?.displayName || displayName || user.email),
        group: myRunnerGroup,
        accountUid: user.uid,
        parentUid: user.uid,
        isAdultRunner: true,
        createdAt: new Date().toISOString()
      });
      batch.set(userRef, {
        email: user.email,
        displayName: cleanName(profile?.displayName || displayName || user.email),
        ownRunnerId: runnerRef.id,
        childIds: profile?.childIds || [],
        role: "parent"
      }, { merge: true });

      await batch.commit();
      setProfile({ ...profile, ownRunnerId: runnerRef.id });
      setNotice("Your runner profile has been created.");
    } catch (error) {
      setNotice(error.message);
    }
  }

  async function addChild(event) {
    event.preventDefault();

    try {
      if (!db || !user) throw new Error("Please sign in before adding a child.");

      const name = cleanName(runnerName);
      if (!name) throw new Error("Please enter the child's name.");

      // Check this parent's existing children first to prevent duplicate profiles.
      const existing = await getDocs(query(
        collection(db, "runners"),
        where("parentUid", "==", user.uid)
      ));
      const duplicate = existing.docs.some(item => {
        const data = item.data();
        return cleanName(data.name).toLowerCase() === name.toLowerCase()
          && data.group === runnerGroup
          && !data.isAdultRunner;
      });
      if (duplicate) {
        throw new Error("A child profile with that name and group already exists on your account.");
      }

      const runnerRef = doc(collection(db, "runners"));
      const childIds = profile?.childIds || [];
      const batch = writeBatch(db);

      batch.set(runnerRef, {
        name,
        group: runnerGroup,
        parentUid: user.uid,
        createdAt: new Date().toISOString(),
        isAdultRunner: false
      });
      batch.set(doc(db, "users", user.uid), {
        email: user.email,
        displayName: profile?.displayName || cleanName(displayName),
        ownRunnerId: profile?.ownRunnerId || null,
        childIds: [...childIds, runnerRef.id],
        role: "parent"
      }, { merge: true });

      await batch.commit();
      setProfile({ ...profile, childIds: [...childIds, runnerRef.id] });
      setRunnerName("");
      setNotice("Child profile created and linked to your account.");
    } catch (error) {
      setNotice(error.message);
    }
  }

  async function submitMyTime(event) {
    event.preventDefault();
    try {
      if (!db || !user || !profile?.ownRunnerId) {
        throw new Error("Create your runner profile before submitting a time.");
      }

      const bits = myRunTime.trim().split(":").map(Number);
      const seconds = bits.length === 2
        ? bits[0] * 60 + bits[1]
        : Number(myRunTime);
      if (!Number.isFinite(seconds) || seconds <= 0) {
        throw new Error("Enter your time as mm:ss, for example 10:42.");
      }

      const runnerSnapshot = await getDoc(doc(db, "runners", profile.ownRunnerId));
      if (!runnerSnapshot.exists()) throw new Error("Your runner profile could not be found.");
      const runner = runnerSnapshot.data();

      await addDoc(collection(db, "results"), {
        runnerId: profile.ownRunnerId,
        runnerUid: user.uid,
        runnerName: runner.name,
        group: runner.group,
        activity: myActivity,
        timeSeconds: seconds,
        distanceKm: Number(myRunDistance) || 2,
        date: runDate,
        submittedBy: user.uid,
        createdAt: new Date().toISOString()
      });

      await refreshResults();
      setMyRunTime("");
      setNotice(`Your ${myActivity.toLowerCase()} activity has been submitted.`);
    } catch (error) {
      setNotice(error.message);
    }
  }


  async function submitChildTime(runner, event) {
    event.preventDefault();
    try {
      if (!db || !user) throw new Error("Please sign in first.");
      const rawTime = String(childTimes[runner.id] || "").trim();
      const bits = rawTime.split(":").map(Number);
      const seconds = bits.length === 2
        ? bits[0] * 60 + bits[1]
        : Number(rawTime);
      if (!Number.isFinite(seconds) || seconds <= 0) {
        throw new Error("Enter a time as mm:ss, for example 10:42.");
      }

      await addDoc(collection(db, "results"), {
        runnerId: runner.id,
        runnerUid: user.uid,
        runnerName: runner.name,
        group: runner.group,
        activity: childActivities[runner.id] || "Running",
        timeSeconds: seconds,
        distanceKm: Number(childDistances[runner.id]) || 2,
        date: runDate,
        submittedBy: user.uid,
        createdAt: new Date().toISOString()
      });

      await refreshResults();
      setChildTimes(current => ({ ...current, [runner.id]: "" }));
      setNotice(`Time submitted for ${runner.name}.`);
    } catch (error) {
      setNotice(error.message);
    }
  }

  async function uploadResults(event) {
    event.preventDefault();

    try {
      if (!db || !isAdmin) {
        throw new Error(
          "Admin access is required to upload results."
        );
      }

      const lines = bulk
        .trim()
        .split(/\r?\n/)
        .filter(Boolean);

      const parsed = lines.slice(1).map(line => {
        const parts = line.split(",").map(x => x.trim());

        const [name, group, time, distance] = parts;

        const bits = String(time || "").split(":").map(Number);

        const seconds =
          bits.length === 2
            ? bits[0] * 60 + bits[1]
            : Number(time);

        if (
          !name ||
          !groups.includes(group) ||
          !Number.isFinite(seconds) ||
          seconds <= 0
        ) {
          throw new Error(`Check this row: ${line}`);
        }

        return {
          runnerName: cleanName(name),
          group,
          timeSeconds: seconds,
          distanceKm: Number(distance) > 0 ? Number(distance) : 2,
          date: runDate,
          createdAt: new Date().toISOString()
        };
      });

      for (const result of parsed) {
        await addDoc(collection(db, "results"), result);
      }

      await refreshResults();

      setNotice(
        `${parsed.length} results uploaded successfully.`
      );
    } catch (error) {
      setNotice(error.message);
    }
  }

  // Overall leaderboard: each runner's best time counts once.
  const leaderboard = useMemo(() => {
    const filtered = rows.filter(row =>
      (row.activity || "Running") === selectedActivity &&
      (selectedGroup === "Overall Club" || row.group === selectedGroup)
    );

    const personalBests = new Map();

    filtered.forEach(row => {
      const key = `${row.runnerName}-${row.group}-${row.activity || "Running"}-${row.distanceKm || 2}`;

      const previous = personalBests.get(key);

      if (
        !previous ||
        row.timeSeconds < previous.timeSeconds
      ) {
        personalBests.set(key, row);
      }
    });

    return [...personalBests.values()].sort(
      (a, b) => a.timeSeconds - b.timeSeconds
    );
  }, [rows, selectedGroup]);

  const myResults = rows.filter(
    row =>
      row.runnerId === profile?.ownRunnerId ||
      children.some(child => row.runnerId === child.id) ||
      row.runnerUid === user?.uid
  );

  const totalKm = rows.reduce((sum, row) => sum + (Number(row.distanceKm) || 0), 0);
  const totalMinutes = rows.reduce((sum, row) => sum + ((Number(row.timeSeconds) || 0) / 60), 0);
  const totalRuns = rows.filter(row => (row.activity || "Running") === "Running").length;
  const totalWalks = rows.filter(row => row.activity === "Walking").length;
  const totalCycling = rows.filter(row => row.activity === "Cycling").length;
  const activeRunners = new Set(rows.map(row => row.runnerId || row.runnerUid || row.runnerName)).size;
  const profileResults = myResults.slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const profilePB = profileResults.length ? Math.min(...profileResults.map(row => Number(row.timeSeconds) || Infinity)) : null;
  const profileKm = profileResults.reduce((sum, row) => sum + (Number(row.distanceKm) || 0), 0);
  const activityProgress = activityTypes.map(activity => {
    const activityResults = profileResults.filter(row => (row.activity || "Running") === activity);
    const activityKm = activityResults.reduce((sum, row) => sum + (Number(row.distanceKm) || 0), 0);
    const activityTimes = activityResults.map(row => Number(row.timeSeconds) || 0).filter(value => value > 0);
    const activityPB = activityTimes.length ? Math.min(...activityTimes) : null;
    const hasPB = activityTimes.length >= 2 && activityPB < Math.max(...activityTimes);
    const distanceLabel = activity === "Cycling" ? "Ride" : activity === "Walking" ? "Walk" : "Run";
    const totalLabel = activity === "Cycling" ? "Ride" : activity === "Walking" ? "Walk" : "Run";
    return {
      activity,
      results: activityResults,
      km: activityKm,
      achievements: [
        { title: `First ${totalLabel}`, desc: `Log your first ${activity.toLowerCase()} activity`, earned: activityResults.length >= 1 },
        { title: `5 ${activity} Club`, desc: `Log five ${activity.toLowerCase()} activities`, earned: activityResults.length >= 5 },
        { title: `10 km ${activity} Total`, desc: `Complete 10 km of ${activity.toLowerCase()}`, earned: activityKm >= 10 },
        { title: `${activity} Personal Best`, desc: `Improve your recorded time or speed record`, earned: hasPB },
        { title: `25 km ${activity} Total`, desc: `Complete 25 km of ${activity.toLowerCase()}`, earned: activityKm >= 25 },
        { title: `50 km ${activity} Total`, desc: `Complete 50 km of ${activity.toLowerCase()}`, earned: activityKm >= 50 },
        { title: `20 ${activity} Club`, desc: `Log twenty ${activity.toLowerCase()} activities`, earned: activityResults.length >= 20 }
      ]
    };
  });
  const overallAchievements = [
    { title: "All-Rounder", desc: "Log at least one run, ride and walk", earned: activityTypes.every(activity => profileResults.some(row => (row.activity || "Running") === activity)) },
    { title: "Active 5", desc: "Log five activities of any type", earned: profileResults.length >= 5 },
    { title: "Active 10", desc: "Log ten activities of any type", earned: profileResults.length >= 10 },
    { title: "25 km Club", desc: "Complete 25 km across all activities", earned: profileKm >= 25 },
    { title: "50 km Club", desc: "Complete 50 km across all activities", earned: profileKm >= 50 },
    { title: "100 km Club", desc: "Complete 100 km across all activities", earned: profileKm >= 100 }
  ];
  const publicRunnerResults = selectedPublicRunner ? rows.filter(row =>
    (selectedPublicRunner.id && row.runnerId === selectedPublicRunner.id) ||
    row.runnerName === selectedPublicRunner.name
  ).slice().sort((a, b) => String(b.date).localeCompare(String(a.date))) : [];
  const publicRunnerKm = publicRunnerResults.reduce((sum, row) => sum + (Number(row.distanceKm) || 0), 0);
  const publicRunnerStarting11 = Boolean(selectedPublicRunner && (selectedPublicRunner.starting11Badge || allRunners.find(r => r.id === selectedPublicRunner.id)?.starting11Badge));
  const chronologicalPublicResults = publicRunnerResults.slice().sort((a,b) => String(a.date).localeCompare(String(b.date)));
  const dateForAchievement = (predicate, cumulative = false) => {
    let running = [];
    for (const result of chronologicalPublicResults) {
      running.push(result);
      if (predicate(running, result)) return result.date || null;
    }
    return null;
  };
  const publicAchievementList = [
    { title: "Starting 11", desc: "Club-awarded recognition badge", earned: publicRunnerStarting11, date: selectedPublicRunner?.starting11BadgeDate || null },
    { title: "First Activity", desc: "Log your first club activity", earned: publicRunnerResults.length >= 1, date: dateForAchievement(list => list.length >= 1) },
    { title: "Active 5", desc: "Log five club activities", earned: publicRunnerResults.length >= 5, date: dateForAchievement(list => list.length >= 5) },
    { title: "Active 10", desc: "Log ten club activities", earned: publicRunnerResults.length >= 10, date: dateForAchievement(list => list.length >= 10) },
    { title: "25 km Club", desc: "Complete 25 km across activities", earned: publicRunnerKm >= 25, date: dateForAchievement(list => list.reduce((sum,r) => sum + (Number(r.distanceKm)||0),0) >= 25) },
    { title: "50 km Club", desc: "Complete 50 km across activities", earned: publicRunnerKm >= 50, date: dateForAchievement(list => list.reduce((sum,r) => sum + (Number(r.distanceKm)||0),0) >= 50) },
    { title: "100 km Club", desc: "Complete 100 km across activities", earned: publicRunnerKm >= 100, date: dateForAchievement(list => list.reduce((sum,r) => sum + (Number(r.distanceKm)||0),0) >= 100) },
    ...["Running", "Cycling", "Walking"].flatMap(activity => {
      const list = chronologicalPublicResults.filter(r => (r.activity || "Running") === activity);
      const countDate = n => { let count=0; for (const r of chronologicalPublicResults) if ((r.activity||"Running")===activity && ++count>=n) return r.date||null; return null; };
      const kmDate = threshold => { let km=0; for (const r of chronologicalPublicResults) if ((r.activity||"Running")===activity) { km += Number(r.distanceKm)||0; if (km>=threshold) return r.date||null; } return null; };
      const pb = list.length ? list.reduce((best,r) => Number(r.timeSeconds)>0 && Number(r.timeSeconds)<Number(best.timeSeconds) ? r : best, list[0]) : null;
      return [
        { title: `First ${activity}`, desc: `Log your first ${activity.toLowerCase()} activity`, earned: list.length>=1, date: countDate(1) },
        { title: `5 ${activity} Club`, desc: `Log five ${activity.toLowerCase()} activities`, earned: list.length>=5, date: countDate(5) },
        { title: `10 km ${activity} Total`, desc: `Complete 10 km of ${activity.toLowerCase()}`, earned: list.reduce((sum,r)=>sum+(Number(r.distanceKm)||0),0)>=10, date: kmDate(10) },
        { title: `${activity} Personal Best`, desc: `Best recorded ${activity.toLowerCase()} time`, earned: Boolean(pb), date: pb?.date || null },
        { title: `25 km ${activity} Total`, desc: `Complete 25 km of ${activity.toLowerCase()}`, earned: list.reduce((sum,r)=>sum+(Number(r.distanceKm)||0),0)>=25, date: kmDate(25) },
        { title: `50 km ${activity} Total`, desc: `Complete 50 km of ${activity.toLowerCase()}`, earned: list.reduce((sum,r)=>sum+(Number(r.distanceKm)||0),0)>=50, date: kmDate(50) },
        { title: `20 ${activity} Club`, desc: `Log twenty ${activity.toLowerCase()} activities`, earned: list.length>=20, date: countDate(20) }
      ];
    })
  ];

  const progressData = profileResults.slice().reverse().map((row, index) => ({
    run: index + 1, date: row.date, time: Number(row.timeSeconds) || 0, km: Number(row.distanceKm) || 0
  }));

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <img className="club-logo" src={clubLogo} alt="East Hull Wanderers FC crest" />
          <div>
            <strong>East Hull Wanderers</strong>
            <span>Fitness</span>
          </div>
        </div>

        <nav>
          <button onClick={() => setPage("home")}>Home</button>
          <button onClick={() => setPage("results")}>Leaderboards</button>
          <button onClick={() => setPage("profile")}>My Profile</button>

          {user && (
            <button onClick={() => setPage("admin")}>
              Admin
            </button>
          )}
        </nav>

        <div className="account">
          {user ? (
            <button
              className="outline"
              onClick={() => signOut(auth)}
            >
              <LogOut size={16} /> Sign out
            </button>
          ) : (
            <button
              className="primary small"
              onClick={() => setPage("login")}
            >
              <LogIn size={16} /> Login
            </button>
          )}
        </div>
      </header>

      <main>
        {!firebaseReady && (
          <div className="setup-banner">
            <ShieldCheck size={18} />
            <span>
              <b>Preview mode</b> — Firebase must be connected
              to activate accounts and live results.
            </span>
          </div>
        )}

        <div className="notice">{notice}</div>

        {page === "home" && (
          <>
            <section className="hero">
              <div className="hero-copy">
                <span className="eyebrow">
                  EAST HULL WANDERERS FC
                </span>

                <h1>
                  Run together.
                  <br />
                  <em>Get stronger.</em>
                </h1>

                <p>
                  Our club fitness programme. Track running, cycling and walking, celebrate your progress and chase your personal bests.
                </p>

                <div className="hero-actions">
                  <button
                    className="primary"
                    onClick={() => setPage("results")}
                  >
                    View Leaderboards <Trophy size={17} />
                  </button>

                  <button
                    className="outline"
                    onClick={() => setPage("login")}
                  >
                    Runner & Parent Login
                  </button>
                </div>
              </div>

              <div className="hero-art">
                <div className="hero-logo-wrap">
                  <img className="hero-logo" src={clubLogo} alt="East Hull Wanderers FC — From the Estuary, We Rise" />
                </div>
                <div className="art-tag">FROM THE ESTUARY, WE RISE</div>
                <div className="track"></div>
              </div>
            </section>

            <section className="stats club-live-stats">
              <div><Footprints /><strong>{totalKm.toFixed(1)} km</strong><span>Total club distance</span></div>
              <div><Timer /><strong>{Math.round(totalMinutes)} mins</strong><span>Total activity time logged</span></div>
              <div><Activity /><strong>{totalRuns}</strong><span>Runs logged</span></div>
              <div><Footprints /><strong>{totalWalks}</strong><span>Walks logged</span></div>
              <div><Bike /><strong>{totalCycling}</strong><span>Cycling activities</span></div>
              <div><Users /><strong>{activeRunners}</strong><span>Active participants</span></div>
            </section>
            <section className="challenge-strip">
              <div><span className="eyebrow">CLUB CHALLENGE</span><h3>East Hull goes further</h3><p>Every activity adds to our shared club distance. Help us build the total together.</p></div>
              <div className="challenge-total"><strong>{totalKm.toFixed(1)} km</strong><span>logged so far</span><div style={{height:10,background:"#e8e1ef",borderRadius:20,overflow:"hidden",marginTop:10}}><div style={{height:"100%",width:`${Math.min(100,totalKm/1000*100)}%`,background:"#552080",borderRadius:20}} /></div><small>{Math.min(100,Math.round(totalKm/1000*100))}% of 1,000 km club target</small></div>
            </section>

            <section className="section-head">
              <div>
                <span className="eyebrow">CLUB LEADERBOARDS</span>
                <h2>Choose your group</h2>
                <p>
                  View personal bests and compare recorded times.
                </p>
              </div>

              <button
                className="outline"
                onClick={() => {
                  setSelectedGroup("Overall Club");
                  setPage("results");
                }}
              >
                Overall Club
              </button>
            </section>

            <div className="group-grid">
              {groups.map(group => (
                <button
                  className="group-card"
                  key={group}
                  onClick={() => {
                    setSelectedGroup(group);
                    setPage("results");
                  }}
                >
                  <strong>{group}</strong>

                  <span>
                    View Leaderboard <span className="arrow">↗</span>
                  </span>
                </button>
              ))}
            </div>

            <section className="cta">
              <div>
                <span className="eyebrow">
                  YOUR JOURNEY STARTS HERE
                </span>
                <h2>Every run counts.</h2>
                <p>
                  Create an account to follow your fitness
                  progress and celebrate improvements.
                </p>
              </div>

              <button
                className="primary"
                onClick={() => setPage("login")}
              >
                Create an Account <UserRound size={17} />
              </button>
            </section>
          </>
        )}

        {page === "results" && (
          <section className="content-panel">
            <span className="eyebrow">CLUB ACTIVITY PERSONAL BESTS</span>
            <h2>Leaderboards</h2>

            <p>
              Choose an activity and group. Each runner's best time for that activity and distance is shown.
            </p>

            <div className="filters">
              <label>
                Activity
                <select value={selectedActivity} onChange={event => setSelectedActivity(event.target.value)}>
                  {activityTypes.map(activity => <option key={activity}>{activity}</option>)}
                </select>
              </label>
              <label>
                Leaderboard
                <select
                  value={selectedGroup}
                  onChange={event =>
                    setSelectedGroup(event.target.value)
                  }
                >
                  <option>Overall Club</option>

                  {groups.map(group => (
                    <option key={group}>{group}</option>
                  ))}
                </select>
              </label>

              <span>
                {leaderboard.length} runner
                {leaderboard.length === 1 ? "" : "s"}
              </span>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Position</th>
                    <th>Runner</th>
                    <th>Group</th>
                    <th>Best Time</th>
                    <th>Distance</th>
                    <th>Date</th>
                  </tr>
                </thead>

                <tbody>
                  {leaderboard.map((row, index) => (
                    <tr key={row.id}>
                      <td>
                        {index === 0 ? (
                          <span className="medal">1</span>
                        ) : (
                          index + 1
                        )}
                      </td>

                      <td><button className="text-button" type="button" onClick={() => openPlayerProfile({ name: row.runnerName, id: row.runnerId || null, group: row.group })}>{row.runnerName}</button></td>
                      <td>{row.group}</td>
                      <td className="time">{fmt(row.timeSeconds)}</td>
                      <td>{Number(row.distanceKm || 2).toFixed(1)} km</td>
                      <td>{row.date}</td>
                    </tr>
                  ))}

                  {!leaderboard.length && (
                    <tr>
                      <td colSpan="4" className="empty">
                        No results recorded for this activity and group yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {page === "player" && selectedPublicRunner && (
          <section className="content-panel player-profile-page">
            <button className="outline" type="button" onClick={() => setPage(isAdmin ? "admin" : "results")}>← Back</button>
            <span className="eyebrow">EAST HULL WANDERERS FITNESS · RUNNER PROFILE</span>
            <h2>{selectedPublicRunner.name}</h2>
            <p>{selectedPublicRunner.group || "Club runner"} · Individual activity profile</p>
            <div className="runner-summary">
              <div className="summary-stat"><span>Activities logged</span><strong>{publicRunnerResults.length}</strong></div>
              <div className="summary-stat"><span>Total distance</span><strong>{publicRunnerKm.toFixed(1)} km</strong></div>
              <div className="summary-stat"><span>Activities</span><strong>{[...new Set(publicRunnerResults.map(r => r.activity || "Running"))].join(", ") || "—"}</strong></div>
            </div>
            {isAdmin && selectedPublicRunner.id && <section className="admin-summary"><h3>Admin badge control</h3><button className={publicRunnerStarting11 ? "outline" : "primary"} type="button" onClick={() => toggleStarting11({ ...selectedPublicRunner, starting11Badge: publicRunnerStarting11 })}>{publicRunnerStarting11 ? "Revoke Starting 11 badge" : "Award Starting 11 badge"}</button></section>}
            <h3><CalendarDays size={18}/> Activity history</h3>
            <div className="table-wrap"><table><thead><tr><th>Date</th><th>Activity</th><th>Time</th><th>Distance</th></tr></thead><tbody>
              {publicRunnerResults.map(row => <tr key={row.id}><td>{row.date}</td><td>{row.activity || "Running"}</td><td className="time">{fmt(row.timeSeconds)}</td><td>{Number(row.distanceKm || 2).toFixed(1)} km</td></tr>)}
              {!publicRunnerResults.length && <tr><td colSpan="4" className="empty">No results recorded for this runner yet.</td></tr>}
            </tbody></table></div>
          
            <h3><Award size={18}/> Achievement badges</h3>
            <div className="achievement-grid">
              {publicAchievementList.map(badge => <div className={`achievement ${badge.earned ? "earned" : ""}`} key={badge.title}><Award size={20}/><strong>{badge.title}</strong><span>{badge.desc}</span><small>{badge.earned ? (badge.date ? `Earned ${badge.date}` : "Unlocked") : "Not yet earned"}</small></div>)}
            </div>
            
              <div className={`achievement ${publicRunnerResults.length >= 1 ? "earned" : ""}`}><Award size={20}/><strong>First Activity</strong><span>Log your first club activity</span><small>{publicRunnerResults.length >= 1 ? "Unlocked" : "Not yet earned"}</small></div>
              <div className={`achievement ${publicRunnerResults.length >= 5 ? "earned" : ""}`}><Award size={20}/><strong>Active 5</strong><span>Log five club activities</span><small>{publicRunnerResults.length >= 5 ? "Unlocked" : "Not yet earned"}</small></div>
              <div className={`achievement ${publicRunnerKm >= 25 ? "earned" : ""}`}><Award size={20}/><strong>25 km Club</strong><span>Complete 25 km across activities</span><small>{publicRunnerKm >= 25 ? "Unlocked" : "Not yet earned"}</small></div>
              <div className={`achievement ${publicRunnerKm >= 50 ? "earned" : ""}`}><Award size={20}/><strong>50 km Club</strong><span>Complete 50 km across activities</span><small>{publicRunnerKm >= 50 ? "Unlocked" : "Not yet earned"}</small></div>
            </div>
            
</section>
        )}

        {page === "login" && (
          <section className="auth-panel">
            <span className="eyebrow">RUNNER & PARENT PORTAL</span>

            <h2>
              {authMode === "login"
                ? "Welcome Back"
                : "Create Your Account"}
            </h2>

            <p>
              Parents can create an account without joining an age group, then add their children and choose each child's group.
            </p>

            <form onSubmit={submitAuth}>
              <label>
                Email
                <input
                  type="email"
                  value={authEmail}
                  onChange={event =>
                    setAuthEmail(event.target.value)
                  }
                  required
                />
              </label>

              {authMode === "signup" && (
                <>
                  <label>
                    Your Name
                    <input
                      value={displayName}
                      onChange={event => setDisplayName(event.target.value)}
                      required
                    />
                  </label>

                </>
              )}

              <label>
                Password
                <input
                  type="password"
                  minLength="6"
                  value={authPassword}
                  onChange={event =>
                    setAuthPassword(event.target.value)
                  }
                  required
                />
              </label>

              <button className="primary full" disabled={loading}>
                {loading
                  ? "Please wait..."
                  : authMode === "login"
                  ? "Login"
                  : "Create Account"}
              </button>
            </form>

            <button
              className="text-button"
              onClick={() =>
                setAuthMode(
                  authMode === "login" ? "signup" : "login"
                )
              }
            >
              {authMode === "login"
                ? "New here? Create a parent account"
                : "Already registered? Login"}
            </button>
          </section>
        )}

        {page === "profile" && (
          <section className="content-panel">
            <span className="eyebrow">PERSONAL RUNNING RECORD</span>
            <h2>My Profile</h2>

            {!user ? (
              <p>
                Please{" "}
                <button
                  className="text-button"
                  onClick={() => setPage("login")}
                >
                  login or register
                </button>{" "}
                to view your profile.
              </p>
            ) : (
              <>
                <p>
                  Signed in as <b>{user.email}</b>
                </p>

                {!profile?.ownRunnerId && (
                  <div className="profile-action">
                    <h3>Set up your own runner profile</h3>
                    <p>You can take part yourself as well as manage your children's profiles.</p>
                    <label>
                      Your Running Group
                      <select value={myRunnerGroup} onChange={event => setMyRunnerGroup(event.target.value)}>
                        {groups.map(group => <option key={group}>{group}</option>)}
                      </select>
                    </label>
                    <button className="primary" type="button" onClick={createMyRunner}>Create My Runner Profile</button>
                  </div>
                )}

                {profile?.ownRunnerId && (
                  <>
                    <h3>Submit Your Own Time</h3>
                    <form className="inline-form" onSubmit={submitMyTime}>
                      <select value={myActivity} onChange={event => setMyActivity(event.target.value)} aria-label="Activity">
                        {activityTypes.map(activity => <option key={activity}>{activity}</option>)}
                      </select>
                      <input
                        placeholder="Duration (e.g. 10:42)"
                        value={myRunTime}
                        onChange={event => setMyRunTime(event.target.value)}
                        required
                      />
                      <input type="number" min="0.1" step="0.1" aria-label="Activity distance in kilometres (defaults to 2 km, change as needed)" placeholder="Distance km (default 2, editable)" value={myRunDistance} onChange={event => setMyRunDistance(event.target.value)} required />
                      <input type="date" value={runDate} onChange={event => setRunDate(event.target.value)} required />
                      <button className="primary">Submit Activity</button>
                    </form>
                  </>
                )}

                <h3>Linked Children</h3>

                {children.length > 0 ? (
                  <div className="child-list">
                    {children.map(child => (
                      <div className="profile-action" key={child.id}>
                        <h3>{child.name}</h3>
                        <p>Group: {child.group}</p>
                        <form className="inline-form" onSubmit={event => submitChildTime(child, event)}>
                          <select value={childActivities[child.id] || "Running"} onChange={event => setChildActivities(current => ({...current, [child.id]: event.target.value}))} aria-label={`${child.name} activity`}>
                            {activityTypes.map(activity => <option key={activity}>{activity}</option>)}
                          </select>
                          <input
                            placeholder="Duration (e.g. 10:42)"
                            value={childTimes[child.id] || ""}
                            onChange={event => setChildTimes(current => ({
                              ...current,
                              [child.id]: event.target.value
                            }))}
                            required
                          />
                          <input type="number" min="0.1" step="0.1" aria-label={`${child.name} activity distance in kilometres (defaults to 2 km, change as needed)`} placeholder="Distance km (default 2, editable)" value={childDistances[child.id] || "2"} onChange={event => setChildDistances(current => ({...current, [child.id]: event.target.value}))} required />
                          <input type="date" value={runDate} onChange={event => setRunDate(event.target.value)} required />
                          <button className="primary">Submit Child Activity</button>
                        </form>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="small-note">No child profiles are currently linked to this account.</p>
                )}

                <form className="inline-form" onSubmit={addChild}>
                  <input
                    placeholder="Child's name"
                    value={runnerName}
                    onChange={event =>
                      setRunnerName(event.target.value)
                    }
                    required
                  />

                  <select
                    value={runnerGroup}
                    onChange={event =>
                      setRunnerGroup(event.target.value)
                    }
                  >
                    {groups.map(group => (
                      <option key={group}>{group}</option>
                    ))}
                  </select>

                  <button className="primary">
                    Add Child
                  </button>
                </form>

                <p className="small-note">
                  Parent accounts can link multiple children.
                  Historical results must be matched to their
                  runner profiles by the club administrator.
                </p>

                <section className="runner-summary">
                  <div className="summary-stat"><span>Activities logged</span><strong>{profileResults.length}</strong></div>
                  <div className="summary-stat"><span>Distance</span><strong>{profileKm.toFixed(1)} km</strong></div>
                  <div className="summary-stat"><span>Personal best</span><strong>{profilePB ? fmt(profilePB) : "—"}</strong></div>
                </section>
                <h3><Award size={18}/> Achievements</h3>
                <p className="small-note">Earn badges separately for running, cycling and walking, plus all-round club activity.</p>
                <h4>All activities</h4>
                <div className="achievement-grid">
                  {overallAchievements.map(item => <div className={`achievement ${item.earned ? "earned" : ""}`} key={item.title}><Award size={20}/><strong>{item.title}</strong><span>{item.desc}</span><small>{item.earned ? "Unlocked" : "Not yet earned"}</small></div>)}
                </div>
                {activityProgress.map(progress => (
                  <section className="achievement-section" key={progress.activity}>
                    <h4>{progress.activity} badges <span className="small-note">({progress.results.length} logged · {progress.km.toFixed(1)} km)</span></h4>
                    <div className="achievement-grid">
                      {progress.achievements.map(item => <div className={`achievement ${item.earned ? "earned" : ""}`} key={item.title}><Award size={20}/><strong>{item.title}</strong><span>{item.desc}</span><small>{item.earned ? "Unlocked" : "Not yet earned"}</small></div>)}
                    </div>
                  </section>
                ))}
                <h3><TrendingUp size={18}/> Recent progress</h3>
                {progressData.length >= 2 ? <div className="progress-chart"><ResponsiveContainer width="100%" height={220}><LineChart data={progressData}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="date"/><YAxis/><Tooltip/><Line type="monotone" dataKey="time" name="Time (seconds)" stroke="#552080" strokeWidth={3}/></LineChart></ResponsiveContainer></div> : <p className="small-note">Log a couple of runs to see your progress chart here.</p>}
                <h3><CalendarDays size={18}/> Recent activities</h3>
                <div className="recent-runs">{profileResults.slice(0,5).map(row => <div className="activity-row" key={row.id}><div><strong>{row.date}</strong><span>{row.distanceKm || 2} km</span></div><strong className="time">{fmt(row.timeSeconds)}</strong></div>)}</div>
                <h3>My Results</h3>

                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Runner</th>
                        <th>Group</th>
                        <th>Time</th>
                      </tr>
                    </thead>

                    <tbody>
                      {myResults.map(row => (
                        <tr key={row.id}>
                          <td>{row.date}</td>
                          <td><button className="text-button" type="button" onClick={() => openPlayerProfile({ name: row.runnerName, id: row.runnerId || null, group: row.group })}>{row.runnerName}</button></td>
                          <td>{row.group}</td>
                          <td className="time">
                            {fmt(row.timeSeconds)}
                          </td>
                        </tr>
                      ))}

                      {!myResults.length && (
                        <tr>
                          <td colSpan="4" className="empty">
                            No linked activities found yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        )}

        {page === "coach" && (
          <section className="content-panel">
            <span className="eyebrow">COACH PORTAL</span>
            <h2>Group progress</h2>
            {!user || !isCoach ? <p>Coach access is restricted. Please sign in with an authorised coach account.</p> : <>
              <p>Review submitted running records and progress by group. This view is read-only; administrators manage profiles and results.</p>
              <label>Choose group <select value={coachGroup} onChange={event => setCoachGroup(event.target.value)}>{groups.filter(g => g !== "Coaches").map(g => <option key={g}>{g}</option>)}</select></label>
              <section className="runner-summary">
                <div className="summary-stat"><span>Runners with results</span><strong>{new Set(rows.filter(r => r.group === coachGroup).map(r => r.runnerId || r.runnerName)).size}</strong></div>
                <div className="summary-stat"><span>Runs recorded</span><strong>{rows.filter(r => r.group === coachGroup).length}</strong></div>
                <div className="summary-stat"><span>Total distance</span><strong>{rows.filter(r => r.group === coachGroup).reduce((s,r) => s + (Number(r.distanceKm)||0),0).toFixed(1)} km</strong></div>
              </section>
              <h3>Group personal bests</h3><div className="table-wrap"><table><thead><tr><th>Runner</th><th>Runs</th><th>Best time</th><th>Latest date</th></tr></thead><tbody>
                {[...new Map(rows.filter(r => r.group === coachGroup).map(r => [r.runnerId || `${r.runnerName}-${r.group}`,r])).values()].map(runner => {
                  const history = rows.filter(r => (r.runnerId && r.runnerId === runner.runnerId) || (!r.runnerId && r.runnerName === runner.runnerName && r.group === coachGroup));
                  return <tr key={runner.runnerId || runner.runnerName}><td>{runner.runnerName}</td><td>{history.length}</td><td className="time">{fmt(Math.min(...history.map(r => Number(r.timeSeconds))))}</td><td>{history.map(r => r.date).sort().at(-1)}</td></tr>;
                })}
                {!rows.some(r => r.group === coachGroup) && <tr><td colSpan="4" className="empty">No runs recorded for this group yet.</td></tr>}
              </tbody></table></div>
            </>}
          </section>
        )}

        {page === "admin" && !isAdmin && (
          <section className="content-panel">
            <span className="eyebrow">CLUB ADMINISTRATION</span>
            <h2>Admin access not recognised</h2>
            <p>You are signed in as <strong>{currentEmail || "an account without an email address"}</strong>, but this build has not matched that address against the admin list.</p>
            <p>Admin email list detected in this build: <strong>{admins.length ? "Yes" : "No"}</strong>.</p>
            <p>If you are the club administrator, check the latest GitHub Actions build log and confirm the <code>VITE_ADMIN_EMAILS</code> repository variable was available during the build. Then redeploy and refresh this site.</p>
            <button className="outline" type="button" onClick={() => setPage("home")}>Back to Home</button>
          </section>
        )}

        {page === "admin" && isAdmin && (
          <section className="content-panel">
            <span className="eyebrow">CLUB ADMINISTRATION</span>
            <h2>Upload Weekly Results</h2>

            <p>
              Paste CSV rows in the format Runner Name, Group, Time, DistanceKm.
              Time can be mm:ss or seconds; distance is optional and defaults to 2 km.
            </p>

            <form onSubmit={uploadResults}>
              <label>
                Run Date
                <input
                  type="date"
                  value={runDate}
                  onChange={event =>
                    setRunDate(event.target.value)
                  }
                  required
                />
              </label>

              <label>
                Results CSV
                <textarea
                  rows="8"
                  value={bulk}
                  onChange={event =>
                    setBulk(event.target.value)
                  }
                />
              </label>

              <button className="primary">
                <Upload size={17} />
                Upload & Publish Results
              </button>
            </form>

            <section className="admin-summary">
              <h3>Runner management</h3>
              <p>Click a runner name to open their individual profile, achievements and result history. Starting 11 is awarded as a profile achievement badge.</p>
              <button className="outline" type="button" onClick={() => refreshRunners().then(() => setNotice("Runner list refreshed.")).catch(error => setNotice(error.message))}>Refresh runner list</button>
              <div className="table-wrap"><table><thead><tr><th>Runner</th><th>Group</th><th>Type</th><th>Actions</th></tr></thead><tbody>
                {allRunners.map(runner => <tr key={runner.id}><td><button className="text-button" type="button" onClick={() => openPlayerProfile(runner)}>{runner.name}</button></td><td><select value={runner.group || groups[0]} onChange={event => changeRunnerGroup(runner.id,event.target.value)}>{groups.map(g => <option key={g}>{g}</option>)}</select></td><td>{runner.isAdultRunner ? "Adult" : "Child"}</td><td><button className="outline" type="button" onClick={() => removeRunner(runner)}>Delete profile</button></td></tr>)}
                {!allRunners.length && <tr><td colSpan="4" className="empty">{runnerLoadError ? `Could not load runner profiles: ${runnerLoadError}. Check Firestore rules allow your admin account to read runners.` : "No runner profiles loaded. Press Refresh runner list."}</td></tr>}
              </tbody></table></div>
              {selectedAdminRunner && <div className="profile-action runner-public-profile"><h2>{selectedAdminRunner.name}</h2><p>Runner profile · {selectedAdminRunner.group || "Not assigned"} · {selectedAdminRunner.isAdultRunner ? "Adult runner" : "Junior runner"}</p><h3>Achievement badges</h3><div className="achievement-grid"><div className={`achievement ${selectedAdminRunner.starting11Badge ? "earned" : ""}`}><Award size={20}/><strong>Starting 11</strong><span>Club-awarded recognition badge</span><small>{selectedAdminRunner.starting11Badge ? "Unlocked" : "Not yet awarded"}</small></div></div><button className={selectedAdminRunner.starting11Badge ? "outline" : "primary"} type="button" onClick={() => toggleStarting11(selectedAdminRunner)}>{selectedAdminRunner.starting11Badge ? "Revoke Starting 11 badge" : "Award Starting 11 badge"}</button><h3>Result history</h3><div className="table-wrap"><table><thead><tr><th>Date</th><th>Activity</th><th>Time</th><th>Distance</th></tr></thead><tbody>{rows.filter(r => r.runnerId === selectedAdminRunner.id || (r.runnerName === selectedAdminRunner.name && !r.runnerId)).map(r => <tr key={r.id}><td>{r.date}</td><td>{r.activity || "Running"}</td><td>{fmt(r.timeSeconds)}</td><td>{r.distanceKm || 2} km</td></tr>)}{!rows.some(r => r.runnerId === selectedAdminRunner.id || (r.runnerName === selectedAdminRunner.name && !r.runnerId)) && <tr><td colSpan="4">No results recorded for this runner.</td></tr>}</tbody></table></div><button className="outline" type="button" onClick={() => setSelectedAdminRunner(null)}>Close runner profile</button></div>}
            </section>
            <section className="admin-summary">
              <h3>Recent result records</h3><p>Edit incorrect times, distances or dates, or delete a result if it should not exist.</p>
              <div className="table-wrap"><table><thead><tr><th>Date</th><th>Runner</th><th>Group</th><th>Time</th><th>Distance</th><th></th></tr></thead><tbody>
                {rows.slice(0,50).map(result => <tr key={result.id}><td>{result.date}</td><td>{result.runnerName}</td><td>{result.group}</td><td>{fmt(result.timeSeconds)}</td><td>{result.distanceKm || 2} km</td><td><button className="outline" type="button" onClick={() => editResult(result)}>Edit</button> <button className="outline" type="button" onClick={() => removeResult(result)}>Delete</button></td></tr>)}
              </tbody></table></div>
            </section>
            <div className="admin-summary"><h3>Current data</h3><p>{rows.length} result records · {activeRunners} runners · {totalKm.toFixed(1)} km recorded</p><p>Admin access requires your email in VITE_ADMIN_EMAILS and suitable Firestore rules.</p></div>
          </section>
        )}
      </main>

      <footer>
        <div className="brand">
          <img className="club-logo footer-logo" src={clubLogo} alt="East Hull Wanderers FC crest" />

          <div>
            <strong>East Hull Wanderers</strong>
            <span>Fitness</span>
          </div>
        </div>

        <p>Built for our club, our players and our community.</p>

        <small>© East Hull Wanderers FC</small>
      </footer>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
