import type { EventResponse } from "./event.types";

export interface FrameItem {
  id: string;
  nameTheme: string;
  overlayUrl: string;
  event:EventResponse;
}

export interface BatchFrameRequest{
  eventId:string;
  frames:FrameInput[];
}

interface FrameInput{
  nameTheme:string;
  overlay:File;
}

export interface FormFrameValue{
  frames: FrameFormItem[];
}

export interface FrameFormItem {
  nameTheme: string;
  overlay: File | null;
}