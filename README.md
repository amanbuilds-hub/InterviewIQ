# InterviewAI 🎯

Upload your resume, pick a role, run a personalized mock interview, and get an AI evaluation report with a 30-day prep plan.

## Stack

- Frontend: React + Vite
- Backend: Node.js + Express + SQLite
- AI: Google Gemini (`gemini-2.0-flash` via official SDK)
- Extras: Web Speech API, Monaco Editor, PDF.js

## Features in this MVP

- Resume upload (PDF) and backend parsing
- Gemini-powered resume profiling
- Personalized question generation by role + config
- Interview runner with:
  - timer
  - text/voice answer mode
  - coding editor (Monaco)
- AI evaluation report with:
  - score + grade
  - strengths and weaknesses
  - must-study topics
  - week-by-week 30-day prep plan

## Project Structure

```
.
├── backend
│   ├── package.json
│   └── src
│       ├── db.js
│       ├── gemini.js
│       ├── prompts.js
│       └── server.js
├── frontend
│   ├── package.json
│   └── src
│       ├── api.js
│       ├── App.jsx
│       ├── components
│       ├── hooks
│       ├── main.jsx
│       ├── pdfExtract.js
│       └── styles.css
└── README.md
```

## Setup

### 1) Backend

```bash
cd /home/amrit/Documents/Resume_Parser/backend
npm install
```

Ensure `backend/.env` has:

```env
PORT=4000
GEMINI_API_KEY=your_actual_google_ai_studio_key
GEMINI_MODEL=gemini-2.0-flash
FRONTEND_ORIGIN=http://localhost:5173
```

Run backend:

```bash
npm run dev
```

### 2) Frontend

```bash
cd /home/amrit/Documents/Resume_Parser/frontend
npm install
cp .env.example .env
npm run dev
```

Frontend runs at `http://localhost:5173` and calls backend at `http://localhost:4000`.

## API Endpoints

- `GET /api/health`
- `POST /api/resume/parse` (multipart form-data: `resume` PDF)
- `POST /api/interview/generate`
- `POST /api/interview/evaluate`

### Resume parsing route behavior (Gemini)

- Route: `POST /api/resume/parse`
- Reads uploaded PDF, extracts raw text, and calls `parseResumeWithGemini(resumeText)`.
- Returns JSON:

```json
{
  "resumeText": "...",
  "profile": {
    "name": "...",
    "skills": ["..."],
    "projects": [{ "name": "...", "summary": "...", "techStack": ["..."] }],
    "experience": [{ "company": "...", "role": "...", "duration": "...", "highlights": ["..."] }],
    "education": [{ "institution": "...", "degree": "...", "year": "..." }]
  }
}
```

### Example usage

```bash
curl -X POST http://localhost:4000/api/resume/parse \
  -F "resume=@/absolute/path/to/resume.pdf"
```

## Notes

- Auth is intentionally deferred for MVP, but backend schema includes `user_id` for future extension.
- Prompt templates are backend-managed and require strict JSON outputs.
- Gemini integration uses `@google/generative-ai` SDK (no manual `v1beta` REST endpoint calls).
- SQLite DB file is created at `backend/data/interviewai.db`.
