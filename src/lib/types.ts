/** 相册中展示的单张照片（已附带公开访问 URL） */
export interface PhotoItem {
  id: string;
  url: string;
  storage_path: string;
  taken_at: string | null;
  file_name: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

/** 我的游记列表中展示的一次旅行（含照片数与该次旅行的游记） */
export interface TripItem {
  id: string;
  title: string | null;
  start_date: string | null;
  end_date: string | null;
  photo_count: number;
  entry: { id: string; title: string | null } | null;
}
