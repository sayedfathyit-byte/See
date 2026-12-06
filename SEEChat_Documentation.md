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

## Identity and Room Access
- A registered profile is one persistent `User` record. Its password is stored as a bcrypt hash in `users.password_hash`.
- A visitor is also a `User` record, with a generated `guest_...` username and an unknown random password. That prefix is reserved for system-created visitors. Cleanup runs hourly and deletes visitors older than 24 hours only when they have no current room participation and no room account. A promoted visitor has a room account, so that record is not eligible for this cleanup.
- A room owner or global super admin gets owner privileges. Other people enter as `GUEST` unless the room has a persistent `RoomAccount` for them.
- A room rank and its permissions are stored per room in `room_accounts`. Current-room presence is a separate `room_participants` row and is deleted on leave/disconnect.
- Registered profiles use their profile password. Their `RoomAccount.password_hash` is cleared by rank changes and ignored by room login. A guest with a room rank needs a room-specific password because the guest has no known profile password.
- A locked room's password is a separate credential, stored as a bcrypt hash in the room record. It is checked only when a `GUEST` enters.
- Public `/auth/register` is disabled. Persistent profile accounts are created from the administrator panel; visitor sessions continue to use `/auth/guest`.

## Persistent Data
- User profiles, email, password hashes, roles, bans, avatars, bios, and wallet balances. The profile avatar index is persistent; a visitor's avatar is set from the device's saved choice when the visitor session is created.
- Rooms and their settings, including owner, room password hash, room restrictions, and radio configuration.
- Room ranks, permissions, machine locks, and guest room-account password hashes.
- Room audit logs for joins, leaves, rank changes, moderation actions, and their recorded IP/device details.
- Room bans, reports, votes, and ballots. A report stores its reason, identities, status, and optional reporter-written details. It stores a fixed placeholder instead of the reported chat text or surrounding messages.
- Profile-file visitors, posts, likes, comments, and photo metadata.
- Friend relationships, gift logs, coin transactions, and gift catalog entries.
- Profile images and administrative Lottie uploads are saved under `UPLOAD_DIR`; chat images are removed after about 30–40 minutes. The deployment must mount persistent storage at `UPLOAD_DIR` if profile images and Lottie files should survive restarts.
- JWT token, device ID, language, chat settings, recent emojis, ambient-volume preference, preferred entry avatar, and message composer color/size/bold/italic/underline preferences are kept in browser `localStorage`. These preferences use device-wide keys, so they remain when the user changes account/name in the same browser. Choosing a different avatar for a registered profile also saves it to that profile. Chat text is not stored there.

## Temporary Data and Message Policy
- Public chat messages and private messages are broadcast to connected sockets and held in the active page's memory only. Closing/reloading the page or losing its state removes them; disconnected users do not receive missed messages.
- A mobile browser or operating system may suspend the page and its socket in the background. The page now tries to reconnect and refresh participants when it becomes visible again; it cannot keep the browser chat reliably running in the background. Since messages are not saved, messages sent while disconnected cannot be replayed.
- Message send paths do not write `RoomMessage` or `PrivateMessage` rows. The message-history endpoint and unused save methods have been removed. The Prisma models remain for compatibility; any rows from older versions are not deleted by this code and are no longer returned by the app.
- Report submission no longer sends message text/context to the API. New reports store a fixed placeholder and no context. Reporter-written report details and resolution notes remain persistent; if someone pastes chat text into either note, that text is saved. Older report rows may still contain message/context text from a previous version; app APIs no longer read or return those fields, but this code does not erase the old database values.
- Chat images are temporarily written to disk and the cleanup job removes files older than 30 minutes every 10 minutes (typically within 30–40 minutes). The image URL itself is sent with the live message but is not stored by the message path.
- Typing indicators, Socket.IO connections, online state, private-message privacy, and mic-queue state are runtime data. Mic/hand fields may be reflected in the current participant row, which is removed when the last socket leaves/disconnects; the service clears all presence rows on startup to remove stale participants after a process crash.
- Room votes and ballots are database records and persist; they are not part of the temporary chat-message stream.

## Voice Permissions and Audio Output
- The microphone permission is requested on the user's first tap on the talk button. Android already declares `RECORD_AUDIO` and `MODIFY_AUDIO_SETTINGS`; Android and the browser remember an approved permission until the user revokes it in device/site settings. The backend now issues a LiveKit token only to a current room participant and enables publishing only while that participant has an unexpired mic grant and is not muted. Mic grant/revoke updates are also applied to the active LiveKit participant.
- Outgoing voice uses LiveKit's high-quality stereo music preset, disables noise suppression, retains automatic gain control and echo cancellation, and disables discontinuous transmission. This uses more bandwidth than a phone speech preset; it cannot raise the phone's hardware volume above the user's device setting.
- In the Android app, the native audio bridge routes active voice chat to the built-in speaker after the LiveKit connection and track publish, then restores the previous audio mode when voice chat ends or the room page closes.
- In a supported mobile browser, the in-room "مخرج الصوت" button opens the browser's audio-output picker. The chosen output ID is kept in device `localStorage` and applied to later remote audio tracks. Browsers without output selection use the system's current audio route.
- Remote audio elements use full media-element volume. The phone's hardware volume buttons still control the actual playback level. Browser audio routing remains subject to the browser and operating system; the native speaker routing applies to the Android app.

## Session Flow
1. Register/login → a JWT is stored in browser `localStorage` (token expiry is seven days).
2. The frontend connects Socket.IO with the token and device ID; the gateway validates the token.
3. `JoinRoom` creates/updates a temporary participant row and applies the persistent room rank.
4. Public/private messages are broadcast only; report metadata may be saved without the message content.
5. Leave/disconnect removes the participant row but preserves the room rank and audit trail.

## Deployment
- Backend: Railway (root: See/backend, Dockerfile)
- Frontend: Vercel (root: See/frontend/web-app)
- Admin: Vercel (root: See/frontend/admin-panel)
- DB: Neon PostgreSQL (DATABASE_URL)
- Env vars: JWT_SECRET, CORS_ORIGINS, LIVEKIT_*, DATABASE_URL
- `CORS_ORIGINS` is required in production and must list the web and admin origins. Creating an admin or replacing the old seeded password requires a unique `SEED_ADMIN_PASSWORD` of at least 12 characters; no shared default admin password is created.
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
