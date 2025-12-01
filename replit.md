# Lucidis Platform

## Overview
Lucidis is an AI-powered citizen relationship management platform built for government and education. It provides unified inbox communication, task management, form building, workflow automation, and AI-powered voice/avatar agents.

## Current State
- **Phase**: Infrastructure Complete - Moving to Frontend Integration
- **Backend**: Node.js/Express server with JWT authentication
- **Database**: PostgreSQL with Drizzle ORM
- **Frontend**: React prototype (currently using mock data)
- **Real-time**: Socket.io for live updates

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

### Key Files
- `server/index.ts` - Main backend server with API endpoints
- `server/db.ts` - Database connection
- `shared/schema.ts` - Drizzle database schema
- `index.tsx` - React frontend (prototype with mock data)
- `vite.config.ts` - Vite configuration with proxy to backend

### API Endpoints
- `POST /api/auth/register` - Create new user/account
- `POST /api/auth/login` - Authenticate user
- `GET /api/auth/me` - Get current user
- `GET /api/workspaces/:id/contacts` - Get workspace contacts
- `GET /api/workspaces/:id/conversations` - Get conversations
- `GET /api/conversations/:id/messages` - Get messages
- `POST /api/conversations/:id/messages` - Send message
- `GET /api/workspaces/:id/tasks` - Get tasks
- `GET /api/workspaces/:id/forms` - Get forms
- `GET /api/workspaces/:id/workflows` - Get workflows

### Environment Variables
- `DATABASE_URL` - PostgreSQL connection string
- `JWT_SECRET` - Secret for JWT token signing

## Remaining Work (PRD v3.1)
1. Connect frontend to real backend APIs (remove mock data)
2. Integrate ElevenLabs for voice/text AI
3. Integrate Tavus for AI Avatar modality
4. Build RAG pipeline with vector embeddings
5. Twilio integration for SMS/Voice
6. Stripe integration for billing
7. Email channel (SendGrid)
8. Workflow execution engine
9. Form submission handling
10. Production: Tailwind build, error tracking, caching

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
