# Lucidis Platform

## Overview
Lucidis is an AI-powered citizen relationship management platform built for government and education. It provides unified inbox communication, task management, form building, workflow automation, and AI-powered voice/avatar agents.

## Current State
- **Phase**: ElevenLabs + Tavus Integration Complete
- **Backend**: Node.js/Express server with JWT authentication, multi-tenant security
- **Database**: PostgreSQL with Drizzle ORM
- **Frontend**: React with real backend API integration
- **Real-time**: Socket.io for live updates with auth
- **Voice AI**: ElevenLabs TTS/STT integrated
- **Avatar AI**: Tavus CVI integration for video avatar conversations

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

### Tech Stack
- **Backend**: Express.js, TypeScript
- **Database**: PostgreSQL (Neon), Drizzle ORM
- **Frontend**: React, Vite, TailwindCSS (CDN)
- **Real-time**: Socket.io
- **Auth**: JWT with bcrypt password hashing
- **Voice AI**: ElevenLabs Flash v2.5 (TTS/STT)
- **Avatar AI**: Tavus CVI (Real-time video conversations)

### Key Files
- `server/index.ts` - Main backend server with API endpoints
- `server/services/elevenlabs.ts` - ElevenLabs voice AI service
- `server/services/tavus.ts` - Tavus AI Avatar service
- `server/db.ts` - Database connection
- `shared/schema.ts` - Drizzle database schema
- `index.tsx` - React frontend with voice and avatar controls
- `client/src/hooks/useWorkspaceData.ts` - Data fetching hooks
- `client/src/hooks/useVoice.ts` - Voice controls hook
- `client/src/hooks/useAvatar.ts` - Avatar controls hook
- `client/src/components/AvatarModal.tsx` - AI Avatar conversation modal
- `client/src/context/AuthContext.tsx` - Authentication context
- `vite.config.ts` - Vite configuration with proxy to backend

### API Endpoints
**Auth**
- `POST /api/auth/register` - Create new user/account
- `POST /api/auth/login` - Authenticate user
- `GET /api/auth/me` - Get current user

**Contacts**
- `GET /api/workspaces/:id/contacts` - Get workspace contacts
- `POST /api/workspaces/:id/contacts` - Create contact
- `PATCH /api/contacts/:id` - Update contact
- `DELETE /api/contacts/:id` - Delete contact
- `GET /api/workspaces/:id/contacts/search` - Search contacts

**Conversations**
- `GET /api/workspaces/:id/conversations` - Get conversations (with filtering)
- `POST /api/workspaces/:id/conversations` - Create conversation
- `PATCH /api/conversations/:id` - Update conversation
- `GET /api/conversations/:id/messages` - Get messages
- `POST /api/conversations/:id/messages` - Send message

**Tasks, Forms, Workflows**
- `GET/POST /api/workspaces/:id/tasks`
- `PATCH /api/tasks/:id`
- `GET/POST /api/workspaces/:id/forms`
- `GET/POST /api/workspaces/:id/workflows`

**Voice AI**
- `GET /api/voice/voices` - List available ElevenLabs voices
- `POST /api/voice/tts` - Text-to-speech
- `POST /api/voice/stt` - Speech-to-text

**Avatar AI (Tavus)** - Workspace-scoped for tenant isolation
- `GET /api/workspaces/:id/avatar/replicas` - List available avatar replicas
- `GET /api/workspaces/:id/avatar/personas` - List available personas
- `POST /api/workspaces/:id/avatar/conversations` - Start avatar conversation
- `GET /api/workspaces/:id/avatar/conversations` - List conversations
- `GET /api/workspaces/:id/avatar/conversations/:cid` - Get conversation details
- `POST /api/workspaces/:id/avatar/conversations/:cid/end` - End conversation

**Knowledge Base (RAG)** - AI-powered knowledge retrieval
- `GET /api/workspaces/:id/knowledge` - List knowledge sources
- `POST /api/workspaces/:id/knowledge` - Ingest new document (auto-chunks and embeds)
- `DELETE /api/workspaces/:id/knowledge/:sourceId` - Delete knowledge source
- `POST /api/workspaces/:id/knowledge/:sourceId/reindex` - Reindex source
- `POST /api/workspaces/:id/knowledge/search` - Semantic search over knowledge
- `POST /api/workspaces/:id/ai/generate` - Generate RAG-powered AI response

### Environment Variables
- `DATABASE_URL` - PostgreSQL connection string
- `JWT_SECRET` - Secret for JWT token signing
- `ELEVENLABS_API_KEY` - ElevenLabs API key for voice AI
- `TAVUS_API_KEY` - Tavus API key for AI avatar conversations
- `OPENAI_API_KEY` - OpenAI API key for RAG embeddings and response generation

### Security
- JWT authentication on all protected routes
- Tenant isolation via user_workspaces join table
- Workspace access verification on all data endpoints
- Whitelisted field updates to prevent data contamination
- Socket.io authentication with JWT

## Completed Work
1. Multi-tenant infrastructure with proper security
2. Frontend-backend integration (replaced mock data)
3. Unified inbox with real-time WebSocket updates
4. ElevenLabs voice integration (TTS/STT)
5. Tavus AI Avatar integration with workspace scoping
6. RAG pipeline with pgvector embeddings and OpenAI

## Remaining Work (PRD v3.1)
1. Communication channels (Twilio SMS/Voice, Email)
2. Form/workflow execution engine
3. Stripe billing integration
4. Production: Tailwind build, error tracking, caching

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
