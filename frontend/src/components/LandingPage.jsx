export default function LandingPage({ onStart }) {
  return (
    <div className="card hero-card">
      <p className="badge">InterviewAI 🎯</p>
      <h1>Stop practicing random questions.</h1>
      <p className="hero-subtitle">
        Upload your resume, pick your target role, and face an interview tailored to your
        actual background.
      </p>
      <ul className="feature-list">
        <li>Resume-aware personalized questions</li>
        <li>Voice + text answer modes</li>
        <li>Coding round with Monaco editor</li>
        <li>AI score, grade, and 30-day prep plan</li>
      </ul>
      <button className="button button-primary" onClick={onStart} type="button">
        Start Mock Interview
      </button>
    </div>
  );
}
