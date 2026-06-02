"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, signOut } from "firebase/auth";
import {
  collection,
  addDoc,
  serverTimestamp,
  query,
  where,
  orderBy,
  getDocs,
  Timestamp,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { Session } from "@/types";

export default function HomePage() {
  const router = useRouter();
  const [uid, setUid] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [pastSessions, setPastSessions] = useState<Session[]>([]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      if (!user) {
        router.replace("/");
      } else {
        setUid(user.uid);
        setDisplayName(user.displayName ?? "");
        setLoading(false);
        loadPastSessions(user.uid);
      }
    });
    return unsub;
  }, [router]);

  const loadPastSessions = async (hostUid: string) => {
    try {
      const q = query(
        collection(db, "sessions"),
        where("hostUid", "==", hostUid),
        orderBy("createdAt", "desc")
      );
      const snap = await getDocs(q);
      const sessions = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          hostUid: data.hostUid,
          status: data.status,
          plan: data.plan,
          createdAt: (data.createdAt as Timestamp)?.toDate() ?? new Date(),
        } as Session;
      });
      setPastSessions(sessions.slice(0, 5));
    } catch {
      // index may not be ready yet
    }
  };

  const handleCreateSession = async () => {
    if (!uid) return;
    setCreating(true);
    try {
      const docRef = await addDoc(collection(db, "sessions"), {
        hostUid: uid,
        status: "active",
        plan: "free",
        createdAt: serverTimestamp(),
      });
      router.push(`/session/${docRef.id}/host`);
    } catch (e) {
      console.error(e);
      setCreating(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    router.replace("/");
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-orange-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <main className="min-h-screen px-4 py-8 max-w-md mx-auto">
      <header className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">📍 ちょいまち</h1>
          <p className="text-sm text-gray-500">{displayName}</p>
        </div>
        <button
          onClick={handleSignOut}
          className="text-sm text-gray-400 hover:text-gray-600 transition-colors"
        >
          ログアウト
        </button>
      </header>

      <section className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-6">
        <h2 className="text-lg font-bold text-gray-700 mb-2">新しい待ち合わせを作成</h2>
        <p className="text-sm text-gray-500 mb-4">
          セッションを作成してURLを友達にシェアしましょう。
        </p>
        <button
          onClick={handleCreateSession}
          disabled={creating}
          className="w-full bg-orange-400 hover:bg-orange-500 text-white font-bold py-4 rounded-2xl transition-colors disabled:opacity-60 text-lg"
        >
          {creating ? "作成中..." : "📍 セッションを作成"}
        </button>
      </section>

      {pastSessions.length > 0 && (
        <section>
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">
            過去のセッション
          </h2>
          <div className="space-y-2">
            {pastSessions.map((s) => (
              <div
                key={s.id}
                className="bg-white rounded-xl border border-gray-100 p-4 flex items-center justify-between"
              >
                <div>
                  <p className="text-xs text-gray-400">
                    {s.createdAt.toLocaleDateString("ja-JP")}
                    {" "}
                    {s.createdAt.toLocaleTimeString("ja-JP", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                  <span
                    className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                      s.status === "active"
                        ? "bg-green-100 text-green-600"
                        : "bg-gray-100 text-gray-400"
                    }`}
                  >
                    {s.status === "active" ? "進行中" : "終了済み"}
                  </span>
                </div>
                {s.status === "active" && (
                  <button
                    onClick={() => router.push(`/session/${s.id}/host`)}
                    className="text-sm text-orange-500 font-medium hover:underline"
                  >
                    再表示 →
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
