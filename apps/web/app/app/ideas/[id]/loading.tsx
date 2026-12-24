import { Skeleton } from "@/components/ui";

export default function IdeaWorkspaceLoading() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading module">
      <Skeleton className="h-8 w-56" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Skeleton className="h-40 rounded-2xl" />
        <Skeleton className="h-40 rounded-2xl" />
      </div>
      <Skeleton className="h-72 w-full rounded-2xl" />
    </div>
  );
}
