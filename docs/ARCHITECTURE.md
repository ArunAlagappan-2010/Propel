# Propel — Architecture & Flows (v3: cohort model)

> Put this at `docs/ARCHITECTURE.md`. Companion: `docs/DESIGN.md`.
> All diagrams are Mermaid and are the source of truth for structure, routes, flows and data.
> Anything marked **OPEN DECISION** must be confirmed with the owner before it is built.

## The product in one paragraph

Propel is a free platform where students (middle school, high school, some college) do real
research projects together. Students join a **cohort** of about 15 that starts on a fixed date.
Admins place them in **teams of 3–4** that stay together for the whole cycle (about 10 weeks).
Each team works through **small milestones**, meets in a **weekly check-in**, gets help from
**mentors** (older students and experts), and finishes by presenting at **Showcase Day**.
Every finished project becomes a **public project page** and part of the student's **verified
portfolio**, with a certificate. No points, no badges, no public feed, no private DMs.

## Contents
1. System architecture
2. Roles & permissions
3. Sitemap & navigation
4. Route guard
5. Sign-up, age & parental consent
6. Onboarding profile
7. Cohort lifecycle
8. Team building (admin picks from suggestions)
9. The weekly rhythm
10. Project workflow: milestones, tasks, research, review
11. Mentors: assignment, ask-a-mentor, office hours
12. Showcase Day, project page, portfolio, certificate
13. Bringing students back (reminders, digest, next step)
14. Communication & safety model
15. Data model
16. Folder structure
17. Build phases

---

## 1. System architecture

```mermaid
flowchart LR
    WEB["Browser + installable PWA - desktop and phone"]

    subgraph Vercel["Vercel - Next.js App Router"]
        MW["Middleware - session + role guard"]
        PUB["Public: landing, project pages, portfolios"]
        STU["Student app /app"]
        MEN["Mentor app /mentor"]
        ADM["Admin app /admin"]
        API["Server Actions + /api"]
        JOBS["Scheduled jobs - reminders, weekly digest, alerts"]
    end

    subgraph Supabase
        AUTH["Auth - email, Google, admin 2FA"]
        DB[("Postgres + RLS")]
        RT["Realtime - team chat, live updates"]
        ST["Storage - files, avatars, certificates"]
    end

    subgraph Services
        MEET["Video calls - Daily or LiveKit, or Google Meet links for v1"]
        MUX["Mux - skill lesson videos"]
        RS["Resend - email + digest"]
        PUSH["Web Push - PWA notifications"]
    end

    WEB --> MW --> PUB & STU & MEN & ADM
    STU & MEN & ADM --> API --> AUTH & DB & ST
    WEB <-->|websocket| RT
    WEB --> MEET
    WEB -->|playback| MUX
    JOBS --> DB
    JOBS --> RS & PUSH
```

**Principles**
- Every permission is enforced in Postgres RLS; the UI and middleware are convenience only.
- Third parties sit behind `callService`, `videoService`, `emailService`, `pushService` so they can be swapped.
- **OPEN DECISION:** built-in video (Daily/LiveKit) vs. generated Google Meet links for v1. Recommend Meet links first: cheaper and faster to ship.

---

## 2. Roles & permissions

Three roles. Admins can also sit inside teams as a temporary mentor until enough mentors join.

```mermaid
flowchart TD
    U["Logged-in user"] --> R{"role"}
    R -->|student| C{"parental consent needed and missing?"}
    C -->|yes| PC["/app - Home only"]
    C -->|no| S["/app"]
    R -->|mentor| M{"approved?"}
    M -->|yes| MP["/mentor"]
    M -->|no| MS["/mentor/status"]
    R -->|admin| A{"2FA done?"}
    A -->|yes| AP["/admin"]
    A -->|no| TF["/admin/2fa"]
```

| Capability | Student | Mentor | Admin |
|---|:-:|:-:|:-:|
| Fill onboarding profile, join a cohort | ✅ | — | — |
| See own team: chat, board, notes, sources, files | ✅ own team | ✅ assigned teams | ✅ all |
| Post weekly progress update | ✅ | — | — |
| Run / join weekly check-in | ✅ | ✅ | ✅ |
| Submit milestone for review | ✅ | — | — |
| Review milestones | — | ✅ assigned teams | ✅ |
| Ask a mentor | ✅ | — | — |
| Answer questions | — | ✅ | ✅ |
| Host office hours | — | ✅ | ✅ |
| Watch skill lessons | ✅ | ✅ | ✅ |
| Create skill lessons, idea bank entries | — | ✅ (draft) | ✅ (publish) |
| Present at Showcase Day | ✅ | — | — |
| Publish project page | ✅ team, after mentor approval | — | ✅ |
| Create cohorts, build teams, assign mentors | — | — | ✅ |
| Approve mentors | — | — | ✅ |
| See alerts (stuck teams, unanswered questions) | — | own teams | ✅ |

---

## 3. Sitemap & navigation

Student app: **6** items. Mentor app: **5**. Admin app: **7**.

```mermaid
flowchart TD
    subgraph PUBLIC["Public"]
        L["/ landing"]
        HOW["/innovation-tank"]
        PRJ["/projects/[slug] - public project pages"]
        PF["/u/[username] - public portfolio"]
        SH["/showcase/[cycle] - showcase archive"]
        AUTHP["/signup, /login, /reset-password, /consent/[token]"]
        MAP["/mentor/apply, /mentor/login"]
        ADL["/admin/login - not linked"]
    end

    subgraph STUDENT["Student /app"]
        S1["Home - next step, this week, team pulse"]
        S2["My team - Chat | Board | Milestones | Notes | Files | Check-ins"]
        S3["Mentors - Ask a question | Office hours"]
        S4["Learn - skill lessons, idea bank"]
        S5["Showcase - schedule, my slot, past showcases"]
        S6["Portfolio - my projects, certificates, share link"]
    end

    subgraph MENTOR["Mentor /mentor"]
        M1["Home - what needs you this week"]
        M2["My teams - open any assigned team space"]
        M3["Reviews - milestones waiting"]
        M4["Questions"]
        M5["Office hours - schedule + join"]
    end

    subgraph ADMIN["Admin /admin"]
        A1["Overview - cohorts, health, alerts"]
        A2["Cohorts - create, schedule, enrol"]
        A3["Team builder"]
        A4["Students - profiles, consent status"]
        A5["Mentors - applications, assignments"]
        A6["Content - skill lessons, idea bank"]
        A7["Showcases - schedule, run order, publish pages"]
    end
```

Top bar in every app: search, notifications, avatar menu (profile, settings, notification preferences, dark mode, log out).

---

## 4. Route guard

```mermaid
flowchart TD
    REQ["Request"] --> P{"Public route?"}
    P -->|yes| OK["Serve"]
    P -->|no| S{"Logged in?"}
    S -->|no| LG["Redirect to that app's login"]
    S -->|yes| W{"Route matches role?"}
    W -->|"no, /admin"| NF["404"]
    W -->|no| HOME["Redirect to own app"]
    W -->|yes| X{"Extra checks"}
    X -->|"student, age or consent missing"| CP["/app - Home only, asks for it there"]
    X -->|"student, onboarding incomplete"| ON["/app/onboarding"]
    X -->|"mentor not approved"| MS["/mentor/status"]
    X -->|"admin without 2FA"| TF["/admin/2fa"]
    X -->|passes| OK
```

---

## 5. Sign-up, age & parental consent

Age is **asked, not restricted**. Under-18s need verifiable parental consent before their data is used
(India DPDP Act + Rules 2025). **OPEN DECISION:** confirm the consent method with a lawyer before launch.

```mermaid
flowchart TD
    A["/signup - name, email, password"] --> K["Onboarding profile - Flow 6, answers kept in the student's browser"]
    K --> DOB["Home /app - date of birth"] --> B{"Age"}
    B -->|"18+"| D["Account active"]
    B -->|"under 18"| C["Ask for parent or guardian email"]
    C --> E["Email to parent: what Propel is, what data is collected, approve or decline"]
    E --> F{"Parent response"}
    F -->|approve| G["Record consent: who, when, method - account active"]
    F -->|decline| H["Delete the student's data, show a polite message"]
    F -->|"no answer in 7 days"| I["Reminder to parent, then delete after 14 days"]
    C --> J["Home /app - student sees status, can resend"]
    D & G --> S["Onboarding answers saved, student enrolled in the open cohort"]
```

The profile questions come before the date of birth, so their answers stay in a cookie in the
student's browser (`src/lib/onboarding/draft.ts`) and reach the database only once the account is
active. An under-18 who opens Propel on another device after approval answers them again.

---

## 6. Onboarding profile

Not a quiz: a short, friendly profile in 4 screens, saved as the student goes.
**OPEN DECISION:** confirm the exact questions with the owner. Proposed:

```mermaid
flowchart LR
    O1["1. About you: display name, school level, school name optional, country + time zone"] --> O2["2. Interests: pick subjects, write one thing you're curious about"]
    O2 --> O3["3. How you work: hours per week, weekly times you're free, preferred team role"]
    O3 --> O4["4. Your goal: what you want to leave with - a paper, an app, a portfolio piece, just exploring"]
    O4 --> O5["Done: 'You'll join the next cohort starting DATE' - added to the cohort waitlist"]
```

Everything here feeds the team builder (Flow 8). Students can edit their profile later.

---

## 7. Cohort lifecycle

```mermaid
stateDiagram-v2
    [*] --> draft: admin creates cohort
    draft --> enrolling: admin opens enrolment
    enrolling --> team_building: enrolment closes or reaches about 15
    team_building --> active: admin confirms teams - Week 1 starts
    active --> showcase: final week
    showcase --> completed: pages published, certificates issued
    completed --> [*]
```

Default cycle: **10 weeks** (week 1 kickoff and welcome call, weeks 2–9 milestones, week 10 Showcase Day).
Cohort size target: **12–20** students → 4–5 teams.

---

## 8. Team building (admin picks from suggestions)

```mermaid
flowchart TD
    A["Admin opens /admin/team-builder for a cohort"] --> B["System generates 3 team arrangements"]
    B --> C["Each option shows: teams, members, shared interests, overlapping free hours, mix of roles, school-level spread, a fit score per team"]
    C --> D{"Admin"}
    D -->|"pick an option"| E["Option loaded into editor"]
    D -->|"regenerate"| B
    E --> F["Admin drags students between teams, renames teams, sets team roles"]
    F --> G["Warnings shown live: no shared free time, age gap too wide, team under 3 or over 4"]
    G --> H["Admin confirms"]
    H --> I["Teams locked, mentor assigned - admin becomes interim mentor if none"]
    I --> J["Students notified + welcome call scheduled at best shared time"]
```

**Suggestion scoring (per team, 0–100):**
- Shared subject interests: 35%
- Overlapping weekly free hours: 30% (a team needs at least one shared 1-hour slot)
- School-level spread: 15% (keep middle schoolers and college students in separate teams; allow middle + early high school, high + college)
- Role coverage (researcher / writer / presenter / builder): 10%
- Time-zone closeness: 10%

Teams are permanent for the cycle. Admin can move a student only with a written reason (logged).

---

## 9. The weekly rhythm

```mermaid
flowchart LR
    MON["Mon: Home shows this week's milestone + your tasks"] --> MID["Midweek: team works - chat, board, notes, sources"]
    MID --> CHK["Check-in day: 15-30 min team call, mentor or admin joins"]
    CHK --> UPD["After the call: each member posts a 3-line progress update - did, next, stuck"]
    UPD --> SUN["Sun: weekly digest email to students and mentors"]
    SUN --> MON
```

```mermaid
sequenceDiagram
    participant J as Scheduled jobs
    participant S as Student
    participant M as Mentor or admin
    J->>S: Day before check-in: "Check-in with your team tomorrow at TIME"
    J->>S: 1 hour before: join link (respects quiet-hours setting if enabled)
    S->>M: Check-in call
    S->>S: Posts progress update
    J->>M: If a team misses check-in or 2+ members post "stuck": alert in mentor Home + admin Overview
```

---

## 10. Project workflow

```mermaid
flowchart TD
    A["Team picks a question - from the idea bank or their own"] --> B["Mentor approves the question"]
    B --> C["Milestones (default 5): 1 Question and plan, 2 Background sources, 3 Method, 4 Results, 5 Final piece + presentation"]
    C --> D["Each milestone breaks into tasks on the board: to do / doing / done, owner, due date"]
    D --> E["Work happens in Notes (shared doc), Sources (citations), Files"]
    E --> F["Team submits milestone"]
    F --> G{"Mentor review"}
    G -->|approve| H["Next milestone unlocks"]
    G -->|"request changes + comments"| D
    H --> I{"Last milestone?"}
    I -->|no| D
    I -->|yes| J["Ready for Showcase Day - Flow 12"]
```

```mermaid
stateDiagram-v2
    [*] --> locked
    locked --> open: previous approved
    open --> submitted: team submits
    submitted --> changes_requested: mentor
    changes_requested --> submitted: team resubmits
    submitted --> approved: mentor
    approved --> [*]
```

Team roles (shown on the team header and portfolio): **Lead researcher, Writer, Data/Builder, Presenter**.
Roles guide work; they do not restrict permissions.

---

## 11. Mentors

```mermaid
flowchart TD
    subgraph Join["Becoming a mentor"]
        J1["/mentor/apply: profile, level (college student, graduate, professional, senior high schooler), subjects, availability"] --> J2["Admin reviews + approves"]
        J2 --> J3["Admin assigns to 1 cohort or specific teams"]
    end
    subgraph Ladder["Older-to-younger mentoring"]
        L1["College students and professionals mentor high school teams"]
        L2["Experienced high schoolers (completed 1+ cycle) can mentor middle school teams"]
    end
    subgraph Help["Getting help"]
        Q1["Ask a mentor: student posts question with subject"] --> Q2["Goes to the team's mentor first, then all mentors in that subject after 12h"]
        Q2 --> Q3["Answer visible to the asker's team + saved to a searchable Q&A library"]
        Q2 -.->|"no answer in 24h"| Q4["Unanswered alert to admins"]
        O1["Office hours: mentor sets weekly drop-in slot"] --> O2["Any student in the cohort can join the group video call"]
    end
```

**Interim rule:** until a team has a mentor, an admin is added to the team as mentor with the same permissions.

---

## 12. Showcase Day, project page, portfolio, certificate

```mermaid
flowchart TD
    A["Week 9: admin schedules Showcase Day, sets run order (8-10 min per team + 5 min questions)"] --> B["Teams upload slides or demo + a 150-word abstract"]
    B --> C["Showcase Day: live group call - students, mentors, invited parents and guests"]
    C --> D["Mentor marks project complete"]
    D --> E["Project page drafted automatically: title, abstract, team + roles, mentor, sources, files, recording"]
    E --> F{"Team approves page + each under-18 student's parent consent covers publishing"}
    F -->|yes| G["Page published at /projects/slug"]
    F -->|no| H["Page stays private to team"]
    G --> I["Added to each member's portfolio /u/username"]
    D --> J["Certificate PDF generated: student, project, role, cohort dates, mentor signature, verification link"]
    J --> I
```

**Verified portfolio** shows only things Propel can confirm: completed projects, role, mentor review
summary, cohort dates, certificate links. Every certificate has a public verification URL.

---

## 13. Bringing students back (no gamification)

| Mechanism | Trigger | Channel |
|---|---|---|
| Home "next step" | Always: one most-important action (finish task, post update, join check-in, reply to teammate) | In app |
| Teammate replied / mentioned you | Event | Push + in app |
| Check-in reminder | Day before + 1 hour before | Push + email |
| Milestone reviewed | Event | Push + in app |
| Question answered | Event | Push + in app |
| Weekly digest | Sunday evening | Email |
| Never | "You haven't logged in", streaks, points, leaderboards | — |

**OPEN DECISION:** quiet hours (no push at night / school hours) were removed from scope. Recommend
keeping a user-level setting anyway; it's cheap and expected by parents.

---

## 14. Communication & safety model

Design choice: **no private one-to-one messages at all.** Every conversation happens in a place
at least 3 people can see (team chat, ask-a-mentor, office hours). This keeps adults and minors
out of private channels without needing a DM-monitoring system.

```mermaid
flowchart LR
    T["Team chat: team members + assigned mentor + admins"]
    Q["Ask a mentor: asker's team + mentors"]
    O["Office hours: group video, whole cohort invited"]
    X["Private DMs: not built"]
```

- Admins can read every team chat (shown to users in the team header: "Your mentor and Propel admins can see this chat").
- **OPEN DECISION:** report button, block, and content filter were removed from scope. Strongly recommended to add at least a report button before launch.
- Under-18 data: parental consent (Flow 5); public pages show display name only, never school, age or photo unless consent covers it.

---

## 15. Data model

```mermaid
erDiagram
    PROFILES ||--o| STUDENT_PROFILES : has
    PROFILES ||--o| MENTOR_PROFILES : has
    PROFILES ||--o| PARENTAL_CONSENTS : needs
    COHORTS ||--o{ ENROLMENTS : has
    PROFILES ||--o{ ENROLMENTS : joins
    COHORTS ||--o{ TEAMS : has
    COHORTS ||--o{ TEAM_SUGGESTIONS : generates
    TEAMS ||--o{ TEAM_MEMBERS : has
    TEAMS ||--o{ TEAM_MENTORS : has
    TEAMS ||--|| PROJECTS : works_on
    TEAMS ||--o{ CHAT_MESSAGES : has
    TEAMS ||--o{ CHECK_INS : holds
    CHECK_INS ||--o{ PROGRESS_UPDATES : collects
    PROJECTS ||--o{ MILESTONES : has
    MILESTONES ||--o{ TASKS : has
    MILESTONES ||--o{ REVIEWS : gets
    PROJECTS ||--o| NOTES : has
    PROJECTS ||--o{ SOURCES : has
    PROJECTS ||--o{ FILES : has
    PROJECTS ||--o| PROJECT_PAGES : publishes
    PROFILES ||--o{ CERTIFICATES : earns
    PROFILES ||--o{ QUESTIONS : asks
    QUESTIONS ||--o{ ANSWERS : has
    PROFILES ||--o{ OFFICE_HOURS : hosts
    COHORTS ||--o| SHOWCASES : ends_with
    SHOWCASES ||--o{ SHOWCASE_SLOTS : has
    IDEAS }o--|| PROFILES : "written by"
    LESSONS }o--|| PROFILES : "made by"
    PROFILES ||--o{ NOTIFICATIONS : receives
    PROFILES ||--o{ AUDIT_LOG : "acts (admin)"

    PROFILES {
        uuid id PK
        text username UK
        text display_name
        text role "student|mentor|admin"
        date date_of_birth
        text status "active|consent_pending|suspended"
    }
    STUDENT_PROFILES {
        uuid user_id PK
        text school_level "middle|high|college"
        text school_name
        text timezone
        text_array subjects
        text curiosity
        int hours_per_week
        jsonb free_slots
        text preferred_role
        text goal
        bool onboarding_done
    }
    MENTOR_PROFILES {
        uuid user_id PK
        text level "high_school|college|graduate|professional"
        text_array subjects
        text bio
        text status "pending|approved|rejected"
    }
    PARENTAL_CONSENTS {
        uuid student_id PK
        text parent_email
        text status "pending|approved|declined|expired"
        text method
        timestamptz decided_at
    }
    COHORTS {
        uuid id PK
        text name
        date starts_on
        int weeks
        text status "draft|enrolling|team_building|active|showcase|completed"
    }
    ENROLMENTS {
        uuid cohort_id FK
        uuid student_id FK
    }
    TEAM_SUGGESTIONS {
        uuid id PK
        uuid cohort_id FK
        jsonb arrangement
        int score
    }
    TEAMS {
        uuid id PK
        uuid cohort_id FK
        text name
        text checkin_day_time
    }
    TEAM_MEMBERS {
        uuid team_id FK
        uuid student_id FK
        text team_role "lead_researcher|writer|builder|presenter"
    }
    TEAM_MENTORS {
        uuid team_id FK
        uuid mentor_id FK
        bool is_interim_admin
    }
    PROJECTS {
        uuid id PK
        uuid team_id FK
        text question
        text summary
        text status "planning|active|complete"
    }
    MILESTONES {
        uuid id PK
        uuid project_id FK
        int position
        text title
        date due_on
        text status "locked|open|submitted|changes_requested|approved"
    }
    TASKS {
        uuid id PK
        uuid milestone_id FK
        uuid owner_id FK
        text title
        text column "todo|doing|done"
        date due_on
    }
    REVIEWS {
        uuid id PK
        uuid milestone_id FK
        uuid mentor_id FK
        text decision "approved|changes_requested"
        text comments
    }
    NOTES {
        uuid project_id PK
        jsonb content
    }
    SOURCES {
        uuid id PK
        uuid project_id FK
        text url
        text title
        text authors
        int year
        text citation_apa
    }
    FILES {
        uuid id PK
        uuid project_id FK
        text storage_path
    }
    CHAT_MESSAGES {
        uuid id PK
        uuid team_id FK
        uuid author_id FK
        text body
    }
    CHECK_INS {
        uuid id PK
        uuid team_id FK
        timestamptz scheduled_at
        text meeting_url
        text attendance
    }
    PROGRESS_UPDATES {
        uuid id PK
        uuid check_in_id FK
        uuid student_id FK
        text did
        text next
        text stuck
    }
    QUESTIONS {
        uuid id PK
        uuid student_id FK
        uuid team_id FK
        text subject
        text body
        text status "open|answered"
    }
    ANSWERS {
        uuid id PK
        uuid question_id FK
        uuid mentor_id FK
        text body
    }
    OFFICE_HOURS {
        uuid id PK
        uuid mentor_id FK
        uuid cohort_id FK
        timestamptz starts_at
        text meeting_url
    }
    LESSONS {
        uuid id PK
        text title
        text skill
        int milestone_position
        text mux_playback_id
        text status "draft|published"
    }
    IDEAS {
        uuid id PK
        text question
        text subject
        text level
    }
    SHOWCASES {
        uuid id PK
        uuid cohort_id FK
        timestamptz starts_at
        text meeting_url
        text recording_url
    }
    SHOWCASE_SLOTS {
        uuid showcase_id FK
        uuid team_id FK
        int position
        text abstract
        text slides_path
    }
    PROJECT_PAGES {
        uuid project_id PK
        text slug UK
        bool published
    }
    CERTIFICATES {
        uuid id PK
        uuid student_id FK
        uuid project_id FK
        text verify_code UK
        text pdf_path
    }
    NOTIFICATIONS {
        uuid id PK
        uuid user_id FK
        text type
        text link
        timestamptz read_at
    }
    AUDIT_LOG {
        uuid id PK
        uuid actor_id FK
        text action
        jsonb detail
    }
```

**Key RLS rules**

| Data | Read | Write |
|---|---|---|
| Team chat, notes, sources, files, board | team members, team mentors, admins | team members (mentors can comment) |
| Progress updates | team, team mentors, admins | the student who wrote it |
| Reviews | team, team mentors, admins | assigned mentor |
| Student profile, date of birth, parent email | the student, admins | the student (DOB locked after signup) |
| Parental consents | admins | system only |
| Team suggestions, cohorts | admins | admins |
| Project pages, portfolios, certificates | public once published | system + admins |
| Audit log | admins | system only, never edited |

---

## 16. Folder structure

```text
propel/
├── docs/              SPEC, ARCHITECTURE, DESIGN, PLAN, DECISIONS
├── supabase/          migrations/ (tables + RLS), seed.sql, tests/ (pgTAP)
├── src/
│   ├── middleware.ts
│   ├── app/
│   │   ├── (public)/  landing, innovation-tank, about, projects/[slug], u/[username], showcase/[cycle], consent/[token]
│   │   ├── (auth)/    signup, login, reset-password
│   │   ├── app/       home, onboarding, team/[tab], mentors, learn, showcase, portfolio
│   │   ├── mentor/    apply, login, status, (portal)/ home, teams, reviews, questions, office-hours
│   │   ├── admin/     login, 2fa, (portal)/ overview, cohorts, team-builder, students, mentors, content, showcases
│   │   └── api/       webhooks/, cron/ (reminders, digest, alerts), certificates/[code]
│   ├── components/    ui/ (primitives), layout/ (AppShell, Nav, TopBar), features/ (team, board, notes, builder, showcase, portfolio)
│   ├── lib/           supabase/, auth/, services/ (call, video, email, push), team-builder/ (scoring), validation/
│   └── styles/        tokens.css
├── emails/            digest, reminders, consent, certificate
├── tests/             unit/, e2e/ (one Playwright spec per flow)
└── .env.example
```

---

## 17. Build phases

```mermaid
flowchart TD
    P1["1. Foundation: Next.js, design tokens from DESIGN.md, Supabase, roles, audit log"]
    P2["2. Accounts: signup with age, parental consent flow, mentor apply + approval, admin 2FA, route guard"]
    P3["3. Onboarding profile + cohorts + enrolment"]
    P4["4. Team builder: scoring, 3 suggestions, drag-and-drop editor, confirm"]
    P5["5. Team space: chat, board, milestones, notes, sources, files"]
    P6["6. Weekly rhythm: check-ins, progress updates, reminders, alerts"]
    P7["7. Mentors: assignment, reviews, ask-a-mentor, office hours"]
    P8["8. Learn: skill lessons, idea bank"]
    P9["9. Showcase Day, project pages, portfolio, certificates"]
    P10["10. Home next-step, weekly digest, PWA + push, landing page, 3D scenes with fallbacks, accessibility + performance audit, deploy"]
    P1 --> P2 --> P3 --> P4 --> P5 --> P6 --> P7 --> P8 --> P9 --> P10
```

Each phase ends with: migrations + RLS tests passing, Playwright tests for that phase's flows,
a demo to the owner, docs updated. No next phase without approval.
