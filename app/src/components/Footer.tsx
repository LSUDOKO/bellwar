import { Socials } from "./landing/bits";

export function Footer() {
  return (
    <footer className="mx-auto mt-24 max-w-6xl px-4 pb-10">
      <div className="relative overflow-hidden rounded-[28px] border-[3px] border-ink bg-lilac-pale p-6 shadow-[7px_7px_0_var(--color-ink)] md:p-10">
        <p className="heading max-w-xl text-4xl md:text-6xl">Back the bell. Win the war.</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/stickers/gladiator-aapl.webp" alt="" className="sticker absolute -bottom-2 right-4 hidden w-56 md:block" />
        <div className="mt-6">
          <Socials />
        </div>
        <p className="mt-6 max-w-2xl text-sm text-mute">
          Bellwar is a meme game around tokenized-stock market events on Base. Memecoins are not stocks and carry no
          rights to the underlying company. Not available to US persons. Nothing here is financial advice.
        </p>
      </div>
    </footer>
  );
}
