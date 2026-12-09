import { Attribution } from "ox/erc8021";
import type { Hex } from "viem";
import { builderCode } from "./env";

/**
 * ERC-8021 Builder Code suffix appended to every Bellwar transaction so Base can attribute
 * onchain activity to the app. Empty when no code is configured (attribution is then skipped).
 */
export const DATA_SUFFIX: Hex | undefined = builderCode
  ? Attribution.toDataSuffix({ codes: [builderCode] })
  : undefined;
