export const metadata = { title: "Not available in your region" };

export default function Restricted() {
  return (
    <div className="mx-auto max-w-lg py-24 text-center">
      <h1 className="heading text-[clamp(2.4rem,7vw,4.5rem)]">Bellwar isn&apos;t available here</h1>
      <p className="mt-4 text-mute">
        Bellwar is not offered to US persons or to people in restricted regions. Thanks for understanding.
      </p>
    </div>
  );
}
