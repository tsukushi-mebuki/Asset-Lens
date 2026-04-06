'use client';

import { useState, ChangeEvent } from 'react';

interface DeviceData {
  deviceName: string;
  osVersion: string;
  modelName: string;
  modelNumber: string;
  serialNumber: string;
  warranty: string;
  storage: string;
  wifiAddress: string;
  bluetooth: string;
}

export default function AssetLensHome() {
  const [loading, setLoading] = useState<boolean>(false);
  const [result, setResult] = useState<DeviceData | null>(null);
  const [error, setError] = useState<string>('');

  // 画像をBase64文字列に変換する処理
  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        const base64String = reader.result as string;
        // 'data:image/jpeg;base64,' の部分を除去して純粋なBase64文字列のみを抽出
        resolve(base64String.split(',')[1]);
      };
      reader.onerror = (error) => reject(error);
    });
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // 処理開始時の初期化
    setLoading(true);
    setError('');
    setResult(null);

    try {
      const base64Image = await fileToBase64(file);

      // 先ほど作成したNext.jsのAPI RouteへPOST送信
      const response = await fetch('/api/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ base64Image }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'データの抽出に失敗しました');
      }

      // 成功レスポンスのセット
      setResult(data.data);

    } catch (err: any) {
      setError(err.message || '予期せぬエラーが発生しました');
    } finally {
      // inputの値をリセットし、同じ画像を連続でアップロードできるようにする
      e.target.value = '';
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-xl shadow-lg p-8 border border-gray-100">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold text-gray-800 tracking-tight">
            AssetLens
          </h1>
          <p className="text-sm text-gray-500 mt-1">iPad備品管理・自動登録システム</p>
        </div>

        {/* ファイルアップロードUI */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            iPadの「情報」画面のスクショを選択
          </label>
          <input
            type="file"
            accept="image/jpeg, image/png"
            onChange={handleFileChange}
            disabled={loading}
            className="block w-full text-sm text-gray-500
              file:mr-4 file:py-2.5 file:px-4
              file:rounded-md file:border-0
              file:text-sm file:font-semibold
              file:bg-blue-50 file:text-blue-700
              hover:file:bg-blue-100
              disabled:opacity-50 disabled:cursor-not-allowed
              cursor-pointer transition-colors"
          />
        </div>

        {/* ステータス表示領域 */}
        <div className="min-h-[120px]">
          {loading && (
            <div className="flex flex-col items-center justify-center h-full text-blue-600 space-y-3">
              <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
              <p className="text-sm font-medium animate-pulse">AIが画像を解析中...</p>
            </div>
          )}

          {error && (
            <div className="bg-red-50 text-red-600 p-4 rounded-md text-sm border border-red-100">
              <span className="font-bold block mb-1">エラーが発生しました</span>
              {error}
            </div>
          )}

          {result && (
            <div className="bg-green-50 border border-green-200 rounded-md p-5">
              <div className="flex items-center mb-3">
                <svg className="w-5 h-5 text-green-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                </svg>
                <h3 className="text-green-800 font-bold">スプレッドシートへ登録完了</h3>
              </div>
              <ul className="text-sm text-green-700 space-y-2 bg-white p-3 rounded border border-green-100">
                <li className="flex justify-between">
                  <span className="font-semibold text-gray-600">機種名:</span> 
                  <span>{result.modelName}</span>
                </li>
                <li className="flex justify-between">
                  <span className="font-semibold text-gray-600">シリアル:</span> 
                  <span className="font-mono">{result.serialNumber}</span>
                </li>
                <li className="flex justify-between">
                  <span className="font-semibold text-gray-600">容量:</span> 
                  <span>{result.storage}</span>
                </li>
              </ul>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}