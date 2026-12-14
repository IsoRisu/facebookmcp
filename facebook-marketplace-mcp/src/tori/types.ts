export interface ToriSearchParams {
  query: string;
  location?: string;
  minPrice?: number;
  maxPrice?: number;
  sort?: string;
  category?: string;
  limit: number;
  page?: number;
}

export interface ToriListing {
  id: string;
  title: string;
  price: string;
  location: string;
  imageUrl: string;
  imageUrls: string[];
  postedDate: string;
  url: string;
  flags: string[];
  labels: string[];
}

export interface ToriListingDetail extends ToriListing {
  description: string;
  condition: string;
  category: string;
  seller: {
    name: string;
    profileUrl: string;
  };
}

export interface ToriSearchResult {
  listings: ToriListing[];
  numResults: number;
  currentPage: number;
  lastPage: number;
}

export interface ToriLocation {
  name: string;
  value: string;
  hits: number;
}