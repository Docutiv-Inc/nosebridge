/** Lifecycle of speech recognition. Transcriptions arrive while it's `started`. */
export type SpeechState = 'starting' | 'started' | 'stopping' | 'stopped';

/** Recognized speech, as it's being said (`isFinal: false`) and once the phrase ends. */
export interface TranscriptionResult {
  /** The text so far. A partial result is replaced by the next one. */
  text: string;
  /** Whether this is the last result for the phrase. */
  isFinal: boolean;
  /** 0–1, or -1 when the glasses don't say. */
  confidence: number;
}

export type SpeechErrorCode =
  | 'DEVICE_DISCONNECTED'
  | 'INVALID_STATE'
  | 'SPEECH_UNAVAILABLE'
  | 'ALREADY_LISTENING'
  | 'SPEECH_START_FAILED'
  | 'INTERNAL_ERROR';
