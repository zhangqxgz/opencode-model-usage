// Model / vendor display aliases.
//
// The sidebar is only ~40 columns wide, so the formula is:
//   <vendor> <short-version>
// e.g. "ds 4.1f", "kimi 2.8", "kimi 3.1ph", "glm 4.6", "gpt 5.2".
//
// Keep the short part <= 10 chars so the whole alias fits the 14-column
// model column. Add new models here when they appear; unknown models fall
// back to a generated abbreviation.

export const MODEL_SHORT: Record<string, string> = {
  // DeepSeek
  "deepseek-flash": "4.1f",
  "deepseek-v4-pro": "4p",
  "deepseek-v4-flash": "4f",
  "deepseek-v4-flash-vision-exp": "4fv",
  "deepseek-v4.1-flash-free": "4.1f",

  // Kimi
  "kimi-for-coding": "2.8",
  "kimi-for-coding-highspeed": "2.8h",
  "k3": "3",
  "k3-256k": "3-256",
  "k3.1-pro": "3.1p",
  "k3.1-pro-highspeed": "3.1ph",

  // OpenCode free models
  "big-pickle": "pickle",
  "beam-free": "beam",
  "flint-40b-free": "flint",
  "hy4-flash-free": "hy4",
  "iceman-free": "ice",
  "mimo-v2.6-flash-free": "mimo2.6",
  "nemotron-3.5-lightning-free": "nem3.5L",
  "nemotron-3.5-super-vl-free": "nem3.5S",
  "seaglass-alpha-free": "sea",
  "tidepool-alpha-free": "tide",
  "ling-3.0-flash-fin-free": "ling3",
}

// Fallback full names used when the live model catalog is unavailable or
// when a historical model has been removed from the catalog.
export const MODEL_FULL: Record<string, string> = {
  "deepseek-flash": "DeepSeek V4.1 Flash 1017",
  "deepseek-v4-pro": "DeepSeek V4 Pro",
  "deepseek-v4-flash": "DeepSeek V4 Flash",
  "deepseek-v4-flash-vision-exp": "DeepSeek V4 Flash Vision Exp",
  "deepseek-v4.1-flash-free": "DeepSeek V4.1 Flash Free",
  "kimi-for-coding": "Kimi K2.8 Preview",
  "kimi-for-coding-highspeed": "Kimi For Coding HighSpeed",
  "k3": "Kimi K3",
  "k3-256k": "Kimi K3-256K",
  "k3.1-pro": "Kimi K3.1 Pro",
  "k3.1-pro-highspeed": "Kimi K3.1 Pro Highspeed",
  "big-pickle": "Big Pickle",
  "beam-free": "Beam Free",
  "flint-40b-free": "Flint 40B Free",
  "hy4-flash-free": "Hy4 flash Free",
  "iceman-free": "Iceman Free",
  "mimo-v2.6-flash-free": "MiMo-V2.6-Flash Free",
  "nemotron-3.5-lightning-free": "Nemotron 3.5 Lightning Free",
  "nemotron-3.5-super-vl-free": "Nemotron 3.5 Super VL Free",
  "seaglass-alpha-free": "Seaglass Alpha Free",
  "tidepool-alpha-free": "Tidepool Alpha Free",
  "ling-3.0-flash-fin-free": "Ling 3.0 Flash Free",
}

export const PROVIDER_VENDOR: Record<string, string> = {
  deepseek: "ds",
  "kimi-code-plan-cn": "kimi",
  "kimi-for-coding": "kimi",
  moonshot: "kimi",
  opencode: "oc",
  openai: "gpt",
  zhipu: "glm",
  zai: "glm",
  glm: "glm",
  anthropic: "claude",
  google: "gemini",
  qwen: "qwen",
  dashscope: "qwen",
  alibaba: "qwen",
  xai: "grok",
  mistral: "mistral",
  meta: "llama",
}

export const PROVIDER_LABEL: Record<string, string> = {
  deepseek: "DeepSeek",
  "kimi-code-plan-cn": "Kimi",
  "kimi-for-coding": "Kimi",
  moonshot: "Kimi",
  opencode: "OpenCode",
  openai: "OpenAI",
  zhipu: "GLM",
  zai: "GLM",
  glm: "GLM",
  anthropic: "Anthropic",
  google: "Google",
  qwen: "Qwen",
  dashscope: "Qwen",
  alibaba: "Qwen",
  xai: "xAI",
  mistral: "Mistral",
  meta: "Meta",
}

function modelFamilyVendor(modelID: string): string | undefined {
  const id = modelID.toLowerCase()
  if (/deepseek/.test(id)) return "ds"
  if (/kimi|moonshot|^k[23]($|[-.])/.test(id)) return "kimi"
  if (/glm/.test(id)) return "glm"
  if (/gpt|^o[134]($|[-.])/.test(id)) return "gpt"
  if (/claude/.test(id)) return "claude"
  if (/gemini/.test(id)) return "gemini"
  if (/qwen/.test(id)) return "qwen"
  if (/grok/.test(id)) return "grok"
  if (/mistral|mixtral/.test(id)) return "mistral"
  if (/llama/.test(id)) return "llama"
  if (/mimo/.test(id)) return "mimo"
  if (/nemotron/.test(id)) return "nem"
  if (/ling/.test(id)) return "ling"
  return undefined
}

export function vendorFor(providerID: string, modelID: string): string {
  const provider = String(providerID ?? "").toLowerCase()
  const byProvider = PROVIDER_VENDOR[provider]
  if (byProvider) return byProvider
  const byFamily = modelFamilyVendor(String(modelID ?? ""))
  if (byFamily) return byFamily
  const fallback = provider.replace(/[^a-z0-9]/g, "").slice(0, 4)
  return fallback || "?"
}

// Generated fallback: remove the vendor prefix, keep the version and the
// initials of the qualifiers. "gpt-5.2-mini" -> "5.2m", "glm-4.6" -> "4.6".
function deriveShort(modelID: string): string {
  let s = String(modelID ?? "").toLowerCase()
  s = s.replace(
    /^(deepseek|kimi|moonshot|glm|gpt|claude|gemini|qwen|grok|mistral|mixtral|llama|opencode)[-_]/,
    "",
  )
  s = s.replace(/-free$/, "")
  const parts = s.split(/[-_]/).filter(Boolean)
  const version = parts.find((p) => /\d/.test(p)) ?? ""
  const suffix = parts
    .filter((p) => p !== version && !/^(free|preview|alpha|beta|latest)$/.test(p))
    .map((p) => p[0])
    .join("")
  let out = (version + suffix).replace(/[^a-z0-9.]/g, "")
  if (!out) out = String(modelID ?? "").replace(/[^a-z0-9.]/gi, "").slice(0, 8)
  return out.slice(0, 10) || "?"
}

export function shortFor(modelID: string): string {
  return MODEL_SHORT[modelID] ?? deriveShort(modelID)
}

export function aliasFor(providerID: string, modelID: string): string {
  return `${vendorFor(providerID, modelID)} ${shortFor(modelID)}`
}

export function fullNameFor(modelID: string): string | undefined {
  return MODEL_FULL[modelID]
}

export function providerLabel(providerID: string): string {
  return PROVIDER_LABEL[providerID] ?? providerID
}

export function vendorColor(
  theme: any,
  vendor: string,
): any {
  const text = theme?.text
  const feedback = text?.feedback
  switch (vendor) {
    case "ds":
      return feedback?.info?.base ?? text?.base
    case "kimi":
      return feedback?.warning?.base ?? text?.base
    case "glm":
      return feedback?.success?.base ?? text?.base
    case "gpt":
      return text?.base
    case "oc":
      return text?.muted
    case "claude":
      return feedback?.warning?.base ?? text?.base
    case "gemini":
      return feedback?.info?.base ?? text?.base
    case "qwen":
      return feedback?.success?.base ?? text?.base
    default:
      return text?.muted
  }
}
