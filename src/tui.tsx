import { Plugin } from "@opencode/plugin/tui"
import { Show } from "solid-js"
import { UsageCard } from "./ui/card"
import { UsageCommands } from "./ui/commands"
import { UsagePanel } from "./ui/panel"

export default Plugin.define({
  id: "model-usage",
  setup(context: any) {
    context.ui.slot({
      append: "sidebar.content",
      render: (props: any) => (
        <UsageCard context={context} sessionID={props?.sessionID} />
      ),
    })

    context.ui.slot({
      append: "session.panel",
      render: (panel: any) => (
        <Show when={panel?.name === "model-usage"}>
          <UsagePanel context={context} panel={panel} />
        </Show>
      ),
    })

    context.ui.slot({
      append: "app",
      render: () => <UsageCommands context={context} />,
    })
  },
})
