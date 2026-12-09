import { renderHomeCard } from "@/lib/card";
import { asJpeg } from "@/lib/jpeg";

export const alt = "MatchMind Predictor: ফুটবল স্কোর প্রেডিক্ট করো, ফ্রি";
export const size = { width: 1200, height: 630 };
export const contentType = "image/jpeg";

export default async function Image() {
  return asJpeg(await renderHomeCard());
}
