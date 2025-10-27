import express from 'express';
import Joi from 'joi';
import fs from 'fs/promises';
import fssync from 'fs';
import path, { dirname } from 'path';
import { fileURLToPath } from 'url';
import { generateKarateTest } from '../services/geminiService.js';
import logger from '../logger.js';

const router = express.Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const BASE_DIR = path.join(process.cwd(), 'generated-karate-tests');

/* ===============================
   ✅ SCHEMAS (extended with response body)
================================= */
const schema = Joi.object({
  // can accept raw cURL text
  curl: Joi.string().optional(),
  
  method: Joi.string().valid('GET', 'POST', 'PUT', 'DELETE', 'PATCH').optional(),
  url: Joi.string().uri().optional(),
  headers: Joi.object().unknown(true).optional(),
  body: Joi.alternatives(Joi.object(), Joi.string()).optional(),
  
  // NEW: Expected response body for validation
  responseBody: Joi.alternatives(Joi.object(), Joi.string()).optional(),
  responseHeaders: Joi.object().unknown(true).optional(),
  
  fileName: Joi.string().regex(/^[a-zA-Z0-9-_]+$/).min(3).max(80).required(),
  saveToFile: Joi.boolean().default(true),
  download: Joi.boolean().default(false),

  // production-grade hints
  baseUrl: Joi.string().uri().optional(),
  auth: Joi.object({
    type: Joi.string().valid('bearer', 'basic', 'apiKey', 'none').default('none'),
    token: Joi.string().optional(),
    username: Joi.string().optional(),
    password: Joi.string().optional(),
    headerName: Joi.string().optional()
  }).optional(),
  environment: Joi.string().valid('dev', 'qa', 'stage', 'prod').default('qa'),
  timeouts: Joi.object({
    connectTimeout: Joi.number().integer().min(0).default(5000),
    readTimeout: Joi.number().integer().min(0).default(10000)
  }).default(),
  expectedStatus: Joi.array().items(Joi.number().integer()).default([200]),
  responseSchema: Joi.object().unknown(true).optional(),
  tags: Joi.array().items(Joi.string().regex(/^@[A-Za-z0-9-_]+$/)).default(['@api']),
  negativeCases: Joi.array().items(Joi.string()).default([]),
  edgeCases: Joi.array().items(Joi.string()).default([]),
  idempotencyKeyHeader: Joi.string().default('Idempotency-Key'),
  idempotencyKeyValue: Joi.string().optional(),
  retries: Joi.number().integer().min(0).max(5).default(0),
  rateLimit: Joi.object({
    enabled: Joi.boolean().default(false),
    rpm: Joi.number().integer().min(1).default(60)
  }).default({ enabled: false, rpm: 60 }),
  dbValidation: Joi.object({
    enabled: Joi.boolean().default(false),
    preQuery: Joi.string().optional(),
    postQuery: Joi.string().optional()
  }).default({ enabled: false }),
  headersMask: Joi.array().items(Joi.string()).default(['authorization', 'api-key', 'x-api-key'])
});

const improveSchema = Joi.object({
  fileName: Joi.string().required(),
  prompt: Joi.string().min(10).required()
});

/* ===============================
   🧠 HELPER: Parse cURL
================================= */
function parseCurl(curlText) {
  try {
    const methodMatch = curlText.match(/--request\s+(\w+)/i) || curlText.match(/-X\s+(\w+)/i);
    const method = methodMatch ? methodMatch[1].toUpperCase() : (curlText.includes('--data') ? 'POST' : 'GET');

    // extract the first URL
    const urlMatch = curlText.match(/https?:\/\/[^\s'"]+/i);
    const url = urlMatch ? urlMatch[0] : '';

    const headers = {};
    const headerMatches = [
      ...curlText.matchAll(/--header\s+(?:"|')?([^:'"]+):\s*([^'"]+?)(?:"|')?(?:\s|\\|$)/gi),
      ...curlText.matchAll(/-H\s+(?:"|')?([^:'"]+):\s*([^'"]+?)(?:"|')?(?:\s|\\|$)/gi)
    ];
    for (const [, key, value] of headerMatches) {
      headers[key.trim()] = value.trim();
    }

    const bodyMatch = curlText.match(/--data(?:-raw|-binary)?\s+(?:"|')([\s\S]*?)(?:"|')(?:\s|\\|$)/i) ||
                      curlText.match(/-d\s+(?:"|')([\s\S]*?)(?:"|')(?:\s|\\|$)/i);
    let body = undefined;
    if (bodyMatch && bodyMatch[1]) {
      const raw = bodyMatch[1].trim();
      try { body = JSON.parse(raw); } catch { body = raw; }
    }

    return { method, url, headers, body };
  } catch (err) {
    logger.warn('Failed to parse cURL input:', err.message);
    return {};
  }
}

// mask sensitive headers
function maskHeaders(headers = {}, masks = []) {
  const out = { ...headers };
  const lowerMasks = masks.map(m => m.toLowerCase());
  for (const key of Object.keys(out)) {
    if (lowerMasks.includes(key.toLowerCase())) out[key] = '******';
  }
  return out;
}

/* ===============================
   1️⃣ GENERATE NEW KARATE TEST
   - supports cURL + headers + request body + response body
   - supports ?download=true OR body.download=true
================================= */
router.post('/', async (req, res) => {
  const startTime = Date.now();
  try {
    let inputData = req.body;

    // If cURL is provided, parse it and merge with other inputs
    if (inputData.curl && typeof inputData.curl === 'string') {
      logger.info('Detected cURL field → parsing...');
      const parsed = parseCurl(inputData.curl);
      // Merge: explicit fields override cURL-parsed values
      inputData = {
        ...parsed,
        ...inputData,
        headers: { ...(parsed.headers || {}), ...(inputData.headers || {}) },
        body: inputData.body || parsed.body
      };
      delete inputData.curl; // remove after parsing
    }

    // raw cURL support (entire body is a cURL string)
    if (typeof inputData === 'string' && inputData.trim().startsWith('curl')) {
      logger.info('Detected raw cURL input → parsing...');
      inputData = { ...parseCurl(inputData), fileName: 'curlTest' };
    }

    // prefer query download if present
    const queryDownload = String(req.query.download || '').toLowerCase() === 'true';
    if (queryDownload) inputData.download = true;

    const { error, value } = schema.validate(inputData);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const {
      method, url, headers, body, responseBody, responseHeaders, fileName, saveToFile, download,
      baseUrl, auth, environment, timeouts, expectedStatus, responseSchema, tags,
      negativeCases, edgeCases, idempotencyKeyHeader, idempotencyKeyValue,
      retries, rateLimit, dbValidation, headersMask
    } = value;

    // Validate that at least method and url are present
    if (!method || !url) {
      return res.status(400).json({ error: 'method and url are required (provide directly or via cURL)' });
    }

    const safeHeaders = maskHeaders(headers, headersMask);
    const safeResponseHeaders = responseHeaders ? maskHeaders(responseHeaders, headersMask) : undefined;

    // Build advanced prompt
    const prompt = `
You are a Senior QA Automation Engineer.
Generate a production-grade Karate test suite (.feature) for the following API.

Context:
- Environment: ${environment}
- Base URL: ${baseUrl || '(derive from URL or use given URL)'}
- Timeouts: connect=${timeouts.connectTimeout}ms, read=${timeouts.readTimeout}ms
- Retries: ${retries}, RateLimit: ${rateLimit.enabled ? rateLimit.rpm + ' rpm' : 'off'}
- Auth: ${auth?.type || 'none'}${auth?.type === 'bearer' ? ' (use Bearer token placeholder)' : ''}

Request:
- Method: ${method}
- URL: ${url}
- Headers: ${JSON.stringify(safeHeaders, null, 2)}
- Request Body: ${typeof body === 'string' ? body : JSON.stringify(body ?? {}, null, 2)}

Expected Response:
- Status Codes: ${JSON.stringify(expectedStatus)}
${responseBody ? `- Response Body (sample): ${typeof responseBody === 'string' ? responseBody : JSON.stringify(responseBody, null, 2)}` : ''}
${responseHeaders ? `- Response Headers (sample): ${JSON.stringify(safeResponseHeaders, null, 2)}` : ''}

Test Requirements:
- Use a Background section with base URL (from baseUrl or parsed URL), common headers, timeouts, and optional auth token placeholder.
- Add tags: ${tags.join(' ')}.
- Include multiple Scenarios:
  1) **Positive happy path** validating:
     - Status in ${JSON.stringify(expectedStatus)}
     - Key response fields matching types and structure${responseBody ? ' (use provided response body as reference)' : ''}
     - Response headers${responseHeaders ? ' (validate expected headers)' : ''}
  2) **Negative cases** (from list or derive): ${negativeCases.join('; ') || '(missing required fields, invalid data types, unauthorized access, etc.)'}
  3) **Edge cases** (from list or derive): ${edgeCases.join('; ') || '(boundary values, empty fields, special characters, etc.)'}
  4) **Idempotency check** using header "${idempotencyKeyHeader}"${idempotencyKeyValue ? ` with value "${idempotencyKeyValue}"` : ' with generated UUID'} - send the same request twice and validate consistent response.
  5) **Schema validation** using Karate matchers for response structure:
     ${responseSchema ? JSON.stringify(responseSchema, null, 2) : responseBody ? '(derive schema from provided responseBody)' : '(derive minimal schema from API contract)'}
  6) Optional retry/timeout scenarios if relevant.
- If dbValidation.enabled = true, include conceptual placeholders for preQuery and postQuery (without actual SQL):
  preQuery: ${dbValidation.preQuery || '(e.g., SELECT COUNT(*) FROM table WHERE condition)'}
  postQuery: ${dbValidation.postQuery || '(e.g., SELECT * FROM table WHERE id = response.id)'}
- Use clean Gherkin syntax. No Markdown. No explanations. Output ONLY a valid .feature file.
- Use meaningful scenario names, unique tags per scenario.
- Parameterize headers, tokens, base URLs in Background.
- Add comments for clarity where appropriate.
`;

    logger.info(`Generating Karate suite for ${fileName} (${method} ${url})`);
    const karateFeature = await generateKarateTest(prompt);

    if (!karateFeature || karateFeature.trim().length < 10) {
      throw new Error('Empty or invalid response from Gemini API.');
    }

    await fs.mkdir(BASE_DIR, { recursive: true });
    const filePath = path.join(BASE_DIR, `${fileName}.feature`);

    if (saveToFile || download) {
      await fs.writeFile(filePath, karateFeature, 'utf-8');
      logger.info(`Saved Karate feature file: ${filePath}`);
    }

    if (download) {
      return res.download(filePath, `${fileName}.feature`, (err) => {
        if (err && !res.headersSent) {
          logger.error(`Download error: ${err.message}`);
          res.status(500).json({ error: 'Failed to download file' });
        }
      });
    }

    return res.status(201).json({
      success: true,
      message: 'Karate test suite generated successfully',
      fileName,
      saved: !!saveToFile,
      filePath: saveToFile ? filePath : null,
      karateFeature,
      duration: `${Date.now() - startTime}ms`
    });
  } catch (err) {
    logger.error(`Error generating Karate test: ${err.message}`);
    return res.status(500).json({ error: err.message });
  }
});

/* ===============================
   2️⃣ IMPROVE EXISTING TEST SUITE
================================= */
router.post('/improve', async (req, res) => {
  try {
    const { error, value } = improveSchema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const { fileName, prompt } = value;
    const filePath = path.join(BASE_DIR, `${fileName}.feature`);

    try {
      await fs.access(filePath);
    } catch {
      return res.status(404).json({ error: 'Feature file not found' });
    }

    const existingContent = await fs.readFile(filePath, 'utf-8');

    const enhancePrompt = `
You are a Lead QA Engineer.
Enhance or modify the following Karate test suite based on this user request:
"${prompt}"

Existing feature file:
---
${existingContent}
---

Maintain production-level quality (positive/negative/db/schema/idempotency).
Output only a valid Karate .feature file with no explanations.
`;

    logger.info(`Improving Karate suite: ${fileName}`);
    const updatedContent = await generateKarateTest(enhancePrompt);

    if (!updatedContent || updatedContent.trim().length < 10)
      throw new Error('Empty or invalid response from Gemini API.');

    await fs.writeFile(filePath, updatedContent, 'utf-8');
    logger.info(`Updated Karate suite saved: ${filePath}`);

    return res.status(200).json({
      success: true,
      message: 'Karate test suite updated successfully',
      updatedFile: fileName,
      updatedContent
    });
  } catch (err) {
    logger.error(`Error improving Karate suite: ${err.message}`);
    return res.status(500).json({ error: err.message });
  }
});

/* ===============================
   3️⃣ DOWNLOAD EXISTING FEATURE
   GET /generate-karate-tests/download?fileName=xyz
================================= */
router.get('/download', async (req, res) => {
  try {
    const fileName = String(req.query.fileName || '').trim();
    if (!fileName) return res.status(400).json({ error: 'fileName is required' });

    const filePath = path.join(BASE_DIR, `${fileName}.feature`);
    if (!fssync.existsSync(filePath)) {
      return res.status(404).json({ error: 'Feature file not found' });
    }
    return res.download(filePath, `${fileName}.feature`, (err) => {
      if (err && !res.headersSent) {
        res.status(500).json({ error: 'Failed to download file' });
      }
    });
  } catch (err) {
    logger.error(`Download error: ${err.message}`);
    return res.status(500).json({ error: err.message });
  }
});

export default router;
