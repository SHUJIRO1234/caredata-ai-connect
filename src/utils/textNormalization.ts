/**
 * 全角文字を半角に変換（数字、英字、記号）
 */
export function normalizeToHalfWidth(text: string): string {
  return text.replace(/[Ａ-Ｚａ-ｚ０-９]/g, (char) => {
    return String.fromCharCode(char.charCodeAt(0) - 0xfee0);
  })
  .replace(/[−ー]/g, '-') // 全角ハイフンを半角に
  .replace(/　/g, ' '); // 全角スペースを半角に
}

/**
 * 電話番号を正規化（全角→半角、ハイフン統一）
 */
export function normalizePhoneNumber(phone: string): string {
  return normalizeToHalfWidth(phone)
    .replace(/[^0-9-]/g, ''); // 数字とハイフン以外を削除
}

/**
 * 住所を正規化
 */
export function normalizeAddress(address: string): string {
  return normalizeToHalfWidth(address).trim();
}
