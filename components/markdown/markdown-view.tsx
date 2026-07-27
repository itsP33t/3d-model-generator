import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/** Raw HTML in the markdown is NOT rendered (react-markdown default) — keep it that way. */
function MarkdownView({ markdown }: { markdown: string }) {
  if (!markdown.trim()) {
    return <p className="text-body-sm text-paper-2">No notes yet.</p>;
  }
  return (
    <div className="markdown-body">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{markdown}</ReactMarkdown>
    </div>
  );
}

export { MarkdownView };
