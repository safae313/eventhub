import { Link } from "react-router-dom";
import { landingImage, landingSecondaryImage } from "../data";

export default function LandingPage() {
  return (
    <section className="hero">
      <img
        className="hero-background-image"
        src={landingImage}
        alt="Abstract blue and purple sculpture"
        loading="lazy"
      />
      <div className="hero-image-overlay" aria-hidden="true" />
      <div className="hero-copy">
        <p className="eyebrow hero-eyebrow">A little more wonder, every day</p>
        <h1>FIND YOUR<br />NEXT OBSESSION</h1>
        <p className="hero-description">
          Art, ideas, and unforgettable nights. Find the things you will be talking about tomorrow.
        </p>
        <Link className="hero-cta" to="/login">
          GET STARTED <span aria-hidden="true">↗</span>
        </Link>
        <div className="hero-footnote">
          <span className="hero-dot" />
          YOUR NEXT GREAT STORY STARTS HERE
        </div>
      </div>
      <aside className="hero-preview-card card">
        <img
          src={landingSecondaryImage}
          alt="Blue abstract sculpture in a gallery"
          loading="lazy"
        />
        <div>
          <span>CURATED EXPERIENCES</span>
          <strong>See art a little differently.</strong>
        </div>
      </aside>
      <div className="hero-side-note" aria-hidden="true">EVENTS THAT MOVE YOU · EST. 2025</div>
    </section>
  );
}
