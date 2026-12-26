export interface ApiResponse<T> {
  data: T | null;
  message: string | null;
  success: boolean;
  statusCode: number;
}

export const ApiResponse = {
  success<T>(data: T, message: string | null = null, statusCode = 200): ApiResponse<T> {
    return { data, message, success: true, statusCode };
  },
  failure(statusCode: number, message: string): ApiResponse<null> {
    return { data: null, message, success: false, statusCode };
  },
};
