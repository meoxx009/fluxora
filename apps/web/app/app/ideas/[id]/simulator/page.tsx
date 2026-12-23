import { ModulePlaceholderView } from "@/components/app";

export default async function IdeaSimulatorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ModulePlaceholderView slug="simulator" basePath={`/app/ideas/${id}`} />;
}
