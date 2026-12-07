import axios from "axios";
import { BASE_URL } from "../utils/constant/constant-api";

export const api = axios.create({
    baseURL: BASE_URL+"/api/v1",
    headers: {
        "Content-Type": "application/json",
    },
    timeout: 10000,
    withCredentials:true,
});

export interface ApiErrorResponse {
  response?: {
    data?: {
      message?: string;
    };
    status?:number,
  };
}

export function getErrorMessage(error: unknown, fallback: string) {
  const err = error as ApiErrorResponse;
  return err.response?.data?.message || fallback;
}