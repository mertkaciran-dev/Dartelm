# DARTELM

**Live:** https://dartelm.vercel.app

DARTELM is a social platform where makers share ideas, find teammates, build projects together and sell what they make. Built and maintained by [@mertkaciran-dev](https://github.com/mertkaciran-dev).

> **All rights reserved.** This code is shown for portfolio purposes only. It may not be copied, reused or redistributed without written permission. See [LICENSE](LICENSE).

## Features
- Ideas board with likes, comments and related ideas
- Discover: vertical full-screen video feed with likes, comments and saves
- Find a team, projects with members, tasks and a live team studio (code editor with preview)
- Communities, direct messages (realtime, image attachments, auto-translation)
- Marketplace for digital products, orders, reviews and refunds
- StudyBuddy AI tutor (Google Gemini): chat, quizzes, flashcards, study plans and an on-page helper
- Profiles with avatar and banner, followers, creator levels and verified badges
- Six languages: English, Turkish, Spanish, Russian, German and Chinese

## Tech stack
Next.js 14 (App Router) · React · Tailwind CSS · Supabase (Postgres, Auth, Storage, Realtime, RLS) · Google Gemini API · Vercel

## Project structure
- `app/` pages, layouts, server actions and API routes
- `components/` UI components
- `lib/` helpers, translations, Supabase clients and AI logic
- `supabase/` database schema and migrations (`schema.sql`, then `002` to `018` in order)

## Running locally
1. Create a Supabase project and run the SQL files in `supabase/` in order.
2. `cp .env.example .env.local` and fill in your Supabase URL and publishable key (and `GEMINI_API_KEY` for StudyBuddy).
3. `npm install && npm run dev`

---

# DARTELM (Türkçe)

Üreticilerin fikir paylaştığı, ekip bulduğu, birlikte proje geliştirdiği ve ürünlerini sattığı bir sosyal platform. Geliştiren: [@mertkaciran-dev](https://github.com/mertkaciran-dev). Canlı: https://dartelm.vercel.app

> **Tüm hakları saklıdır.** Kod yalnızca portföy amacıyla incelenebilir; yazılı izin olmadan kopyalanamaz, kullanılamaz veya dağıtılamaz. Ayrıntılar için [LICENSE](LICENSE).
