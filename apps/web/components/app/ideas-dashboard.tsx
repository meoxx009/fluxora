"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, FlaskConical, Pencil, Plus, Trash2 } from "lucide-react";

import {
  BusinessCategoryCombobox,
  CityDistrictCombobox,
} from "@/components/app/business-selectors";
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
import {
  getCategoryById,
  getCityById,
  type BusinessCategoryId,
  type BusinessStageId,
  type MpCityId,
} from "@/lib/business-foundation";
import {
  CANONICAL_SAMPLE_IDEAS,
  buildCanonicalIdeaDbPayload,
  type CanonicalSampleIdea,
} from "@/lib/business-selectors";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useToast } from "@/hooks/use-toast";

export interface IdeaSummary {
  id: string;
  title: string;
  business_type: string;
  city: string;
  budget_inr: number;
  category_id?: BusinessCategoryId | null;
  city_id?: MpCityId | null;
  district?: string | null;
  business_stage?: BusinessStageId | null;
  selected_opportunity: { provenance?: string; label?: string } | null;
  created_at: string;
  updated_at: string;
}

const INR_FORMATTER = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const IDEA_SELECT_COLS =
  "id, title, business_type, city, budget_inr, category_id, city_id, district, business_stage, selected_opportunity, created_at, updated_at";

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
  const [editTarget, setEditTarget] = React.useState<IdeaSummary | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<IdeaSummary | null>(null);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [submitting, setSubmitting] = React.useState(false);
  const [seedingSample, setSeedingSample] = React.useState(false);
  const inFlightRef = React.useRef(false);

  // Create form fields (canonical IDs — zero free-text category or city)
  const [title, setTitle] = React.useState("");
  const [categoryId, setCategoryId] = React.useState<BusinessCategoryId | "">("");
  const [cityId, setCityId] = React.useState<MpCityId | "">("");
  const [budget, setBudget] = React.useState("200000");

  // Edit form fields
  const [editTitle, setEditTitle] = React.useState("");
  const [editCategoryId, setEditCategoryId] = React.useState<BusinessCategoryId | "">("");
  const [editCityId, setEditCityId] = React.useState<MpCityId | "">("");

  function resetCreateForm() {
    setTitle("");
    setCategoryId("");
    setCityId("");
    setBudget("200000");
    setFormError(null);
    setFieldErrors({});
  }

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlightRef.current) return;
    setFormError(null);
    setFieldErrors({});

    const built = buildCanonicalIdeaDbPayload({
      title,
      category_id: categoryId,
      city_id: cityId,
      budget_inr: budget,
    });
    if (!built.ok) {
      setFieldErrors(built.fieldErrors);
      setFormError(Object.values(built.fieldErrors)[0] ?? "Check your idea details.");
      return;
    }

    inFlightRef.current = true;
    setSubmitting(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from("ideas")
        .insert({
          user_id: userId,
          ...built.data,
        })
        .select(IDEA_SELECT_COLS)
        .single();

      if (error || !data) {
        setFormError(error?.message ?? "Could not create idea.");
        return;
      }

      setIdeas((prev) => [data as IdeaSummary, ...prev]);
      resetCreateForm();
      setCreateOpen(false);
      toast({ variant: "success", title: "Idea created", description: data.title });
      router.refresh();
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  }

  async function handleSeedSample(sample: CanonicalSampleIdea = CANONICAL_SAMPLE_IDEAS[0]!) {
    if (inFlightRef.current) return;
    const built = buildCanonicalIdeaDbPayload({
      title: `${sample.title} (Sample)`,
      category_id: sample.category_id,
      city_id: sample.city_id,
      budget_inr: sample.budget_inr,
    });
    if (!built.ok) return;

    inFlightRef.current = true;
    setSeedingSample(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from("ideas")
        .insert({
          user_id: userId,
          ...built.data,
          selected_opportunity: {
            provenance: "sample",
            label: `Sample: ${built.data.business_type} in ${built.data.district}, Madhya Pradesh`,
          },
        })
        .select(IDEA_SELECT_COLS)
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
        description: `${built.data.title} — labelled Sample data.`,
      });
      router.refresh();
    } finally {
      inFlightRef.current = false;
      setSeedingSample(false);
    }
  }

  function openEditModal(idea: IdeaSummary) {
    setFormError(null);
    setFieldErrors({});
    setEditTitle(idea.title);
    setEditCategoryId(idea.category_id ?? "");
    setEditCityId(idea.city_id ?? "");
    setEditTarget(idea);
  }

  async function handleEdit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editTarget || inFlightRef.current) return;
    setFormError(null);
    setFieldErrors({});

    const built = buildCanonicalIdeaDbPayload({
      title: editTitle,
      category_id: editCategoryId,
      city_id: editCityId,
      budget_inr: editTarget.budget_inr,
    });
    if (!built.ok) {
      setFieldErrors(built.fieldErrors);
      setFormError(Object.values(built.fieldErrors)[0] ?? "Select valid name, category, and city.");
      return;
    }

    inFlightRef.current = true;
    setSubmitting(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from("ideas")
        .update({
          title: built.data.title,
          category_id: built.data.category_id,
          city_id: built.data.city_id,
          district: built.data.district,
          business_type: built.data.business_type,
          city: built.data.city,
        })
        .eq("id", editTarget.id)
        .select(IDEA_SELECT_COLS)
        .single();

      if (error || !data) {
        setFormError(error?.message ?? "Could not update idea.");
        return;
      }

      setIdeas((prev) => prev.map((item) => (item.id === data.id ? (data as IdeaSummary) : item)));
      setEditTarget(null);
      toast({ variant: "success", title: "Idea updated", description: data.title });
      router.refresh();
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget || inFlightRef.current) return;
    inFlightRef.current = true;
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
      inFlightRef.current = false;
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
            Create, edit, or delete ideas using FLUXORA&apos;s 15 categories and 5 Madhya Pradesh
            cities.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Button
            variant="secondary"
            size="md"
            loading={seedingSample}
            loadingLabel="Adding sample…"
            onClick={() => void handleSeedSample(CANONICAL_SAMPLE_IDEAS[0])}
          >
            <FlaskConical className="size-4" strokeWidth={1.5} aria-hidden="true" />
            Start from sample idea
          </Button>
          <Button
            variant="primary"
            size="md"
            onClick={() => {
              resetCreateForm();
              setCreateOpen(true);
            }}
            data-testid="new-idea-button"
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
              Create your own business idea across 15 categories in Bhopal, Rewa, Sagar, Jabalpur,
              or Indore — or start from a clearly labelled sample idea.
            </CardDescription>
          </CardHeader>
          <CardFooter className="flex-wrap gap-3">
            <Button
              variant="primary"
              onClick={() => {
                resetCreateForm();
                setCreateOpen(true);
              }}
            >
              <Plus className="size-4" strokeWidth={1.5} aria-hidden="true" />
              Create your first idea
            </Button>
            {CANONICAL_SAMPLE_IDEAS.map((sample) => (
              <Button
                key={sample.key}
                variant="outline"
                size="sm"
                loading={seedingSample}
                onClick={() => void handleSeedSample(sample)}
              >
                Sample: {sample.title}
              </Button>
            ))}
          </CardFooter>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {ideas.map((idea) => {
            const isSample = idea.selected_opportunity?.provenance === "sample";
            const canonicalCategory = getCategoryById(idea.category_id);
            const canonicalCity = getCityById(idea.city_id);
            const isLegacyUnmapped = !canonicalCategory || !canonicalCity;
            return (
              <Card key={idea.id} variant="interactive" className="flex h-full flex-col">
                <CardHeader className="gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant="neutral" className="tracking-normal normal-case">
                      {canonicalCity ? `${canonicalCity.name}, ${canonicalCity.state}` : idea.city}
                    </Badge>
                    <div className="flex items-center gap-1.5">
                      {isLegacyUnmapped && (
                        <Badge variant="taupe" className="tracking-normal normal-case">
                          Map category/city
                        </Badge>
                      )}
                      {isSample && <ProvenanceBadge provenance="sample" />}
                    </div>
                  </div>
                  <CardTitle className="font-display text-xl">{idea.title}</CardTitle>
                  <CardDescription>
                    {canonicalCategory ? canonicalCategory.name : idea.business_type}
                  </CardDescription>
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
                      aria-label={`Edit ${idea.title}`}
                      onClick={() => openEditModal(idea)}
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

      {/* Create Idea Dialog — Canonical Category & City Comboboxes */}
      <Dialog
        open={createOpen}
        onOpenChange={(nextOpen) => {
          setCreateOpen(nextOpen);
          if (!nextOpen) resetCreateForm();
        }}
      >
        <DialogContent className="overflow-visible">
          <DialogHeader>
            <DialogTitle>Create a new idea</DialogTitle>
            <DialogDescription>
              Saved privately to your Supabase account under row-level security.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="flex flex-col gap-4" noValidate>
            {formError && <Banner variant="danger">{formError}</Banner>}
            <Input
              label="Idea name"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Organic Cafe"
              error={fieldErrors.title}
              required
            />
            <BusinessCategoryCombobox
              id="create-idea-category"
              value={categoryId}
              onChange={(next) => {
                setCategoryId(next);
                setFieldErrors((prev) => ({ ...prev, category_id: "" }));
              }}
              error={fieldErrors.category_id || undefined}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <CityDistrictCombobox
                id="create-idea-city"
                value={cityId}
                onChange={(next) => {
                  setCityId(next);
                  setFieldErrors((prev) => ({ ...prev, city_id: "" }));
                }}
                error={fieldErrors.city_id || undefined}
              />
              <Input
                label="Budget (₹)"
                type="number"
                min={1000}
                step={1000}
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                error={fieldErrors.budget_inr}
                required
              />
            </div>
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline">
                  Cancel
                </Button>
              </DialogClose>
              <Button
                type="submit"
                variant="primary"
                loading={submitting}
                loadingLabel="Saving…"
                data-testid="submit-create-idea"
              >
                Create idea
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Idea Dialog — Update Name, Category & City Canonically */}
      <Dialog open={Boolean(editTarget)} onOpenChange={(open) => !open && setEditTarget(null)}>
        <DialogContent className="overflow-visible">
          <DialogHeader>
            <DialogTitle>Edit idea</DialogTitle>
            <DialogDescription>
              Update name, canonical business category, or Madhya Pradesh city. Saved historical
              financial snapshots are never altered.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEdit} className="flex flex-col gap-4" noValidate>
            {formError && <Banner variant="danger">{formError}</Banner>}
            <Input
              label="Idea name"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              error={fieldErrors.title}
              required
            />
            <BusinessCategoryCombobox
              id="edit-idea-category"
              value={editCategoryId}
              onChange={(next) => {
                setEditCategoryId(next);
                setFieldErrors((prev) => ({ ...prev, category_id: "" }));
              }}
              error={fieldErrors.category_id || undefined}
            />
            <CityDistrictCombobox
              id="edit-idea-city"
              value={editCityId}
              onChange={(next) => {
                setEditCityId(next);
                setFieldErrors((prev) => ({ ...prev, city_id: "" }));
              }}
              error={fieldErrors.city_id || undefined}
            />
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline">
                  Cancel
                </Button>
              </DialogClose>
              <Button type="submit" variant="primary" loading={submitting} loadingLabel="Saving…">
                Save changes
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
