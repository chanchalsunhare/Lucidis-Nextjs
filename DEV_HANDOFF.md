# Lucidis Platform - Developer Handoff Specification (v3.11)

**Target Audience:** Backend Engineers / System Architects
**Goal:** Transition the React Frontend Prototype into a production-ready Full Stack Application.

---

## 1. Technology Stack (Recommended)

*   **Backend:** Node.js (NestJS or Express)
*   **Database:** PostgreSQL 15+ (Relational Data + JSONB for Forms/Workflows)
*   **Vector Database:** pgvector (Postgres extension) or Pinecone (Managed)
*   **Caching/Queue:** Redis (BullMQ for job queues)
*   **Real-time:** Socket.io (WebSockets for Inbox)
*   **AI/LLM:** Google Gemini (Text), ElevenLabs (Voice), Tavus (Avatar), Firecrawl (Ingestion)

---

## 2. Database Schema (Relational Model)

The frontend interfaces (`index.tsx`) map to the following PostgreSQL schema structure.

### Core Multi-Tenancy
```sql
CREATE TABLE accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  theme_config JSONB, -- Stores colors { primary: "#...", sidebar: "#..." }
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE workspaces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID REFERENCES accounts(id),
  name VARCHAR(255) NOT NULL
);

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR,
  role VARCHAR(50), -- 'app_owner', 'account_admin', 'agent'
  workspace_ids UUID[] -- Array of accessible workspaces
);
```

### CRM & Inbox
```sql
CREATE TABLE contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID REFERENCES workspaces(id),
  name VARCHAR(255),
  email VARCHAR(255),
  phone VARCHAR(50),
  tags TEXT[],
  sentiment_score FLOAT, -- Derived from AI analysis
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contact_id UUID REFERENCES contacts(id),
  status VARCHAR(50), -- 'open', 'closed', 'snoozed'
  channel VARCHAR(50), -- 'email', 'sms', 'voice', 'whatsapp'
  unread_count INT DEFAULT 0,
  last_message_at TIMESTAMP
);

CREATE TABLE messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID REFERENCES conversations(id),
  sender_type VARCHAR(50), -- 'contact', 'agent', 'system'
  content TEXT,
  metadata JSONB, -- Stores call duration, recording URL, or email headers
  created_at TIMESTAMP DEFAULT NOW()
);
```

### Forms & Workflows (JSON-Heavy)
```sql
CREATE TABLE forms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID REFERENCES workspaces(id),
  name VARCHAR(255),
  status VARCHAR(50), -- 'draft', 'published'
  schema JSONB, -- The array of FormFields from the builder
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE form_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  form_id UUID REFERENCES forms(id),
  contact_id UUID REFERENCES contacts(id),
  data JSONB, -- Key-value pairs of user input
  submitted_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE workflows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID REFERENCES workspaces(id),
  name VARCHAR(255),
  status VARCHAR(50), -- 'active', 'inactive'
  definition JSONB, -- React Flow nodes and edges configuration
  trigger_config JSONB -- Webhook settings or Cron schedule
);
```

---

## 3. API Contract (Critical Endpoints)

The frontend expects these REST/WebSocket endpoints.

### Authentication
*   `POST /auth/login` -> Returns JWT
*   `GET /auth/me` -> Returns User + Account Context

### Inbox (Real-time)
*   `GET /conversations` (Query params: status, assignee)
*   `GET /conversations/:id/messages`
*   `POST /conversations/:id/messages` (Send reply)
*   **WebSocket Event:** `new_message` (Payload: Message Object) -> Frontend appends to chat immediately.

### AI Agent Actions
*   `POST /ai/summarize` (Body: conversation_id) -> Returns text summary.
*   `POST /ai/draft_reply` (Body: conversation_id, intent) -> Returns drafted text.

### Forms
*   `POST /forms` (Save builder schema)
*   `GET /forms/:id/public` (Public endpoint for rendering the form to citizens)
*   `POST /forms/:id/submit` (Handle intake -> Create Contact -> Create Task)

---

## 4. The "AI Brain" Architecture (RAG)

**Objective:** Ensure Agents (Voice, Text, Avatar) all speak from the same source of truth.

### Pipeline:
1.  **Ingestion (Firecrawl):**
    *   Service crawls target municipal URL (e.g., `city.gov/permits`).
    *   Output: Markdown text.
2.  **Indexing:**
    *   Split Markdown into chunks (500 tokens).
    *   Generate Embeddings (via Gemini-1.5-Flash or OpenAI).
    *   Store in **pgvector** (keeping it in the main Postgres DB is recommended for simplicity initially).
3.  **Retrieval (Runtime):**
    *   User asks: "How do I get a permit?"
    *   Backend queries Vector DB.
    *   Backend sends `System Prompt + Retrieved Context + User Query` to LLM.

---

## 5. Environment Variables Checklist

The backend `.env` file will need:

```bash
# Core
DATABASE_URL="postgresql://user:pass@localhost:5432/lucidis"
REDIS_URL="redis://localhost:6379"
JWT_SECRET="super_secret_key"

# AI & Agents
GOOGLE_AI_API_KEY="Gemini Key"
ELEVENLABS_API_KEY="Voice Generation"
TAVUS_API_KEY="Avatar Generation"
FIRECRAWL_API_KEY="Web Scraping"

# Integrations
STRIPE_SECRET_KEY="Billing"
TWILIO_ACCOUNT_SID="SMS"
TWILIO_AUTH_TOKEN="SMS"
SENDGRID_API_KEY="Email"
```

## 6. Development Roadmap (Backend)

1.  **Week 1:** Setup NestJS + Postgres. Implement Auth and Core CRUD (Accounts/Workspaces).
2.  **Week 2:** Build the "Unified Inbox" backend with Socket.io. Connect Twilio/Email webhooks.
3.  **Week 3:** Implement the "Form Builder" storage and submission handlers.
4.  **Week 4:** Build the **RAG Pipeline**. Setup Firecrawl ingestion and Vector DB. Connect the "Ask AI" buttons in the frontend to this pipeline.
