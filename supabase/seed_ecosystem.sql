-- Fictional demo ecosystem. Re-running this file updates the same stable rows.
-- All cross-community consent here applies only to synthetic sample profiles.

drop table if exists pg_temp.ecosystem_members;
drop table if exists pg_temp.ecosystem_people;
drop table if exists pg_temp.ecosystem_domains;
drop table if exists pg_temp.ecosystem_pairs;
drop table if exists pg_temp.ecosystem_scenarios;
drop sequence if exists pg_temp.ecosystem_person_seq;

create temp table ecosystem_domains (
  idx integer primary key,
  name text not null,
  slug text not null,
  description text not null,
  kind text not null,
  category text not null,
  locality text not null,
  profile_localities text[] not null,
  invite_code text not null,
  parent_idx integer,
  roles text[] not null,
  skills text[] not null,
  services text[] not null,
  products text[] not null,
  interests text[] not null
);

insert into pg_temp.ecosystem_domains values
(1, 'Banyan Grove Apartments', 'sample-banyan-grove', 'A 240-flat society in Jayanagar 4th Block. Ask neighbours, find who can help, and keep good recommendations in one place.', 'residential', 'Residential', 'Jayanagar 4th Block', array['Jayanagar','JP Nagar','Basavanagudi','Malleshwaram'], 'BANYANDEMO', null, array['Apartment resident','Community volunteer','Resident coordinator'], array['Neighbourhood recommendations','Resident group coordination','Community event planning'], array['Apartment move-in guidance','Neighbourhood orientation','Resident event support'], array[]::text[], array['gardening','neighbourhood events','sustainability','home repairs','cycling','parenting']),
(2, 'Real Estate Brokers and Builders Network', 'demo40-02-real-estate', 'Local property professionals compare buyer needs, rentals, construction updates and service referrals across Bengaluru.', 'professional', 'Real estate', 'Bengaluru', array['Indiranagar','Whitefield','Hebbal','Sarjapur Road'], 'DEMO0002', null, array['Property consultant','Rental coordinator','Real estate advisor'], array['Property listing coordination','Buyer requirement mapping','Construction project coordination'], array['Rental search assistance','Property viewing coordination','Site visit planning'], array[]::text[], array['rental homes','property photography','architecture','housing finance','Bengaluru localities','sustainable buildings']),
(3, 'PG and Hostel Owners Association', 'demo40-03-pg-hostels', 'Operators and local housing coordinators exchange practical information about student accommodation and hostel operations.', 'professional', 'PG & hostels', 'Bengaluru', array['Koramangala','BTM Layout','Rajajinagar','Mysuru Road'], 'DEMO0003', null, array['Hostel operator','Student housing coordinator','PG manager'], array['Hostel operations','Tenant coordination','Student housing listings'], array['Student accommodation guidance','PG move-in support','Hostel operations planning'], array['Student room listing'], array['college life','student housing','tenant support','safe commutes','shared kitchens','local transport']),
(4, 'Construction, Architecture and Interiors', 'demo40-04-construction', 'Builders, architects and interior professionals share project expertise, renovation ideas and local supplier recommendations.', 'professional', 'Construction & interiors', 'Bengaluru', array['Whitefield','Sarjapur Road','Yelahanka','JP Nagar'], 'DEMO0004', null, array['Architectural designer','Interior planner','Construction coordinator'], array['Interior space planning','Renovation coordination','Architectural drafting'], array['Home renovation planning','Interior layout review','Project coordination'], array['Furniture sourcing'], array['home renovation','architecture','lighting','sustainable materials','local contractors','interior design']),
(5, 'Home Maintenance and Repair Services', 'demo40-05-home-services', 'Residents and independent tradespeople find practical help with everyday home repairs and maintenance.', 'professional', 'Home services', 'Bengaluru', array['Jayanagar','HSR Layout','Whitefield','Banashankari'], 'DEMO0005', null, array['Local plumber','Home electrician','Appliance repairer'], array['Pipe and fixture repair','Household electrical maintenance','Appliance troubleshooting'], array['Plumber for household pipe and fixture repairs','Home electrical repair visits','Appliance maintenance support'], array[]::text[], array['plumbing','electrical repairs','home maintenance','appliances','home safety','neighbourhood services']),
(6, 'Healthcare Clinics and Practitioners', 'demo40-06-healthcare', 'Clinic teams and neighbourhood care coordinators exchange non-sensitive operational knowledge and local service referrals.', 'professional', 'Healthcare', 'Bengaluru', array['Jayanagar','Indiranagar','Malleshwaram','Yelahanka'], 'DEMO0006', null, array['Clinic coordinator','Healthcare operations professional','Patient support coordinator'], array['Clinic scheduling support','Care coordination','Health information organisation'], array['Clinic operations support','Appointment workflow setup','Patient information desk planning'], array[]::text[], array['community health','clinic operations','wellbeing','patient communication','local care','health education']),
(7, 'Pharmacy and Health Retail Network', 'demo40-07-health-retail', 'Neighbourhood health retailers share sourcing, customer-service practices and local store operations tips.', 'professional', 'Health retail', 'Bengaluru', array['Basavanagudi','Hebbal','BTM Layout','Kengeri'], 'DEMO0007', null, array['Health retail operator','Pharmacy store manager','Wellness shop owner'], array['Health retail inventory','Store operations','Customer service planning'], array['Health retail setup advice','Inventory workflow support','Local store service planning'], array['Wellness essentials'], array['community wellbeing','retail operations','inventory planning','customer service','healthy living','local shops']),
(8, 'Fitness Trainers and Sports Communities', 'demo40-08-fitness', 'Local trainers, sports organisers and residents share accessible fitness sessions and activity recommendations.', 'interest', 'Fitness & sports', 'Bengaluru', array['Cubbon Park','JP Nagar','Koramangala','Yelahanka'], 'DEMO0008', null, array['Fitness session host','Yoga instructor','Community sports organiser'], array['Group activity planning','Yoga session facilitation','Beginner fitness guidance'], array['Neighbourhood group fitness sessions','Yoga class coordination','Community sports activities'], array[]::text[], array['yoga','running','badminton','walking groups','strength training','sports events']),
(9, 'Tutors and Education Professionals', 'demo40-09-tutors', 'Tutors and education professionals connect families with subject support, classes and learning resources.', 'professional', 'Tutors & education', 'Bengaluru', array['Basavanagudi','Jayanagar','Mysuru Road','Malleshwaram'], 'DEMO0009', null, array['Subject tutor','Learning support teacher','Education coordinator'], array['Mathematics tutoring','Science lesson planning','Study group facilitation'], array['After-school tutoring','Exam preparation sessions','Small-group learning support'], array[]::text[], array['tutoring','exam preparation','reading','science learning','school activities','study groups']),
(10, 'Bengaluru Campus Builders', 'sample-rvce-learners', 'Students and alumni sharing internship leads, study groups, and project help.', 'professional', 'College & campus', 'Mysuru Road', array['Mysuru Road','Koramangala','Electronic City','Yelahanka'], 'CAMPUSDEMO', null, array['College student','Campus club organiser','Student project contributor'], array['Peer learning','Campus event planning','Student project coordination'], array['Peer study sessions','Campus club event support','Student portfolio review'], array[]::text[], array['campus clubs','internships','peer learning','student projects','volunteering','career skills']),
(11, 'Software Developers and IT Professionals', 'demo40-11-software', 'Developers and IT professionals share practical product, web and cloud engineering expertise with local organisations.', 'professional', 'Software & IT', 'Bengaluru', array['Whitefield','Indiranagar','Koramangala','Electronic City'], 'DEMO0011', null, array['Full-stack developer','Cloud engineer','Software consultant'], array['E-commerce website development','Web application engineering','Cloud deployment planning'], array['E-commerce website development for small retailers','Small-business web application setup','Cloud hosting configuration support'], array[]::text[], array['software engineering','cloud computing','e-commerce','open source','product building','developer meetups']),
(12, 'AI and Data Science Professionals', 'demo40-12-ai-data', 'Data practitioners and AI builders discuss useful applications, responsible experimentation and practical analytics.', 'professional', 'AI & data science', 'Bengaluru', array['Indiranagar','Whitefield','Koramangala','HSR Layout'], 'DEMO0012', null, array['Data analyst','Applied AI builder','Machine learning engineer'], array['Data analysis','Applied AI prototyping','Dashboard design'], array['Small-data reporting setup','Applied AI prototype planning','Analytics workflow support'], array[]::text[], array['data visualisation','machine learning','responsible AI','analytics','product experiments','Python learning']),
(13, 'Cybersecurity Professionals and Consultants', 'demo40-13-security', 'Defensive security practitioners share awareness resources, risk-management experience and safe security review referrals.', 'professional', 'Cybersecurity', 'Bengaluru', array['Electronic City','Whitefield','Indiranagar','Yelahanka'], 'DEMO0013', null, array['Security awareness facilitator','Application security analyst','Risk coordinator'], array['Security awareness planning','Defensive application review','Security policy coordination'], array['Small-business security review','Security awareness workshop','Defensive risk checklist support'], array[]::text[], array['security awareness','privacy','risk management','secure development','incident readiness','digital safety']),
(14, 'Product Designers and UX Professionals', 'demo40-14-design', 'Product and experience designers exchange research methods, prototyping help and thoughtful interface feedback.', 'professional', 'Product & UX design', 'Bengaluru', array['Indiranagar','Koramangala','HSR Layout','Whitefield'], 'DEMO0014', null, array['Product designer','UX researcher','Interface designer'], array['User experience design','Product prototyping','Usability research'], array['Product interface review','Prototype design support','User research planning'], array[]::text[], array['design systems','user research','prototyping','accessibility','product strategy','visual design']),
(15, 'Video Editors and Content Creators', 'demo40-15-video', 'Creators and editors share production skills, collaboration opportunities and practical advice for online video.', 'professional', 'Video & content', 'Bengaluru', array['Koramangala','Indiranagar','Whitefield','Jayanagar'], 'DEMO0015', null, array['YouTube video editor','Short-form video editor','Content producer'], array['YouTube video editing','Short-form video editing','Video production planning'], array['YouTube video editing for local creators','Reels editing and captions','Creator video workflow support'], array[]::text[], array['video editing','YouTube','storytelling','creator tools','short-form video','music production']),
(16, 'Weekend Shutterbugs', 'sample-weekend-shutterbugs', 'Photo walks in Lalbagh, Cubbon Park and beyond. All skill levels.', 'interest', 'Photography', 'Bengaluru', array['Basavanagudi','Jayanagar','Cubbon Park','Indiranagar'], 'SHUTTERDEMO', null, array['Property photographer','Event photographer','Portrait photographer'], array['Property photography','Event photo coverage','Portrait photography'], array['Property photography and walkthroughs for brokers','Small event photo coverage','Product photography sessions'], array[]::text[], array['photography','photo walks','visual storytelling','camera gear','architecture','creative meetups']),
(17, 'Digital Marketing and Advertising', 'demo40-17-marketing', 'Marketing practitioners and local businesses share practical campaigns, content planning and audience insights.', 'professional', 'Digital marketing', 'Bengaluru', array['Koramangala','Indiranagar','HSR Layout','Whitefield'], 'DEMO0017', null, array['Social media strategist','Digital marketing planner','Content marketer'], array['Instagram marketing','Local campaign planning','Social content strategy'], array['Instagram marketing for local restaurants','Small-business campaign planning','Social media content calendar setup'], array[]::text[], array['Instagram marketing','local business','brand storytelling','content planning','advertising','customer discovery']),
(18, 'Legal Professionals and Advisors', 'demo40-18-legal', 'Legal and compliance professionals exchange general practice knowledge and help community members find appropriate advice.', 'professional', 'Legal services', 'Bengaluru', array['Indiranagar','Malleswaram','Jayanagar','Whitefield'], 'DEMO0018', null, array['Legal operations coordinator','Compliance professional','Document workflow advisor'], array['Document organisation','Compliance workflow planning','Contract administration'], array['Small-business document workflow setup','Compliance process review','Legal referral coordination'], array[]::text[], array['compliance','small business','document workflows','consumer awareness','contracts','professional learning']),
(19, 'Chartered Accountants and Tax Professionals', 'demo40-19-accounting', 'Accounts and tax professionals share small-business finance practices and routes to qualified local support.', 'professional', 'Accounting & tax', 'Bengaluru', array['Jayanagar','Indiranagar','Electronic City','Malleshwaram'], 'DEMO0019', null, array['Small-business accountant','Accounts professional','Tax practice coordinator'], array['Bookkeeping','Tax document preparation','Business accounts organisation'], array['Accounting and monthly bookkeeping for startups','Small-business accounts setup','Tax document preparation support'], array[]::text[], array['bookkeeping','startup finance','GST information','small business','tax preparation','financial literacy']),
(20, 'Indiranagar Founders & Makers', 'sample-indiranagar-founders', 'Early-stage founders, designers, and engineers in east Bengaluru.', 'professional', 'Startups & founders', 'Indiranagar', array['Koramangala','Indiranagar','HSR Layout','Whitefield'], 'FOUNDERDEMO', null, array['Early-stage founder','Startup operations lead','Product entrepreneur'], array['Startup operations','Product discovery','Founder community building'], array['Early-stage product feedback','Startup operations planning','Founder peer sessions'], array[]::text[], array['startup building','product discovery','customer interviews','fundraising basics','team building','local entrepreneurship']),
(21, 'Investors and Business Networking', 'demo40-21-investors', 'A sample networking circle for founders, business operators and people interested in responsible local investment.', 'professional', 'Business networking', 'Bengaluru', array['Indiranagar','Koramangala','Whitefield','Electronic City'], 'DEMO0021', null, array['Business network host','Founder relations coordinator','Small-business operator'], array['Business introductions','Pitch presentation feedback','Network event planning'], array['Founder networking sessions','Pitch practice facilitation','Business community event support'], array[]::text[], array['entrepreneurship','business networking','local enterprises','pitch practice','startup learning','responsible investing']),
(22, 'Fashion and Apparel Retailers', 'demo40-22-fashion', 'Independent apparel sellers and fashion businesses share merchandising ideas, sourcing experience and customer discovery.', 'professional', 'Fashion retail', 'Bengaluru', array['Chickpet','Jayanagar','Malleshwaram','Indiranagar'], 'DEMO0022', null, array['Apparel retailer','Garment merchandiser','Fashion reseller'], array['Apparel merchandising','Clothing retail operations','Fashion product photography'], array['Apparel sourcing coordination','Retail display planning','Online clothing catalogue setup'], array['Handloom and apparel sourcing'], array['fashion retail','handloom','local makers','merchandising','sustainable clothing','online storefronts']),
(23, 'Footwear and Accessories Retailers', 'demo40-23-footwear', 'Footwear and accessories sellers exchange retail operations tips, local sourcing knowledge and useful business contacts.', 'professional', 'Footwear & accessories', 'Bengaluru', array['Chickpet','Jayanagar','Banashankari','Yelahanka'], 'DEMO0023', null, array['Footwear shop owner','Accessories retailer','Retail merchandising associate'], array['Footwear retail operations','Accessories merchandising','Retail inventory planning'], array['Footwear catalogue setup','Accessories display planning','Retail inventory workflow support'], array['Footwear and accessories'], array['footwear retail','accessories','local sourcing','shop displays','inventory','small business']),
(24, 'Grocery and FMCG Retailers', 'demo40-24-grocery', 'Neighbourhood grocery and FMCG businesses share practical sourcing, inventory and local delivery knowledge.', 'professional', 'Grocery & FMCG', 'Bengaluru', array['Jayanagar','HSR Layout','Whitefield','Kengeri'], 'DEMO0024', null, array['Grocery retailer','FMCG shop operator','Local distributor'], array['Grocery inventory planning','FMCG retail operations','Local delivery coordination'], array['Grocery sourcing coordination','Neighbourhood delivery planning','Retail stock workflow support'], array['Packaged grocery essentials'], array['grocery retail','FMCG','local suppliers','neighbourhood delivery','inventory planning','food sourcing']),
(25, 'Tiffin Services and Home Food Businesses', 'demo40-25-tiffin', 'Home cooks and tiffin operators share menu planning, food business practices and local customer discovery.', 'professional', 'Tiffin & home food', 'Bengaluru', array['Jayanagar','BTM Layout','HSR Layout','Basavanagudi'], 'DEMO0025', null, array['Tiffin service operator','Home cook','Food business coordinator'], array['Tiffin menu planning','Home food operations','Food packaging coordination'], array['Weekly tiffin service planning','Home food order coordination','Food packaging workflow support'], array['Home-style meal boxes'], array['home cooking','tiffin services','regional food','food packaging','meal planning','local ingredients']),
(26, 'Restaurants and Cafes', 'demo40-26-restaurants', 'Restaurant and cafe operators exchange useful supplier referrals, customer experience ideas and practical operating tips.', 'professional', 'Restaurants & cafes', 'Bengaluru', array['Indiranagar','Koramangala','Jayanagar','Whitefield'], 'DEMO0026', null, array['Cafe operator','Restaurant manager','Food service entrepreneur'], array['Restaurant operations','Menu planning','Customer service workflow'], array['Cafe operations planning','Restaurant menu review','Local supplier coordination'], array['Cafe and restaurant meals'], array['restaurant operations','cafes','local suppliers','menu planning','customer experience','food entrepreneurship']),
(27, 'Bengaluru Two-Wheeler Exchange', 'sample-two-wheeler-exchange', 'Buy, sell and service scooters and bikes across south Bengaluru.', 'marketplace', 'Automotive & EV', 'South Bengaluru', array['JP Nagar','Banashankari','Electronic City','Yelahanka'], 'WHEELSDEMO', null, array['Vehicle service operator','EV mobility coordinator','Automobile technician'], array['Two-wheeler maintenance','EV service coordination','Vehicle inspection planning'], array['Two-wheeler maintenance support','EV charging information','Vehicle service coordination'], array['Used scooter listings'], array['electric vehicles','two-wheelers','vehicle maintenance','cycling','local mobility','road safety']),
(28, 'Secondhand Goods and Resale Marketplace', 'demo40-28-resale', 'Local buyers and resellers exchange practical knowledge about pre-owned goods, reuse and responsible selling.', 'marketplace', 'Secondhand & resale', 'Bengaluru', array['Jayanagar','Koramangala','Mysuru Road','Malleshwaram'], 'DEMO0028', null, array['Pre-owned goods reseller','Community swap organiser','Reuse marketplace seller'], array['Pre-owned item listing','Responsible resale','Community exchange coordination'], array['Pre-owned goods listing support','Neighbourhood swap event planning','Reuse marketplace setup'], array['Pre-owned household goods'], array['secondhand goods','reuse','local swaps','repair and reuse','responsible selling','community exchange']),
(29, 'Logistics and Delivery Services', 'demo40-29-logistics', 'Local delivery operators and business owners share last-mile logistics, distribution and route-planning knowledge.', 'professional', 'Logistics & delivery', 'Bengaluru', array['Yeshwanthpur','Peenya','Kengeri','Whitefield'], 'DEMO0029', null, array['Local delivery operator','Distribution coordinator','Last-mile logistics planner'], array['Local transport and distribution','Last-mile route planning','Small-business dispatch coordination'], array['Local transport and distribution for farms','Neighbourhood delivery coordination','Small-business dispatch planning'], array['Local delivery capacity'], array['local transport','distribution','last-mile delivery','route planning','farm logistics','small business']),
(30, 'Agriculture, Dairy and Agritech', 'demo40-30-agriculture', 'Farmers, dairy operators and agritech practitioners share practical local knowledge about sourcing and distribution.', 'professional', 'Agriculture & dairy', 'Bengaluru', array['Ramanagara','Devanahalli','Nelamangala','Hoskote'], 'DEMO0030', null, array['Farmer','Dairy business operator','Agriculture coordinator','Farm supply planner'], array['Dairy sourcing coordination','Farm supply planning','Agritech operations'], array['Farm-to-market coordination','Dairy supply planning','Agriculture operations support'], array['Local dairy products'], array['dairy farming','agriculture','farm supplies','food distribution','sustainable farming','agritech']),
(31, 'Whitefield Apartment Residents Network', 'demo40-31-whitefield-residents', 'Whitefield residents share area-specific recommendations, apartment move-in guidance and neighbourhood activities.', 'residential', 'Residential', 'Whitefield', array['Whitefield','ITPL','Kadugodi'], 'DEMO0031', 1, array['Whitefield resident','Apartment volunteer','Resident coordinator'], array['Resident coordination','Neighbourhood recommendations','Community event planning'], array['Whitefield move-in guidance','Apartment resident support','Neighbourhood event coordination'], array[]::text[], array['Whitefield events','apartment life','home services','school transport','gardening','community safety']),
(32, 'HSR Layout Apartment Communities', 'demo40-32-hsr-residents', 'HSR Layout residents connect around nearby services, family activities and practical apartment community knowledge.', 'residential', 'Residential', 'HSR Layout', array['HSR Layout','Sector 2','Sector 7'], 'DEMO0032', 1, array['HSR resident','Apartment community volunteer','Neighbourhood organiser'], array['Resident group coordination','Family activity planning','Local recommendations'], array['HSR neighbourhood orientation','Apartment move-in support','Resident activity coordination'], array[]::text[], array['HSR Layout','family activities','home maintenance','local shops','cycling','sustainability']),
(33, 'North Bengaluru Real Estate Professionals', 'demo40-33-north-real-estate', 'North Bengaluru property professionals share local market context, rental needs and development coordination experience.', 'professional', 'Real estate', 'North Bengaluru', array['Hebbal','Yelahanka','Devanahalli'], 'DEMO0033', 2, array['North Bengaluru property consultant','Rental coordinator','Development liaison'], array['North Bengaluru property listings','Rental requirement mapping','Site visit coordination'], array['North Bengaluru rental search support','Property viewing coordination','Local development information'], array[]::text[], array['Hebbal rentals','Yelahanka property','property photography','construction','local commute','housing needs']),
(34, 'Bengaluru College-Corridor PG and Hostels', 'demo40-34-college-pg', 'Student accommodation operators around Bengaluru college corridors exchange practical housing and move-in information.', 'professional', 'PG & hostels', 'Bengaluru', array['Mysuru Road','Koramangala','Electronic City'], 'DEMO0034', 3, array['College-corridor PG operator','Student housing host','Hostel community coordinator'], array['Student housing coordination','PG listing updates','Hostel operations'], array['Student move-in guidance','College-corridor accommodation support','Hostel operations planning'], array['Student room listing'], array['student accommodation','college commute','shared rooms','PG operations','campus life','local transport']),
(35, 'South Bengaluru Home Services Network', 'demo40-35-south-home-services', 'Home service providers and residents in south Bengaluru coordinate reliable everyday maintenance and repair referrals.', 'professional', 'Home services', 'South Bengaluru', array['Jayanagar','JP Nagar','Banashankari'], 'DEMO0035', 5, array['South Bengaluru plumber','Home electrical repairer','Local maintenance provider'], array['Plumbing maintenance','Electrical repair coordination','Home appliance troubleshooting'], array['South Bengaluru plumbing visits','Electrical maintenance support','Appliance repair coordination'], array[]::text[], array['plumbing','electrical repairs','home services','appliances','local referrals','home maintenance']),
(36, 'Software Freelancers and Cloud Developers', 'demo40-36-cloud-developers', 'Independent developers and cloud practitioners share practical collaboration opportunities and small-business technology support.', 'professional', 'Software & IT', 'Bengaluru', array['Whitefield','Koramangala','Indiranagar','HSR Layout'], 'DEMO0036', 11, array['Freelance web developer','Cloud deployment consultant','Independent software engineer'], array['Small-business web development','Cloud deployment planning','E-commerce integration'], array['Freelance web application development','Cloud deployment support','Retail e-commerce setup'], array[]::text[], array['freelancing','cloud computing','e-commerce','independent work','software projects','developer community']),
(37, 'AI/ML Builders and Applied AI Startups', 'demo40-37-ai-builders', 'AI builders and early teams share grounded experimentation, analytics use cases and responsible prototype feedback.', 'professional', 'AI & data science', 'Bengaluru', array['Indiranagar','Koramangala','Whitefield','HSR Layout'], 'DEMO0037', 12, array['Applied AI founder','Machine learning practitioner','Data product builder'], array['Applied AI prototype planning','Data product analysis','Responsible AI evaluation'], array['Applied AI prototype support','Small business data analysis','AI product experiment planning'], array[]::text[], array['applied AI','machine learning','data products','responsible AI','startup experiments','analytics']),
(38, 'Bengaluru YouTubers and Video Production', 'demo40-38-video-creators', 'Bengaluru creators, editors and small production teams connect around video workflows and collaborative projects.', 'professional', 'Video & content', 'Bengaluru', array['Koramangala','Indiranagar','Jayanagar','Whitefield'], 'DEMO0038', 15, array['YouTube creator','Video production editor','Short-form content producer'], array['YouTube production','Short-form video editing','Video storytelling'], array['YouTube video editing and production','Creator short-form editing','Small video shoot coordination'], array[]::text[], array['YouTube','video editing','creator collaborations','short-form video','storytelling','production planning']),
(39, 'Retailers, Wholesalers and Distributors Network', 'demo40-39-retail-distribution', 'Retailers and distributors share local sourcing, packaging and wholesale coordination knowledge for small businesses.', 'professional', 'Grocery & FMCG', 'Bengaluru', array['Chickpet','Yeshwanthpur','Jayanagar','Peenya'], 'DEMO0039', 24, array['Retail wholesaler','Local distribution coordinator','Small-business supplier'], array['Food packaging and wholesale distribution','Retail supply coordination','Wholesale order planning'], array['Food packaging and wholesale distribution introductions','Retailer sourcing coordination','Wholesale delivery planning'], array['Food packaging supplies'], array['wholesale distribution','food packaging','retail sourcing','small business','local suppliers','inventory']),
(40, 'Cloud Kitchens and Food Entrepreneurs', 'demo40-40-cloud-kitchens', 'Cloud kitchens and food entrepreneurs exchange practical advice on sourcing, menus, packaging and local distribution.', 'professional', 'Tiffin & home food', 'Bengaluru', array['BTM Layout','HSR Layout','Koramangala','Jayanagar'], 'DEMO0040', 25, array['Cloud kitchen operator','Food entrepreneur','Meal delivery coordinator'], array['Cloud kitchen operations','Food packaging planning','Meal delivery coordination'], array['Cloud kitchen setup support','Food packaging workflow planning','Meal delivery coordination'], array['Regional meal boxes'], array['cloud kitchens','food packaging','local ingredients','meal delivery','food entrepreneurship','retail opportunities']);

alter table pg_temp.ecosystem_domains
  add column category_slug text not null default 'other',
  add column member_count integer not null default 0,
  add column community_id uuid;

update pg_temp.ecosystem_domains
set category_slug = case idx
  when 5 then 'home-repair' when 35 then 'home-repair'
  when 6 then 'health' when 7 then 'health'
  when 8 then 'beauty'
  when 9 then 'tutors' when 10 then 'tutors' when 34 then 'tutors'
  when 11 then 'tech-help' when 12 then 'tech-help' when 13 then 'tech-help'
  when 36 then 'tech-help' when 37 then 'tech-help'
  when 14 then 'creative' when 15 then 'creative' when 16 then 'creative'
  when 17 then 'creative' when 38 then 'creative'
  when 22 then 'buy-sell' when 23 then 'buy-sell' when 28 then 'buy-sell' when 39 then 'buy-sell'
  when 24 then 'food' when 25 then 'food' when 26 then 'food' when 30 then 'food' when 40 then 'food'
  when 27 then 'vehicles'
  else 'other'
end,
community_id = (
  '5a000000-0000-4000-8000-' ||
  lpad((case idx when 1 then 1 when 10 then 4 when 16 then 3 when 20 then 5 when 27 then 2 else idx + 100 end)::text, 12, '0')
)::uuid;

create temp table ecosystem_pairs (pair_no integer primary key, first_idx integer not null, second_idx integer not null);
insert into pg_temp.ecosystem_pairs values
  (1,1,5),(2,2,4),(3,3,10),(4,6,7),(5,8,9),
  (6,11,13),(7,12,20),(8,14,17),(9,15,16),(10,18,19),
  (11,21,22),(12,23,24),(13,25,26),(14,27,28),(15,29,30);

create temp table ecosystem_people (
  person_no integer primary key,
  user_id uuid not null unique,
  domain_idx integer not null,
  locality text not null
);
create temp table ecosystem_members (
  domain_idx integer not null,
  user_id uuid not null,
  person_no integer not null,
  primary key (domain_idx, user_id)
);
create sequence pg_temp.ecosystem_person_seq start with 1001;

create or replace function pg_temp.create_ecosystem_person(p_domain integer, p_locality text)
returns table (person_no integer, user_id uuid)
language plpgsql as $$
declare
  v_domain record;
  v_no integer;
  v_idx integer;
  v_first text;
  v_last text;
  v_name text;
  v_role text;
  v_skill text;
  v_service text;
  v_product text;
  v_interest text;
  v_interest_count integer;
  v_interest_label text;
  v_id uuid;
  v_offer_id uuid;
  v_offer_kind public.offering_kind;
  v_first_names text[] := array[
    'Aarav','Aditi','Akash','Amara','Ananya','Arjun','Avani','Dev','Diya','Farhan',
    'Gauri','Ishaan','Jaya','Kabir','Kavya','Kiran','Lakshmi','Maya','Meera','Mohan',
    'Nisha','Nikhil','Pooja','Priya','Rahul','Rohan','Sana','Sameer','Shreya','Tara',
    'Varun','Vikram','Yash','Zara','Asha','Neel','Rhea','Sanjay','Ira','Naveen'
  ];
  v_last_names text[] := array[
    'Rao','Nair','Menon','Sharma','Iyer','Hegde','Kulkarni','Joshi','Reddy','Pillai',
    'Das','Patel','Khan','Bhat','Desai','Kapoor','Shetty','Dutta','Mehta','Naidu',
    'Saxena','Ghosh','Thomas','Fernandes','Chowdhury','Mishra','Verma','Bose','Sood','Rangan',
    'Chatterjee','Bhaskar','Ahuja','Iyengar','Kale','Chandra','Bhandari','Srinivasan','Nandakumar','Mukherjee'
  ];
begin
  select * into strict v_domain from pg_temp.ecosystem_domains where idx = p_domain;
  v_no := nextval('pg_temp.ecosystem_person_seq'::regclass)::integer;
  v_idx := v_no - 1001;
  v_first := v_first_names[(v_idx % array_length(v_first_names, 1)) + 1];
  v_last := v_last_names[((v_idx / array_length(v_first_names, 1)) % array_length(v_last_names, 1)) + 1];
  v_name := v_first || ' ' || v_last;
  v_role := v_domain.roles[((v_idx + p_domain) % array_length(v_domain.roles, 1)) + 1];
  v_skill := v_domain.skills[((v_idx + p_domain) % array_length(v_domain.skills, 1)) + 1];
  v_service := v_domain.services[((v_idx + p_domain * 2) % array_length(v_domain.services, 1)) + 1];
  v_id := ('5b000000-0000-4000-8000-' || lpad(v_no::text, 12, '0'))::uuid;

  insert into auth.users (
    instance_id, id, aud, role, email, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change, is_anonymous
  ) values (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated',
    'ecosystem-' || v_no || '@sample.grply.invalid', now(),
    '{"provider":"email","providers":["email"],"sample":true,"ecosystem":true}'::jsonb,
    jsonb_build_object('full_name', v_name, 'sample', true),
    now() - interval '30 days', now(), '', '', '', '', false
  )
  on conflict (id) do update
    set email = excluded.email,
        raw_app_meta_data = excluded.raw_app_meta_data,
        raw_user_meta_data = excluded.raw_user_meta_data,
        is_anonymous = false;

  update public.profiles
  set display_name = v_name,
      headline = left(v_role || ' · ' || v_skill, 80),
      locality = left(p_locality, 60),
      bio = left(case v_no % 4
        when 0 then format(
          '%s works across %s and %s from %s, Bengaluru. Enjoys exchanging practical ideas with neighbours and local teams.',
          v_role, v_skill, v_service, p_locality
        )
        when 1 then format(
          'Based in %s, Bengaluru, %s helps people with %s and %s. Prefers clear plans, useful advice and collaborative work.',
          p_locality, v_role, v_service, v_skill
        )
        when 2 then format(
          '%s in %s brings hands-on experience in %s, with a special interest in %s and sharing what works locally.',
          v_role, p_locality, v_skill, v_service
        )
        else format(
          'From %s, Bengaluru, %s focuses on %s. Also works on %s and is keen to learn from the wider community.',
          p_locality, v_role, v_skill, v_service
        )
      end, 500),
      onboarded_at = now() - interval '29 days',
      discoverable = true
  where id = v_id;

  insert into public.offerings (id, user_id, kind, label, category_slug, note, service_area, visibility)
  values (
    ('5d000000-0000-4000-8000-' || lpad((v_no * 10 + 1)::text, 12, '0'))::uuid,
    v_id, 'skill', left(v_skill, 60), v_domain.category_slug, 'Shared by a fictional sample profile.', left(p_locality, 80), 'external'
  )
  on conflict (id) do update
    set label = excluded.label, category_slug = excluded.category_slug, note = excluded.note,
        service_area = excluded.service_area, visibility = excluded.visibility, is_active = true;

  insert into public.offerings (id, user_id, kind, label, category_slug, note, service_area, visibility)
  values (
    ('5d000000-0000-4000-8000-' || lpad((v_no * 10 + 2)::text, 12, '0'))::uuid,
    v_id, 'service', left(v_service, 60), v_domain.category_slug, 'Fictional demo service; availability is not verified.', left(p_locality, 80), 'external'
  )
  on conflict (id) do update
    set label = excluded.label, category_slug = excluded.category_slug, note = excluded.note,
        service_area = excluded.service_area, visibility = excluded.visibility, is_active = true;

  if cardinality(v_domain.products) > 0 and v_no % 4 = 0 then
    v_product := v_domain.products[((v_idx + p_domain) % array_length(v_domain.products, 1)) + 1];
    insert into public.offerings (id, user_id, kind, label, category_slug, note, service_area, visibility)
    values (
      ('5d000000-0000-4000-8000-' || lpad((v_no * 10 + 3)::text, 12, '0'))::uuid,
      v_id, 'product', left(v_product, 60), v_domain.category_slug, 'Fictional sample listing; not an actual offer.', left(p_locality, 80), 'external'
    )
    on conflict (id) do update
      set label = excluded.label, category_slug = excluded.category_slug, note = excluded.note,
          service_area = excluded.service_area, visibility = excluded.visibility, is_active = true;
  end if;

  v_interest_count := 3 + (v_no % 4);
  for v_idx in 1..v_interest_count loop
    v_interest_label := v_domain.interests[((v_no + v_idx - 2) % array_length(v_domain.interests, 1)) + 1];
    v_offer_id := ('5d000000-0000-4000-8000-' || lpad((v_no * 10 + 4 + v_idx)::text, 12, '0'))::uuid;
    insert into public.offerings (id, user_id, kind, label, category_slug, note, visibility)
    values (v_offer_id, v_id, 'interest', left(v_interest_label, 60), null, null, 'community')
    on conflict (id) do update
      set label = excluded.label, category_slug = null, note = null, visibility = 'community', is_active = true;
  end loop;

  return query select v_no, v_id;
end;
$$;

do $$
declare
  v_domain record;
  v_pair record;
  v_count integer;
  v_slot integer;
  v_person record;
  v_user_id uuid;
  v_person_no integer;
  v_shared uuid[];
  v_parent_members uuid[];
  v_parent_offset integer;
begin
  perform setseed(0.314159);
  for v_domain in select idx from pg_temp.ecosystem_domains order by idx loop
    update pg_temp.ecosystem_domains
    set member_count = 36 + floor(random() * 25)::integer
    where idx = v_domain.idx;
  end loop;
end;
$$;

insert into public.communities (
  id, slug, name, description, kind, locality, city, invite_code,
  discovery_policy, allow_name_external, is_sample
)
select community_id, slug, name, description, kind, locality, 'Bengaluru', invite_code,
       'opted_in', true, true
from pg_temp.ecosystem_domains
on conflict (id) do update
set slug = excluded.slug,
    name = excluded.name,
    description = excluded.description,
    kind = excluded.kind,
    locality = excluded.locality,
    city = excluded.city,
    invite_code = excluded.invite_code,
    discovery_policy = 'opted_in',
    allow_name_external = true,
    is_sample = true;

insert into private.sample_community_catalog (community_id, category)
select community_id, category
from pg_temp.ecosystem_domains
on conflict (community_id) do update
set category = excluded.category;

do $$
declare
  v_pair record;
  v_domain record;
  v_user_id uuid;
  v_person record;
  v_person_no integer;
  v_shared uuid[];
  v_parent_members uuid[];
  v_existing_count integer;
  v_parent_offset integer;
  v_slot integer;
  v_domain_idx integer;
  v_generated_shared integer;
  v_profile_locality text;
  v_target_count integer;
begin
  for v_pair in select * from pg_temp.ecosystem_pairs order by pair_no loop
    select coalesce(array_agg(distinct m.user_id order by m.user_id), array[]::uuid[])
    into v_shared
    from public.memberships m
    join public.communities c on c.id = m.community_id
    join auth.users u on u.id = m.user_id
    where c.id in (
      select community_id from pg_temp.ecosystem_domains where idx in (v_pair.first_idx, v_pair.second_idx)
    )
      and c.is_sample
      and u.raw_app_meta_data ->> 'sample' = 'true'
      and coalesce(u.raw_app_meta_data ->> 'ecosystem', 'false') <> 'true';

    foreach v_user_id in array v_shared loop
      v_person_no := right(v_user_id::text, 12)::integer;
      insert into pg_temp.ecosystem_members (domain_idx, user_id, person_no)
      values (v_pair.first_idx, v_user_id, v_person_no), (v_pair.second_idx, v_user_id, v_person_no)
      on conflict do nothing;
    end loop;

    v_generated_shared := greatest(0, 30 - cardinality(v_shared));
    for v_slot in 1..v_generated_shared loop
      v_domain_idx := case when v_slot % 2 = 1 then v_pair.first_idx else v_pair.second_idx end;
      select * into strict v_domain from pg_temp.ecosystem_domains where idx = v_domain_idx;
      v_profile_locality := v_domain.profile_localities[((v_slot - 1) % array_length(v_domain.profile_localities, 1)) + 1];
      select * into strict v_person from pg_temp.create_ecosystem_person(v_domain_idx, v_profile_locality);
      insert into pg_temp.ecosystem_people (person_no, user_id, domain_idx, locality)
      values (v_person.person_no, v_person.user_id, v_domain_idx, v_profile_locality);
      insert into pg_temp.ecosystem_members (domain_idx, user_id, person_no)
      values
        (v_pair.first_idx, v_person.user_id, v_person.person_no),
        (v_pair.second_idx, v_person.user_id, v_person.person_no);
      v_shared := array_append(v_shared, v_person.user_id);
    end loop;

    for v_domain_idx in select unnest(array[v_pair.first_idx, v_pair.second_idx]) loop
      select * into strict v_domain from pg_temp.ecosystem_domains where idx = v_domain_idx;
      v_target_count := greatest(v_domain.member_count, cardinality(v_shared));
      update pg_temp.ecosystem_domains set member_count = v_target_count where idx = v_domain_idx;

      for v_slot in 1..(v_target_count - cardinality(v_shared)) loop
        v_profile_locality := v_domain.profile_localities[((v_slot - 1) % array_length(v_domain.profile_localities, 1)) + 1];
        select * into strict v_person from pg_temp.create_ecosystem_person(v_domain_idx, v_profile_locality);
        insert into pg_temp.ecosystem_people (person_no, user_id, domain_idx, locality)
        values (v_person.person_no, v_person.user_id, v_domain_idx, v_profile_locality);
        insert into pg_temp.ecosystem_members (domain_idx, user_id, person_no)
        values (v_domain_idx, v_person.user_id, v_person.person_no);
      end loop;
    end loop;
  end loop;

  for v_domain in
    select * from pg_temp.ecosystem_domains where parent_idx is not null order by idx
  loop
    select coalesce(array_agg(user_id order by person_no), array[]::uuid[])
    into v_parent_members
    from pg_temp.ecosystem_members
    where domain_idx = v_domain.parent_idx;

    v_parent_offset := (v_domain.idx * 7) % cardinality(v_parent_members);
    for v_slot in 1..20 loop
      v_user_id := v_parent_members[((v_parent_offset + v_slot - 1) % cardinality(v_parent_members)) + 1];
      v_person_no := right(v_user_id::text, 12)::integer;
      insert into pg_temp.ecosystem_members (domain_idx, user_id, person_no)
      values (v_domain.idx, v_user_id, v_person_no);
    end loop;

    for v_slot in 1..(v_domain.member_count - 20) loop
      v_profile_locality := v_domain.profile_localities[((v_slot - 1) % array_length(v_domain.profile_localities, 1)) + 1];
      select * into strict v_person from pg_temp.create_ecosystem_person(v_domain.idx, v_profile_locality);
      insert into pg_temp.ecosystem_people (person_no, user_id, domain_idx, locality)
      values (v_person.person_no, v_person.user_id, v_domain.idx, v_profile_locality);
      insert into pg_temp.ecosystem_members (domain_idx, user_id, person_no)
      values (v_domain.idx, v_person.user_id, v_person.person_no);
    end loop;
  end loop;
end;
$$;

insert into public.memberships (community_id, user_id, role, discoverable_externally)
select d.community_id, m.user_id, 'member', true
from pg_temp.ecosystem_members m
join pg_temp.ecosystem_domains d on d.idx = m.domain_idx
on conflict (community_id, user_id) do update
set discoverable_externally = true;

update public.profiles p
set discoverable = true
from auth.users u
where p.id = u.id
  and u.raw_app_meta_data ->> 'sample' = 'true'
  and exists (
    select 1 from public.memberships m
    join public.communities c on c.id = m.community_id
    where m.user_id = p.id and c.is_sample
  );

insert into public.offerings (id, user_id, kind, label, category_slug, note, service_area, visibility)
select
  ('5d000000-0000-4000-8000-' ||
   lpad((800000000000 + right(p.id::text, 12)::bigint * 10 + extra.slot)::text, 12, '0'))::uuid,
  p.id,
  case when extra.slot = 1 then 'skill'::public.offering_kind else 'service'::public.offering_kind end,
  case right(p.id::text, 12)::integer
    when 6 then case when extra.slot = 1 then 'Peer Python learning sessions' else 'Student project help' end
    when 7 then case when extra.slot = 1 then 'New-parent support discussions' else 'Non-clinical first-aid information sharing' end
    when 9 then case when extra.slot = 1 then 'Beginner yoga session planning' else 'Group wellness session coordination' end
    when 10 then case when extra.slot = 1 then 'Home layout feedback' else 'Renovation planning support' end
    when 11 then case when extra.slot = 1 then 'Weekly tiffin service planning' else 'Home-style meal preparation' end
    when 22 then case when extra.slot = 1 then 'Two-wheeler maintenance advice' else 'Doorstep vehicle service coordination' end
    when 23 then case when extra.slot = 1 then 'Event photography planning' else 'Photo editing for local events' end
    else case when extra.slot = 1 then 'Neighbourhood knowledge sharing' else 'Local community support' end
  end,
  'other',
  'Fictional sample offering; no credential or availability is verified.',
  p.locality,
  'external'
from public.profiles p
join auth.users u on u.id = p.id
cross join lateral (
  select greatest(0, 2 - count(*)::integer) as missing
  from public.offerings o
  where o.user_id = p.id and o.kind <> 'interest'
) gap
cross join lateral generate_series(1, gap.missing) as extra(slot)
where u.raw_app_meta_data ->> 'sample' = 'true'
  and exists (
    select 1 from public.memberships m
    join public.communities c on c.id = m.community_id
    where m.user_id = p.id and c.is_sample
  )
on conflict (id) do update
set kind = excluded.kind, label = excluded.label, category_slug = excluded.category_slug,
    note = excluded.note, service_area = excluded.service_area, visibility = excluded.visibility, is_active = true;

update public.offerings o
set visibility = 'external'
from auth.users u
where o.user_id = u.id
  and u.raw_app_meta_data ->> 'sample' = 'true'
  and o.kind <> 'interest'
  and exists (
    select 1 from public.memberships m
    join public.communities c on c.id = m.community_id
    where m.user_id = o.user_id and c.is_sample
  );

with ranked_interests as (
  select o.id,
         row_number() over (partition by o.user_id order by o.created_at, o.id) as position
  from public.offerings o
  join auth.users u on u.id = o.user_id
  where u.raw_app_meta_data ->> 'sample' = 'true'
    and o.kind = 'interest'
    and exists (
      select 1 from public.memberships m
      join public.communities c on c.id = m.community_id
      where m.user_id = o.user_id and c.is_sample
    )
)
delete from public.offerings o
using ranked_interests r
where o.id = r.id and r.position > 6;

insert into public.offerings (id, user_id, kind, label, category_slug, visibility)
select
  ('5d000000-0000-4000-8000-' ||
   lpad((700000000000 + right(p.id::text, 12)::bigint * 10 + extra.slot)::text, 12, '0'))::uuid,
  p.id, 'interest', extra.label, null, 'community'
from public.profiles p
join auth.users u on u.id = p.id
cross join lateral (
  select greatest(0, 3 - count(*)::integer) as missing
  from public.offerings o
  where o.user_id = p.id and o.kind = 'interest'
) gap
cross join lateral generate_series(1, gap.missing) as extra_slot(slot)
cross join lateral (
  select case ((right(p.id::text, 12)::bigint + extra_slot.slot) % 8)
    when 0 then 'neighbourhood events'
    when 1 then 'community volunteering'
    when 2 then 'local learning'
    when 3 then 'sustainable living'
    when 4 then 'family activities'
    when 5 then 'local food'
    when 6 then 'walking groups'
    else 'community projects'
  end as label,
  extra_slot.slot
) extra
where u.raw_app_meta_data ->> 'sample' = 'true'
  and exists (
    select 1 from public.memberships m
    join public.communities c on c.id = m.community_id
    where m.user_id = p.id and c.is_sample
  )
on conflict (id) do update
set label = excluded.label, visibility = 'community', is_active = true;

insert into public.community_promotion_configs
  (community_id, default_audience_segments, max_impressions_per_day, min_organic_gap)
select community_id, array['professionals','entrepreneurs'], 1, 8
from pg_temp.ecosystem_domains
on conflict (community_id) do nothing;

create temp table ecosystem_scenarios (
  scenario_no integer primary key,
  requester_domain integer not null,
  requester_role text not null,
  requester_interest text not null,
  provider_domain integer not null,
  provider_role text not null,
  provider_offering text not null,
  provider_category_slug text not null
);

insert into pg_temp.ecosystem_scenarios values
  (1, 10, 'College student', 'Video editing for college projects', 15, 'Short-form video editor', 'Video editing for college projects and student creators', 'creative'),
  (2, 1, 'Apartment resident', 'Local plumber', 5, 'Local plumber', 'Plumber for home pipe and fixture repairs', 'home-repair'),
  (3, 20, 'Early-stage founder', 'Chartered accountant for startups', 19, 'Small-business accountant', 'Chartered accountant and GST bookkeeping for startups', 'other'),
  (4, 26, 'Restaurant manager', 'Digital marketing for restaurants', 17, 'Digital marketing planner', 'Digital marketing for local restaurants and cafes', 'creative'),
  (5, 24, 'Grocery retailer', 'Website developer for retail shops', 11, 'Full-stack developer', 'Website developer for local retailers', 'tech-help'),
  (6, 30, 'Farmer', 'Farm produce logistics', 29, 'Last-mile logistics planner', 'Farm produce logistics and local delivery', 'other'),
  (7, 2, 'Property consultant', 'Property photography', 16, 'Property photographer', 'Property photography and walkthroughs for brokers', 'creative'),
  (8, 40, 'Food entrepreneur', 'Food packaging and wholesale supplies', 39, 'Retail wholesaler', 'Food packaging and wholesale supplies', 'buy-sell');

do $$
declare
  v_scenario record;
  v_requester uuid;
  v_provider uuid;
  v_interest uuid;
  v_locality text;
begin
  for v_scenario in select * from pg_temp.ecosystem_scenarios order by scenario_no loop
    select ep.user_id into strict v_requester
    from pg_temp.ecosystem_people ep
    join pg_temp.ecosystem_members em
      on em.person_no = ep.person_no and em.user_id = ep.user_id
    join public.profiles p on p.id = ep.user_id
    where ep.domain_idx = v_scenario.requester_domain
      and em.domain_idx = v_scenario.requester_domain
      and p.headline ilike '%' || v_scenario.requester_role || '%'
      and not exists (
        select 1 from pg_temp.ecosystem_members other_membership
        where other_membership.domain_idx = v_scenario.provider_domain
          and other_membership.user_id = ep.user_id
      )
    order by ep.person_no
    limit 1;

    select ep.user_id, p.locality into strict v_provider, v_locality
    from pg_temp.ecosystem_people ep
    join pg_temp.ecosystem_members em
      on em.person_no = ep.person_no and em.user_id = ep.user_id
    join public.profiles p on p.id = ep.user_id
    where ep.domain_idx = v_scenario.provider_domain
      and em.domain_idx = v_scenario.provider_domain
      and p.headline ilike '%' || v_scenario.provider_role || '%'
      and not exists (
        select 1 from pg_temp.ecosystem_members other_membership
        where other_membership.domain_idx = v_scenario.requester_domain
          and other_membership.user_id = ep.user_id
      )
    order by ep.person_no
    limit 1;

    select o.id into strict v_interest
    from public.offerings o
    where o.user_id = v_requester and o.kind = 'interest' and o.is_active
    order by o.id desc
    limit 1;

    update public.offerings
    set label = left(v_scenario.requester_interest, 60),
        category_slug = null,
        note = null,
        service_area = null,
        visibility = 'community'
    where id = v_interest;

    insert into public.offerings
      (id, user_id, kind, label, category_slug, note, service_area, visibility)
    values (
      ('5d000000-0000-4000-8000-' || lpad((600000000000 + v_scenario.scenario_no)::text, 12, '0'))::uuid,
      v_provider,
      'service',
      left(v_scenario.provider_offering, 60),
      v_scenario.provider_category_slug,
      'Fictional sample scenario offering; availability is not verified.',
      v_locality,
      'external'
    )
    on conflict (id) do update
    set user_id = excluded.user_id,
        kind = excluded.kind,
        label = excluded.label,
        category_slug = excluded.category_slug,
        note = excluded.note,
        service_area = excluded.service_area,
        visibility = excluded.visibility,
        is_active = true;
  end loop;
end;
$$;
