import { CopyrightFlow } from "./CopyrightFlow";
import { WalletProvider } from "../contexts/WalletContext";

export default function CopyrightFlowRoute() {
  return (
    <WalletProvider>
      <CopyrightFlow />
    </WalletProvider>
  );
}
