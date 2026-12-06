import authWaveBg from "../assets/auth-wave-bg.jpg";

export default function AuthShowcaseVisual() {
  return (
    <>
      {/* Generated 3D sculpted silk-ribbon background artwork */}
      <img
        src={authWaveBg}
        alt=""
        aria-hidden="true"
        className="auth-wave-img"
      />
      <div className="auth-showcase-grid-overlay" aria-hidden="true" />
      <div className="auth-showcase-scrim" aria-hidden="true" />
    </>
  );
}
