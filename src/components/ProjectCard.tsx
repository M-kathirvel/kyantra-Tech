import { useState } from "react";
import type { FormEvent } from "react";
import { ArrowUpRight, MessageCircle, Send } from "lucide-react";
import type { Project, ProjectComment } from "../../lib/supabase";
import { supabase } from "../../lib/supabase";

export function ProjectCard({
  project,
  comments,
  onComment,
}: {
  project: Project;
  comments: ProjectComment[];
  onComment: (comment: ProjectComment) => void;
}) {
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  async function submitComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) {
      setError("Comments are available once the Supabase project is connected.");
      return;
    }
    setSending(true);
    setError("");
    const { data, error: insertError } = await supabase
      .from("project_comments")
      .insert({ project_id: project.id, name: name.trim(), comment: message.trim() })
      .select("id, project_id, name, comment, created_at")
      .single();
    setSending(false);
    if (insertError) {
      setError(insertError.message);
      return;
    }
    if (data) onComment(data as ProjectComment);
    setMessage("");
  }

  return (
    <article className="project-card">
      <div className="project-media">
        {project.media?.length ? (
          project.media.map((item, index) => item.type === "video" ? (
            <video key={`${item.url}-${index}`} src={item.url} controls playsInline preload="metadata" />
          ) : (
            <img key={`${item.url}-${index}`} src={item.url} alt={`${project.title} project view ${index + 1}`} loading="lazy" />
          ))
        ) : <div className={`project-placeholder placeholder-${project.category === "Hardware Projects" ? "hardware" : project.category === "Software Projects" ? "software" : "hybrid"}`}><span>KYANTRA / PROJECT FILE</span><strong>{project.title}</strong></div>}
        <span className="media-count">{project.media?.length ? `${project.media.length} MEDIA` : "CASE STUDY"}</span>
      </div>
      <div className="project-content">
        <div className="project-meta"><span className="category-label">{project.category}</span><span className="project-date">{new Date(project.created_at).getFullYear()}</span></div>
        <h3>{project.title}</h3>
        <p>{project.description}</p>
        {project.tech_stack?.length > 0 && <div className="tech-list">{project.tech_stack.map((tech) => <span key={tech}>{tech}</span>)}</div>}
        <div className="comments-area">
          <div className="comments-title"><span><MessageCircle size={15} /> Project conversation</span><span>{comments.length}</span></div>
          {comments.slice(0, 3).map((comment) => <div className="comment" key={comment.id}><span className="comment-avatar">{comment.name.slice(0, 1).toUpperCase()}</span><div><strong>{comment.name}</strong><p>{comment.comment}</p></div></div>)}
          <form className="comment-form" onSubmit={submitComment}>
            <input aria-label="Your name" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} />
            <div className="comment-input-row"><input aria-label="Write a comment" placeholder="Leave a thoughtful comment..." value={message} onChange={(e) => setMessage(e.target.value)} required maxLength={500} /><button aria-label="Post comment" disabled={sending}><Send size={15} /></button></div>
          </form>
          {error && <span className="inline-error">{error}</span>}
        </div>
        <a href="#enquiry" className="project-link">Discuss a similar build <ArrowUpRight size={16} /></a>
      </div>
    </article>
  );
}
