# MartsPlaza Admin

The **MartsPlaza Admin Dashboard** for managing Buyers (Users), Merchants & Stores, Orders & Deliveries, Disputes & Returns, Finance & Payouts, Products & Reviews, Marts AI, and Team Permissions.

## Documentation
- **[Plain-English Admin Guide](./ADMIN_GUIDE.md)** — Non-technical walkthrough of every page, role, and workflow.
- **[Technical & Architecture Specification](./docs/SPECIFICATION.md)** — Full backend/frontend/infrastructure audit and API integration blueprint.

## Running Locally

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:3050/`.

### Invite-Only Authentication (Local Preview)
- Public sign-up is disabled; access is strictly by **Super Admin invitation**.
- **Seeded Super Admin:** `godson@martsplaza.com` / `Admin@2026!` (enter any 6 digits for local 2-step verification preview).
- From **Team & Activity Log**, the Super Admin can invite new admins with assigned roles (`Operations Lead`, `Support Agent`, `Trust & Safety`, `Finance Specialist`, `Read-Only Auditor`, or `Super Admin`). Each invited admin activates their account via **Accept Invitation** and is automatically restricted to the sections allowed for their role.

## Scripts
- `npm run dev` — Start local Vite dev server (`127.0.0.1:3050`)
- `npm run build` — Type-check (`tsc -b`) and create production build (`vite build`)
- `npm run preview` — Preview production build locally
