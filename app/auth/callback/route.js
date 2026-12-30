import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
export async function GET(request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  let next = searchParams.get('next') || '/ideas'
  if (!next.startsWith('/') || next.startsWith('//')) next = '/ideas'
  if (code) await createClient().auth.exchangeCodeForSession(code)
  return NextResponse.redirect(`${origin}${next}`)
}
