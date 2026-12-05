# SEEChat — Technical Documentation

## Tech Stack
- **Backend**: NestJS + TypeScript + Prisma + PostgreSQL (Neon)
- **Frontend**: React 18 + TypeScript + Vite + Tailwind CSS
- **Admin Panel**: React + Vite (separate app)
- **Realtime**: Socket.IO (NestJS gateway)
- **Voice/Video**: LiveKit (WebRTC)
- **Database**: PostgreSQL (Neon free tier) — SQLite for local dev
- **Hosting**: Backend on Railway, Frontend/Admin on Vercel, DB on Neon
- **Mobile**: Capacitor (Android APK via GitHub Actions)

## What is Stored (Persistent)
- Users (accounts, profiles, avatars, coins balance, gifts score)
- Rooms (title, settings, zones)
- Room accounts (rank, permissions, password hash)
- Room audit logs (join/leave, kicks, bans, etc.)
- Gifts catalog, gift logs, coin transactions
- File photos (profile gallery)
- Friendships, reports, bans

## What is NOT Stored (Ephemeral)
- Chat messages (broadcast only via Socket.IO, never saved to DB)
- Chat images (compressed in browser, sent as base64, broadcast only)
- Private messages (broadcast only between two users)
- Pinned messages (in-memory only, cleared on ClearChat)
- Mic queue state (in-memory on gateway)
- Timed mutes state (cleared on expiry)

## Session Flow
1. User logs in → JWT token issued (stored in localStorage)
2. Frontend connects Socket.IO with token → gateway validates → client registered
3. JoinRoom → gateway adds to room, broadcasts ParticipantJoined
4. Messages sent via SendMessage → broadcast RoomMessage (no DB save)
5. Disconnect → beforeunload emits LeaveRoom → gateway removes participant

## Deployment
- Backend: Railway (root: See/backend, Dockerfile)
- Frontend: Vercel (root: See/frontend/web-app)
- Admin: Vercel (root: See/frontend/admin-panel)
- DB: Neon PostgreSQL (DATABASE_URL)
- Env vars: JWT_SECRET, CORS_ORIGINS, LIVEKIT_*, DATABASE_URL
- APK: GitHub Actions (Node 24, Java 21, SDK 36)

## Key Features
- Real-time chat (ephemeral)
- Voice/video (LiveKit)
- Gift system (coins, gifts, animations)
- Mic queue with timed talk
- Timed mutes, kicks, bans
- Room management (accounts, ranks, permissions)
- Friends, reports, file profiles
- Admin panel (users, rooms, zones, gifts)
