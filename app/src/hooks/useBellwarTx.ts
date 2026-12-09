"use client";
import { useCallback, useEffect, useState } from "react";
import { encodeFunctionData, type Abi, type Address } from "viem";
import { useSendCalls, useWaitForCallsStatus } from "wagmi";
import { paymasterUrl } from "@/lib/env";
import { DATA_SUFFIX } from "@/lib/attribution";

export type Call = { to: Address; abi: Abi; functionName: string; args?: readonly unknown[] };

/**
 * Sends one or more contract calls as a single EIP-5792 batch.
 * - Smart wallets (Base Account) get one prompt, optional gas sponsorship (paymaster) and the
 *   Builder Code as a `dataSuffix` capability.
 * - Plain EOAs fall back to sequential transactions; the wagmi-level dataSuffix still attributes them.
 */
export function useBellwarTx(opts: { onSuccess?: () => void } = {}) {
  const { sendCallsAsync, isPending: sending, reset } = useSendCalls();
  const [id, setId] = useState<string>();
  const [error, setError] = useState<string>();
  const status = useWaitForCallsStatus({ id, query: { enabled: !!id } });
  const { onSuccess } = opts;

  useEffect(() => {
    if (status.data?.status === "success") {
      onSuccess?.();
      setId(undefined);
      reset();
    } else if (status.data?.status === "failure") {
      setError("Transaction reverted");
      setId(undefined);
    }
  }, [status.data?.status, onSuccess, reset]);

  const send = useCallback(
    async (calls: Call[]) => {
      setError(undefined);
      try {
        const capabilities: Record<string, unknown> = {};
        if (paymasterUrl) capabilities.paymasterService = { url: paymasterUrl, optional: true };
        if (DATA_SUFFIX) capabilities.dataSuffix = { value: DATA_SUFFIX, optional: true };
        const res = await sendCallsAsync({
          calls: calls.map((c) => ({
            to: c.to,
            data: encodeFunctionData({ abi: c.abi, functionName: c.functionName, args: c.args ?? [] }),
          })),
          capabilities,
          experimental_fallback: true,
        });
        setId(res.id);
      } catch (e) {
        const msg = (e as { shortMessage?: string; message?: string }).shortMessage ?? (e as Error).message;
        setError(msg.includes("User rejected") ? "Request rejected in wallet" : msg);
      }
    },
    [sendCallsAsync],
  );

  return { send, error, isPending: sending || (!!id && status.isLoading), clearError: () => setError(undefined) };
}
