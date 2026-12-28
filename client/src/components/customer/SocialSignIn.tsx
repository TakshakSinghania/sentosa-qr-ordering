import React, { useEffect, useRef, useState } from 'react';
import { api } from '../../services/api.js';
import { SocialProvider } from '../../types/index.js';

const GOOGLE_SCRIPT = 'https://accounts.google.com/gsi/client';
const APPLE_SCRIPT = 'https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js';

const scripts = new Map<string, Promise<void>>();

function loadScript(src: string): Promise<void> {
  let loading = scripts.get(src);
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        scripts.delete(src);
        reject(new Error(`Could not load ${src}`));
      };
      document.head.append(script);
    });
    scripts.set(src, loading);
  }
  return loading;
}

interface SocialSignInProps {
  disabled: boolean;
  onToken: (provider: SocialProvider, idToken: string, name?: string) => void;
  onError: (message: string) => void;
}

/** Google and Apple buttons. Each one appears only when it is set up on the server and its script has loaded. */
export const SocialSignIn: React.FC<SocialSignInProps> = ({ disabled, onToken, onError }) => {
  const [googleClientId, setGoogleClientId] = useState<string | null>(null);
  const [appleReady, setAppleReady] = useState<boolean>(false);
  const googleButtonRef = useRef<HTMLDivElement>(null);
  // Google keeps the first callback it is given, so point it at the latest one
  const onTokenRef = useRef(onToken);
  onTokenRef.current = onToken;

  // Load both scripts up front: Safari blocks a popup that does not open straight from the tap
  useEffect(() => {
    let active = true;
    api
      .getSocialSignInConfig()
      .then(({ googleClientId, appleClientId }) => {
        if (googleClientId) {
          loadScript(GOOGLE_SCRIPT)
            .then(() => active && setGoogleClientId(googleClientId))
            .catch(console.warn);
        }
        if (appleClientId) {
          loadScript(APPLE_SCRIPT)
            .then(() => {
              (window as any).AppleID.auth.init({
                clientId: appleClientId,
                scope: 'name email',
                redirectURI: `${window.location.origin}/`,
                usePopup: true,
              });
              if (active) setAppleReady(true);
            })
            .catch(console.warn);
        }
      })
      .catch(console.warn);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const container = googleButtonRef.current;
    if (!googleClientId || !container) return;
    const { id } = (window as any).google.accounts;
    id.initialize({
      client_id: googleClientId,
      callback: ({ credential }: { credential: string }) => onTokenRef.current('google', credential),
    });
    id.renderButton(container, {
      theme: 'outline',
      size: 'large',
      text: 'continue_with',
      logo_alignment: 'center',
      width: Math.min(container.offsetWidth, 400),
    });
  }, [googleClientId]);

  const handleApple = async () => {
    try {
      const { authorization, user } = await (window as any).AppleID.auth.signIn();
      const name = [user?.name?.firstName, user?.name?.lastName].filter(Boolean).join(' ');
      onToken('apple', authorization.id_token, name || undefined);
    } catch (err: any) {
      if (!['popup_closed_by_user', 'user_cancelled_authorize'].includes(err?.error)) {
        onError('Apple sign-in did not work. Please try again.');
      }
    }
  };

  if (!googleClientId && !appleReady) return null;

  return (
    <div className={`mt-4 space-y-3 ${disabled ? 'opacity-50 pointer-events-none' : ''}`}>
      <div className="flex items-center gap-3 text-[11px] text-[#8d7d6d]">
        <span className="flex-1 border-t border-[#bdb8ad]/60" />
        or
        <span className="flex-1 border-t border-[#bdb8ad]/60" />
      </div>
      {googleClientId && <div ref={googleButtonRef} className="flex justify-center min-h-[40px]" />}
      {appleReady && (
        <button
          type="button"
          onClick={handleApple}
          disabled={disabled}
          className="touch-press mx-auto w-full max-w-[400px] min-h-[44px] rounded bg-black hover:bg-neutral-800 text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
            <path d="M16.37 12.6c-.02-2.3 1.88-3.4 1.96-3.46-1.07-1.56-2.73-1.77-3.32-1.8-1.41-.14-2.76.83-3.48.83-.72 0-1.82-.81-3-.79-1.54.02-2.96.9-3.75 2.27-1.6 2.78-.41 6.89 1.15 9.14.76 1.1 1.67 2.34 2.86 2.3 1.15-.05 1.58-.74 2.97-.74 1.38 0 1.78.74 2.99.72 1.24-.02 2.02-1.12 2.77-2.23.87-1.28 1.23-2.52 1.25-2.58-.03-.01-2.4-.92-2.42-3.66zM14.1 5.85c.63-.77 1.06-1.83.94-2.9-.91.04-2.02.61-2.67 1.37-.59.68-1.1 1.77-.96 2.81 1.02.08 2.05-.52 2.69-1.28z" />
          </svg>
          Continue with Apple
        </button>
      )}
    </div>
  );
};
