"use client";
import { useCallback, useState } from "react";
import type { Abi, Address } from "viem";
import { useConfig } from "wagmi";
import {
  getCapabilities,
  sendCalls,
  waitForCallsStatus,
  waitForTransactionReceipt,
  sendTransaction,
} from "wagmi/actions";
import { encodeFunctionData } from "viem";
import { chain, paymasterUrl } from "@/lib/env";
import { DATA_SUFFIX } from "@/lib/attribution";

export type Call = { to: Address; abi: Abi; functionName: string; args?: readonly unknown[] };

/**
 * Sends contract calls with Builder Code attribution.
 * - Smart wallets that support atomic batches (Base Account): one EIP-5792 batch, one prompt,
 *   `dataSuffix` capability, optional paymaster gas sponsorship.
 * - Other wallets: one transaction per call, each mined before the next (so approve lands before
 *   back); the wagmi client-level `dataSuffix` attributes them.
 */
export function useBellwarTx(opts: { onSuccess?: () => void } = {}) {
  const config = useConfig();
  const [isPending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const { onSuccess } = opts;

  const send = useCallback(
    async (calls: Call[]) => {
      setError(undefined);
      setPending(true);
      try {
        const caps = await getCapabilities(config, { chainId: chain.id }).catch(() => undefined);
        const atomic = caps?.atomic?.status === "supported" || caps?.atomic?.status === "ready";
        if (atomic) {
          const capabilities: Record<string, unknown> = {};
          if (paymasterUrl) capabilities.paymasterService = { url: paymasterUrl, optional: true };
          if (DATA_SUFFIX) capabilities.dataSuffix = { value: DATA_SUFFIX, optional: true };
          const { id } = await sendCalls(config, {
            chainId: chain.id,
            calls: calls.map((c) => ({
              to: c.to,
              data: encodeFunctionData({ abi: c.abi, functionName: c.functionName, args: c.args ?? [] }),
            })),
            capabilities,
          });
          const res = await waitForCallsStatus(config, { id });
          if (res.status !== "success") throw new Error("Transaction reverted");
        } else {
          for (const c of calls) {
            // Same calldata as writeContract; the wagmi client appends the Builder Code suffix.
            const hash = await sendTransaction(config, {
              chainId: chain.id,
              to: c.to,
              data: encodeFunctionData({ abi: c.abi, functionName: c.functionName, args: c.args ?? [] }),
            });
            const r = await waitForTransactionReceipt(config, { hash, chainId: chain.id });
            if (r.status !== "success") throw new Error("Transaction reverted");
          }
        }
        onSuccess?.();
      } catch (e) {
        const err = e as { shortMessage?: string; message?: string };
        const msg = err.shortMessage ?? err.message ?? "Transaction failed";
        setError(/rejected|denied/i.test(msg) ? "Request rejected in wallet" : msg);
      } finally {
        setPending(false);
      }
    },
    [config, onSuccess],
  );

  return { send, error, isPending, clearError: () => setError(undefined) };
}
