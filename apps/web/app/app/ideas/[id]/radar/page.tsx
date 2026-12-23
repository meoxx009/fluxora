import { ModulePlaceholderView } from "@/components/app";

export default async function IdeaRadarPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ModulePlaceholderView slug="radar" basePath={`/app/ideas/${id}`} />;
}
