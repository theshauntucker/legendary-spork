/** One app screen in a plain phone body. The picture already has its status bar. */
export default function AppScreen({ name, alt, eager = false, className = "" }: { name: "score" | "moments" | "season" | "fixes" | "plan"; alt: string; eager?: boolean; className?: string }) {
  return (
    <div className={`st-phone ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/app/screens/${name}.webp`} alt={alt} width={720} height={1565} loading={eager ? "eager" : "lazy"} decoding="async" />
    </div>
  );
}
