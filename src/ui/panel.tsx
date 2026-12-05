import {
  For,
  Show,
  createMemo,
  createResource,
  createSignal,
  onCleanup,
} from "solid-js"
import {
  aliasFor,
  fullNameFor,
  providerLabel,
  vendorColor,
  vendorFor,
} from "../aliases"
import { fmtCostDetailed, fmtRequests, fmtTokens, sparkline } from "../format"
import { selectedModel, setSelectedModel } from "../state"
import { periodRange, type Period } from "../time"
import {
  emptyBucket,
  loadSnapshot,
  sortModelsByPeriod,
  type Bucket,
  type ModelUsage,
} from "../usage"

const PERIOD_LABEL: Record<Period, string> = {
  day: "今日",
  week: "本周",
  month: "本月",
  all: "全部",
}

function PeriodTab(props: {
  period: Period
  current: Period
  label: string
  accent: any
  muted: any
  onSelect: (period: Period) => void
}) {
  const active = () => props.current === props.period
  return (
    <text
      fg={active() ? props.accent : props.muted}
      selectable={false}
      onMouseUp={() => props.onSelect(props.period)}
    >
      {active() ? <b>{props.period === "day" ? "1" : props.period === "week" ? "2" : props.period === "month" ? "3" : "4"} {props.label}</b> : `${props.period === "day" ? "1" : props.period === "week" ? "2" : props.period === "month" ? "3" : "4"} ${props.label}`}
    </text>
  )
}

function CompactRow(props: {
  model: ModelUsage
  period: Period
  alias: string
  fullName: string
  color: any
  base: any
  muted: any
  highlight: any
  hovered: boolean
  onHover: (value: boolean) => void
  onSelect: () => void
  wide: boolean
}) {
  const bucket = () => props.model.buckets[props.period]
  return (
    <box
      flexDirection="row"
      width="100%"
      height={1}
      gap={1}
      backgroundColor={props.hovered ? props.highlight : undefined}
      onMouseOver={() => props.onHover(true)}
      onMouseOut={() => props.onHover(false)}
      onMouseUp={() => props.onSelect()}
    >
      <box width={14} flexShrink={0}>
        <text fg={props.color} wrapMode="none" truncate selectable={false}>
          {`● ${props.alias}`}
        </text>
      </box>
      <box width={8} flexShrink={0} justifyContent="flex-end">
        <text fg={props.base} selectable={false}>
          {fmtTokens(bucket().tokens)}
        </text>
      </box>
      <box width={11} flexShrink={0} justifyContent="flex-end">
        <text fg={props.muted} selectable={false}>
          {fmtCostDetailed(bucket().cost)}
        </text>
      </box>
      <box width={8} flexShrink={0} justifyContent="flex-end">
        <text fg={props.muted} selectable={false}>
          {fmtRequests(bucket().requests)} 次
        </text>
      </box>
      <Show when={props.wide}>
        <box flexGrow={1} minWidth={0}>
          <text fg={props.muted} wrapMode="none" truncate selectable={false}>
            {props.fullName}
          </text>
        </box>
      </Show>
    </box>
  )
}

function ActiveBlock(props: {
  model: ModelUsage
  period: Period
  days: string[]
  alias: string
  fullName: string
  color: any
  base: any
  muted: any
  accent: any
}) {
  const bucket = () => props.model.buckets[props.period]
  const daily = () => props.days.map((day) => props.model.daily[day]?.tokens ?? 0)
  return (
    <box flexDirection="column" width="100%">
      <box flexDirection="row" width="100%" gap={1} height={1}>
        <text fg={props.color} selectable={false}>
          <b>{`● ${props.alias}`}</b>
        </text>
        <box flexGrow={1} minWidth={0}>
          <text fg={props.base} wrapMode="none" truncate selectable={false}>
            {props.fullName}
          </text>
        </box>
        <text fg={props.muted} selectable={false}>
          {props.model.providers.map(providerLabel).filter((v, i, a) => a.indexOf(v) === i).join(" / ")}
        </text>
      </box>
      <text fg={props.base} selectable={false}>
        {`${PERIOD_LABEL[props.period]} `}
        <b>{fmtTokens(bucket().tokens)}</b>
        {` · 非缓存 ${fmtTokens(bucket().nonCache)} · ${fmtRequests(bucket().requests)} 次 · ${fmtCostDetailed(bucket().cost)}`}
      </text>
      <text fg={props.muted} selectable={false}>
        {`输入 ${fmtTokens(bucket().input)} · 输出 ${fmtTokens(bucket().output)} · 推理 ${fmtTokens(bucket().reasoning)} · 缓存读 ${fmtTokens(bucket().cacheRead)} · 缓存写 ${fmtTokens(bucket().cacheWrite)}`}
      </text>
      <box flexDirection="row" gap={1} height={1}>
        <text fg={props.muted} selectable={false}>
          近7日
        </text>
        <text fg={props.accent} selectable={false}>
          {sparkline(daily())}
        </text>
        <text fg={props.muted} selectable={false}>
          {`今日 ${fmtTokens(props.model.buckets.day.tokens)}`}
        </text>
      </box>
    </box>
  )
}

export function UsagePanel(props: { context: any; panel: any }) {
  const theme = props.context.theme
  const base = theme?.text?.base
  const muted = theme?.text?.muted
  const accent = theme?.text?.action?.primary?.base ?? theme?.text?.feedback?.info?.base ?? base
  const errorColor = theme?.text?.feedback?.error?.base
  const highlight = theme?.background?.raised?.high

  const [period, setPeriod] = createSignal<Period>("month")
  const [snapshot, { refetch }] = createResource(() =>
    loadSnapshot({ all: true, force: true }),
  )
  const [hovered, setHovered] = createSignal<string | null>(null)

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
    console.error("[model-usage] panel subscribe events failed", error)
  }
  const timer = setInterval(() => {
    void refetch()
  }, 60_000)

  // Panel-local keyboard mode: 1/2/3/4 and Esc only while this panel owns input.
  let popMode: (() => void) | undefined
  try {
    popMode = props.context.keymap?.mode?.push?.("model-usage")
  } catch {
    popMode = undefined
  }
  onCleanup(() => {
    if (debounce) clearTimeout(debounce)
    clearInterval(timer)
    for (const off of offs) {
      try {
        off()
      } catch {
        // ignore
      }
    }
    try {
      popMode?.()
    } catch {
      // ignore
    }
  })

  try {
    props.context.keymap.layer(() => ({
      mode: popMode ? "model-usage" : "global",
      commands: [
        {
          id: "model-usage.day",
          title: "模型用量：今日",
          bind: "1",
          run: () => setPeriod("day"),
        },
        {
          id: "model-usage.week",
          title: "模型用量：本周",
          bind: "2",
          run: () => setPeriod("week"),
        },
        {
          id: "model-usage.month",
          title: "模型用量：本月",
          bind: "3",
          run: () => setPeriod("month"),
        },
        {
          id: "model-usage.all",
          title: "模型用量：全部",
          bind: "4",
          run: () => setPeriod("all"),
        },
        {
          id: "model-usage.next",
          title: "模型用量：下一个模型",
          bind: "down,j",
          run: () => {
            const list = sorted()
            if (list.length === 0) return
            const current = active()
            const index = Math.max(0, list.findIndex((model) => model.key === current?.key))
            setSelectedModel(list[(index + 1) % list.length].key)
          },
        },
        {
          id: "model-usage.prev",
          title: "模型用量：上一个模型",
          bind: "up,k",
          run: () => {
            const list = sorted()
            if (list.length === 0) return
            const current = active()
            const index = Math.max(0, list.findIndex((model) => model.key === current?.key))
            setSelectedModel(list[(index - 1 + list.length) % list.length].key)
          },
        },
        {
          id: "model-usage.close",
          title: "关闭模型用量",
          bind: "escape",
          run: () => props.panel.close(),
        },
      ],
      bindings: [
        "model-usage.day",
        "model-usage.week",
        "model-usage.month",
        "model-usage.all",
        "model-usage.next",
        "model-usage.prev",
        "model-usage.close",
      ],
    }))
  } catch (error) {
    console.error("[model-usage] panel keymap failed", error)
  }

  const catalog = createMemo(() => {
    const map = new Map<string, string>()
    try {
      const context = props.context
      const location = context.location ?? context.data?.location?.default?.()
      const list = context.data?.location?.model?.list?.(location) ?? []
      for (const model of list) {
        if (!model?.id || !model?.name) continue
        if (model.providerID) map.set(`${model.providerID}/${model.id}`, model.name)
        map.set(model.id, model.name)
      }
    } catch {
      // catalog is optional
    }
    return map
  })

  const fullName = (model: ModelUsage) =>
    catalog().get(`${model.providerID}/${model.modelID}`) ??
    catalog().get(model.modelID) ??
    fullNameFor(model.modelID) ??
    model.modelID

  const sorted = createMemo(() => {
    const data = snapshot()
    if (!data) return [] as ModelUsage[]
    const selected = selectedModel()
    return sortModelsByPeriod(
      data.models.filter(
        (model) =>
          model.buckets[period()].tokens > 0 ||
          (selected !== undefined && model.key === selected),
      ),
      period(),
    )
  })

  const active = createMemo(() => {
    const list = sorted()
    const key = selectedModel()
    return list.find((model) => model.key === key) ?? list[0]
  })

  const others = createMemo(() => {
    const current = active()
    return sorted().filter((model) => model.key !== current?.key)
  })

  const total = () => snapshot()?.totals?.[period()] ?? emptyBucket()
  const wide = () => (props.panel?.width ?? 100) >= 70

  const select = (model: ModelUsage) => setSelectedModel(model.key)

  return (
    <box width="100%" height="100%" flexDirection="column" paddingLeft={2} paddingRight={2}>
      <box flexDirection="row" width="100%" height={1} justifyContent="space-between">
        <box flexDirection="row" gap={1}>
          <text fg={base} selectable={false}>
            <b>模型用量</b>
          </text>
          <text fg={muted} selectable={false}>
            全局
          </text>
        </box>
        <box flexDirection="row" gap={2}>
          <For each={(["day", "week", "month", "all"] as Period[])}>
            {(p) => (
              <PeriodTab
                period={p}
                current={period()}
                label={PERIOD_LABEL[p]}
                accent={accent}
                muted={muted}
                onSelect={setPeriod}
              />
            )}
          </For>
        </box>
      </box>

      <box flexDirection="row" width="100%" height={1} justifyContent="space-between">
        <text fg={muted} selectable={false}>
          {PERIOD_LABEL[period()]}
        </text>
        <text fg={muted} selectable={false}>
          {periodRange(period(), snapshot()?.now ?? Date.now())}
        </text>
      </box>

      <Show when={!snapshot.error} fallback={
        <text fg={errorColor} selectable={false}>
          {`读取失败：${String(snapshot.error)}`}
        </text>
      }>
        <Show when={snapshot()} fallback={
          <text fg={muted} selectable={false}>
            加载用量…
          </text>
        }>
          <Show when={active()} fallback={
            <text fg={muted} selectable={false}>
              暂无用量
            </text>
          }>
            {(model) => (
              <scrollbox flexGrow={1} minHeight={0} focused={true}>
                <box flexDirection="column" width="100%">
                  <ActiveBlock
                    model={model()}
                    period={period()}
                    days={snapshot()!.days}
                    alias={aliasFor(model().providerID, model().modelID)}
                    fullName={fullName(model())}
                    color={vendorColor(theme, vendorFor(model().providerID, model().modelID))}
                    base={base}
                    muted={muted}
                    accent={accent}
                  />
                  <Show when={others().length > 0}>
                    <text fg={muted} selectable={false} marginTop={1}>
                      其他模型
                    </text>
                    <For each={others()}>
                      {(other) => (
                        <CompactRow
                          model={other}
                          period={period()}
                          alias={aliasFor(other.providerID, other.modelID)}
                          fullName={fullName(other)}
                          color={vendorColor(theme, vendorFor(other.providerID, other.modelID))}
                          base={base}
                          muted={muted}
                          highlight={highlight}
                          hovered={hovered() === other.key}
                          onHover={(value) => setHovered(value ? other.key : null)}
                          onSelect={() => select(other)}
                          wide={wide()}
                        />
                      )}
                    </For>
                  </Show>
                </box>
              </scrollbox>
            )}
          </Show>
        </Show>
      </Show>

      <Show when={snapshot()}>
        <box flexDirection="row" width="100%" height={1} gap={1} marginTop={1}>
          <text fg={base} selectable={false}>
            <b>合计</b>
          </text>
          <text fg={base} selectable={false}>
            {fmtTokens(total().tokens)}
          </text>
          <text fg={muted} selectable={false}>
            {`非缓存 ${fmtTokens(total().nonCache)} · ${fmtRequests(total().requests)} 次 · ${fmtCostDetailed(total().cost)}`}
          </text>
        </box>
      </Show>

      <box flexDirection="row" width="100%" height={1} justifyContent="space-between">
        <text fg={muted} selectable={false}>
          1/2/3/4 周期 · ↑↓/jk 模型
        </text>
        <text fg={muted} selectable={false}>
          esc 关闭
        </text>
      </box>
    </box>
  )
}
