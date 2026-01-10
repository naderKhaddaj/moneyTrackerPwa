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
import { formatCurrency } from "@/utils/currency";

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
  const [savingsAutoTransfer, setSavingsAutoTransfer] = useState<string>("");
  const [savingsDescription, setSavingsDescription] = useState("");
  const [savingsMessage, setSavingsMessage] = useState<string | null>(null);
  const [expenseDrafts, setExpenseDrafts] = useState<
    Record<string, { name: string; description: string }>
  >({});
  const [savingsDrafts, setSavingsDrafts] = useState<
    Record<string, { name: string; description: string; goalAmount: string; autoTransferAmount: string }>
  >({});
  const [categorySaving, setCategorySaving] = useState<Record<string, boolean>>({});
  const [categoryMessages, setCategoryMessages] = useState<Record<string, string | null>>({});
  const [transferTargets, setTransferTargets] = useState<Record<string, string>>({});
  const [mobileExpenseOpen, setMobileExpenseOpen] = useState<Record<string, boolean>>({});
  const [mobileSavingsOpen, setMobileSavingsOpen] = useState<Record<string, boolean>>({});
  const [showAddExpenseCategory, setShowAddExpenseCategory] = useState(false);
  const [showAddSavingsCategory, setShowAddSavingsCategory] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutMessage, setLogoutMessage] = useState<string | null>(null);
  const [showRestoreModal, setShowRestoreModal] = useState(false);
  const [restoringData, setRestoringData] = useState(false);
  const [restoreMessage, setRestoreMessage] = useState<string | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const displayCurrency = settings?.currency || currency;

  useEffect(() => {
    if (settings?.currency) {
      setCurrency(settings.currency);
    }
  }, [settings?.currency]);

  useEffect(() => {
    const drafts: Record<string, { name: string; description: string }> = {};
    expenseCategories.forEach((category) => {
      drafts[category._id] = {
        name: category.name,
        description: category.description || "",
      };
    });
    setExpenseDrafts(drafts);
  }, [expenseCategories]);

  useEffect(() => {
    const drafts: Record<
      string,
      { name: string; description: string; goalAmount: string; autoTransferAmount: string }
    > = {};
    savingsCategories.forEach((category) => {
      drafts[category._id] = {
        name: category.name,
        description: category.description || "",
        goalAmount: category.goalAmount?.toString() || "",
        autoTransferAmount: category.autoTransferAmount?.toString() || "",
      };
    });
    setSavingsDrafts(drafts);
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
    if (type === "savings") {
      if (savingsGoal) {
        body.goalAmount = Number(savingsGoal);
      }
      if (savingsAutoTransfer) {
        body.autoTransferAmount = Number(savingsAutoTransfer);
      }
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
        setSavingsAutoTransfer("");
        setSavingsMessage("Saved");
        refreshSavings();
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create category";
      type === "expense" ? setExpenseMessage(message) : setSavingsMessage(message);
    }
  }

  async function handleCategorySave(category: Category) {
    const drafts = category.type === "expense" ? expenseDrafts : savingsDrafts;
    const draft = drafts[category._id];
    if (!draft) return;
    if (!draft.name.trim()) {
      setCategoryMessages((prev) => ({ ...prev, [category._id]: "Name is required" }));
      return;
    }

    const body: Record<string, unknown> = {
      name: draft.name.trim(),
      description: draft.description ?? "",
    };

    if (category.type === "savings") {
      const savingsDraft = savingsDrafts[category._id]!;
      body.goalAmount = savingsDraft.goalAmount ? Number(savingsDraft.goalAmount) : null;
      body.autoTransferAmount = savingsDraft.autoTransferAmount
        ? Number(savingsDraft.autoTransferAmount)
        : null;
    }

    setCategorySaving((prev) => ({ ...prev, [category._id]: true }));
    setCategoryMessages((prev) => ({ ...prev, [category._id]: null }));
    try {
      const response = await fetch(`/api/categories/${category._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || "Unable to save category");
      }
      if (category.type === "expense") {
        refreshExpense();
      } else {
        refreshSavings();
      }
      setCategoryMessages((prev) => ({ ...prev, [category._id]: "Saved" }));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to save category";
      setCategoryMessages((prev) => ({ ...prev, [category._id]: message }));
    } finally {
      setCategorySaving((prev) => ({ ...prev, [category._id]: false }));
    }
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
    setCategoryMessages((prev) => ({ ...prev, [category._id]: null }));
    category.type === "expense" ? refreshExpense() : refreshSavings();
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

  async function handleDataRestore() {
    setRestoringData(true);
    setRestoreError(null);
    try {
      const response = await fetch("/api/data/restore", { method: "POST" });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || "Unable to restore data");
      }
      setRestoreMessage("All numeric data has been removed.");
      setShowRestoreModal(false);
      refreshSalary();
      router.refresh();
    } catch (error) {
      setRestoreError(error instanceof Error ? error.message : "Unable to restore data");
    } finally {
      setRestoringData(false);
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
        <p className="section-title">Restore data</p>
        <p className="text-sm text-gray-500">
          Remove every transaction, salary record, and card entry. Categories and salary settings stay as they are.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            type="button"
            variant="danger"
            onClick={() => {
              setRestoreError(null);
              setShowRestoreModal(true);
            }}
          >
            Restore data
          </Button>
        </div>
        {restoreMessage && <p className="mt-2 text-sm text-gray-500">{restoreMessage}</p>}
      </section>

      <section className="card mt-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="section-title mb-0">Expense categories</p>
            <p className="text-xs text-gray-500">Organize spending buckets and keep actions tidy.</p>
          </div>
          <Button
            type="button"
            size="sm"
            variant={showAddExpenseCategory ? "primary" : "secondary"}
            onClick={() => setShowAddExpenseCategory((prev) => !prev)}
          >
            {showAddExpenseCategory ? "Hide form" : "Add category"}
          </Button>
        </div>
        {showAddExpenseCategory && (
          <form
            onSubmit={async (event) => {
              event.preventDefault();
              await handleAddCategory("expense");
            }}
            className="surface mt-4 space-y-3"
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
            <div className="flex flex-wrap gap-3">
              <Button type="submit" size="sm">
                Save category
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  setShowAddExpenseCategory(false);
                  setExpenseName("");
                  setExpenseDescription("");
                }}
              >
                Cancel
              </Button>
            </div>
            {expenseMessage && (
              <p className="text-xs text-gray-500">{expenseMessage}</p>
            )}
          </form>
        )}
        {!showAddExpenseCategory && expenseMessage && (
          <p className="mt-2 text-sm text-gray-500">{expenseMessage}</p>
        )}
        {expenseRows.length === 0 ? (
          <p className="mt-5 text-sm text-gray-500">No expense categories yet. Add your first one above.</p>
        ) : (
          <div className="mt-6 grid gap-4">
            {expenseRows.map((category) => {
              const draft = expenseDrafts[category._id] || { name: "", description: "" };
              const open = mobileExpenseOpen[category._id];
              return (
                <div key={category._id} className="surface">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-base font-semibold">{category.name}</p>
                      {category.description && (
                        <p className="text-xs text-gray-500">{category.description}</p>
                      )}
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        setMobileExpenseOpen((prev) => ({
                          ...prev,
                          [category._id]: !open,
                        }))
                      }
                    >
                      {open ? "Close" : "Edit"}
                    </Button>
                  </div>
                  {open && (
                    <div className="mt-4 space-y-3">
                      <Input
                        placeholder="Category name"
                        value={draft.name}
                        onChange={(e) =>
                          setExpenseDrafts((prev) => ({
                            ...prev,
                            [category._id]: { ...draft, name: e.target.value },
                          }))
                        }
                      />
                      <Textarea
                        rows={2}
                        placeholder="Description"
                        value={draft.description}
                        onChange={(e) =>
                          setExpenseDrafts((prev) => ({
                            ...prev,
                            [category._id]: { ...draft, description: e.target.value },
                          }))
                        }
                      />
                      {category.transferChoices.length > 0 && (
                        <div>
                          <p className="text-xs text-gray-500">Choose a category before deleting</p>
                          <Select
                            value={transferTargets[category._id] || ""}
                            onChange={(e) =>
                              setTransferTargets((prev) => ({
                                ...prev,
                                [category._id]: e.target.value,
                              }))
                            }
                          >
                            {category.transferChoices.map((choice) => (
                              <option key={choice._id} value={choice._id}>
                                Move data to {choice.name}
                              </option>
                            ))}
                          </Select>
                        </div>
                      )}
                      <div className="flex flex-wrap gap-3">
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => handleCategorySave(category)}
                          disabled={categorySaving[category._id]}
                        >
                          {categorySaving[category._id] ? "Saving…" : "Save changes"}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="danger"
                          onClick={() => handleDelete(category)}
                        >
                          Delete
                        </Button>
                      </div>
                      {categoryMessages[category._id] && (
                        <p className="text-xs text-gray-500">{categoryMessages[category._id]}</p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="card mt-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="section-title mb-0">Savings categories</p>
            <p className="text-xs text-gray-500">Track goals and automatic transfers.</p>
          </div>
          <Button
            type="button"
            size="sm"
            variant={showAddSavingsCategory ? "primary" : "secondary"}
            onClick={() => setShowAddSavingsCategory((prev) => !prev)}
          >
            {showAddSavingsCategory ? "Hide form" : "Add category"}
          </Button>
        </div>
        {showAddSavingsCategory && (
          <form
            onSubmit={async (event) => {
              event.preventDefault();
              await handleAddCategory("savings");
            }}
            className="surface mt-4 space-y-3"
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
            <Input
              type="number"
              min={0}
              step="0.01"
              placeholder="Monthly salary transfer"
              value={savingsAutoTransfer}
              onChange={(e) => setSavingsAutoTransfer(e.target.value)}
            />
            <div className="flex flex-wrap gap-3">
              <Button type="submit" size="sm">
                Save category
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  setShowAddSavingsCategory(false);
                  setSavingsName("");
                  setSavingsDescription("");
                  setSavingsGoal("");
                  setSavingsAutoTransfer("");
                }}
              >
                Cancel
              </Button>
            </div>
            {savingsMessage && (
              <p className="text-xs text-gray-500">{savingsMessage}</p>
            )}
          </form>
        )}
        {!showAddSavingsCategory && savingsMessage && (
          <p className="mt-2 text-sm text-gray-500">{savingsMessage}</p>
        )}
        {savingsRows.length === 0 ? (
          <p className="mt-5 text-sm text-gray-500">No savings categories yet. Create one above.</p>
        ) : (
          <div className="mt-6 grid gap-4">
            {savingsRows.map((category) => {
              const draft =
                savingsDrafts[category._id] ||
                ({ name: "", description: "", goalAmount: "", autoTransferAmount: "" } as const);
              const open = mobileSavingsOpen[category._id];
              return (
                <div key={category._id} className="surface">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-base font-semibold">{category.name}</p>
                      {category.description && (
                        <p className="text-xs text-gray-500">{category.description}</p>
                      )}
                      <div className="mt-1 flex flex-wrap gap-3 text-[11px] text-gray-500">
                        <span>
                          Goal: {category.goalAmount ? formatCurrency(category.goalAmount, displayCurrency) : "--"}
                        </span>
                        <span>
                          Auto transfer: {category.autoTransferAmount ? formatCurrency(category.autoTransferAmount, displayCurrency) : "--"}
                        </span>
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        setMobileSavingsOpen((prev) => ({
                          ...prev,
                          [category._id]: !open,
                        }))
                      }
                    >
                      {open ? "Close" : "Edit"}
                    </Button>
                  </div>
                  {open && (
                    <div className="mt-4 space-y-3">
                      <Input
                        placeholder="Category name"
                        value={draft.name}
                        onChange={(e) =>
                          setSavingsDrafts((prev) => ({
                            ...prev,
                            [category._id]: { ...draft, name: e.target.value },
                          }))
                        }
                      />
                      <Textarea
                        rows={2}
                        placeholder="Description"
                        value={draft.description}
                        onChange={(e) =>
                          setSavingsDrafts((prev) => ({
                            ...prev,
                            [category._id]: { ...draft, description: e.target.value },
                          }))
                        }
                      />
                      <Input
                        type="number"
                        min={0}
                        step="0.01"
                        placeholder="Goal amount"
                        value={draft.goalAmount}
                        onChange={(e) =>
                          setSavingsDrafts((prev) => ({
                            ...prev,
                            [category._id]: { ...draft, goalAmount: e.target.value },
                          }))
                        }
                      />
                      <Input
                        type="number"
                        min={0}
                        step="0.01"
                        placeholder="Monthly salary transfer"
                        value={draft.autoTransferAmount}
                        onChange={(e) =>
                          setSavingsDrafts((prev) => ({
                            ...prev,
                            [category._id]: { ...draft, autoTransferAmount: e.target.value },
                          }))
                        }
                      />
                      {category.transferChoices.length > 0 && (
                        <div>
                          <p className="text-xs text-gray-500">Choose a category before deleting</p>
                          <Select
                            value={transferTargets[category._id] || ""}
                            onChange={(e) =>
                              setTransferTargets((prev) => ({
                                ...prev,
                                [category._id]: e.target.value,
                              }))
                            }
                          >
                            {category.transferChoices.map((choice) => (
                              <option key={choice._id} value={choice._id}>
                                Move data to {choice.name}
                              </option>
                            ))}
                          </Select>
                        </div>
                      )}
                      <div className="flex flex-wrap gap-3">
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => handleCategorySave(category)}
                          disabled={categorySaving[category._id]}
                        >
                          {categorySaving[category._id] ? "Saving…" : "Save changes"}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="danger"
                          onClick={() => handleDelete(category)}
                        >
                          Delete
                        </Button>
                      </div>
                      {categoryMessages[category._id] && (
                        <p className="text-xs text-gray-500">{categoryMessages[category._id]}</p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {showRestoreModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-3xl bg-[hsl(var(--background))] p-6 shadow-2xl">
            <p className="text-lg font-semibold">Confirm restore</p>
            <p className="mt-2 text-sm text-gray-500">
              This will permanently delete all salary records, incomes, expenses, savings transfers, and card activity.
            </p>
            <p className="mt-2 text-sm text-gray-500">
              Categories, goals, currency, and other settings will not change.
            </p>
            {restoreError && <p className="mt-4 text-sm text-red-500">{restoreError}</p>}
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  if (!restoringData) {
                    setShowRestoreModal(false);
                  }
                }}
                disabled={restoringData}
              >
                Cancel
              </Button>
              <Button type="button" variant="danger" onClick={handleDataRestore} disabled={restoringData}>
                {restoringData ? "Removing..." : "Delete data"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
