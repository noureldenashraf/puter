"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import puter from "@heyputer/puter.js";
import { CheckCheck, Cloud, ListTodo, Sparkles, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";

type TodoFilter = "all" | "active" | "completed";

interface TodoItem {
  id: string;
  text: string;
  completed: boolean;
  createdAt: number;
}

const STORAGE_KEY = "puter-demo-todos-local";
const CLOUD_KEY = "puter-demo-todos";

function toAssistantText(raw: unknown): string {
  if (typeof raw === "string") return raw;
  if (Array.isArray(raw)) {
    return raw
      .map((item) => (typeof item === "string" ? item : JSON.stringify(item)))
      .join(" ");
  }
  return "No AI response available yet.";
}

export default function Home() {
  const [todos, setTodos] = useState<TodoItem[]>(() => {
    if (typeof window === "undefined") return [];
    const local = window.localStorage.getItem(STORAGE_KEY);
    if (!local) return [];
    try {
      return JSON.parse(local) as TodoItem[];
    } catch {
      return [];
    }
  });
  const [draft, setDraft] = useState("");
  const [filter, setFilter] = useState<TodoFilter>("all");
  const [isSignedIn, setIsSignedIn] = useState(() => {
    if (typeof window === "undefined") return false;
    return puter.auth.isSignedIn();
  });
  const [username, setUsername] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [assistantNote, setAssistantNote] = useState<string | null>(null);

  useEffect(() => {
    // Puter auth state helps us decide whether to sync todos to KV.
    if (isSignedIn) {
      void puter.auth
        .getUser()
        .then((user) => setUsername(user.username ?? "Puter user"))
        .catch(() => setUsername("Puter user"));
      void puter.kv
        .get<TodoItem[]>(CLOUD_KEY)
        .then((cloudTodos) => {
          if (Array.isArray(cloudTodos)) setTodos(cloudTodos);
        })
        .catch(() => null);
    }
  }, [isSignedIn]);

  useEffect(() => {
    // Keep local storage as an offline fallback even when cloud sync is enabled.
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
  }, [todos]);

  useEffect(() => {
    if (!isSignedIn) return;
    // Debounce writes to avoid sending a KV update on every keystroke/toggle.
    const handle = window.setTimeout(() => {
      void puter.kv.set(CLOUD_KEY, todos).catch(() => null);
    }, 400);
    return () => window.clearTimeout(handle);
  }, [isSignedIn, todos]);

  const filteredTodos = useMemo(() => {
    if (filter === "active") return todos.filter((todo) => !todo.completed);
    if (filter === "completed") return todos.filter((todo) => todo.completed);
    return todos;
  }, [filter, todos]);

  const completedCount = todos.filter((todo) => todo.completed).length;

  function addTodo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setTodos((prev) => [
      { id: crypto.randomUUID(), text, completed: false, createdAt: Date.now() },
      ...prev,
    ]);
    setDraft("");
  }

  function toggleTodo(id: string) {
    setTodos((prev) =>
      prev.map((todo) => (todo.id === id ? { ...todo, completed: !todo.completed } : todo)),
    );
  }

  function removeTodo(id: string) {
    setTodos((prev) => prev.filter((todo) => todo.id !== id));
  }

  function clearCompleted() {
    setTodos((prev) => prev.filter((todo) => !todo.completed));
  }

  async function signInWithPuter() {
    setIsBusy(true);
    try {
      await puter.auth.signIn();
      setIsSignedIn(puter.auth.isSignedIn());
      const user = await puter.auth.getUser();
      setUsername(user.username ?? "Puter user");

      const cloudTodos = await puter.kv.get<TodoItem[]>(CLOUD_KEY);
      // If cloud data exists, prefer it. Otherwise seed the cloud with local data.
      if (Array.isArray(cloudTodos)) setTodos(cloudTodos);
      else await puter.kv.set(CLOUD_KEY, todos);
    } finally {
      setIsBusy(false);
    }
  }

  async function generateSummary() {
    if (!todos.length) {
      setAssistantNote("Add a few tasks first, then ask for a summary.");
      return;
    }
    setIsBusy(true);
    try {
      const prompt = `Summarize these TODOs in 2 short bullets and suggest 1 practical next step:\n${todos
        .map((todo, index) => `${index + 1}. [${todo.completed ? "done" : "pending"}] ${todo.text}`)
        .join("\n")}`;
      const response = await puter.ai.chat(prompt);
      setAssistantNote(toAssistantText(response?.message?.content));
    } catch {
      setAssistantNote("AI summary is unavailable right now. Please try again.");
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-zinc-100 to-zinc-200 p-4 sm:p-8">
      <main className="mx-auto w-full max-w-2xl">
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-zinc-200/80 bg-white/80">
            <div className="flex items-start justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2 text-xl">
                  <ListTodo className="h-5 w-5 text-blue-600" />
                  TODO Demo
                </CardTitle>
                <CardDescription className="mt-1">
                  Single-page TODO app with local storage and optional Puter cloud sync.
                </CardDescription>
              </div>
              {isSignedIn ? (
                <div className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
                  <Cloud className="mr-1 inline h-3.5 w-3.5" />
                  Synced as {username ?? "Puter user"}
                </div>
              ) : (
                <Button variant="outline" size="sm" disabled={isBusy} onClick={signInWithPuter}>
                  <Cloud className="h-4 w-4" />
                  Connect Puter
                </Button>
              )}
            </div>
          </CardHeader>

          <CardContent className="space-y-5">
            <form onSubmit={addTodo} className="flex flex-col gap-2 pt-5 sm:flex-row">
              <Input
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="Add a new task..."
                aria-label="New task"
              />
              <Button type="submit" className="sm:w-auto">
                Add Task
              </Button>
            </form>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-zinc-50 p-3">
              <div className="text-sm text-zinc-600">
                {completedCount}/{todos.length} completed
              </div>
              <div className="flex items-center gap-1 rounded-lg bg-white p-1">
                {(["all", "active", "completed"] as const).map((value) => (
                  <Button
                    key={value}
                    size="sm"
                    variant={filter === value ? "default" : "ghost"}
                    onClick={() => setFilter(value)}
                    className="capitalize"
                  >
                    {value}
                  </Button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              {filteredTodos.length ? (
                filteredTodos.map((todo) => (
                  <div
                    key={todo.id}
                    className="flex items-center gap-3 rounded-xl border border-zinc-200 p-3"
                  >
                    <Checkbox checked={todo.completed} onChange={() => toggleTodo(todo.id)} />
                    <p
                      className={`flex-1 text-sm ${
                        todo.completed ? "text-zinc-400 line-through" : "text-zinc-800"
                      }`}
                    >
                      {todo.text}
                    </p>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => removeTodo(todo.id)}
                      aria-label="Delete task"
                    >
                      <Trash2 className="h-4 w-4 text-zinc-500" />
                    </Button>
                  </div>
                ))
              ) : (
                <div className="rounded-xl border border-dashed border-zinc-300 px-4 py-8 text-center text-sm text-zinc-500">
                  No tasks in this view.
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" onClick={clearCompleted} disabled={!completedCount}>
                <CheckCheck className="h-4 w-4" />
                Clear Completed
              </Button>
              <Button variant="outline" onClick={generateSummary} disabled={isBusy}>
                <Sparkles className="h-4 w-4" />
                AI Summary
              </Button>
            </div>

            {assistantNote ? (
              <div className="rounded-xl border border-blue-100 bg-blue-50 p-3 text-sm text-blue-900">
                {assistantNote}
              </div>
            ) : null}

            <footer className="pt-1 text-center text-xs text-zinc-500">
              Powered by{" "}
              <a
                href="https://developer.puter.com"
                target="_blank"
                rel="noreferrer"
                className="font-medium text-zinc-700 underline-offset-2 hover:underline"
              >
                Puter
              </a>
            </footer>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
