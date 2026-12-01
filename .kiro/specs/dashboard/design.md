# Design — Hosted CREWVALUE Public Dashboard

## Visual System
- Editorial engineering-finance interface with Deep Forest (`#15251F`) sidebar/primary surfaces, Evergreen (`#315E4B`) interactive emphasis, Lime (`#D9EF73`) accent highlights, and Warm Canvas (`#F5F6F0`) / Paper (`#FFFFFF`) content surfaces.
- Layout shell: `248px` desktop sidebar (drawer on mobile, collapsed rail on tablet), `68px` top header with mode badge (`Recorded session` + capture timestamp vs `Live`), `1440px` max content width.
- Components: shadcn/ui primitives + Tailwind CSS + `lucide-react` icons + Recharts visualizations.

## Data Flow
- Single typed API client (`dashboard/src/lib/api.ts`) targeting `VITE_API_BASE_URL` and consuming `GET /v1/demo/summary`.
- Client-side route views derive cleanly from the canonical summary payload without inventing extra unauthenticated endpoints.
