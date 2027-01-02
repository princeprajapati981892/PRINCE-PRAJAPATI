import { useEffect, useState } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type {
  Task,
  TaskInput,
  UserSettings,
  TaskStatus,
  NotificationEntry,
} from "@/lib/types";
import { isOverdue } from "@/lib/types";

export function useTasks() {
  return useQuery({
    queryKey: ["tasks"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tasks")
        .select("*")
        .order("due_date", { ascending: true })
        .order("due_time", { ascending: true });
      if (error) throw new Error(error.message);
      return (data ?? []) as Task[];
    },
  });
}

export function useSettings() {
  return useQuery({
    queryKey: ["settings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_settings")
        .select("*")
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (data) return data as UserSettings;
      const { data: created, error: insertError } = await supabase
        .from("user_settings")
        .insert({})
        .select()
        .single();
      if (insertError) throw new Error(insertError.message);
      return created as UserSettings;
    },
  });
}

export function useUpdateSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (patch: Partial<UserSettings>) => {
      const { data, error } = await supabase
        .from("user_settings")
        .update(patch)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return data as UserSettings;
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(["settings"], updated);
    },
  });
}

export function useCreateTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: TaskInput) => {
      const { data, error } = await supabase
        .from("tasks")
        .insert(input)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return data as Task;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });
}

export function useUpdateTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<TaskInput> }) => {
      const { data, error } = await supabase
        .from("tasks")
        .update(patch)
        .eq("id", id)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return data as Task;
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<Task[]>(["tasks"], (old) =>
        old ? old.map((t) => (t.id === updated.id ? updated : t)) : old,
      );
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });
}

export function useDeleteTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("tasks").delete().eq("id", id);
      if (error) throw new Error(error.message);
      return id;
    },
    onSuccess: (id) => {
      queryClient.setQueryData<Task[]>(["tasks"], (old) =>
        old ? old.filter((t) => t.id !== id) : old,
      );
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });
}

export function useSetStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      status,
    }: {
      id: string;
      status: TaskStatus;
    }) => {
      const patch: Record<string, unknown> = { status };
      if (status === "completed") {
        patch.completed_at = new Date().toISOString();
        patch.snoozed_until = null;
      } else {
        patch.completed_at = null;
      }
      const { data, error } = await supabase
        .from("tasks")
        .update(patch)
        .eq("id", id)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return data as Task;
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<Task[]>(["tasks"], (old) =>
        old ? old.map((t) => (t.id === updated.id ? updated : t)) : old,
      );
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });
}

export function useSnooze() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, minutes }: { id: string; minutes: number }) => {
      const until = new Date(Date.now() + minutes * 60_000).toISOString();
      const { data, error } = await supabase
        .from("tasks")
        .update({ snoozed_until: until })
        .eq("id", id)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return data as Task;
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<Task[]>(["tasks"], (old) =>
        old ? old.map((t) => (t.id === updated.id ? updated : t)) : old,
      );
    },
  });
}

export function useNotificationLog(limit = 50) {
  return useQuery({
    queryKey: ["notification-log", limit],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notification_log")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error) throw new Error(error.message);
      return (data ?? []) as NotificationEntry[];
    },
  });
}

/**
 * Live overdue set, recomputed every 30 seconds so the dashboard and lists
 * stay correct without any user action.
 */
export function useOverdueSet(tasks: Task[] | undefined): Set<string> {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => setTick((t) => t + 1), 30_000);
    return () => clearInterval(interval);
  }, [tick === 0]); // reset once; interval keeps ticking after
  void tick;
  if (!tasks) return new Set();
  const now = new Date();
  const overdue = new Set<string>();
  for (const task of tasks) {
    if (isOverdue(task, now)) overdue.add(task.id);
  }
  return overdue;
}
