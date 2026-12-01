---
inclusion: always
---

# CREWVALUE Coding Standards

## Backend (TypeScript Hono Worker & Python FastAPI)
- Separate routes/controllers, services/business logic, data access/repositories, and schemas.
- Validate all inputs at boundaries with explicit typed schemas (Zod / Pydantic); return structured error payloads (`400`, `401`, `403`, `404`, `409`, `422`, `500`) with correlation IDs and zero leaked secrets or raw DB errors.
- Enforce timeouts on all external HTTP/subprocess calls and use bounded exponential backoff for outbox retries.
- Preserve numeric precision in accounting; never round during intermediate aggregation.

## Frontend (Dashboard & Connector UI)
- Implement design tokens (Deep Forest `#15251F`, Evergreen `#315E4B`, Lime `#D9EF73`, Canvas `#F5F6F0`, Paper `#FFFFFF`, Space Grotesk + Inter) before page views.
- Use `lucide-react` exclusively for icons and Recharts for charts.
- Provide skeleton loaders, designed empty states with CTA, human-readable error states with working retry actions, and accessible focus/contrast across mobile (`<640px`), tablet (`640–1024px`), and desktop (`>1024px`).
- Never display null/missing usage as `0`; display `Unknown` or `Not available`.
