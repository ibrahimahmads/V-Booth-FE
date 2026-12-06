export interface FrameItem {
  id: string;
  nameTheme: string;
  overlayUrl: string;
  eventId:string;
}

export interface BatchFrameRequest{
  eventId:string;
  frames:FrameInput[];
}

export interface FrameInput{
  nameTheme:string;
  overlay:File;
}

export interface AddFrameRequest {
  eventId: string;
  nameTheme: string;
  overlay: File;
}

export interface FormFrameValue{
  frames: FrameFormItem[];
}

export interface FrameFormItem {
  nameTheme: string;
  overlay: File | null;
}