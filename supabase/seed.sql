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
