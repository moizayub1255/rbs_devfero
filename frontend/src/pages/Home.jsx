import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  CircleUserRound,
  Droplets,
  Flame,
  LogIn,
  Menu,
  Sparkles,
  ShieldCheck,
  Zap,
  X,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import "../styles/home.css";

const features = [
  {
    icon: Flame,
    number: "01",
    title: "Gas",
    description:
      "We help businesses review gas contracts, compare supplier options and coordinate the next steps.",
    link: "Explore gas brokerage",
  },
  {
    icon: Zap,
    number: "02",
    title: "Electricity",
    description:
      "Find an electricity contract that suits your business with help comparing available supplier options.",
    link: "Explore electricity brokerage",
  },
  {
    icon: Droplets,
    number: "03",
    title: "Water",
    description:
      "We make it easier to review business water options and handle the supplier conversations.",
    link: "Explore water brokerage",
  },
];

const steps = [
  ["Tell us what you need", "Share your business location, utility needs and contract details with our team."],
  ["Review supplier options", "We help you compare available gas, electricity and water contracts."],
  ["We coordinate the next steps", "Our team liaises with the chosen supplier to help move things along."],
];

function Brand() {
  return (
    <Link className="home-brand" to="/" aria-label="Royal Business Solution home">
      <img src="/rbs_logo.jpeg" alt="" />
      <span>
        Royal Business
        <strong>Solution</strong>
      </span>
    </Link>
  );
}

function BrokeragePreview() {
  return (
    <div className="preview-scene" aria-label="Illustration of business utility brokerage services">
      <div className="preview-orbit preview-orbit-one" />
      <div className="preview-orbit preview-orbit-two" />
      <div className="preview-note preview-note-top">
        <span className="preview-note-icon"><Check size={15} /></span>
        <span><strong>Supplier support</strong><small>We coordinate the details</small></span>
      </div>
      <div className="preview-window">
        <div className="preview-window-top">
          <div className="preview-window-brand">
            <img src="/rbs_logo.jpeg" alt="" />
            <span>Utility brokerage</span>
          </div>
          <span className="preview-avatar"><ShieldCheck size={14} /></span>
        </div>
        <div className="preview-content">
          <div className="preview-greeting">
            <span className="preview-eyebrow">BUSINESS UTILITY BROKER</span>
            <strong>Utilities, made simpler.</strong>
          </div>
          <div className="preview-metrics">
            <div className="preview-metric">
              <span>Gas</span>
              <strong><Flame size={19} /></strong>
              <small>Supplier options</small>
            </div>
            <div className="preview-metric">
              <span>Electricity</span>
              <strong><Zap size={19} /></strong>
              <small>Contract support</small>
            </div>
            <div className="preview-metric preview-metric-highlight">
              <span>Water</span>
              <strong><Droplets size={19} /></strong>
              <small>Business supply</small>
            </div>
          </div>
          <div className="preview-lower">
            <div className="preview-activity">
              <div className="preview-section-heading"><strong>How we help</strong><span>Broker support</span></div>
              <div className="preview-broker-steps">
                <div><span>01</span><strong>Understand your needs</strong></div>
                <div><span>02</span><strong>Review available options</strong></div>
                <div><span>03</span><strong>Coordinate with suppliers</strong></div>
              </div>
            </div>
            <div className="preview-tasks">
              <div className="preview-section-heading"><strong>We deal in</strong><span>Business utilities</span></div>
              <div className="preview-task"><span className="preview-task-check"><Flame size={10} /></span><span>Gas</span></div>
              <div className="preview-task"><span className="preview-task-check"><Zap size={10} /></span><span>Electricity</span></div>
              <div className="preview-task"><span className="preview-task-check"><Droplets size={10} /></span><span>Water</span></div>
            </div>
          </div>
        </div>
      </div>
      <div className="preview-note preview-note-bottom">
        <span className="preview-note-avatar"><Check size={14} /></span>
        <span><strong>One point of contact</strong><small>We speak with suppliers for you</small></span>
        <ArrowUpRight size={17} />
      </div>
      <Sparkles className="preview-spark preview-spark-one" aria-hidden="true" />
      <Sparkles className="preview-spark preview-spark-two" aria-hidden="true" />
    </div>
  );
}

export default function Home() {
  const [menuOpen, setMenuOpen] = useState(false);

  const closeMenu = () => setMenuOpen(false);

  return (
    <main className="public-home" id="top">
      <header className="home-header">
        <div className="home-header-inner">
          <Brand />
          <button
            aria-expanded={menuOpen}
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            className="home-menu-toggle"
            onClick={() => setMenuOpen((open) => !open)}
            type="button"
          >
            {menuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
          <nav className={menuOpen ? "home-nav home-nav-open" : "home-nav"} aria-label="Main navigation">
            <a href="#platform" onClick={closeMenu}>Our services</a>
            <a href="#about" onClick={closeMenu}>How it works</a>
            <a href="#contact" onClick={closeMenu}>Contact</a>
            <Link className="home-profile-link" to="/login" onClick={closeMenu}>
              <CircleUserRound size={17} />
              <span>Profile</span>
            </Link>
          </nav>
        </div>
      </header>

      <section className="home-hero">
        <div className="home-hero-inner">
          <div className="home-hero-copy">
            <div className="home-kicker"><span /> BUSINESS UTILITY BROKERS</div>
            <h1>Gas, electricity &amp; water <span>made simpler.</span></h1>
            <p className="home-hero-description">
              RBS helps businesses compare utility options and connect with
              suppliers for gas, electricity and water. We handle the
              conversations, so you can focus on running your business.
            </p>
            <div className="home-hero-actions">
              <Link className="home-button home-button-primary" to="/login">
                Client login <ArrowRight size={17} />
              </Link>
              <a className="home-text-link" href="#platform">
                Explore our services <ArrowDown size={15} />
              </a>
            </div>
            <div className="home-trust-note">
              <span className="home-trust-icon"><ShieldCheck size={16} /></span>
              <span>We broker utility contracts; supply is provided by your chosen supplier.</span>
            </div>
          </div>
          <BrokeragePreview />
        </div>
        <div className="home-hero-bottom" aria-hidden="true">
          <span>ROYAL BUSINESS SOLUTION</span><span>BUSINESS GAS · ELECTRICITY · WATER</span>
        </div>
      </section>

      <section className="home-intro" id="about">
        <div className="home-intro-inner">
          <p className="home-section-label">YOUR BUSINESS UTILITY BROKER</p>
          <div className="home-intro-content">
            <h2>We help you navigate <span>business utilities.</span></h2>
            <div>
              <p>
                Finding the right utility arrangement can take time. RBS works
                with your business to review available gas, electricity and
                water options, then helps coordinate with the selected supplier.
              </p>
              <a className="home-inline-link" href="#platform">See the utilities we broker <ArrowRight size={15} /></a>
            </div>
          </div>
          <div className="home-benefit-grid">
            {steps.map(([title, description], index) => (
              <article className="home-benefit" key={title}>
                <span className="home-benefit-index">0{index + 1}</span>
                <h3>{title}</h3>
                <p>{description}</p>
                <span className="home-benefit-rule" />
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="home-platform" id="platform">
        <div className="home-platform-inner">
          <div className="home-platform-heading">
            <div>
              <p className="home-section-label">OUR BROKERAGE SERVICES</p>
              <h2>Support for your <span>essential utilities.</span></h2>
            </div>
            <p>We help businesses review options and manage supplier conversations for the services they rely on.</p>
          </div>
          <div className="home-feature-grid">
            {features.map(({ icon: Icon, number, title, description, link }) => (
              <article className="home-feature-card" key={title}>
                <div className="home-feature-card-top">
                  <span className="home-feature-icon"><Icon size={21} strokeWidth={1.8} /></span>
                  <span>{number}</span>
                </div>
                <h3>{title}</h3>
                <p>{description}</p>
                <Link to="/login" className="home-feature-link">{link}<ChevronRight size={15} /></Link>
              </article>
            ))}
          </div>
          <div className="home-platform-callout">
            <div className="home-callout-icon"><ShieldCheck size={20} /></div>
            <p><strong>We act as your broker, not your utility supplier.</strong><span>Utility services are supplied by the provider you choose.</span></p>
            <a className="home-callout-link" href="#contact">Talk to our team <ArrowUpRight size={16} /></a>
          </div>
        </div>
      </section>

      <section className="home-contact" id="contact">
        <div className="home-contact-inner">
          <div className="home-contact-icon"><Zap size={22} /></div>
          <div>
            <p className="home-section-label">GAS · ELECTRICITY · WATER</p>
            <h2>Let’s talk about <span>your utilities.</span></h2>
            <p className="home-contact-copy">Tell us what your business needs. Our team can help you understand supplier options and the next steps.</p>
          </div>
          <a className="home-button home-button-light" href="#platform">
            Explore our services <ArrowRight size={17} />
          </a>
        </div>
      </section>

      <footer className="home-footer">
        <div className="home-footer-main">
          <Brand />
          <p>Business gas, electricity and water brokerage.</p>
          <Link className="home-footer-login" to="/login">Client login <ArrowUpRight size={15} /></Link>
        </div>
        <div className="home-footer-bottom">
          <span>© {new Date().getFullYear()} Royal Business Solution</span>
          <a href="#top" onClick={(event) => { event.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Back to top</a>
        </div>
      </footer>
    </main>
  );
}
