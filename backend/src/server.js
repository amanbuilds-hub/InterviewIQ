import express from 'express';
import cors from 'cors';
import multer from 'multer';
import pdf from 'pdf-parse';
import dotenv from 'dotenv';
import { callGemini, parseResumeWithGemini } from './gemini.js';
import {
  QUESTION_GENERATION_PROMPT,
  EVALUATION_PROMPT,
} from './prompts.js';
import { initDb, run, all, get } from './db.js';

dotenv.config();

const app = express();
const upload = multer({ storage: multer.memoryStorage() });
const PORT = process.env.PORT || 4000;
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || 'http://localhost:5173';

app.use(cors({ origin: FRONTEND_ORIGIN }));
app.use(express.json({ limit: '4mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'InterviewAI Backend' });
});

app.post('/api/resume/parse', upload.single('resume'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Resume PDF is required' });
    }

    const parsed = await pdf(req.file.buffer);
    const resumeText = parsed.text?.trim();

    if (!resumeText) {
      return res.status(400).json({ error: 'Could not extract text from PDF' });
    }

    const profile = await parseResumeWithGemini(resumeText);
    return res.json({ resumeText, profile });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Failed to parse resume' });
  }
});

app.post('/api/interview/generate', async (req, res) => {
  try {
    const { role, config, resumeText, profile } = req.body;

    if (!role || !config || !resumeText || !profile) {
      return res.status(400).json({
        error: 'role, config, resumeText, and profile are required',
      });
    }

    const questionCount = Number(config?.questionCount || 5);
    if (Number.isNaN(questionCount) || questionCount < 1 || questionCount > 20) {
      return res.status(400).json({ error: 'config.questionCount must be between 1 and 20' });
    }

    const generated = await callGemini(QUESTION_GENERATION_PROMPT, {
      role,
      config: {
        ...config,
        questionCount,
      },
      profile,
    });

    const sessionInsert = await run(
      `INSERT INTO interview_sessions (role, config_json, resume_text, resume_profile_json, status)
       VALUES (?, ?, ?, ?, ?)` ,
      [role, JSON.stringify(config), resumeText, JSON.stringify(profile), 'generated']
    );

    const sessionId = sessionInsert.id;
    const questions = Array.isArray(generated.questions) ? generated.questions : [];

    if (!questions.length) {
      return res.status(500).json({ error: 'Question generation returned no questions' });
    }

    for (let i = 0; i < questions.length; i += 1) {
      const q = questions[i];
      if (!q?.question) continue;
      await run(
        `INSERT INTO questions (session_id, order_index, type, difficulty, prompt, metadata_json)
         VALUES (?, ?, ?, ?, ?, ?)` ,
        [
          sessionId,
          q.order || i + 1,
          q.type || 'technical',
          q.difficulty || 'medium',
          q.question,
          JSON.stringify({
            expectedPoints: q.expectedPoints || [],
            coding: !!q.coding,
            timeRecommendationSec: q.timeRecommendationSec || 180,
          }),
        ]
      );
    }

    return res.json({ sessionId, questions });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Failed to generate interview' });
  }
});

app.post('/api/interview/evaluate', async (req, res) => {
  try {
    const { sessionId, answers } = req.body;
    if (!sessionId || !Array.isArray(answers)) {
      return res.status(400).json({ error: 'sessionId and answers[] are required' });
    }

    const session = await get('SELECT * FROM interview_sessions WHERE id = ?', [sessionId]);
    if (!session) {
      return res.status(404).json({ error: 'Interview session not found' });
    }

    const questions = await all(
      'SELECT id, order_index as "order", type, difficulty, prompt, metadata_json FROM questions WHERE session_id = ? ORDER BY order_index ASC',
      [sessionId]
    );

    if (!questions.length) {
      return res.status(400).json({ error: 'No questions found for this interview session' });
    }

    for (const answer of answers) {
      const question = questions.find((q) => q.order === answer.order);
      if (!question) continue;
      await run(
        `INSERT INTO answers (question_id, answer_text, answer_mode, code_text, duration_seconds)
         VALUES (?, ?, ?, ?, ?)`,
        [
          question.id,
          answer.answerText || '',
          answer.answerMode || 'text',
          answer.codeText || '',
          answer.durationSeconds || 0,
        ]
      );
    }

    const evaluation = await callGemini(EVALUATION_PROMPT, {
      role: session.role,
      config: JSON.parse(session.config_json),
      profile: JSON.parse(session.resume_profile_json),
      questions: questions.map((q) => ({
        ...q,
        metadata: JSON.parse(q.metadata_json || '{}'),
      })),
      answers,
    });

    await run(
      `INSERT INTO evaluations (
        session_id, overall_score, grade, strengths_json, weaknesses_json, topics_json, prep_plan_json, raw_feedback_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        sessionId,
        evaluation.overallScore || 0,
        evaluation.grade || 'F',
        JSON.stringify(evaluation.strengths || []),
        JSON.stringify(evaluation.weaknesses || []),
        JSON.stringify(evaluation.mustStudyTopics || []),
        JSON.stringify(evaluation.prepPlan30Days || {}),
        JSON.stringify(evaluation),
      ]
    );

    await run('UPDATE interview_sessions SET status = ? WHERE id = ?', ['evaluated', sessionId]);

    return res.json({ sessionId, evaluation });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Failed to evaluate interview' });
  }
});

initDb()
  .then(() => {
    app.listen(PORT, () => {
      // eslint-disable-next-line no-console
      console.log(`InterviewAI backend running on http://localhost:${PORT}`);
    });
  })
  .catch((error) => {
    // eslint-disable-next-line no-console
    console.error('Failed to initialize DB:', error);
    process.exit(1);
  });
