import { NextRequest } from 'next/server'
import { ingestGenerationReading } from '@/server/commerce/generation'
import { TelemetryError } from '@/server/telemetry/types'

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text()
    const result = await ingestGenerationReading(rawBody, request.headers)

    return Response.json(
      { data: result },
      { status: result.status === 'duplicate' ? 200 : 202 },
    )
  } catch (error) {
    if (error instanceof TelemetryError) {
      return Response.json(
        { error: { code: error.code, message: error.message } },
        { status: error.status },
      )
    }

    if (error instanceof SyntaxError || error instanceof TypeError) {
      return Response.json(
        {
          error: {
            code: 'INVALID_GENERATION_REQUEST',
            message: 'The generation reading is invalid.',
          },
        },
        { status: 400 },
      )
    }

    return Response.json(
      {
        error: {
          code: 'GENERATION_INGESTION_FAILED',
          message: 'Generation ingestion could not be completed.',
        },
      },
      { status: 500 },
    )
  }
}
