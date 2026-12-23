import { ModulePlaceholderView } from "@/components/app";

export default async function IdeaLegalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ModulePlaceholderView slug="legal" basePath={`/app/ideas/${id}`} />;
}
