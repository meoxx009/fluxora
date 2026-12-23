import { ModulePlaceholderView } from "@/components/app";

export default async function IdeaSuppliersPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ModulePlaceholderView slug="suppliers" basePath={`/app/ideas/${id}`} />;
}
