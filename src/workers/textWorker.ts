import { convertText, type ConversionOptions, type ConversionResult } from '../engine/converter';

export interface TextWorkerRequest {
  id: number;
  text: string;
  options: Partial<ConversionOptions>;
}

export interface TextWorkerResponse {
  id: number;
  result: ConversionResult;
}

self.onmessage = (event: MessageEvent<TextWorkerRequest>) => {
  const { id, text, options } = event.data;
  const result = convertText(text, options);
  const response: TextWorkerResponse = { id, result };
  self.postMessage(response);
};
