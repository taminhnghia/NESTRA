export type RentalCategory = 'all' | 'phong-tro' | 'nha-nguyen-can' | 'can-ho' | 'o-ghep';

export type PriceRangeKey = 'all' | 'under-2' | '2-3.5' | '3.5-5' | '5-8' | 'over-8';

export type SortOption = 'newest' | 'price-asc' | 'price-desc' | 'area-desc';

export type AmenityKey =
  | 'dieu-hoa'
  | 'gac-lung'
  | 'gio-tu-do'
  | 'khong-chung-chu'
  | 'may-giat'
  | 'cho-de-xe'
  | 'thang-may'
  | 'full-noi-that'
  | 'ban-cong'
  | 'wifi';

export interface CityInfo {
  name: string;
  shortName: string;
  districts: string[];
  highlight: string;
  coverImage: string;
}

export interface VideoChapter {
  time: string;
  label: string;
  description: string;
}

export interface RentalListing {
  id: string;
  title: string;
  category: Exclude<RentalCategory, 'all'>;
  price: number; // VND per month
  deposit: number; // VND
  area: number; // m²
  city: string;
  district: string;
  ward: string;
  address: string;
  images: string[];
  verified: boolean;
  hasVideoReview: boolean;
  videoDuration?: string;
  videoChapters?: VideoChapter[];
  postedHoursAgo: number;
  postedLabel: string;
  electricityFee: string;
  waterFee: string;
  internetFee: string;
  parkingFee: string;
  maxOccupants: number;
  amenities: AmenityKey[];
  nearbyPlaces: string[];
  description: string;
  landlordName: string;
  landlordPhone: string;
  landlordRole: string;
  landlordResponseRate: string;
  isUserPosted?: boolean;
}

export interface AutoSearchAlert {
  id: string;
  city: string;
  district: string;
  category: RentalCategory;
  maxPrice: number; // millions VND
  minArea: number;
  contact: string;
  moveInDate: string;
  createdAt: string;
  active: boolean;
}

export interface ViewingAppointment {
  id: string;
  listingId: string;
  listingTitle: string;
  visitorName: string;
  visitorPhone: string;
  date: string;
  timeSlot: string;
  note: string;
  createdAt: string;
}

export interface RentalGuideArticle {
  id: string;
  title: string;
  category: string;
  readTime: string;
  publishedDate: string;
  excerpt: string;
  paragraphs: string[];
  checklist: string[];
}
