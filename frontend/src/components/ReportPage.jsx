export default function ReportPage({ evaluation, onRestart }) {
  if (!evaluation) return null;

  const prep = evaluation.prepPlan30Days || {};
  const feedback = evaluation.perQuestionFeedback || [];

  return (
    <div className="card">
      <h2>Interview report</h2>
      <p className="muted">AI-generated analysis based on your answers.</p>

      <div className="score-grid">
        <div className="score-box">
          <p>Overall score</p>
          <strong>{evaluation.overallScore ?? 0}/100</strong>
        </div>
        <div className="score-box">
          <p>Grade</p>
          <strong>{evaluation.grade || 'N/A'}</strong>
        </div>
      </div>

      <p className="summary">{evaluation.summary}</p>

      <div className="grid-two">
        <div>
          <h3>Strengths</h3>
          <ul>
            {(evaluation.strengths || []).map((item) => (
              <li key={`s-${item}`}>{item}</li>
            ))}
          </ul>
        </div>
        <div>
          <h3>Needs improvement</h3>
          <ul>
            {(evaluation.weaknesses || []).map((item) => (
              <li key={`w-${item}`}>{item}</li>
            ))}
          </ul>
        </div>
      </div>

      <h3>Must-study topics</h3>
      <ul>
        {(evaluation.mustStudyTopics || []).map((topic) => (
          <li key={topic}>{topic}</li>
        ))}
      </ul>

      <h3>30-day prep plan</h3>
      <div className="grid-two">
        {['week1', 'week2', 'week3', 'week4'].map((week) => (
          <div key={week} className="week-card">
            <h4>{week.toUpperCase()}</h4>
            <ul>
              {(prep[week] || []).map((item, idx) => (
                <li key={`${week}-${idx}`}>{item}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <h3>Per-question feedback</h3>
      <div className="feedback-list">
        {feedback.map((item) => (
          <div key={item.order} className="feedback-card">
            <p>
              <strong>Q{item.order}</strong> · Score: {item.score ?? 0}/100
            </p>
            <p className="muted">Went well: {(item.whatWentWell || []).join(' • ')}</p>
            <p className="muted">Improve: {(item.improvements || []).join(' • ')}</p>
          </div>
        ))}
      </div>

      <button className="button button-primary" type="button" onClick={onRestart}>
        Start another mock interview
      </button>
    </div>
  );
}
