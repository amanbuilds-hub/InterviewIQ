import { useMemo, useState } from 'react';

const defaultConfig = {
  questionCount: 6,
  timerEnabled: true,
  timerSeconds: 180,
  questionMix: 'balanced',
  answerMode: 'text',
};

export default function SetupPage({ onSubmit, loading, error }) {
  const [role, setRole] = useState('Frontend Developer');
  const [resumeFile, setResumeFile] = useState(null);
  const [config, setConfig] = useState(defaultConfig);

  const canStart = useMemo(() => !!role.trim() && !!resumeFile && !loading, [role, resumeFile, loading]);

  const updateConfig = (key, value) => setConfig((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!canStart) return;
    onSubmit({ role, resumeFile, config });
  };

  return (
    <form className="card" onSubmit={handleSubmit}>
      <h2>Setup your interview</h2>

      <label className="field">
        <span>Target role</span>
        <input value={role} onChange={(e) => setRole(e.target.value)} placeholder="e.g. SDE-1" />
      </label>

      <label className="field">
        <span>Resume PDF</span>
        <input
          type="file"
          accept="application/pdf"
          onChange={(e) => setResumeFile(e.target.files?.[0] || null)}
        />
      </label>

      <div className="grid-two">
        <label className="field">
          <span>Number of questions</span>
          <input
            type="number"
            min="1"
            max="20"
            value={config.questionCount}
            onChange={(e) => updateConfig('questionCount', Number(e.target.value || 1))}
          />
        </label>

        <label className="field">
          <span>Question mix</span>
          <select
            value={config.questionMix}
            onChange={(e) => updateConfig('questionMix', e.target.value)}
          >
            <option value="balanced">Balanced</option>
            <option value="dsa-heavy">DSA Heavy</option>
            <option value="technical-heavy">Technical Heavy</option>
            <option value="behavioral-heavy">Behavioral Heavy</option>
            <option value="system-design-heavy">System Design Heavy</option>
          </select>
        </label>

        <label className="field inline-field">
          <span>Enable timer</span>
          <input
            type="checkbox"
            checked={config.timerEnabled}
            onChange={(e) => updateConfig('timerEnabled', e.target.checked)}
          />
        </label>

        <label className="field">
          <span>Timer per question (sec)</span>
          <input
            type="number"
            min="30"
            max="1800"
            value={config.timerSeconds}
            onChange={(e) => updateConfig('timerSeconds', Number(e.target.value || 180))}
            disabled={!config.timerEnabled}
          />
        </label>

        <label className="field">
          <span>Default answer mode</span>
          <select
            value={config.answerMode}
            onChange={(e) => updateConfig('answerMode', e.target.value)}
          >
            <option value="text">Text</option>
            <option value="voice">Voice</option>
          </select>
        </label>
      </div>

      {error ? <p className="error-text">{error}</p> : null}

      <button className="button button-primary" type="submit" disabled={!canStart}>
        {loading ? 'Generating interview...' : 'Generate personalized interview'}
      </button>
    </form>
  );
}
