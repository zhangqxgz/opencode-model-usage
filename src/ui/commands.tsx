import { openUsagePanel } from "../actions"

// Registered from an `app` slot component so keymap.layer() runs inside the
// TUI component tree (same pattern as opencode-session-tree).
export function UsageCommands(props: { context: any }) {
  const context = props.context
  try {
    context.keymap.layer(() => ({
      mode: "global",
      priority: 10,
      commands: [
        {
          id: "model-usage.open",
          title: "模型用量",
          group: "模型用量",
          bind: "ctrl+alt+u",
          palette: true,
          slash: { name: "model-usage" },
          run: () => openUsagePanel(context),
        },
      ],
      bindings: ["model-usage.open"],
    }))
  } catch (error) {
    console.error("[model-usage] register command failed", error)
  }
  return null
}
