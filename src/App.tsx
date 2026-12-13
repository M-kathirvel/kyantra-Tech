import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDown, ArrowRight, ArrowUpRight, Cpu, Layers3, MessageCircle, Radio, Sparkles, TerminalSquare, Zap } from "lucide-react";
import { brand } from "../config/brand";
import { ContactSection } from "./components/ContactSection";
import { EnquiryModal } from "./components/EnquiryModal";
import { ProjectCard } from "./components/ProjectCard";
import { SiteHeader } from "./components/SiteHeader";
import { AdminPortal } from "./components/AdminPortal";
import { categories, supabase } from "../lib/supabase";
import type { Project, ProjectCategory, ProjectComment } from "../lib/supabase";

const demoProjects: Project[] = [
  {
    id: "demo-hardware", title: "Adaptive power monitor", description: "A compact, real-time power monitoring system that turns raw electrical data into clear, actionable insight for the workshop.", category: "Hardware Projects", tech_stack: ["ESP32", "C++", "Current sensing"], media: [], created_at: "2025-03-16T00:00:00.000Z",
  },
  {
    id: "demo-software", title: "Signal — operations dashboard", description: "A focused analytics interface that brings live device telemetry, alerts, and performance trends into one calm, useful workspace.", category: "Software Projects", tech_stack: ["React", "TypeScript", "Realtime"], media: [], created_at: "2025-01-21T00:00:00.000Z",
  },
  {
    id: "demo-hybrid", title: "Connected environment station", description: "A sensor-to-screen system connecting local environmental readings with a live web dashboard for remote monitoring.", category: "Hardware + Software Projects", tech_stack: ["IoT", "MQTT", "Web dashboard"], media: [], created_at: "2024-12-05T00:00:00.000Z",
  },
];

const categoryDetails = [
  { title: "Hardware Projects" as const, label: "01 / HARDWARE", text: "Circuits, embedded systems & things that move.", image: "/images/stack-hardware.svg", Icon: Cpu, metric: "BUILT FROM THE BOARD UP" },
  { title: "Software Projects" as const, label: "02 / SOFTWARE", text: "Thoughtful interfaces & dependable digital tools.", image: "/images/stack-software.svg", Icon: TerminalSquare, metric: "DESIGNED FOR WHAT'S NEXT" },
  { title: "Hardware + Software Projects" as const, label: "03 / CONNECTED", text: "Intelligent systems where the physical meets digital.", image: "/images/stack-hybrid.svg", Icon: Layers3, metric: "HARDWARE MEETS SOFTWARE" },
];

function Storefront() {
  const [projects, setProjects] = useState<Project[]>(demoProjects);
  const [comments, setComments] = useState<ProjectComment[]>([]);
  const [completedCount, setCompletedCount] = useState(0);
  const [activeFilter, setActiveFilter] = useState<ProjectCategory | "All">("All");
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const [syncStatus, setSyncStatus] = useState<"connecting" | "live" | "preview">("connecting");
  const [syncError, setSyncError] = useState("");

  useEffect(() => {
    const handleEnquiryClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (target.closest('a[href="#enquiry"]')) {
        event.preventDefault();
        setEnquiryOpen(true);
      }
    };
    document.addEventListener("click", handleEnquiryClick);
    return () => document.removeEventListener("click", handleEnquiryClick);
  }, []);

  useEffect(() => {
    if (!supabase) {
      setSyncStatus("preview");
      return;
    }

    let active = true;
    async function loadStorefront() {
      if (!supabase) return;
      const [projectResult, commentResult, statsResult] = await Promise.all([
        supabase.from("projects").select("*").order("created_at", { ascending: false }),
        supabase.from("project_comments").select("*").order("created_at", { ascending: true }),
        supabase.from("site_stats").select("completed_projects").eq("id", 1).maybeSingle(),
      ]);
      if (!active) return;
      const errors = [projectResult.error, commentResult.error, statsResult.error].filter(Boolean);
      if (errors.length) setSyncError(errors.map((error) => error?.message).join(" · "));
      if (projectResult.data) setProjects(projectResult.data as Project[]);
      if (commentResult.data) setComments(commentResult.data as ProjectComment[]);
      if (statsResult.data) setCompletedCount(statsResult.data.completed_projects);
      setSyncStatus(errors.length ? "preview" : "live");
    }
    void loadStorefront();
    const channel = supabase.channel("kyantra-public-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "projects" }, () => void loadStorefront())
      .on("postgres_changes", { event: "*", schema: "public", table: "project_comments" }, (payload) => {
        if (payload.eventType === "INSERT") {
          const next = payload.new as ProjectComment;
          setComments((current) => current.some((item) => item.id === next.id) ? current : [...current, next]);
        } else if (payload.eventType === "DELETE") {
          const old = payload.old as Partial<ProjectComment>;
          setComments((current) => current.filter((item) => item.id !== old.id));
        }
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "site_stats" }, (payload) => {
        if (payload.new && "completed_projects" in payload.new) setCompletedCount(Number(payload.new.completed_projects));
      })
      .subscribe((status) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") setSyncError("Realtime connection interrupted. The page will keep trying to reconnect.");
      });
    return () => {
      active = false;
      void supabase?.removeChannel(channel);
    };
  }, []);

  const filteredProjects = useMemo(() => activeFilter === "All" ? projects : projects.filter((project) => project.category === activeFilter), [activeFilter, projects]);
  function addComment(comment: ProjectComment) {
    setComments((current) => current.some((item) => item.id === comment.id) ? current : [...current, comment]);
  }

  return (
    <div className="storefront">
      <div className="topline"><span><span className="topline-dot" /> INDEPENDENT ENGINEERING STUDIO</span><span>COIMBATORE, INDIA <span className="topline-separator">/</span> AVAILABLE FOR BUILDS</span></div>
      <SiteHeader />
      <main>
        <section className="hero">
          <div className="hero-grid-pattern" />
          <div className="hero-copy">
            <motion.div className="eyebrow hero-eyebrow" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .5 }}><span className="live-dot" /> IDEAS, ENGINEERED.</motion.div>
            <motion.h1 initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .6, delay: .08 }}>We build what<br />comes <span>next.</span></motion.h1>
            <motion.p initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .55, delay: .16 }}>From the first circuit to the final interface — Kyantra Tech turns ambitious ideas into things that work beautifully.</motion.p>
            <motion.div className="hero-actions" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .24 }}>
              <a className="button button-red" href="#enquiry">Start a project <ArrowUpRight size={17} /></a>
              <a className="button button-quiet" href="#projects">Explore our work <ArrowDown size={16} /></a>
            </motion.div>
            <div className="hero-contact"><span>HAVE A QUESTION?</span><a href={`tel:${brand.phone.replace(/\s/g, "")}`}><span className="phone-pulse"><Radio size={14} /></span> {brand.phoneDisplay}</a></div>
          </div>
          <div className="hero-art" aria-label="Abstract connected engineering system">
            <div className="art-orbit orbit-outer" /><div className="art-orbit orbit-inner" />
            <div className="art-core"><div className="core-inner"><span>K</span><i /></div></div>
            <div className="art-node node-top"><Cpu size={16} /><span>HARDWARE</span></div>
            <div className="art-node node-right"><TerminalSquare size={16} /><span>SOFTWARE</span></div>
            <div className="art-node node-bottom"><Radio size={16} /><span>CONNECTED</span></div>
            <div className="art-crosshair crosshair-one" /><div className="art-crosshair crosshair-two" />
            <div className="art-coordinate">11°00' N<br />76°57' E</div>
            <div className="art-status"><span className="live-dot" /> SYSTEMS ONLINE</div>
          </div>
          <div className="hero-foot"><span>ENGINEERED WITH INTENT</span><span>01 — 03</span></div>
        </section>

        <section className="proof-strip">
          <div className="proof-intro"><span className="eyebrow">THE WORK, IN NUMBERS</span><span>Small team. Serious output.</span></div>
          <div className="proof-metric"><strong>{String(completedCount).padStart(2, "0")}<span>+</span></strong><div><b>COMPLETED PROJECTS</b><span>Built, tested & delivered</span></div><i className={`live-indicator ${syncStatus}`}><span />{syncStatus === "live" ? "LIVE SYNC" : syncStatus === "preview" ? "PREVIEW" : "SYNCING"}</i></div>
          <div className="proof-note"><Sparkles size={16} /><span>Good ideas deserve<br />great engineering.</span></div>
        </section>

        <section className="section-wrap category-section" id="categories">
          <div className="section-heading"><div><span className="eyebrow">WHAT WE MAKE / 01</span><h2>Built across<br />boundaries.</h2></div><p>We work at the intersection of physical systems and digital experiences — making the complex feel effortless.</p></div>
          <div className="category-grid">
            {categoryDetails.map(({ title, label, text, image, Icon, metric }, index) => (
              <motion.button type="button" className={`category-card category-card-${index + 1}`} key={title} onClick={() => { setActiveFilter(title); document.getElementById("projects")?.scrollIntoView({ behavior: "smooth" }); }} whileHover={{ y: -7 }} transition={{ duration: .22 }}>
                <div className="category-image"><img src={image} alt="" /><span className="category-image-index">0{index + 1}</span><span className="category-icon"><Icon size={18} /></span></div>
                <div className="category-card-content"><span className="eyebrow">{label}</span><h3>{title.replace(" Projects", "")}<br />{title === categories[2] ? "Projects" : "Projects"}</h3><p>{text}</p><div className="category-card-bottom"><span>{metric}</span><span className="round-arrow"><ArrowUpRight size={16} /></span></div></div>
              </motion.button>
            ))}
          </div>
        </section>

        <section className="portfolio-section" id="projects">
          <div className="section-wrap">
            <div className="section-heading portfolio-heading"><div><span className="eyebrow">SELECTED WORK / 02</span><h2>Proof, not promises.</h2></div><p>Every project starts with a real problem.<br />Here are a few we’ve solved.</p></div>
            <div className="filter-row">
              <div className="filter-tabs" role="group" aria-label="Filter projects">
                {(["All", ...categories] as const).map((filter) => <button key={filter} onClick={() => setActiveFilter(filter)} className={activeFilter === filter ? "filter-active" : ""}>{filter === "Hardware + Software Projects" ? "Hardware + Software" : filter.replace(" Projects", "")}</button>)}
              </div>
              <span className="project-total">{String(filteredProjects.length).padStart(2, "0")} PROJECT{filteredProjects.length === 1 ? "" : "S"}</span>
            </div>
            {syncError && <div className="sync-alert"><span>{syncError}</span><button onClick={() => setSyncError("")} aria-label="Dismiss">×</button></div>}
            <div className="project-grid">
              <AnimatePresence mode="popLayout">
                {filteredProjects.map((project, index) => <motion.div key={project.id} layout initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} transition={{ duration: .3, delay: index * .035 }}><ProjectCard project={project} comments={comments.filter((comment) => comment.project_id === project.id)} onComment={addComment} /></motion.div>)}
              </AnimatePresence>
            </div>
            {!filteredProjects.length && <div className="empty-projects"><span className="empty-icon"><Zap size={21} /></span><h3>Nothing in this stack. Yet.</h3><p>We’re always building. Check back soon or tell us what you have in mind.</p><a href="#enquiry" className="text-link">Start a conversation <ArrowRight size={15} /></a></div>}
            {!supabase && <div className="preview-notice"><span className="live-dot" /> Preview entries are illustrative. Connect Supabase to publish your real projects and share comments.</div>}
          </div>
        </section>

        <section className="manifesto section-wrap">
          <div className="manifesto-stamp"><span>KT</span><i /></div><div><span className="eyebrow">THE KYANTRA APPROACH / 03</span><h2>Better questions.<br /><span>Braver builds.</span></h2></div><div className="manifesto-bottom"><span>01 / THINK DEEPLY<br />02 / BUILD INTENTIONALLY<br />03 / TEST EVERYTHING</span><p>We don’t believe in building for the sake of it. We believe in thoughtful engineering that solves something real — and feels right doing it.</p><a href="#enquiry" className="text-link">Let’s make it real <ArrowUpRight size={15} /></a></div>
        </section>

        <ContactSection />
      </main>
      <footer className="site-footer"><a className="brand-lockup" href="/"><span className="brand-mark">K<span>.</span></span><span className="brand-name">{brand.name}<small>ENGINEERING THE NEXT</small></span></a><span>© {new Date().getFullYear()} Kyantra Tech. Made with intent.</span><a href="#top" onClick={(event) => { event.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); }}>BACK TO TOP ↑</a></footer>
      <div className="mobile-sticky-bar"><a href="#enquiry" className="button button-red">Enquiry now <ArrowUpRight size={16} /></a><a href={`https://wa.me/${brand.phoneDigits}`} target="_blank" rel="noreferrer" className="button button-whatsapp"><MessageCircle size={16} /> WhatsApp</a></div>
      <AnimatePresence>{enquiryOpen && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><EnquiryModal onClose={() => setEnquiryOpen(false)} /></motion.div>}</AnimatePresence>
    </div>
  );
}

export default function App() {
  return window.location.pathname.replace(/\/+$/, "") === "/admin" ? <AdminPortal /> : <Storefront />;
}
