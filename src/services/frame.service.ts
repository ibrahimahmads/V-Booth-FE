import type { BatchFrameRequest, FrameItem } from "../types/frame.types";
import { api } from "./api";

export async function getAllFrames(): Promise<FrameItem[]> {
  const res = await api.get<FrameItem[]>("/frames");
  return res.data;
}

export async function saveBatchFrame(payload:BatchFrameRequest): Promise<FrameItem[]>{
  const formData = new FormData();
  formData.append("eventId", payload.eventId);
  payload.frames.forEach((frame, i) => {
    formData.append(`frames[${i}].nameTheme`, frame.nameTheme);
    formData.append(`frames[${i}].overlay`, frame.overlay);
  });
  const res = await api.post<FrameItem[]>("/frames/batch",formData, {
    headers: { "Content-Type": "multipart/form-data" },
    timeout: 60000,
  });
  return res.data;
}

export async function deleteFrame(id:string):Promise<void>{
  await api.delete<void>(`/frames/${id}`);
}