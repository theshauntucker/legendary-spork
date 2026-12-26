import Link from "next/link";
import ContactForm from "@/components/ContactForm";
import FinalCurtain from "@/components/stage/FinalCurtain";
import StageMotion from "@/components/stage/StageMotion";

/** Only what the Studio product does today. Report counts are agreed with each studio. */
const TOOLS = [
  ["Routine scoring", "Every routine in the building gets a score out of 300, the moments to clean and a ranked fix list. All of it draws from one studio account."],
  ["Coach's Playbook", "Weekly coaching notes built from your own reports: what to work on across the studio, and what each routine needs."],
  ["Roster", "Enter each dancer once. They fill in on every routine after that, with their scores in one place."],
  ["Music Hub", "Keep a song library with shared notes. Before you lock one in, see whether another RoutineX studio in your state already has it this season."],
  ["Season Schedule", "Your competition weekends, and which routines are going to each one."],
  ["Team Board", "Teachers and choreographers join with an invite code and see what everyone is working on."],
];

export default function StudioPitch() {
  return (
    <div data-stage-page>
      <section className="st-hero relative overflow-hidden">
        <picture className="absolute inset-0">
          <source srcSet="/stage/group-1600.webp" type="image/webp" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/stage/group-1600.jpg" alt="" className="h-full w-full object-cover object-[52%_30%]" fetchPriority="high" />
        </picture>
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(9,9,11,0.35)_0%,rgba(9,9,11,0.45)_40%,#09090B_96%)]" />
        <div className="st-wrap relative pb-14 pt-[38vh] sm:pb-20 sm:pt-[44vh]">
          <p className="st-runner">RoutineX Studio</p>
          <h1 className="st-display mt-2 max-w-3xl text-balance text-[2.7rem] sm:text-7xl">Clean every routine before a judge sees it</h1>
          <p className="st-lede mt-5 !text-zinc-200">One account for the whole studio. Film it in rehearsal, get the score and the fixes the same day, and walk into the weekend with a plan for every number.</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <a href="#talk" className="st-btn st-btn-sunset justify-center">Talk to us about your studio</a>
            <Link href="/sample-analysis" className="st-btn st-btn-ghost justify-center">See a full report</Link>
          </div>
        </div>
      </section>

      <section className="st-wrap py-16 sm:py-24" aria-labelledby="tools">
        <h2 id="tools" className="st-h2 max-w-2xl text-balance" data-reveal>What your studio gets</h2>
        <dl className="mt-9 grid gap-x-12 sm:grid-cols-2">
          {TOOLS.map(([name, line]) => (
            <div key={name} className="border-t border-white/10 py-6" data-reveal>
              <dt className="text-[1.2rem] font-semibold text-white">{name}</dt>
              <dd className="mt-1.5 text-[1.02rem] leading-relaxed text-zinc-300">{line}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section id="talk" className="scroll-mt-20 border-t border-white/10 py-16 sm:py-24" aria-labelledby="price">
        <div className="st-wrap grid gap-12 lg:grid-cols-[1fr_1.1fr] lg:gap-20">
          <div>
            <h2 id="price" className="st-h2">$500 a month, set up with you</h2>
            <p className="mt-5 max-w-md text-[1.08rem] leading-relaxed text-zinc-300">Tell us about the studio and we&apos;ll set the account up with you.</p>
            <p className="mt-5 max-w-md text-[0.95rem] leading-relaxed text-zinc-400">Routine videos never leave the phone they&apos;re on. Still frames go to the AI and are deleted within 24 hours. Scores are AI practice scores, not official results.</p>
            <p className="mt-7 text-[0.95rem] text-zinc-400">Have an invite code? <Link href="/studio/join" className="text-white underline decoration-white/30 underline-offset-4">Join your studio</Link></p>
          </div>
          <ContactForm about="Studio plan" ask="About your studio" hint="How many dancers and routines, and when your next competition is" send="Start the conversation" />
        </div>
      </section>
      <FinalCurtain lead="scoring" />
      <StageMotion />
    </div>
  );
}
