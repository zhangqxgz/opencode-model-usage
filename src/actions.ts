import { setSelectedModel } from "./state"

export const PANEL_NAME = "model-usage"

export function openUsagePanel(
  context: any,
  model?: string,
  options: { toggle?: boolean } = {},
): void {
  const toggle = options.toggle ?? true
  try {
    setSelectedModel(model)

    const panel = context?.ui?.panel
    if (!panel?.open) {
      context?.ui?.toast?.show?.({
        message: "当前 OpenCode 版本不支持面板，请使用命令 /model-usage",
        variant: "warning",
      })
      return
    }

    const current = panel.current?.()
    if (current?.name === PANEL_NAME) {
      // Header click / command toggles; a row click only updates the
      // selection and keeps the already-open panel visible.
      if (toggle) {
        panel.close()
        return
      }
      panel.open(PANEL_NAME, { presentation: "panel" })
      return
    }

    const opened = panel.open(PANEL_NAME, { presentation: "panel" })
    if (opened === false) {
      context?.ui?.toast?.show?.({
        message: "请在会话中打开模型用量",
        variant: "warning",
      })
    }
  } catch (error) {
    console.error("[model-usage] open panel failed", error)
    context?.ui?.toast?.show?.({
      message: `打开模型用量失败：${error instanceof Error ? error.message : String(error)}`,
      variant: "error",
    })
  }
}
