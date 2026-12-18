export const MAX_QUERY_LENGTH = 80;

export interface WordsRequest {
  query: string;
}

export interface WordCategory {
  tone: string;
  words: string[];
}

export interface WordsResponse {
  note: string;
  categories: WordCategory[];
}

export interface ApiErrorResponse {
  error: string;
}
