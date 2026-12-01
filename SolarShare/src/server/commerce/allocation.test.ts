
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('@/lib/account-roles', () => ({
  requireAppRole: vi.fn(),
}))
vi.mock('./paystack', () => ({
  initializePaystackTransaction: vi.fn(),
  verifyPaystackTransaction: vi.fn(),
}))
vi.mock('./transaction', () => ({
  withPayloadTransaction: vi.fn(),
}))

import { allocateEnergyForRequest } from './service'

function createPayloadMock(options?: { walletConflict?: boolean }) {
  const system = {
    id: 3,
    owner: 7,
    allocatableEnergyKWh: 0,
    inventoryVersion: 4,
  }

  const relationship = {
    id: 15,
    status: 'approved',
    solarOwner: 7,
    customer: 12,
    system: 3,
  }

  const payment = {
    id: 90,
    status: 'successful',
    customer: 12,
    system: 3,
    energyKWh: 5,
  }

  const wallet = {
    id: 22,
    balanceKWh: 3,
    totalAllocatedKWh: 10,
    version: 2,
  }

  const payload = {
    findByID: vi.fn(async ({ collection }: { collection: string; [key: string]: any }) => {
      if (collection === 'solar-systems') return system
      if (collection === 'customer-relationships') return relationship
      if (collection === 'payment-transactions') return payment
      throw new Error(`Unexpected collection: ${collection}`)
    }),

    find: vi.fn(async () => ({ docs: [wallet] })),

    create: vi.fn(async ({ collection }: { collection: string; data?: any; [key: string]: any }) => {
      if (collection === 'energy-allocation-records') return { id: 101 }
      return { id: 200 }
    }),

    update: vi.fn(async ({ collection }: { collection: string; data?: any; [key: string]: any }) => {
      if (collection === 'energy-wallets' && options?.walletConflict) {
        return { docs: [] }
      }

      return { docs: [{ id: 1 }] }
    }),
  }

  return payload
}

const request = {
  id: 55,
  status: 'pending',
  system: 3,
  relationship: 15,
  payment: 90,
  customer: 12,
  requestedKWh: 5,
} as any

describe('Energy allocation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('credits the customer wallet without deducting owner inventory', async () => {
    const payload = createPayloadMock()

    await allocateEnergyForRequest(payload as any, 7, request, {})

    const walletUpdate = payload.update.mock.calls.find(
      ([args]) => args.collection === 'energy-wallets',
    )?.[0]

    expect(walletUpdate?.data).toMatchObject({
      balanceKWh: 8,
      totalAllocatedKWh: 15,
      version: 3,
    })

    expect(
      payload.update.mock.calls.some(
        ([args]) => args.collection === 'solar-systems',
      ),
    ).toBe(false)

    const ledgerCalls = payload.create.mock.calls
      .filter(([args]) => args.collection === 'energy-ledger-entries')
      .map(([args]) => args.data)

    expect(ledgerCalls).toHaveLength(1)
    expect(ledgerCalls[0]).toMatchObject({
      accountType: 'customer-wallet',
      direction: 'credit',
      energyKWh: 5,
      balanceAfterKWh: 8,
    })
  })

  it('allows allocation even when owner inventory is zero', async () => {
    const payload = createPayloadMock()

    await expect(
      allocateEnergyForRequest(payload as any, 7, request, {}),
    ).resolves.toMatchObject({ id: 101 })

    expect(payload.create).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'energy-allocation-records',
      }),
    )
  })

  it('rejects an already reviewed allocation request', async () => {
    const payload = createPayloadMock()

    await expect(
      allocateEnergyForRequest(
        payload as any,
        7,
        { ...request, status: 'approved' },
        {},
      ),
    ).rejects.toThrow('Allocation was already reviewed.')

    expect(payload.findByID).not.toHaveBeenCalled()
  })

  it('rejects a customer wallet version conflict', async () => {
    const payload = createPayloadMock({ walletConflict: true })

    await expect(
      allocateEnergyForRequest(payload as any, 7, request, {}),
    ).rejects.toThrow('Customer wallet changed during allocation. Please retry.')
  })
})
