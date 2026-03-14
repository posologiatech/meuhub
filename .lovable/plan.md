

## Blog Module with Automated PubMed-Powered Posts

### Overview

Create a blog module where an admin configures topics (assuntos) with scheduled times, and daily an automated Edge Function queries PubMed for the latest 24h publications on each topic, then uses AI to write a ~2000-word post in Portuguese.

### Database Schema

**Table `blog_topics`** — Topics configured by admin:
- `id` (uuid, PK)
- `name` (text) — e.g. "Farmacologia Clínica"
- `pubmed_query` (text) — PubMed search query
- `schedule_time` (time) — e.g. "08:00" — when to generate the post
- `is_active` (boolean, default true)
- `language` (text, default 'pt-BR')
- `created_at`, `updated_at`

**Table `blog_posts`** — Generated posts:
- `id` (uuid, PK)
- `topic_id` (uuid, FK → blog_topics)
- `title` (text)
- `content` (text) — markdown ~2000 words
- `summary` (text) — short excerpt
- `cover_image_url` (text, nullable)
- `pubmed_articles` (jsonb) — references used
- `status` (text: 'draft', 'published', default 'published')
- `published_at` (timestamptz)
- `created_at`

RLS: Public SELECT on published posts; admin full CRUD.

### Edge Functions

**`generate-blog-post/index.ts`**:
1. Receives `topic_id` (or called by cron for all due topics)
2. Queries PubMed E-Utilities API (`esearch` + `efetch`) for articles from last 24h matching `pubmed_query`
3. Extracts titles, abstracts, authors, DOIs
4. Calls AI (existing provider logic from `ai-assistant` or Lovable AI) with a prompt to write a ~2000-word blog post in Portuguese summarizing the findings
5. Inserts the post into `blog_posts` with status 'published'

**Scheduled execution** via `pg_cron` + `pg_net`:
- A cron job runs every hour, the Edge Function checks which topics have `schedule_time` matching the current hour and haven't been generated today, then generates posts for those topics.

### Admin Panel — New "Blog" Tab

- **Topics management**: CRUD for blog topics (name, PubMed query, schedule time, active toggle)
- **Posts list**: View all generated posts, edit/unpublish, manually trigger generation
- **Manual generate button**: Trigger post generation on-demand for a topic

### Public Blog Page

- New route `/blog` — lists posts with title, summary, date, topic
- Route `/blog/:id` — full post view with markdown rendering
- Add "Blog" link to the main header/navigation

### Technical Details

- **PubMed API**: Free, no API key required. Uses `esearch.fcgi` with `reldate=1` (last 24h) and `efetch.fcgi` for abstracts.
- **AI Provider**: Reuses existing ai-assistant provider selection logic (admin-configured keys with Lovable AI fallback).
- **Cron**: Single hourly job via `pg_cron`; the Edge Function filters topics by `schedule_time` matching current hour.
- **Markdown rendering**: Use `react-markdown` + `remark-gfm` for post display.

### Implementation Steps

1. Create `blog_topics` and `blog_posts` tables with RLS policies
2. Create `generate-blog-post` Edge Function (PubMed query + AI writing)
3. Set up `pg_cron` hourly job to trigger the Edge Function
4. Add "Blog" tab to Admin panel with topic CRUD and post management
5. Create public `/blog` and `/blog/:id` pages with markdown rendering
6. Add Blog link to site navigation

