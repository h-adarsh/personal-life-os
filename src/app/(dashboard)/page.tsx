import type { Metadata } from "next";
import { HomeDashboard } from "@/components/dashboard/HomeDashboard";
import {
  formatISTDate,
  formatISTTime,
  getISTDateKey,
  getISTGreeting,
} from "@/lib/date";
import { getAuthenticatedSession } from "@/lib/auth-session";
import {
  getHomeDashboardData,
  type HomeDashboardData,
} from "@/lib/services/dashboard";

export const metadata: Metadata = {
  title: "Home",
};

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getAuthenticatedSession();
  if (!session) return null;

  const now = new Date();
  const greeting = getISTGreeting(now);
  const istDateLabel = formatISTDate(now);
  const istTimeLabel = formatISTTime(now);
  const fallbackTodayKey = getISTDateKey(now);

  let dbStatus: "ok" | "degraded" = "ok";
  let dbLatencyMs = 0;
  const startedAt = performance.now();

  let dashboardData: HomeDashboardData;
  try {
    dashboardData = await getHomeDashboardData(session.user.id);
    dbLatencyMs = Math.round((performance.now() - startedAt) * 100) / 100;
  } catch (error) {
    console.error("[HomePage] Failed to load dashboard data:", error);
    dbStatus = "degraded";
    dbLatencyMs = Math.round((performance.now() - startedAt) * 100) / 100;
    dashboardData = {
      todayKey: fallbackTodayKey,
      currentMinuteIST: 0,
      kpis: {
        todayTasksCompleted: 0,
        todayTasksTotal: 0,
        dailyHabitRate: 0,
        topStreak: 0,
        plannedMinutesToday: 0,
        activeGoalsCount: 0,
        activeGoalsAvgPercent: 0,
      },
      todayBlocks: [],
      priorityTasks: [],
      todayHabits: [],
      financeSnapshot: {
        monthKey: fallbackTodayKey.slice(0, 7),
        todaySpendPaise: 0,
        monthIncomePaise: 0,
        monthSpendPaise: 0,
        monthBudgetPaise: null,
      },
      vitalitySnapshot: {
        waterMl: 0,
        steps: 0,
        sleepHours: null,
        weightKg: null,
        workoutsCompletedToday: 0,
        workoutsPlannedToday: 0,
        lastWorkoutTitle: null,
      },
      dailyOperationsSnapshot: {
        routinesCompletedCount: 0,
        routinesTotalCount: 0,
        routineStepsCompleted: 0,
        routineStepsTotal: 0,
        morningStepsCompleted: 0,
        morningStepsTotal: 0,
        nightStepsCompleted: 0,
        nightStepsTotal: 0,
        todayMeals: [],
        pendingGroceriesCount: 0,
        pendingGroceriesEstimatedPaise: 0,
      },
      telemetrySnapshot: {
        todayMoodScore: null,
        todayEnergyScore: null,
        hasTodayReflection: false,
        latestTodayReflectionTitle: null,
        weeklyLifeConsistencyPercent: 0,
      },
    };
  }

  const firstName = session.user.name.split(" ")[0] ?? "Owner";

  return (
    <HomeDashboard
      initialData={dashboardData}
      greeting={greeting}
      firstName={firstName}
      istDateLabel={istDateLabel}
      istTimeLabel={istTimeLabel}
      healthInitial={{
        status: dbStatus,
        latencyMs: dbLatencyMs,
        uptimeSeconds: Math.floor(process.uptime()),
      }}
    />
  );
}
