import { ChevronDown } from "lucide-react";
import ContactForm from "@/components/ContactForm";

const FAQ: Array<{ q: string; a: string }> = [
  {
    q: "What does it cost?",
    a: "Your first routine is scored free and comes back as a sample report: the score, the award level, the judge sheet and one full note. A full report is $1.99, five are $9.99, and Season Member is $4.99 a month for 4 full reports. Any of those opens your sample.",
  },
  {
    q: "I paid, but the report or my credits aren't there.",
    a: "Open Home. It checks your payment again by itself. In the iPhone app you can also go to Profile and tap Restore purchases. Still missing after a few minutes? Write to us below from the email on your account and we fix it the same day.",
  },
  {
    q: "It says the App Store is asking a parent.",
    a: "That is Apple's Ask to Buy. Once the parent approves it on their phone, the report opens by itself. You can also send a parent a link: open the locked report and tap Ask a parent to open it. They pay on the web and don't need an account.",
  },
  {
    q: "The scoring failed or got stuck.",
    a: "Open Home and tap the routine to score it again. A report is only used up when the scores come back, so a failed run costs nothing.",
  },
  {
    q: "How does the scoring work?",
    a: "Your phone picks still frames from the video and sends only those. Three AI judges score Technique (35), Performance (35), Choreography (20) and Overall Impression (10), for a total out of 300, an award level, notes with timestamps and the fixes in order. It usually takes 1 to 3 minutes. It is a practice score, not an official competition score.",
  },
  {
    q: "Who can see the video?",
    a: "Nobody. The video never leaves your phone. The still frames are used for scoring and deleted within 24 hours, or right away if you tap Delete the video frames now at the end of a report. Reports are private to your account unless you share one.",
  },
  {
    q: "How do I cancel Season Member?",
    a: "Go to Profile and tap Manage. If you joined on the website that opens billing. If you joined in the iPhone app, Apple handles it: iPhone Settings, your name, Subscriptions, RoutineX. You keep your reports until the end of the month you paid for.",
  },
  {
    q: "Does it work for cheer?",
    a: "Yes. Choose Cheer as the style and the judges look at stunts, tumbling, jumps, motions and timing across the team.",
  },
  {
    q: "What is the studio plan?",
    a: "$500 a month for the whole studio: routine scoring, a team board, a coach's playbook, a music hub that catches song clashes, a roster and the season schedule. Email danceroutinex@gmail.com and we set it up with you.",
  },
  {
    q: "I forgot my password.",
    a: "On the log in screen, tap Forgot password and enter your email. We send a link to set a new one.",
  },
  {
    q: "How do I delete a routine?",
    a: "Open the report, scroll to the end and tap Delete this whole routine. Or go to Profile, then Delete a routine. It removes the frames, the score and every note for good. Your account and your other routines stay.",
  },
  {
    q: "How do I delete my account?",
    a: "Profile, then Delete account. It removes your login, your reports and everything on the account for good.",
  },
];

export default function SupportPage() {
  return (
    <div className="rx-screen">
      <h1 className="rx-h1">How can we help?</h1>
      <p className="rx-sub mt-2">Most answers are here. If yours isn&apos;t, write to us at the bottom and a person replies within 24 hours.</p>
      <div className="rx-list mt-6">
        {FAQ.map((f, i) => (
          <details key={f.q} className={`group ${i ? "border-t border-white/[0.06]" : ""}`}>
            <summary className="rx-row cursor-pointer list-none [&::-webkit-details-marker]:hidden">
              <span className="flex-1 font-medium">{f.q}</span>
              <ChevronDown className="h-5 w-5 shrink-0 text-[#85838F] transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            <p className="px-[1.05rem] pb-4 text-[0.96rem] leading-relaxed text-[#C9C6D2]">{f.a}</p>
          </details>
        ))}
      </div>
      <h2 className="rx-h2 mb-4 mt-10">Write to us</h2>
      <ContactForm topics />
      <p className="rx-note mt-5 text-center">Or email <a href="mailto:danceroutinex@gmail.com" className="underline underline-offset-2">danceroutinex@gmail.com</a></p>
    </div>
  );
}
