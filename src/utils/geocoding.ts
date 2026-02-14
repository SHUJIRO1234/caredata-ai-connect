// Google Maps / OpenStreetMap Nominatim APIを使用したジオコーディング

interface GeocodingResult {
  latitude: number;
  longitude: number;
  displayName: string;
}

// Google Maps API Key (一時的に直接指定 - テスト用)
// TODO: 動作確認後、環境変数に戻す
const GOOGLE_MAPS_API_KEY = 'AIzaSyBXB5mPNkPUzW7WNWD_1x9E8WT2kIWh3xM';

// デバッグ: APIキーの状態を確認
console.log('🔍 [DEBUG] APIキーの状態:',
  GOOGLE_MAPS_API_KEY ? `設定済み (先頭: ${GOOGLE_MAPS_API_KEY.substring(0, 10)}...)` : '未設定');

/**
 * Google Maps Geocoding APIを使用してジオコーディング
 */
async function geocodeWithGoogleMaps(address: string): Promise<GeocodingResult | null> {
  if (!GOOGLE_MAPS_API_KEY || (GOOGLE_MAPS_API_KEY as string) === 'your_api_key_here') {
    console.warn('⚠️ Google Maps APIキーが設定されていません。Nominatimを使用します。');
    return null;
  }

  try {
    const url = `https://maps.googleapis.com/maps/api/geocode/json?` +
      `address=${encodeURIComponent(address)}&` +
      `region=jp&` +
      `language=ja&` +
      `key=${GOOGLE_MAPS_API_KEY}`;

    console.log('🗺️ Google Maps APIで検索:', address);

    const response = await fetch(url);

    if (!response.ok) {
      console.error('Google Maps APIエラー:', response.status, response.statusText);
      return null;
    }

    const data = await response.json();

    if (data.status === 'OK' && data.results && data.results.length > 0) {
      const result = data.results[0];
      const location = result.geometry.location;

      const geocodingResult = {
        latitude: location.lat,
        longitude: location.lng,
        displayName: result.formatted_address
      };

      console.log('✅ Google Maps API 取得成功:', geocodingResult);
      return geocodingResult;
    } else {
      console.warn('Google Maps API: 結果なし', data.status);
      return null;
    }
  } catch (error) {
    console.error('Google Maps APIエラー:', error);
    return null;
  }
}

/**
 * 住所を段階的に省略したバリエーションを生成
 * 例: "東京都荒川区荒川4-9-11" -> ["東京都荒川区荒川4-9-11", "東京都荒川区荒川4丁目", "東京都荒川区荒川", "東京都荒川区"]
 */
function generateAddressVariations(address: string): string[] {
  let baseAddress = address;

  // 都道府県がない場合、東京都を補完
  if (!/(東京都|北海道|.+?[都道府県])/.test(address)) {
    // 区から始まる場合は東京都を追加
    if (/^[^都道府県]*?[区]/.test(address)) {
      baseAddress = '東京都' + address;
      console.log(`⚠️ 都道府県が省略されているため「東京都」を補完: ${baseAddress}`);
    }
  }

  const variations: string[] = [baseAddress];

  // 番地を除去 (4-9-11 -> 4丁目)
  let simplified = baseAddress.replace(/(\d+)[-ー−](\d+)[-ー−](\d+)/g, '$1丁目');
  if (simplified !== baseAddress && !variations.includes(simplified)) {
    variations.push(simplified);
  }

  // 丁目も除去 (東京都荒川区荒川4丁目 -> 東京都荒川区荒川)
  simplified = baseAddress.replace(/(\d+)[-ー−](\d+)[-ー−](\d+)/g, '').replace(/\d+丁目/g, '');
  if (simplified !== baseAddress && !variations.includes(simplified)) {
    variations.push(simplified);
  }

  // 町名を除去して区まで (東京都荒川区荒川 -> 東京都荒川区)
  const prefMatch = baseAddress.match(/(東京都|北海道|.+?[都道府県])/);
  const cityMatch = baseAddress.match(/(東京都|北海道|.+?[都道府県])(.+?[市区町村])/);
  if (prefMatch && cityMatch && cityMatch[0]) {
    const cityLevel = cityMatch[0];
    if (!variations.includes(cityLevel)) {
      variations.push(cityLevel);
    }
  }

  return variations;
}

/**
 * 住所から緯度・経度を取得
 * @param address 住所文字列
 * @returns 緯度・経度・表示名を含むオブジェクト、エラーの場合はnull
 */
// レートリミット用の最終リクエスト時刻
let lastRequestTime = 0;

export async function geocodeAddress(address: string): Promise<GeocodingResult | null> {
  if (!address || address.trim() === '') {
    return null;
  }

  const addressVariations = generateAddressVariations(address.trim());
  console.log('住所バリエーション:', addressVariations);

  // まずGoogle Maps APIを試す（APIキーが設定されている場合）
  if (GOOGLE_MAPS_API_KEY && (GOOGLE_MAPS_API_KEY as string) !== 'your_api_key_here') {
    console.log('🗺️ Google Maps APIを使用します');
    const googleResult = await geocodeWithGoogleMaps(address.trim());
    if (googleResult) {
      return googleResult;
    }
    console.warn('⚠️ Google Maps APIで見つからなかったため、Nominatimを使用します');
  } else {
    console.log('📍 Google Maps APIキー未設定のため、Nominatimを使用します');
  }

  // Google Mapsで見つからない場合、またはAPIキーがない場合はNominatimを使用
  // 各バリエーションを順番に試す
  for (let i = 0; i < addressVariations.length; i++) {
    const currentAddress = addressVariations[i];

    try {
      // レートリミット: 前回のリクエストから1秒以上経過していることを確認
      const now = Date.now();
      const timeSinceLastRequest = now - lastRequestTime;
      if (timeSinceLastRequest < 1000) {
        await new Promise(resolve => setTimeout(resolve, 1000 - timeSinceLastRequest));
      }
      lastRequestTime = Date.now();

      console.log(`[試行 ${i + 1}/${addressVariations.length}] ジオコーディング開始:`, currentAddress);

      // OpenStreetMap Nominatim API
      const url = `https://nominatim.openstreetmap.org/search?` +
        `q=${encodeURIComponent(currentAddress)}&` +
        `format=json&` +
        `limit=1&` +
        `countrycodes=jp&` + // 日本に限定
        `addressdetails=1`;

      const response = await fetch(url);

      if (!response.ok) {
        console.error('ジオコーディングAPIエラー:', response.status, response.statusText);
        continue; // 次のバリエーションを試す
      }

      const data = await response.json();
      console.log('ジオコーディング結果:', data);

      if (data && data.length > 0) {
        const result = data[0];
        const geocodingResult = {
          latitude: parseFloat(result.lat),
          longitude: parseFloat(result.lon),
          displayName: result.display_name
        };

        console.log(`✅ 取得成功（${i > 0 ? '省略形' : '完全一致'}）:`, geocodingResult);
        if (i > 0) {
          console.warn(`⚠️ 元の住所では見つからず、「${currentAddress}」で取得しました`);
        }
        return geocodingResult;
      } else {
        console.warn(`住所が見つかりませんでした (試行${i + 1}):`, currentAddress);
      }

    } catch (error) {
      console.error(`ジオコーディングエラー (試行${i + 1}):`, error);
      continue; // 次のバリエーションを試す
    }
  }

  // すべてのバリエーションで失敗
  console.error('❌ すべての住所バリエーションで位置情報が見つかりませんでした');
  return null;
}

/**
 * ジオコーディングのレートリミット対策
 * 連続してリクエストを送らないように、1秒待機する
 */
export function waitForGeocoding(): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, 1000));
}
