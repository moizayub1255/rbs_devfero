import { ArrowRight, Droplets, Flame, Send, ShieldCheck, Zap } from "lucide-react";
import { Link } from "react-router-dom";

const topics = [
  {
    icon: Flame,
    title: "Gas",
    description: "Business gas contracts and supplier options.",
  },
  {
    icon: Zap,
    title: "Electricity",
    description: "Electricity contracts for your business needs.",
  },
  {
    icon: Droplets,
    title: "Water",
    description: "Business water options and supplier support.",
  },
];

export default function Contact() {
  return (
    <main className="public-page" id="top">
      <section className="public-page-hero contact-page-hero">
        <div className="public-page-container">
          <p className="home-section-label">CONTACT RBS</p>
          <h1>Let’s talk about <span>your business utilities.</span></h1>
          <p>
            Whether you are reviewing a contract or exploring supplier
            options, RBS can help you understand what to consider and how the
            process works.
          </p>
          <div className="contact-page-badge">
            <ShieldCheck size={18} />
            <span>Business utility brokerage · Gas · Electricity · Water</span>
          </div>
        </div>
      </section>

      <section className="public-page-section contact-details-section">
        <div className="public-page-container contact-details-heading">
          <div>
            <p className="home-section-label">HOW WE CAN HELP</p>
            <h2>Choose a utility to <span>explore.</span></h2>
          </div>
          <p>
            RBS helps businesses review available options and coordinate
            supplier conversations. Your chosen supplier provides the utility
            service.
          </p>
        </div>
        <div className="public-page-container contact-topic-grid">
          {topics.map(({ icon: Icon, title, description }) => (
            <article className="contact-topic-card" key={title}>
              <span className="home-feature-icon"><Icon size={21} /></span>
              <div>
                <h3>{title}</h3>
                <p>{description}</p>
              </div>
            </article>
          ))}
        </div>
        <div className="public-page-container contact-form-container">
          <form className="contact-form" onSubmit={(event) => event.preventDefault()}>
            <div className="contact-form-heading">
              <div>
                <p className="home-section-label">GET IN TOUCH</p>
                <h3>Tell us a little about <span>your enquiry.</span></h3>
              </div>
              <p>Share a few details and we’ll know which utility options you’re interested in.</p>
            </div>
            <div className="contact-form-grid">
              <label className="contact-form-field">
                <span>Your name</span>
                <input autoComplete="name" name="name" placeholder="e.g. Alex Morgan" />
              </label>
              <label className="contact-form-field">
                <span>Business name</span>
                <input autoComplete="organization" name="business" placeholder="e.g. Acme Ltd" />
              </label>
              <label className="contact-form-field">
                <span>Email address</span>
                <input autoComplete="email" name="email" placeholder="you@business.com" type="email" />
              </label>
              <label className="contact-form-field">
                <span>Phone number <small>Optional</small></span>
                <input autoComplete="tel" name="phone" placeholder="Your contact number" type="tel" />
              </label>
              <label className="contact-form-field contact-form-field-full">
                <span>What can we help with?</span>
                <select defaultValue="" name="utility" required>
                  <option disabled value="">Select a utility</option>
                  <option value="gas">Gas</option>
                  <option value="electricity">Electricity</option>
                  <option value="water">Water</option>
                  <option value="multiple">Multiple utilities</option>
                </select>
              </label>
              <label className="contact-form-field contact-form-field-full">
                <span>Your message</span>
                <textarea name="message" placeholder="Tell us what you’re looking for..." rows="5" />
              </label>
            </div>
            <div className="contact-form-footer">
              <p>This contact form is a static preview and does not send messages yet.</p>
              <button className="home-button home-button-primary" type="button">
                Send enquiry <Send size={16} />
              </button>
            </div>
          </form>
        </div>
        <div className="public-page-container">
          <div className="contact-next-step">
            <div className="contact-next-icon"><ShieldCheck size={21} /></div>
            <div>
              <p className="home-section-label">WHAT HAPPENS NEXT</p>
              <h3>Start with what your business needs.</h3>
              <p>Learn about our brokerage services and the steps we take to help you compare options.</p>
            </div>
            <Link className="home-button home-button-primary" to="/about">
              About RBS <ArrowRight size={17} />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
