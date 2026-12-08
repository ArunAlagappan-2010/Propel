-- Sample data for Propel.
--
-- Three cohorts that show every stage of the program:
--   * Spring 2026  (completed)  Team Juniper and Team Lumen. Finished projects,
--                               published project pages, certificates and a
--                               past Showcase Day. Fills the public pages.
--   * Autumn 2026  (active)     Team Kestrel and Team Basalt, in week 6.
--                               Milestones, tasks, notes, sources, chat,
--                               check-ins, questions and office hours.
--   * Spring 2027  (enrolling)  Three students on the waitlist. Anyone who
--                               finishes setup joins this cohort.
--   * Autumn 2025  (completed)  Team Cedar and Team Orbit, an older cohort.
-- Eight more teams (see "More projects") cover every project state: waiting
-- for review, changes requested, just started, ahead, and finished with a
-- public or private page.
-- Plus skill lessons and an idea bank.
--
-- Every sample person has an @example.com address and no password, so nobody
-- can sign in as them. Ids come from fixed keys, and every insert skips rows
-- that already exist, so running this twice changes nothing.
--
-- Supabase runs this file after the migrations on `supabase db reset`
-- (config.jsonc → db.seed). To take the samples out again, run
-- remove-sample-data.sql.

begin;

-- Fixed id for a sample row, from a readable key.
create or replace function pg_temp.sid(k text) returns uuid
language sql immutable as $$ select md5('propel-sample:' || k)::uuid $$;

-- A sample account. The on_auth_user_created trigger makes the profile; this
-- marks it active and gives it a username so portfolio pages work.
create or replace function pg_temp.sample_user(k text, full_name text, born date, is_mentor boolean default false)
returns uuid language plpgsql as $$
declare
  v_id uuid := pg_temp.sid('user:' || k);
begin
  insert into auth.users (
    id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    v_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
    k || '@example.com', '', now(),
    '{"provider": "email", "providers": ["email"], "propel_sample": true}'::jsonb,
    jsonb_build_object('display_name', full_name, 'date_of_birth', born)
      || case when is_mentor then '{"role": "mentor"}'::jsonb else '{}'::jsonb end,
    now(), now(), '', '', '', ''
  )
  on conflict (id) do nothing;

  update public.profiles
  set status = 'active', username = k
  where id = v_id and (status <> 'active' or username is distinct from k);

  return v_id;
end;
$$;

-- =============================================================================
-- People
-- =============================================================================

select pg_temp.sample_user('meera-iyer', 'Meera Iyer', null, true);
select pg_temp.sample_user('daniel-okafor', 'Daniel Okafor', null, true);
select pg_temp.sample_user('sofia-marin', 'Sofia Marín', null, true);

select pg_temp.sample_user(k, n, b::date) from (values
  -- Autumn 2026, Team Kestrel
  ('kabir-mehta',   'Kabir Mehta',   '2012-05-14'),
  ('ananya-rao',    'Ananya Rao',    '2010-09-02'),
  ('zara-hussain',  'Zara Hussain',  '2012-01-23'),
  -- Autumn 2026, Team Basalt
  ('leo-fernandes', 'Leo Fernandes', '2009-11-30'),
  ('ishaan-kapoor', 'Ishaan Kapoor', '2010-03-18'),
  ('maya-thompson', 'Maya Thompson', '2009-07-07'),
  ('rohan-das',     'Rohan Das',     '2011-12-12'),
  -- Spring 2026, Team Juniper
  ('aisha-khan',    'Aisha Khan',    '2009-02-25'),
  ('nikhil-bose',   'Nikhil Bose',   '2009-08-09'),
  ('emma-clarke',   'Emma Clarke',   '2010-04-04'),
  ('tara-pillai',   'Tara Pillai',   '2010-10-16'),
  -- Spring 2026, Team Lumen
  ('arjun-nair',    'Arjun Nair',    '2008-06-21'),
  ('priya-shah',    'Priya Shah',    '2009-01-11'),
  ('omar-siddiqui', 'Omar Siddiqui', '2009-05-03'),
  ('hannah-lee',    'Hannah Lee',    '2008-12-28'),
  -- Spring 2027 waitlist
  ('diya-menon',    'Diya Menon',    '2012-08-19'),
  ('sam-patel',     'Sam Patel',     '2011-03-08'),
  ('noor-ahmed',    'Noor Ahmed',    '2010-11-27')
) as s(k, n, b);

insert into public.mentor_profiles (user_id, level, subjects, bio, status) values
  (pg_temp.sid('user:meera-iyer'), 'professional', '{Biology,"Environmental science"}',
   'Field ecologist. I study pollinators and how they cope with heat.', 'approved'),
  (pg_temp.sid('user:daniel-okafor'), 'graduate', '{Physics,"Environmental science"}',
   'PhD student in building physics. Ask me about heat, sensors and messy data.', 'approved'),
  (pg_temp.sid('user:sofia-marin'), 'college', '{"Computer science",Mathematics}',
   'Computer science student. I like turning sensor data into something you can read.', 'approved')
on conflict (user_id) do nothing;

insert into public.student_profiles (
  user_id, school_level, school_name, timezone, subjects, curiosity,
  hours_per_week, free_slots, preferred_role, goal, onboarding_done
)
select pg_temp.sid('user:' || k), lvl::public.school_level, school, tz, subj::text[], cur,
       hrs, slots::jsonb, pref::public.team_role, goal, true
from (values
  ('kabir-mehta',   'middle', 'Greenfield Public School', 'Asia/Kolkata', '{Biology,Writing}',
   'Why some flowers get far more bees than others.', 6, '["Mon-Morning","Sat-Afternoon"]', 'writer', 'paper'),
  ('ananya-rao',    'high', 'Greenfield Public School', 'Asia/Kolkata', '{"Computer science",Physics}',
   'Whether a phone can hear things people miss.', 8, '["Mon-Morning","Wed-Evening"]', 'builder', 'app'),
  ('zara-hussain',  'middle', 'Al Noor International School', 'Asia/Dubai', '{Biology,Psychology}',
   'How animals tell each other something is wrong.', 5, '["Mon-Morning","Sun-Afternoon"]', 'presenter', 'portfolio'),
  ('leo-fernandes', 'high', 'St. Xavier''s High School', 'Asia/Kolkata', '{Physics,"Environmental science"}',
   'Why the top floor of my school is always the hottest.', 8, '["Thu-Evening","Sat-Morning"]', 'lead_researcher', 'paper'),
  ('ishaan-kapoor', 'high', 'St. Xavier''s High School', 'Asia/Kolkata', '{Physics,"Computer science"}',
   'Cheap sensors and how wrong they can be.', 7, '["Thu-Evening","Tue-Evening"]', 'builder', 'app'),
  ('maya-thompson', 'high', 'Hillcrest Academy', 'Europe/London', '{"Environmental science",Writing}',
   'Plants on buildings, and whether they do anything.', 6, '["Thu-Evening","Sun-Morning"]', 'writer', 'portfolio'),
  ('rohan-das',     'middle', 'Sunbeam School', 'Asia/Dhaka', '{"Environmental science"}',
   'How cities could stay cooler in summer.', 4, '["Thu-Evening","Fri-Afternoon"]', 'presenter', 'exploring'),
  ('aisha-khan',    'high', 'Beaconhouse School', 'Asia/Karachi', '{"Environmental science","Computer science"}',
   'What we breathe on the way to school.', 8, '["Sat-Afternoon"]', 'lead_researcher', 'paper'),
  ('nikhil-bose',   'high', 'Delhi Public School', 'Asia/Kolkata', '{"Computer science",Mathematics}',
   'Making maps from data.', 6, '["Sat-Afternoon","Sun-Afternoon"]', 'builder', 'app'),
  ('emma-clarke',   'high', 'Hillcrest Academy', 'Europe/London', '{Writing,"Environmental science"}',
   'Explaining science so my grandparents get it.', 5, '["Sat-Afternoon"]', 'writer', 'portfolio'),
  ('tara-pillai',   'high', 'Delhi Public School', 'Asia/Kolkata', '{Biology,Psychology}',
   'Why some people notice pollution and others don''t.', 5, '["Sat-Afternoon","Wed-Evening"]', 'presenter', 'exploring'),
  ('arjun-nair',    'college', 'Christ University', 'Asia/Kolkata', '{Physics,Chemistry}',
   'Measuring things with home-made instruments.', 10, '["Wed-Evening"]', 'lead_researcher', 'paper'),
  ('priya-shah',    'high', 'Podar International School', 'Asia/Kolkata', '{Physics,"Computer science"}',
   'What a phone camera can measure.', 8, '["Wed-Evening","Sat-Morning"]', 'builder', 'app'),
  ('omar-siddiqui', 'high', 'Beaconhouse School', 'Asia/Karachi', '{Chemistry,Writing}',
   'How much sugar is really in "no added sugar".', 6, '["Wed-Evening"]', 'writer', 'paper'),
  ('hannah-lee',    'high', 'Lincoln High School', 'America/New_York', '{Chemistry,Biology}',
   'Food labels and how they are tested.', 5, '["Wed-Morning","Sun-Evening"]', 'presenter', 'portfolio'),
  ('diya-menon',    'middle', 'Greenfield Public School', 'Asia/Kolkata', '{Biology,Chemistry}',
   'Why cut apples go brown and how to stop it.', 5, '["Sat-Morning"]', 'lead_researcher', 'exploring'),
  ('sam-patel',     'high', 'Lincoln High School', 'America/New_York', '{Economics,Mathematics}',
   'Whether paying by phone makes people spend more.', 6, '["Tue-Evening","Sat-Morning"]', 'writer', 'paper'),
  ('noor-ahmed',    'high', 'Al Noor International School', 'Asia/Dubai', '{Psychology,"Computer science"}',
   'Whether music helps you remember things.', 7, '["Sat-Morning","Sun-Evening"]', 'builder', 'app')
) as s(k, lvl, school, tz, subj, cur, hrs, slots, pref, goal)
on conflict (user_id) do nothing;

-- =============================================================================
-- Cohorts, enrolments, teams
-- =============================================================================

insert into public.cohorts (id, name, starts_on, weeks, status) values
  (pg_temp.sid('cohort:spring-2026'), 'Spring 2026', '2026-03-02', 10, 'completed'),
  (pg_temp.sid('cohort:autumn-2026'), 'Autumn 2026', '2026-11-02', 10, 'active'),
  (pg_temp.sid('cohort:spring-2027'), 'Spring 2027', '2027-02-01', 10, 'enrolling')
on conflict (id) do nothing;

insert into public.enrolments (cohort_id, student_id)
select pg_temp.sid('cohort:' || c), pg_temp.sid('user:' || k)
from (values
  ('autumn-2026', 'kabir-mehta'), ('autumn-2026', 'ananya-rao'), ('autumn-2026', 'zara-hussain'),
  ('autumn-2026', 'leo-fernandes'), ('autumn-2026', 'ishaan-kapoor'),
  ('autumn-2026', 'maya-thompson'), ('autumn-2026', 'rohan-das'),
  ('spring-2026', 'aisha-khan'), ('spring-2026', 'nikhil-bose'),
  ('spring-2026', 'emma-clarke'), ('spring-2026', 'tara-pillai'),
  ('spring-2026', 'arjun-nair'), ('spring-2026', 'priya-shah'),
  ('spring-2026', 'omar-siddiqui'), ('spring-2026', 'hannah-lee'),
  ('spring-2027', 'diya-menon'), ('spring-2027', 'sam-patel'), ('spring-2027', 'noor-ahmed')
) as e(c, k)
on conflict do nothing;

insert into public.teams (id, cohort_id, name, checkin_day_time) values
  (pg_temp.sid('team:kestrel'), pg_temp.sid('cohort:autumn-2026'), 'Team Kestrel', 'Mondays, 10 am'),
  (pg_temp.sid('team:basalt'),  pg_temp.sid('cohort:autumn-2026'), 'Team Basalt',  'Thursdays, 6 pm'),
  (pg_temp.sid('team:juniper'), pg_temp.sid('cohort:spring-2026'), 'Team Juniper', 'Saturdays, 3 pm'),
  (pg_temp.sid('team:lumen'),   pg_temp.sid('cohort:spring-2026'), 'Team Lumen',   'Wednesdays, 6 pm')
on conflict (id) do nothing;

-- Team Kestrel keeps its lead researcher seat open for a real account.
insert into public.team_members (team_id, student_id, team_role)
select pg_temp.sid('team:' || t), pg_temp.sid('user:' || k), r::public.team_role
from (values
  ('kestrel', 'kabir-mehta', 'writer'), ('kestrel', 'ananya-rao', 'builder'),
  ('kestrel', 'zara-hussain', 'presenter'),
  ('basalt', 'leo-fernandes', 'lead_researcher'), ('basalt', 'ishaan-kapoor', 'builder'),
  ('basalt', 'maya-thompson', 'writer'), ('basalt', 'rohan-das', 'presenter'),
  ('juniper', 'aisha-khan', 'lead_researcher'), ('juniper', 'nikhil-bose', 'builder'),
  ('juniper', 'emma-clarke', 'writer'), ('juniper', 'tara-pillai', 'presenter'),
  ('lumen', 'arjun-nair', 'lead_researcher'), ('lumen', 'priya-shah', 'builder'),
  ('lumen', 'omar-siddiqui', 'writer'), ('lumen', 'hannah-lee', 'presenter')
) as m(t, k, r)
on conflict do nothing;

insert into public.team_mentors (team_id, mentor_id) values
  (pg_temp.sid('team:kestrel'), pg_temp.sid('user:meera-iyer')),
  (pg_temp.sid('team:basalt'),  pg_temp.sid('user:daniel-okafor')),
  (pg_temp.sid('team:juniper'), pg_temp.sid('user:sofia-marin')),
  (pg_temp.sid('team:juniper'), pg_temp.sid('user:meera-iyer')),  -- co-mentor, so Meera has a past project too
  (pg_temp.sid('team:lumen'),   pg_temp.sid('user:daniel-okafor'))
on conflict do nothing;

-- =============================================================================
-- Projects and milestones
-- =============================================================================

insert into public.projects (id, team_id, question, summary, status) values
  (pg_temp.sid('project:kestrel'), pg_temp.sid('team:kestrel'),
   'Can a phone''s microphone tell a calm beehive from a stressed one?',
   'We are recording hives at the school garden and at a local beekeeper''s yard, then checking whether the hum changes in a way a simple program can spot.',
   'active'),
  (pg_temp.sid('project:basalt'), pg_temp.sid('team:basalt'),
   'How much cooler is a room under a green roof?',
   'Two identical garden sheds, one with a sedum roof, with temperature loggers inside both for four weeks.',
   'active'),
  (pg_temp.sid('project:juniper'), pg_temp.sid('team:juniper'),
   'Is the air worse at bus stops next to busy junctions?',
   'We carried a low-cost PM2.5 sensor to 12 bus stops at rush hour for three weeks. Stops within 50 m of a major junction averaged about twice the fine-particle level of stops on quiet streets.',
   'complete'),
  (pg_temp.sid('project:lumen'), pg_temp.sid('team:lumen'),
   'Can a cardboard spectrometer and a phone camera measure the sugar in fruit juice?',
   'We built a spectrometer from cardboard and a piece of DVD, photographed light through sugar solutions of known strength, and used them to estimate five shop-bought juices. Four of the five estimates landed within 2 g per 100 ml of the label.',
   'complete')
on conflict (id) do nothing;

-- Same five stops and due dates that create_team_project() gives a new team.
insert into public.milestones (id, project_id, position, title, due_on, status)
select pg_temp.sid('milestone:' || p || ':' || i), pg_temp.sid('project:' || p), i,
       (array['Question', 'Sources', 'Method', 'Results', 'Showcase'])[i],
       start + (round(70 * i / 5.0))::int,
       (case
          when p in ('juniper', 'lumen') then 'approved'
          when p = 'kestrel' then (array['approved', 'approved', 'open', 'locked', 'locked'])[i]
          else (array['approved', 'submitted', 'locked', 'locked', 'locked'])[i]
        end)::public.milestone_status
from (values ('kestrel', date '2026-11-02'), ('basalt', date '2026-11-02'),
             ('juniper', date '2026-03-02'), ('lumen', date '2026-03-02')) as p(p, start),
     generate_series(1, 5) as i
on conflict (id) do nothing;

insert into public.reviews (id, milestone_id, mentor_id, decision, comments, created_at)
select pg_temp.sid('review:' || key), pg_temp.sid('milestone:' || ms), pg_temp.sid('user:' || mentor),
       d::public.review_decision, body, at::timestamptz
from (values
  ('kestrel-1', 'kestrel:1', 'meera-iyer', 'approved',
   'Sharp question. Pin down "stressed" as something you can observe, like the five minutes after the lid comes off, and you''re set.',
   '2026-11-15 11:20+00'),
  ('kestrel-2a', 'kestrel:2', 'meera-iyer', 'changes_requested',
   'Good start, but three of these are blog posts. Find at least two sources that recorded hive sound and say what they measured.',
   '2026-11-27 09:05+00'),
  ('kestrel-2b', 'kestrel:2', 'meera-iyer', 'approved',
   'Much better. The Seeley book is a strong anchor. Approved.',
   '2026-11-29 14:40+00'),
  ('basalt-1', 'basalt:1', 'daniel-okafor', 'approved',
   'Clear and testable. Say which month you''ll measure in, because sun angle matters.',
   '2026-11-14 16:00+00'),
  ('juniper-5', 'juniper:5', 'sofia-marin', 'approved',
   'Great Showcase run-through. The map slide does the talking.',
   '2026-05-07 12:00+00'),
  ('lumen-5', 'lumen:5', 'daniel-okafor', 'approved',
   'Clear demo, honest about the one juice you got wrong. Well done.',
   '2026-05-06 15:30+00')
) as r(key, ms, mentor, d, body, at)
on conflict (id) do nothing;

insert into public.tasks (id, milestone_id, owner_id, title, "column", due_on)
select pg_temp.sid('task:' || key), pg_temp.sid('milestone:' || ms),
       case when owner is null then null else pg_temp.sid('user:' || owner) end,
       title, col::public.task_column, due::date
from (values
  ('k1', 'kestrel:1', 'zara-hussain', 'Collect five possible questions from everyone', 'done', '2026-11-09'),
  ('k2', 'kestrel:1', 'kabir-mehta',  'Write the question and why it matters', 'done', '2026-11-14'),
  ('k3', 'kestrel:2', 'ananya-rao',   'Find two studies that recorded hive sound', 'done', '2026-11-24'),
  ('k4', 'kestrel:2', 'kabir-mehta',  'Put every source in APA format', 'done', '2026-11-28'),
  ('k5', 'kestrel:3', 'kabir-mehta',  'Ask the beekeeper for two visit dates', 'done', '2026-12-05'),
  ('k6', 'kestrel:3', 'ananya-rao',   'Test two phones side by side at the school garden', 'doing', '2026-12-09'),
  ('k7', 'kestrel:3', null,           'Write the recording plan: where, when, how long', 'doing', '2026-12-10'),
  ('k8', 'kestrel:3', 'zara-hussain', 'Make a labelling sheet for every recording', 'doing', '2026-12-10'),
  ('k9', 'kestrel:3', null,           'Pick the sound features to compare (loudness, main pitch)', 'todo', '2026-12-12'),
  ('k10','kestrel:3', 'kabir-mehta',  'Draft the method section in notes', 'todo', '2026-12-13'),
  ('b1', 'basalt:2',  'maya-thompson','Summarise three green-roof studies', 'done', '2026-11-26'),
  ('b2', 'basalt:2',  'ishaan-kapoor','Order two temperature loggers', 'done', '2026-11-27'),
  ('b3', 'basalt:3',  'leo-fernandes','Find two sheds that face the same way', 'todo', '2026-12-08')
) as t(key, ms, owner, title, col, due)
on conflict (id) do nothing;

insert into public.notes (project_id, content) values
  (pg_temp.sid('project:kestrel'), jsonb_build_object('text',
$notes$Question
Can a phone's microphone tell a calm beehive from a stressed one?

What we mean by calm and stressed
- Calm: nobody has opened or touched the hive for at least an hour.
- Stressed: the five minutes right after the lid comes off for an inspection.

Recording plan (draft)
- Two hives: school garden, and Mr. Joseph's yard.
- Visits on 12 Dec and 19 Dec, both at 9 am, so temperature is similar.
- Phone in a sock, 30 cm from the entrance, 5 minutes calm, then 5 minutes after opening.
- Write down temperature, wind and anything unusual on the labelling sheet.

Things to decide
- Cut the first minute of every recording? (bumping the phone)
- Which features: overall loudness, the main pitch, or both?$notes$)),
  (pg_temp.sid('project:basalt'), '{"text": "Two sheds, same direction, same paint. Loggers every 10 minutes. Compare the hottest hour of each day."}'::jsonb),
  (pg_temp.sid('project:juniper'), '{"text": "Final write-up is on our project page."}'::jsonb),
  (pg_temp.sid('project:lumen'), '{"text": "Final write-up is on our project page."}'::jsonb)
on conflict (project_id) do nothing;

insert into public.sources (id, project_id, url, title, authors, year, citation_apa)
select pg_temp.sid('source:' || key), pg_temp.sid('project:' || p), url, title, authors, yr, apa
from (values
  ('k1', 'kestrel', null, 'Honeybee Democracy', 'Seeley, T. D.', 2010,
   'Seeley, T. D. (2010). Honeybee democracy. Princeton University Press.'),
  ('k2', 'kestrel', 'https://en.wikipedia.org/wiki/Western_honey_bee', 'Western honey bee', 'Wikipedia contributors', 2026,
   'Wikipedia contributors. (2026). Western honey bee. In Wikipedia. https://en.wikipedia.org/wiki/Western_honey_bee'),
  ('k3', 'kestrel', 'https://manual.audacityteam.org/man/spectrogram_view.html', 'Spectrogram view', 'Audacity Team', 2026,
   'Audacity Team. (2026). Spectrogram view. In Audacity manual. https://manual.audacityteam.org/man/spectrogram_view.html'),
  ('k4', 'kestrel', 'https://librosa.org/doc/latest/index.html', 'librosa documentation', 'librosa development team', 2026,
   'librosa development team. (2026). librosa documentation. https://librosa.org/doc/latest/index.html'),
  ('j1', 'juniper', 'https://www.who.int/publications/i/item/9789240034228', 'WHO global air quality guidelines', 'World Health Organization', 2021,
   'World Health Organization. (2021). WHO global air quality guidelines: Particulate matter (PM2.5 and PM10), ozone, nitrogen dioxide, sulfur dioxide and carbon monoxide. https://www.who.int/publications/i/item/9789240034228'),
  ('j2', 'juniper', 'https://www.epa.gov/pm-pollution/particulate-matter-pm-basics', 'Particulate matter (PM) basics', 'U.S. Environmental Protection Agency', 2026,
   'U.S. Environmental Protection Agency. (2026). Particulate matter (PM) basics. https://www.epa.gov/pm-pollution/particulate-matter-pm-basics'),
  ('l1', 'lumen', 'https://publiclab.org/wiki/spectrometry', 'Spectrometry', 'Public Lab', 2026,
   'Public Lab. (2026). Spectrometry. https://publiclab.org/wiki/spectrometry'),
  ('l2', 'lumen', 'https://en.wikipedia.org/wiki/Beer%E2%80%93Lambert_law', 'Beer–Lambert law', 'Wikipedia contributors', 2026,
   'Wikipedia contributors. (2026). Beer–Lambert law. In Wikipedia. https://en.wikipedia.org/wiki/Beer%E2%80%93Lambert_law')
) as s(key, p, url, title, authors, yr, apa)
on conflict (id) do nothing;

-- =============================================================================
-- Team life: chat, check-ins, progress updates, questions
-- =============================================================================

insert into public.chat_messages (id, team_id, author_id, body, created_at)
select pg_temp.sid('chat:' || key), pg_temp.sid('team:' || t), pg_temp.sid('user:' || a), body, at::timestamptz
from (values
  ('k1', 'kestrel', 'meera-iyer',
   'Welcome to Method week. Before anyone records, write down what "calm" and "stressed" mean so everyone labels the same way.',
   '2026-12-05 10:12+00'),
  ('k2', 'kestrel', 'zara-hussain',
   'Put a first try in the notes. Calm = nobody has touched the hive for an hour. Stressed = the five minutes after the lid comes off.',
   '2026-12-05 11:30+00'),
  ('k3', 'kestrel', 'kabir-mehta', 'Mr. Joseph said yes to 12 Dec and 19 Dec, both at 9 am.', '2026-12-06 06:02+00'),
  ('k4', 'kestrel', 'meera-iyer', 'Nice. Same time of day both visits is right. Warmer air makes the hum louder too.', '2026-12-06 08:45+00'),
  ('k5', 'kestrel', 'ananya-rao', 'Phone test done. The old phone clips when a bee lands on it. Trying a sock over the mic.', '2026-12-07 13:15+00'),
  ('k6', 'kestrel', 'ananya-rao', 'Sock works. Uploading the test clips tonight.', '2026-12-08 05:40+00'),
  ('b1', 'basalt', 'leo-fernandes', 'Loggers arrived! Setting them up this weekend.', '2026-12-04 12:00+00'),
  ('b2', 'basalt', 'daniel-okafor', 'Log every 10 minutes and keep them out of direct sun inside the shed.', '2026-12-04 15:20+00'),
  ('j1', 'juniper', 'aisha-khan', 'We did it. Thank you all, and thank you Sofia!', '2026-05-09 11:10+00'),
  ('l1', 'lumen', 'priya-shah', 'Recording is up. Proud of this one.', '2026-05-09 12:30+00')
) as c(key, t, a, body, at)
on conflict (id) do nothing;

-- Kestrel meets Mondays at 10 am India time (04:30 UTC); Basalt Thursdays at
-- 6 pm India time (12:30 UTC).
insert into public.check_ins (id, team_id, scheduled_at)
select pg_temp.sid('checkin:' || t || ':' || d), pg_temp.sid('team:' || t), (d || ' ' || hm || '+00')::timestamptz
from (values
  ('kestrel', '2026-11-09', '04:30'), ('kestrel', '2026-11-16', '04:30'), ('kestrel', '2026-11-23', '04:30'),
  ('kestrel', '2026-11-30', '04:30'), ('kestrel', '2026-12-07', '04:30'), ('kestrel', '2026-12-14', '04:30'),
  ('basalt', '2026-11-26', '12:30'), ('basalt', '2026-12-03', '12:30'), ('basalt', '2026-12-10', '12:30')
) as c(t, d, hm)
on conflict (id) do nothing;

insert into public.progress_updates (id, check_in_id, student_id, did, next, stuck)
select pg_temp.sid('update:' || ci || ':' || k), pg_temp.sid('checkin:' || ci), pg_temp.sid('user:' || k), did, nxt, stuck
from (values
  ('kestrel:2026-11-30', 'kabir-mehta', 'Rewrote every source in APA format.', 'Ask the beekeeper for visit dates.', null),
  ('kestrel:2026-11-30', 'ananya-rao', 'Found two studies that recorded hive sound.', 'Test our phones at the school garden.', null),
  ('kestrel:2026-11-30', 'zara-hussain', 'Read the Seeley chapter on swarming.', 'Draft what calm and stressed mean.', null),
  ('kestrel:2026-12-07', 'kabir-mehta', 'Booked two visits with the beekeeper: 12 Dec and 19 Dec.', 'Turn our notes into a first draft of the method.', null),
  ('kestrel:2026-12-07', 'ananya-rao', 'Recorded 10 minutes on two phones. The older one clips when bees land on it.', 'Try a sock over the mic as a bump shield.',
   'Not sure if we should cut the first minute of every recording.'),
  ('kestrel:2026-12-07', 'zara-hussain', 'Made a sheet to label each recording with time, weather and what the hive was doing.', 'Practise a one-minute explanation of the project.', null),
  ('basalt:2026-12-03', 'leo-fernandes', 'Submitted our sources for review.', 'Find two sheds that face the same way.', null),
  ('basalt:2026-12-03', 'maya-thompson', 'Summarised three green-roof studies.', 'Start the method section.', null)
) as u(ci, k, did, nxt, stuck)
on conflict (id) do nothing;

insert into public.questions (id, student_id, team_id, subject, body, status, created_at)
select pg_temp.sid('question:' || key), pg_temp.sid('user:' || k), pg_temp.sid('team:' || t), subj, body, 'open', at::timestamptz
from (values
  ('k1', 'kabir-mehta', 'kestrel', 'Biology',
   'Do bees get louder when it''s hot, or is that just us noticing more?', '2026-12-02 07:15+00'),
  ('k2', 'ananya-rao', 'kestrel', 'Computer science',
   'Is a free app like Audacity good enough to see the main pitch of the hum, or do we need to write code?', '2026-12-07 14:05+00'),
  ('b1', 'ishaan-kapoor', 'basalt', 'Physics',
   'Should the loggers sit on the floor or hang from the ceiling?', '2026-12-05 10:00+00')
) as q(key, k, t, subj, body, at)
on conflict (id) do nothing;

-- The answers_mark_question trigger marks these questions answered.
insert into public.answers (id, question_id, mentor_id, body, created_at)
select pg_temp.sid('answer:' || key), pg_temp.sid('question:' || key), pg_temp.sid('user:' || m), body, at::timestamptz
from (values
  ('k1', 'meera-iyer',
   'They really do. Bees fan their wings to cool the hive, so warm afternoons are louder. Log the temperature with every recording so you can tell heat from stress.',
   '2026-12-02 12:40+00'),
  ('b1', 'daniel-okafor',
   'Hang them at head height in the middle of the shed. That''s where a person would feel the heat, and it keeps them off the warm floor.',
   '2026-12-05 16:10+00')
) as a(key, m, body, at)
on conflict (id) do nothing;

insert into public.office_hours (id, mentor_id, cohort_id, starts_at)
select pg_temp.sid('hours:' || key), pg_temp.sid('user:' || m), pg_temp.sid('cohort:autumn-2026'), at::timestamptz
from (values
  ('1', 'meera-iyer',    '2026-12-10 12:30+00'),
  ('2', 'daniel-okafor', '2026-12-12 13:30+00'),
  ('3', 'sofia-marin',   '2026-12-16 14:00+00'),
  ('4', 'meera-iyer',    '2026-12-17 12:30+00')
) as h(key, m, at)
on conflict (id) do nothing;

-- =============================================================================
-- Showcase Days, project pages, certificates
-- =============================================================================

insert into public.showcases (id, cohort_id, starts_at) values
  (pg_temp.sid('showcase:spring-2026'), pg_temp.sid('cohort:spring-2026'), '2026-05-09 09:30+00'),
  (pg_temp.sid('showcase:autumn-2026'), pg_temp.sid('cohort:autumn-2026'), '2027-01-09 05:30+00')
on conflict (id) do nothing;

insert into public.showcase_slots (showcase_id, team_id, position, abstract)
select pg_temp.sid('showcase:' || s), pg_temp.sid('team:' || t), pos, abstract
from (values
  ('spring-2026', 'juniper', 1,
   'Rush-hour air at 12 bus stops, measured with a $30 sensor. Stops next to busy junctions averaged about twice the fine-particle level of quiet ones, and moving a stop 50 m made a real difference.'),
  ('spring-2026', 'lumen', 2,
   'A spectrometer made from cardboard and a DVD, a phone camera, and a sugar scale we made ourselves. Four of five juice estimates came within 2 g per 100 ml of the label.'),
  ('autumn-2026', 'kestrel', 1, null),
  ('autumn-2026', 'basalt', 2, null)
) as sl(s, t, pos, abstract)
on conflict do nothing;

insert into public.project_pages (project_id, slug, published) values
  (pg_temp.sid('project:juniper'), 'team-juniper-bus-stop-air', true),
  (pg_temp.sid('project:lumen'), 'team-lumen-juice-spectrometer', true)
on conflict (project_id) do nothing;

insert into public.certificates (id, student_id, project_id, verify_code)
select pg_temp.sid('certificate:' || k), pg_temp.sid('user:' || k), pg_temp.sid('project:' || p),
       upper(substr(md5('propel-sample:certificate:' || k), 1, 10))
from (values
  ('aisha-khan', 'juniper'), ('nikhil-bose', 'juniper'), ('emma-clarke', 'juniper'), ('tara-pillai', 'juniper'),
  ('arjun-nair', 'lumen'), ('priya-shah', 'lumen'), ('omar-siddiqui', 'lumen'), ('hannah-lee', 'lumen')
) as c(k, p)
on conflict (id) do nothing;

-- =============================================================================
-- More projects: one in every state a project can be in
-- =============================================================================
-- Autumn 2026 (running):
--   * Team Heron     (Meera)   Method submitted, waiting for review.
--   * Team Marlin    (Meera)   Sources sent back with changes requested.
--   * Team Quartz    (Sofia)   Just started: question still being chosen.
--   * Team Saffron   (Daniel)  Ahead of schedule, on Results.
-- Spring 2026 (finished):
--   * Team Ember     (Meera)   Complete, public page, certificates.
--   * Team Tidewater (Sofia)   Complete, page kept private.
-- Autumn 2025 (finished, a cohort of its own):
--   * Team Cedar     (Daniel)  Complete, public page, certificates.
--   * Team Orbit     (Meera)   Complete, public page, certificates.

select pg_temp.sample_user(k, n, b::date) from (values
  ('vihaan-reddy',   'Vihaan Reddy',   '2011-02-17'), ('sara-joseph',    'Sara Joseph',    '2010-06-30'),
  ('kian-walsh',     'Kian Walsh',     '2011-09-05'),
  ('meher-gill',     'Meher Gill',     '2009-04-12'), ('daniel-cho',     'Daniel Cho',     '2009-10-22'),
  ('fatima-zaidi',   'Fatima Zaidi',   '2010-01-08'),
  ('aarav-sinha',    'Aarav Sinha',    '2012-03-29'), ('lily-evans',     'Lily Evans',     '2012-07-14'),
  ('yusuf-ali',      'Yusuf Ali',      '2011-11-02'),
  ('ira-kulkarni',   'Ira Kulkarni',   '2008-08-25'), ('ben-mwangi',     'Ben Mwangi',     '2008-02-11'),
  ('sana-qureshi',   'Sana Qureshi',   '2009-12-19'),
  ('dev-malhotra',   'Dev Malhotra',   '2008-05-06'), ('riya-banerjee',  'Riya Banerjee',  '2009-03-03'),
  ('tom-hughes',     'Tom Hughes',     '2009-09-27'), ('neha-varma',     'Neha Varma',     '2010-02-14'),
  ('kavya-iyer',     'Kavya Iyer',     '2009-06-08'), ('max-schneider',  'Max Schneider',  '2008-11-15'),
  ('aditi-ghosh',    'Aditi Ghosh',    '2010-08-01'),
  ('rahul-verma',    'Rahul Verma',    '2007-04-20'), ('chloe-martin',   'Chloe Martin',   '2008-01-31'),
  ('ayaan-khan',     'Ayaan Khan',     '2008-10-10'), ('mira-desai',     'Mira Desai',     '2007-12-05'),
  ('jonah-park',     'Jonah Park',     '2009-07-19'), ('isha-patil',     'Isha Patil',     '2008-03-23'),
  ('leah-cohen',     'Leah Cohen',     '2009-05-28')
) as s(k, n, b);

insert into public.cohorts (id, name, starts_on, weeks, status) values
  (pg_temp.sid('cohort:autumn-2025'), 'Autumn 2025', '2025-09-01', 10, 'completed')
on conflict (id) do nothing;

insert into public.teams (id, cohort_id, name, checkin_day_time)
select pg_temp.sid('team:' || t), pg_temp.sid('cohort:' || c), n, w
from (values
  ('heron',     'autumn-2026', 'Team Heron',     'Tuesdays, 5 pm'),
  ('marlin',    'autumn-2026', 'Team Marlin',    'Wednesdays, 4 pm'),
  ('quartz',    'autumn-2026', 'Team Quartz',    'Fridays, 6 pm'),
  ('saffron',   'autumn-2026', 'Team Saffron',   'Saturdays, 11 am'),
  ('ember',     'spring-2026', 'Team Ember',     'Tuesdays, 6 pm'),
  ('tidewater', 'spring-2026', 'Team Tidewater', 'Sundays, 4 pm'),
  ('cedar',     'autumn-2025', 'Team Cedar',     'Thursdays, 5 pm'),
  ('orbit',     'autumn-2025', 'Team Orbit',     'Saturdays, 10 am')
) as t(t, c, n, w)
on conflict (id) do nothing;

insert into public.enrolments (cohort_id, student_id)
select pg_temp.sid('cohort:' || c), pg_temp.sid('user:' || k)
from (values
  ('autumn-2026', 'vihaan-reddy'), ('autumn-2026', 'sara-joseph'), ('autumn-2026', 'kian-walsh'),
  ('autumn-2026', 'meher-gill'), ('autumn-2026', 'daniel-cho'), ('autumn-2026', 'fatima-zaidi'),
  ('autumn-2026', 'aarav-sinha'), ('autumn-2026', 'lily-evans'), ('autumn-2026', 'yusuf-ali'),
  ('autumn-2026', 'ira-kulkarni'), ('autumn-2026', 'ben-mwangi'), ('autumn-2026', 'sana-qureshi'),
  ('spring-2026', 'dev-malhotra'), ('spring-2026', 'riya-banerjee'), ('spring-2026', 'tom-hughes'),
  ('spring-2026', 'neha-varma'), ('spring-2026', 'kavya-iyer'), ('spring-2026', 'max-schneider'),
  ('spring-2026', 'aditi-ghosh'),
  ('autumn-2025', 'rahul-verma'), ('autumn-2025', 'chloe-martin'), ('autumn-2025', 'ayaan-khan'),
  ('autumn-2025', 'mira-desai'), ('autumn-2025', 'jonah-park'), ('autumn-2025', 'isha-patil'),
  ('autumn-2025', 'leah-cohen')
) as e(c, k)
on conflict do nothing;

insert into public.team_members (team_id, student_id, team_role)
select pg_temp.sid('team:' || t), pg_temp.sid('user:' || k), r::public.team_role
from (values
  ('heron', 'vihaan-reddy', 'lead_researcher'), ('heron', 'sara-joseph', 'writer'), ('heron', 'kian-walsh', 'presenter'),
  ('marlin', 'meher-gill', 'lead_researcher'), ('marlin', 'daniel-cho', 'builder'), ('marlin', 'fatima-zaidi', 'writer'),
  ('quartz', 'aarav-sinha', 'lead_researcher'), ('quartz', 'lily-evans', 'writer'), ('quartz', 'yusuf-ali', 'builder'),
  ('saffron', 'ira-kulkarni', 'lead_researcher'), ('saffron', 'ben-mwangi', 'builder'), ('saffron', 'sana-qureshi', 'presenter'),
  ('ember', 'dev-malhotra', 'lead_researcher'), ('ember', 'riya-banerjee', 'builder'),
  ('ember', 'tom-hughes', 'writer'), ('ember', 'neha-varma', 'presenter'),
  ('tidewater', 'kavya-iyer', 'lead_researcher'), ('tidewater', 'max-schneider', 'builder'), ('tidewater', 'aditi-ghosh', 'writer'),
  ('cedar', 'rahul-verma', 'lead_researcher'), ('cedar', 'chloe-martin', 'builder'),
  ('cedar', 'ayaan-khan', 'writer'), ('cedar', 'mira-desai', 'presenter'),
  ('orbit', 'jonah-park', 'lead_researcher'), ('orbit', 'isha-patil', 'builder'), ('orbit', 'leah-cohen', 'presenter')
) as m(t, k, r)
on conflict do nothing;

insert into public.team_mentors (team_id, mentor_id)
select pg_temp.sid('team:' || t), pg_temp.sid('user:' || m)
from (values
  ('heron', 'meera-iyer'), ('marlin', 'meera-iyer'), ('quartz', 'sofia-marin'), ('saffron', 'daniel-okafor'),
  ('ember', 'meera-iyer'), ('tidewater', 'sofia-marin'), ('cedar', 'daniel-okafor'), ('orbit', 'meera-iyer')
) as tm(t, m)
on conflict do nothing;

insert into public.projects (id, team_id, question, summary, status)
select pg_temp.sid('project:' || t), pg_temp.sid('team:' || t), q, s, st::public.project_status
from (values
  ('heron', 'Do bees visit balcony flowers less on the hottest afternoons?',
   'Counting bee visits to the same pots of basil and marigold on six balconies, morning and afternoon, with a thermometer beside each pot.',
   'active'),
  ('marlin', 'How much microplastic washes out of one load of laundry?',
   'Filtering the rinse water from synthetic and cotton loads through coffee filters and counting fibres under a phone microscope.',
   'active'),
  ('quartz', null, null, 'planning'),
  ('saffron', 'Can a school roof collect enough rain to water its garden all summer?',
   'Measuring one roof section with a rain gauge and a calibrated bucket, then comparing a summer of rainfall with what the garden drinks.',
   'active'),
  ('ember', 'Do LED streetlights attract fewer insects than the old orange ones?',
   'We hung sticky cards under 10 LED and 10 sodium streetlights for 14 nights. LED lights caught about 40% fewer insects, but the gap shrank on warm, still nights.',
   'complete'),
  ('tidewater', 'Is the tap water in our area harder than the water company says?',
   'We tested tap water from 18 homes with hardness strips and a soap-lather test. Most readings matched the company''s published range; three homes with old pipes read higher.',
   'complete'),
  ('cedar', 'Does a row of trees make a playground quieter?',
   'We measured traffic noise with a phone sound meter at four school playgrounds, two behind a tree line and two without. Tree lines cut noise by 3 to 5 decibels, about what you notice as clearly quieter.',
   'complete'),
  ('orbit', 'Can you track the International Space Station with a phone and a cardboard sighting tube?',
   'We logged 22 ISS passes with a cardboard tube on a protractor mount and compared our angles with NASA''s predictions. Our readings were within 4 degrees on 19 passes.',
   'complete')
) as p(t, q, s, st)
on conflict (id) do nothing;

insert into public.milestones (id, project_id, position, title, due_on, status)
select pg_temp.sid('milestone:' || p || ':' || i), pg_temp.sid('project:' || p), i,
       (array['Question', 'Sources', 'Method', 'Results', 'Showcase'])[i],
       start + (round(70 * i / 5.0))::int,
       (case p
          when 'heron'   then (array['approved', 'approved', 'submitted', 'locked', 'locked'])[i]
          when 'marlin'  then (array['approved', 'changes_requested', 'locked', 'locked', 'locked'])[i]
          when 'quartz'  then (array['open', 'locked', 'locked', 'locked', 'locked'])[i]
          when 'saffron' then (array['approved', 'approved', 'approved', 'open', 'locked'])[i]
          else 'approved'
        end)::public.milestone_status
from (values ('heron', date '2026-11-02'), ('marlin', date '2026-11-02'), ('quartz', date '2026-11-02'),
             ('saffron', date '2026-11-02'), ('ember', date '2026-03-02'), ('tidewater', date '2026-03-02'),
             ('cedar', date '2025-09-01'), ('orbit', date '2025-09-01')) as p(p, start),
     generate_series(1, 5) as i
on conflict (id) do nothing;

insert into public.reviews (id, milestone_id, mentor_id, decision, comments, created_at)
select pg_temp.sid('review:' || key), pg_temp.sid('milestone:' || ms), pg_temp.sid('user:' || mentor),
       d::public.review_decision, body, at::timestamptz
from (values
  ('heron-1', 'heron:1', 'meera-iyer', 'approved',
   'Good, testable question. Decide now what counts as one "visit" so all six balconies count the same way.', '2026-11-14 10:00+00'),
  ('heron-2', 'heron:2', 'meera-iyer', 'approved',
   'Solid list. The pollinator-decline overview is a good starting point.', '2026-11-28 09:30+00'),
  ('marlin-1', 'marlin:1', 'meera-iyer', 'approved',
   'Great question. Keep the washing machine and the detergent the same for every load.', '2026-11-15 12:00+00'),
  ('marlin-2', 'marlin:2', 'meera-iyer', 'changes_requested',
   'Two of these are product pages selling filters. Swap them for studies that actually counted fibres, and note how each one counted.', '2026-12-01 08:15+00'),
  ('saffron-1', 'saffron:1', 'daniel-okafor', 'approved', 'Clear and useful. The school will want this answer.', '2026-11-13 15:00+00'),
  ('saffron-2', 'saffron:2', 'daniel-okafor', 'approved', 'Nice mix of rainfall records and garden-watering guides.', '2026-11-25 15:00+00'),
  ('saffron-3', 'saffron:3', 'daniel-okafor', 'approved',
   'Calibrating the bucket first was smart. Approved, go measure.', '2026-12-06 11:45+00'),
  ('ember-5', 'ember:5', 'meera-iyer', 'approved',
   'The side-by-side photos of the sticky cards won the room. Lovely work.', '2026-05-06 10:00+00'),
  ('tidewater-5', 'tidewater:5', 'sofia-marin', 'approved',
   'Honest results and a clear map of the three outliers. Well done.', '2026-05-07 13:00+00'),
  ('cedar-5', 'cedar:5', 'daniel-okafor', 'approved', 'Clean data, clear chart, confident talk.', '2025-11-08 12:00+00'),
  ('orbit-5', 'orbit:5', 'meera-iyer', 'approved',
   'Building your own mount and checking it against NASA was the best part. Great finish.', '2025-11-08 14:00+00')
) as r(key, ms, mentor, d, body, at)
on conflict (id) do nothing;

insert into public.tasks (id, milestone_id, owner_id, title, "column", due_on)
select pg_temp.sid('task:' || key), pg_temp.sid('milestone:' || ms),
       case when owner is null then null else pg_temp.sid('user:' || owner) end,
       title, col::public.task_column, due::date
from (values
  ('h1', 'heron:3', 'vihaan-reddy', 'Write the counting rules for a "visit"', 'done', '2026-12-04'),
  ('h2', 'heron:3', 'sara-joseph', 'Draft the method in notes', 'done', '2026-12-06'),
  ('h3', 'heron:3', 'kian-walsh', 'Ask four more neighbours to lend balconies', 'done', '2026-12-06'),
  ('h4', 'heron:4', 'vihaan-reddy', 'Make the tally sheet', 'todo', '2026-12-16'),
  ('m1', 'marlin:2', 'fatima-zaidi', 'Replace the two product pages with studies', 'doing', '2026-12-09'),
  ('m2', 'marlin:2', 'meher-gill', 'Write one line on how each study counted fibres', 'todo', '2026-12-10'),
  ('m3', 'marlin:3', 'daniel-cho', 'Test coffee filters on tap water first', 'todo', '2026-12-14'),
  ('q1', 'quartz:1', 'aarav-sinha', 'Bring three question ideas each to the check-in', 'doing', '2026-12-12'),
  ('q2', 'quartz:1', 'lily-evans', 'Read the idea bank and shortlist two', 'todo', '2026-12-12'),
  ('q3', 'quartz:1', null, 'Pick one question and say why it matters', 'todo', '2026-12-16'),
  ('s1', 'saffron:4', 'ben-mwangi', 'Log the rain gauge every morning', 'doing', '2026-12-20'),
  ('s2', 'saffron:4', 'ira-kulkarni', 'Weigh a full watering can for the garden estimate', 'done', '2026-12-07'),
  ('s3', 'saffron:4', 'sana-qureshi', 'Sketch the first chart: rain in vs water out', 'todo', '2026-12-22')
) as t(key, ms, owner, title, col, due)
on conflict (id) do nothing;

insert into public.notes (project_id, content)
select pg_temp.sid('project:' || p), jsonb_build_object('text', body)
from (values
  ('heron', 'One visit = a bee lands on a flower. Count for 10 minutes at 9 am and 3 pm, same pots every time.'),
  ('marlin', 'Same machine, same detergent, 30 degree wash. Filter the first rinse only.'),
  ('quartz', 'Ideas so far: school bus noise, how long phone batteries really last, pigeons at the station.'),
  ('saffron', 'Roof section is 12 m x 8 m. Bucket calibrated: 1 cm in the gauge = 96 litres off the roof.'),
  ('ember', 'Final write-up is on our project page.'),
  ('tidewater', 'Final results are in the shared sheet. Page stays private: two families asked us not to publish their street.'),
  ('cedar', 'Final write-up is on our project page.'),
  ('orbit', 'Final write-up is on our project page.')
) as n(p, body)
on conflict (project_id) do nothing;

insert into public.sources (id, project_id, url, title, authors, year, citation_apa)
select pg_temp.sid('source:' || key), pg_temp.sid('project:' || p), url, title, authors, yr, apa
from (values
  ('h1', 'heron', 'https://en.wikipedia.org/wiki/Pollinator_decline', 'Pollinator decline', 'Wikipedia contributors', 2026,
   'Wikipedia contributors. (2026). Pollinator decline. In Wikipedia. https://en.wikipedia.org/wiki/Pollinator_decline'),
  ('m1', 'marlin', 'https://en.wikipedia.org/wiki/Microplastics', 'Microplastics', 'Wikipedia contributors', 2026,
   'Wikipedia contributors. (2026). Microplastics. In Wikipedia. https://en.wikipedia.org/wiki/Microplastics'),
  ('s1', 'saffron', 'https://en.wikipedia.org/wiki/Rainwater_harvesting', 'Rainwater harvesting', 'Wikipedia contributors', 2026,
   'Wikipedia contributors. (2026). Rainwater harvesting. In Wikipedia. https://en.wikipedia.org/wiki/Rainwater_harvesting'),
  ('e1', 'ember', 'https://en.wikipedia.org/wiki/Light_pollution', 'Light pollution', 'Wikipedia contributors', 2026,
   'Wikipedia contributors. (2026). Light pollution. In Wikipedia. https://en.wikipedia.org/wiki/Light_pollution'),
  ('e2', 'ember', 'https://en.wikipedia.org/wiki/Sodium-vapor_lamp', 'Sodium-vapor lamp', 'Wikipedia contributors', 2026,
   'Wikipedia contributors. (2026). Sodium-vapor lamp. In Wikipedia. https://en.wikipedia.org/wiki/Sodium-vapor_lamp'),
  ('t1', 'tidewater', 'https://en.wikipedia.org/wiki/Hard_water', 'Hard water', 'Wikipedia contributors', 2026,
   'Wikipedia contributors. (2026). Hard water. In Wikipedia. https://en.wikipedia.org/wiki/Hard_water'),
  ('c1', 'cedar', 'https://en.wikipedia.org/wiki/Noise_barrier', 'Noise barrier', 'Wikipedia contributors', 2025,
   'Wikipedia contributors. (2025). Noise barrier. In Wikipedia. https://en.wikipedia.org/wiki/Noise_barrier'),
  ('o1', 'orbit', 'https://spotthestation.nasa.gov/', 'Spot the Station', 'NASA', 2025,
   'NASA. (2025). Spot the Station. https://spotthestation.nasa.gov/')
) as s(key, p, url, title, authors, yr, apa)
on conflict (id) do nothing;

insert into public.chat_messages (id, team_id, author_id, body, created_at)
select pg_temp.sid('chat:' || key), pg_temp.sid('team:' || t), pg_temp.sid('user:' || a), body, at::timestamptz
from (values
  ('h1', 'heron', 'sara-joseph', 'Method is submitted! Fingers crossed.', '2026-12-07 12:00+00'),
  ('h2', 'heron', 'meera-iyer', 'Thanks, I''ll look at it before Tuesday''s check-in.', '2026-12-07 14:20+00'),
  ('m1', 'marlin', 'meher-gill', 'Meera sent the sources back. Fatima, can you take the two product pages?', '2026-12-01 10:00+00'),
  ('m2', 'marlin', 'fatima-zaidi', 'On it. Found one study already.', '2026-12-02 09:10+00'),
  ('q1', 'quartz', 'sofia-marin', 'Welcome, Quartz! No rush on the question. Bring a few ideas on Friday.', '2026-12-03 16:00+00'),
  ('s1', 'saffron', 'ben-mwangi', 'First rain of the week: 4 mm. The gauge works.', '2026-12-08 04:00+00')
) as c(key, t, a, body, at)
on conflict (id) do nothing;

insert into public.check_ins (id, team_id, scheduled_at)
select pg_temp.sid('checkin:' || t || ':' || d), pg_temp.sid('team:' || t), (d || ' ' || hm || '+00')::timestamptz
from (values
  ('heron', '2026-12-01', '11:30'), ('heron', '2026-12-08', '11:30'), ('heron', '2026-12-15', '11:30'),
  ('marlin', '2026-12-02', '10:30'), ('marlin', '2026-12-09', '10:30'),
  ('quartz', '2026-12-04', '12:30'), ('quartz', '2026-12-11', '12:30'),
  ('saffron', '2026-12-05', '05:30'), ('saffron', '2026-12-12', '05:30')
) as c(t, d, hm)
on conflict (id) do nothing;

insert into public.progress_updates (id, check_in_id, student_id, did, next, stuck)
select pg_temp.sid('update:' || ci || ':' || k), pg_temp.sid('checkin:' || ci), pg_temp.sid('user:' || k), did, nxt, stuck
from (values
  ('heron:2026-12-01', 'vihaan-reddy', 'Wrote the counting rules.', 'Finish the method and submit it.', null),
  ('heron:2026-12-01', 'kian-walsh', 'Got four more balconies.', 'Put a thermometer by every pot.', null),
  ('marlin:2026-12-02', 'fatima-zaidi', 'Found one fibre-counting study.', 'Find a second one.', 'Most studies are behind paywalls.'),
  ('quartz:2026-12-04', 'aarav-sinha', 'Read the idea bank.', 'Bring three ideas next week.', null),
  ('saffron:2026-12-05', 'ira-kulkarni', 'Calibrated the bucket against the gauge.', 'Start daily readings.', null)
) as u(ci, k, did, nxt, stuck)
on conflict (id) do nothing;

insert into public.questions (id, student_id, team_id, subject, body, status, created_at)
select pg_temp.sid('question:' || key), pg_temp.sid('user:' || k), pg_temp.sid('team:' || t), subj, body, 'open', at::timestamptz
from (values
  ('h1', 'vihaan-reddy', 'heron', 'Biology',
   'If it rains on a counting day, do we skip it or count anyway?', '2026-12-07 08:00+00'),
  ('m1', 'fatima-zaidi', 'marlin', 'Environmental science',
   'Is a phone microscope clip good enough to tell a fibre from a hair?', '2026-12-03 07:30+00'),
  ('q1', 'lily-evans', 'quartz', 'Mathematics',
   'How do we know if a question is too big for ten weeks?', '2026-12-05 15:00+00')
) as q(key, k, t, subj, body, at)
on conflict (id) do nothing;

-- The answers_mark_question trigger marks this question answered.
insert into public.answers (id, question_id, mentor_id, body, created_at)
select pg_temp.sid('answer:' || key), pg_temp.sid('question:' || key), pg_temp.sid('user:' || m), body, at::timestamptz
from (values
  ('q1', 'sofia-marin',
   'If you can''t say what you''d measure in the first week, it''s too big. Shrink it until you can.', '2026-12-05 18:00+00')
) as a(key, m, body, at)
on conflict (id) do nothing;

insert into public.showcases (id, cohort_id, starts_at) values
  (pg_temp.sid('showcase:autumn-2025'), pg_temp.sid('cohort:autumn-2025'), '2025-11-15 09:30+00')
on conflict (id) do nothing;

insert into public.showcase_slots (showcase_id, team_id, position, abstract)
select pg_temp.sid('showcase:' || s), pg_temp.sid('team:' || t), pos, abstract
from (values
  ('spring-2026', 'ember', 3,
   'Sticky cards under 20 streetlights for 14 nights. LED lights caught about 40% fewer insects than the old orange ones.'),
  ('spring-2026', 'tidewater', 4,
   'Tap-water hardness from 18 homes. Most matched the water company; three homes with old pipes did not.'),
  ('autumn-2025', 'cedar', 1,
   'Phone sound meters at four playgrounds. A row of trees made them 3 to 5 decibels quieter.'),
  ('autumn-2025', 'orbit', 2,
   'A cardboard sighting tube, a protractor and 22 passes of the space station, within 4 degrees of NASA on 19 of them.'),
  ('autumn-2026', 'heron', 3, null), ('autumn-2026', 'marlin', 4, null),
  ('autumn-2026', 'quartz', 5, null), ('autumn-2026', 'saffron', 6, null)
) as sl(s, t, pos, abstract)
on conflict do nothing;

insert into public.project_pages (project_id, slug, published)
select pg_temp.sid('project:' || p), slug, pub
from (values
  ('ember', 'team-ember-streetlight-insects', true),
  ('tidewater', 'team-tidewater-water-hardness', false),
  ('cedar', 'team-cedar-trees-and-noise', true),
  ('orbit', 'team-orbit-tracking-the-iss', true)
) as pp(p, slug, pub)
on conflict (project_id) do nothing;

insert into public.certificates (id, student_id, project_id, verify_code)
select pg_temp.sid('certificate:' || k), pg_temp.sid('user:' || k), pg_temp.sid('project:' || p),
       upper(substr(md5('propel-sample:certificate:' || k), 1, 10))
from (values
  ('dev-malhotra', 'ember'), ('riya-banerjee', 'ember'), ('tom-hughes', 'ember'), ('neha-varma', 'ember'),
  ('kavya-iyer', 'tidewater'), ('max-schneider', 'tidewater'), ('aditi-ghosh', 'tidewater'),
  ('rahul-verma', 'cedar'), ('chloe-martin', 'cedar'), ('ayaan-khan', 'cedar'), ('mira-desai', 'cedar'),
  ('jonah-park', 'orbit'), ('isha-patil', 'orbit'), ('leah-cohen', 'orbit')
) as c(k, p)
on conflict (id) do nothing;

-- =============================================================================
-- Learn: skill lessons and the idea bank
-- =============================================================================

insert into public.lessons (id, title, skill, milestone_position, status)
select pg_temp.sid('lesson:' || n), title, skill, pos, st::public.lesson_status
from (values
  (1, 'Turning a topic into a question you can test', 'Research questions', 1, 'published'),
  (2, 'Finding sources you can trust', 'Finding sources', 2, 'published'),
  (3, 'Citing sources in APA style', 'Citations', 2, 'published'),
  (4, 'Planning a fair test', 'Method design', 3, 'published'),
  (5, 'Making a chart that says one thing', 'Data and charts', 4, 'published'),
  (6, 'Presenting in eight minutes', 'Presenting', 5, 'published'),
  (7, 'What to do when your team gets stuck', 'Teamwork', null, 'draft')
) as l(n, title, skill, pos, st)
on conflict (id) do nothing;

insert into public.ideas (id, question, subject, level)
select pg_temp.sid('idea:' || n), q, subj, lvl::public.school_level
from (values
  (1,  'Do seedlings bend toward coloured light as much as toward white light?', 'Biology', 'middle'),
  (2,  'How fast does bread mould grow in the fridge, at room temperature and on a sunny windowsill?', 'Biology', 'high'),
  (3,  'Which household liquid lifts tea stains from mugs best, and why?', 'Chemistry', 'high'),
  (4,  'Do different antacid brands neutralise vinegar at different speeds?', 'Chemistry', 'middle'),
  (5,  'How much does the wing shape of a paper helicopter change how long it falls?', 'Physics', 'high'),
  (6,  'Which lunchbox material keeps an ice cube frozen longest?', 'Physics', 'middle'),
  (7,  'How much litter collects at storm drains after heavy rain?', 'Environmental science', 'high'),
  (8,  'Can a simple program tell bird species apart by their song?', 'Computer science', 'high'),
  (9,  'How accurate are free step-counter apps compared with counting by hand?', 'Computer science', 'college'),
  (10, 'Is the other checkout queue really faster? Timing a supermarket on a Saturday', 'Mathematics', 'middle'),
  (11, 'Do students spend more when they pay by phone than with cash?', 'Economics', 'high'),
  (12, 'Does background music change how many words you can remember?', 'Psychology', 'high'),
  (13, 'How did our town''s main street change between a 1950s map and today?', 'History', 'high')
) as i(n, q, subj, lvl)
on conflict (id) do nothing;

commit;
