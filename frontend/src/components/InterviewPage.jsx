import { useEffect, useMemo, useState } from 'react';
import Editor from '@monaco-editor/react';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';

function formatTime(seconds) {
  const s = Math.max(0, seconds);
  const m = Math.floor(s / 60);
  const rs = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rs).padStart(2, '0')}`;
}

export default function InterviewPage({
  questions,
  config,
  onComplete,
  loading,
  error,
}) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [answerText, setAnswerText] = useState('');
  const [codeText, setCodeText] = useState('// Write your solution here');
  const [answerMode, setAnswerMode] = useState(config.answerMode || 'text');
  const [remainingSeconds, setRemainingSeconds] = useState(config.timerSeconds || 180);

  const current = questions[index];
  const total = questions.length;

  const { supported, isListening, error: speechError, start, stop } = useSpeechRecognition({
    onTranscript: (text) => setAnswerText((prev) => `${prev} ${text}`.trim()),
  });

  useEffect(() => {
    if (!config.timerEnabled) return undefined;
    setRemainingSeconds(config.timerSeconds || 180);

    const timer = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [index, config.timerEnabled, config.timerSeconds]);

  const isCoding = useMemo(
    () => current?.coding || current?.type === 'coding',
    [current]
  );

  const saveCurrentAnswer = () => {
    const payload = {
      order: current.order || index + 1,
      answerText,
      answerMode,
      codeText: isCoding ? codeText : '',
      durationSeconds: config.timerEnabled ? (config.timerSeconds || 180) - remainingSeconds : 0,
    };

    setAnswers((prev) => {
      const existingIndex = prev.findIndex((item) => item.order === payload.order);
      if (existingIndex >= 0) {
        const cloned = [...prev];
        cloned[existingIndex] = payload;
        return cloned;
      }
      return [...prev, payload];
    });
  };

  const goNext = () => {
    saveCurrentAnswer();
    if (index < total - 1) {
      setIndex((prev) => prev + 1);
      setAnswerText('');
      setCodeText('// Write your solution here');
      stop();
      return;
    }

    const finalAnswers = (() => {
      const payload = {
        order: current.order || index + 1,
        answerText,
        answerMode,
        codeText: isCoding ? codeText : '',
        durationSeconds: config.timerEnabled ? (config.timerSeconds || 180) - remainingSeconds : 0,
      };

      const existing = answers.find((item) => item.order === payload.order);
      if (existing) {
        return answers.map((item) => (item.order === payload.order ? payload : item));
      }
      return [...answers, payload];
    })();

    onComplete(finalAnswers);
  };

  if (!current) return null;

  return (
    <div className="card">
      <div className="row between">
        <h2>
          Interview in progress ({index + 1}/{total})
        </h2>
        {config.timerEnabled ? <p className="timer">⏱ {formatTime(remainingSeconds)}</p> : null}
      </div>

      <p className="muted">Type: {current.type} · Difficulty: {current.difficulty}</p>
      <p className="question-text">{current.question}</p>

      <div className="row gap">
        <label className="field compact-field">
          <span>Answer mode</span>
          <select value={answerMode} onChange={(e) => setAnswerMode(e.target.value)}>
            <option value="text">Text</option>
            <option value="voice">Voice</option>
          </select>
        </label>

        {answerMode === 'voice' ? (
          <div className="voice-controls">
            {!supported ? (
              <p className="error-text">Speech recognition is not supported in this browser.</p>
            ) : (
              <>
                <button className="button" type="button" onClick={start} disabled={isListening}>
                  Start mic
                </button>
                <button className="button" type="button" onClick={stop} disabled={!isListening}>
                  Stop mic
                </button>
                {speechError ? <p className="error-text">{speechError}</p> : null}
              </>
            )}
          </div>
        ) : null}
      </div>

      <label className="field">
        <span>Your answer</span>
        <textarea
          rows="7"
          value={answerText}
          onChange={(e) => setAnswerText(e.target.value)}
          placeholder="Explain your thought process, trade-offs, and final answer..."
        />
      </label>

      {isCoding ? (
        <div className="editor-wrap">
          <p className="muted">Coding editor</p>
          <Editor
            height="300px"
            defaultLanguage="javascript"
            value={codeText}
            onChange={(value) => setCodeText(value || '')}
            theme="vs-dark"
            options={{ minimap: { enabled: false }, fontSize: 14 }}
          />
        </div>
      ) : null}

      {error ? <p className="error-text">{error}</p> : null}

      <div className="row between">
        <button className="button" type="button" onClick={saveCurrentAnswer}>
          Save answer
        </button>
        <button className="button button-primary" type="button" onClick={goNext} disabled={loading}>
          {index === total - 1 ? (loading ? 'Evaluating...' : 'Finish & evaluate') : 'Next question'}
        </button>
      </div>
    </div>
  );
}
