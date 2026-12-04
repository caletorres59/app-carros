import { NextResponse } from 'next/server'
import { requireCan } from '@/lib/auth/policy'
import { apiError } from '@/lib/api'
import { getFeed } from '@/lib/services/feed'

export async function GET() {
  try {
    await requireCan('payments:read')
    return NextResponse.json(await getFeed(30))
  } catch (e) {
    return apiError(e)
  }
}
