"use client";
import { useEffect, useRef, useState } from "react";
import { useAccount, useConnect, useDisconnect, useReadContract, useSwitchChain } from "wagmi";
import { mockUsdcAbi } from "@/lib/abi";
import { addresses, chain, isTestnet } from "@/lib/env";
import { short, usd } from "@/lib/format";
import { useBellwarTx } from "@/hooks/useBellwarTx";

export function ConnectButton() {
  const { address, chainId, isConnected } = useAccount();
  const { connectors, connect, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain } = useSwitchChain();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { data: bal, refetch } = useReadContract({
    address: addresses.usdc,
    abi: mockUsdcAbi,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: { enabled: !!address, refetchInterval: 10_000 },
  });
  const faucet = useBellwarTx({ onSuccess: () => refetch() });

  useEffect(() => {
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  if (!isConnected)
    return (
      <div className="relative" ref={ref}>
        <button className="btn-primary" onClick={() => setOpen((o) => !o)} disabled={isPending}>
          {isPending ? "Connecting…" : "Connect"}
        </button>
        {open && (
          <div className="card absolute right-0 z-50 mt-2 w-60 p-2">
            {connectors.map((c) => (
              <button
                key={c.uid}
                className="w-full rounded-lg px-3 py-2.5 text-left text-sm hover:bg-panel-2"
                onClick={() => {
                  connect({ connector: c, chainId: chain.id });
                  setOpen(false);
                }}
              >
                {c.name === "Injected" ? "Browser wallet" : c.name}
                {c.id === "baseAccount" && <span className="ml-2 text-xs text-bell">gasless</span>}
              </button>
            ))}
          </div>
        )}
      </div>
    );

  if (chainId !== chain.id)
    return (
      <button className="btn-bell" onClick={() => switchChain({ chainId: chain.id })}>
        Switch to {chain.name}
      </button>
    );

  return (
    <div className="relative flex items-center gap-2" ref={ref}>
      {isTestnet && (
        <button
          className="btn-ghost hidden sm:inline-flex"
          disabled={faucet.isPending}
          onClick={() => faucet.send([{ to: addresses.usdc, abi: mockUsdcAbi, functionName: "faucet" }])}
          title="Mint 1,000 test USDC (once per hour)"
        >
          {faucet.isPending ? "Minting…" : "+ Test USDC"}
        </button>
      )}
      <button className="btn-ghost font-mono" onClick={() => setOpen((o) => !o)}>
        <span className="text-bull">{usd(bal as bigint | undefined)}</span>
        <span className="text-mute">·</span>
        {short(address)}
      </button>
      {open && (
        <div className="card absolute right-0 top-12 z-50 w-56 p-2">
          <a href="/me" className="block rounded-lg px-3 py-2 text-sm hover:bg-panel-2">My wars &amp; claims</a>
          <button className="w-full rounded-lg px-3 py-2 text-left text-sm text-bear hover:bg-panel-2" onClick={() => disconnect()}>
            Disconnect
          </button>
        </div>
      )}
      {faucet.error && <span className="sr-only">{faucet.error}</span>}
    </div>
  );
}
