/** Tur sayfasının üstündeki galeride açılan video (Sanity → Tur Videosu). */

export type TourHeroVideo = {
  /** embed: YouTube/Vimeo oynatıcısı · file: Sanity'ye yüklenen dosya */
  kind: 'embed' | 'file'
  src: string
  poster?: string | null
  caption?: string | null
  /** Dikey video (YouTube Shorts). */
  vertical?: boolean
  /** Galerinin ilk karesinde büyük oynat düğmesi (Sanity: "Videoyu en başta göster"). */
  showFirst?: boolean
}

type TourVideoSource = {
  enabled?: boolean | null
  type?: 'youtube' | 'vimeo' | 'upload' | null
  youtubeUrl?: string | null
  vimeoUrl?: string | null
  fileUrl?: string | null
  caption?: string | null
  showFirst?: boolean | null
}

/** Video kapalıysa veya geçerli bir adresi yoksa null: düğme hiç çıkmaz. */
export function buildTourHeroVideo(
  video: TourVideoSource | null | undefined,
  posterUrl?: string | null
): TourHeroVideo | null {
  if (!video?.enabled || !video.type) return null
  const common = { caption: video.caption?.trim() || null, showFirst: Boolean(video.showFirst) }

  if (video.type === 'youtube') {
    const url = video.youtubeUrl?.trim() ?? ''
    const id = url.match(/(?:youtu\.be\/|youtube\.com\/(?:shorts\/|embed\/|live\/|watch\?(?:[^#]*&)?v=))([\w-]{6,})/)?.[1]
    if (!id) return null
    return {
      ...common,
      kind: 'embed',
      src: `https://www.youtube.com/embed/${id}?autoplay=1&rel=0&playsinline=1`,
      vertical: url.includes('/shorts/'),
    }
  }
  if (video.type === 'vimeo') {
    const id = video.vimeoUrl?.match(/vimeo\.com\/(?:video\/)?(\d+)/)?.[1]
    return id ? { ...common, kind: 'embed', src: `https://player.vimeo.com/video/${id}?autoplay=1` } : null
  }
  const file = video.fileUrl?.trim()
  return file ? { ...common, kind: 'file', src: file, poster: posterUrl ?? null } : null
}
