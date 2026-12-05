import { createSignal } from "solid-js"

// Shared between the sidebar card and the detail panel. Module-level so a
// click on a model row can tell the already-open panel which model to show.
const [selectedModel, setSelectedModel] = createSignal<string | undefined>(undefined)

export { selectedModel, setSelectedModel }
