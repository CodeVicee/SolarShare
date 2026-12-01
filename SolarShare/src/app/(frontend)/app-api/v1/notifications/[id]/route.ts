import { getPayload } from 'payload'
import config from '@payload-config'
import { getCurrentAppUser } from '@/lib/app-auth'

export async function PATCH(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentAppUser()

  if (!user) {
    return Response.json(
      { error: { code: 'UNAUTHORIZED' } },
      { status: 401 },
    )
  }

  try {
    const { id } = await context.params
    const notificationID = Number(id)

    if (!Number.isSafeInteger(notificationID) || notificationID <= 0) {
      return Response.json(
        { error: { code: 'INVALID_ID' } },
        { status: 400 },
      )
    }

    const payload = await getPayload({ config })

    const notification = await payload.update({
      collection: 'app-notifications',
      id: notificationID,
      data: { readAt: new Date().toISOString() },
      user,
      overrideAccess: false,
    })

    return Response.json({ data: notification })
  } catch {
    return Response.json(
      { error: { code: 'NOTIFICATION_UPDATE_FAILED' } },
      { status: 404 },
    )
  }
}
