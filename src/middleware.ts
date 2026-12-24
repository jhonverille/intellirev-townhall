import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        // A long session is split over several cookies, so they have to be written together.
        setAll(cookies) {
          cookies.forEach(({ name, value }) => request.cookies.set(name, value))
          const earlier = response.cookies.getAll()
          response = NextResponse.next({ request: { headers: request.headers } })
          earlier.forEach((cookie) => response.cookies.set(cookie))
          cookies.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()

  // Keeps the cookies set above, which hold a renewed or ended session.
  const redirect = (path: string) => {
    const to = NextResponse.redirect(new URL(path, request.url))
    response.cookies.getAll().forEach((cookie) => to.cookies.set(cookie))
    return to
  }

  // Pages that must work without a session. /reset-password is where the
  // recovery email lands; the client exchanges the link for a session there.
  const isPublic = ['/login', '/reset-password'].some((p) => request.nextUrl.pathname.startsWith(p))

  if (!user && !isPublic) {
    return redirect('/login')
  }

  // Deactivated accounts, and new ones an admin has not activated yet. Ask the database rather
  // than app_metadata: that copy is only written when is_active changes, so a new account has none.
  // If the check itself fails, let the page load; the database rules still refuse all data.
  const isLogin = request.nextUrl.pathname.startsWith('/login')
  if (user && (isLogin || !isPublic)) {
    const { data: isActive } = await supabase.rpc('is_active_user')
    if (isLogin) return isActive ? redirect('/') : response
    if (isActive === false) {
      await supabase.auth.signOut()
      return redirect('/login?reason=inactive')
    }
  }

  return response
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
