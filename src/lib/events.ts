/**
 * Typed internal Event Bus scaffold for cross-module automation in Phases 1-5.
 * Keeps modules decoupled inside the modular monolith without external queues.
 */
export interface LifeOSEventMap {
  TASK_COMPLETED: {
    taskId: string;
    title: string;
    completedAtUtc: string;
    projectId?: string;
  };
  HABIT_LOGGED: {
    habitId: string;
    dateKey: string;
    completed: boolean;
    loggedAtUtc: string;
  };
  GOAL_MILESTONE_REACHED: {
    goalId: string;
    milestoneId: string;
    reachedAtUtc: string;
  };
  WORKOUT_COMPLETED: {
    workoutId: string;
    durationMinutes: number;
    caloriesBurned?: number;
    completedAtUtc: string;
  };
  GROCERY_CHECKED_OUT: {
    listId: string;
    totalAmount: number;
    currency: string;
    itemCount: number;
    checkedOutAtUtc: string;
  };
  EXPENSE_LOGGED: {
    transactionId: string;
    amount: number;
    category: string;
    occurredAtUtc: string;
  };
  ROUTINE_COMPLETED: {
    routineId: string;
    period: "morning" | "evening" | "custom";
    completedAtUtc: string;
  };
  JOURNAL_ENTRY_SAVED: {
    entryId: string;
    dateKey: string;
    mood?: string;
    savedAtUtc: string;
  };
}

export type LifeOSEventName = keyof LifeOSEventMap;
export type EventHandler<K extends LifeOSEventName> = (
  payload: LifeOSEventMap[K],
) => void | Promise<void>;

type HandlerSet = Set<(payload: never) => void | Promise<void>>;

export interface LifeOSEventBus {
  on<K extends LifeOSEventName>(event: K, handler: EventHandler<K>): () => void;
  once<K extends LifeOSEventName>(event: K, handler: EventHandler<K>): () => void;
  off<K extends LifeOSEventName>(event: K, handler: EventHandler<K>): void;
  emit<K extends LifeOSEventName>(
    event: K,
    payload: LifeOSEventMap[K],
  ): Promise<void>;
  clear(): void;
}

export function createEventBus(): LifeOSEventBus {
  const listeners = new Map<LifeOSEventName, HandlerSet>();

  function getOrCreateSet(event: LifeOSEventName): HandlerSet {
    let set = listeners.get(event);
    if (!set) {
      set = new Set();
      listeners.set(event, set);
    }
    return set;
  }

  function on<K extends LifeOSEventName>(
    event: K,
    handler: EventHandler<K>,
  ): () => void {
    const set = getOrCreateSet(event);
    const fn = handler as (payload: never) => void | Promise<void>;
    set.add(fn);
    return () => {
      set.delete(fn);
    };
  }

  function once<K extends LifeOSEventName>(
    event: K,
    handler: EventHandler<K>,
  ): () => void {
    const unsubscribe = on(event, async (payload) => {
      unsubscribe();
      await handler(payload);
    });
    return unsubscribe;
  }

  function off<K extends LifeOSEventName>(
    event: K,
    handler: EventHandler<K>,
  ): void {
    const set = listeners.get(event);
    if (!set) return;
    set.delete(handler as (payload: never) => void | Promise<void>);
  }

  async function emit<K extends LifeOSEventName>(
    event: K,
    payload: LifeOSEventMap[K],
  ): Promise<void> {
    const set = listeners.get(event);
    if (!set || set.size === 0) return;

    const handlers = Array.from(set) as Array<EventHandler<K>>;
    const results = await Promise.allSettled(
      handlers.map((handler) => Promise.resolve(handler(payload))),
    );

    for (const result of results) {
      if (result.status === "rejected") {
        console.error(`[EventBus] Listener failed for ${event}:`, result.reason);
      }
    }
  }

  function clear(): void {
    listeners.clear();
  }

  return { on, once, off, emit, clear };
}

const globalForEventBus = globalThis as unknown as {
  lifeOsEventBus?: LifeOSEventBus;
};

export const eventBus: LifeOSEventBus =
  globalForEventBus.lifeOsEventBus ?? createEventBus();

if (process.env.NODE_ENV !== "production") {
  globalForEventBus.lifeOsEventBus = eventBus;
}
