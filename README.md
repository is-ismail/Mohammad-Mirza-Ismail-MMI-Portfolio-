# MMI Portfolio — Mohammad Mirza Ismail Portfolio

An AI-powered personal portfolio and administration platform
built by S. Mohammad Mirza Ismail, a Computer Science Engineering
student specializing in Artificial Intelligence and Machine Learning
at SRM Institute of Science and Technology.

## Overview

MMI Portfolio combines a responsive developer portfolio with an
AI-powered assistant, a private administration dashboard, database-backed
certification management, contact messaging and visitor analytics.

## Features

- Responsive portfolio with dark and light themes
- AI-powered portfolio assistant using Groq
- Browser-based voice input and text-to-speech
- Supabase authentication
- Private administration dashboard
- Contact message management
- Email notifications using Resend
- Certification management
- Visitor analytics
- Downloadable resume
- Serverless backend using Netlify Functions

## Technology Stack

| Category | Technology |
|---|---|
| Frontend | HTML5, CSS3, JavaScript |
| Build Tool | Vite |
| Backend | Node.js, Netlify Functions |
| Database | Supabase PostgreSQL |
| Authentication | Supabase Auth |
| Storage | Supabase Storage |
| Artificial Intelligence | Groq |
| Voice | Web Speech API |
| Email | Resend |
| Hosting | Netlify |
| Version Control | Git, GitHub |

## Architecture

```mermaid
flowchart TD
    A[Website Visitors] --> B[MMI Portfolio]
    B --> C[Netlify Functions]
    C --> D[Supabase]
    C --> E[Groq AI]
    C --> F[Resend Email]
    G[Admin Dashboard] --> D
    B --> H[Visitor Analytics]
```

## Project Structure

```text
mmi-portfolio/
├── functions/
│   ├── ai-chat.cjs
│   ├── analytics.cjs
│   ├── contact.cjs
│   └── health.cjs
├── js/
│   ├── admin.js
│   ├── ai-assistant.js
│   ├── analytics.js
│   ├── certifications.js
│   ├── certifications-admin.js
│   ├── contact.js
│   └── supabase.js
├── public/
│   └── resume.pdf
├── index.html
├── admin.html
├── styles.css
├── admin.css
├── ai-assistant.css
├── vite.config.mjs
├── netlify.toml
├── package.json
├── .gitignore
└── README.md
```

## Local Development

Clone the repository:

```bash
git clone https://github.com/is-ismail/mmi-portfolio.git
cd mmi-portfolio
```

Install dependencies:

```bash
npm install
```

Configure the required environment variables in a local `.env` file.

Start the development environment:

```bash
npx netlify dev
```

Open:

http://localhost:8888

## Production Build

```bash
npm run build
```

Production-ready files are generated inside the `dist` directory.

## Security

- Server-side API keys are stored in environment variables.
- Sensitive credentials must never be committed to GitHub.
- Administrative access uses Supabase authentication.
- Database access is controlled through Row Level Security policies.
- AI requests are subject to server-side usage limits.

## About the Developer

**S. Mohammad Mirza Ismail**

B.Tech Computer Science Engineering (AI & ML)
SRM Institute of Science and Technology, Chennai, India

Interested in artificial intelligence, machine learning,
software engineering and full-stack development.

## Connect

- GitHub: https://github.com/is-ismail
- LinkedIn: https://www.linkedin.com/in/mohammad-mirza-ismail-b0b5b3311/
- Email: mdismail2006.s@gmail.com

---

Designed and developed by Mohammad Mirza Ismail.

Learn • Build • Innovate

© 2026 Mohammad Mirza Ismail.