# Khluster Coder

A browser-based coding workspace powered by Groq. Describe a project in the top prompt, press Enter, and the prompt clears while Groq generates starter HTML, CSS, and JavaScript. Edit the files in Monaco, accept inline predictions with Tab, and see changes in the isolated preview.

## Requirements

- Node.js 20.19+ or 22.12+
- A Groq API key

## Run locally

```bash
npm install
```

Copy the example environment file and add your key:

```bash
cp .env.example .env
```

Then set your key in `.env`:

```env
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=openai/gpt-oss-20b
```

Start the development server:

```bash
npm run dev
```

Vite serves the interface. The `/api/ai` endpoint is a Vercel serverless function, so Groq requests require a Vercel-compatible local runtime when testing the API locally. Use `vercel dev` after installing the Vercel CLI, or deploy the repository to Vercel.

## Deploy

Import this repository into Vercel, add `GROQ_API_KEY` as an Environment Variable, and deploy. `GROQ_MODEL` is optional.

The Groq key is read only by the serverless function. Never add it to client-side code or a `VITE_*` variable.

## Included

- Groq project generation for HTML, CSS, and JavaScript
- Monaco editor with Groq inline completions
- Tab to accept an inline completion
- Live sandboxed preview
- Local browser workspace persistence
- Server-side request validation and bounded generation
