import { ArrowRight, Check, Droplets, Flame, ShieldCheck, Zap } from "lucide-react";
import { Link } from "react-router-dom";

const utilities = [
  {
    icon: Flame,
    title: "Gas",
    description: "Review business gas contract options and supplier details.",
  },
  {
    icon: Zap,
    title: "Electricity",
    description: "Compare available electricity contracts for your business.",
  },
  {
    icon: Droplets,
    title: "Water",
    description: "Explore business water options with supplier support.",
  },
];

const steps = [
  ["Understand your needs", "We learn about your business, its utility needs and current arrangements."],
  ["Review available options", "We help you compare relevant supplier offers and contract details."],
  ["Coordinate with suppliers", "Once you have chosen an option, we help coordinate the next steps."],
];

export default function About() {
  return (
    <main className="public-page" id="top">
      <section className="public-page-hero about-page-hero">
        <div className="public-page-container">
          <p className="home-section-label">ABOUT ROYAL BUSINESS SOLUTION</p>
          <h1>Business utilities, with <span>a clearer way forward.</span></h1>
          <p>
            RBS helps businesses make sense of gas, electricity and water
            contracts. We bring supplier options together and help coordinate
            the details, so you can make an informed choice.
          </p>
          <Link className="home-button home-button-primary" to="/contact">
            Get to know our approach <ArrowRight size={17} />
          </Link>
          <div className="about-hero-mark" aria-hidden="true">
            <span>RBS</span>
            <ShieldCheck size={31} />
          </div>
        </div>
      </section>

      <section className="public-page-section">
        <div className="public-page-container about-intro">
          <div>
            <p className="home-section-label">WHAT WE DO</p>
            <h2>We help you navigate <span>the supplier landscape.</span></h2>
          </div>
          <p>
            Choosing business utilities can mean weighing up different
            contracts, suppliers and timings. RBS is a broker: we support the
            comparison process and supplier conversations, while the supplier
            you choose provides your service.
          </p>
        </div>
        <div className="public-page-container about-utility-grid">
          {utilities.map(({ icon: Icon, title, description }) => (
            <article className="about-utility-card" key={title}>
              <span className="home-feature-icon"><Icon size={21} /></span>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="public-page-section about-process-section">
        <div className="public-page-container">
          <p className="home-section-label">A SIMPLE PROCESS</p>
          <h2>From your needs to <span>the next steps.</span></h2>
          <div className="about-process-grid">
            {steps.map(([title, description], index) => (
              <article className="about-process-card" key={title}>
                <span className="about-process-number">0{index + 1}</span>
                <h3>{title}</h3>
                <p>{description}</p>
                <Check size={17} aria-hidden="true" />
              </article>
            ))}
          </div>
          <div className="about-broker-note">
            <ShieldCheck size={20} />
            <p><strong>RBS is your broker, not your utility supplier.</strong><span>Your selected provider remains responsible for supplying your utilities.</span></p>
          </div>
        </div>
      </section>
    </main>
  );
}
