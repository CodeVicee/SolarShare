import 'server-only'

import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
import config from '@payload-config'
import { getPayload } from 'payload'
import type { GenerationMeterRegistration, SolarSystem } from '@/payload-types'
import { TelemetryError } from '@/server/telemetry/types'
import { withPayloadTransaction } from './transaction'
import { roundKWh } from './money'
import { enforceTelemetryRateLimit } from '@/server/telemetry/rate-limit'

type GenerationInput = {
  meterIdentifier?: unknown
  eventId?: unknown
  cumulativeKWh?: unknown
  measuredAt?: unknown
}

const relationID = (value: unknown): number => {
  if (typeof value === 'number') return value
  if (value && typeof value === 'object' && 'id' in value) {
    const id = (value as { id: unknown }).id
    if (typeof id === 'number') return id
  }
  throw new Error('Invalid relationship reference.')
}

const hash = (value: string) =>
  createHash('sha256').update(value).digest('hex')

function verifyGenerationRequest(rawBody: string, headers: Headers) {
  const secret = process.env.GENERATION_INGESTION_SECRET
  if (!secret) {
    throw new TelemetryError(
      'INTEGRATION_NOT_CONFIGURED',
      'Generation ingestion is not configured.',
      503,
    )
  }

  const supplied = headers.get('x-solarshare-signature')?.replace(/^sha256=/, '')
  const expected = createHmac('sha256', secret).update(rawBody).digest('hex')
  const actualBuffer = Buffer.from(supplied ?? '')
  const expectedBuffer = Buffer.from(expected)

  if (
    actualBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(actualBuffer, expectedBuffer)
  ) {
    throw new TelemetryError(
      'INVALID_SIGNATURE',
      'Generation signature verification failed.',
      401,
    )
  }
}

export async function ingestGenerationReading(
  rawBody: string,
  headers: Headers,
) {
  // Authentication is performed against the exact raw request body.
  verifyGenerationRequest(rawBody, headers)


  let input: GenerationInput
  try {
    input = JSON.parse(rawBody) as GenerationInput
  } catch {
    throw new TelemetryError('INVALID_GENERATION_REQUEST', 'Generation payload must be valid JSON.', 400)
  }

  const meterIdentifier =
    typeof input.meterIdentifier === 'string'
      ? input.meterIdentifier.trim()
      : ''
  const eventId =
    typeof input.eventId === 'string' ? input.eventId.trim() : ''
  const cumulativeKWh = input.cumulativeKWh
  const measuredTimestamp =
    typeof input.measuredAt === 'string'
      ? Date.parse(input.measuredAt)
      : NaN

  if (!meterIdentifier || meterIdentifier.length > 128) {
    throw new TelemetryError('INVALID_GENERATION_REQUEST', 'A valid meter identifier is required.', 400)
  }
  enforceTelemetryRateLimit(`generation:${meterIdentifier}`)
  if (!eventId || eventId.length > 160) {
    throw new TelemetryError('INVALID_GENERATION_REQUEST', 'A valid event identifier is required.', 400)
  }
  
  if (
    typeof cumulativeKWh !== 'number' ||
    !Number.isFinite(cumulativeKWh) ||
    cumulativeKWh < 0
  ) {
    throw new TelemetryError('INVALID_GENERATION_REQUEST', 'Cumulative energy must be a finite non-negative number.', 400)
  }
  if (
    !Number.isFinite(measuredTimestamp) ||
    measuredTimestamp > Date.now() + 5 * 60 * 1000
  ) {
    throw new TelemetryError('INVALID_GENERATION_REQUEST', 'A valid non-future measurement timestamp is required.', 400)
  }

  const measuredAt = new Date(measuredTimestamp).toISOString()
  const dedupeKey = hash(`${meterIdentifier}:${eventId}`)
  const payload = await getPayload({ config })

  const registrations = await payload.find({
    collection: 'generation-meter-registrations',
    where: { meterIdentifier: { equals: meterIdentifier } },
    limit: 2,
    depth: 0,
    overrideAccess: true,
  })

  if (registrations.totalDocs !== 1) {
    throw new TelemetryError('GENERATION_METER_NOT_FOUND', 'No unique generation meter registration was found.', 404)
  }

  const registration = registrations.docs[0]
  if (registration.status !== 'active') {
    throw new TelemetryError('GENERATION_METER_INACTIVE', 'This generation meter is not active.', 409)
  }

  return withPayloadTransaction(payload, null, async (req) => {
    const duplicate = await payload.find({
      collection: 'generation-meter-readings',
      where: { dedupeKey: { equals: dedupeKey } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
      req,
    })

    if (duplicate.docs.length > 0) {
      return { status: 'duplicate' as const, creditedKWh: 0 }
    }

    const meter = await payload.findByID({
      collection: 'generation-meter-registrations',
      id: registration.id,
      depth: 0,
      overrideAccess: true,
      req,
    })

    if (meter.status !== 'active') {
      throw new TelemetryError('GENERATION_METER_INACTIVE', 'This generation meter is no longer active.', 409)
    }

    const ownerID = relationID(meter.solarOwner)
    const systemID = relationID(meter.system)

    const previousKWh = meter.lastCumulativeKWh
    const previousAt = meter.lastReadingAt
      ? Date.parse(meter.lastReadingAt)
      : null

    let status: 'accepted' | 'out-of-order' | 'rejected' = 'accepted'
    let creditedKWh = 0

    if (previousAt !== null && measuredTimestamp <= previousAt) {
      status = 'out-of-order'
    } else if (
      previousKWh !== null &&
      previousKWh !== undefined &&
      cumulativeKWh < previousKWh
    ) {
      status = 'rejected'
    } else if (previousKWh !== null && previousKWh !== undefined) {
      creditedKWh = roundKWh(cumulativeKWh - previousKWh)
    }

    const reading = await payload.create({
      collection: 'generation-meter-readings',
      data: {
        meter: meter.id,
        solarOwner: ownerID,
        system: systemID,
        cumulativeKWh,
        creditedKWh,
        measuredAt,
        source: meter.source,
        quality: 'verified',
        dedupeKey,
        status,
      },
      depth: 0,
      overrideAccess: true,
      req,
    })

    // Out-of-order and decreasing readings are recorded but never applied.
    if (status !== 'accepted') {
      return { status, creditedKWh: 0, readingID: reading.id }
    }

    // Optimistic meter update prevents two concurrent readings from
    // applying the same cumulative-energy interval.
    const meterUpdate = await payload.update({
      collection: 'generation-meter-registrations',
      where:
        previousKWh === null || previousKWh === undefined
          ? {
              and: [
                { id: { equals: meter.id } },
                { lastCumulativeKWh: { exists: false } },
              ],
            }
          : {
              and: [
                { id: { equals: meter.id } },
                { lastCumulativeKWh: { equals: previousKWh } },
              ],
            },
      limit: 1,
      data: {
        lastCumulativeKWh: cumulativeKWh,
        lastReadingAt: measuredAt,
      },
      depth: 0,
      overrideAccess: true,
      req,
    })

    if (meterUpdate.docs.length !== 1) {
      throw new TelemetryError('GENERATION_CONFLICT', 'The meter changed during ingestion. Please retry.', 409)
    }

    // The first accepted reading only establishes the baseline.
    if (previousKWh === null || previousKWh === undefined || creditedKWh <= 0) {
      return {
        status: 'accepted' as const,
        creditedKWh: 0,
        baseline: previousKWh === null || previousKWh === undefined,
        readingID: reading.id,
      }
    }

    const system: SolarSystem = await payload.findByID({
      collection: 'solar-systems',
      id: systemID,
      depth: 0,
      overrideAccess: true,
      req,
    })

    const currentInventory = system.allocatableEnergyKWh ?? 0
    const nextInventory = roundKWh(currentInventory + creditedKWh)
    const inventoryVersion = system.inventoryVersion ?? 0

    const inventoryUpdate = await payload.update({
      collection: 'solar-systems',
      where: {
        and: [
          { id: { equals: system.id } },
          { inventoryVersion: { equals: inventoryVersion } },
        ],
      },
      limit: 1,
      data: {
        allocatableEnergyKWh: nextInventory,
        inventoryVersion: inventoryVersion + 1,
      },
      depth: 0,
      overrideAccess: true,
      req,
    })

    if (inventoryUpdate.docs.length !== 1) {
      throw new TelemetryError('GENERATION_CONFLICT', 'Energy inventory changed during generation credit. Please retry.', 409)
    }

    await payload.create({
      collection: 'energy-ledger-entries',
      data: {
        solarOwner: ownerID,
        system: systemID,
        accountType: 'owner-inventory',
        direction: 'credit',
        energyKWh: creditedKWh,
        balanceAfterKWh: nextInventory,
        idempotencyKey: `generation:${reading.id}:owner`,
        recordedAt: measuredAt,
      },
      depth: 0,
      overrideAccess: true,
      req,
    })

    return {
      status: 'accepted' as const,
      creditedKWh,
      balanceAfterKWh: nextInventory,
      readingID: reading.id,
    }
  })
}

