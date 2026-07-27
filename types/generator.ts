export type GeneratorPhase = "idle" | "rendering" | "review" | "modeling" | "complete" | "error";

export type InputMode = "prompt" | "image";

export interface GeneratorState {
  phase: GeneratorPhase;
  inputMode: InputMode;
  prompt: string;
  feedbackText: string;
  showFeedback: boolean;
  renderBase64: string | null;
  renderMimeType: string | null;
  renderDataUri: string | null;
  modelUrl: string | null;
  errorMessage: string | null;
  /**
   * A successful save navigates straight to the project, so there is no
   * "saved" resting state — `complete` is now reached only when saving failed
   * and the finished model would otherwise be lost.
   */
  saveState: "idle" | "saving" | "save_error";
}

export type GeneratorAction = { type: "SET_PROMPT"; payload: { prompt: string } } | { type: "SET_FEEDBACK"; payload: { feedbackText: string } } | { type: "SET_INPUT_MODE"; payload: { inputMode: InputMode } } | { type: "START_RENDER" } | { type: "RENDER_SUCCESS"; payload: { base64: string; mimeType: string } } | { type: "RENDER_FAILURE"; payload: { message: string } } | { type: "ACCEPT_RENDER" } | { type: "DENY_RENDER" } | { type: "START_MODEL" } | { type: "MODEL_SUCCESS"; payload: { url: string } } | { type: "MODEL_FAILURE"; payload: { message: string } } | { type: "RETURN_TO_REVIEW" } | { type: "RESET" } | { type: "SAVE_START" } | { type: "SAVE_FAILURE" };
