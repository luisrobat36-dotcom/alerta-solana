/**
 * Background alert checks. expo-background-task (WorkManager on Android) is the SDK 53+
 * successor of expo-background-fetch. Android decides the exact timing; minimum interval is 15 min.
 * defineTask must run at module scope, so this file is imported from index.ts.
 */
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { runAlertCheck } from './alerts/runCheck.ts';

export const ALERT_TASK = 'alerta-solana-check';

TaskManager.defineTask(ALERT_TASK, async () => {
  try {
    await runAlertCheck({ notify: true });
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

export async function registerBackgroundCheck(minutes = 15) {
  const status = await BackgroundTask.getStatusAsync();
  if (status === BackgroundTask.BackgroundTaskStatus.Restricted) return false;
  const already = await TaskManager.isTaskRegisteredAsync(ALERT_TASK);
  if (!already) await BackgroundTask.registerTaskAsync(ALERT_TASK, { minimumInterval: minutes });
  return true;
}
