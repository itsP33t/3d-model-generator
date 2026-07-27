"use client";

import { useState } from "react";
import { Copy, RefreshCw } from "lucide-react";
import {
  setShareEnabledAction, setSharePasswordAction, regenerateShareTokenAction,
} from "@/app/actions/share";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type ShareData = { token: string; enabled: boolean; hasPassword: boolean } | null;

function SharePanel({ projectId, share }: { projectId: string; share: ShareData }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [copied, setCopied] = useState<"plain" | "key" | null>(null);

  const enabled = share?.enabled ?? false;
  const shareUrl = share ? `${typeof window !== "undefined" ? window.location.origin : ""}/s/${share.token}` : null;

  async function run<T extends { ok: boolean }>(fn: () => Promise<T>): Promise<T> {
    setPending(true);
    setError(null);
    const result = await fn();
    setPending(false);
    if (!result.ok && "message" in result) setError((result as { message: string }).message);
    return result;
  }

  async function copy(url: string, kind: "plain" | "key") {
    await navigator.clipboard.writeText(url);
    setCopied(kind);
    setTimeout(() => setCopied(null), 2000);
  }

  return (
    <div className="flex flex-col gap-4 rounded-lg border border-line bg-ink-1 p-5 shadow-card">
      <div className="flex items-center gap-3">
        <p className="font-mono text-label text-paper-3 uppercase">Sharing</p>
        <Button
          size="sm"
          variant={enabled ? "outline" : "default"}
          className="ml-auto"
          disabled={pending}
          onClick={() => run(() => setShareEnabledAction(projectId, !enabled))}
        >
          {enabled ? "Disable link" : "Enable sharing"}
        </Button>
      </div>

      {enabled && share && shareUrl && (
        <>
          <div className="flex items-center gap-2 rounded-lg border border-line bg-ink-2 p-2 pl-3">
            <code className="min-w-0 flex-1 truncate font-mono text-body-sm text-paper-1">{shareUrl}</code>
            <Button size="sm" variant="ghost" onClick={() => copy(shareUrl, "plain")}>
              <Copy />
              {copied === "plain" ? "Copied" : "Copy"}
            </Button>
          </div>

          <div className="flex flex-col gap-2 border-t border-line-subtle pt-4">
            <Label htmlFor="share-password">
              {share.hasPassword ? "Password is set — enter a new one to replace it" : "Password (optional)"}
            </Label>
            <div className="flex gap-2">
              <Input
                id="share-password"
                type="text"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={share.hasPassword ? "New password" : "Leave empty for a public link"}
              />
              <Button
                size="default"
                variant="outline"
                disabled={pending || password.length === 0}
                onClick={async () => {
                  const result = await run(() => setSharePasswordAction(projectId, password));
                  if (result.ok) setCopied(null);
                }}
              >
                Set
              </Button>
              {share.hasPassword && (
                <Button
                  size="default"
                  variant="ghost"
                  disabled={pending}
                  onClick={() => { setPassword(""); void run(() => setSharePasswordAction(projectId, null)); }}
                >
                  Remove
                </Button>
              )}
            </div>
            {share.hasPassword && password.length > 0 && (
              <Button
                size="sm"
                variant="outline"
                className="self-start"
                onClick={() => copy(`${shareUrl}?key=${encodeURIComponent(password)}`, "key")}
              >
                <Copy />
                {copied === "key" ? "Copied" : "Copy link with password prefilled"}
              </Button>
            )}
            {share.hasPassword && password.length === 0 && (
              <p className="text-body-sm text-paper-2">
                To copy a prefilled link, type the password above (it is never stored in plain text).
              </p>
            )}
          </div>

          <div className="flex items-center gap-3 border-t border-line-subtle pt-4">
            <p className="text-body-sm text-paper-2">New link kills every previously shared URL.</p>
            <Button
              size="sm"
              variant="ghost"
              className="ml-auto"
              disabled={pending}
              onClick={() => run(() => regenerateShareTokenAction(projectId))}
            >
              <RefreshCw />
              Regenerate link
            </Button>
          </div>
        </>
      )}

      {error && <p className="text-body-sm text-destructive">{error}</p>}
    </div>
  );
}

export { SharePanel };
