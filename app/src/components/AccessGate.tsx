"use client";
import { useState, useSyncExternalStore } from "react";

const KEY = "bellwar:access-attested:v1";

/** One-time eligibility attestation. US persons are blocked by geo in proxy.ts and here by self-attestation. */
export function AccessGate() {
  const attested = useSyncExternalStore(
    () => () => {},
    () => !!localStorage.getItem(KEY),
    () => true,
  );
  const [dismissed, setDismissed] = useState(false);
  if (attested || dismissed) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#3a1858]/75 p-4 sm:items-center">
      <div className="card w-full max-w-md p-7" role="dialog" aria-modal aria-labelledby="gate-title">
        <h2 id="gate-title" className="heading text-3xl">Before You Enter</h2>
        <ul className="mt-4 space-y-2.5 leading-relaxed">
          <li>• I am not a US person and not located in the United States or a sanctioned region.</li>
          <li>• I understand Bellwar memecoins are not stocks and give no rights to any company.</li>
          <li>• I understand backing a meme is a game, and I may only get my USDC back.</li>
        </ul>
        <div className="mt-6 flex gap-3">
          <button
            className="btn-primary flex-1"
            onClick={() => {
              localStorage.setItem(KEY, String(Date.now()));
              setDismissed(true);
            }}
          >
            I agree
          </button>
          <a className="btn-ghost" href="/restricted">I can&apos;t</a>
        </div>
      </div>
    </div>
  );
}
