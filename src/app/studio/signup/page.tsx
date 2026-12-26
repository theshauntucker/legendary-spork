import StudioPitch from "./StudioPitch";
import StudioSetup from "./StudioSetup";

/** The public page sells and starts a conversation. The form is only for the link we send after that. */
export default async function StudioSignupPage({ searchParams }: { searchParams: Promise<{ setup?: string }> }) {
  return (await searchParams).setup === "1" ? <StudioSetup /> : <StudioPitch />;
}
