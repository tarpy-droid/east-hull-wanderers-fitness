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
