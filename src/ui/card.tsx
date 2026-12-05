import {
  For,
  Show,
  createMemo,
  createResource,
  createSignal,
  onCleanup,
} from "solid-js"
import { openUsagePanel } from "../actions"
import { aliasFor, vendorColor, vendorFor } from "../aliases"
import { fmtCost, fmtTokens, fmtTokensCell } from "../format"
import type { Period } from "../time"
import {
  loadSnapshot,
  sidebarRows,
  type Bucket,
  type ModelUsage,
} from "../usage"

const NAME_W = 14
const NUM_W = 7

function NumCell(props: { value: string; fg?: any; bold?: boolean }) {
  return (
    <box width={NUM_W} flexShrink={0} justifyContent="flex-end">
      <text fg={props.fg} selectable={false}>
        {props.bold ? <b>{props.value}</b> : props.value}
      </text>
    </box>
  )
}

function HeaderRow(props: { muted: any }) {
  return (
    <box flexDirection="row" width="100%" gap={1} height={1}>
      <box width={NAME_W} flexShrink={0}>
        <text fg={props.muted} selectable={false}>
          tokens
        </text>
      </box>
      <NumCell value="今" fg={props.muted} />
      <NumCell value="周" fg={props.muted} />
      <NumCell value="月" fg={props.muted} />
    </box>
  )
}

function ModelRow(props: {
  context: any
  model: ModelUsage
  alias: string
  color: any
  base: any
  muted: any
  highlight: any
  hovered: boolean
  onHover: (value: boolean) => void
  other?: boolean
}) {
  const bucket = props.model.buckets
  return (
    <box
      flexDirection="row"
      width="100%"
      gap={1}
      height={1}
      backgroundColor={props.hovered ? props.highlight : undefined}
      onMouseOver={() => props.onHover(true)}
      onMouseOut={() => props.onHover(false)}
      onMouseUp={(event: any) => {
        event?.stopPropagation?.()
        openUsagePanel(
          props.context,
          props.other ? undefined : props.model.key,
          { toggle: false },
        )
      }}
    >
      <box width={NAME_W} flexShrink={0}>
        <text fg={props.color} wrapMode="none" truncate selectable={false}>
          {`● ${props.alias}`}
        </text>
      </box>
      <NumCell
        value={fmtTokensCell(bucket.day.tokens)}
        fg={bucket.day.tokens ? props.base : props.muted}
      />
      <NumCell
        value={fmtTokensCell(bucket.week.tokens)}
        fg={bucket.week.tokens ? props.base : props.muted}
      />
      <NumCell
        value={fmtTokensCell(bucket.month.tokens)}
        fg={bucket.month.tokens ? props.base : props.muted}
      />
    </box>
  )
}

function TotalRow(props: {
  totals: Record<Period, Bucket>
  base: any
}) {
  return (
    <box flexDirection="row" width="100%" gap={1} height={1}>
      <box width={NAME_W} flexShrink={0}>
        <text fg={props.base} selectable={false}>
          <b>合计</b>
        </text>
      </box>
      <NumCell bold value={fmtTokens(props.totals.day.tokens)} fg={props.base} />
      <NumCell bold value={fmtTokens(props.totals.week.tokens)} fg={props.base} />
      <NumCell bold value={fmtTokens(props.totals.month.tokens)} fg={props.base} />
    </box>
  )
}

function CostRow(props: {
  totals: Record<Period, Bucket>
  muted: any
}) {
  return (
    <box flexDirection="row" width="100%" gap={1} height={1}>
      <box width={NAME_W} flexShrink={0}>
        <text fg={props.muted} selectable={false}>
          费用
        </text>
      </box>
      <NumCell value={fmtCost(props.totals.day.cost)} fg={props.muted} />
      <NumCell value={fmtCost(props.totals.week.cost)} fg={props.muted} />
      <NumCell value={fmtCost(props.totals.month.cost)} fg={props.muted} />
    </box>
  )
}

export function UsageCard(props: { context: any; sessionID?: string }) {
  const theme = props.context.theme
  const base = theme?.text?.base
  const muted = theme?.text?.muted
  const errorColor = theme?.text?.feedback?.error?.base
  const highlight = theme?.background?.raised?.high

  const [snapshot, { refetch }] = createResource(() =>
    loadSnapshot({ all: false, force: true }),
  )
  const [hovered, setHovered] = createSignal<string | null>(null)
  const [titleHover, setTitleHover] = createSignal(false)

  const timer = setInterval(() => {
    void refetch()
  }, 30_000)
  onCleanup(() => clearInterval(timer))

  let debounce: ReturnType<typeof setTimeout> | undefined
  const scheduleRefresh = () => {
    if (debounce) clearTimeout(debounce)
    debounce = setTimeout(() => {
      debounce = undefined
      void refetch()
    }, 700)
  }

  const offs: Array<() => void> = []
  try {
    const data = props.context.data
    if (data?.on) {
      offs.push(data.on("session.execution.succeeded", scheduleRefresh))
      offs.push(data.on("session.execution.failed", scheduleRefresh))
      offs.push(data.on("session.execution.interrupted", scheduleRefresh))
    }
  } catch (error) {
    console.error("[model-usage] subscribe events failed", error)
  }

  onCleanup(() => {
    if (debounce) clearTimeout(debounce)
    for (const off of offs) {
      try {
        off()
      } catch {
        // ignore
      }
    }
  })

  const rows = createMemo(() => {
    const data = snapshot()
    return data
      ? sidebarRows(data)
      : { models: [] as ModelUsage[], other: undefined as ModelUsage | undefined }
  })

  const hasData = () => {
    const data = snapshot()
    return Boolean(data && data.models.length > 0)
  }

  const error = () => snapshot.error

  return (
    <box width={38} flexDirection="column">
      <box
        flexDirection="row"
        width="100%"
        height={1}
        justifyContent="space-between"
        onMouseUp={() => openUsagePanel(props.context, undefined, { toggle: true })}
        onMouseOver={() => setTitleHover(true)}
        onMouseOut={() => setTitleHover(false)}
      >
        <box flexDirection="row" gap={1}>
          <text fg={base} selectable={false}>
            <b>模型用量</b>
          </text>
          <text fg={muted} selectable={false}>
            全局
          </text>
        </box>
        <text fg={titleHover() ? base : muted} selectable={false}>
          详情 ›
        </text>
      </box>

      <Show when={!error()} fallback={
        <text
          fg={errorColor}
          selectable={false}
          onMouseUp={() => {
            props.context.ui?.toast?.show?.({
              message: String(error()),
              variant: "error",
            })
          }}
        >
          无法读取用量 · 点击查看
        </text>
      }>
        <Show when={!snapshot.loading || snapshot()} fallback={
          <text fg={muted} selectable={false}>
            加载中…
          </text>
        }>
          <Show when={hasData()} fallback={
            <text fg={muted} selectable={false}>
              暂无用量
            </text>
          }>
            <HeaderRow muted={muted} />
            <For each={rows().models}>
              {(model) => (
                <ModelRow
                  context={props.context}
                  model={model}
                  alias={aliasFor(model.providerID, model.modelID)}
                  color={vendorColor(theme, vendorFor(model.providerID, model.modelID))}
                  base={base}
                  muted={muted}
                  highlight={highlight}
                  hovered={hovered() === model.key}
                  onHover={(value) => setHovered(value ? model.key : null)}
                />
              )}
            </For>
            <Show when={rows().other}>
              {(other) => (
                <ModelRow
                  context={props.context}
                  model={other()}
                  alias="其他"
                  color={muted}
                  base={base}
                  muted={muted}
                  highlight={highlight}
                  hovered={hovered() === "__other"}
                  onHover={(value) => setHovered(value ? "__other" : null)}
                  other
                />
              )}
            </Show>
            <Show when={snapshot()?.totals}>
              {(totals) => (
                <>
                  <TotalRow totals={totals()} base={base} />
                  <CostRow totals={totals()} muted={muted} />
                </>
              )}
            </Show>
          </Show>
        </Show>
      </Show>
    </box>
  )
}
