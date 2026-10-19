<div align="center">

# 🥋 KarateAI: API Test Generator

**Turn a cURL command or an API description into ready-to-run [Karate](https://karatelabs.io) `.feature` tests, with Google Gemini.**

![Node.js](https://img.shields.io/badge/Node.js-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-000000?logo=express&logoColor=white)
![Gemini](https://img.shields.io/badge/Google%20Gemini-8E75B2?logo=googlegemini&logoColor=white)
![Karate](https://img.shields.io/badge/Karate-API%20testing-00A3E0)

</div>

---

## 📌 Why

Writing API tests by hand is repetitive. KarateAI takes what you already have, a **cURL command** or a request
description, and generates a Karate feature file covering the happy path, **negative cases** and **edge cases**.

## ✨ Features

- **Two ways in**: paste a cURL command, or fill in method, URL, headers, body and expected response
- **Rich test options** (validated with Joi):
  - Authentication: `bearer`, `basic`, `apiKey` or none
  - Expected status codes and an optional **response schema**
  - Target environment (`dev`, `qa`, `stage`, `prod`) and timeouts
  - Tags, retries, idempotency-key header and rate-limit settings
  - Custom negative and edge cases
- **Improve** an existing feature file with AI
- **Save** generated tests to `generated-karate-tests/` and **download** them as `.feature` files
- Structured logging with **Winston**

## 📡 API

| Method | Endpoint | Description |
|:---:|---|---|
| `POST` | `/generate-karate-tests` | Generate a feature file from a request spec or cURL |
| `POST` | `/generate-karate-tests/improve` | Improve an existing feature file |
| `GET` | `/generate-karate-tests/download` | Download a generated file |

<details>
<summary><b>Example request</b></summary>

```json
{
  "fileName": "get-users",
  "method": "GET",
  "url": "https://reqres.in/api/users?page=2",
  "expectedStatus": [200],
  "auth": { "type": "none" },
  "negativeCases": ["invalid page number"],
  "tags": ["@api", "@smoke"]
}
```

</details>

## 🚀 Run locally

```bash
git clone https://github.com/mayurvij22/KarateAi.git
cd KarateAi
npm install
echo "GEMINI_API_KEY=your_key" > .env
npm run dev
```

Open `index.html` for the UI. It has tabs for cURL input and the manual form.

## 🛠️ Tech stack

Node.js · Express · Google Gemini (`gemini-2.0-flash`) · Joi validation · Winston logging

## 📁 Project structure

```text
├── index.js                    # Express app
├── routes/generateTests.js     # Validation, generation, improve and download
├── services/geminiService.js   # Gemini client
├── config.js · logger.js       # Configuration and Winston logger
├── index.html                  # Web UI
└── generated-karate-tests/     # Output .feature files
```

---

<div align="center">

Made by **[Mayur Patil](https://github.com/mayurvij22)**

</div>
