export type ScheduledTask = {
  destination: string;
  payload: string;
  notBefore: Date;
};

export interface TaskSchedulerInterface {
  scheduleOneShot(task: ScheduledTask): Promise<{ id: string }>;
}

export class QStashTaskScheduler implements TaskSchedulerInterface {
  constructor(private readonly token: string, private readonly fetchImpl: typeof fetch = fetch) {}

  async scheduleOneShot(task: ScheduledTask): Promise<{ id: string }> {
    const response = await this.fetchImpl(
      `https://qstash.upstash.io/v2/publish/${task.destination}`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.token}`,
          'Content-Type': 'application/json',
          'Upstash-Not-Before': String(Math.floor(task.notBefore.getTime() / 1000)),
        },
        body: task.payload,
      },
    );
    if (!response.ok) {
      throw new Error(`QStash scheduling failed: ${response.status}`);
    }
    const result = await response.json() as { messageId: string };
    return { id: result.messageId };
  }
}

export class LocalTaskScheduler implements TaskSchedulerInterface {
  private readonly tasks = new Map<string, ScheduledTask>();

  async scheduleOneShot(task: ScheduledTask): Promise<{ id: string }> {
    const id = crypto.randomUUID();
    this.tasks.set(id, task);
    return { id };
  }

  getTask(id: string): ScheduledTask | undefined {
    return this.tasks.get(id);
  }
}
