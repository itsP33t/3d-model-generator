"use client";

import { useReducer } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { ModelPanel } from "@/components/panels/model-panel";
import { ErrorPanel } from "@/components/panels/error-panel";
import { BriefPanel } from "@/components/panels/brief-panel";
import { BuildPanel } from "@/components/panels/build-panel";
import { ReviewPanel } from "@/components/panels/review-panel";
import { generateModelAction } from "@/app/actions/generate-model";
import { generateRenderAction } from "@/app/actions/generate-render";
import { saveProjectAction } from "@/app/actions/save-project";
import type { GeneratorAction, GeneratorState } from "@/types/generator";

const initialState: GeneratorState = {
  phase: "idle",
  inputMode: "prompt",
  prompt: "",
  feedbackText: "",
  showFeedback: false,
  renderBase64: null,
  renderMimeType: null,
  renderDataUri: null,
  modelUrl: null,
  errorMessage: null,
  saveState: "idle",
};

function reducer(state: GeneratorState, action: GeneratorAction): GeneratorState {
  switch (action.type) {
    case "SET_PROMPT":
      return { ...state, prompt: action.payload.prompt };
    case "SET_FEEDBACK":
      return { ...state, feedbackText: action.payload.feedbackText };
    case "SET_INPUT_MODE":
      return { ...state, inputMode: action.payload.inputMode };
    case "START_RENDER":
      return { ...state, phase: "rendering" };
    case "RENDER_SUCCESS": {
      const { base64, mimeType } = action.payload;
      return {
        ...state,
        phase: "review",
        renderBase64: base64,
        renderMimeType: mimeType,
        renderDataUri: `data:${mimeType};base64,${base64}`,
      };
    }
    case "RENDER_FAILURE":
      return { ...state, phase: "error", errorMessage: action.payload.message };
    case "ACCEPT_RENDER":
      return { ...state, phase: "modeling" };
    case "DENY_RENDER":
      return {
        ...state,
        phase: "idle",
        feedbackText: "",
        showFeedback: state.inputMode === "prompt",
        renderBase64: null,
        renderMimeType: null,
        renderDataUri: null,
      };
    case "START_MODEL":
      return { ...state, phase: "modeling" };
    case "MODEL_SUCCESS":
      return {
        ...state,
        phase: "complete",
        modelUrl: action.payload.url,
      };
    case "MODEL_FAILURE":
      return { ...state, phase: "error", errorMessage: action.payload.message };
    case "RETURN_TO_REVIEW":
      return { ...state, phase: "review" };
    case "SAVE_START":
      return { ...state, saveState: "saving" };
    case "SAVE_FAILURE":
      return { ...state, saveState: "save_error" };
    case "RESET":
      return { ...initialState };
    default:
      return state;
  }
}

function GeneratorClient({
  initialPrompt = "",
  updateProjectId,
}: {
  initialPrompt?: string;
  updateProjectId?: string;
}) {
  const router = useRouter();
  const [state, dispatch] = useReducer(reducer, {
    ...initialState,
    prompt: initialPrompt,
    saveState: "idle",
  });

  async function handleGenerateRender() {
    dispatch({ type: "START_RENDER" });
    try {
      const effectivePrompt = state.feedbackText.trim() ? `${state.prompt}. Revision notes: ${state.feedbackText}` : state.prompt;
      const { base64, mimeType } = await generateRenderAction(effectivePrompt);
      dispatch({ type: "RENDER_SUCCESS", payload: { base64, mimeType } });
    } catch (err) {
      dispatch({ type: "RENDER_FAILURE", payload: { message: String(err) } });
    }
  }

  function handleImageUpload(base64: string, mimeType: string) {
    dispatch({ type: "RENDER_SUCCESS", payload: { base64, mimeType } });
  }

  /**
   * The build stage runs straight through to the project page — there is no
   * resting "here is your model" screen to click past. The generator stays on
   * `modeling` for the whole of generate-then-save, so the rail keeps showing
   * 03 MODEL as working until the route actually changes.
   *
   * Only a failed save falls back to `complete`, so a finished model is never
   * thrown away because a database write went wrong.
   */
  async function saveAndOpen(modelUrl: string) {
    dispatch({ type: "SAVE_START" });
    const result = await saveProjectAction({
      prompt: state.prompt,
      renderBase64: state.renderBase64!,
      renderMimeType: state.renderMimeType!,
      modelUrl,
      updateProjectId,
    });
    if (result.ok) {
      router.push(`/projects/${result.projectId}`);
      return;
    }
    dispatch({ type: "MODEL_SUCCESS", payload: { url: modelUrl } });
    dispatch({ type: "SAVE_FAILURE" });
  }

  async function handleGenerateModel() {
    dispatch({ type: "START_MODEL" });
    let url: string;
    try {
      ({ url } = await generateModelAction(state.renderDataUri!));
    } catch (err) {
      dispatch({ type: "MODEL_FAILURE", payload: { message: String(err) } });
      return;
    }
    await saveAndOpen(url);
  }

  function handleAcceptRender() {
    dispatch({ type: "ACCEPT_RENDER" });
    handleGenerateModel();
  }

  function handleDenyRender() {
    dispatch({ type: "DENY_RENDER" });
  }

  function handleDownloadRender() {
    const ext = state.renderMimeType?.split("/")[1] ?? "png";
    const a = document.createElement("a");
    a.href = state.renderDataUri!;
    a.download = `render.${ext}`;
    a.click();
  }

  return (
    <AppShell phase={state.phase} hasRender={state.renderDataUri !== null}>
      {(state.phase === "idle" || state.phase === "rendering") && <BriefPanel prompt={state.prompt} feedbackText={state.feedbackText} showFeedback={state.showFeedback} isLoading={state.phase === "rendering"} inputMode={state.inputMode} onPromptChange={(prompt) => dispatch({ type: "SET_PROMPT", payload: { prompt } })} onFeedbackChange={(feedbackText) => dispatch({ type: "SET_FEEDBACK", payload: { feedbackText } })} onSubmit={handleGenerateRender} onInputModeChange={(inputMode) => dispatch({ type: "SET_INPUT_MODE", payload: { inputMode } })} onImageUpload={handleImageUpload} />}

      {state.phase === "review" && state.renderDataUri && <ReviewPanel renderDataUri={state.renderDataUri} onAccept={handleAcceptRender} onDeny={handleDenyRender} onDownload={handleDownloadRender} />}

      {state.phase === "modeling" && <BuildPanel />}

      {state.phase === "complete" && state.modelUrl && state.renderDataUri && (
        <ModelPanel
          modelUrl={state.modelUrl}
          renderDataUri={state.renderDataUri}
          saveState={state.saveState}
          onRetrySave={() => void saveAndOpen(state.modelUrl!)}
          onReset={() => dispatch({ type: "RESET" })}
        />
      )}

      {state.phase === "error" && <ErrorPanel message={state.errorMessage} canReturnToReview={state.renderDataUri !== null} onReturnToReview={() => dispatch({ type: "RETURN_TO_REVIEW" })} onReset={() => dispatch({ type: "RESET" })} />}
    </AppShell>
  );
}

export { GeneratorClient };
