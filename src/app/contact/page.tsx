import ContactForm from "@/components/ContactForm";

export default function ContactPage() {
  return (
    <div className="rx-screen">
      <h1 className="rx-h1">Write to us</h1>
      <p className="rx-sub mb-6 mt-2">Questions, problems, ideas. Shaun, who built RoutineX, reads every one and replies within 24 hours.</p>
      <ContactForm />
      <p className="rx-note mt-5 text-center">Or email <a href="mailto:danceroutinex@gmail.com" className="underline underline-offset-2">danceroutinex@gmail.com</a></p>
    </div>
  );
}
