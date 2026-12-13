import { ArrowUpRight, Mail, MessageCircle, Phone } from "lucide-react";
import { brand } from "../../config/brand";

export function ContactSection() {
  return (
    <section className="contact-section section-wrap" id="contact">
      <div className="section-heading contact-heading">
        <div><span className="eyebrow">GOOD WORK STARTS WITH A HELLO</span><h2>Talk to the people<br />behind the build.</h2></div>
        <p>Got a concept, a challenge, or just a question? Our team is one message away.</p>
      </div>
      <div className="contact-grid">
        <article className="contact-card contact-primary">
          <span className="contact-card-kicker">OFFICIAL CONTACT</span>
          <div className="contact-avatar">K<span>.</span></div>
          <h3>{brand.name}</h3>
          <a href={`tel:${brand.phone.replace(/\s/g, "")}`} className="contact-detail"><Phone size={15} />{brand.phone}</a>
          <a href={`mailto:${brand.email}`} className="contact-detail"><Mail size={15} />{brand.email}</a>
          <div className="contact-card-actions">
            <a href={`https://wa.me/${brand.phoneDigits}`} target="_blank" rel="noreferrer"><MessageCircle size={16} /> WhatsApp us</a>
            <a href={`tel:${brand.phone.replace(/\s/g, "")}`} aria-label="Call Kyantra Tech"><Phone size={16} /></a>
          </div>
          <div className="contact-watermark">K.</div>
        </article>
        {brand.contacts.map((person) => (
          <article className="contact-card person-card" key={person.name}>
            <span className="contact-card-kicker">SOFTWARE &amp; PRODUCT</span>
            <div className="person-initial">{person.name.slice(0, 1)}</div>
            <h3>{person.name}</h3>
            <span className="person-role">Engineering team</span>
            <a href={`tel:+${person.digits}`} className="contact-detail"><Phone size={15} />{person.phone}</a>
            <div className="person-links">
              <a href={`https://wa.me/${person.digits}`} target="_blank" rel="noreferrer"><MessageCircle size={16} /> WhatsApp <ArrowUpRight size={13} /></a>
              <a href={`tel:+${person.digits}`} aria-label={`Call ${person.name}`}><Phone size={16} /></a>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
