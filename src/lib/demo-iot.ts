import { randomUUID } from 'node:crypto';

import { buildIoTSnapshot, createIoTEvent, simulateRandomIoTEvent, type IoTEvent } from '@/lib/iot-engine';
import { prisma } from '@/lib/prisma';

const orderBy = [{ createdAt: 'desc' }, { id: 'desc' }] as const;

export async function getDemoIoTSnapshot() {
  let rows = await prisma.demoIoTEvent.findMany({ orderBy: [...orderBy], take: 50 });
  if (!rows.length) {
    const baseline = createIoTEvent({ event_id: 'demo-baseline', device_id: 'iot-sensor-02', event_type: 'normal telemetry', source: 'demo' });
    await prisma.demoIoTEvent.upsert({
      where: { id: baseline.event_id },
      create: { id: baseline.event_id, payload: JSON.stringify(baseline) },
      update: {},
    });
    rows = await prisma.demoIoTEvent.findMany({ orderBy: [...orderBy], take: 50 });
  }
  return {
    ...buildIoTSnapshot(rows.map((row) => JSON.parse(row.payload) as IoTEvent)),
    prototype_mode: 'demo_only',
    disclaimer: 'Synthetic demo events. This workspace uses a separate event history.',
  };
}

export async function simulateDemoIoTEvent() {
  const event = simulateRandomIoTEvent((payload) =>
    createIoTEvent({ ...payload, event_id: randomUUID(), source: 'demo' }));
  await prisma.$transaction(async (database) => {
    await database.demoIoTEvent.create({ data: { id: event.event_id, payload: JSON.stringify(event) } });
    const retained = await database.demoIoTEvent.findMany({ orderBy: [...orderBy], take: 50, select: { id: true } });
    await database.demoIoTEvent.deleteMany({ where: { id: { notIn: retained.map((row) => row.id) } } });
  });
  return event;
}
