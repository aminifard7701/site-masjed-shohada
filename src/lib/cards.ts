import type { ReportCard } from "./queries";
import type { CardData } from "@/components/ReportCardView";
import { formatDate } from "./format";

export function toCard(r: ReportCard): CardData {
  return {
    id: r.id,
    title: r.title,
    description: r.description,
    date: formatDate(r.createdAt),
    cropMode: r.cropMode,
    category: r.category,
    slides: r.slides.map((s) => ({ id: s.id, kind: s.kind, src: s.src, video: s.video, poster: s.poster, cropMode: s.cropMode })),
  };
}
