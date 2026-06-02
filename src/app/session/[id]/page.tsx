"use client";

import { useEffect, useRef, useState, use } from "react";
import { useRouter } from "next/navigation";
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
import { db } from "@/lib/firebase";
import { Participant, Session, FREE_PLAN_GUEST_LIMIT } from "@/types";
import UpgradeModal from "@/components/UpgradeModal";

const Map = dynamic(() => import("@/components/Map"), { ssr: false });

type GuestPhase = "consent" | "sharing" | "ended" | "session-ended";

export default function GuestSessionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: sessionId } = use(params);
  const router = useRouter();
  const [session, setSession] = useState<Session | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [phase, setPhase] = useState<GuestPhase>("consent");
  const [guestId, setGuestId] = useState<string | null>(null);
  const [nickname, setNickname] = useState("");
  const [nicknameError, setNicknameError] = useState("");
  const [geoError, setGeoError] = useState("");
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [loadingSession, setLoadingSession] = useState(true);
  const watchIdRef = useRef<number | null>(null);

  // Load session
  useEffect(() => {
    const sessionRef = doc(db, "sessions", sessionId);
    getDoc(sessionRef).then((snap) => {
      if (!snap.exists() || snap.data().status === "ended") {
        setPhase("session-ended");
        setLoadingSession(false);
        return;
      }
      const data = snap.data();
      setSession({
        id: snap.id,
        hostUid: data.hostUid,
        status: data.status,
        plan: data.plan,
        createdAt: (data.createdAt as Timestamp)?.toDate() ?? new Date(),
      });
      setLoadingSession(false);
    });
  }, [sessionId]);

  // Listen for session end
  useEffect(() => {
    if (!session) return;
    const sessionRef = doc(db, "sessions", sessionId);
    const unsub = onSnapshot(sessionRef, (snap) => {
      if (!snap.exists()) return;
      if (snap.data().status === "ended") {
        setPhase("session-ended");
        stopSharing();
      }
    });
    return unsub;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, sessionId]);

  // Listen to participants
  useEffect(() => {
    if (!session) return;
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
  }, [session, sessionId]);

  const stopSharing = () => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  };

  // Non-async so the entire function runs synchronously inside the button click handler.
  // Safari requires watchPosition to be called in the same synchronous call stack as the user gesture.
  const handleConsent = () => {
    if (!session) return;

    const trimmed = nickname.trim();
    if (!trimmed) {
      setNicknameError("ニックネームを入力してください");
      return;
    }

    // Check guest limit
    const activeGuests = participants.filter(
      (p) => p.role === "guest" && p.active
    ).length;
    const limit = session.plan === "paid" ? 99 : FREE_PLAN_GUEST_LIMIT;
    if (activeGuests >= limit && session.plan === "free") {
      setShowUpgrade(true);
      return;
    }

    const newGuestId = `guest_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setGuestId(newGuestId);
    setPhase("sharing");

    const participantRef = doc(
      db,
      "sessions",
      sessionId,
      "participants",
      newGuestId
    );

    // Called synchronously within user gesture — Safari will show the permission prompt.
    if ("geolocation" in navigator) {
      watchIdRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          // setDoc with merge instead of updateDoc to avoid race condition:
          // the watchPosition callback can fire before the initial setDoc completes.
          setDoc(
            participantRef,
            {
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          ).catch(console.error);
        },
        (err) => {
          console.error("位置情報エラー:", err.code, err.message);
          setGeoError(
            err.code === 1
              ? "位置情報の許可がされていません。ブラウザの設定を確認してください。"
              : "位置情報の取得に失敗しました。"
          );
        },
        { enableHighAccuracy: true, maximumAge: 3000 }
      );
    } else {
      setGeoError("このブラウザは位置情報をサポートしていません。");
    }

    // Fire-and-forget: no await needed here
    setDoc(participantRef, {
      role: "guest",
      nickname: trimmed,
      active: true,
      updatedAt: serverTimestamp(),
    }).catch(console.error);
  };

  const handleStopSharing = async () => {
    stopSharing();
    if (guestId) {
      await updateDoc(
        doc(db, "sessions", sessionId, "participants", guestId),
        { active: false }
      );
    }
    setPhase("ended");
  };

  if (loadingSession) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-orange-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (phase === "session-ended") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-6 text-center">
        <div className="text-5xl mb-4">🏁</div>
        <h1 className="text-2xl font-bold text-gray-800 mb-2">セッション終了</h1>
        <p className="text-gray-500 mb-6">ホストがセッションを終了しました。</p>
        <button
          onClick={() => router.push("/")}
          className="bg-orange-400 hover:bg-orange-500 text-white font-bold py-3 px-8 rounded-2xl transition-colors"
        >
          トップに戻る
        </button>
      </div>
    );
  }

  if (phase === "ended") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-6 text-center">
        <div className="text-5xl mb-4">👋</div>
        <h1 className="text-2xl font-bold text-gray-800 mb-2">共有を終了しました</h1>
        <p className="text-gray-500 mb-6">あなたの位置情報の共有が停止されました。</p>
        <button
          onClick={() => router.push("/")}
          className="bg-orange-400 hover:bg-orange-500 text-white font-bold py-3 px-8 rounded-2xl transition-colors"
        >
          トップに戻る
        </button>
      </div>
    );
  }

  if (phase === "consent") {
    const activeGuests = participants.filter(
      (p) => p.role === "guest" && p.active
    ).length;
    const limit = session?.plan === "paid" ? 99 : FREE_PLAN_GUEST_LIMIT;
    const isFull = activeGuests >= limit && session?.plan === "free";

    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-6">
        <div className="max-w-sm w-full text-center">
          <div className="text-6xl mb-4">📍</div>
          <h1 className="text-2xl font-bold text-gray-800 mb-2">ちょいまち</h1>
          <p className="text-gray-500 mb-6">
            待ち合わせセッションへの招待です。<br />
            承諾すると位置情報の共有が始まります。
          </p>

          {/* Nickname input */}
          <div className="mb-4 text-left">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              ニックネーム
            </label>
            <input
              type="text"
              value={nickname}
              onChange={(e) => {
                setNickname(e.target.value);
                setNicknameError("");
              }}
              placeholder="例: たろう"
              maxLength={20}
              className="w-full border border-gray-200 rounded-xl px-4 py-3 text-gray-800 placeholder-gray-300 focus:outline-none focus:ring-2 focus:ring-orange-300"
            />
            {nicknameError && (
              <p className="text-red-500 text-xs mt-1">{nicknameError}</p>
            )}
          </div>

          <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4 mb-6 text-left space-y-2">
            <p className="text-sm text-blue-700 font-medium">📌 確認事項</p>
            <ul className="text-sm text-blue-600 space-y-1">
              <li>• 位置情報はこのセッション中のみ共有されます</li>
              <li>• ホストと他の参加者に位置が見えます</li>
              <li>• いつでも「共有を終了」できます</li>
            </ul>
          </div>

          {isFull ? (
            <div className="space-y-3">
              <div className="bg-red-50 text-red-500 rounded-xl p-3 text-sm">
                このセッションは満員です（{limit}人まで）
              </div>
              <button
                onClick={() => setShowUpgrade(true)}
                className="w-full bg-orange-400 hover:bg-orange-500 text-white font-bold py-4 rounded-2xl transition-colors"
              >
                アップグレードを見る
              </button>
            </div>
          ) : (
            <button
              onClick={handleConsent}
              className="w-full bg-orange-400 hover:bg-orange-500 text-white font-bold py-4 rounded-2xl transition-colors text-lg"
            >
              承諾して位置を共有する
            </button>
          )}

          <p className="mt-4 text-xs text-gray-400">
            現在の参加者: {activeGuests}人
          </p>
        </div>

        {showUpgrade && <UpgradeModal onClose={() => setShowUpgrade(false)} />}
      </div>
    );
  }

  // sharing phase
  const hostParticipant = participants.find((p) => p.role === "host");
  const myNickname = participants.find((p) => p.id === guestId)?.nickname ?? nickname;

  return (
    <div className="flex flex-col h-screen">
      <div className="bg-white border-b border-gray-100 px-4 py-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-lg font-bold text-gray-800">📍 ちょいまち</span>
          <span className="text-xs bg-blue-100 text-blue-600 px-2 py-0.5 rounded-full font-medium">
            共有中
          </span>
        </div>
        <button
          onClick={handleStopSharing}
          className="bg-gray-200 hover:bg-gray-300 text-gray-700 text-sm font-medium px-4 py-2 rounded-xl transition-colors"
        >
          共有を終了する
        </button>
      </div>

      <div className="flex-1 relative">
        <Map
          participants={participants.filter((p) => p.active)}
          selfId={guestId ?? undefined}
          hostId={hostParticipant?.id}
        />
      </div>

      <div className="bg-white border-t border-gray-100 px-4 py-3 shrink-0">
        {geoError && (
          <p className="text-xs text-red-500 mb-2 bg-red-50 rounded-lg px-3 py-2">{geoError}</p>
        )}
        <p className="text-xs text-gray-400 mb-2">{myNickname} として参加中</p>
        <div className="flex gap-2 overflow-x-auto">
          {participants.filter((p) => p.active).map((p) => (
            <div
              key={p.id}
              className="flex items-center gap-1.5 bg-gray-50 rounded-full px-3 py-1.5 shrink-0"
            >
              <div
                className={`w-2 h-2 rounded-full ${
                  p.role === "host"
                    ? "bg-orange-400"
                    : p.id === guestId
                    ? "bg-blue-400"
                    : "bg-green-400"
                }`}
              />
              <span className="text-xs text-gray-600">
                {p.role === "host"
                  ? "ホスト"
                  : p.nickname ?? (p.id === guestId ? "あなた" : "ゲスト")}
                {p.id === guestId && "（あなた）"}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
