import { env } from './config/env';
import { AppDataSource } from './data-source';
import { buildApp } from './app';

const JOBS_EVERY_MS = 60_000;

async function main() {
  await AppDataSource.initialize();
  const app = await buildApp(AppDataSource);

  // One run at a time: a job's next run is planned when the last has finished.
  const timers = new Map<string, NodeJS.Timeout>();
  const plan = (name: string, job: () => Promise<void>) => {
    const run = async () => {
      await job().catch((err: unknown) => app.log.error({ err }, `${name} failed`));
      plan(name, job);
    };
    timers.set(name, setTimeout(run, JOBS_EVERY_MS));
  };

  const shutdown = async (signal: string) => {
    app.log.info(`${signal} received, shutting down`);
    for (const timer of timers.values()) clearTimeout(timer);
    await app.close();
    await AppDataSource.destroy();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  await app.listen({ port: env.PORT, host: env.HOST });
  plan('overdue notifications', () => app.services.notifications.notifyOverdue());
  plan('daily audit check', () => app.services.audit.runDailyFullCheck());
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
