import type { AddFrameRequest, BatchFrameRequest, FrameFormItem, FrameItem } from "../../types/frame.types";
import { api } from "../api";

const multipart = { 'Content-Type': 'multipart/form-data' };

export async function getAllFrames(): Promise<FrameItem[]> {
  const res = await api.get<FrameItem[]>("/frames");
  return res.data;
}

export async function getAllFramesByEventId(id:string): Promise<FrameItem[]> {
  const res = await api.get<FrameItem[]>(`/frames/event/${id}`);
  return res.data;
}

export async function getFramesById(id:string): Promise<FrameItem> {
  const res = await api.get<FrameItem>(`/frames/${id}`);
  return res.data;
}

export async function updateFrame(id: string, payload: FrameFormItem): Promise<FrameItem> {
  const formData = new FormData();
  formData.append('nameTheme', payload.nameTheme);
  if (payload.overlay) formData.append('overlay', payload.overlay);
  const res = await api.put<FrameItem>(`/frames/${id}`, formData, {
    headers: multipart,
    timeout: 60000,
  });
  return res.data;
}

export async function addFrame(payload: AddFrameRequest): Promise<FrameItem> {
  const formData = new FormData();
  formData.append('eventId', payload.eventId);
  formData.append('nameTheme', payload.nameTheme);
  formData.append('overlay', payload.overlay);
  const res = await api.post<FrameItem>('/frames', formData, {
    headers: multipart,
    timeout: 60000,
  });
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
    headers: multipart,
    timeout: 60000,
  });
  return res.data;
}

export async function deleteFrame(id:string):Promise<void>{
  await api.delete<void>(`/frames/${id}`);
}