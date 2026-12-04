# GoPOS App

Aplikasi **Point of Sale (POS)** multi-platform (Web & Android POS Terminal) untuk operasional kasir, manajemen shift, kasbon, pengeluaran, dan cetak struk thermal (PCL / Telpo / Bluetooth).

---

## Arsitektur & Tech Stack

| Layer | Teknologi | Direktori |
| :--- | :--- | :--- |
| **Frontend (Web)** | Next.js 16 (Turbopack), React 19, TypeScript, Tailwind CSS v4, Zustand, TanStack React Query | [`frontend/`](./frontend) |
| **Mobile / POS Android** | Capacitor 8, Kotlin Native Plugin (`PrinterPlugin.kt`), Gradle Wrapper | [`frontend/android/`](./frontend/android) |
| **Backend (API)** | Go 1.25, Gin, GORM, PostgreSQL / Supabase, JWT, Swagger | [`backend/`](./backend) |
| **Auth & Cloud DB** | Supabase (Auth + PostgreSQL Pooler) | `frontend/.env`, `backend/.env` |
| **Agent Governance** | Pedoman, Rules, Skills, Contracts, Flows, & Knowledge Base AI Agent | [`.agents/`](./.agents) |

---

## Dokumentasi & Panduan Build

- **Pedoman AI Agent (Single Source of Truth)**: [`.agents/README.md`](./.agents/README.md) · [`.agents/AGENTS.md`](./.agents/AGENTS.md) · [`GEMINI.md`](./GEMINI.md)
- **Panduan Build Frontend (Next.js)**: [`.agents/guides/frontend-build-guide.md`](./.agents/guides/frontend-build-guide.md)
- **Panduan Build Backend (Go + Gin)**: [`.agents/guides/backend-build-guide.md`](./.agents/guides/backend-build-guide.md)
- **Panduan Build Android APK (Capacitor)**: [`.agents/guides/android-build-guide.md`](./.agents/guides/android-build-guide.md)
- **Studi Kasus Printer Telpo**: [`.agents/case-studies/001-telpo-printer-reverse-engineering.md`](./.agents/case-studies/001-telpo-printer-reverse-engineering.md)

---

## Struktur Direktori Utama

```text
gopos-app/
├── .agents/                  # Pusat pedoman, rules, skills, contracts, guides, & knowledge base AI Agent
├── backend/                  # REST API Golang (Gin + GORM + PostgreSQL/Supabase)
├── frontend/                 # Aplikasi Web Next.js + Project Native Android (Capacitor)
├── GEMINI.md                 # Aturan cepat & pointer pedoman untuk Gemini/Antigravity Agent
└── README.md                 # Ringkasan proyek ini
```
