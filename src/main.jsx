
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
  ShieldCheck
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
  const [children, setChildren] = useState([]);
  const [childTimes, setChildTimes] = useState({});

  const [runDate, setRunDate] = useState(
    new Date().toISOString().slice(0, 10)
  );

  const [bulk, setBulk] = useState(
    "Runner Name,Group,Time\nExample Runner,Under 10s,10:42"
  );

  const isAdmin =
    user && admins.includes(user.email?.toLowerCase());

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

        // Create the adult's own runner profile and parent account record together.
        const runnerRef = doc(collection(db, "runners"));
        const userRef = doc(db, "users", credential.user.uid);
        const batch = writeBatch(db);

        batch.set(runnerRef, {
          name: cleanName(displayName),
          group: myRunnerGroup,
          accountUid: credential.user.uid,
          parentUid: credential.user.uid,
          isAdultRunner: true,
          createdAt: new Date().toISOString()
        });

        batch.set(userRef, {
          email: credential.user.email,
          displayName: cleanName(displayName),
          ownRunnerId: runnerRef.id,
          childIds: [],
          role: "parent",
          createdAt: new Date().toISOString()
        });

        await batch.commit();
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
        timeSeconds: seconds,
        date: runDate,
        submittedBy: user.uid,
        createdAt: new Date().toISOString()
      });

      await refreshResults();
      setMyRunTime("");
      setNotice("Your run time has been submitted.");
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
        timeSeconds: seconds,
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

        const [name, group, time] = parts;

        const bits = time.split(":").map(Number);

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
    const filtered =
      selectedGroup === "Overall Club"
        ? rows
        : rows.filter(row => row.group === selectedGroup);

    const personalBests = new Map();

    filtered.forEach(row => {
      const key = `${row.runnerName}-${row.group}`;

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

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <img className="club-logo" src="/src/assets/east-hull-wanderers-logo.jpg" alt="East Hull Wanderers FC crest" />
          <div>
            <strong>East Hull Wanderers</strong>
            <span>Fitness</span>
          </div>
        </div>

        <nav>
          <button onClick={() => setPage("home")}>Home</button>
          <button onClick={() => setPage("results")}>Leaderboards</button>
          <button onClick={() => setPage("profile")}>My Profile</button>

          {isAdmin && (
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
                  Our club fitness programme. Track your times,
                  celebrate your progress and chase your personal
                  best across our running challenges.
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
                  <img className="hero-logo" src="/src/assets/east-hull-wanderers-logo.jpg" alt="East Hull Wanderers FC — From the Estuary, We Rise" />
                </div>
                <div className="art-tag">FROM THE ESTUARY, WE RISE</div>
                <div className="track"></div>
              </div>
            </section>

            <section className="stats">
              <div>
                <Timer />
                <strong>2 Kilometres</strong>
                <span>Our St John's home course</span>
              </div>

              <div>
                <Users />
                <strong>All Age Groups</strong>
                <span>Club-wide fitness programme</span>
              </div>

              <div>
                <TrendingUp />
                <strong>Every Week</strong>
                <span>Track your progress</span>
              </div>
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
              {groups.map((group, index) => (
                <button
                  className="group-card"
                  key={group}
                  onClick={() => {
                    setSelectedGroup(group);
                    setPage("results");
                  }}
                >
                  <span className="group-number">
                    {String(index + 1).padStart(2, "0")}
                  </span>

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
            <span className="eyebrow">CLUB PERSONAL BESTS</span>
            <h2>Leaderboards</h2>

            <p>
              The Overall Club leaderboard ranks each runner's
              best recorded time once. Select a group to view
              its personal bests.
            </p>

            <div className="filters">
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
                    <th>Personal Best</th>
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

                      <td>{row.runnerName}</td>
                      <td>{row.group}</td>
                      <td className="time">
                        {fmt(row.timeSeconds)}
                      </td>
                      <td>{row.date}</td>
                    </tr>
                  ))}

                  {!leaderboard.length && (
                    <tr>
                      <td colSpan="5" className="empty">
                        No results recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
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
              Parents can register and manage their children's
              running profiles.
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
                  <label>
                    Your Running Group
                    <select
                      value={myRunnerGroup}
                      onChange={event => setMyRunnerGroup(event.target.value)}
                    >
                      {groups.map(group => <option key={group}>{group}</option>)}
                    </select>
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
                      <input
                        placeholder="Your time (e.g. 10:42)"
                        value={myRunTime}
                        onChange={event => setMyRunTime(event.target.value)}
                        required
                      />
                      <input type="date" value={runDate} onChange={event => setRunDate(event.target.value)} required />
                      <button className="primary">Submit Time</button>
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
                          <input
                            placeholder="Child's time (e.g. 10:42)"
                            value={childTimes[child.id] || ""}
                            onChange={event => setChildTimes(current => ({
                              ...current,
                              [child.id]: event.target.value
                            }))}
                            required
                          />
                          <input type="date" value={runDate} onChange={event => setRunDate(event.target.value)} required />
                          <button className="primary">Submit Child's Time</button>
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
                          <td>{row.runnerName}</td>
                          <td>{row.group}</td>
                          <td className="time">
                            {fmt(row.timeSeconds)}
                          </td>
                        </tr>
                      ))}

                      {!myResults.length && (
                        <tr>
                          <td colSpan="4" className="empty">
                            No linked results found yet.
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

        {page === "admin" && (
          <section className="content-panel">
            <span className="eyebrow">CLUB ADMINISTRATION</span>
            <h2>Upload Weekly Results</h2>

            <p>
              Paste CSV rows in the format Runner Name, Group,
              Time. Time can be mm:ss or seconds.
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

            <p className="small-note">
              Admin access requires your email to be listed in
              VITE_ADMIN_EMAILS and secured in Firestore rules.
            </p>
          </section>
        )}
      </main>

      <footer>
        <div className="brand">
          <img className="club-logo footer-logo" src="/src/assets/east-hull-wanderers-logo.jpg" alt="East Hull Wanderers FC crest" />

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
