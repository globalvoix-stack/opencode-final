import { createSignal } from "solid-js"
import { useWebMode } from "@/context/webmode"
import { Button } from "@opencode-ai/ui/button"
import { Icon } from "@opencode-ai/ui/icon"

export function SandboxPreview(props: { sessionID: string }) {
  const webMode = useWebMode()
  const [refreshKey, setRefreshKey] = createSignal(0)

  const refresh = () => setRefreshKey((k) => k + 1)

  const url = () => webMode.getPreviewUrl(props.sessionID)

  return (
    <div class="flex flex-col h-full bg-background-base">
      <div class="flex items-center gap-2 px-3 py-1.5 border-b border-border-base bg-background-stronger">
        <Icon name="window-cursor" class="size-4 text-blue-500" />
        <span class="text-12-medium text-text-base truncate flex-1">Live Preview</span>
        <Button variant="ghost" size="small" onClick={refresh} class="min-w-0 p-1">
          <Icon name="arrow-right" class="size-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="small"
          onClick={() => {
            const u = url()
            if (u) window.open(u, "_blank")
          }}
          class="min-w-0 p-1"
        >
          <Icon name="square-arrow-top-right" class="size-3.5" />
        </Button>
      </div>
      <div class="flex-1 min-h-0">
        {url() ? (
          <iframe
            src={`${url()}?r=${refreshKey()}`}
            class="w-full h-full border-0"
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals"
            title="Sandbox Preview"
          />
        ) : (
          <div class="flex items-center justify-center h-full text-text-weak text-14-regular">
            Waiting for sandbox to start...
          </div>
        )}
      </div>
    </div>
  )
}
