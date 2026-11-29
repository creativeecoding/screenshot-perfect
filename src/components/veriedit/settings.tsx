import { useEffect, useState } from "react";
import { KeyRound, ShieldCheck, Eye, EyeOff, Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogHeader,
  DialogFooter,
} from "@/components/ui/dialog";
export type ApiSettings = { provider: "gemini" | "openai"; key: string };
export function Settings({
  open,
  onOpenChange,
  settings,
  onSave,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  settings: ApiSettings;
  onSave: (s: ApiSettings) => void;
}) {
  const [provider, setProvider] = useState<ApiSettings["provider"]>(settings.provider);
  const [key, setKey] = useState(settings.key);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (open) {
      setProvider(settings.provider);
      setKey(settings.key);
      setVisible(false);
    }
  }, [open, settings]);
  function save() {
    if (key.trim().length < 10) {
      toast.error("Enter a valid provider API key.");
      return;
    }
    onSave({ provider, key: key.trim() });
    onOpenChange(false);
    setVisible(false);
    toast.success("API settings applied for this session");
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="size-5 text-primary" />
            API Settings
          </DialogTitle>
          <DialogDescription>Connect your vision provider for live image audits.</DialogDescription>
        </DialogHeader>
        <div>
          <label className="settings-label" htmlFor="api-provider">
            Vision provider
          </label>
          <select
            id="api-provider"
            className="settings-select"
            value={provider}
            onChange={(e) => {
              setProvider(e.target.value === "openai" ? "openai" : "gemini");
              setKey("");
            }}
          >
            <option value="gemini">Google Gemini</option>
            <option value="openai">OpenAI</option>
          </select>
          <label className="settings-label" htmlFor="api-model">
            Model
          </label>
          <input
            id="api-model"
            className="settings-input font-mono text-xs text-muted-foreground"
            readOnly
            value={provider === "gemini" ? "gemini-2.5-flash" : "gpt-4o"}
          />
          <label className="settings-label" htmlFor="api-key">
            {provider === "gemini" ? "Gemini" : "OpenAI"} API key
          </label>
          <div className="relative">
            <input
              id="api-key"
              type={visible ? "text" : "password"}
              autoComplete="off"
              className="settings-input pr-12 font-mono text-xs"
              placeholder={provider === "gemini" ? "AIza…" : "sk-…"}
              value={key}
              onChange={(e) => setKey(e.target.value)}
            />
            <Button
              variant="ghost"
              size="icon"
              className="absolute right-1 top-1"
              aria-label={visible ? "Hide API key" : "Show API key"}
              onClick={() => setVisible(!visible)}
            >
              {visible ? <EyeOff /> : <Eye />}
            </Button>
          </div>
          <p className="settings-info">
            <ShieldCheck />
            <span>
              Your key is held only for this session and used securely by your provider. It is never
              saved in browser storage or included in exported reports.
            </span>
          </p>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => {
              onSave({ provider: settings.provider, key: "" });
              setKey("");
              onOpenChange(false);
              toast.success("API key removed");
            }}
          >
            Clear key
          </Button>
          <Button variant="audit" onClick={save}>
            <Check />
            Apply settings
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
