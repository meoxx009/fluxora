import { FinancePlanner } from "@/components/app/finance-planner";
import { getDemoFinanceInputs } from "@/lib/finance-form";

export default function DemoFinancePage() {
  return <FinancePlanner mode="demo" initialInputs={getDemoFinanceInputs()} />;
}
