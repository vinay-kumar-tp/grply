import type { Metadata } from "next";
import { ContactBlock, LegalPage, LegalSection, TBC } from "@/components/legal/legal-page";

export const metadata: Metadata = { title: "Privacy notice" };

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy notice"
      other={{ href: "/terms", label: "Terms" }}
      intro={
        <>
          <p>
            GRPLY is an early pilot that helps neighbours ask for help, share what they know, and find people in their
            community who can help. This notice explains, in plain words, what we collect, who can see it, and what you
            can ask us to do. It describes how GRPLY works today; it is not a legal guarantee.
          </p>
        </>
      }
    >
      <LegalSection id="collect" title="What we collect, and why">
        <ul>
          <li>
            <strong>Your account:</strong> your email address, or your name, email and photo if you sign in with Google.
            Used to sign you in.
          </li>
          <li>
            <strong>Your profile:</strong> your name, what you do, your area, a short bio, and the services, skills,
            products and interests you choose to add. Used so neighbours can find and recognise you.
          </li>
          <li>
            <strong>A contact method, only if you add one:</strong> WhatsApp, phone or email. Hidden unless you choose to
            share it (see below).
          </li>
          <li>
            <strong>What you post and do:</strong> your communities, requests, replies, recommendations, helpful votes,
            solved requests, connection requests and their notes, blocks, and any reports you file.
          </li>
          <li>
            <strong>A simple record of actions</strong>, such as &ldquo;a request was posted&rdquo; or &ldquo;a
            connection was accepted&rdquo;, without the text you wrote. Used to learn whether the pilot actually helps
            people. Demo activity is kept apart and never counted.
          </li>
        </ul>
        <p>We don&apos;t sell your information, and GRPLY has no advertising.</p>
      </LegalSection>

      <LegalSection id="visible" title="Who can see what">
        <ul>
          <li>
            <strong>Members of your community</strong> can see your profile, the offerings you haven&apos;t hidden, and
            the requests and replies posted there. People outside the community can&apos;t.
          </li>
          <li>
            You can turn off <strong>&ldquo;Show me when neighbours search for people&rdquo;</strong> to stay out of
            people search and the member list. Your posts still show your name.
          </li>
          <li>
            A <strong>shared link</strong> to a request shows people outside the community only the community&apos;s
            name and the topic, never what was written.
          </li>
          <li>
            The <strong>Demand Pulse</strong> shows members only totals by topic, and only when at least five different
            people asked. It never shows who asked or what they wrote.
          </li>
          <li>
            The <strong>guest demo</strong> uses made-up sample people. Nothing a guest adds is shown to anyone else.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="contact-sharing" title="Your contact details">
        <p>
          Your phone number or email is never shown on your profile or in posts, and posts can&apos;t contain them. When
          you and another member accept a connection, they see your contact only if you switched on &ldquo;Share it with
          people I accept&rdquo;. You can switch it off at any time and it disappears for them straight away. Removing
          a connection or blocking someone also stops their access.
        </p>
      </LegalSection>

      <LegalSection id="other-communities" title="Being found by other communities">
        <p>
          This is off unless both your community&apos;s admin and you turn it on. If both do, members of other
          communities that also take part can see your first name and initial, your photo, and the offerings you mark
          for other communities, never your bio, interests, requests, replies or contact. They can ask to connect; you
          decide whether to accept. Turning it off applies straight away.
        </p>
      </LegalSection>

      <LegalSection id="reports" title="Reports and moderation">
        <p>
          You can report a request, a reply or a member profile. Reports go to your community&apos;s admins, who see the
          reason and what was reported, <strong>not who reported it</strong>. The GRPLY team can see who reported only
          through restricted database access, if it is genuinely needed to handle a problem.
        </p>
        <p>
          Admins can hide requests and replies and remove members. These actions are recorded with who did them and
          when, and only that community&apos;s admins can see that record.
        </p>
      </LegalSection>

      <LegalSection id="storage" title="Where your information is kept">
        <p>
          GRPLY stores information in a hosted database run by Supabase. {TBC.hosting}
        </p>
        <p>{TBC.retention}</p>
      </LegalSection>

      <LegalSection id="requests" title="Seeing, correcting or deleting your information">
        <ul>
          <li>You can edit your profile, offerings, contact method and privacy switches at any time from Me.</li>
          <li>
            To get a copy of your information, correct something you can&apos;t edit yourself, or delete your account,
            contact the team below. Deleting your account removes your profile, offerings and contact details; requests
            and replies you posted stay for the community but no longer show your name.
          </li>
          <li>We may need to confirm it&apos;s really you before acting on a request.</li>
        </ul>
        <ContactBlock />
      </LegalSection>

      <LegalSection id="changes" title="Changes">
        <p>If this notice changes in a way that matters, we&apos;ll tell members in the app before it takes effect.</p>
      </LegalSection>
    </LegalPage>
  );
}
