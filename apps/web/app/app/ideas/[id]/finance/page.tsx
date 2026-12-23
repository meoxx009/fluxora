import { ModulePlaceholderView } from "@/components/app";

export default async function IdeaFinancePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ModulePlaceholderView slug="finance" basePath={`/app/ideas/${id}`} />;
}
