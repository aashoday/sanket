import { MaintainerGate } from "@/components/maintainer/gate";

/** Guards every maintainer route. */
export default function MaintainerLayout({ children }: { children: React.ReactNode }) {
    return <MaintainerGate>{children}</MaintainerGate>;
}
