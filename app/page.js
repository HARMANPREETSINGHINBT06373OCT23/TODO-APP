"use client";

import { useEffect, useMemo, useState } from "react"; 


/**
 * Single-file SparkleTasks with Auth (localStorage demo)
 * Paste into app/page.js (Next.js) and run.
 *
 * Note: This is a frontend-only demo using localStorage for persistence.
 * In production you'd replace storage/auth with a backend (Supabase/Firebase).
 */

/* -------------------- helpers -------------------- */ 

const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
const clamp = (n, a = 0, b = 100) => Math.min(b, Math.max(a, n));

/* -------------------- Simple sparkle effect -------------------- */
function spawnSparkle(x, y, color = null) {
  const el = document.createElement("span");
  el.className = "sparkle";
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  if (color) el.style.background = color;
  document.body.appendChild(el);
  // remove after animation
  setTimeout(() => el.remove(), 1200);
}
function useSparkles() {
  useEffect(() => {
    // global click sparkles
    function onClick(e) {
      spawnSparkle(e.pageX, e.pageY);
      // small cluster
      for (let i = 0; i < 6; i++) {
        setTimeout(() => spawnSparkle(e.pageX + (Math.random() - 0.5) * 40, e.pageY + (Math.random() - 0.5) * 40, `hsl(${Math.floor(Math.random()*50 + 180)},80%,60%)`), i * 30);
      }
    }
    window.addEventListener("click", onClick);
    return () => window.removeEventListener("click", onClick);
  }, []);
} 

/* -------------------- auth & storage -------------------- */
const USERS_KEY = "sparkle_users_v1";
const CURRENT_KEY = "sparkle_current_v1";

function loadUsers() {
  try {
    return JSON.parse(localStorage.getItem(USERS_KEY) || "{}");
  } catch {
    return {};
  }
}
function saveUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}
function loadCurrent() {
  try {
    return JSON.parse(localStorage.getItem(CURRENT_KEY) || "null");
  } catch {
    return null;
  }
}
function saveCurrent(email) {
  localStorage.setItem(CURRENT_KEY, JSON.stringify(email));
}

/* -------------------- main component -------------------- */
export default function Page() {
  useSparkles();
  

  /* auth state */
  const [currentEmail, setCurrentEmail] = useState(null); // email string
  const [users, setUsers] = useState(() => loadUsers());
  const [view, setView] = useState("auth"); // auth | app

  /* auth forms */
  const [authMode, setAuthMode] = useState("signin"); // signin | signup | forgot
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "", security: "" });
  const [message, setMessage] = useState("");

  /* todos */
  const [todos, setTodos] = useState([]);
  const [newTask, setNewTask] = useState("");
  const [priority, setPriority] = useState("Medium");
  const [query, setQuery] = useState("");

  /* load saved current user and their todos on mount */
  useEffect(() => {
    const cur = loadCurrent();
    setCurrentEmail(cur);
    const loadedUsers = loadUsers();
    setUsers(loadedUsers);
    if (cur && loadedUsers[cur]) {
      setTodos(loadedUsers[cur].todos || []);
      setView("app");
    } else {
      setView("auth");
    }
  }, []);

  /* persist users state */
  useEffect(() => {
    saveUsers(users);
  }, [users]);

  /* helpers: sign up / sign in / sign out / delete / forgot */
  function signUp({ name, email, password, security }) {
    email = email.trim().toLowerCase();
    if (!name || !email || !password || !security) return setMessage("All fields required.");
    if (users[email]) return setMessage("An account with this email already exists.");
    const newUser = { name, email, password, security, todos: [] };
    const next = { ...users, [email]: newUser };
    setUsers(next);
    saveUsers(next);
    saveCurrent(email);
    setCurrentEmail(email);
    setTodos([]);
    setView("app");
    setMessage(`Thank you for signing up, ${name}!`);
  }
  function signIn({ email, password }) {
    email = email.trim().toLowerCase();
    const u = users[email];
    if (!u) return setMessage("No account with that email.");
    if (u.password !== password) return setMessage("Incorrect password.");
    saveCurrent(email);
    setCurrentEmail(email);
    setTodos(u.todos || []);
    setView("app");
    setMessage(`Welcome back, ${u.name}!`);
  }
  function signOut() {
    saveCurrent(null);
    setCurrentEmail(null);
    setTodos([]);
    setView("auth");
    setAuthMode("signin");
    setMessage("Signed out.");
  }
  function deleteAccount({ email, password, security }) {
    email = email.trim().toLowerCase();
    const u = users[email];
    if (!u) return setMessage("No account with that email.");
    if (u.password !== password) return setMessage("Password incorrect.");
    if (u.security !== security) return setMessage("Security answer incorrect.");
    const next = { ...users };
    delete next[email];
    setUsers(next);
    saveUsers(next);
    saveCurrent(null);
    setCurrentEmail(null);
    setTodos([]);
    setView("auth");
    setMessage("Account deleted successfully.");
  }
  function forgotStep1(email) {
    email = email.trim().toLowerCase();
    const u = users[email];
    if (!u) return setMessage("No account with that email.");
    setMessage("");
    // show security answer input: we'll keep authMode = 'forgot' and store partial
    setForm((f) => ({ ...f, email, securityQuestion: `What is your favorite dish?` }));
  }
  function forgotVerify(email, security, newPassword) {
    email = email.trim().toLowerCase();
    const u = users[email];
    if (!u) return setMessage("No account with that email.");
    if (u.security !== security) return setMessage("Security answer incorrect.");
    if (!newPassword) return setMessage("New password cannot be empty.");
    const next = { ...users, [email]: { ...u, password: newPassword } };
    setUsers(next);
    setMessage("Password reset. You can now sign in.");
    setAuthMode("signin");
  }

  /* todos helpers: persist per-user */
  function persistTodos(nextTodos) {
    if (!currentEmail) return setTodos(nextTodos);
    const u = users[currentEmail] || {};
    const nextUsers = { ...users, [currentEmail]: { ...u, todos: nextTodos } };
    setUsers(nextUsers);
    setTodos(nextTodos);
  }
  function addTodo() {
    const text = newTask.trim();
    if (!text) return setMessage("Enter a task.");
    const t = {
      id: uid(),
      text,
      completed: false,
      progress: 0,
      priority,
      comment: "",
      createdAt: Date.now(),
    };
    const next = [t, ...todos];
    persistTodos(next);
    setNewTask("");
    setPriority("Medium");
    setMessage("");
  }
  function toggleTodo(id) {
    const next = todos.map((x) => (x.id === id ? { ...x, completed: !x.completed, progress: !x.completed ? 100 : x.progress } : x));
    persistTodos(next);
    // sparkle on toggle
    const rect = document.body.getBoundingClientRect();
    spawnSparkle(rect.width * 0.5, rect.height * 0.25, "#7ee3b0");
  }
  function updateTodo(id, patch) {
    const next = todos.map((x) => (x.id === id ? { ...x, ...patch } : x));
    persistTodos(next);
  }
  function deleteTodo(id) {
    const next = todos.filter((x) => x.id !== id);
    persistTodos(next);
  }

  /* derived values */
  const filtered = todos.filter((t) => t.text.toLowerCase().includes(query.toLowerCase()));
  const completedCount = todos.filter((t) => t.completed).length;
  const progressAvg = todos.length ? Math.round(todos.reduce((a, b) => a + (b.progress || 0), 0) / todos.length) : 0;

  /* small UI helpers */
  const clearMessage = () => setMessage("");

  /* -------------------- UI -------------------- */
  return (
    
    <div className="min-h-screen bg-gradient-to-b from-sky-50 to-white dark:from-slate-900 dark:to-slate-950 text-slate-900 dark:text-slate-100">
      {/* sparkle CSS */}
      <style>{`
        .sparkle {
          position: absolute;
          pointer-events: none;
          width: 10px; height: 10px;
          border-radius: 999px;
          transform-origin: center;
          background: radial-gradient(circle at 30% 30%, white 10%, rgba(255,255,255,0.9) 30%, transparent 70%);
          box-shadow: 0 0 12px 4px rgba(120,200,255,0.15), 0 0 30px rgba(0,120,255,0.06);
          animation: sparkle-move 900ms ease-out forwards;
          z-index: 9999;
        }
        @keyframes sparkle-move {
          0% { opacity: 1; transform: translate(-50%, -50%) scale(0.6) translateY(0); filter: blur(0px);}
          70% { opacity: 1; transform: translate(-50%, -150%) scale(1.2) translateZ(0); filter: blur(1px);}
          100% { opacity: 0; transform: translate(-50%, -250%) scale(1.6); filter: blur(2px);}
        }
        /* small scrollbar polish */
        ::-webkit-scrollbar { height:8px; width:8px }
        ::-webkit-scrollbar-thumb { background: rgba(100,100,120,0.2); border-radius:999px }
      `}</style>

      {/* Header */}
      <header className="sticky top-0 z-20 backdrop-blur bg-white/60 dark:bg-slate-900/60 border-b border-slate-200/60 dark:border-slate-800/60">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-sky-400 to-indigo-500 shadow-lg flex items-center justify-center text-white font-bold">S</div>
            <div>
              <h1 className="text-lg font-semibold">SparkleTasks</h1>
              <p className="text-xs text-slate-600 dark:text-slate-300">Beautiful, responsive todo app</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {currentEmail ? (
              <>
                <div className="text-sm text-slate-700 dark:text-slate-200 mr-2">Signed in as <span className="font-medium">{users[currentEmail]?.name || currentEmail}</span></div>
                <button onClick={signOut} className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-700">Sign out</button>
               
              </>
            ) : (
              <>
                <button onClick={() => { setAuthMode("signin"); setView("auth"); }} className="px-3 py-2 rounded-xl bg-sky-600 text-white">Login</button>
                <button onClick={() => { setAuthMode("signup"); setView("auth"); }} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700">Create</button>
               
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main */}
      <main className="max-w-4xl mx-auto px-4 py-6">
        {/* Message */}
        {message && (
          <div className="mb-4 rounded-xl p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200">
            <div className="flex items-center justify-between gap-3">
              <div className="text-sm">{message}</div>
              <div>
                <button onClick={() => setMessage("")} className="text-xs underline">Dismiss</button>
              </div>
            </div>
          </div>
        )}

        {/* Auth view */}
        {view === "auth" && !currentEmail && (
          <div className="grid gap-4">
            {authMode === "signin" && (
              <div className="bg-white dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 rounded-2xl p-4 shadow-sm">
                <h2 className="text-lg font-semibold mb-2">Sign in</h2>
                <label className="text-sm">Email</label>
                <input value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} className="mt-1 mb-2 w-full rounded-xl border px-3 py-2" />
                <label className="text-sm">Password</label>
                <input value={form.password} type="password" onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} className="mt-1 mb-3 w-full rounded-xl border px-3 py-2" />
                <div className="flex items-center gap-2">
                  <button onClick={() => signIn({ email: form.email, password: form.password })} className="px-4 py-2 rounded-xl bg-sky-600 text-white">Sign in</button>
                  <button onClick={() => { setAuthMode("forgot"); setMessage(""); }} className="text-sm underline">Forgot password?</button>
                </div>
                <div className="mt-3 text-sm text-slate-600">No account? <button onClick={() => setAuthMode("signup")} className="underline">Create one</button></div>
              </div>
            )}

            {authMode === "signup" && (
              <div className="bg-white dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 rounded-2xl p-4 shadow-sm">
                <h2 className="text-lg font-semibold mb-2">Create account</h2>
                <label className="text-sm">Name</label>
                <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="mt-1 mb-2 w-full rounded-xl border px-3 py-2" />
                <label className="text-sm">Email</label>
                <input value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} className="mt-1 mb-2 w-full rounded-xl border px-3 py-2" />
                <label className="text-sm">Password</label>
                <input value={form.password} type="password" onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} className="mt-1 mb-2 w-full rounded-xl border px-3 py-2" />
                <label className="text-sm">Verify Password</label>
                <input value={form.confirm} type="password" onChange={(e) => setForm((f) => ({ ...f, confirm: e.target.value }))} className="mt-1 mb-2 w-full rounded-xl border px-3 py-2" />
                <label className="text-sm">Security question (favorite dish)</label>
                <input value={form.security} onChange={(e) => setForm((f) => ({ ...f, security: e.target.value }))} className="mt-1 mb-3 w-full rounded-xl border px-3 py-2" />
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      if (!form.name || !form.email || !form.password || !form.confirm || !form.security) return setMessage("All fields required.");
                      if (form.password !== form.confirm) return setMessage("Passwords do not match.");
                      signUp({ name: form.name, email: form.email, password: form.password, security: form.security });
                      setForm({ name: "", email: "", password: "", confirm: "", security: "" });
                    }}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 text-white"
                  >
                    Create account
                  </button>
                  <button onClick={() => setAuthMode("signin")} className="text-sm underline">Have an account?</button>
                </div>
              </div>
            )}

            {authMode === "forgot" && (
              <div className="bg-white dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 rounded-2xl p-4 shadow-sm">
                <h2 className="text-lg font-semibold mb-2">Reset password</h2>
                {!form.securityQuestion && (
                  <>
                    <label className="text-sm">Email</label>
                    <input value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} className="mt-1 mb-3 w-full rounded-xl border px-3 py-2" />
                    <button onClick={() => forgotStep1(form.email)} className="px-4 py-2 rounded-xl bg-amber-400 text-white">Next</button>
                    <div className="mt-3 text-sm text-slate-600">Hint: security question is the favorite dish you chose when signing up.</div>
                  </>
                )}
                {form.securityQuestion && (
                  <>
                    <div className="text-sm mb-2">Security question: {form.securityQuestion}</div>
                    <input placeholder="Answer" value={form.security} onChange={(e) => setForm((f) => ({ ...f, security: e.target.value }))} className="mt-1 mb-2 w-full rounded-xl border px-3 py-2" />
                    <input placeholder="New password" type="password" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} className="mt-1 mb-3 w-full rounded-xl border px-3 py-2" />
                    <div className="flex gap-2">
                      <button onClick={() => forgotVerify(form.email, form.security, form.password)} className="px-4 py-2 rounded-xl bg-emerald-500 text-white">Reset</button>
                      <button onClick={() => { setAuthMode("signin"); setForm({}); }} className="px-4 py-2 rounded-xl border">Cancel</button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {/* App (when logged in) */}
        {view === "app" && currentEmail && (
          <div className="grid gap-4">
            {/* top stats */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-2xl p-4 bg-white/80 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60">
                <div className="text-xs text-slate-500">Total</div>
                <div className="text-2xl font-bold">{todos.length}</div>
              </div>
              <div className="rounded-2xl p-4 bg-white/80 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60">
                <div className="text-xs text-slate-500">Completed</div>
                <div className="text-2xl font-bold text-emerald-600">{completedCount}</div>
              </div>
              <div className="rounded-2xl p-4 bg-white/80 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60">
                <div className="text-xs text-slate-500">Average Progress</div>
                <div className="mt-2 h-3 rounded-full bg-slate-200/70 overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-emerald-400 to-sky-500" style={{ width: `${progressAvg}%` }} />
                </div>
                <div className="text-sm mt-1 font-medium">{progressAvg}%</div>
              </div>
            </div>

            {/* add task */}
            <div className="rounded-2xl p-4 bg-white/80 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60">
              <div className="flex flex-col sm:flex-row gap-3">
                <input value={newTask} onChange={(e) => setNewTask(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addTodo()} placeholder="Add something to do..." className="flex-1 rounded-xl border px-3 py-2" />
                <select value={priority} onChange={(e) => setPriority(e.target.value)} className="rounded-xl border px-3 py-2">
                  <option>High</option>
                  <option>Medium</option>
                  <option>Low</option>
                </select>
                <button onClick={addTodo} className="rounded-xl px-4 py-2 bg-gradient-to-r from-sky-500 to-indigo-600 text-white">Add</button>
              </div>
              <div className="mt-3 flex gap-2">
                <input placeholder="Search..." value={query} onChange={(e) => setQuery(e.target.value)} className="flex-1 rounded-xl border px-3 py-2" />
                <button onClick={() => { setQuery(""); setMessage("Search cleared."); }} className="px-3 py-2 rounded-xl border">Clear</button>
              </div>
            </div>

            {/* list */}
            <ul className="space-y-3">
              {filtered.length === 0 && <div className="text-center text-slate-500">No tasks to show — add one ✨</div>}
              {filtered.map((task) => (
                <li key={task.id} className="rounded-2xl p-4 bg-white/80 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 flex flex-col sm:flex-row gap-3">
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={task.completed}
                      onChange={() => toggleTodo(task.id)}
                      className="mt-1 h-5 w-5 accent-emerald-500"
                      aria-label="Mark done"
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className={`text-base font-medium ${task.completed ? "line-through text-slate-400" : ""}`}>{task.text}</div>
                        <div className="text-xs text-slate-500 mt-1">Priority: <span className="font-semibold">{task.priority}</span></div>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <div className="text-xs text-slate-500">{new Date(task.createdAt).toLocaleString()}</div>
                        <div className="flex items-center gap-2">
                          <button onClick={() => {
                            if (confirm("Delete this task?")) deleteTodo(task.id);
                          }} className="px-2 py-1 rounded-xl text-rose-600 border border-rose-100">Delete</button>
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-col sm:flex-row sm:items-center gap-3">
                      <label className="text-xs text-slate-500">Progress: {task.progress}%</label>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={task.progress}
                        onChange={(e) => {
                          const p = clamp(parseInt(e.target.value || "0"));
                          updateTodo(task.id, { progress: p, completed: p === 100 ? true : task.completed });
                          // small sparkle on slider change
                          const rect = document.querySelector("main").getBoundingClientRect();
                          spawnSparkle(rect.left + rect.width * Math.random(), rect.top + rect.height * Math.random(), "#84f1d1");
                        }}
                        className="w-full sm:w-48 accent-emerald-500"
                      />
                      <select value={task.priority} onChange={(e) => updateTodo(task.id, { priority: e.target.value })} className="rounded-xl border px-2 py-1">
                        <option>High</option>
                        <option>Medium</option>
                        <option>Low</option>
                      </select>
                    </div>

                    <textarea value={task.comment || ""} onChange={(e) => updateTodo(task.id, { comment: e.target.value })} placeholder="Add a comment..." className="mt-3 w-full rounded-xl border p-2" />
                  </div>
                </li>
              ))}
            </ul>

            {/* account actions */}
            <div className="rounded-2xl p-4 bg-white/80 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 flex flex-col sm:flex-row gap-3 justify-between items-center">
              <div>
                <div className="text-sm">Account: <span className="font-semibold">{users[currentEmail]?.name}</span> (<span className="text-xs">{currentEmail}</span>)</div>
                <div className="text-xs text-slate-500">Signed in on this device. Data stored locally.</div>
              </div>
              <div className="flex gap-2">
                <button onClick={() => {
                  // show delete account prompt
                  const email = prompt("Type your email to confirm delete:");
                  const pwd = prompt("Type your password:");
                  const ans = prompt("What is your favorite dish?");
                  if (email && pwd && ans) deleteAccount({ email, password: pwd, security: ans });
                }} className="px-3 py-2 rounded-xl border text-rose-600">Delete account</button>

                <button onClick={() => {
                  // simple export/import idea
                  const exported = JSON.stringify(users[currentEmail] || {});
                  navigator.clipboard.writeText(exported).then(() => alert("Account data copied to clipboard (JSON)."));
                }} className="px-3 py-2 rounded-xl border">Export data</button>
              </div>
            </div>
          </div>
        )}

        {/* If viewing auth but already logged in (rare) */}
        {view === "auth" && currentEmail && (
          <div className="mt-6 text-center">
            <button onClick={() => { setView("app"); }} className="px-4 py-2 rounded-xl bg-emerald-500 text-white">Go to your tasks</button>
          </div>
        )}
      </main>

      {/* tiny footer */}
      <footer className="max-w-4xl mx-auto px-4 pb-6 text-center text-xs text-slate-500">
        <div>Demo only — data is stored locally on your device. To connect a backend, integrate Supabase/Firebase.</div>
      </footer>
    </div>
  );
}
