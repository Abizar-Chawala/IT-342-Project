import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { isDemoSession } from "@/lib/demo-auth";
import { RECIPE_CATEGORIES, RECIPE_DIFFICULTIES } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/share")({
  head: () => ({
    meta: [
      { title: "Share a Recipe — Thyme" },
      { name: "description", content: "Share your own recipe with the Thyme community." },
    ],
  }),
  component: SharePage,
});

const inputClass =
  "mt-1 w-full rounded-lg border px-3 py-2 text-base text-ink outline-none focus:ring-2";
const inputStyle = { background: "var(--parchment)", borderColor: "var(--parchment-dark)" };

const lines = (text: string) =>
  text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

function SharePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    title: "",
    category: RECIPE_CATEGORIES[0] as string,
    cuisine: "",
    difficulty: "Easy" as string,
    prep: "10",
    cook: "20",
    servings: "2",
    ingredients: "",
    instructions: "",
    tags: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (key: keyof typeof form) => (value: string) =>
    setForm((f) => ({ ...f, [key]: value }));

  if (isDemoSession()) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center text-sm text-muted-foreground">
        Sharing recipes needs a real account. Exit demo mode on the Account page and sign in.
      </div>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { id } = await api<{ id: number }>("/api/community/recipes", {
        method: "POST",
        body: JSON.stringify({
          title: form.title,
          category: form.category,
          cuisine: form.cuisine,
          difficulty: form.difficulty,
          prep_time_minutes: Number(form.prep),
          cook_time_minutes: Number(form.cook),
          servings: Number(form.servings),
          ingredients: lines(form.ingredients),
          instructions: lines(form.instructions),
          tags: form.tags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
        }),
      });
      await queryClient.invalidateQueries({ queryKey: ["community"] });
      await queryClient.invalidateQueries({ queryKey: ["my-recipes"] });
      void navigate({ to: "/recipe/$id", params: { id: String(id) } });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't share the recipe. Try again.");
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="font-display text-4xl font-bold" style={{ color: "var(--gold)" }}>
        Share a Recipe
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Shared recipes appear in the community and in everyone's pantry matches.
      </p>

      <form
        onSubmit={submit}
        className="mt-6 space-y-5 rounded-2xl p-6 shadow-lg"
        style={{ background: "var(--card)", color: "var(--card-foreground)" }}
      >
        <Field label="Title" id="title">
          <input
            id="title"
            required
            minLength={3}
            maxLength={120}
            value={form.title}
            onChange={(e) => set("title")(e.target.value)}
            className={inputClass}
            style={inputStyle}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Category" id="category">
            <select
              id="category"
              value={form.category}
              onChange={(e) => set("category")(e.target.value)}
              className={inputClass}
              style={inputStyle}
            >
              {RECIPE_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <Field label="Cuisine" id="cuisine">
            <input
              id="cuisine"
              required
              minLength={2}
              maxLength={60}
              placeholder="e.g. Italian"
              value={form.cuisine}
              onChange={(e) => set("cuisine")(e.target.value)}
              className={inputClass}
              style={inputStyle}
            />
          </Field>
          <Field label="Difficulty" id="difficulty">
            <select
              id="difficulty"
              value={form.difficulty}
              onChange={(e) => set("difficulty")(e.target.value)}
              className={inputClass}
              style={inputStyle}
            >
              {RECIPE_DIFFICULTIES.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {(
            [
              ["prep", "Prep (min)", 0, 1440],
              ["cook", "Cook (min)", 0, 1440],
              ["servings", "Servings", 1, 24],
            ] as const
          ).map(([key, label, min, max]) => (
            <Field key={key} label={label} id={key}>
              <input
                id={key}
                type="number"
                required
                min={min}
                max={max}
                step={1}
                value={form[key]}
                onChange={(e) => set(key)(e.target.value)}
                className={inputClass}
                style={inputStyle}
              />
            </Field>
          ))}
        </div>

        <Field label="Ingredients" id="ingredients" hint="One per line, e.g. “2 cups rice”.">
          <textarea
            id="ingredients"
            required
            rows={6}
            value={form.ingredients}
            onChange={(e) => set("ingredients")(e.target.value)}
            className={inputClass}
            style={inputStyle}
          />
        </Field>

        <Field label="Instructions" id="instructions" hint="One step per line.">
          <textarea
            id="instructions"
            required
            rows={6}
            value={form.instructions}
            onChange={(e) => set("instructions")(e.target.value)}
            className={inputClass}
            style={inputStyle}
          />
        </Field>

        <Field label="Tags (optional)" id="tags" hint="Comma separated, e.g. vegetarian, quick">
          <input
            id="tags"
            maxLength={330}
            value={form.tags}
            onChange={(e) => set("tags")(e.target.value)}
            className={inputClass}
            style={inputStyle}
          />
        </Field>

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-xl px-5 py-3 text-sm font-semibold shadow-md disabled:opacity-60"
          style={{ background: "var(--gold)", color: "var(--forest-dark)" }}
        >
          {busy ? "Sharing…" : "Share with the community"}
        </button>
        {error && (
          <p
            role="alert"
            className="rounded-lg px-4 py-3 text-sm"
            style={{ background: "var(--destructive)", color: "var(--destructive-foreground)" }}
          >
            {error}
          </p>
        )}
      </form>
    </div>
  );
}

function Field({
  label,
  id,
  hint,
  children,
}: {
  label: string;
  id: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {hint && <p className="text-xs text-ink/50">{hint}</p>}
      {children}
    </div>
  );
}
