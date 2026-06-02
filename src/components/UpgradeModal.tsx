"use client";

interface UpgradeModalProps {
  onClose: () => void;
}

export default function UpgradeModal({ onClose }: UpgradeModalProps) {
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-xl">
        <div className="text-center mb-6">
          <div className="text-4xl mb-3">🚀</div>
          <h2 className="text-xl font-bold text-gray-800 mb-2">
            有料プランにアップグレード
          </h2>
          <p className="text-gray-500 text-sm">
            無料プランではゲストは2人まで。<br />
            有料プランなら何人でも招待できます！
          </p>
        </div>

        <div className="bg-orange-50 rounded-xl p-4 mb-6">
          <div className="flex items-center justify-between mb-2">
            <span className="font-bold text-gray-700">有料プラン</span>
            <span className="text-orange-500 font-bold">¥500 / 月</span>
          </div>
          <ul className="text-sm text-gray-600 space-y-1">
            <li>✅ ゲスト無制限</li>
            <li>✅ セッション履歴 30日間保存</li>
            <li>✅ 優先サポート</li>
          </ul>
        </div>

        <button
          onClick={onClose}
          className="w-full bg-orange-400 hover:bg-orange-500 text-white font-bold py-3 rounded-xl transition-colors mb-3"
        >
          アップグレードする（準備中）
        </button>
        <button
          onClick={onClose}
          className="w-full text-gray-400 text-sm py-2 hover:text-gray-600 transition-colors"
        >
          キャンセル
        </button>
      </div>
    </div>
  );
}
