# Database Schema

Status: **Proposed (Phase 0)**. Tables are created incrementally by migrations as each phase starts; this document is the target design and is updated as migrations land.

## 1. Conventions

| Rule | Detail |
| --- | --- |
| Primary keys | `id uuid primary key default gen_random_uuid()`. Pure join tables use a composite key. `profiles.id` equals `auth.users.id`. |
| Ownership | Every workspace-owned row has `couple_id uuid not null references couples(id) on delete cascade`. |
| Creator | `created_by uuid references profiles(id) on delete set null default auth.uid()`. RLS checks `created_by = auth.uid()` on insert. Letters/gifts use `sender_id` / `recipient_id`. |
| Timestamps | `created_at timestamptz not null default now()`, `updated_at timestamptz not null default now()` maintained by a shared `set_updated_at()` trigger. |
| Time | All instants are `timestamptz` (stored UTC). Calendar-ish rows also store an IANA `timezone text`, validated by trigger against `pg_timezone_names`. Pure dates (birthdays, "happened on") are `date`. |
| Visibility | `visibility visibility_t not null default 'shared'` where content can be personal. `visibility_t = ('private','shared')`. |
| Text limits | `check (char_length(x) between 1 and N)` on user text (titles 120, bodies 10 000, notes 2 000). |
| URLs | `check (url ~ '^https://')`, length ≤ 2048. |
| Indexes | `(couple_id, created_at desc)` on every list-style table, plus the query-specific ones listed below. Every foreign key is indexed. |
| Schemas | Tables in `public` (exposed through the API, RLS on). Helper functions and internal tables (rate limits, job state) in `private` (not exposed). |
| Changes | Only through files in `supabase/migrations/`. Never edited in the dashboard. |

## 2. Security helpers (schema `private`)

All are `security definer`, `stable`, `set search_path = ''`, and owned by a non-API role.

| Function | Returns |
| --- | --- |
| `private.current_couple_id()` | The caller's active couple id (or null). |
| `private.is_member(couple uuid)` | `true` if `auth.uid()` is an active member of `couple`. |
| `private.partner_id()` | The other active member's user id. |
| `private.can_read_object(bucket text, name text)` | `security invoker`. Parses `<couple_id>/<feature>/<row_id>/…` and returns whether the caller can `select` the owning row (so storage access inherits the table's RLS, including time-locks). |
| `private.can_write_object(bucket text, name text)` | Same idea for uploads: caller must own the referenced row. |

### Standard RLS templates

```sql
-- Shared-or-own content (memories, updates, events, lists, ...)
select: private.is_member(couple_id) and (visibility = 'shared' or created_by = auth.uid())
insert: private.is_member(couple_id) and created_by = auth.uid()
update: private.is_member(couple_id) and (visibility = 'shared' or created_by = auth.uid())
delete: private.is_member(couple_id) and (visibility = 'shared' or created_by = auth.uid())
-- A trigger prevents anyone except the author from changing `visibility` or `created_by`.

-- Sender/recipient content (letters, gifts, bouquets, boxes)
select (metadata): private.is_member(couple_id) and auth.uid() in (sender_id, recipient_id)
insert:            private.is_member(couple_id) and sender_id = auth.uid() and recipient_id = private.partner_id()
update/delete:     sender_id = auth.uid()
```

Every policy targets the `authenticated` role only. `anon` has no access to any table. No `public` table is left without RLS. A CI check fails the build if one is.

## 3. Enumerated types

```sql
visibility_t        ('private','shared')
member_role_t       ('owner','member')
mood_weather_t      ('sun','part','rain','storm','rainbow','sleepy')
media_kind_t        ('image','video','audio')
memory_kind_t       ('moment','keepsake')            -- keepsake = Memory Museum item
letter_kind_t       ('letter','open_when','scheduled','appreciation','audio')
gift_kind_t         ('postcard','gift_box','scratch_card')
event_kind_t        ('general','date_night','together_time','anniversary','birthday','trip','ritual')
rsvp_t              ('pending','accepted','declined')
inspiration_status_t('saved','want_to_try','planned','in_progress','completed')
link_provider_t     ('instagram','pinterest','youtube','spotify','web')
location_kind_t     ('visited','want_to_visit','date_spot','travel')
mood_t              ('joyful','calm','grateful','tired','stressed','sad','excited','loved','meh')
reaction_t          ('heart','hug','laugh','wow','proud','sparkle')
theme_mode_t        ('light','dark','system')
notification_kind_t ('letter','letter_unlocked','event_invite','event_reminder','countdown',
                     'memory','list_item','gratitude','note')
-- notifications.status is text: 'pending','sending','sent','skipped','failed'
```

Open-when categories, list categories and question categories are `text` with check constraints (easier to extend than enums).

---

## 4. Tables by domain

### 4.1 Identity and workspace

```mermaid
erDiagram
  auth_users ||--|| profiles : "1:1"
  profiles ||--o{ couple_members : joins
  couples ||--|{ couple_members : "max 2 active"
  couples ||--o{ invitations : issues
  profiles ||--o{ user_devices : registers
  profiles ||--|| notification_preferences : has
```

**profiles**: `id` (= auth user), `display_name` (1–50), `avatar_path`, `timezone` (IANA, default `'UTC'`), `birthday date`, `avatar_look jsonb`, `pronouns` (1–24, trimmed), `mood mood_weather_t`, `mood_set_at`, `energy` (1–5) with `energy_set_at`, `activity` (`^[a-z_]{1,24}$`, the app's list), `status_text` (≤ 80) with `status_set_at`, `city` (1–80) with `city_lat` / `city_lng` (`numeric(4,1)`, both or neither, only with a city) for long-distance mode, timestamps.
RLS: read self + current partner; update self only. Row is created by a trigger on `auth.users` insert.
- `avatar_look` describes the drawn avatar: exactly the keys `skin, face, hair, hairColor, eyes, brows, mouth, facial, glasses, top, topColor, extra`, each a string from a fixed list. `private.is_valid_avatar_look()` enforces this in a check constraint, so a look can't hold anything else. `null` means the app picks a default look.
- `mood_set_at` is written only by a trigger when `mood` changes; clients can't set it. The app treats a mood from an earlier day (in the viewer's timezone) as unset.
- Check-ins go through `check_in(p_mood, p_energy, p_activity, p_text)` (security definer), which stamps all three `*_set_at` columns with the server clock, even when the mood is the same as before. The energy, activity and status columns aren't granted for direct update. Feeling `rain` or `storm` notifies the partner (`check_in` kind), at most once every six hours. The app hides the activity and line after six hours, and energy after the day ends.
- Clients can update `display_name, avatar_path, timezone, birthday, onboarded_at, avatar_look, pronouns, mood` on their own row.

**couples** (the workspace): `id`, `name`, `home_timezone` (used for "today" in shared features such as the daily question), `anniversary_date date`, `distance_mode bool` (long-distance mode, for both), `next_meet_on date`, `room_theme` (default `playful`; the app holds the list, the database only checks the name's shape), `created_by`, timestamps.
RLS: read/update if member. Insert only via `rpc('create_workspace')`.

**couple_members**: `id`, `couple_id`, `user_id`, `role member_role_t`, `joined_at`, `left_at`.
- `unique (couple_id, user_id)`
- partial unique `(user_id) where left_at is null`: a user belongs to at most one active workspace
- constraint trigger: rejects insert/update that would make > 2 active members (locks the `couples` row `for update` first)
- No direct insert/update grants. Changes only via RPCs.

**invitations**: `id`, `couple_id`, `created_by`, `token_hash bytea unique` (SHA-256 of a 128-bit random token; the plaintext is shown once and never stored), `expires_at` (default now() + 72h), `accepted_by`, `accepted_at`, `revoked_at`, `created_at`.
- partial unique `(couple_id) where accepted_at is null and revoked_at is null`: one live invite at a time
- Acceptance only via the `public.accept_invitation(token)` RPC (security definer, fixed `search_path`), in one transaction: rate-limit check → verify hash, not expired/revoked/accepted → lock couple → check member count < 2 → insert member → mark accepted. Failures come back as `{ "error": "invalid_or_expired" | "workspace_full" | "already_member" | "rate_limited" }` instead of raising, so the attempt record isn't rolled back. A database function does everything an Edge Function would here, with one less moving part and no secret key involved.
- Tokens are 22-character base64url strings (128 random bits), shown once and stored only as a SHA-256 hash.
- Failed attempts are rate-limited per user (`private.rate_limit_events`).

Devices that receive push are in `push_subscriptions` (§4.11).

### 4.2 Memories

```mermaid
erDiagram
  couples ||--o{ memories : owns
  couples ||--o{ memory_albums : owns
  memory_albums |o--o{ memories : groups
  memories ||--o{ memory_media : has
  memories ||--o{ memory_tag_links : tagged
  memory_tags ||--o{ memory_tag_links : ""
  memories ||--o{ memory_favourites : "per user"
  memories |o--o{ milestones : "optional link"
  couples ||--o{ scrapbook_pages : owns
```

**memory_albums**: `id`, `couple_id`, `created_by`, `title`, `description`, `cover_media_id`, timestamps.

**memories**: `id`, `couple_id`, `created_by`, `album_id` (set null), `kind memory_kind_t`, `title`, `caption`, `happened_on date`, `location_name`, `visibility`, `search tsvector generated` (title + caption + place, `simple` config), timestamps. Latitude/longitude and a category arrive with the map.
Indexes: `(couple_id, happened_on desc, created_at desc)`, GIN on `search`, an expression index on month and day for *On This Day* (`to_char` isn't immutable, `extract` is).
- Album, media, tag and milestone links use composite foreign keys `(id, couple_id)`, so nothing can point at another workspace's rows.
- Only the author can change `visibility`; nobody can change `created_by` or `couple_id` (trigger `private.guard_author_fields`). The partner can edit a shared memory but only the author can delete it.

**memory_media**: `id`, `memory_id` (cascade), `couple_id`, `created_by`, `kind media_kind_t` (`image`, `video`), `storage_path unique`, `thumb_path` (480px JPEG for photos), `width`, `height`, `duration_ms`, `byte_size`, `sort_order`, `created_at`. Readable iff the parent memory is readable. Only the memory's author adds or removes files, and both paths must sit in that memory's folder (check constraint).

**memory_tags**: `id`, `couple_id`, `name citext`, `unique (couple_id, name)`.
**memory_tag_links**: `(memory_id, tag_id)` PK.
**memory_favourites**: `(memory_id, user_id)` PK, `created_at`. Own rows only.

**milestones**: `id`, `couple_id`, `created_by`, `title`, `description`, `kind milestone_kind_t` (`first`, `anniversary`, `achievement`, `other`), `occurred_on date`, `memory_id`, timestamps. Feeds the Relationship Timeline. Both partners can edit and delete.

**scrapbook_pages** (Phase 5): `id`, `couple_id`, `created_by`, `title`, `year int` (for the Yearbook), `layout jsonb` (versioned, validated by a check function: element list with type, media ref, position, rotation, z-index), timestamps.

Computed (RPCs, no tables, `security invoker` so RLS still applies): `memory_of_the_day()` is deterministic per couple per day (in the workspace's home timezone) among shared memories older than 30 days. `on_this_day()` returns earlier years' memories from today's month and day. `random_memory()` picks any visible memory. `memory_years()` lists the years that have memories, for the filter. `year_in_review(year)` comes later.

### 4.3 Letters, gifts and surprises

The pattern for anything time-locked: **metadata row** (always visible to sender and recipient, so "a letter is waiting" can be shown) + **content row** in a separate table whose RLS hides it until unlock. Postgres RLS works per row, so splitting the content into its own table is what makes the lock real.

```mermaid
erDiagram
  letters ||--|| letter_contents : "body (time-locked)"
  digital_gifts ||--|| gift_contents : "payload (time-locked)"
  bouquets ||--o{ bouquet_flowers : arranges
  surprise_boxes ||--o{ surprise_items : "contains (time-locked)"
  time_capsules ||--o{ time_capsule_items : "contains (time-locked)"
  gratitude_rounds ||--o{ gratitude_entries : "max 1 per person"
```

**letters** (built in `20261209000003`): `id`, `couple_id`, `sender_id`, `recipient_id`, `kind letter_kind_t` (`letter`, `open_when`, `scheduled`, `appreciation`), `open_when` (`miss_me`, `sad`, `encouragement`, `celebrating`, `appreciation`, `cant_sleep`, `custom`), `title`, `unlock_at timestamptz` (only for `scheduled`), `envelope` (`classic`, `floral`, `starry`, `kraft`), `opened_at`, timestamps.
Checks: `sender_id <> recipient_id`; `(kind = 'open_when') = (open_when is not null)`; `scheduled` requires `unlock_at` and nothing else has one.
A trigger makes sure the recipient is the sender's partner, a scheduled letter unlocks in the future, nobody changes who it's from or to, and an opened letter can't be edited. Both partners see the envelope (RLS: sender or recipient); only the sender edits or deletes it.
Index: `(recipient_id, unlock_at)`.

**letter_contents**: `letter_id` PK/FK (cascade), `body`.
RLS select: sender always; recipient only when `unlock_at is null or unlock_at <= now()` (`private.can_read_letter`). Insert and update: the sender, while unopened. "Open when" letters have no time lock; they're opened by choice.

`opened_at` is stamped only by `rpc('mark_letter_opened')`, which re-checks the lock with the database clock and keeps the first opening time. A separate `letter_unlocks` table wasn't needed: one recipient, one opening.

**digital_gifts**: `id`, `couple_id`, `sender_id`, `recipient_id`, `kind gift_kind_t`, `title`, `teaser`, `reveal_at`, `opened_at`, timestamps.
**gift_contents**: `gift_id` PK, `payload jsonb` (validated per kind: postcard background/text/photo, gift-box items, scratch-card hidden message), media paths. Same lock policy as `letter_contents`.

**bouquets**: `id`, `couple_id`, `sender_id`, `recipient_id`, `title`, `note`, `wrap_style`, `reveal_at`, `opened_at`, timestamps.
**bouquet_flowers**: `id`, `bouquet_id`, `flower_key` (from the bundled original flower set), `colour_key`, `position jsonb {x,y,rotation,scale}`, `sort_order`. Readable iff the bouquet is.

**surprise_boxes**: `id`, `couple_id`, `sender_id`, `recipient_id`, `title`, `teaser`, `reveal_at not null`, `opened_at`, timestamps.
**surprise_items**: `id`, `box_id`, `couple_id`, `kind` (`note`, `photo`, `link`, `illustration`, `audio`), `body`, `media_path`, `url`, `sort_order`. Recipient can read only after `reveal_at`.

**time_capsules**: `id`, `couple_id`, `created_by`, `capsule_kind` (`capsule`, `predictions`), `title`, `description`, `unlock_at not null`, timestamps. Check `unlock_at > created_at`. *Future Predictions* are capsules of kind `predictions`.
**time_capsule_items**: `id`, `capsule_id`, `couple_id`, `created_by`, `kind` (`letter`, `photo`, `prediction`, `audio`, `note`), `body`, `media_path`, `created_at`.
RLS: select own items any time; everyone's items once `now() >= unlock_at`. Insert only while locked. No update after unlock.

**gratitude_rounds**: `id`, `couple_id`, `created_by`, `title`, `reveal_mode` (`both_submitted`, `scheduled`), `reveal_at`, timestamps.
**gratitude_entries**: `id`, `round_id`, `couple_id`, `author_id`, `body`, timestamps; `unique (round_id, author_id)`.
RLS: own entry always; partner's entry when (`both_submitted` and both entries exist) or (`scheduled` and `now() >= reveal_at`), via `private.gratitude_revealed`. `rpc('gratitude_progress')` tells the app how many have written without showing what. Entries can't be added, changed or deleted once revealed.

**jar_notes** (Jar of Little Things): `id`, `couple_id`, `created_by`, `body` (≤500), `drawn_at`, `created_at`. You write notes for your partner. RLS lets you read your own notes, and your partner's only once drawn. `rpc('draw_jar_note')` picks one of your partner's undrawn notes at random and stamps `drawn_at`; `rpc('jar_waiting')` counts what's left. You can take back a note until it's drawn.

Appreciation notes are `letters` with `kind = 'appreciation'`. Audio letters are `letters` with `kind = 'audio'` and an `audio_path`.

### 4.4 Calendar, countdowns and rituals

```mermaid
erDiagram
  calendar_events ||--o{ event_participants : "invite / RSVP"
  calendar_events ||--o{ event_reminders : "per user"
  calendar_events ||--o{ event_reflections : "after the event"
  calendar_events |o--o{ countdowns : "optional link"
  couples ||--o{ rituals : owns
```

**calendar_events**: `id`, `couple_id`, `created_by`, `kind event_kind_t`, `title`, `description`, `starts_at`, `ends_at`, `all_day bool`, `timezone` (the zone the times were picked in, validated against `pg_timezone_names`), `location_name`, `repeat repeat_t` (`none`, `daily`, `weekly`, `monthly`, `yearly`), `repeat_until date`, `cover_path`, `visibility`, timestamps.
Checks: `ends_at >= starts_at`, at most 366 days long. Index `(couple_id, starts_at)`.
Repeats are expanded in the client (`src/features/plans/time.ts`), keeping the same wall-clock time in the event's zone across daylight-saving changes; a monthly event on the 31st skips shorter months. A simple repeat enum replaced the planned RRULE subset: it covers rituals and date nights without a parser. Single-occurrence exceptions are a later addition.

**event_participants**: `(event_id, user_id)` PK, `couple_id`, `rsvp rsvp_t`, `responded_at`. Only the partner can be invited, private events can't have invitations, a new invitation always starts `pending`, only the invitee can answer, and `responded_at` is set by the server.
**event_reminders**: `id`, `event_id`, `user_id`, `minutes_before` (0–40320), `unique (event_id, user_id, minutes_before)`.
**event_reflections**: `id`, `event_id`, `couple_id`, `created_by`, `body`, timestamps. Allowed once the event has started (a trigger checks). Visible with the event; edited and deleted by their author.

**countdowns**: `id`, `couple_id`, `created_by`, `kind countdown_kind_t` (`next_meet`, `date`, `anniversary`, `birthday`, `holiday`, `custom`), `title`, `target_on date`, `event_id`, `is_pinned` (shown on Home), `repeats_yearly bool` (rolls forward; 29 February waits for the next leap year), timestamps.

**rituals**: `id`, `couple_id`, `created_by`, `title`, `description`, `recurrence_rule`, `timezone`, `reminder_time time`, `is_active`, timestamps. There are no completion counters or streaks.

### 4.5 Lists, reading and fandom

```mermaid
erDiagram
  shared_lists ||--o{ list_items : contains
  reading_lists ||--o{ reading_list_items : contains
  reading_list_items ||--o{ book_passages : "favourite passages"
  fandom_collections ||--o{ fandom_items : contains
```

**shared_lists**: `id`, `couple_id`, `created_by`, `title`, `category` (`bucket_list`, `movies`, `shows`, `restaurants`, `places`, `food`, `to_buy`, `activities`, `travel`, `goals`, `ideas`, `books`, `games`, `custom`), `icon_key`, `is_archived`, `sort_order`, timestamps. Default lists are created by `rpc('create_workspace')`.

**list_items**: `id`, `list_id`, `couple_id`, `created_by`, `title`, `notes` (context, not chat), `owner_id` (optional; must be one of the two members), `due_on`, `priority smallint check 0–3`, `photo_path`, `completed_at`, `completed_by` (stamped by the server), `sort_order`, timestamps. Index `(list_id, completed_at, sort_order)`.

**reading_lists**: `id`, `couple_id`, `created_by`, `title`, `owner_id` (null = shared list), `year`, `goal_count`, timestamps.
**reading_list_items**: `id`, `reading_list_id`, `couple_id`, `created_by`, `title`, `author_name`, `status` (`want_to_read`, `reading`, `finished`, `dnf`), `started_on`, `finished_on`, `notes`, timestamps.
**book_passages**: `id`, `item_id`, `couple_id`, `created_by`, `body` (user-entered, max 1 000 chars), `page_ref`, `created_at`.

**fandom_collections**: `id`, `couple_id`, `created_by`, `title`, `world_name`, `kind` (`world`, `watchlist`, `readlist`, `prompts`), `description`, `visibility`, timestamps.
**fandom_items**: `id`, `collection_id`, `couple_id`, `created_by`, `title`, `notes`, `url`, `status`, `sort_order`, timestamps.

### 4.6 Inspiration and soundtrack

**inspiration_collections**: `id`, `couple_id`, `created_by`, `title`, `description`, `cover_path`, timestamps.

**inspiration_items**: `id`, `couple_id`, `created_by`, `collection_id`, `url`, `provider link_provider_t`, `title`, `description`, `personal_note`, `category`, `tags text[]` (max 20), `status inspiration_status_t`, `preview_id`, `reference_photo_path`, `converted_event_id`, `converted_list_item_id`, timestamps.

**link_previews**: `id`, `couple_id`, `url_hash` (`unique (couple_id, url_hash)`), `url`, `provider`, `title`, `author_name`, `thumbnail_url`, `status` (`ok`, `unavailable`), `fetched_at`. Written only by the `link-preview` Edge Function. **Raw embed HTML is never stored or rendered.**

**soundtrack_items** (Our Soundtrack): `id`, `couple_id`, `created_by`, `url`, `provider`, `title`, `artist`, `memory_id`, `note`, `preview_id`, timestamps.

### 4.7 Daily updates and questions

```mermaid
erDiagram
  daily_updates ||--o{ update_reactions : "partner reacts"
  questions ||--o{ daily_question_assignments : "featured on a date"
  daily_question_assignments ||--o{ question_responses : "1 per person"
  questions ||--o{ question_favourites : "per user"
```

**daily_updates**: `id`, `couple_id`, `created_by`, `for_date date` (author's local date), `body`, `mood mood_t`, `highlight`, `achievement`, `interesting`, `looking_forward`, `photo_path`, `audio_path`, `visibility`, timestamps. `unique (created_by, for_date)`.
**update_reactions**: `(update_id, user_id, reaction)` PK, `created_at`. Only the non-author, only on shared updates.

**questions**: `id`, `couple_id` (null = built-in bank, read-only), `created_by`, `category` (`funny`, `romantic`, `childhood`, `memories`, `dreams`, `future`, `growth`, `reflection`, `random`, `books`, `fandom`), `body`, `is_active`, timestamps. Couples can add, edit and hide (via `question_overrides`) their own questions.

**daily_question_assignments**: `id`, `couple_id`, `question_id`, `for_date` (in `couples.home_timezone`), `is_featured bool`, `created_at`. Partial unique `(couple_id, for_date) where is_featured`. Created lazily by `rpc('todays_question')` or by the daily job.

**question_responses**: `id`, `assignment_id`, `couple_id`, `created_by`, `body`, timestamps; `unique (assignment_id, created_by)`.
RLS: own response always; partner's response only if the caller has also answered the same assignment.

**question_favourites**: `(question_id, user_id)` PK.

**couple_links** (built): `id`, `couple_id`, `created_by`, `kind` (`call`, `watch`, `listen`), `url` (`https://` only, ≤ 2048), `label` (≤ 40), timestamps; unique (`couple_id`, `kind`). Members read, add, change the link and delete; `couple_id`, `kind` and `created_by` can't be changed. pgTAP: `14_couple_links.test.sql`.

**date_votes**: `couple_id`, `user_id`, `idea_id` (`^[a-z0-9-]{1,48}$`; the ideas ship with the app), `yes`, timestamps. Primary key (couple, user, idea).
- RLS: you can only read, add, change or remove your own answers. Your partner's are never readable.
- `date_matches()` (security definer) returns only the ideas you both said yes to.
- A new match notifies you both, once per idea, even if someone flips their answer back and forth.

**daily_answers**: `couple_id`, `user_id`, `day` (the couple's home calendar), `question_id` (the questions ship with the app), `answer` (1–500), timestamps. Primary key (couple, user, day).
- A trigger only accepts today (one day either side, for travel). Only `answer` can be updated afterwards.
- RLS: you always see your own answers, and your partner's only for days you've answered too (`private.answered_on`). `partner_answered(day)` says whether they've answered without showing what they wrote.
- A new answer notifies the partner: "answer to see theirs", or "they answered too".

**growth_goals**: shared goals. `emoji`, `title` (1–60), `per_week` (1–7; 7 means daily), `archived_at`, `created_by`, timestamps. At most 20 active goals per couple. Both of you can edit or stop a goal.

**growth_checks**: (`goal_id`, `user_id`, `day`) ticks. Both of you can read all ticks; you can only add or remove your own, and only for today or the last three days.

**check_in_log**: one row per check-in (`couple_id`, `user_id`, `mood`, `energy`, `activity`, `created_at`), written only by `check_in()`. Both of you can read it; nobody can write to it directly. Rows older than 400 days are pruned nightly. It feeds "your week in weather".

**weekly_recap(p_week date)** (security definer) returns one JSON object of counts for the Monday-to-Sunday week on the couple's home calendar: memories, photos, a cover photo path, notes each, letters, questions you both answered, goals kept together, ticks each, new date matches (as idea ids), plans, list items done, workouts each, a mood per day for each of you, and each person's most common activity.
- Only counts and things you could already see. Private memories and plans count only for whoever made them. No answer text and no one-sided date votes.
- It raises `42501` for anyone not in a couple.

**private.send_weekly_recaps(p_now)** runs every hour (cron `weekly-recaps`). At 6pm on Sunday in each couple's home time zone it sends both partners a `weekly_recap` notification, at most once in two days.

**little_notes** (built; the rest of this section is still planned): `id`, `couple_id`, `sender_id`, `recipient_id` (your partner), `body` (1–200, trimmed), `deliver_at` (now, or up to 24 h ahead for a surprise), `read_at`, `reaction` (one of ❤️ 🥹 😂 🤗 🔥), `created_at`. An insert trigger checks both people are in the workspace and the delivery window, and caps notes at 100 per sender a day. RLS: the sender always sees their notes and can delete them; the recipient sees a note once `deliver_at` has passed, and can then mark it read, react (only those two columns are granted) or delete it. A `note` notification is scheduled for `deliver_at` and removed if the note is taken back. pgTAP: `12_little_notes.test.sql`.

### 4.8 Map

**saved_locations**: `id`, `couple_id`, `created_by`, `name`, `description`, `kind location_kind_t`, `category`, `latitude`, `longitude` (range checks), `address`, `is_visited`, `visited_on`, `memory_id`, `cover_path`, timestamps. Index `(couple_id, kind)`.

### 4.9 Experiences

**virtual_garden**: `id`, `couple_id unique`, `name`, timestamps.
**garden_items**: `id`, `garden_id`, `couple_id`, `plant_key` (bundled original asset), `unlocked_by` (e.g. `first_memory`, `ten_list_items_done`, `capsule_opened`), `unlocked_at`, `position jsonb`. Inserted only by triggers/RPCs when shared activities happen. Plants never wilt and there is no "progress lost".

**challenges**: `id`, `couple_id`, `created_by`, `kind` (`photo`, `reading`, `cooking`, `custom`), `title`, `description`, `starts_on`, `ends_on`, timestamps.
**challenge_participants**: `(challenge_id, user_id)` PK, `joined_at`, `completed_at`, `note`.

**decision_wheels**: `id`, `couple_id`, `created_by`, `title`, `options text[]` (2–24 entries), timestamps.

**date_ideas**: `id`, `couple_id` (null = built-in), `created_by`, `title`, `description`, `budget` (`free`, `low`, `medium`, `high`), `duration_minutes`, `setting` (`together`, `apart`, `either`), `interests text[]`, `theme_tags text[]` (drives the Themed Date Generator), timestamps.

### 4.10 Themes

```mermaid
erDiagram
  themes ||--o{ theme_assets : "bundled assets"
  couples ||--o{ theme_assets : "user uploads"
  themes ||--o{ theme_favourites : "per user"
  couples ||--|| workspace_theme_preferences : "shared look"
  profiles ||--|| personal_theme_preferences : "personal display"
```

**themes** (global catalogue): `id`, `slug unique` (e.g. `classic-scrapbook`), `name`, `description`, `version int`, `is_premium bool default false`, `is_bundled bool`, `min_app_version`, `tokens jsonb` (only for non-bundled/remote themes; bundled themes' tokens ship in the app), `preview_path`, timestamps. Read-only for clients; seeded by migrations.

**theme_assets**: `id`, `theme_id`, `couple_id`, `source` (`bundled`, `user_upload`), `kind` (`background`, `sticker`, `illustration`, `pattern`), `storage_path`, `uploaded_by`, `rights_confirmed_at`, `created_at`.
Check: bundled ⇒ `couple_id is null`; user_upload ⇒ `couple_id is not null and rights_confirmed_at is not null`. User uploads live in the couple's private storage folder. A theme can't point at another couple's asset (FK + check).

**theme_favourites**: `(user_id, theme_id)` PK.

**workspace_theme_preferences**: `couple_id` PK, `theme_id`, `mode theme_mode_t`, `variant` (e.g. house-colour variant), `custom_tokens jsonb` (custom theme only, validated: allowed keys, hex colours, contrast ≥ 4.5:1 checked client-side and re-checked in a DB function), `updated_by`, `updated_at`. Either member may update.

**personal_theme_preferences**: `user_id` PK, `override_theme_id` (null = follow workspace), `mode`, `text_scale`, `reduce_motion`, `haptics_enabled`, `updated_at`. Own row only.

### 4.11 Notifications

**push_subscriptions**: `id`, `user_id` (defaults to the caller), `platform` (`web` / `ios` / `android`), for web: `endpoint`, `p256dh`, `auth_secret`; for the phone apps: `expo_token`; `label`, `last_used_at`, `created_at`. Unique per user on `endpoint` and on `expo_token`.
Web endpoints must be on a known push service (`fcm.googleapis.com`, `updates.push.services.mozilla.com`, `web.push.apple.com`, `*.notify.windows.com`) and at most 2,000 characters, so the sender can never be pointed at an internal address. Expo tokens must look like `ExponentPushToken[…]`. RLS: own rows only. Subscriptions that the push service reports gone (404/410, `DeviceNotRegistered`) are deleted by the sender.

**notification_preferences**: `user_id` PK, `enabled`, `muted_kinds notification_kind_t[]`, `quiet_start time`, `quiet_end time`, `updated_at`. No row means everything on with no quiet hours. Own row only.

**notifications**: `id`, `user_id`, `couple_id`, `kind`, `title`, `body`, `route` (an in-app path, checked by regex), `source_id`, `scheduled_for`, `status`, `attempts`, `last_error`, `sent_at`, `read_at`, `created_at`.
`unique (user_id, kind, source_id, scheduled_for)` makes queuing idempotent. Rows are written only by triggers and the scheduler (security definer); people can read their own rows once `scheduled_for` has passed and can only change `read_at`. Titles and bodies say who did what ("Sam wrote you a letter") and never include private content.

What queues a notification:
- a new letter (to the recipient), and its unlock time for a sealed one; taking a letter back or changing its unlock time removes the pending row
- being invited to an event
- a new shared memory (private ones never notify)
- a list item given to your partner
- a gratitude entry: "your turn" for the other person, then "open" for both once both have written
- `private.schedule_notifications()`, run by the sender every minute: event reminders over the next two days (repeating events expanded in the event's own time zone) and each countdown's day at 09:00 in each person's time zone. Moving or deleting the event or countdown removes pending rows.

`claim_notifications(limit)` (service role only) takes due rows with `for update skip locked`, marks them `sending` and bumps `attempts`. Two `pg_cron` jobs: `send-notifications` every minute (posts to the Edge Function through `pg_net`, with the URL and a shared secret read from Vault) and `prune-notifications` daily (deletes rows older than 180 days).

### 4.12 Gym

One shared log for both partners. Either of you can add or edit anything; progress is worked out per person.

**profiles.weight_unit**: `kg` (default) or `lb`. Weights are always stored in kilograms and converted for display.

**gym_exercises**: `id`, `couple_id`, `created_by`, `name` (1–60, unique per workspace ignoring case and outer spaces), `kind` (`machine`, `free_weight`, `cable`, `bodyweight`, `cardio`), `muscle_group` (`chest`, `back`, `shoulders`, `arms`, `legs`, `glutes`, `core`, `full_body`, `cardio`, `other`), `setting_note` (≤ 200, e.g. "Seat 5, back pad 2"), `is_archived` (hidden from pickers, history kept), `rep_min` / `rep_max` (1–100, both or neither, low ≤ high; the progression coach's rep range, null = default for the type), timestamps.

**gym_workouts**: `id`, `couple_id`, `created_by`, `person_id` (who trained; must be a member of the workspace, checked by trigger), `performed_on`, `title` (≤ 60), `notes` (≤ 1000), timestamps.

**gym_sets**: `id`, `workout_id` + `couple_id` (composite FK to the workout), `exercise_id` + `couple_id` (composite FK to the exercise), `position`, `weight_kg numeric(6,2)` (0–1000), `reps` (0–1000), `duration_seconds` (0–86400), `distance_m` (0–1,000,000). Deleting a workout or an exercise deletes its sets.

**gym_routines**: `id`, `couple_id`, `created_by`, `name` (1–60), timestamps. A named list of exercises to start a workout from.

**gym_routine_exercises**: `id`, `routine_id` + `couple_id` (composite FK to the routine), `exercise_id` + `couple_id` (composite FK to the exercise), `position` (0–100), `target_sets` (1–10); unique (`routine_id`, `exercise_id`). Deleting a routine or an exercise deletes its rows. Starting a routine creates a workout titled with its name and `target_sets` empty sets per exercise; nothing links the workout back, so deleting a routine keeps its workouts.

RLS for both: members of the workspace read, add, edit and delete; a routine's `created_by` must be you. pgTAP: `11_gym_routines.test.sql`.

Views, both `security_invoker` so the caller's row level security applies:
- **gym_set_history**: each set with its workout's `person_id` and `performed_on`, for progress charts and "last time" hints.
- **gym_exercise_bests**: per exercise and person, the best weight, most reps, longest distance, last session and number of sessions.

RLS: members of the workspace can read, add, edit and delete all three tables; `created_by` must be the caller on insert and can't be changed afterwards.

### 4.13 Internal (schema `private`, not exposed)

- `private.allowed_signup_emails (email citext primary key, added_at)`: the addresses allowed to create accounts when invite-only sign-up is on. Checked by the Auth "before user created" hook, which is currently switched off, so sign-up is open (SECURITY.md T22).
- `private.recovery_codes (user_id pk → auth.users, code_hash, created_at, failed_attempts, locked_until)`: one recovery code per user, bcrypt-hashed. Also counts failed attempts for the lockout (SECURITY.md T29).
- `private.rate_limit_events (user_id, action, created_at)`: sliding-window limiter for invitations, link previews and exports.
- `private.job_runs (job, started_at, finished_at, status, detail)`: scheduled job audit.

---

## 5. Storage

| Bucket | Public? | Max size | Allowed types |
| --- | --- | --- | --- |
| `avatars` | no | 5 MB | image/jpeg, image/png, image/webp |
| `media` | no | 50 MB* | image/jpeg, image/png, image/webp, video/mp4, video/quicktime (audio types are added with voice memories) |
| `theme-uploads` | no | 10 MB | image/png, image/webp, image/jpeg |

\* The Supabase Free plan caps uploads at 50 MB per file. Videos are limited in length in the app (proposed: 60 s) and compressed before upload.

Paths: `<couple_id>/<feature>/<row_id>/<uuid>.<ext>` (avatars: `<couple_id>/<user_id>/<uuid>.<ext>`).

Policies on `storage.objects`:
- **select**: `private.can_read_object(bucket_id, name)`. Readable only if the caller can read the owning row, so private updates stay private and locked letters' audio stays locked.
- **insert**: `private.can_write_object(bucket_id, name)`. Caller is a member of the path's couple and owns the referenced row.
- **update**: none. Files are immutable; replace = upload new + delete old.
- **delete**: owner of the referenced row.

Media is served via `createSignedUrl` with a 1-hour expiry, cached in memory on the device.

## 6. Key RPCs

| Function | Purpose |
| --- | --- |
| `create_workspace(name, home_timezone)` | Creates couple, owner membership, default lists, garden, theme preference. |
| `create_invitation()` | Revokes any live invite, returns a new one-time token (plaintext returned once). |
| `accept_invitation(token)` | Called directly by the app; rate-limited, transactional join with 2-member enforcement. |
| `create_recovery_code(current_password)` | Signed in. Checks the password, stores a new code's hash and returns the code once. Errors come back as `{error}` so failed attempts are counted. |
| `recovery_code_created_at()` | Signed in. When the current code was made, or null. |
| `reset_password_with_recovery_code(email, code, new_password)` | Signed out. Sets the new password, ends every session, returns a fresh code. Same `invalid` answer for unknown emails and wrong codes. |
| `leave_workspace()` | Marks membership `left_at`; content retention per SECURITY.md §7. |
| `mark_letter_opened(id)` / `open_gift(id)` / `open_box(id)` | Re-check locks, record opening. |
| `todays_question()` | Returns (and lazily assigns) today's featured question. |
| `memory_of_the_day()`, `on_this_day()`, `random_memory()`, `year_in_review(year)` | Read-only aggregates. |
| `apply_workspace_theme(theme_id, mode, variant, custom_tokens)` | Validates and saves the shared theme. |

## 7. Migration plan

Migrations are added per phase. Each one is reversible in spirit (a follow-up migration rather than editing history once pushed).

| # | Migration | Phase |
| --- | --- | --- |
| 0001 | extensions (`pgcrypto`, `citext`, `pg_cron`, `pg_net`), enums, `set_updated_at()`, `private` schema | 1 |
| 0002 | profiles, couples, couple_members, invitations, helpers, workspace RPCs, sign-up allowlist + auth hook | 1 |
| 0003 | themes catalogue, workspace/personal theme preferences, theme_favourites | 1 |
| 0004 | storage buckets + policies, `can_read_object` / `can_write_object` | 1–2 |
| 20261207000001 | `avatar_look`, `pronouns`, `mood`, `mood_set_at` on profiles; `mood_weather_t`; look validation; mood timestamp trigger | M1.5 |
| 20261208000001 | Bright green and bright red added to the allowed hair colours | M1.5 |
| 20261209000001 | memories, albums, media, tags, favourites, milestones; `media` bucket with `can_read_object` / `can_write_object`; daily-pick RPCs | M2 |
| 0006 | daily_updates, update_reactions | 2 |
| 20261209000002 | shared_lists (with default lists), list_items, calendar_events, event_participants, event_reminders, event_reflections, countdowns; storage cases for list photos and event covers | M2 |
| 20261209000003 | letters, letter_contents, gratitude_rounds, gratitude_entries, jar_notes; `mark_letter_opened`, `gratitude_progress`, `draw_jar_note`, `jar_waiting` | M3 |
| 0009 | digital_gifts, gift_contents, bouquets | 3 |
| 0010 | questions, assignments, responses, favourites + seed bank | 3 |
| 0011 | surprise boxes | 3 |
| 20261209000004 | inspiration_collections, inspiration_items, link_previews; storage cases for idea photos and preview thumbnails | M4 |
| 20261210000001 | five more bundled themes in the catalogue | M6 |
| 20261210000002 | push_subscriptions, notification_preferences, notifications; queuing triggers, `schedule_notifications`, `claim_notifications`; `pg_cron` jobs | M5 |
| 20261211000001 | `profiles.weight_unit`; gym_exercises, gym_workouts, gym_sets; `gym_set_history` and `gym_exercise_bests` views | Gym |
| 20261218000001 | `gym_exercises.rep_min` / `rep_max` | Gym |
| 20261218000002 | gym_routines, gym_routine_exercises | Gym |
| 20261218000003 | Re-revokes execute on `private.before_user_created` from PUBLIC, anon and authenticated (the dashboard reset it) | Auth |
| 20261218000004 | little_notes; `note` notification kind | Little notes |
| 20261218000005 | `profiles.city` / `city_lat` / `city_lng`; `couples.distance_mode` / `next_meet_on` | Long distance |
| 20261219000001 | couple_links | Our places |
| 20261219000002 | `couples.room_theme` | Room themes |
| 20261219000003 | check-in columns on `profiles`, `check_in()`, `check_in` notification kind | How are you doing? |
| 20261219000004 | `date_votes`, `date_matches()`, `date_match` notification kind | Date deck |
| 20261219000005 | `daily_answers`, `growth_goals`, `growth_checks`, `partner_answered()`, `daily_question` notification kind | Grow together |
| 20261219000006 | `check_in_log`, `weekly_recap()`, `private.send_weekly_recaps()`, `weekly_recap` notification kind, two cron jobs | Weekly recap |
| 0014+ | map, capsules, garden, challenges, rituals, reading, fandom, soundtrack, scrapbook, theme_assets | 4–6 |
