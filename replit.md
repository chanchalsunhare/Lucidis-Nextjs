# Lucidis Platform

## Overview
Lucidis is an AI-powered citizen relationship management platform built for government and education. It provides unified inbox communication, task management, form building, workflow automation, and multi-modal AI agents (text, voice, avatar).

## Current State
- **Phase**: Visual Workflow Builder Complete
- **Backend**: Node.js/Express server with JWT authentication, multi-tenant security
- **Database**: PostgreSQL with Drizzle ORM and pgvector for embeddings
- **Frontend**: React with real backend API integration, Tailwind CSS (PostCSS)
- **Real-time**: Socket.io for live updates with auth
- **Voice AI**: ElevenLabs Flash v2.5 for TTS/STT
- **Avatar AI**: Tavus CVI integration for video avatar conversations
- **RAG**: OpenAI embeddings with pgvector semantic search
- **Workflows**: Event-driven workflow automation engine

## Architecture

### Multi-Tenant Model
```
AppOwner (Lucidis)
  └── Account (e.g., City of Frisco)
        └── Workspace (e.g., Traffic Dept)
              └── Department
                    └── Team
                          └── User
```

### Agent System
```
┌─────────────────────────────────────────────────────────────────┐
│                     LUCIDIS UNIFIED INBOX                       │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │        Agent Orchestrator + RAG Knowledge Pipeline       │   │
│  └─────────────────────────────────────────────────────────┘   │
│                              ▲                                  │
│  ┌──────────┬──────────┬─────┴────┬──────────┬──────────────┐  │
│  │  Email   │   SMS    │ WhatsApp │  Voice   │    Avatar    │  │
│  │ Adapter  │ Adapter  │ Adapter  │ Adapter  │    Adapter   │  │
│  └────┬─────┴────┬─────┴────┬─────┴────┬─────┴──────┬───────┘  │
└───────┼──────────┼──────────┼──────────┼────────────┼──────────┘
        ▼          ▼          ▼          ▼            ▼
   ┌─────────┐ ┌────────┐ ┌────────┐ ┌──────────┐ ┌──────────┐
   │SendGrid │ │ Twilio │ │ Twilio │ │ElevenLabs│ │  Tavus   │
   └─────────┘ └────────┘ └────────┘ └──────────┘ └──────────┘
```

### Tech Stack
- **Backend**: Express.js, TypeScript
- **Database**: PostgreSQL (Neon), Drizzle ORM, pgvector
- **Frontend**: React, Vite, TailwindCSS
- **Real-time**: Socket.io
- **Auth**: JWT with bcrypt password hashing
- **Voice AI**: ElevenLabs Flash v2.5 (TTS/STT)
- **Avatar AI**: Tavus CVI (Real-time video conversations)
- **RAG**: OpenAI text-embedding-3-small + GPT-5
- **Channels**: Twilio (SMS/WhatsApp), SendGrid (Email)

### Key Files
- `server/index.ts` - Main backend server with API endpoints
- `server/services/elevenlabs.ts` - ElevenLabs voice AI service
- `server/services/tavus.ts` - Tavus AI Avatar service
- `server/services/rag.ts` - RAG pipeline with embeddings
- `server/services/agentOrchestrator.ts` - Multi-modal agent management
- `server/services/channels/` - Channel adapters (SMS, Email, WhatsApp, Voice, Avatar)
- `server/db.ts` - Database connection
- `shared/schema.ts` - Drizzle database schema
- `client/src/` - React frontend components

### API Endpoints

**Auth**
- `POST /api/auth/register` - Create new user/account
- `POST /api/auth/login` - Authenticate user
- `GET /api/auth/me` - Get current user

**Contacts & Conversations**
- `GET/POST /api/workspaces/:id/contacts` - Manage contacts
- `GET/POST /api/workspaces/:id/conversations` - Manage conversations
- `GET/POST /api/conversations/:id/messages` - Manage messages

**Agent Management**
- `GET /api/workspaces/:id/agents` - List agents
- `POST /api/workspaces/:id/agents` - Create agent
- `GET /api/workspaces/:id/agents/:agentId` - Get agent details
- `PATCH /api/workspaces/:id/agents/:agentId` - Update agent
- `DELETE /api/workspaces/:id/agents/:agentId` - Delete agent
- `POST /api/workspaces/:id/agents/:agentId/modalities/:mod/toggle` - Toggle modality
- `POST /api/workspaces/:id/agents/:agentId/channels/:ch/toggle` - Toggle channel
- `POST /api/workspaces/:id/agents/:agentId/knowledge` - Link knowledge
- `POST /api/workspaces/:id/agents/:agentId/workflows` - Link workflow
- `POST /api/workspaces/:id/conversations/:cid/assign-agent` - Assign agent
- `POST /api/workspaces/:id/conversations/:cid/handoff` - Handoff to another agent

**Knowledge Base (RAG)**
- `GET /api/workspaces/:id/knowledge` - List knowledge sources
- `POST /api/workspaces/:id/knowledge` - Ingest document
- `POST /api/workspaces/:id/knowledge/search` - Semantic search
- `GET /api/workspaces/:id/knowledge/global` - List global knowledge
- `POST /api/workspaces/:id/knowledge/global` - Set as global
- `POST /api/workspaces/:id/ai/generate` - Generate RAG response

**Voice AI**
- `GET /api/voice/voices` - List ElevenLabs voices
- `POST /api/voice/tts` - Text-to-speech
- `POST /api/voice/stt` - Speech-to-text

**Avatar AI (Tavus)**
- `GET /api/workspaces/:id/avatar/replicas` - List replicas
- `POST /api/workspaces/:id/avatar/conversations` - Start conversation

**Workflows**
- `GET /api/workspaces/:id/workflows` - List workflows
- `POST /api/workspaces/:id/workflows` - Create workflow
- `GET /api/workspaces/:id/workflows/:workflowId` - Get workflow details
- `PATCH /api/workspaces/:id/workflows/:workflowId` - Update workflow
- `DELETE /api/workspaces/:id/workflows/:workflowId` - Delete workflow
- `POST /api/workspaces/:id/workflows/:workflowId/trigger` - Manually trigger workflow
- `GET /api/workspaces/:id/workflows/:workflowId/runs` - Get workflow run history
- `POST /api/workspaces/:id/workflows/:workflowId/toggle` - Toggle workflow active/inactive

### Environment Variables
- `DATABASE_URL` - PostgreSQL connection string
- `JWT_SECRET` - Secret for JWT token signing
- `ELEVENLABS_API_KEY` - ElevenLabs API key for voice AI
- `TAVUS_API_KEY` - Tavus API key for AI avatar
- `OPENAI_API_KEY` - OpenAI API key for RAG
- `TWILIO_ACCOUNT_SID` - Twilio account SID
- `TWILIO_AUTH_TOKEN` - Twilio auth token
- `TWILIO_PHONE_NUMBER` - Twilio phone number for SMS
- `TWILIO_WHATSAPP_NUMBER` - Twilio WhatsApp number
- `SENDGRID_API_KEY` - SendGrid API key
- `SENDGRID_FROM_EMAIL` - SendGrid sender email

### Security
- JWT authentication on all protected routes
- Tenant isolation via user_workspaces join table
- Workspace-scoped agent assignments
- Knowledge chunks scoped by workspaceId
- Socket.io authentication with JWT

## Completed Work
1. Multi-tenant infrastructure with proper security
2. Frontend-backend integration
3. Unified inbox with real-time WebSocket updates
4. ElevenLabs voice integration (TTS/STT)
5. Tavus AI Avatar integration
6. RAG pipeline with pgvector embeddings
7. Multi-modal Agent system with:
   - Agent CRUD operations
   - Modality/Channel toggles
   - Knowledge base linking (global + agent-specific)
   - Workflow trigger configuration
   - Agent-to-agent handoffs
8. Channel adapters (SMS, Email, WhatsApp, Voice, Avatar, WebChat)
9. Agent Management UI with:
   - Agent list with visual cards
   - Create agent modal (name, description, persona, instructions)
   - Configure agent modal with tabs (General, Modalities, Channels, Knowledge)
   - Modality toggles (Text, Voice, Avatar)
   - Channel toggles (Email, SMS, WhatsApp, WebChat, Voice, Avatar)
   - Knowledge source linking interface
   - Delete confirmation
10. Organization Management System:
    - Full 6-level hierarchy (Account → Workspace → Department → Team → User)
    - CRUD APIs for all org levels with role-based access control
    - Subscription and billing fields (plan, status, expiry)
    - Invitation system with role assignment and expiration
    - Activity logging for audit trails
    - Organization Settings UI with 5 tabs:
      - Overview (hierarchy visualization, stats)
      - Users (list with roles, status, last active)
      - Workspaces (create/edit workspaces, departments, teams)
      - Invitations (pending invites, send new invites)
      - Settings (account name, subscription info)
    - Role enforcement at each level (accountRole, workspace role, departmentRole, teamRole)
11. Password Management System:
    - Change password (with current password verification)
    - Forgot password flow (email reset link)
    - Password reset with token validation
    - Token invalidation for security
12. User Settings Persistence:
    - Timezone settings saved to database
    - Date format preferences
    - Notification preferences (email, daily digest, SMS urgent)
    - Server-side validation of settings
13. Form Builder & Submissions:
    - Drag-and-drop form builder with field types (text, email, phone, textarea, select, radio, checkbox, date)
    - Public form URLs via slug-based access
    - Embed code generation
    - Form submissions storage and viewing
    - Contact creation from form submissions
14. Campaign Management:
    - Campaign CRUD operations
    - Multi-channel support (email, SMS, WhatsApp)
    - Contact list management with member association
    - Recipient list selection
    - Send campaign functionality
    - Campaign status tracking (draft, scheduled, sent)
15. Contact Lists:
    - List CRUD operations
    - Member management
    - Integration with campaigns for recipient targeting
16. Two-Factor Authentication (2FA):
    - TOTP-based 2FA using authenticator apps
    - QR code generation for setup
    - Backup codes (8 codes) for recovery
    - 2FA verification during login flow
    - Settings UI to enable/disable 2FA
    - View and regenerate backup codes
    - Password verification for disabling 2FA
17. Workflow Execution Engine:
    - Step types: send_email, send_sms, send_whatsapp, create_task, update_contact, add_to_list, remove_from_list, webhook, ai_response, delay, condition, assign_agent, add_tag, remove_tag, notify_user, create_conversation
    - Trigger types: form_submission, message_received, scheduled, manual, keyword, intent, contact_created, contact_updated
    - Workflow context with variable interpolation (e.g., {{contact.name}})
    - Workflow run history tracking with status, timing, and results
    - Event-driven triggers (form submissions, incoming messages)
    - Conditional branching with success/failure paths
    - Maximum step limit protection (100 steps)
18. Tailwind CSS Production Setup:
    - Migrated from CDN to proper PostCSS configuration
    - @tailwindcss/postcss plugin with autoprefixer
    - Tailwind config with content paths for all source files
    - Custom theme colors for sidebar and primary palette
19. Visual Workflow Builder:
    - Drag-and-drop ReactFlow interface with 17+ node types
    - Configuration panels for all step types
    - Trigger configuration for all event types
    - Integration with agents, CRM, and forms
    - Workflow run history and status tracking
20. Enhanced Knowledge Base:
    - Web URL crawling with automatic content extraction
    - Scheduled auto-recrawl (hourly, daily, weekly, monthly)
    - Crawl job history and status tracking
    - Source type filtering (Websites, Documents, FAQs, Policies)
    - Light theme UI matching platform design
    - Real-time status updates during crawling/indexing

## Remaining Work
1. Stripe billing integration

## Running the App
```bash
npm run dev        # Start both frontend and backend
npm run db:push    # Push schema changes to database
```

- Frontend: http://localhost:5000
- Backend: http://localhost:3001

## User Preferences
- Use ElevenLabs for voice/text modalities
- Use Tavus for AI Avatar modality
- Use OpenAI for RAG embeddings and response generation
- Multi-modal agents enabled by default (text, voice, avatar)
- Global knowledge bases apply to all agents
