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
