import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { startReminderEngine } from "@/lib/reminders";
import type { Task, UserSettings } from "@/lib/types";
import { useSetStatus, useSnooze } from "@/hooks/use-tasks";

/**
 * Runs the in-app reminder loop against the live react-query cache.
 * Returns nothing; mounts the engine once.
 */
export function useReminderEngine() {
  const queryClient = useQueryClient();
  const setStatus = useSetStatus();
  const snooze = useSnooze();
  const callbacksRef = useRef({ setStatus, snooze });
  callbacksRef.current = { setStatus, snooze };

  useEffect(() => {
    const getTasks = () =>
      queryClient.getQueryData<Task[]>(["tasks"]);
    const getSettings = () =>
      queryClient.getQueryData<UserSettings>(["settings"]);

    return startReminderEngine(getTasks, getSettings, {
      onSnooze: (taskId) => callbacksRef.current.snooze.mutate({ id: taskId, minutes: 15 }),
      onComplete: (taskId) =>
        callbacksRef.current.setStatus.mutate({ id: taskId, status: "completed" }),
    });
  }, [queryClient]);
}
