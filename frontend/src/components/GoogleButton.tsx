"use client";
import { GoogleLogin, GoogleOAuthProvider } from "@react-oauth/google";
import { useEffect, useRef, useState } from "react";
import { GOOGLE_CLIENT_ID } from "@/lib/constants";

export function GoogleButton({ mode, onCredential, onError }: { mode: "signin" | "signup"; onCredential: (credential: string) => void; onError: (message: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    if (box.current) setWidth(Math.min(400, Math.max(200, Math.floor(box.current.clientWidth))));
  }, []);

  if (!GOOGLE_CLIENT_ID) return null;
  return (
    <div ref={box} className="flex min-h-[44px] justify-center">
      {width > 0 && (
        <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
          <GoogleLogin
            width={String(width)}
            size="large"
            shape="rectangular"
            theme="outline"
            text={mode === "signup" ? "signup_with" : "signin_with"}
            logo_alignment="center"
            onSuccess={(res) => (res.credential ? onCredential(res.credential) : onError("Google did not return a credential."))}
            onError={() => onError("Google sign-in was cancelled or failed.")}
          />
        </GoogleOAuthProvider>
      )}
    </div>
  );
}

export function OrDivider() {
  if (!GOOGLE_CLIENT_ID) return null;
  return (
    <div className="my-5 flex items-center gap-3 text-xs text-muted" aria-hidden>
      <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
    </div>
  );
}
