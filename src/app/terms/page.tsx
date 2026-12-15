import type { Metadata } from "next";
import { ContactBlock, LegalPage, LegalSection, TBC } from "@/components/legal/legal-page";

export const metadata: Metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of use"
      other={{ href: "/privacy", label: "Privacy notice" }}
      intro={
        <p>
          GRPLY is an early pilot for neighbours to ask for help, share what they know and find people who can help. By
          using it you agree to these simple rules. Please also read the privacy notice.
        </p>
      }
    >
      <LegalSection id="who" title="Who can use GRPLY">
        <ul>
          <li>Residents invited to a community taking part in the pilot. {TBC.minimumAge}</li>
          <li>Anyone can try the guest demo, which uses made-up sample people.</li>
          <li>Use your real name, so neighbours know who they are talking to.</li>
        </ul>
      </LegalSection>

      <LegalSection id="rules" title="Community rules">
        <ul>
          <li>Be respectful. No harassment, abuse, hate or threats.</li>
          <li>Don&apos;t post phone numbers, email addresses or other private details in requests or replies.</li>
          <li>No spam, advertising campaigns, scams or anything unsafe or illegal.</li>
          <li>Only recommend people honestly, and only share what you are comfortable sharing.</li>
        </ul>
      </LegalSection>

      <LegalSection id="trust" title="Recommendations and connections">
        <p>
          Replies and recommendations are neighbours&apos; own opinions. A connection means two members agreed to
          connect; it is not a check, a guarantee or a rating of anyone&apos;s work. Any arrangement you make with
          someone, including payment, is between you and them, outside GRPLY.
        </p>
      </LegalSection>

      <LegalSection id="moderation" title="Reports, hiding and removal">
        <p>
          Members can report requests, replies and profiles. Community admins can hide content and remove members who
          break these rules; a removed member can&apos;t rejoin that community unless the GRPLY team agrees. If you think
          a decision was wrong, contact the team.
        </p>
      </LegalSection>

      <LegalSection id="pilot" title="An early pilot">
        <p>
          GRPLY is being tested and will change. Features may be added, changed or removed, and the pilot may pause or
          end. We can&apos;t promise it will always be available or free of mistakes. We&apos;ll tell members in the app
          before making changes that matter.
        </p>
      </LegalSection>

      <LegalSection id="contact" title="Contact">
        <ContactBlock />
      </LegalSection>
    </LegalPage>
  );
}
