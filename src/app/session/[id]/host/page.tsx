"use client";

import { useEffect, useRef, useState, use } from "react";
import { useRouter } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import {
  doc,
  getDoc,
  updateDoc,
  setDoc,
  onSnapshot,
  collection,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";
import dynamic from "next/dynamic";
import { auth, db } from "@/lib/firebase";
import { Participant, Session, FREE_PLAN_GUEST_LIMIT } from "@/types";
import UpgradeModal from "@/components/UpgradeModal";

const Map = dynamic(() => import("@/components/Map"), { ssr: false });

export default function HostSessionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: sessionId } = use(params);
  const router = useRouter();
  const [uid, setUid] = useState<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [copied, setCopied] = useState(false);
  const [ending, setEnding] = useState(false);
  const [showUpgrade, setShowUpgrade] = useState(false);
  const watchIdRef = useRef<number | null>(null);
  const hostParticipantId = useRef<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      if (!user) {
        router.replace("/");
      } else {
        setUid(user.uid);
      }
    });
    return unsub;
  }, [router]);

  // Load session and verify host
  useEffect(() => {
    if (!uid) return;

    const sessionRef = doc(db, "sessions", sessionId);
    getDoc(sessionRef).then((snap) => {
      if (!snap.exists()) {
        router.replace("/home");
        return;
      }
      const data = snap.data();
      if (data.hostUid !== uid) {
        router.replace(`/session/${sessionId}`);
        return;
      }
      setSession({
        id: snap.id,
        hostUid: data.hostUid,
        status: data.status,
        plan: data.plan,
        createdAt: (data.createdAt as Timestamp)?.toDate() ?? new Date(),
      });
    });
  }, [uid, sessionId, router]);

  // Register host as participant and start GPS
  useEffect(() => {
    if (!uid || !session) return;

    const participantRef = doc(db, "sessions", sessionId, "participants", uid);
    hostParticipantId.current = uid;

    setDoc(
      participantRef,
      { role: "host", active: true, updatedAt: serverTimestamp() },
      { merge: true }
    );

    if ("geolocation" in navigator) {
      watchIdRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          updateDoc(participantRef, {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            updatedAt: serverTimestamp(),
          }).catch(console.error);
        },
        console.error,
        { enableHighAccuracy: true, maximumAge: 3000 }
      );
    }

    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, [uid, session, sessionId]);

  // Listen to session status changes
  useEffect(() => {
    const sessionRef = doc(db, "sessions", sessionId);
    const unsub = onSnapshot(sessionRef, (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      setSession((prev) =>
        prev
          ? {
              ...prev,
              status: data.status,
              plan: data.plan,
            }
          : null
      );
    });
    return unsub;
  }, [sessionId]);

  // Listen to participants
  useEffect(() => {
    const ref = collection(db, "sessions", sessionId, "participants");
    const unsub = onSnapshot(ref, (snap) => {
      const items: Participant[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          role: data.role,
          nickname: data.nickname ?? undefined,
          lat: data.lat ?? null,
          lng: data.lng ?? null,
          active: data.active ?? false,
          updatedAt: (data.updatedAt as Timestamp)?.toDate() ?? new Date(),
        };
      });
      setParticipants(items);
    });
    return unsub;
  }, [sessionId]);

  const guestCount = participants.filter(
    (p) => p.role === "guest" && p.active
  ).length;
  const guestLimit =
    session?.plan === "paid" ? 99 : FREE_PLAN_GUEST_LIMIT;
  const atLimit = guestCount >= guestLimit && session?.plan === "free";

  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/session/${sessionId}`
      : "";

  const handleCopy = () => {
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleEndSession = async () => {
    if (!confirm("セッションを終了しますか？全員の位置共有が停止されます。")) return;
    setEnding(true);
    try {
      await updateDoc(doc(db, "sessions", sessionId), { status: "ended" });
      if (uid) {
        await updateDoc(
          doc(db, "sessions", sessionId, "participants", uid),
          { active: false }
        );
      }
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
      router.replace("/home");
    } catch (e) {
      console.error(e);
      setEnding(false);
    }
  };

  if (!session) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-orange-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen">
      {/* Header */}
      <div className="bg-white border-b border-gray-100 px-4 py-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-lg font-bold text-gray-800">📍 ホスト画面</span>
          <span className="text-xs bg-green-100 text-green-600 px-2 py-0.5 rounded-full font-medium">
            進行中
          </span>
        </div>
        <button
          onClick={handleEndSession}
          disabled={ending}
          className="bg-red-500 hover:bg-red-600 text-white text-sm font-medium px-4 py-2 rounded-xl transition-colors disabled:opacity-60"
        >
          {ending ? "終了中..." : "終了"}
        </button>
      </div>

      {/* Map */}
      <div className="flex-1 relative">
        <Map
          participants={participants.filter((p) => p.active)}
          selfId={uid ?? undefined}
          hostId={uid ?? undefined}
        />
      </div>

      {/* Bottom panel */}
      <div className="bg-white border-t border-gray-100 px-4 py-4 space-y-3 shrink-0">
        {/* Share URL */}
        <div>
          <p className="text-xs text-gray-400 mb-1">共有URL</p>
          <div className="flex gap-2">
            <input
              readOnly
              value={shareUrl}
              className="flex-1 text-sm bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-gray-600 min-w-0"
            />
            <button
              onClick={handleCopy}
              className="bg-orange-400 hover:bg-orange-500 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors shrink-0"
            >
              {copied ? "コピー済！" : "コピー"}
            </button>
          </div>
        </div>

        {/* Guest list */}
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-600">
            ゲスト:{" "}
            <span className="font-bold">
              {guestCount}/{session.plan === "free" ? FREE_PLAN_GUEST_LIMIT : "∞"}人
            </span>
          </p>
          {atLimit && (
            <button
              onClick={() => setShowUpgrade(true)}
              className="text-xs bg-orange-100 text-orange-600 font-medium px-3 py-1 rounded-full hover:bg-orange-200 transition-colors"
            >
              アップグレード
            </button>
          )}
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {participants
            .filter((p) => p.active)
            .map((p) => (
              <div
                key={p.id}
                className="flex items-center gap-1.5 bg-gray-50 rounded-full px-3 py-1.5 shrink-0"
              >
                <div
                  className={`w-2 h-2 rounded-full ${
                    p.role === "host" ? "bg-orange-400" : "bg-green-400"
                  }`}
                />
                <span className="text-xs text-gray-600">
                  {p.role === "host" ? "あなた" : (p.nickname ?? "ゲスト")}
                </span>
              </div>
            ))}
          {participants.filter((p) => p.active).length === 0 && (
            <p className="text-xs text-gray-400">まだ参加者がいません</p>
          )}
        </div>
      </div>

      {showUpgrade && <UpgradeModal onClose={() => setShowUpgrade(false)} />}
    </div>
  );
}
