"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, FlaskConical, Pencil, Plus, Trash2 } from "lucide-react";
import { z } from "zod";

import {
  Badge,
  Banner,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  ProvenanceBadge,
} from "@/components/ui";
import { DEMO_IDEA } from "@/content/demo";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useToast } from "@/hooks/use-toast";

export interface IdeaSummary {
  id: string;
  title: string;
  business_type: string;
  city: string;
  budget_inr: number;
  selected_opportunity: { provenance?: string; label?: string } | null;
  created_at: string;
  updated_at: string;
}

const INR_FORMATTER = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

const CreateIdeaSchema = z.object({
  title: z.string().trim().min(2, "Enter an idea name (at least 2 characters).").max(80),
  business_type: z.string().trim().min(2, "Enter a category (e.g. Perfume, Apparel).").max(60),
  city: z.string().trim().min(2, "Enter a launch city.").max(60),
  budget_inr: z.coerce
    .number()
    .int("Budget must be a whole number in ₹.")
    .min(1000, "Enter a budget of at least ₹1,000.")
    .max(50000000, "Enter a realistic startup budget."),
});

const RenameIdeaSchema = z.object({
  title: z.string().trim().min(2, "Enter an idea name (at least 2 characters).").max(80),
});

export function IdeasDashboard({
  initialIdeas,
  userId,
}: {
  initialIdeas: IdeaSummary[];
  userId: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [ideas, setIdeas] = React.useState<IdeaSummary[]>(initialIdeas);
  const [createOpen, setCreateOpen] = React.useState(false);
  const [renameTarget, setRenameTarget] = React.useState<IdeaSummary | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<IdeaSummary | null>(null);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [seedingSample, setSeedingSample] = React.useState(false);

  // Create form fields
  const [title, setTitle] = React.useState("");
  const [businessType, setBusinessType] = React.useState("");
  const [city, setCity] = React.useState("");
  const [budget, setBudget] = React.useState("200000");

  // Rename field
  const [renameValue, setRenameValue] = React.useState("");

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const parsed = CreateIdeaSchema.safeParse({
      title,
      business_type: businessType,
      city,
      budget_inr: budget,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Check your idea details.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from("ideas")
        .insert({
          user_id: userId,
          title: parsed.data.title,
          business_type: parsed.data.business_type,
          city: parsed.data.city,
          budget_inr: parsed.data.budget_inr,
        })
        .select(
          "id, title, business_type, city, budget_inr, selected_opportunity, created_at, updated_at",
        )
        .single();

      if (error || !data) {
        setFormError(error?.message ?? "Could not create idea.");
        return;
      }

      setIdeas((prev) => [data as IdeaSummary, ...prev]);
      setTitle("");
      setBusinessType("");
      setCity("");
      setBudget("200000");
      setCreateOpen(false);
      toast({ variant: "success", title: "Idea created", description: data.title });
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSeedSample() {
    setSeedingSample(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from("ideas")
        .insert({
          user_id: userId,
          title: `${DEMO_IDEA.name} (Sample)`,
          business_type: DEMO_IDEA.businessType,
          city: DEMO_IDEA.city,
          budget_inr: 200000,
          selected_opportunity: {
            provenance: "sample",
            label: "Started from Jaipur perfume demo inputs",
          },
        })
        .select(
          "id, title, business_type, city, budget_inr, selected_opportunity, created_at, updated_at",
        )
        .single();

      if (error || !data) {
        toast({
          variant: "destructive",
          title: "Could not add sample idea",
          description: error?.message ?? "Please try again.",
        });
        return;
      }

      setIdeas((prev) => [data as IdeaSummary, ...prev]);
      toast({
        variant: "success",
        title: "Sample idea added",
        description: "Labelled Sample data. Edit or delete it anytime.",
      });
      router.refresh();
    } finally {
      setSeedingSample(false);
    }
  }

  async function handleRename(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!renameTarget) return;
    setFormError(null);

    const parsed = RenameIdeaSchema.safeParse({ title: renameValue });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Enter a valid name.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from("ideas")
        .update({ title: parsed.data.title })
        .eq("id", renameTarget.id)
        .select(
          "id, title, business_type, city, budget_inr, selected_opportunity, created_at, updated_at",
        )
        .single();

      if (error || !data) {
        setFormError(error?.message ?? "Could not rename idea.");
        return;
      }

      setIdeas((prev) => prev.map((item) => (item.id === data.id ? (data as IdeaSummary) : item)));
      setRenameTarget(null);
      toast({ variant: "success", title: "Idea renamed", description: data.title });
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from("ideas").delete().eq("id", deleteTarget.id);
      if (error) {
        toast({
          variant: "destructive",
          title: "Could not delete idea",
          description: error.message,
        });
        return;
      }
      setIdeas((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      const deletedName = deleteTarget.title;
      setDeleteTarget(null);
      toast({ title: "Idea deleted", description: deletedName });
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1.5">
          <p className="type-label text-ink-muted">Your workspace</p>
          <h1 className="type-h1 text-ink">Ideas</h1>
          <p className="type-body text-ink-muted">
            Create, rename, or delete ideas protected by row-level security.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Button
            variant="secondary"
            size="md"
            loading={seedingSample}
            loadingLabel="Adding sample…"
            onClick={handleSeedSample}
          >
            <FlaskConical className="size-4" strokeWidth={1.5} aria-hidden="true" />
            Start from sample idea
          </Button>
          <Button
            variant="primary"
            size="md"
            onClick={() => {
              setFormError(null);
              setCreateOpen(true);
            }}
          >
            <Plus className="size-4" strokeWidth={1.5} aria-hidden="true" />
            New idea
          </Button>
        </div>
      </div>

      {ideas.length === 0 ? (
        <Card variant="warm" className="border-ice">
          <CardHeader className="gap-2">
            <CardTitle className="font-display text-2xl">No ideas saved yet</CardTitle>
            <CardDescription>
              Create your own D2C idea, or explicitly click &ldquo;Start from sample idea&rdquo; to
              copy the Jaipur perfume inputs (labelled Sample data).
            </CardDescription>
          </CardHeader>
          <CardFooter className="flex-wrap gap-3">
            <Button variant="primary" onClick={() => setCreateOpen(true)}>
              <Plus className="size-4" strokeWidth={1.5} aria-hidden="true" />
              Create your first idea
            </Button>
            <Button variant="outline" onClick={handleSeedSample} loading={seedingSample}>
              Start from sample idea
            </Button>
          </CardFooter>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {ideas.map((idea) => {
            const isSample = idea.selected_opportunity?.provenance === "sample";
            return (
              <Card key={idea.id} variant="interactive" className="flex h-full flex-col">
                <CardHeader className="gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant="neutral" className="tracking-normal normal-case">
                      {idea.city}
                    </Badge>
                    {isSample && <ProvenanceBadge provenance="sample" />}
                  </div>
                  <CardTitle className="font-display text-xl">{idea.title}</CardTitle>
                  <CardDescription>{idea.business_type}</CardDescription>
                </CardHeader>
                <CardContent className="mt-auto pb-4">
                  <p className="type-label text-ink-muted">Initial budget</p>
                  <p className="type-numeric text-xl text-ink">
                    ₹{INR_FORMATTER.format(idea.budget_inr)}
                  </p>
                </CardContent>
                <CardFooter className="flex items-center justify-between gap-2 border-t border-ice pt-4">
                  <Button asChild variant="primary" size="sm">
                    <Link href={`/app/ideas/${idea.id}`}>
                      Open
                      <ArrowRight className="size-4" strokeWidth={1.5} aria-hidden="true" />
                    </Link>
                  </Button>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Rename ${idea.title}`}
                      onClick={() => {
                        setFormError(null);
                        setRenameValue(idea.title);
                        setRenameTarget(idea);
                      }}
                    >
                      <Pencil className="size-4" strokeWidth={1.5} aria-hidden="true" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete ${idea.title}`}
                      onClick={() => setDeleteTarget(idea)}
                    >
                      <Trash2 className="size-4 text-danger" strokeWidth={1.5} aria-hidden="true" />
                    </Button>
                  </div>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create Idea Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create a new idea</DialogTitle>
            <DialogDescription>
              Saved privately to your Supabase account under row-level security.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="flex flex-col gap-4">
            {formError && <Banner variant="danger">{formError}</Banner>}
            <Input
              label="Idea name"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Organic soap brand"
              required
            />
            <Input
              label="Category"
              value={businessType}
              onChange={(e) => setBusinessType(e.target.value)}
              placeholder="e.g. Skincare & cosmetics"
              required
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="City"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. Pune"
                required
              />
              <Input
                label="Budget (₹)"
                type="number"
                min={1000}
                step={1000}
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline">
                  Cancel
                </Button>
              </DialogClose>
              <Button type="submit" variant="primary" loading={submitting} loadingLabel="Saving…">
                Create idea
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Rename Idea Dialog */}
      <Dialog open={Boolean(renameTarget)} onOpenChange={(open) => !open && setRenameTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename idea</DialogTitle>
            <DialogDescription>Update the display name for this workspace.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRename} className="flex flex-col gap-4">
            {formError && <Banner variant="danger">{formError}</Banner>}
            <Input
              label="Idea name"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              required
            />
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline">
                  Cancel
                </Button>
              </DialogClose>
              <Button type="submit" variant="primary" loading={submitting} loadingLabel="Saving…">
                Save name
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Idea Confirmation Dialog */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this idea?</DialogTitle>
            <DialogDescription>
              This removes &ldquo;{deleteTarget?.title}&rdquo; and its linked rows permanently.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="button"
              variant="destructive"
              loading={submitting}
              loadingLabel="Deleting…"
              onClick={handleDelete}
            >
              Delete idea
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
