import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // Refresh session if expired
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { pathname } = request.nextUrl
  const isPublicPage =
    pathname === '/' ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/signup')

  // Protect routes that require authentication
  if (!user && !isPublicPage) {
    return redirectWithCookies(request, supabaseResponse, '/login')
  }

  // Already signed in: skip the landing/login/signup pages. The installed
  // home-screen app launches at "/" (manifest start_url), so without this it
  // always showed the "Sign In" landing page even with a valid session.
  if (user && isPublicPage) {
    return redirectWithCookies(request, supabaseResponse, '/dashboard')
  }

  return supabaseResponse
}

// Redirect while keeping any auth cookies Supabase just refreshed, so the
// refreshed session isn't lost on the redirect response.
function redirectWithCookies(
  request: NextRequest,
  supabaseResponse: NextResponse,
  pathname: string
) {
  const url = request.nextUrl.clone()
  url.pathname = pathname
  const redirect = NextResponse.redirect(url)
  supabaseResponse.cookies.getAll().forEach((cookie) =>
    redirect.cookies.set(cookie)
  )
  return redirect
}
