import { ArrowRight, Droplets, Flame, ShieldCheck, Zap } from "lucide-react";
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
