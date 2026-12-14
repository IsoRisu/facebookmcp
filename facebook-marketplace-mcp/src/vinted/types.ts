export interface VintedSearchParams {
  query: string;
  minPrice?: number;
  maxPrice?: number;
  order?: string;
  limit: number;
  page?: number;
}

export interface VintedListing {
  id: string;
  title: string;
  price: string;
  brand: string;
  condition: string;
  imageUrl: string;
  url: string;
}

export interface VintedListingDetail extends VintedListing {
  description: string;
  postedDate: string;
  seller: {
    name: string;
    profileUrl: string;
  };
}

export interface VintedSearchResult {
  listings: VintedListing[];
  totalOnPage: number;
}