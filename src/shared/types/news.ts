export interface NewsSummaryDto {
  id: number;
  title: string;
  excerpt: string;
  coverUrl: string | null;
  status: 'draft' | 'published';
  publishedAt: string | null;
  createdAt: string;
}

export interface NewsDetailDto extends NewsSummaryDto {
  slug: string;
  content: string;
  coverPath: string | null;
}

export interface NewsInput {
  title: string;
  excerpt: string;
  content: string;
  publish: boolean;
}

export interface ImpactStats {
  completedKg: number;
  completedValue: number;
  completedCount: number;
  activeProducts: number;
  activeShops: number;
  activeTps: number;
}
