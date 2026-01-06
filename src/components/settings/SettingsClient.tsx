"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/layout/PageHeader";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { useSalarySettings } from "@/hooks/useSalarySettings";
import { useCategories } from "@/hooks/useCategories";
import { Category } from "@/types";

export function SettingsClient() {
  const { settings, refresh: refreshSalary } = useSalarySettings();
  const {
    categories: expenseCategories,
    refresh: refreshExpense,
  } = useCategories("expense");
  const {
    categories: savingsCategories,
    refresh: refreshSavings,
  } = useCategories("savings");
  const router = useRouter();

  const [currency, setCurrency] = useState(settings?.currency || "USD");
  const [currencyMessage, setCurrencyMessage] = useState<string | null>(null);
  const [currencySaving, setCurrencySaving] = useState(false);

  const [expenseName, setExpenseName] = useState("");
  const [expenseDescription, setExpenseDescription] = useState("");
  const [expenseMessage, setExpenseMessage] = useState<string | null>(null);
  const [savingsName, setSavingsName] = useState("");
  const [savingsGoal, setSavingsGoal] = useState<string>("");
  const [savingsDescription, setSavingsDescription] = useState("");
  const [savingsMessage, setSavingsMessage] = useState<string | null>(null);
  const [goalDrafts, setGoalDrafts] = useState<Record<string, string>>({});
  const [transferTargets, setTransferTargets] = useState<Record<string, string>>({});
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutMessage, setLogoutMessage] = useState<string | null>(null);

  useEffect(() => {
    if (settings?.currency) {
      setCurrency(settings.currency);
    }
  }, [settings?.currency]);

  useEffect(() => {
    const drafts: Record<string, string> = {};
    savingsCategories.forEach((category) => {
      drafts[category._id] = category.goalAmount?.toString() || "";
    });
    setGoalDrafts(drafts);
  }, [savingsCategories]);

  useEffect(() => {
    setTransferTargets((prev) => {
      const updated = { ...prev };
      const updateForList = (list: Category[]) => {
        list.forEach((category) => {
          const options = list.filter((other) => other._id !== category._id);
          if (!options.length) {
            delete updated[category._id];
            return;
          }
          if (!updated[category._id] || !options.find((opt) => opt._id === updated[category._id])) {
            updated[category._id] = options[0]._id;
          }
        });
      };
      updateForList(expenseCategories);
      updateForList(savingsCategories);
      return updated;
    });
  }, [expenseCategories, savingsCategories]);

  async function handleCurrencySubmit(event: FormEvent) {
    event.preventDefault();
    setCurrencySaving(true);
    setCurrencyMessage(null);
    try {
      const response = await fetch("/api/salary/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currency,
          salaryAmount: settings?.salaryAmount || 0,
        }),
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || "Unable to save currency");
      }
      refreshSalary();
      setCurrencyMessage("Saved");
    } catch (error) {
      setCurrencyMessage(error instanceof Error ? error.message : "Unable to save currency");
    } finally {
      setCurrencySaving(false);
    }
  }

  async function handleAddCategory(type: "expense" | "savings") {
    const body: Record<string, unknown> = {
      type,
      name: type === "expense" ? expenseName : savingsName,
      description: type === "expense" ? expenseDescription : savingsDescription,
    };
    if (type === "savings" && savingsGoal) {
      body.goalAmount = Number(savingsGoal);
    }

    try {
      const response = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || "Unable to create category");
      }

      if (type === "expense") {
        setExpenseName("");
        setExpenseDescription("");
        setExpenseMessage("Saved");
        refreshExpense();
      } else {
        setSavingsName("");
        setSavingsDescription("");
        setSavingsGoal("");
        setSavingsMessage("Saved");
        refreshSavings();
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create category";
      type === "expense" ? setExpenseMessage(message) : setSavingsMessage(message);
    }
  }

  async function handleRename(category: Category) {
    const next = window.prompt("Rename category", category.name);
    if (!next || next === category.name) return;
    const response = await fetch(`/api/categories/${category._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: next }),
    });
    if (!response.ok) {
      const data = await response.json();
      alert(data.message || "Unable to rename");
      return;
    }
    category.type === "expense" ? refreshExpense() : refreshSavings();
  }

  async function handleDelete(category: Category) {
    if (!window.confirm(`Delete ${category.name}?`)) return;
    const body: Record<string, string> = {};
    if (transferTargets[category._id]) {
      body.transferToCategoryId = transferTargets[category._id];
    }
    const response = await fetch(`/api/categories/${category._id}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      const data = await response.json();
      alert(data.message || "Unable to delete category");
      return;
    }
    category.type === "expense" ? refreshExpense() : refreshSavings();
  }

  async function handleGoalSave(categoryId: string) {
    const draft = goalDrafts[categoryId];
    const response = await fetch(`/api/categories/${categoryId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ goalAmount: draft ? Number(draft) : null }),
    });
    if (!response.ok) {
      const data = await response.json();
      alert(data.message || "Unable to save goal");
      return;
    }
    refreshSavings();
  }

  async function handleLogout() {
    setLoggingOut(true);
    setLogoutMessage(null);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || "Unable to log out");
      }
      router.replace("/login");
      router.refresh();
    } catch (error) {
      setLogoutMessage(error instanceof Error ? error.message : "Unable to log out");
    } finally {
      setLoggingOut(false);
    }
  }

  const expenseRows = useMemo(
    () =>
      expenseCategories.map((category) => ({
        ...category,
        transferChoices: expenseCategories.filter((item) => item._id !== category._id),
      })),
    [expenseCategories]
  );

  const savingsRows = useMemo(
    () =>
      savingsCategories.map((category) => ({
        ...category,
        transferChoices: savingsCategories.filter((item) => item._id !== category._id),
      })),
    [savingsCategories]
  );

  return (
    <div>
      <PageHeader title="Settings" subtitle="Categories, currency, and preferences" />

      <section className="card">
        <p className="section-title">Currency</p>
        <form onSubmit={handleCurrencySubmit} className="flex flex-col gap-3 sm:flex-row">
          <Input value={currency} onChange={(e) => setCurrency(e.target.value.toUpperCase())} required />
          <Button type="submit" disabled={currencySaving}>
            {currencySaving ? "Saving..." : "Save"}
          </Button>
        </form>
        {currencyMessage && <p className="mt-2 text-sm text-gray-500">{currencyMessage}</p>}
      </section>

      <section className="card mt-5">
        <p className="section-title">Session</p>
        <Button type="button" variant="danger" onClick={handleLogout} disabled={loggingOut}>
          {loggingOut ? "Logging out..." : "Log out"}
        </Button>
        {logoutMessage && <p className="mt-2 text-sm text-gray-500">{logoutMessage}</p>}
      </section>

      <section className="card mt-5">
        <p className="section-title">Expense categories</p>
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            await handleAddCategory("expense");
          }}
          className="space-y-3"
        >
          <Input
            placeholder="Name"
            value={expenseName}
            onChange={(e) => setExpenseName(e.target.value)}
            required
          />
          <Textarea
            rows={2}
            placeholder="Description"
            value={expenseDescription}
            onChange={(e) => setExpenseDescription(e.target.value)}
          />
          <Button type="submit">Add category</Button>
        </form>
        {expenseMessage && <p className="mt-2 text-sm text-gray-500">{expenseMessage}</p>}
        <div className="mt-4 space-y-3 text-sm">
          {expenseRows.map((category) => (
            <div key={category._id} className="rounded-2xl border border-black/5 p-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold">{category.name}</span>
                <div className="flex gap-2">
                  <Button type="button" variant="secondary" onClick={() => handleRename(category)}>
                    Rename
                  </Button>
                  {category.transferChoices.length > 0 && (
                    <Select
                      value={transferTargets[category._id] || ""}
                      onChange={(e) =>
                        setTransferTargets((prev) => ({ ...prev, [category._id]: e.target.value }))
                      }
                    >
                      {category.transferChoices.map((choice) => (
                        <option key={choice._id} value={choice._id}>
                          Move data to {choice.name}
                        </option>
                      ))}
                    </Select>
                  )}
                  <Button type="button" variant="danger" onClick={() => handleDelete(category)}>
                    Delete
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="card mt-5">
        <p className="section-title">Savings categories</p>
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            await handleAddCategory("savings");
          }}
          className="space-y-3"
        >
          <Input
            placeholder="Name"
            value={savingsName}
            onChange={(e) => setSavingsName(e.target.value)}
            required
          />
          <Textarea
            rows={2}
            placeholder="Description"
            value={savingsDescription}
            onChange={(e) => setSavingsDescription(e.target.value)}
          />
          <Input
            type="number"
            min={0}
            step="0.01"
            placeholder="Goal amount"
            value={savingsGoal}
            onChange={(e) => setSavingsGoal(e.target.value)}
          />
          <Button type="submit">Add category</Button>
        </form>
        {savingsMessage && <p className="mt-2 text-sm text-gray-500">{savingsMessage}</p>}
        <div className="mt-4 space-y-3 text-sm">
          {savingsRows.map((category) => (
            <div key={category._id} className="rounded-2xl border border-black/5 p-3">
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{category.name}</span>
                  <div className="flex gap-2">
                    <Button type="button" variant="secondary" onClick={() => handleRename(category)}>
                      Rename
                    </Button>
                    {category.transferChoices.length > 0 && (
                      <Select
                        value={transferTargets[category._id] || ""}
                        onChange={(e) =>
                          setTransferTargets((prev) => ({ ...prev, [category._id]: e.target.value }))
                        }
                      >
                        {category.transferChoices.map((choice) => (
                          <option key={choice._id} value={choice._id}>
                            Move data to {choice.name}
                          </option>
                        ))}
                      </Select>
                    )}
                    <Button type="button" variant="danger" onClick={() => handleDelete(category)}>
                      Delete
                    </Button>
                  </div>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder="Goal"
                    value={goalDrafts[category._id] ?? ""}
                    onChange={(e) =>
                      setGoalDrafts((prev) => ({ ...prev, [category._id]: e.target.value }))
                    }
                  />
                  <Button type="button" variant="secondary" onClick={() => handleGoalSave(category._id)}>
                    Save goal
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
