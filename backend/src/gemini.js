import dotenv from 'dotenv';
import { GoogleGenerativeAI } from '@google/generative-ai';

dotenv.config();

const API_KEY = process.env.GEMINI_API_KEY;
const PRIMARY_MODEL = process.env.GEMINI_MODEL || 'gemma-3-1b-it';
const MODEL_FALLBACKS = [
  PRIMARY_MODEL,
  'gemini-1.5-flash',
  'gemini-2.0-flash-lite',
  'gemini-1.5-pro',
].filter((value, index, arr) => value && arr.indexOf(value) === index);

const modelClients = new Map();

function getModelClient(modelName) {
  if (!API_KEY) {
    throw new Error('Missing GEMINI_API_KEY in backend .env');
  }

  if (!modelClients.has(modelName)) {
    const genAI = new GoogleGenerativeAI(API_KEY);
    modelClients.set(modelName, genAI.getGenerativeModel({ model: modelName }));
  }

  return modelClients.get(modelName);
}

function isModelNotFoundError(error) {
  const message = error?.message || '';
  return (
    message.includes('404') ||
    message.includes('is not found') ||
    message.includes('not supported for generateContent')
  );
}

async function generateWithModelFallback(fullPrompt) {
  let lastError;

  for (const modelName of MODEL_FALLBACKS) {
    try {
      const model = getModelClient(modelName);
      const result = await model.generateContent({
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 4096,
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: fullPrompt }],
          },
        ],
      });

      return result?.response?.text?.() || '';
    } catch (error) {
      lastError = error;
      if (isModelNotFoundError(error)) {
        continue;
      }
      throw error;
    }
  }

  throw new Error(
    `No compatible Gemini model found. Tried: ${MODEL_FALLBACKS.join(', ')}. Last error: ${
      lastError?.message || 'Unknown error'
    }`
  );
}

function extractFirstJsonObject(text) {
  const cleaned = text.trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('No JSON object found in model output');
  }
  return cleaned.slice(start, end + 1);
}

async function callGemini(prompt, payload, retries = 1) {
  const text = await generateWithModelFallback(
    `${prompt}\n\nINPUT:\n${JSON.stringify(payload)}`
  );

  try {
    const jsonString = extractFirstJsonObject(text);
    return JSON.parse(jsonString);
  } catch (error) {
    if (retries > 0) {
      return callGemini(
        `${prompt}\n\nIMPORTANT: previous response was invalid JSON. Return strict valid JSON only.`,
        payload,
        retries - 1
      );
    }
    throw new Error(`Failed to parse LLM JSON output: ${error.message}`);
  }
}

async function parseResumeWithGemini(resumeText) {
  if (!resumeText || !resumeText.trim()) {
    throw new Error('resumeText is required for parsing');
  }

  const prompt = `
You are an expert resume parser.
Extract structured candidate information from the given resume text.

Return STRICT JSON only in this exact shape:
{
  "name": "string",
  "skills": ["string"],
  "projects": [
    {
      "name": "string",
      "summary": "string",
      "techStack": ["string"]
    }
  ],
  "experience": [
    {
      "company": "string",
      "role": "string",
      "duration": "string",
      "highlights": ["string"]
    }
  ],
  "education": [
    {
      "institution": "string",
      "degree": "string",
      "year": "string"
    }
  ]
}

Rules:
- JSON only (no markdown/code fences).
- If a field is missing, use empty string or empty array.
- Keep extracted data concise and factual.
`;

  return callGemini(prompt, { resumeText }, 1);
}

export { callGemini, parseResumeWithGemini };
