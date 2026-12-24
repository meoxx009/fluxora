import { SimulatorWorkspace } from "@/components/app/simulator-workspace";
import { getDemoFinanceInputs } from "@/lib/finance-form";

export default function DemoSimulatorPage() {
  return <SimulatorWorkspace mode="demo" financeInputs={getDemoFinanceInputs()} />;
}
