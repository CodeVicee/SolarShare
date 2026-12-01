import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createHmac } from 'node:crypto'

vi.mock('server-only', () => ({}))
vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('payload', () => ({
  getPayload: vi.fn(),
}))
vi.mock('./transaction', () => ({
  withPayloadTransaction: vi.fn(
    async (_payload: any, _user: any, operation: (req: any) => Promise<any>) =>
      operation({}),
  ),
}))
vi.mock('@/server/telemetry/rate-limit', () => ({
  enforceTelemetryRateLimit: vi.fn(),
}))

import { getPayload } from 'payload'
import { ingestGenerationReading } from './generation'

const secret = 'generation-test-secret'
const getPayloadMock = vi.mocked(getPayload)

function signedHeaders(body: string) {
  const signature = createHmac('sha256', secret).update(body).digest('hex')
  return new Headers({
    'x-solarshare-signature': `sha256=${signature}`,
  })
}

function createPayloadMock(options?: {
  previousKWh?: number
  previousAt?: string
  duplicate?: boolean
}) {
  const meter: any = {
    id: 10,
    status: 'active',
    solarOwner: 7,
    system: 3,
    source: 'smart-meter',
    lastCumulativeKWh: options?.previousKWh,
    lastReadingAt: options?.previousAt,
  }

  const system: any = {
    id: 3,
    allocatableEnergyKWh: 5,
    inventoryVersion: 2,
  }

  const payload = {
    find: vi.fn(async (args: any) => {
      if (args.collection === 'generation-meter-registrations') {
        return { docs: [meter], totalDocs: 1 }
      }

      if (args.collection === 'generation-meter-readings') {
        return {
          docs: options?.duplicate ? [{ id: 99 }] : [],
          totalDocs: options?.duplicate ? 1 : 0,
        }
      }

      throw new Error(`Unexpected find collection: ${args.collection}`)
    }),

    findByID: vi.fn(async (args: any) => {
      if (args.collection === 'generation-meter-registrations') return meter
      if (args.collection === 'solar-systems') return system
      throw new Error(`Unexpected findByID collection: ${args.collection}`)
    }),

    create: vi.fn(async (args: any) => {
      if (args.collection === 'generation-meter-readings') {
        return { id: 101 }
      }
      return { id: 102 }
    }),

    update: vi.fn(async (args: any) => {
      if (args.collection === 'solar-systems') {
        Object.assign(system, args.data)
        return { docs: [{ id: system.id }] }
      }

      if (args.collection === 'generation-meter-registrations') {
        Object.assign(meter, args.data)
        return { docs: [{ id: meter.id }] }
      }

      throw new Error(`Unexpected update collection: ${args.collection}`)
    }),
  }

  return { payload, meter, system }
}

async function submitReading(payload: any, input: Record<string, unknown>) {
  const body = JSON.stringify(input)
  getPayloadMock.mockResolvedValue(payload as never)
  return ingestGenerationReading(body, signedHeaders(body))
}

describe('Generation ingestion', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    process.env.GENERATION_INGESTION_SECRET = secret
  })

  it('establishes the first reading as a baseline without crediting inventory', async () => {
    const { payload, system } = createPayloadMock()

    const result = await submitReading(payload, {
      meterIdentifier: 'METER-001',
      eventId: 'event-1',
      cumulativeKWh: 120,
      measuredAt: '2026-11-30T10:00:00.000Z',
    })

    expect(result).toMatchObject({
      status: 'accepted',
      creditedKWh: 0,
      baseline: true,
    })
    expect(system.allocatableEnergyKWh).toBe(5)
    expect(payload.create).toHaveBeenCalledTimes(1)
    expect(payload.create.mock.calls[0][0]).toMatchObject({
      collection: 'generation-meter-readings',
      data: {
        cumulativeKWh: 120,
        creditedKWh: 0,
        quality: 'verified',
        status: 'accepted',
      },
    })
  })

  it('credits only the increase in cumulative generation', async () => {
    const { payload, system } = createPayloadMock({
      previousKWh: 120,
      previousAt: '2026-11-30T10:00:00.000Z',
    })

    const result = await submitReading(payload, {
      meterIdentifier: 'METER-001',
      eventId: 'event-2',
      cumulativeKWh: 123.5,
      measuredAt: '2026-11-30T11:00:00.000Z',
    })

    expect(result).toMatchObject({
      status: 'accepted',
      creditedKWh: 3.5,
      balanceAfterKWh: 8.5,
    })
    expect(system.allocatableEnergyKWh).toBe(8.5)

    const ledgerCall = payload.create.mock.calls.find(
      ([args]) => args.collection === 'energy-ledger-entries',
    )

    expect(ledgerCall?.[0].data).toMatchObject({
      accountType: 'owner-inventory',
      direction: 'credit',
      energyKWh: 3.5,
      balanceAfterKWh: 8.5,
      idempotencyKey: 'generation:101:owner',
    })
  })

  it('does not credit a duplicate event', async () => {
    const { payload, system } = createPayloadMock({
      previousKWh: 120,
      previousAt: '2026-11-30T10:00:00.000Z',
      duplicate: true,
    })

    const result = await submitReading(payload, {
      meterIdentifier: 'METER-001',
      eventId: 'event-1',
      cumulativeKWh: 123,
      measuredAt: '2026-11-30T11:00:00.000Z',
    })

    expect(result).toEqual({
      status: 'duplicate',
      creditedKWh: 0,
    })
    expect(system.allocatableEnergyKWh).toBe(5)
    expect(payload.create).not.toHaveBeenCalled()
  })

  it('does not credit an out-of-order reading', async () => {
    const { payload, system } = createPayloadMock({
      previousKWh: 120,
      previousAt: '2026-11-30T12:00:00.000Z',
    })

    const result = await submitReading(payload, {
      meterIdentifier: 'METER-001',
      eventId: 'event-old',
      cumulativeKWh: 123,
      measuredAt: '2026-11-30T11:00:00.000Z',
    })

    expect(result).toMatchObject({
      status: 'out-of-order',
      creditedKWh: 0,
    })
    expect(system.allocatableEnergyKWh).toBe(5)
    expect(payload.create).toHaveBeenCalledTimes(1)
    expect(payload.create.mock.calls[0][0].collection).toBe(
      'generation-meter-readings',
    )
  })

  it('rejects a decreasing cumulative reading without crediting inventory', async () => {
    const { payload, system } = createPayloadMock({
      previousKWh: 120,
      previousAt: '2026-11-30T10:00:00.000Z',
    })

    const result = await submitReading(payload, {
      meterIdentifier: 'METER-001',
      eventId: 'event-decrease',
      cumulativeKWh: 119,
      measuredAt: '2026-11-30T11:00:00.000Z',
    })

    expect(result).toMatchObject({
      status: 'rejected',
      creditedKWh: 0,
    })
    expect(system.allocatableEnergyKWh).toBe(5)
    expect(payload.create).toHaveBeenCalledTimes(1)
    expect(payload.create.mock.calls[0][0].collection).toBe(
      'generation-meter-readings',
    )
  })
})
