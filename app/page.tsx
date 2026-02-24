"use client";

import { useReducer } from "react";
import { Button } from "@/components/ui/button";
import { GenerationStatus } from "@/components/generation-status";
import { ModelResult } from "@/components/model-result";
import { PromptForm } from "@/components/prompt-form";
import { RenderPreview } from "@/components/render-preview";
import { generateModelAction } from "@/app/actions/generate-model";
import { generateRenderAction } from "@/app/actions/generate-render";
import type { GeneratorAction, GeneratorState } from "@/types/generator";
import Link from "next/link";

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
    case "RESET":
      return { ...initialState };
    default:
      return state;
  }
}

export default function Page() {
  const [state, dispatch] = useReducer(reducer, initialState);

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

  async function handleGenerateModel() {
    dispatch({ type: "START_MODEL" });
    try {
      const { url } = await generateModelAction(state.renderDataUri!);
      dispatch({ type: "MODEL_SUCCESS", payload: { url } });
    } catch (err) {
      dispatch({ type: "MODEL_FAILURE", payload: { message: String(err) } });
    }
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

  const reviewTitle = state.inputMode === "image" ? "Review Image" : "Review Render";

  return (
    <main className="flex justify-center items-center p-6 min-h-screen">
      {(state.phase === "idle" || state.phase === "rendering") && <PromptForm prompt={state.prompt} feedbackText={state.feedbackText} showFeedback={state.showFeedback} isLoading={state.phase === "rendering"} inputMode={state.inputMode} onPromptChange={(prompt) => dispatch({ type: "SET_PROMPT", payload: { prompt } })} onFeedbackChange={(feedbackText) => dispatch({ type: "SET_FEEDBACK", payload: { feedbackText } })} onSubmit={handleGenerateRender} onInputModeChange={(inputMode) => dispatch({ type: "SET_INPUT_MODE", payload: { inputMode } })} onImageUpload={handleImageUpload} />}

      {state.phase === "review" && state.renderDataUri && <RenderPreview renderDataUri={state.renderDataUri} title={reviewTitle} onAccept={handleAcceptRender} onDeny={handleDenyRender} onDownload={handleDownloadRender} />}

      {state.phase === "modeling" && <GenerationStatus message="Generating 3D model…" />}

      {state.phase === "complete" && state.modelUrl && state.renderDataUri && <ModelResult modelUrl={state.modelUrl} renderDataUri={state.renderDataUri} onReset={() => dispatch({ type: "RESET" })} />}

      {state.phase === "error" && (
        <div className="flex flex-col items-center gap-4 bg-destructive/5 mx-auto p-6 border border-destructive/30 rounded-lg w-full max-w-lg">
          <p className="font-medium text-destructive text-sm">Something went wrong</p>
          <p className="text-muted-foreground text-xs text-center">{state.errorMessage}</p>
          <div className="flex gap-2">
            {state.renderDataUri && (
              <Button variant="outline" onClick={() => dispatch({ type: "RETURN_TO_REVIEW" })}>
                Back to review
              </Button>
            )}
            <Button variant="outline" onClick={() => dispatch({ type: "RESET" })}>
              Start over
            </Button>
          </div>
        </div>
      )}
      <p className="bottom-4 fixed text-muted-foreground text-xs">
        Created by <Link href={"https://peterkoukal.com"}>Petr Koukal</Link>
      </p>
    </main>
  );
}
