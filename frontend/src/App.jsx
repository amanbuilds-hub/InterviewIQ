import { useState } from 'react';
import LandingPage from './components/LandingPage.jsx';
import SetupPage from './components/SetupPage.jsx';
import InterviewPage from './components/InterviewPage.jsx';
import ReportPage from './components/ReportPage.jsx';
import { evaluateInterview, generateInterview, parseResume } from './api.js';
import { extractPdfText } from './pdfExtract.js';

const STAGES = {
  LANDING: 'landing',
  SETUP: 'setup',
  INTERVIEW: 'interview',
  REPORT: 'report',
};

export default function App() {
  const [stage, setStage] = useState(STAGES.LANDING);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [sessionId, setSessionId] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [config, setConfig] = useState(null);
  const [evaluation, setEvaluation] = useState(null);
  const [resumePreview, setResumePreview] = useState('');

  const handleSetupSubmit = async ({ role, resumeFile, config: interviewConfig }) => {
    setLoading(true);
    setError('');

    try {
      const localPreview = await extractPdfText(resumeFile);
      setResumePreview(localPreview.slice(0, 600));

      const parsed = await parseResume(resumeFile);
      const generated = await generateInterview({
        role,
        config: interviewConfig,
        resumeText: parsed.resumeText,
        profile: parsed.profile,
      });

      if (!generated.questions?.length) {
        throw new Error('No questions were generated. Please try a different role or config.');
      }

      setSessionId(generated.sessionId);
      setQuestions(generated.questions || []);
      setConfig(interviewConfig);
      setStage(STAGES.INTERVIEW);
    } catch (e) {
      setError(e.message || 'Failed to create interview');
    } finally {
      setLoading(false);
    }
  };

  const handleInterviewComplete = async (answers) => {
    setLoading(true);
    setError('');

    try {
      const data = await evaluateInterview({ sessionId, answers });
      setEvaluation(data.evaluation);
      setStage(STAGES.REPORT);
    } catch (e) {
      setError(e.message || 'Failed to evaluate interview');
    } finally {
      setLoading(false);
    }
  };

  const handleRestart = () => {
    setStage(STAGES.SETUP);
    setSessionId(null);
    setQuestions([]);
    setConfig(null);
    setEvaluation(null);
    setResumePreview('');
    setError('');
  };

  return (
    <main className="app-shell">
      <div className="container">
        {stage === STAGES.LANDING ? <LandingPage onStart={() => setStage(STAGES.SETUP)} /> : null}

        {stage === STAGES.SETUP ? (
          <>
            <SetupPage onSubmit={handleSetupSubmit} loading={loading} error={error} />
            {resumePreview ? (
              <div className="card">
                <h3>Resume preview (PDF.js extraction)</h3>
                <p className="muted">Quick preview from first pages to verify upload quality.</p>
                <pre className="preview-text">{resumePreview}</pre>
              </div>
            ) : null}
          </>
        ) : null}

        {stage === STAGES.INTERVIEW ? (
          <InterviewPage
            questions={questions}
            config={config}
            onComplete={handleInterviewComplete}
            loading={loading}
            error={error}
          />
        ) : null}

        {stage === STAGES.REPORT ? <ReportPage evaluation={evaluation} onRestart={handleRestart} /> : null}
      </div>
    </main>
  );
}
