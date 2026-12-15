-- GRPLY sample (demo) data
-- ---------------------------------------------------------------------------
-- Everything here is FICTIONAL and lives in communities flagged is_sample.
-- Real pilot users can never join these or see these people (enforced in
-- SQL). Only guests using "Try the demo" see them, and the app labels every
-- sample person and community with a "Sample" badge.
--
-- Local: applied automatically by `supabase start` / `supabase db reset`.
-- Hosted: paste into the SQL editor once, after the migrations.
-- Emails use the reserved .invalid domain so they can never reach anyone.
-- ---------------------------------------------------------------------------

-- Creates a sign-in-less sample person; the profile row comes from the
-- on_auth_user_created trigger, then gets the extra details.
create function pg_temp.sample_person(
  p_id uuid, p_name text, p_headline text, p_locality text, p_bio text
) returns void language plpgsql as $$
begin
  insert into auth.users (
    instance_id, id, aud, role, email, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change, is_anonymous
  ) values (
    '00000000-0000-0000-0000-000000000000', p_id, 'authenticated', 'authenticated',
    lower(replace(p_name, ' ', '.')) || '@sample.grply.invalid', now(),
    '{"provider":"email","providers":["email"],"sample":true}'::jsonb,
    jsonb_build_object('full_name', p_name),
    now() - interval '60 days', now(),
    '', '', '', '', false
  ) on conflict (id) do nothing;

  update public.profiles
     set headline = p_headline, locality = p_locality, bio = p_bio,
         onboarded_at = now() - interval '59 days'
   where id = p_id;
end;
$$;

-- Communities ---------------------------------------------------------------

insert into public.communities
  (id, slug, name, description, kind, locality, invite_code, discovery_policy, allow_name_external, is_sample)
values
  ('5a000000-0000-4000-8000-000000000001', 'sample-banyan-grove', 'Banyan Grove Apartments',
   'A 240-flat society in Jayanagar 4th Block. Ask neighbours, find who can help, and keep good recommendations in one place.',
   'residential', 'Jayanagar 4th Block', 'BANYANDEMO', 'opted_in', true, true),
  ('5a000000-0000-4000-8000-000000000002', 'sample-two-wheeler-exchange', 'Bengaluru Two-Wheeler Exchange',
   'Buy, sell and service scooters and bikes across south Bengaluru.',
   'marketplace', 'South Bengaluru', 'WHEELSDEMO', 'opted_in', true, true),
  ('5a000000-0000-4000-8000-000000000003', 'sample-weekend-shutterbugs', 'Weekend Shutterbugs',
   'Photo walks in Lalbagh, Cubbon Park and beyond. All skill levels.',
   'interest', 'Bengaluru', 'SHUTTERDEMO', 'opted_in', true, true)
on conflict (id) do nothing;

-- People --------------------------------------------------------------------

select pg_temp.sample_person('5b000000-0000-4000-8000-000000000001', 'Lakshmi Raghavan',
  'Retired maths teacher · C block', 'Jayanagar 4th Block',
  'Taught maths at a CBSE school in Basavanagudi for 30 years. Happy to help children who feel stuck before their board exams.');
select pg_temp.sample_person('5b000000-0000-4000-8000-000000000002', 'Arjun Menon',
  'Freelance product designer · A block', 'Jayanagar 4th Block',
  'Designs apps for startups by day, shoots street photography on weekends. Selling my scooter since I have switched to cycling.');
select pg_temp.sample_person('5b000000-0000-4000-8000-000000000003', 'Farhan Ahmed',
  'Chartered accountant · D block', 'Jayanagar 4th Block',
  'Fifteen years in practice. I am happy to answer quick tax questions for neighbours, no charge.');
select pg_temp.sample_person('5b000000-0000-4000-8000-000000000004', 'Priya Sharma',
  'Home baker · B block', 'Jayanagar 4th Block',
  'Eggless cakes and cookies from my kitchen. I also run small baking sessions for kids during holidays.');
select pg_temp.sample_person('5b000000-0000-4000-8000-000000000005', 'Mohan Das',
  'Retired electrical engineer · C block', 'Jayanagar 4th Block',
  'Spent 35 years at BHEL. I can look at small electrical problems before you call someone in.');
select pg_temp.sample_person('5b000000-0000-4000-8000-000000000006', 'Ananya Iyer',
  'Class 12 student · B block', 'Jayanagar 4th Block',
  'Teaching Scratch and Python to younger kids on weekends. Always up for a game of badminton.');
select pg_temp.sample_person('5b000000-0000-4000-8000-000000000007', 'Shalini Hegde',
  'Paediatric nurse · A block', 'Jayanagar 4th Block',
  'Night shifts at a children''s hospital. Happy to share first-aid and new-baby tips.');
select pg_temp.sample_person('5b000000-0000-4000-8000-000000000008', 'Rahul Verma',
  'Software engineer · D block', 'Jayanagar 4th Block',
  'I fix laptops and phones for fun and lend out my tools. Weekend cyclist.');
select pg_temp.sample_person('5b000000-0000-4000-8000-000000000009', 'Kavitha Reddy',
  'Yoga instructor · Clubhouse mornings', 'Jayanagar 4th Block',
  'Certified Hatha yoga teacher. Morning batches in the clubhouse for residents.');
select pg_temp.sample_person('5b000000-0000-4000-8000-000000000010', 'Sameer Kulkarni',
  'Architect · interiors', 'Jayanagar 4th Block',
  'Twelve years designing homes in Bengaluru. Ask me before you break a wall.');
select pg_temp.sample_person('5b000000-0000-4000-8000-000000000011', 'Meera Pillai',
  'Runs a home tiffin service · A block', 'Jayanagar 4th Block',
  'Home-style South Indian lunches, packed fresh every morning.');
select pg_temp.sample_person('5b000000-0000-4000-8000-000000000012', 'Joseph D''Souza',
  'Pet parent of two beagles · C block', 'Jayanagar 4th Block',
  'Trained both my dogs myself. Weekend pet sitting for neighbours I know.');
-- Beyond Banyan Grove (other sample communities, for cross-community demos)
select pg_temp.sample_person('5b000000-0000-4000-8000-000000000021', 'Vikram Rao',
  'Bike enthusiast · JP Nagar', 'JP Nagar',
  'Rides on weekends, sells a bike every couple of years.');
select pg_temp.sample_person('5b000000-0000-4000-8000-000000000022', 'Deepa Nair',
  'Runs a doorstep two-wheeler service', 'Banashankari',
  'Servicing at your gate: oil change, brakes, battery.');
select pg_temp.sample_person('5b000000-0000-4000-8000-000000000023', 'Nikhil Joshi',
  'Wedding and event photographer', 'Basavanagudi',
  'Ten years shooting weddings across Karnataka.');

-- Memberships ---------------------------------------------------------------

insert into public.memberships (community_id, user_id, role, discoverable_externally) values
  ('5a000000-0000-4000-8000-000000000001', '5b000000-0000-4000-8000-000000000001', 'admin',  false),
  ('5a000000-0000-4000-8000-000000000001', '5b000000-0000-4000-8000-000000000002', 'member', true),
  ('5a000000-0000-4000-8000-000000000001', '5b000000-0000-4000-8000-000000000003', 'member', false),
  ('5a000000-0000-4000-8000-000000000001', '5b000000-0000-4000-8000-000000000004', 'member', true),
  ('5a000000-0000-4000-8000-000000000001', '5b000000-0000-4000-8000-000000000005', 'member', false),
  ('5a000000-0000-4000-8000-000000000001', '5b000000-0000-4000-8000-000000000006', 'member', false),
  ('5a000000-0000-4000-8000-000000000001', '5b000000-0000-4000-8000-000000000007', 'member', false),
  ('5a000000-0000-4000-8000-000000000001', '5b000000-0000-4000-8000-000000000008', 'member', true),
  ('5a000000-0000-4000-8000-000000000001', '5b000000-0000-4000-8000-000000000009', 'member', true),
  ('5a000000-0000-4000-8000-000000000001', '5b000000-0000-4000-8000-000000000010', 'member', true),
  ('5a000000-0000-4000-8000-000000000001', '5b000000-0000-4000-8000-000000000011', 'member', true),
  ('5a000000-0000-4000-8000-000000000001', '5b000000-0000-4000-8000-000000000012', 'member', false),
  -- Two-Wheeler Exchange
  ('5a000000-0000-4000-8000-000000000002', '5b000000-0000-4000-8000-000000000002', 'member', true),
  ('5a000000-0000-4000-8000-000000000002', '5b000000-0000-4000-8000-000000000021', 'admin',  true),
  ('5a000000-0000-4000-8000-000000000002', '5b000000-0000-4000-8000-000000000022', 'member', true),
  -- Weekend Shutterbugs
  ('5a000000-0000-4000-8000-000000000003', '5b000000-0000-4000-8000-000000000002', 'member', true),
  ('5a000000-0000-4000-8000-000000000003', '5b000000-0000-4000-8000-000000000006', 'member', false),
  ('5a000000-0000-4000-8000-000000000003', '5b000000-0000-4000-8000-000000000010', 'member', true),
  ('5a000000-0000-4000-8000-000000000003', '5b000000-0000-4000-8000-000000000023', 'admin',  true)
on conflict do nothing;

-- Offerings -----------------------------------------------------------------

insert into public.offerings (user_id, kind, label, category_slug, note, service_area, visibility) values
  ('5b000000-0000-4000-8000-000000000001', 'service',  'Maths tutoring (Class 8–12)', 'tutors', 'Weekday evenings, ₹600 an hour', 'Jayanagar', 'community'),
  ('5b000000-0000-4000-8000-000000000001', 'skill',    'Carnatic vocals', 'other', null, null, 'community'),
  ('5b000000-0000-4000-8000-000000000001', 'interest', 'Gardening', null, null, null, 'community'),

  ('5b000000-0000-4000-8000-000000000002', 'service',  'Logo & poster design', 'creative', 'Quick turnaround for society events', null, 'external'),
  ('5b000000-0000-4000-8000-000000000002', 'product',  'Activa 2019, for sale', 'vehicles', 'Single owner, 28,000 km. ₹52,000', 'Jayanagar', 'external'),
  ('5b000000-0000-4000-8000-000000000002', 'interest', 'Photography', null, null, null, 'community'),
  ('5b000000-0000-4000-8000-000000000002', 'interest', 'Cycling', null, null, null, 'community'),

  ('5b000000-0000-4000-8000-000000000003', 'service',  'Income tax filing help', 'other', 'Salaried and small business', null, 'community'),
  ('5b000000-0000-4000-8000-000000000003', 'skill',    'GST basics', 'other', null, null, 'community'),
  ('5b000000-0000-4000-8000-000000000003', 'interest', 'Cricket', null, null, null, 'community'),

  ('5b000000-0000-4000-8000-000000000004', 'product',  'Eggless cakes & cookies', 'food', 'Order two days ahead', 'Jayanagar, JP Nagar', 'external'),
  ('5b000000-0000-4000-8000-000000000004', 'service',  'Baking sessions for kids', 'kids-family', 'School holidays, small groups', null, 'community'),
  ('5b000000-0000-4000-8000-000000000004', 'interest', 'Running', null, null, null, 'community'),

  ('5b000000-0000-4000-8000-000000000005', 'skill',    'Small electrical fixes', 'home-repair', 'Switches, fans, MCB trips. Free for neighbours', null, 'community'),
  ('5b000000-0000-4000-8000-000000000005', 'skill',    'Inverter & UPS advice', 'home-repair', null, null, 'community'),
  ('5b000000-0000-4000-8000-000000000005', 'interest', 'Old Kannada films', null, null, null, 'community'),

  ('5b000000-0000-4000-8000-000000000006', 'skill',    'Scratch & Python for kids', 'tech-help', 'Saturday mornings', null, 'community'),
  ('5b000000-0000-4000-8000-000000000006', 'interest', 'Badminton', null, null, null, 'community'),
  ('5b000000-0000-4000-8000-000000000006', 'interest', 'Photography', null, null, null, 'community'),

  ('5b000000-0000-4000-8000-000000000007', 'skill',    'First aid & new-baby tips', 'health', null, null, 'community'),
  ('5b000000-0000-4000-8000-000000000007', 'interest', 'Yoga', null, null, null, 'community'),

  ('5b000000-0000-4000-8000-000000000008', 'skill',    'Laptop & phone troubleshooting', 'tech-help', null, null, 'external'),
  ('5b000000-0000-4000-8000-000000000008', 'product',  'Lends a drill machine & ladder', 'buy-sell', 'Free to borrow, return the same day', null, 'community'),
  ('5b000000-0000-4000-8000-000000000008', 'interest', 'Cycling', null, null, null, 'community'),
  ('5b000000-0000-4000-8000-000000000008', 'interest', 'Board games', null, null, null, 'community'),

  ('5b000000-0000-4000-8000-000000000009', 'service',  'Morning yoga in the clubhouse', 'beauty', '6:30–7:30 am, Monday to Friday', null, 'external'),
  ('5b000000-0000-4000-8000-000000000009', 'interest', 'Gardening', null, null, null, 'community'),

  ('5b000000-0000-4000-8000-000000000010', 'service',  'Home interiors consultation', 'creative', 'First visit free for residents', 'South Bengaluru', 'external'),
  ('5b000000-0000-4000-8000-000000000010', 'interest', 'Photography', null, null, null, 'community'),

  ('5b000000-0000-4000-8000-000000000011', 'product',  'Home-style South Indian tiffin', 'food', 'Lunch boxes, ₹90', 'Jayanagar', 'external'),
  ('5b000000-0000-4000-8000-000000000011', 'interest', 'Carnatic music', null, null, null, 'community'),

  ('5b000000-0000-4000-8000-000000000012', 'skill',    'Dog training basics', 'pets', null, null, 'community'),
  ('5b000000-0000-4000-8000-000000000012', 'service',  'Weekend pet sitting', 'pets', 'For neighbours I know', null, 'community'),
  ('5b000000-0000-4000-8000-000000000012', 'interest', 'Running', null, null, null, 'community'),

  ('5b000000-0000-4000-8000-000000000021', 'product',  'Royal Enfield Classic 350 (2020)', 'vehicles', '18,000 km, serviced on time', 'JP Nagar', 'external'),
  -- The founder's cross-community story: "I need a second-hand scooter".
  ('5b000000-0000-4000-8000-000000000021', 'product',  'TVS Jupiter scooter (2021), for sale', 'vehicles', 'Single owner, 9,000 km. ₹68,000', 'JP Nagar', 'external'),
  ('5b000000-0000-4000-8000-000000000022', 'service',  'Doorstep two-wheeler servicing', 'vehicles', 'Oil change, brakes, battery', 'South Bengaluru', 'external'),
  ('5b000000-0000-4000-8000-000000000023', 'service',  'Wedding & event photography', 'creative', null, 'Bengaluru', 'external');

-- ---------------------------------------------------------------------------
-- Phase 2: sample requests, replies and helpful votes in Banyan Grove.
-- Fictional, written by the sample neighbours above. No phone numbers, no
-- real business names, no ratings. Dates are relative to when this runs.
-- Fixed ids make the block safe to run twice.
-- ---------------------------------------------------------------------------

create function pg_temp.p(n int) returns uuid language sql immutable as
  $$ select ('5b000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.q(n int) returns uuid language sql immutable as
  $$ select ('5c000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.a(n int) returns uuid language sql immutable as
  $$ select ('5d000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;

-- People: 1 Lakshmi, 2 Arjun, 3 Farhan, 4 Priya, 5 Mohan, 6 Ananya,
-- 7 Shalini, 8 Rahul, 9 Kavitha, 10 Sameer, 11 Meera, 12 Joseph.

insert into public.requests (id, community_id, author_id, category_slug, title, body, created_at)
select pg_temp.q(n), '5a000000-0000-4000-8000-000000000001', pg_temp.p(author), category, title, body, now() - age
from (values
  (1, 3, 'home-repair', 'Electrician for frequent MCB trips in D block?',
   'The main MCB in our flat trips two or three times a week, usually when the geyser and the washing machine are both on. Can anyone suggest a reliable electrician who can check the wiring properly?',
   interval '120 days'),
  (2, 4, 'tutors', 'Maths tutor for Class 10 CBSE boards',
   'My son needs help with algebra and trigonometry before the board exams. Twice a week in the evening, ideally within the society.',
   interval '60 days'),
  (3, 7, 'tutors', 'Spoken English classes for my mother-in-law',
   'She is 62 and moved here from Mangaluru. She understands English but is shy to speak it. Looking for patient, friendly classes, at home if possible.',
   interval '20 hours'),
  (4, 9, 'home-repair', 'Pest control for cockroaches in a 2BHK',
   'The kitchen has cockroaches again after the rains. Who did you use, and was it safe with a toddler at home?',
   interval '95 days'),
  (5, 12, 'home-repair', 'Cockroaches in A block kitchens. Anyone treated recently?',
   'Seeing cockroaches in our kitchen for the first time. Is this happening in other flats too?',
   interval '4 days'),
  (6, 6, 'buy-sell', 'Second-hand fridge, or a good place to buy one?',
   'Moving into our own flat next month. Looking for a double-door fridge under ₹15,000. Anyone selling, or know a trustworthy used-appliance shop?',
   interval '6 days'),
  (7, 12, 'buy-sell', 'Can anyone lend a pressure washer this Sunday?',
   'Want to clean the balcony and the car before Diwali guests arrive. Will return it the same evening.',
   interval '2 days'),
  (8, 3, 'events', 'Sunday morning cricket on the clubhouse ground?',
   'A few of us played last month and it was great fun. Thinking 7 to 9 am this Sunday, tennis ball, all ages welcome. Who is in?',
   interval '3 days'),
  (9, 4, 'health', 'Paediatrician open on Sunday mornings near Jayanagar?',
   'My daughter has a mild fever and our regular doctor is closed on Sundays. Anyone know a child specialist who sees patients on Sunday mornings?',
   interval '30 days'),
  (10, 10, 'food', 'Less-spicy tiffin for my elderly parents',
   'My parents are staying with us for two months. They need light, low-oil, less spicy lunches on weekdays. Anyone running a home tiffin?',
   interval '20 days'),
  (11, 9, 'kids-family', 'Summer activities for an 8-year-old?',
   'School holidays start next week. Looking for something within the society or walking distance, a few mornings a week.',
   interval '5 days'),
  (12, 2, 'pets', 'Dog walker while we travel next week',
   'We are away for five days and need someone to walk our indie, Bruno, twice a day. He is friendly but pulls on the leash.',
   interval '12 days'),
  (13, 11, 'other', 'Tailor for blouse alterations',
   'Need two silk blouses altered before a wedding on the 28th. Anyone know a careful tailor nearby?',
   interval '8 days'),
  (14, 1, 'home-repair', 'AC servicing before summer',
   'Two split ACs, 1.5 ton, last serviced a year ago. Who services ACs properly? Last time the outdoor unit was not cleaned at all.',
   interval '2 days'),
  (15, 8, 'other', 'How do I book the clubhouse for a birthday party?',
   'Planning my son''s 6th birthday on a Saturday evening. Who do I ask, and is there a fee?',
   interval '40 days'),
  -- Phase 4B: more open sample requests, so the sample community's Demand
  -- Pulse has topics that pass the five-different-neighbours threshold.
  -- Sample data only; real communities are never seeded.
  (16, 4, 'home-repair', 'Carpenter to fix a sagging wardrobe door?',
   'The hinge has pulled out of the wardrobe in the kids'' room. Looking for someone who can fix it properly, not just tighten the screws.',
   interval '15 days'),
  (17, 5, 'home-repair', 'Damp patch spreading on the bedroom wall',
   'After the rains a damp patch appeared near the window and keeps growing. Does it need waterproofing from outside?',
   interval '40 days'),
  (18, 6, 'home-repair', 'Balcony door grille has come loose',
   'One side of the grille is rattling. Who did welding or grille work in the society recently?',
   interval '75 days'),
  (19, 8, 'home-repair', 'Kitchen sink trap is leaking under the counter',
   'There is a slow leak under the sink and the cabinet base is getting soaked. Need someone this week if possible.',
   interval '9 days'),
  (20, 10, 'home-repair', 'Ceiling fan wobbles and makes a ticking noise',
   'The hall fan wobbles at high speed and ticks. Is it the blades or the mounting?',
   interval '25 days'),
  (21, 2, 'tutors', 'Veena lessons for a 9-year-old?',
   'My niece is staying with us for a year and wants to learn veena. Weekends work best.',
   interval '10 days'),
  (22, 8, 'tutors', 'Chemistry help for Class 11 before unit tests',
   'Organic chemistry is the problem. One or two sessions a week until the exams would be great.',
   interval '22 days'),
  (23, 11, 'tutors', 'Abacus or mental arithmetic coaching nearby?',
   'Looking for a small group class for a 7-year-old, ideally walking distance from the society.',
   interval '45 days')
) as t(n, author, category, title, body, age)
on conflict (id) do nothing;

insert into public.replies (id, request_id, author_id, kind, body, ext_name, ext_trade, ext_area, created_at)
select pg_temp.a(n), pg_temp.q(req), pg_temp.p(author), kind::public.reply_kind, body, ext_name, ext_trade, ext_area, now() - age
from (values
  (1, 1, 5, 'answer', 'Before calling anyone, check the load. A 2 kW geyser plus a washing machine on one 16 A circuit will trip it. Moving the washing machine to another circuit fixed this in our flat.', null, null, null, interval '119 days'),
  (2, 1, 8, 'recommend', 'Suresh rewired our flat last year. He checked every circuit, explained what was overloaded and charged fairly. The security desk can put you in touch.', 'Suresh', 'Electrician', 'Siddapura', interval '118 days'),
  (3, 1, 4, 'answer', 'Seconding Suresh. He also fixed the earthing in our B block flat.', null, null, null, interval '117 days'),
  (4, 2, 1, 'offer', 'I taught Class 10 maths for many years. I can take him on Tuesday and Thursday evenings at C block. Come over first and we will see where he is.', null, null, null, interval '59 days'),
  (5, 2, 6, 'answer', 'Lakshmi aunty taught me for my boards. She makes trigonometry finally make sense.', null, null, null, interval '58 days'),
  (6, 4, 12, 'answer', 'Gel treatment works better than spraying if you have small children or pets. No smell, and you do not need to leave the flat.', null, null, null, interval '94 days'),
  (7, 4, 10, 'recommend', 'Prakash''s team did our flat with gel bait. The cockroaches were gone in a week and they came back for a free follow-up visit.', 'Prakash', 'Pest control service', 'Jayanagar 9th Block', interval '93 days'),
  (8, 5, 9, 'answer', 'We had the same in B block a few months ago. Search "pest control" on GRPLY. There is a thread with what worked for us, including a safe option for kids.', null, null, null, interval '3 days'),
  (9, 6, 8, 'answer', 'Try the used-appliance shops on 11th Main, but run the fridge in the shop for at least 15 minutes before paying.', null, null, null, interval '5 days'),
  (10, 6, 11, 'answer', 'Our 2019 fridge goes when we upgrade in two weeks. It is single-door though. Let me know if that works.', null, null, null, interval '5 days'),
  (11, 6, 10, 'answer', 'Ask for the compressor warranty in writing. Most used shops give three months if you ask.', null, null, null, interval '4 days'),
  (12, 7, 8, 'answer', 'I only have a drill and a ladder, sorry! Happy to lend those any time.', null, null, null, interval '1 day'),
  (13, 8, 8, 'answer', 'Count me in. I can bring stumps.', null, null, null, interval '3 days'),
  (14, 8, 12, 'answer', 'In! My son (14) would love to join.', null, null, null, interval '2 days'),
  (15, 8, 2, 'answer', 'I will come by and take photos for the society group.', null, null, null, interval '2 days'),
  (16, 8, 6, 'answer', 'Can girls play too? A few of us from B block would join.', null, null, null, interval '2 days'),
  (17, 8, 3, 'answer', 'Of course, everyone is welcome. See you at 7!', null, null, null, interval '1 day'),
  (18, 9, 7, 'answer', 'Most children''s hospitals in Jayanagar keep an OPD doctor on Sunday mornings, around 9 to 1. Call before you go. For a mild fever, keep her hydrated and note her temperature every four hours so the doctor has a record.', null, null, null, interval '30 days'),
  (19, 10, 11, 'offer', 'I can make a separate less-spicy, low-oil box for them, with ragi mudde on Wednesdays if they like it. ₹90 a box, delivered to your door by 12:30.', null, null, null, interval '19 days'),
  (20, 11, 6, 'offer', 'I run a Scratch coding club for 8 to 12 year olds on Saturday mornings in the clubhouse library. Free, just bring a laptop if you have one.', null, null, null, interval '4 days'),
  (21, 11, 4, 'offer', 'My baking sessions for kids start on the 20th. Groups of six, eggless recipes, and they take home what they bake.', null, null, null, interval '4 days'),
  (22, 12, 12, 'offer', 'I walk my beagles at 6:30 am and 6 pm anyway. Bruno can join us. Drop his leash and food at C block.', null, null, null, interval '11 days'),
  (23, 13, 9, 'recommend', 'Nagaraj has done my blouses for years. Careful with silk, and on time if you tell him the date clearly.', 'Nagaraj', 'Tailor', 'Near the 9th Main bus stop', interval '7 days'),
  (24, 14, 5, 'answer', 'Insist they wash the outdoor unit''s coils, not just the indoor filters. That is where most of the cooling is lost.', null, null, null, interval '1 day'),
  (25, 14, 8, 'answer', 'Ask them to check the gas pressure before topping up. Some technicians top up even when there is no leak.', null, null, null, interval '1 day'),
  (26, 15, 1, 'answer', 'Write to the committee at least a week ahead with the date and time. An evening slot is ₹2,000 plus a ₹1,000 refundable deposit. Return the keys to the security desk by 10 pm.', null, null, null, interval '39 days')
) as t(n, req, author, kind, body, ext_name, ext_trade, ext_area, age)
on conflict (id) do nothing;

-- Solved requests and the reply that helped.
update public.requests r set status = 'solved', solved_reply_id = pg_temp.a(s.reply)
from (values (1, 2), (2, 4), (4, 7), (9, 18), (10, 19), (12, 22), (15, 26)) as s(req, reply)
where r.id = pg_temp.q(s.req) and r.solved_reply_id is null;

-- Helpful votes between sample neighbours (never on their own reply).
insert into public.helpful_votes (reply_id, user_id)
select pg_temp.a(reply), pg_temp.p(voter)
from (values
  (2, 3), (2, 5), (2, 4), (2, 9), (1, 3), (1, 8),
  (4, 4), (4, 7), (4, 3), (5, 4),
  (7, 9), (7, 12), (7, 11), (6, 9), (6, 4),
  (8, 12), (11, 6), (11, 8), (9, 6),
  (15, 3), (16, 3), (16, 9),
  (18, 4), (18, 9), (19, 10), (19, 1),
  (20, 9), (21, 9), (21, 7), (22, 2), (23, 11),
  (24, 1), (24, 3), (26, 8), (26, 4), (26, 12)
) as t(reply, voter)
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- Phase 6A: Sample community promotion configs, businesses, campaigns, and
-- simulated demo metrics (strictly is_sample = true / is_demo = true).
-- ---------------------------------------------------------------------------

-- Add a sample college community & startup/professional community so all three
-- community types (residential, college, startup/professional) are represented.
insert into public.communities
  (id, slug, name, description, kind, locality, invite_code, discovery_policy, allow_name_external, is_sample)
values
  ('5a000000-0000-4000-8000-000000000004', 'sample-rvce-learners', 'Bengaluru Campus Builders',
   'Students and alumni sharing internship leads, study groups, and project help.',
   'professional', 'Mysore Road', 'CAMPUSDEMO', 'opted_in', true, true),
  ('5a000000-0000-4000-8000-000000000005', 'sample-indiranagar-founders', 'Indiranagar Founders & Makers',
   'Early-stage founders, designers, and engineers in east Bengaluru.',
   'professional', 'Indiranagar', 'FOUNDERDEMO', 'opted_in', true, true)
on conflict (id) do nothing;

insert into public.community_promotion_configs (community_id, default_audience_segments, max_impressions_per_day, min_organic_gap) values
  ('5a000000-0000-4000-8000-000000000001', array['residents', 'parents'], 2, 5),
  ('5a000000-0000-4000-8000-000000000002', array['residents', 'professionals'], 2, 5),
  ('5a000000-0000-4000-8000-000000000003', array['professionals', 'fitness-enthusiasts'], 2, 5),
  ('5a000000-0000-4000-8000-000000000004', array['students', 'technology-enthusiasts'], 2, 5),
  ('5a000000-0000-4000-8000-000000000005', array['professionals', 'entrepreneurs', 'technology-enthusiasts'], 2, 5)
on conflict (community_id) do nothing;

-- Sample businesses across categories (education, food, retail, home services,
-- technology, fitness, professional/creative, and regulated healthcare).
insert into public.business_profiles
  (id, owner_id, name, description, primary_category, subcategory, products_services, location, service_areas, website_url, enquiry_method, enquiry_value, is_active, is_sample)
values
  ('6a000000-0000-4000-8000-000000000001', '5b000000-0000-4000-8000-000000000001',
   'VidyaSagar Maths Studio',
   'Small-group CBSE & ICSE mathematics coaching for Classes 8–12 with weekly doubt-clearing sessions.',
   'education', 'Board exam coaching', 'Class 8–12 Maths batches, weekend problem-solving clinics',
   'Jayanagar 4th Block', array['Jayanagar', 'JP Nagar', 'Basavanagudi'],
   'https://example.com/vidyasagar-maths', 'whatsapp', '+91 98450 00001', true, true),

  ('6a000000-0000-4000-8000-000000000002', '5b000000-0000-4000-8000-000000000011',
   'Annapurna Homestyle Tiffin',
   'Freshly cooked South Indian vegetarian lunch boxes with low-oil options for seniors and families.',
   'food-beverages', 'Home tiffin', 'Daily lunch tiffin, senior-friendly light meals',
   'Jayanagar 3rd Block', array['Jayanagar', 'Siddapura'],
   'https://example.com/annapurna-tiffin', 'whatsapp', '+91 98450 00002', true, true),

  ('6a000000-0000-4000-8000-000000000003', '5b000000-0000-4000-8000-000000000002',
   'StepRight Walking Footwear',
   'Cushioned everyday walking shoes and sandals fitted for Bengaluru pavements.',
   'fashion-retail', 'Footwear', 'Walking shoes, arch-support insoles, kids school shoes',
   'Jayanagar 9th Block', array['Jayanagar', 'JP Nagar'],
   'https://example.com/stepright', 'phone', '+91 98450 00003', true, true),

  ('6a000000-0000-4000-8000-000000000004', '5b000000-0000-4000-8000-000000000005',
   'SparkSafe Electricals & AC',
   'Licensed residential electricians for MCB troubleshooting, earthing checks, and split AC servicing.',
   'home-services', 'Electrical & AC', 'MCB repair, earthing audit, split AC coil wash',
   'Jayanagar 4th Block', array['Jayanagar', 'South Bengaluru'],
   'https://example.com/sparksafe', 'phone', '+91 98450 00004', true, true),

  ('6a000000-0000-4000-8000-000000000005', '5b000000-0000-4000-8000-000000000008',
   'ByteCare Laptop Clinic',
   'Same-day laptop SSD upgrades, hinge repairs, and Wi-Fi mesh setup for homes and students.',
   'technology', 'Device repair', 'Laptop repair, SSD/RAM upgrades, home Wi-Fi setup',
   'JP Nagar 2nd Phase', array['Jayanagar', 'JP Nagar', 'Mysore Road'],
   'https://example.com/bytecare', 'email', 'hello@bytecare.example.invalid', true, true),

  ('6a000000-0000-4000-8000-000000000006', '5b000000-0000-4000-8000-000000000009',
   'Prana Morning Yoga',
   'Small-batch Hatha and mobility yoga sessions for working professionals and seniors.',
   'fitness-sports', 'Yoga', 'Morning Hatha yoga, beginner mobility batches',
   'Jayanagar', array['Jayanagar', 'Basavanagudi'],
   'https://example.com/prana-yoga', 'whatsapp', '+91 98450 00006', true, true),

  ('6a000000-0000-4000-8000-000000000007', '5b000000-0000-4000-8000-000000000010',
   'Katha Brand & Print Studio',
   'Identity design, pitch decks, and packaging print support for early-stage teams.',
   'professional-services', 'Design studio', 'Startup pitch decks, brand identity, print collateral',
   'Indiranagar', array['Indiranagar', 'Bengaluru'],
   'https://example.com/katha-studio', 'email', 'studio@katha.example.invalid', true, true),

  ('6a000000-0000-4000-8000-000000000008', '5b000000-0000-4000-8000-000000000007',
   'Jayanagar Child Dental Care',
   'Paediatric dental check-ups and preventive care for children.',
   'healthcare', 'Paediatric dentistry', 'Kids dental check-ups, cavity prevention',
   'Jayanagar 4th Block', array['Jayanagar'],
   'https://example.com/child-dental', 'phone', '+91 98450 00008', true, true)
on conflict (id) do nothing;

-- Sample campaigns (active, multi-community, expired, and regulated)
insert into public.promotion_campaigns
  (id, business_id, internal_name, headline, description, promoted_item, primary_category, subcategory,
   audience_segments, interest_tags, geo_targeting, requires_geo_match, service_area, offer_text,
   start_date, end_date, destination_type, destination_url, status, is_sample)
values
  ('6b000000-0000-4000-8000-000000000001', '6a000000-0000-4000-8000-000000000001',
   'Board Prep Maths Batch',
   'Evening Class 10 CBSE Maths batch — 6 seats per group',
   'Concept clarity in algebra and trigonometry with weekly practice tests in Jayanagar 4th Block.',
   'Class 10 Maths small-group coaching', 'education', 'Board exam coaching',
   array['parents', 'students'], array['maths', 'tutoring', 'boards'], array['Jayanagar'], true,
   'Jayanagar 4th Block', 'First trial class free',
   current_date - 10, current_date + 45, 'product_page', 'https://example.com/vidyasagar-maths/class-10', 'active', true),

  ('6b000000-0000-4000-8000-000000000002', '6a000000-0000-4000-8000-000000000004',
   'Pre-Summer AC & Wiring Check',
   'Split AC coil wash & MCB safety check in Jayanagar',
   'Thorough indoor + outdoor unit cleaning and earthing check by licensed technicians.',
   'AC servicing & electrical check', 'home-services', 'Electrical & AC',
   array['residents'], array['electrical', 'ac', 'home repair'], array['Jayanagar'], true,
   'Jayanagar & JP Nagar', '₹150 off on 2+ ACs',
   current_date - 5, current_date + 30, 'website', 'https://example.com/sparksafe/ac-service', 'active', true),

  ('6b000000-0000-4000-8000-000000000003', '6a000000-0000-4000-8000-000000000005',
   'SSD Upgrade & Student Tune-Up',
   'Same-day laptop SSD upgrade & thermal cleaning',
   'Speed up older laptops without losing data. Drop-off or doorstep pickup across South Bengaluru.',
   'Laptop SSD & RAM upgrade', 'technology', 'Device repair',
   array['students', 'professionals', 'technology-enthusiasts'], array['laptop', 'coding', 'photography'], array[]::text[], false,
   'Bengaluru', 'Free diagnostic check',
   current_date - 7, current_date + 30, 'enquiry', 'https://example.com/bytecare/enquire', 'active', true),

  ('6b000000-0000-4000-8000-000000000004', '6a000000-0000-4000-8000-000000000003',
   'Diwali Footwear Sale (Expired)',
   'Walking shoes clearance in Jayanagar',
   'Previous seasonal offer that has already reached its end date.',
   'Walking shoes', 'fashion-retail', 'Footwear',
   array['residents'], array['running', 'walking'], array['Jayanagar'], false,
   'Jayanagar', '20% off',
   current_date - 40, current_date - 5, 'website', 'https://example.com/stepright/sale', 'active', true),

  ('6b000000-0000-4000-8000-000000000005', '6a000000-0000-4000-8000-000000000008',
   'Kids Dental Check-up Week',
   'Gentle paediatric dental check-ups near Jayanagar',
   'Preventive dental screening for children aged 4–14. Regulated category requiring extra admin review.',
   'Paediatric dental check-up', 'healthcare', 'Paediatric dentistry',
   array['parents'], array['kids', 'dental'], array['Jayanagar'], true,
   'Jayanagar 4th Block', null,
   current_date - 2, current_date + 20, 'website', 'https://example.com/child-dental', 'submitted', true)
on conflict (id) do nothing;

-- Community-specific approvals (independent per community)
insert into public.campaign_community_approvals
  (id, campaign_id, community_id, status, relevance_reason, decision_reason, reviewed_by, reviewed_at)
values
  -- Maths studio: approved in Banyan Grove, rejected as irrelevant in Two-Wheeler Exchange
  ('6c000000-0000-4000-8000-000000000001', '6b000000-0000-4000-8000-000000000001', '5a000000-0000-4000-8000-000000000001',
   'approved', 'Walking distance for families in Banyan Grove.', 'Helpful for Class 10 parents in the society.', '5b000000-0000-4000-8000-000000000001', now() - interval '9 days'),
  ('6c000000-0000-4000-8000-000000000002', '6b000000-0000-4000-8000-000000000001', '5a000000-0000-4000-8000-000000000002',
   'rejected', 'Local tutoring in South Bengaluru.', 'Not relevant to a two-wheeler buy/sell group.', '5b000000-0000-4000-8000-000000000021', now() - interval '8 days'),

  -- SparkSafe AC: approved in Banyan Grove
  ('6c000000-0000-4000-8000-000000000003', '6b000000-0000-4000-8000-000000000002', '5a000000-0000-4000-8000-000000000001',
   'approved', 'Residents regularly ask for AC servicing and MCB checks.', 'Approved for summer maintenance.', '5b000000-0000-4000-8000-000000000001', now() - interval '4 days'),

  -- ByteCare: approved in Campus Builders & Indiranagar Founders, pending in Banyan Grove
  ('6c000000-0000-4000-8000-000000000004', '6b000000-0000-4000-8000-000000000003', '5a000000-0000-4000-8000-000000000004',
   'approved', 'Students frequently need fast laptop upgrades before exams.', 'Useful for campus members.', '5b000000-0000-4000-8000-000000000001', now() - interval '6 days'),
  ('6c000000-0000-4000-8000-000000000005', '6b000000-0000-4000-8000-000000000003', '5a000000-0000-4000-8000-000000000001',
   'pending', 'Doorstep laptop support for residents.', null, null, null),

  -- Expired footwear campaign: approved in Banyan Grove (will not show because end_date < today)
  ('6c000000-0000-4000-8000-000000000006', '6b000000-0000-4000-8000-000000000004', '5a000000-0000-4000-8000-000000000001',
   'approved', 'Neighbourhood footwear store.', 'Approved for Diwali.', '5b000000-0000-4000-8000-000000000001', now() - interval '35 days'),

  -- Regulated healthcare campaign: pending review in Banyan Grove
  ('6c000000-0000-4000-8000-000000000007', '6b000000-0000-4000-8000-000000000005', '5a000000-0000-4000-8000-000000000001',
   'pending', 'Nearby clinic for families with school-age kids.', null, null, null)
on conflict (id) do nothing;

-- Simulated demo impressions & clicks (flagged is_demo = true)
insert into public.promotion_impressions (campaign_id, community_id, viewer_id, impression_date, is_demo) values
  ('6b000000-0000-4000-8000-000000000001', '5a000000-0000-4000-8000-000000000001', '5b000000-0000-4000-8000-000000000004', current_date - 3, true),
  ('6b000000-0000-4000-8000-000000000001', '5a000000-0000-4000-8000-000000000001', '5b000000-0000-4000-8000-000000000007', current_date - 2, true),
  ('6b000000-0000-4000-8000-000000000001', '5a000000-0000-4000-8000-000000000001', '5b000000-0000-4000-8000-000000000010', current_date - 1, true),
  ('6b000000-0000-4000-8000-000000000002', '5a000000-0000-4000-8000-000000000001', '5b000000-0000-4000-8000-000000000003', current_date - 2, true),
  ('6b000000-0000-4000-8000-000000000002', '5a000000-0000-4000-8000-000000000001', '5b000000-0000-4000-8000-000000000008', current_date - 1, true)
on conflict do nothing;

insert into public.promotion_clicks (campaign_id, community_id, viewer_id, is_demo) values
  ('6b000000-0000-4000-8000-000000000001', '5a000000-0000-4000-8000-000000000001', '5b000000-0000-4000-8000-000000000004', true),
  ('6b000000-0000-4000-8000-000000000002', '5a000000-0000-4000-8000-000000000001', '5b000000-0000-4000-8000-000000000008', true);
