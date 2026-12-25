import TrackedClip from "./TrackedClip";

/**
 * One layout for sign up, log in and the password screens. Phones get the
 * form and nothing else; on a wide screen the tracked dancer plays beside it.
 */
export default function AuthShell({
  title,
  sub,
  children,
  foot,
}: {
  title: React.ReactNode;
  sub?: React.ReactNode;
  children: React.ReactNode;
  foot?: React.ReactNode;
}) {
  return (
    <div className="rx-auth">
      <div className="rx-auth-stage">
        <TrackedClip className="absolute inset-0" />
        <span className="rx-demo-tag absolute left-4 top-4">Demo · AI-generated dancer</span>
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-7 pt-24">
          <p className="font-[family-name:var(--font-display)] text-3xl font-semibold leading-tight text-white">
            Score a routine. Fix it fast.
          </p>
          <p className="mt-2 max-w-sm text-[0.95rem] leading-relaxed text-[#C9C6D2]">
            A judge-style score out of 300 and the exact moments to fix, for dance and cheer.
          </p>
        </div>
      </div>
      <div className="rx-auth-form">
        <h1 className="rx-h1">{title}</h1>
        {sub && <p className="rx-sub mt-2.5">{sub}</p>}
        <div className="mt-6">{children}</div>
        {foot && <div className="mt-7 text-center text-[0.95rem] text-[#A9A7B2]">{foot}</div>}
      </div>
    </div>
  );
}
