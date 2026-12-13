import { useState } from "react";
import type { FormEvent } from "react";
import { ArrowUpRight, X } from "lucide-react";
import { brand } from "../../config/brand";
import { categories } from "../../lib/supabase";

export function EnquiryModal({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState("");
  const [college, setCollege] = useState("");
  const [projectType, setProjectType] = useState<string>(categories[0]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = `Hello Kyantra Tech!%0A%0AName: ${encodeURIComponent(name)}%0ACollege: ${encodeURIComponent(college)}%0AProject type: ${encodeURIComponent(projectType)}`;
    window.open(`https://wa.me/${brand.phoneDigits}?text=${text}`, "_blank", "noopener,noreferrer");
    onClose();
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="enquiry-modal" role="dialog" aria-modal="true" aria-labelledby="enquiry-title">
        <button className="icon-button modal-close" onClick={onClose} aria-label="Close enquiry"><X size={19} /></button>
        <span className="eyebrow"><span className="live-dot" /> LET'S BUILD SOMETHING</span>
        <h2 id="enquiry-title">Start a conversation.</h2>
        <p>Share a few details and we’ll take it from here on WhatsApp.</p>
        <form onSubmit={submit} className="form-stack">
          <label>Your name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="How should we call you?" required maxLength={80} autoFocus /></label>
          <label>College / organisation<input value={college} onChange={(e) => setCollege(e.target.value)} placeholder="Your college or company" required maxLength={120} /></label>
          <label>Project type<select value={projectType} onChange={(e) => setProjectType(e.target.value)}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
          <button className="button button-red button-full" type="submit">Continue to WhatsApp <ArrowUpRight size={17} /></button>
        </form>
        <div className="modal-footnote">No spam, just a real conversation.</div>
      </section>
    </div>
  );
}
