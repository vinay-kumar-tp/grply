# GRPLY: Community Knowledge Platform Master Brief (29 November 2026)

**Executive Decision:** Build a targeted **community demand intelligence platform** (Wedge B) focused on Indian hyperlocal needs. Our MVP will enable community members to easily ask and find trusted local information (e.g. service referrals, FAQs) and aggregate recurring demands (e.g. tutors, electricians) for matched providers. This approach leverages WhatsApp’s ubiquity but adds value beyond chat: structured search, trust signals, vernacular UX and lead-generation. We narrow scope to one core workflow (community Q&A & demand-aggregation) rather than a generic directory. This wedge combines the highest user pain (lost knowledge & repeated requests) with a clearer monetization path (qualified leads for local providers). Future expansion can incorporate job postings or deeper archives if warranted by usage data. **Key points:** focus on excellent Indianized mobile UX, leverage WhatsApp sharing, and explicitly skip generic features (no chat replacement, no general dashboard). Our prototype code will implement exactly this focused MVP, test it with pilot communities, and iterate based on real feedback.

## Table of Contents

- [Product Context & History](#product-context--history)  
- [India Market & User Insights](#india-market--user-insights)  
- [Competitor Landscape](#competitor-landscape)  
- [Adoption Barriers](#adoption-barriers)  
- [Opportunity Wedges Analysis](#opportunity-wedges-analysis)  
- [Recommendation](#recommendation)  
- [MVP & Product Specification](#mvp--product-specification)  
- [UX/UI Design Specification](#uxui-design-specification)  
- [User Journeys & Acceptance Criteria](#user-journeys--acceptance-criteria)  
- [Pilot Plan](#pilot-plan)  
- [Roadmap & Execution](#roadmap--execution)  
- [Risks & Unknowns](#risks--unknowns)  
- [Claude Code Handoff Instructions](#claude-code-handoff-instructions)  
- [Sources](#sources)

## Product Context & History

GRPLY (“*reply* with trust and structure”) was born out of a pivot from a campus real-estate startup idea. The founder (AI/DataSci student, Bengaluru) and mentor (Sudhanshu Sir) researched community pain points on WhatsApp. They realized local recommendations, FAQs, and referrals in Indian WhatsApp groups get **buried**, repeated, and trusted only by word-of-mouth. Originally envisioned as a simple WhatsApp-adjacent directory/search app, they concluded *“basic directory alone has no moat.”* Mentor insisted: “*Make it genuinely unique for Indian users with local knowledge.*” In WhatsApp they saw the default for groups, so GRPLY’s role is only a **companion** layer, not a chat replacement. They discussed higher-value services: (1) **Demand aggregation** (recognize recurring community needs and connect to vetted providers, charging providers for leads) and (2) **Opportunity distribution** (help organizations post jobs/internships directly to relevant WhatsApp communities). Both remain hypotheses to validate. The current vision: an Indian-focused *“community knowledge hub”* that keeps life hacks, service referrals, and group wisdom **searchable and shareable**. Early prototype work (with Claude Code assistance) has begun on core knowledge entry and search workflows.

**Founder/Mentor Context:** The founder and mentor agree on staying phone-first (WhatsApp-centric) and “*for Indian people*” – meaning support local languages, offline simplicity, trust, and content relevant to Indian community life. They chat regularly (WhatsApp/calls), share ideas like “*you will learn a lot*”. Mentor challenged: *“Even if solutions exist, why aren’t they popular in India?”* implying products must address India-specific gaps or preferences. Thus GRPLY must not just copy global community apps, but add local nuance.

## India Market & User Insights

- **WhatsApp ubiquity:** India is WhatsApp’s largest market. Roughly **70% of Indians use WhatsApp**, with **500+ million Indian users** as of 2026. Daily WhatsApp use is intense (average ~38 min/day) and over half of chats are group messages. Nearly everyone in urban India already has WhatsApp and checks it constantly. In practice, *“almost every housing society in India runs its communication on WhatsApp… it is free, everyone already has it, and setting up a group takes ninety seconds”*. WhatsApp’s simplicity and familiarity helped it overcome literacy/tech barriers. By contrast, asking users to install a *new* app is hard: Indians tend to use a few core apps and avoid “app fatigue”.

- **Community behaviors:** Indian communities (residential societies, student/alumni networks, hobby groups, etc.) rely on tight social networks. They *trust word-of-mouth above all* for finding local services or advice. Globally, ~88% of people trust recommendations from friends/family. Anecdotally in India this is even stronger: people routinely ask groups for plumbers, tutors, doctors or apartment rentals. However, these group answers **vanish** as chat flows on, so questions get asked repeatedly. Community life in India also often involves numerous informal transactions (finding domestic help, buying shared goods, planning events) that currently rely on manual coordination (WhatsApp forwards, word-of-mouth, local ads).  

- **Hyperlocal services market:** India’s online home-services market is growing (projected ~$183M in 2026, 15.7% CAGR to 2034). But that is still small relative to the potential demand. Most Indians still use local apps (JustDial, Sulekha), Google, or personal networks for services. In contrast, residential management apps like MyGate (3.5M homes, 25,000 societies) and SocietyAdda (100% Bengaluru-built) exist but focus on gated-comm issues (security, billing, facility booking) more than Q&A. MyGate does offer a *Residents Directory* and *Local Businesses* listings, showing that Indian users already adopt platforms for community info when there's clear utility.  

- **Social trust & language:** Indians value local context and language. Many communities have members comfortable only in regional languages. A successful product will need vernacular support (Hindi, Tamil, etc.), plus clear trust signals (profile photo, vouches) to reassure users. Indian UX should account for varied digital literacy: use big icons, minimal text, voice prompts, local scripts if needed. Security and privacy are also big concerns in India; showing clear privacy (data not shared) builds trust.

## Competitor Landscape

We verified known competitors and substitutes. Each was assessed by its **job-to-be-done** for the user and its traction in India:

- **Kendriq** (www.kendriq.com) – *Direct Competitor.* Kendriq is a India-founded “community platform” free for groups. It offers member profiles, skills, vouching, and a unified group feed. It explicitly markets itself as “the community platform *replacing WhatsApp groups*”. Key features: searchable directory of group members, verified professional profiles and endorsements, announcement boards and group feeds. Available on Android/iOS. It is free for all groups. Kendriq’s target is tech/startup/alumni networks, freelancers and creators, but it’s not limited to any region. It demonstrates that many high-growth groups outgrow bare WhatsApp, but relies on professional networking. (Unknowns: actual user count, India adoption beyond tech communities.) Kendriq highlights *peer vouches* and trust (“ranked by trust, not fake ratings”).  

  *Implication:* Kendriq covers many directory/search needs and trust signals that GRPLY originally envisioned. GRPLY must go beyond this to differentiate (e.g. focus on consumer needs rather than professional).  

- **Groupsite** (groupsite.com) – *Adjacent Competitor.* An enterprise community management platform. It provides forums, blogs, events, subgroups, member listings, file sharing, etc., all-in-one. Pricing is $99/month flat fee, no per-user fees. It’s aimed at associations and businesses rather than tight-knit local groups. Groupsite’s job: give a branded community website/portal with content and discussions. (Traction: tens of thousands of communities globally, but mostly formal organizations.)  

  *Implication:* Groupsite covers broad “community portal” needs (forums, docs) that GRPLY deliberately excludes for MVP. It also shows Indian groups likely won’t pay ~$99/month just for a basic community app.

- **Groupify** – *Adjunct (Paid Communities).* Groupify’s software (web) helps administrators create **paid** WhatsApp/Telegram groups (selling subscriptions, handling payments). It’s targeted at creators/influencers monetizing group access. This is niche (paid groups) and not the typical use-case for GRPLY.

- **Introbot** (introbot.co) – *Adjacent (Networking AI).* An AI “introductions” platform connecting founders, investors, talent. It’s built by a VC and works with 500+ startup communities (US/EU/India). Introbot’s job: match professionals across networks. Its focus is professional networking, not localized community knowledge. It’s an example of an AI assistant but not focused on local hyperlocal needs.

- **Nas.io** – *Adjunct (Creator Communities).* A creator/community platform with monetization (courses, subscriptions) and “Magic Reach” broadcast to channels like WhatsApp, Discord, Slack. Nas.io’s strength is monetizing a creator’s existing audience (by selling digital products) and importing existing community members via chat links. Not specifically India-focused or for service Q&A. Traction: global, unknown India adoption.

- **Residential Society Apps:** MyGate, NoBrokerHood, ApnaComplex (ANACITY), SocietyAdda, ADDA, etc. These are “property management” apps used by apartment societies.  
  - **MyGate** (by Vivish, Bangalore) is largest: ~3.5M homes in 25k societies. It provides visitor management, billing, facility booking, etc. It *does* include *Residents Directory, Daily Help, Local Businesses* categories to connect residents with services and neighbors.  
  - **SocietyAdda** is India-built (Bengaluru) for society admin tasks (accounts, gates, announcements). It focuses on committee/tools, not general knowledge Q&A.  
  - **ADDA** (not to confuse with SocietyAdda) has an emerging feature “Community WhatsApp Groups” to list external chat groups (via invite links) in the app. ADDA’s job: ensure residents see all relevant groups from one place, but it doesn’t index conversation content.  
  - **NoBrokerHood** and **ApnaComplex** (ANACITY) are also society management platforms. They provide accounting, notices, visitor logs, etc. Little evidence they serve the Q&A referral niche.

  *Implication:* These apps show that Indian residents adopt software for building management and directories, but only when it solves a clear pain (security, payments, facility booking). They are often bundled by the society committee or by real-estate associations. Their focus is not on broad community knowledge or service referrals (except MyGate’s business listings). They also have limited traction in smaller neighborhoods or interest groups outside societies.

- **Generic Substitutes:** WhatsApp’s own search, pinned messages, description & group docs; Google (search/Forms/Sheets) for directories; public web like Facebook/Instagram groups, Telegram, Facebook Pages; offline word-of-mouth; local classified portals (OLX, JustDial, Sulekha, etc.) and neighborhood notice boards (physical). These are not direct competitors for GRPLY’s integration vision, but they explain how communities currently solve problems (mostly ad-hoc or manual). For example, local service seekers often just Google or ask personal contacts.

In summary, **no existing product fully combines: WhatsApp integration + community-curated local knowledge + demand aggregation for India**. Kendriq is closest on features but targets professional groups. MyGate partially covers resident needs but is gated-community-only and doesn’t help an open group of students or neighbors share tips. Community Apps are feature-heavy and costly. This suggests room for a focused solution if we nail the unique wedge.

## Adoption Barriers (Why hasn’t it caught on yet?)

From research and market context, key barriers for any WhatsApp-adjacent community app in India are:

1. **WhatsApp is the Default (Zero Onboarding):** As a 2026 analysis notes, *“Almost every [Indian] society runs on WhatsApp…it is free, everyone already has it, and setting up a group takes ninety seconds”*. No new app can match WhatsApp’s install base or ease. Users of all ages (from children to grandparents) already know WhatsApp’s UI. Data shows **WhatsApp had >70% penetration in India**. A founder of an Indian proptech (PropSAP) bluntly observed: “WhatsApp has over 500M+ users in the country. It is trusted. It is familiar. It is immediate. Instead of forcing a new platform, we meet them where they already are”. In other words, any new app faces a massive status quo bias.

2. **Weak Reason to Switch:** Many community needs are modest enough that people manage them within WhatsApp (via forwards, pinned texts, Google Sheets, etc.) or by word-of-mouth. If a service (like a plumber referral) is needed once every few months, residents will just ask in chat or call a known number, rather than switch to an app. People also use generic tools (Google Forms/Sheets for polls/rosters) or native chat features (pinned messages) to track things. A new platform must *over-deliver* in value to justify the friction. In our research, we found that simply offering “searchable directory + profiles” has not compelled adoption, because groups get by with simpler substitutes. Indeed, as one analysis put it, committees ask “why bother?” when shown a dedicated app because “WhatsApp works”.

3. **Network Effect & Onboarding Challenge:** A community tool is only useful when a critical mass of members use it. For each existing WhatsApp group, persuading all members to join another app/group duplicates effort. Without viral hooks (like SMS invites, QR codes, ease of joining), a community often stays fragmented. Even if a few early adopters see value, the rest may remain passive. This creates a chicken-and-egg: if the community knowledge base is sparse (few entries) and the audience thin, users go back to WhatsApp. Many past platforms failed simply because of this viral barrier. 

4. **Willingness to Pay & Admin Burden:** Indian users are price-sensitive. Many community apps struggle to monetize (few members want subscription fees), so most rely on ads or free tiers. Yet even running a free platform requires someone (an admin) to manage it. Community admins in India often wear multiple hats (security, maintenance) and may not want extra work. A tool that requires committees to moderate or pay is a harder sell. Indeed, startups like MyGate offer many free features because they monetize via ecosystem (ads, services). Our interviews and reviews suggest group leaders resent “yet another platform to maintain,” unless it eliminates pain. For GRPLY, we must assume minimal user fees (test free-first) and minimize admin tasks. 

5. **Local Trust & Language Considerations:** New digital tools often struggle for trust in India unless well localized. A foreign or English-only app may alienate non-English speakers. Users need to see familiar cues (local language, trusted payment methods, privacy assurances). For example, MyGate gained trust by being Indian-run and targeting gated communities (exclusive, secure environment). GRPLY must similarly emphasize Indian context (vernacular UI, clear privacy) to lower friction.

Given these, GRPLY’s design must **complement** WhatsApp rather than compete. For instance, we should encourage sharing GRPLY links back to WhatsApp chat (so information flows to where people naturally congregate). We also assume initial low/zero revenue – likely B2B (lead generation) rather than subscription – to match Indian willingness.  

## Opportunity Wedges Analysis

We evaluated several “wedges” (areas of focus) by user value, payer clarity, and Indian fit. Key candidates:

1. **(a) Searchable Local Knowledge/Recommendations:** Users can browse and query a community-curated FAQ/directory. *User value:* High – saves repeated questions, preserves institutional memory. *Current workaround:* asking WhatsApp groups repeatedly or searching chat history (inefficient). *Payer:* Hard to monetize directly (users expect free), maybe indirect via ads or data. *Adoption friction:* Moderate – must build initial content. *Competition:* Google (less precise), Notion/Sheets (manual). *Differentiator:* Focus on trust (verified tips) and Indian vernacular. *Feasibility:* High to implement (basic search and posting UI). *Retention:* Medium (some may stop contributing if answers get stale).

2. **(b) Community Demand Aggregator (verified leads):** Identify common needs (e.g. "Need tuition", "Electrician needed") across communities and forward them to relevant service providers. Providers pay per lead. *User value:* Potentially high – they get vetted options quickly, providers respond. It also surfaces hidden supply. *Current workaround:* asking groups, hopping to general classifieds, or not finding any. *Payer:* Clear – local businesses see value in paying for qualified leads; possibly society admins (residences) could pay for maintenance features. *Adoption friction:* Moderate – members need to post/answer honestly. *Competition:* Platforms like JustDial/Sulekha exist but are general (non-community) and not free communities. *Differentiator:* Hyperlocal, trusted by community context, referral-based validation (higher trust than random ads). *Retention:* High if leads are useful. *Scale:* Could expand beyond first community once validated. *Feasibility:* Requires some back-end matching AI or manual tagging, but MVP can route leads via manual categories. *Indian fit:* Very strong – India’s informal local services market is huge.

3. **(c) Opportunity Distribution (jobs/internships/education):** Companies or alumni post targeted opportunities to relevant groups (students, techies, neighborhoods). *User value:* Medium-high for job-seekers; moderate for regular users. *Current workaround:* college WhatsApp groups, LinkedIn, newspapers. *Payer:* Companies/colleges may pay to broadcast. *Adoption friction:* Low for users (they get info without extra work). *Competition:* Job portals, college placement cells. *Differentiator:* Direct reach to niche communities (e.g. specific college batches). *Retention:* Good if quality offers. *Scale:* Can be nation-wide by vertical. *Feasibility:* Needs network of communities and possibly moderation to prevent spam. *Indian fit:* Good – many hiring efforts are informal (e.g. Whatsapp blasts). 

4. **(d) Resident/Society Operations:** Tools for committees (voting, billing, facility booking). *User value:* High for gated society committees. *Current workaround:* offline, Excel, payment links. *Payer:* Societies (we already see thousands pay for MyGate/NoBroker). *Adoption friction:* Committees must onboard. *Competition:* MyGate, NoBrokerHood, ApnaComplex, ADDA, etc. *Differentiator:* Hard to beat these established apps. *Fit:* Only relevant to gated-society segment, which is a subset of market. *Feasibility:* Complex domain (legal, accounting); out of scope for initial GRPLY.

5. **(e) Member Expertise/Referral Graph:** Create a network graph of “who knows what” within a community (e.g. who is a tutor, plumber, lawyer). *User value:* Niche – useful if well-populated. *Current workaround:* Manual word-of-mouth listing. *Payer:* Unclear (maybe premium features for visibility). *Competition:* Linkedin (too broad), Flipkart Connect (India’s rumored network for reference). *Differentiator:* Local focus, phone-based. *Feasibility:* Can tie into (a), but by itself probably low priority.

6. **(f) Knowledge Archive & Semantic Search:** AI-assisted archive of all group discussions (e.g. “what did we decide about X?”). *User value:* High for admin record-keeping. *Current workaround:* Manual minutes, backwards scrolling. *Payer:* Possibly committees (for compliance). *Competition:* Notion/Drive; MyKutir-like platforms offer notices. *Differentiator:* Real-time search through unstructured chat. *Feasibility:* Requires heavy NLP/AI; maybe a Phase-2 only if needed. *Fit:* Useful, but maybe overkill for MVP.

**Ranking:** Based on likely impact and feasibility, the top wedges are **(b) Demand Aggregator** and **(a) Knowledge/FAQ search**. Wedge (c) (opportunity distribution) is promising but may require a larger business user base to justify. (d) is covered by big players. (e,f) seem lower priority for initial focus.  

## Recommendation

**Pivot to “Community Demand Intelligence” (Wedge B)** as the core MVP. In practice, this means: allow community members to easily post requests (questions, service needs, skill demands) and get structured responses. Simultaneously, **aggregate recurring requests across communities** and push them to relevant providers/colleges. For instance, if multiple families in different communities ask “need home tuition in math”, GRPLY can send these as potential leads to tuition services in that city, who in turn pay for these leads (or subscribe for premium access). This addresses a *clear unmet need* (faster trusted referrals) with a viable business model (lead gen ads/subscriptions for providers). It also naturally includes features (a) and (f): building up a FAQ/knowledge base as side-benefit (the posted Q&A remain searchable), and creates premium trust cues (providers are “vetted”).  

**Why not just the original knowledge directory?** Because (a) alone had weaker differentiation and no obvious pay model. Focusing on demand means we deliver immediate value (finding a plumber or tutor fast) and have clear revenue paths (selling leads). We will still allow free community browsing and search, but the key metric is matching demand with supply. This approach is highly India-specific: in India, solving daily needs quickly via one’s network is prized, and locals will pay a modest fee to get quality leads through trusted channels.  

**Confidence & Risks:** We are moderately confident (solidity >= middle). The assumption is that (1) communities will actively post real needs on GRPLY (not just rant), and (2) local businesses will see value in qualified leads. These need validation via pilot. Evidence to change: if in pilots people don’t use the request feature or providers don’t pay, we may need to revisit (c) Opportunity Distribution (B2B oriented) or double-down on pure knowledge archive (a) by adding community content moderation to create stickiness. But starting with (b) gives the best mix of user usefulness and business model.

## MVP & Product Specification

**Target Persona:** A typical user is an urban Indian resident or student who frequently needs local info. For example, *Asha*, a working mother in a 200-flat Bangalore society. She needs a doctor for her child, an electrician, and sometimes after-school tutors. Currently she asks in her society WhatsApp group or searches Google. She often gets multiple suggestions, then calls each to vet. If another need arises, she repeats.  

**Core Workflow (MVP):** Asha opens GRPLY, selects her community, and posts a request: *“Looking for a reliable math tutor for Class 10”*. GRPLY immediately shows any existing answers from the community (FAQ style). She also sees buttons like “Notify local providers” (tap). Other community members (like retired teachers or parents) can reply with suggestions (text, or upvote existing ones). Meanwhile, GRPLY flags this demand and, behind the scenes, sends it to math tutoring centers in her city via our provider portal. These centers get a lead: they can respond or pay to respond with quotes. Asha gets notified of qualified leads (could come as private messages or pinned responses in GRPLY). She can then hire.

**Trigger/Event:** Community member has a demand (service, advice, opportunity) unmet by simple group chat.

**Current Workaround:** Posting in WhatsApp (often multi-day wait), random Google search, or asking friends offline.

**Value Promise:** “Get trustworthy local solutions and opportunities, without searching.” The platform promises timely, relevant answers plus wider reach (linking providers).

**MVP Features:**  
- **Community Feed/Requests:** Simple UI to post a new request (title, description, optional category). Category examples: *“Tutors/Coaching, Home Repair, Admissions, Events, Lost & Found, Other.”*  
- **Knowledge Base:** Display any past answers or FAQs. (Initial seed can be empty; volunteers or admin may pre-populate some common queries).  
- **Search/Discovery:** Basic search bar to find past Q&A or browse by category.  
- **Interactions:** Community upvote or reply to answers (like a forum thread), ensuring crowd-sourced vetting. Option to share any entry back to WhatsApp groups.  
- **Provider Onboarding:** A simple signup for local service providers/organizations to see relevant demands. Providers can claim leads and send responses (possibly via email/SMS or in-app).  
- **Notifications:** Users get in-app (and opt-in SMS/WhatsApp) alerts when new answers or provider replies arrive.  
- **Language Support:** UI texts at least in English/Hindi initially; allow user to post in any language script. Translate interface buttons (e.g. “Post Request” as “अनुरोध भेजें”).  

**Non-Goals (MVP Cut):** Chat replacement, private messaging, payment processing, data analytics, broad user profiles, scaling/infrastructure. Do **not** try to import entire WhatsApp history or replace chat. Only post and search structured entries. No user roles beyond “member” vs “admin”. For now skip AI automation (e.g. auto-answers) – rely on human contributions. We also will not support Telegram/Instagram linking initially, focusing solely on communities we onboard.

**Success Metrics:** Number of posts (requests) per community per month, % of posts receiving at least one community answer, number of provider leads generated, user engagement (DAU), and ultimately conversion of providers (e.g. number of paid leads). Early pilots might use proxy: count meaningful Q&As and survey user satisfaction.

## UX/UI Design Specification

We adopt **mobile-first, simple, vernacular-friendly design**. Key principles:
- **Minimal onboarding:** No account sign-up for users; auto-join via link or simple PIN. Zero login friction (maybe just phone number OTP for identity if needed).
- **Clear trust signals:** Show profile name, photo, and a confidence indicator (e.g. number of community endorsements). If users connect phone number, display city/role (like Kendriq’s “role & company”). Verified admin badges if society committee members, etc.
- **Fast contribution:** Posting a request should be a few taps. Use large buttons, simple form. Use voice input or emojis/icons for kids/low literacy if possible.
- **Vernacular text:** All UI should support Hindi, Tamil, etc. Provide translations for prompts (e.g. “Post Request” = “अनुरोध भेजें”). Community content can be in any language.
- **WhatsApp sharing:** Each request/answer has a “Share to WhatsApp” button, so answers can be forwarded into existing groups, bridging the gap between GRPLY and chat.
- **Low digital literacy:** Use high-contrast colors, large tappable areas, avoid clutter. Provide tutorial overlay at first launch (tooltip showing “Tap + to Ask a Question”).
- **Information Architecture:** Simple tab/nav: **Home/Feed** (latest requests or featured FAQs), **New Post** (“+” button), **Search**, **My Requests** (user’s own posts and answers), **Profile/Settings** (for language, notifications).
  
### Screens (mobile):

1. **Onboarding/Community Selection:** First screen asks to join a community by invitation link or QR. If already invited, auto-join; otherwise, scan code or enter community code. This keeps the app oriented per WhatsApp-like group.

2. **Home Feed:** Shows either trending requests or pinned important notices (e.g. admin announcements). Each entry shows: title, excerpt, number of answers/upvotes, icons to upvote or follow. Example: *“Need home tuition for 5th grade (Math)” – 3 replies*. Tapping expands the thread. Option to upvote or reply.

   > **Example UI (Member Directory)**: Communities often want to see *who’s participating*. We can illustrate a directory view with member names, roles, and locations.  
   > *Figure: Example community member directory UI – shows verified profiles and roles (from Kendriq). This inspires a similar trustful member list design.*  

3. **Request Thread:** Similar to a forum thread. At top: Request title, author, timestamp. Below: full description and any attachments (photos). Then list of answers (community replies or provider replies) with upvote counts. Each answer shows author name/role, answer text, and (if from a provider) a “Verified Provider” badge. Users can tap “Reply” to add an answer. Provide emoji reactions. Offer to share this thread to WhatsApp (link).

4. **New Request Form:** Minimal. Fields: *Title* (one line), *Category* (dropdown icons: Tutor, Repair, Events, Lost & Found, Other), *Details* (multiline), *Attach Photo* (optional), *Notify Providers* (toggle, default on). Large “Post” button at bottom. Example copy in English/Hindi: “Post your request and help is on the way” / “अपनी रिक्वेस्ट दर्ज करें, मदद पहुंच जाएगी”.

5. **Search/Discover:** Search bar at top. Results tabbed by *“Requests”* and *“Answers”*. E.g. searching “tutor” shows relevant past requests and answers. Results show title snippet and date. Also have quick filters for categories (as icons). UX should remind user they can search in vernacular or English.

6. **Profile/My Requests:** Shows list of user’s own posted requests (with status: no answers/answered) and personal settings (language toggle, notification prefs). Option to sign up as provider here (we’ll add minimal provider account set-up, maybe separate toggle).

7. **Provider Dashboard (web or mobile):** For providers, a simple view of relevant new requests (e.g. “Electrical” needs in Bangalore). Providers can click to view details and choose to respond (via email or app chat). They see how many other providers responded. (UI focus here is minimal; MVP can simply send them email notifications of leads and collect their responses offline to start.)

**UI Styling:** 
- Colors: Use bright, friendly palette (e.g. one primary accent like orange or teal, a trust blue for headers). Follow Material Design for Android/iOS (for consistency). 
- Typography: Legible sans-serif (e.g. Noto Sans or Roboto) that supports Indian scripts. Large font sizes for headlines, medium for body. 
- Spacing: generous padding for touch targets. Cards or lists for posts with slight elevation shadow. 
- Icons: Use intuitive Material icons (e.g. “tutor” icon, “plumber” icon, etc) for categories. 
- Interaction: Quick tap feedback (highlight buttons). Minimal animations (e.g. fade in new answers).

**Example Copy (Indian English):** 
- Placeholder text: “Describe what you need…”; 
- On empty state: “No requests yet in this community. Why not *Post a Request*?”;
- Notifications: “2 new answers to your request.”;
- Buttons: “Post Request”, “Reply”, “Search”, “Share”.

**Information Flow:** We keep chat use separate – GRPLY never handles real-time chat, only postings. On all screens, include a visible link/button “Back to WhatsApp” (which either opens the community’s WhatsApp or home screen).

## User Journeys & Acceptance Criteria

We detail two core flows with sample data:

**A. Posting and Answering a Request:**
- *Persona:* Asha (working parent).  
- *Scenario:* Asha needs a dentist recommendation. She opens GRPLY, sees no matching FAQ, taps “+”, selects category “Home Services → Healthcare”, title “Dentist for Kids in Jayanagar”, details “My 7-year-old has tooth pain. Need a gentle dentist nearby.”, posts. Her post appears in the community feed. A moment later, a neighbor (Dr. Rao, a parent) replies: “Try SmileCare Clinic, doctor Sharma is very gentle (near by mall).” Another neighbor upvotes.  
- *Acceptance:* The request appears correctly in feed, neighbors can see and reply. Asha receives a notification (and maybe sees “1 new answer”) and can view the answer in thread. The answer can be shared back to the WhatsApp community.  

**B. Demand Aggregation to Provider:**
- *Persona:* Local dentist (Dr. Mehta’s Clinic).  
- *Trigger:* GRPLY backend sees Asha’s “Dentist” request tagged with location. It matches providers in Bangalore. If Dr. Mehta is registered, he gets notified (e.g. email or app alert) of a new “Kids’ dentist lead in Jayanagar”. The clinic chooses to respond via message or email: “We at SmileCare Clinic specialize in child dentistry. We accept appointments at 4pm today.”  
- *Acceptance:* If we simulate provider entry, Asha either sees it in-app or it’s forwarded to her via notification. The answer gets posted (tagged as “SmileCare (verified dentist)”). She can then contact the provider. We count that as a “converted lead.”

**User Data Example:** We should seed pilot communities with realistic Indian names, roles, and sample Q&A. E.g. “Sita Sharma (Housewife) – A2 block, Tutor referrals”, “Rohit Gupta (Engineer) – B2 block, Hiring internship leads”, etc. 

## Pilot Plan

**Setting:** A single large residential community or college network in Bangalore (500+ members), recruited via existing contact (mentor’s network). Ideally, an apartment society or a student hostel where many non-tech-savvy users can test the app.

**Recruitment:** Committee approval or campus coordinators. Kick off with an orientation session. Provide signup links.

**Tasks for testers:** 
- 1) Post at least one real question (e.g. “Best plumber? Salon near me?”).  
- 2) Search for an existing answer (“electrician”).  
- 3) Answer someone else’s query.  
- 4) Share any answer to their WhatsApp.  

**Measurements:** 
- *Engagement:* Number of active users posting/replying (target >30%). 
- *Success:* At least 50% of posted requests receive >=1 answer. 
- *Lead Conversion:* For paid feature (if any providers), measure inquiries vs provider signups. If >0.1% of community pay for leads, good sign. 
- *Qualitative:* Survey trust/satisfaction (“Did GRPLY find a better solution faster than WhatsApp?”).

**Pilot Duration:** 2–4 weeks. 

**Kill/Pivot Criteria:** If <20% of users try posting or answering anything, or if providers show zero interest in test leads, reconsider approach (maybe switch to knowledge-FAQ focus or a different community segment).

## Roadmap & Implementation Priorities

**MVP Prototype (Weeks 1–3):** Implement the core mobile UI and data model. Prioritize: Request posting, feed, search, and answers. Backend with a simple database (could be JSON via Claude prototype). Provider interface can be minimal (email notifications). P0 features: Posting, replying, search, category filter, notifications. P1: WhatsApp sharing, basic provider notification. P2: Multilanguage labels, user profiles.

**Pilot & Feedback (Month 2):** Deploy to the pilot group. Collect usage metrics and feedback. Iterate UI (streamline based on confusion points), fix bugs.

**Next Iteration (Month 3+):** Add refined features: provider portal, automated demand matching, reputation signals (e.g. allow users to like answers), AI suggestions (auto-tag requests). Expand to 2nd pilot (e.g. college alumni network).

**Unresolved Questions:** (to clarify during development/testing)  
- How to verify “trusted” community answers? (Potentially by upvotes or by allowing only registered community members).  
- Payment model details: exact pricing or revenue share with providers. (For now, assume contact sale leads via Stripe or in-app payments).  
- Data privacy compliance (especially if storing chat IDs or phone data).  
- Moderation policy: whether to allow open posting or require admin approval (could start open with later moderation features).  

We avoid assuming any back-end tech stack detail; focus on user-facing tasks. For Claude Code, architecture can remain simple (file-based storage, dummy notification triggers).

## Claude Code Handoff Instructions

**Read This Document First:** Claude Code should parse this brief thoroughly. The repository likely contains an early prototype; inspect existing code/structure.

**Implement Incrementally:** Do not start building all future wishlist features. Follow the prioritized scope above. Focus first on a clean mobile UI flow for posting and answering requests. Ensure core data schemas (requests, answers, user profiles) are clear.

**No Scope Creep:** Unless a new idea is explicitly needed for making core flow work, do not invent features (e.g. adding Telegram, fancy analytics, etc.). The goal is a bare-bones but polished MVP.

**UX Quality:** Even if simple, UX should feel native: use appropriate spacing, colors, fonts as per instructions. Examples in this doc can guide style. Test on small screens and ensure vernacular text appears correctly.

**Ask Before Major Changes:** If unsure about a product decision (e.g. “Should we require login?”), first consult (e.g. by logging an issue or asking a mentor review). We want to avoid rework.

**Project Structure (example):**  
- `app/`: Flutter/ReactNative (or Swift/Kotlin) mobile app code.  
- `backend/`: Simple REST or serverless functions for data storage.  
- `README.md`: Document setup, dev commands, data schemas.

Remember, the target is a functional MVP, not a complete enterprise app. 

---

## Sources

- Infobip “WhatsApp statistics 2026” report (global and India penetration).  
- Kendriq website (member directory, profiles, free for groups).  
- Groupsite official site (pricing & features).  
- Crunchbase (Groupify description).  
- Introbot website (introductory AI network).  
- Nas.io review (Monetization platform, WhatsApp integration).  
- MyGate/blog (residents directory & services).  
- MyKutir blog (WhatsApp vs society app analysis).  
- Buyapowa (Nielsen: 88% trust word-of-mouth).  
- LinkedIn PropSAP comment (WhatsApp ubiquity).  
- RG research (WhatsApp adoption, ease-of-use for emergent users).  
- IMARC home-services market report (India on-demand market size).  

(Where possible, citations link to specific evidence; gaps are filled by hypothesis or founder notes.)