import { createConfig, http, cookieStorage, createStorage } from "wagmi";
import { baseAccount, injected } from "wagmi/connectors";
import { chain, rpcUrl } from "./env";
import { DATA_SUFFIX } from "./attribution";

export const config = createConfig({
  chains: [chain],
  connectors: [
    baseAccount({ appName: "Bellwar", appLogoUrl: "https://bellwar.fun/icon.png" }),
    injected({ shimDisconnect: true }),
  ],
  transports: { [chain.id]: http(rpcUrl) } as Record<typeof chain.id, ReturnType<typeof http>>,
  // Builder Code attribution on every transaction sent through wagmi.
  dataSuffix: DATA_SUFFIX,
  ssr: true,
  storage: createStorage({ storage: cookieStorage }),
});

declare module "wagmi" {
  interface Register {
    config: typeof config;
  }
}
