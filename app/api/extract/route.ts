import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';

// APIキーの存在チェック（エラーの早期発見のため）
if (!process.env.GEMINI_API_KEY) {
  throw new Error("GEMINI_API_KEY is not set in environment variables.");
}
if (!process.env.GAS_WEB_APP_URL) {
  throw new Error("GAS_WEB_APP_URL is not set in environment variables.");
}

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { base64Image } = body;

    if (!base64Image) {
      return NextResponse.json({ success: false, error: "画像データがありません" }, { status: 400 });
    }

    // 1. Gemini API の初期化とプロンプト設定
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
    const prompt = `
      この画像はiPadの「情報」画面のスクリーンショットです。
      画像から以下の9つの情報を抽出し、必ず指定されたJSONフォーマットのみを出力してください。
      マークダウンのバッククォート（\`\`\`json など）は絶対に含めないでください。
      該当する情報が見つからない場合は "不明" と出力してください。

      抽出項目:
      1. 名前 (deviceName)
      2. iPadOSバージョン (osVersion)
      3. 機種名 (modelName)
      4. 機種番号 (modelNumber)
      5. シリアル番号 (serialNumber)
      6. 保証期間 (warranty) - 例: 保証期限切れ, または具体的な日付など
      7. 容量 (storage)
      8. Wi-Fiアドレス (wifiAddress)
      9. Bluetooth (bluetooth)

      出力フォーマット:
      {
        "deviceName": "抽出した値",
        "osVersion": "抽出した値",
        "modelName": "抽出した値",
        "modelNumber": "抽出した値",
        "serialNumber": "抽出した値",
        "warranty": "抽出した値",
        "storage": "抽出した値",
        "wifiAddress": "抽出した値",
        "bluetooth": "抽出した値"
      }
    `;

    // Geminiへ画像を送信して解析
    const result = await model.generateContent([
      prompt,
      {
        inlineData: {
          data: base64Image,
          mimeType: "image/jpeg"
        }
      }
    ]);
    
    const responseText = result.response.text();
    
    // JSONとしてパース（Geminiが余計な文字を返した場合に備え、エラーハンドリング）
    let extractedData;
    try {
      // 万が一マークダウンブロックが含まれていた場合の除去処理
      const cleanedText = responseText.replace(/```json\n?|```\n?/g, '').trim();
      extractedData = JSON.parse(cleanedText);
    } catch (parseError) {
      console.error("JSON Parse Error:", responseText);
      return NextResponse.json({ success: false, error: "AIの解析結果を処理できませんでした" }, { status: 500 });
    }

    // 2. 抽出したデータをGASへ送信
    const gasResponse = await fetch(process.env.GAS_WEB_APP_URL as string, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(extractedData),
    });

    if (!gasResponse.ok) {
      throw new Error("GASへのデータ転送に失敗しました");
    }

    // 成功レスポンスをフロントエンドへ返す
    return NextResponse.json({ success: true, data: extractedData });

  } catch (error: any) {
    console.error("API Route Error:", error);
    return NextResponse.json({ success: false, error: error.message || "内部サーバーエラーが発生しました" }, { status: 500 });
  }
}