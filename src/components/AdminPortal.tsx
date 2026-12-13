import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { ArrowLeft, ArrowUpRight, Check, ImagePlus, LogOut, MessageCircle, Plus, Save, ShieldCheck, Trash2, UploadCloud, Video, X } from "lucide-react";
import { brand } from "../../config/brand";
import { categories, mediaBucket, supabase } from "../../lib/supabase";
import type { Project, ProjectCategory, ProjectComment } from "../../lib/supabase";

const LOCK_KEY = "kyantra-admin-lock";
const FAILURE_KEY = "kyantra-admin-failures";
const LOCK_DURATION = 15 * 60 * 1000;

function getLockUntil() {
  const parsed = Number(localStorage.getItem(LOCK_KEY) || 0);
  return parsed > Date.now() ? parsed : 0;
}

function formatCountdown(milliseconds: number) {
  const total = Math.max(0, Math.ceil(milliseconds / 1000));
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

export function AdminPortal() {
  const [sessionReady, setSessionReady] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const username = "kyantra";
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loading, setLoading] = useState(false);
  const [lockUntil, setLockUntil] = useState(getLockUntil);
  const [now, setNow] = useState(Date.now());
  const [projects, setProjects] = useState<Project[]>([]);
  const [comments, setComments] = useState<ProjectComment[]>([]);
  const [completedCount, setCompletedCount] = useState(0);
  const [notice, setNotice] = useState("");
  const [editingId, setEditingId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<ProjectCategory>(categories[0]);
  const [techStack, setTechStack] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [savingProject, setSavingProject] = useState(false);
  const locked = lockUntil > now;

  useEffect(() => {
    if (!supabase) {
      setSessionReady(true);
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      setAuthenticated(Boolean(data.session));
      setSessionReady(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => setAuthenticated(Boolean(session)));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!lockUntil || lockUntil > now) return;
    localStorage.removeItem(LOCK_KEY);
    localStorage.removeItem(FAILURE_KEY);
    setLockUntil(0);
  }, [lockUntil, now]);

  async function loadAdminData() {
    if (!supabase || !authenticated) return;
    const [projectResult, commentResult, statsResult] = await Promise.all([
      supabase.from("projects").select("*").order("created_at", { ascending: false }),
      supabase.from("project_comments").select("*").order("created_at", { ascending: false }),
      supabase.from("site_stats").select("completed_projects").eq("id", 1).maybeSingle(),
    ]);
    const errors = [projectResult.error, commentResult.error, statsResult.error].filter(Boolean);
    if (errors.length) setNotice(errors.map((error) => error?.message).join(" · "));
    if (projectResult.data) setProjects(projectResult.data as Project[]);
    if (commentResult.data) setComments(commentResult.data as ProjectComment[]);
    if (statsResult.data) setCompletedCount(statsResult.data.completed_projects);
  }

  useEffect(() => {
    const client = supabase;
    if (!authenticated || !client) return;
    void loadAdminData();
    const channel = client.channel("kyantra-admin-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "projects" }, () => void loadAdminData())
      .on("postgres_changes", { event: "*", schema: "public", table: "project_comments" }, () => void loadAdminData())
      .on("postgres_changes", { event: "*", schema: "public", table: "site_stats" }, () => void loadAdminData())
      .subscribe();
    return () => { void client.removeChannel(channel); };
  // loadAdminData intentionally uses current authenticated state for each subscription refresh.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authenticated]);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    if (locked) return;
    setLoading(true);
    setLoginError("");
    const { data: canAttempt, error: lockCheckError } = await supabase.rpc("admin_login_allowed", { login_name: username.trim() });
    if (lockCheckError) {
      setLoading(false);
      setLoginError(`Could not verify the sign-in lockout: ${lockCheckError.message}`);
      return;
    }
    if (!canAttempt) {
      const until = Date.now() + LOCK_DURATION;
      localStorage.setItem(LOCK_KEY, String(until));
      setLockUntil(until);
      setLoading(false);
      setLoginError("Too many attempts. Access is temporarily locked.");
      return;
    }
    const email = import.meta.env.VITE_ADMIN_LOGIN_EMAIL || `${username.trim()}@kyantra.tech`;
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      const failures = Number(localStorage.getItem(FAILURE_KEY) || 0) + 1;
      localStorage.setItem(FAILURE_KEY, String(failures));
      const { error: trackingError } = await supabase.rpc("record_admin_login_failure", { login_name: username.trim() });
      if (failures >= 5) {
        const until = Date.now() + LOCK_DURATION;
        localStorage.setItem(LOCK_KEY, String(until));
        setLockUntil(until);
        setLoginError("Too many attempts. Access is temporarily locked.");
      } else {
        setLoginError(`Sign-in failed. ${5 - failures} ${5 - failures === 1 ? "attempt" : "attempts"} remaining.`);
      }
      if (trackingError) setNotice(`Database lockout tracking is unavailable: ${trackingError.message}`);
      return;
    }
    localStorage.removeItem(FAILURE_KEY);
    localStorage.removeItem(LOCK_KEY);
    setLockUntil(0);
    const { error: resetError } = await supabase.rpc("clear_admin_login_failures", { login_name: username.trim() });
    if (resetError) setNotice(`Signed in. Database lockout reset needs attention: ${resetError.message}`);
    else setNotice("");
  }

  function startEdit(project: Project) {
    setEditingId(project.id);
    setTitle(project.title);
    setDescription(project.description);
    setCategory(project.category);
    setTechStack(project.tech_stack.join(", "));
    setFiles([]);
    document.getElementById("project-editor")?.scrollIntoView({ behavior: "smooth" });
  }

  function resetEditor() {
    setEditingId("");
    setTitle("");
    setDescription("");
    setCategory(categories[0]);
    setTechStack("");
    setFiles([]);
  }

  async function saveProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setSavingProject(true);
    setNotice("");
    const previous = projects.find((project) => project.id === editingId);
    const newMedia: Project["media"] = [];
    for (const file of files) {
      const path = `${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "-")}`;
      const { error: uploadError } = await supabase.storage.from(mediaBucket).upload(path, file, { upsert: false });
      if (uploadError) {
        const uploadedPaths = newMedia.map((item) => item.path).filter((item): item is string => Boolean(item));
        const { error: cleanupError } = uploadedPaths.length ? await supabase.storage.from(mediaBucket).remove(uploadedPaths) : { error: null };
        setSavingProject(false);
        setNotice(`Upload failed for ${file.name}: ${uploadError.message}${cleanupError ? ` · Uploaded files could not be cleaned up: ${cleanupError.message}` : ""}`);
        return;
      }
      const { data } = supabase.storage.from(mediaBucket).getPublicUrl(path);
      newMedia.push({ path, url: data.publicUrl, type: file.type.startsWith("video/") ? "video" : "image" });
    }
    const payload = {
      title: title.trim(),
      description: description.trim(),
      category,
      tech_stack: techStack.split(",").map((item) => item.trim()).filter(Boolean),
      media: [...(previous?.media || []), ...newMedia],
    };
    const result = editingId
      ? await supabase.from("projects").update(payload).eq("id", editingId)
      : await supabase.from("projects").insert(payload);
    setSavingProject(false);
    if (result.error) {
      const uploadedPaths = newMedia.map((item) => item.path).filter((item): item is string => Boolean(item));
      const { error: cleanupError } = uploadedPaths.length ? await supabase.storage.from(mediaBucket).remove(uploadedPaths) : { error: null };
      setNotice(`Could not save project: ${result.error.message}${cleanupError ? ` · Uploaded files could not be cleaned up: ${cleanupError.message}` : ""}`);
      return;
    }
    setNotice(editingId ? "Project changes saved." : "Project published to the public portfolio.");
    resetEditor();
    await loadAdminData();
  }

  async function deleteProject(project: Project) {
    if (!supabase || !window.confirm(`Delete “${project.title}” and its comments?`)) return;
    const { error } = await supabase.from("projects").delete().eq("id", project.id);
    if (error) {
      setNotice(`Could not delete project: ${error.message}`);
      return;
    }
    const paths = project.media.map((item) => item.path).filter((path): path is string => Boolean(path));
    const { error: storageError } = paths.length ? await supabase.storage.from(mediaBucket).remove(paths) : { error: null };
    setNotice(storageError ? `Project deleted, but some media could not be removed: ${storageError.message}` : "Project deleted.");
    await loadAdminData();
  }

  async function saveCount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    const { error } = await supabase.from("site_stats").upsert({ id: 1, completed_projects: completedCount }, { onConflict: "id" });
    setNotice(error ? `Could not update project count: ${error.message}` : "Live project count updated.");
  }

  async function deleteComment(comment: ProjectComment) {
    if (!supabase) return;
    const { error } = await supabase.from("project_comments").delete().eq("id", comment.id);
    if (error) setNotice(`Could not remove comment: ${error.message}`);
    else {
      setComments((current) => current.filter((entry) => entry.id !== comment.id));
      setNotice("Comment removed.");
    }
  }

  async function signOut() {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) setNotice(`Could not sign out: ${error.message}`);
  }

  const sortedProjects = useMemo(() => projects, [projects]);
  const remainingLock = Math.max(0, lockUntil - now);

  if (!sessionReady) return <div className="admin-loading"><span className="spinner" /> Securing your session…</div>;
  if (!supabase) return (
    <div className="admin-shell"><div className="setup-card"><a className="back-link" href="/"><ArrowLeft size={16} /> Back to Kyantra Tech</a><div className="admin-emblem"><ShieldCheck size={26} /></div><span className="eyebrow">PORTAL CONFIGURATION</span><h1>Connect your workspace.</h1><p>Add your Supabase project URL and anon key to <code>.env</code>, then follow the database and Auth setup in the README.</p><a className="button button-red" href="/">View public storefront <ArrowUpRight size={16} /></a></div></div>
  );
  if (!authenticated) return (
    <div className="admin-shell">
      <a className="back-link login-back" href="/"><ArrowLeft size={16} /> Back to storefront</a>
      <section className="login-card">
        <div className="admin-emblem"><ShieldCheck size={25} /></div>
        <span className="eyebrow">KYANTRA TECH / ADMIN</span>
        <h1>Good to have<br />you back.</h1>
        <p>Sign in with the Kyantra admin account to manage your portfolio.</p>
        <form className="form-stack" onSubmit={signIn}>
          <label>Username<input value={username} readOnly autoComplete="username" required /></label>
          <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required /></label>
          {locked && <div className="lockout-message">Too many attempts. Try again in <strong>{formatCountdown(remainingLock)}</strong>.</div>}
          {loginError && !locked && <div className="inline-error">{loginError}</div>}
          <button className="button button-red button-full" disabled={loading || locked}>{loading ? "Verifying…" : "Secure sign in"} <ArrowUpRight size={16} /></button>
        </form>
        <div className="login-security"><ShieldCheck size={15} /> Protected by Supabase Auth</div>
      </section>
    </div>
  );

  return (
    <div className="admin-dashboard">
      <header className="admin-topbar"><a className="brand-lockup" href="/"><span className="brand-mark">K<span>.</span></span><span className="brand-name">{brand.name}<small>ADMIN CONSOLE</small></span></a><div className="admin-top-actions"><span className="secure-badge"><span className="live-dot" /> SECURE SESSION</span><button className="button button-outline button-small" onClick={signOut}><LogOut size={15} /> Sign out</button></div></header>
      <main className="admin-main">
        <div className="admin-welcome"><div><span className="eyebrow">WORKSPACE / OVERVIEW</span><h1>Command centre<span>.</span></h1><p>Manage your work. Keep the world in sync.</p></div><a className="button button-outline button-small" href="/"><ArrowLeft size={15} /> View storefront</a></div>
        {notice && <div className="notice-banner"><span><Check size={16} /> {notice}</span><button onClick={() => setNotice("")} aria-label="Dismiss"><X size={15} /></button></div>}
        <section className="admin-stats">
          <div className="admin-stat"><span>LIVE COMPLETED PROJECTS</span><strong>{completedCount.toString().padStart(2, "0")}</strong><small>Displayed on public homepage</small></div>
          <div className="admin-stat"><span>PUBLISHED PROJECTS</span><strong>{projects.length.toString().padStart(2, "0")}</strong><small>Portfolio entries</small></div>
          <div className="admin-stat"><span>COMMUNITY COMMENTS</span><strong>{comments.length.toString().padStart(2, "0")}</strong><small>Across all projects</small></div>
          <form className="count-editor" onSubmit={saveCount}><label htmlFor="project-count">Update live count</label><div><input id="project-count" type="number" min="0" max="99999" value={completedCount} onChange={(e) => setCompletedCount(Number(e.target.value))} /><button className="button button-red" aria-label="Save project count"><Save size={16} /></button></div></form>
        </section>
        <section className="admin-panel" id="project-editor">
          <div className="panel-heading"><div><span className="eyebrow">PORTFOLIO MANAGEMENT</span><h2>{editingId ? "Edit project" : "Publish a project"}</h2></div><span className="panel-count">{projects.length} ENTRIES</span></div>
          <form className="project-editor-form" onSubmit={saveProject}>
            <label>Project title<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Smart greenhouse controller" required maxLength={120} /></label>
            <label>Category<select value={category} onChange={(e) => setCategory(e.target.value as ProjectCategory)}>{categories.map((entry) => <option key={entry}>{entry}</option>)}</select></label>
            <label className="full-field">Description<textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What did you build, and what makes it useful?" rows={3} required maxLength={2000} /></label>
            <label className="full-field">Tech stack <span className="label-hint">Separate each item with a comma</span><input value={techStack} onChange={(e) => setTechStack(e.target.value)} placeholder="ESP32, C++, React, Supabase" /></label>
            <label className="full-field upload-zone"><input type="file" accept="image/*,video/*" multiple onChange={(e) => setFiles(Array.from(e.target.files || []))} /><span className="upload-icon"><UploadCloud size={21} /></span><strong>{files.length ? `${files.length} file${files.length > 1 ? "s" : ""} selected` : "Add photos & video clips"}</strong><small>Images and videos · select multiple · max size per file follows Storage limits</small><span className="upload-file-list">{files.map((file) => file.name).join(" · ")}</span></label>
            {editingId && <div className="existing-media">Existing media stays attached unless the project is deleted.<div>{projects.find((project) => project.id === editingId)?.media.map((item) => item.type === "video" ? <Video key={item.url} size={16} /> : <ImagePlus key={item.url} size={16} />)}</div></div>}
            <div className="editor-actions"><button type="submit" className="button button-red" disabled={savingProject}>{savingProject ? "Saving…" : editingId ? "Save changes" : "Publish project"} {editingId ? <Save size={16} /> : <Plus size={17} />}</button>{editingId && <button type="button" className="button button-quiet" onClick={resetEditor}>Cancel edit</button>}</div>
          </form>
        </section>
        <section className="admin-panel">
          <div className="panel-heading"><div><span className="eyebrow">YOUR WORK, LIVE</span><h2>Published projects</h2></div></div>
          <div className="admin-project-list">{sortedProjects.map((project) => <article className="admin-project-row" key={project.id}><div className="admin-project-thumb">{project.media[0]?.type === "image" ? <img src={project.media[0].url} alt="" /> : <span>{project.category === categories[0] ? <ImagePlus size={18} /> : <UploadCloud size={18} />}</span>}</div><div className="admin-project-info"><span>{project.category}</span><strong>{project.title}</strong><small>{project.tech_stack.join(" · ") || "No tech stack added"}</small></div><button className="icon-button" onClick={() => startEdit(project)} aria-label={`Edit ${project.title}`}><Save size={16} /></button><button className="icon-button delete-button" onClick={() => void deleteProject(project)} aria-label={`Delete ${project.title}`}><Trash2 size={16} /></button></article>)}</div>
          {!projects.length && <p className="empty-admin">No portfolio entries yet. Publish your first project above.</p>}
        </section>
        <section className="admin-panel comments-panel">
          <div className="panel-heading"><div><span className="eyebrow">COMMUNITY</span><h2>Project conversations</h2></div><span className="panel-count"><MessageCircle size={14} /> REALTIME</span></div>
          <div className="moderation-list">{comments.map((comment) => <article className="moderation-row" key={comment.id}><div className="comment-avatar">{comment.name.slice(0, 1).toUpperCase()}</div><div className="moderation-body"><div><strong>{comment.name}</strong><span>{projects.find((project) => project.id === comment.project_id)?.title || "Project"}</span></div><p>{comment.comment}</p><small>{new Date(comment.created_at).toLocaleString()}</small></div><button className="icon-button delete-button" onClick={() => void deleteComment(comment)} aria-label="Delete comment"><Trash2 size={16} /></button></article>)}</div>
          {!comments.length && <p className="empty-admin">No comments yet. New conversations will appear here live.</p>}
        </section>
        <footer className="admin-footer"><span>KYANTRA TECH / PRIVATE WORKSPACE</span><span>Changes sync to the storefront in real time.</span></footer>
      </main>
    </div>
  );
}
