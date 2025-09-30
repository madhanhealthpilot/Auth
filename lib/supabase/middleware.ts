import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { hasEnvVars } from "../utils";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  if (!hasEnvVars) {
    return supabaseResponse;
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_OR_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  //--------------------------------------------FRONTEND ROUTES ----------------------------------------------//

  const { data } = await supabase.auth.getClaims();
  const user = data?.claims;
  const rawRole = user?.user_metadata?.role || user?.user_metadata?.user_type
  const userRole = rawRole?.toLowerCase()


  const publicRoutes = ["/", "/auth/login", "/auth/sign-up", "/auth/forgot-password", "/auth/error", "/auth/confirm", "/auth/sign-up-success", "/auth/update-password", "/public"]
  
  const patientRoutes = ["/patient"]

  const doctorRoutes = ["/doctor"]
  
  const isPublicRoute = publicRoutes.some(route => 
    request.nextUrl.pathname === route || request.nextUrl.pathname.startsWith(route + "/")
  )

  const isPatientRoute = patientRoutes.some(route => 
    request.nextUrl.pathname === route || request.nextUrl.pathname.startsWith(route + "/")
  )

  const isDoctorRoute = doctorRoutes.some(route => 
    request.nextUrl.pathname === route || request.nextUrl.pathname.startsWith(route + "/")
  )

  if (!isPublicRoute && !user) {
    const url = request.nextUrl.clone();
    url.pathname = "/auth/login";
    return NextResponse.redirect(url);
  }

  if (user && isPublicRoute) {

    const authPages = ["/auth/login", "/auth/sign-up", "/auth/forgot-password", "/auth/error", "/auth/confirm", "/auth/sign-up-success", "/auth/update-password"]

    const isAuthPage = authPages.some(page => 
      request.nextUrl.pathname === page || request.nextUrl.pathname.startsWith(page + "/")
    )
    

    //--------------------------------------------REDIRECT TO ROLE BASED ROUTES ---------------------------------------//
    
    if (isAuthPage) {
      if (userRole === "doctor") {
        const url = request.nextUrl.clone();
        url.pathname = "/doctor";
        return NextResponse.redirect(url);
      } else if (userRole === "patient") {
        const url = request.nextUrl.clone();
        url.pathname = "/patient";
        return NextResponse.redirect(url);
      } else {
        const url = request.nextUrl.clone();
        url.pathname = "/";
        return NextResponse.redirect(url);
      }
    }
  }


  //--------------------------------------------ROLE BASED ACCESS CONTROL ----------------------------------------------//

  if (user && userRole) {
    
    if (userRole === "patient" && isDoctorRoute) {
      console.log("Redirecting patient away from doctor route")
      const url = request.nextUrl.clone();
      url.pathname = "/patient";
      return NextResponse.redirect(url);
    }
    
    if (userRole === "doctor" && isPatientRoute) {
      console.log("Redirecting doctor away from patient route")
      const url = request.nextUrl.clone();
      url.pathname = "/doctor";
      return NextResponse.redirect(url);
    }
  }

//--------------------------------------------BACKEND API ROUTES----------------------------------------------//


if (request.nextUrl.pathname.startsWith("/api/")) {

  const publicApiRoutes = ["/api/auth", "/api/health", "/api/webhooks"]
  const isPublicApi = publicApiRoutes.some(route => 
    request.nextUrl.pathname.startsWith(route)
  )
  
  if (isPublicApi) {
    return supabaseResponse;
  }
  
  if (!user) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }
  
  return supabaseResponse;
}

  return supabaseResponse;
}
