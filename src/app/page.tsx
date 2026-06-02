"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { signInWithPopup, onAuthStateChanged } from "firebase/auth";
import { auth, googleProvider } from "@/lib/firebase";

export default function TopPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      if (user) {
        router.replace("/home");
      } else {
        setLoading(false);
      }
    });
    return unsub;
  }, [router]);

  const handleLogin = async () => {
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (e) {
      console.error(e);
      setSigningIn(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-orange-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-6 py-12">
      <div className="max-w-md w-full text-center">
        <div className="text-7xl mb-4">📍</div>
        <h1 className="text-4xl font-bold text-gray-800 mb-2">ちょいまち</h1>
        <p className="text-gray-500 mb-8 text-lg">
          待ち合わせ中だけ位置を共有
        </p>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-8 text-left space-y-4">
          <Feature icon="🔒" title="プライバシー重視">
            セッション中だけ位置を共有。終了したら即停止。
          </Feature>
          <Feature icon="🔗" title="ログイン不要で参加">
            ゲストはURLを開くだけで参加できます。
          </Feature>
          <Feature icon="🗺️" title="リアルタイム地図">
            全員の位置が地図上でリアルタイムに表示されます。
          </Feature>
        </div>

        <button
          onClick={handleLogin}
          disabled={signingIn}
          className="w-full flex items-center justify-center gap-3 bg-white hover:bg-gray-50 border border-gray-200 text-gray-700 font-medium py-4 px-6 rounded-2xl shadow-sm transition-all disabled:opacity-60"
        >
          <GoogleIcon />
          {signingIn ? "ログイン中..." : "Googleでログイン（ホスト）"}
        </button>
        <p className="mt-4 text-xs text-gray-400">
          ゲストとして参加する場合はホストから共有URLを受け取ってください
        </p>
      </div>
    </main>
  );
}

function Feature({
  icon,
  title,
  children,
}: {
  icon: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-3">
      <span className="text-2xl">{icon}</span>
      <div>
        <p className="font-semibold text-gray-700">{title}</p>
        <p className="text-sm text-gray-500">{children}</p>
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}
