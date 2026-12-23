import { ModulePlaceholderView } from "@/components/app";

export default async function IdeaBlueprintPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ModulePlaceholderView slug="blueprint" basePath={`/app/ideas/${id}`} />;
}
