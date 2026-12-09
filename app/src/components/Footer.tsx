export function Footer() {
  return (
    <footer className="mt-24 border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-xs text-mute md:flex-row md:items-center md:justify-between">
        <p>
          Bellwar is a meme game around tokenized-stock market events on Base. Memecoins are not stocks and carry
          no rights to the underlying company. Not available to US persons. Nothing here is financial advice.
        </p>
        <p className="shrink-0">
          Built on <span className="text-base-2">Base</span> ·{" "}
          <a className="underline hover:text-white" href="https://github.com/LSUDOKO/bellwar">Source</a>
        </p>
      </div>
    </footer>
  );
}
