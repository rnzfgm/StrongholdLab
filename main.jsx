import { viewport } from "./viewport";
import React, { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  MonitorUp,
  Upload,
  Shield,
  Plus,
  History,
  BookOpen,
  ScanLine,
  SlidersHorizontal,
  Trash2,
  Lock,
  ChevronRight,
  Triangle,
  EyeOff,
} from "lucide-react";
import db from "./db.json";
import { modes, tiers, price } from "./engine";
import Operations from "./Operations.jsx";
import { snapshot } from "./snapshots";
import { captureFrame } from "./capture";
import "./style.css";
import "./terminal.css";
const { o, a, e } = db,
  items = { ...o, ...e },
  tags = Object.keys(a);
const blank = () => ({
  id: crypto.randomUUID(),
  round: null,
  gold: null,
  limit: 8,
  capacity: 10,
  refreshes: null, refreshPrice: null, frozen: null, maxLevel: false,
  upgrade: null,
  field: [],
  bench: [],
  gear: [],
  shop: [],
  layers: {},
  targets: ["炎", "精准", "谢拉格", "远见"],
  mode: "综合",
  elite: [],
  lock: [],
  known: [],
  keep: [],
  prices: {},
  allowSales: true,
  harmonyHigh: false,
  past: [],
});
const read = () => JSON.parse(localStorage.getItem("terminal.v1") || "[]");
const swap = (list, n) =>
  list.includes(n) ? list.filter((x) => x !== n) : [...list, n];
function Pick({ list, change, placeholder = "输入干员后回车" }) {
  const [v, V] = useState("");
  const add = (value) => {
    if (list[value]) {
      change(value);
      V("");
    }
  };
  return (
    <input
      value={v}
      placeholder={placeholder}
      list={list === o ? "ops" : list === e ? "gear" : "items"}
      onChange={(ev) => {
        V(ev.target.value);
        if (
          ev.nativeEvent.inputType === "insertReplacementText" ||
          !ev.nativeEvent.inputType
        )
          add(ev.target.value);
      }}
      onKeyDown={(ev) => {
        if (ev.key === "Enter" && !ev.nativeEvent.isComposing) add(v);
      }}
      onBlur={() => add(v)}
    />
  );
}
function Num({ v, label, set }) {
  return (
    <label>
      {label}
      <input
        type="number"
        min="0"
        placeholder="待填"
        value={v ?? ""}
        onChange={(ev) =>
          set(
            ev.target.value === ""
              ? null
              : Math.max(0, Math.floor(+ev.target.value)),
          )
        }
      />
    </label>
  );
}
function App() {
  const [s, S] = useState(blank),
    [tab, T] = useState(0),
    [privateMode, P] = useState(false),
    [busy, B] = useState(""),
    [url, U] = useState(""),
    [spots, F] = useState([]),
    [recognized, A] = useState([]),
    [markers, setMarkers] = useState([]),
    [result, R] = useState(null),
    [q, Q] = useState(""),
    [log, L] = useState(read),
    [msg, M] = useState(""),
    [type, D] = useState("干员"),
    [drag, G] = useState(false);
  const file = useRef();
  const matcher = useRef(null);
  useEffect(() => () => matcher.current?.terminate(), []);
  const [mobile, setMobile] = useState(
    () => matchMedia("(max-width:740px), (pointer:coarse)").matches,
  );
  useEffect(() => {
    const query = matchMedia("(max-width:740px), (pointer:coarse)");
    const update = () => setMobile(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  const patch = (p) => S((old) => ({ ...old, ...p }));
  const tot = s.field.length + s.bench.length + s.shop.length,
    editing = !!(url || tot || s.round || tab === 1);
  const preview =
    spots.length > 0 && spots.every((p) => p.choices.length) && s.gold != null;
  useEffect(() => {
    if (
      (!tot && !preview) ||
      !s.limit ||
      (spots.length && !preview) ||
      (!url && s.pending)
    ) {
      R(null);
      return;
    }
    R(null);
    const worker = new Worker(new URL("./worker.js", import.meta.url), {
      type: "module",
    });
    worker.onmessage = (ev) => R(ev.data);
    const draft = { ...s };
    if (preview) {
      draft.field = s.field.slice();
      draft.bench = s.bench.slice();
      for (const p of spots) draft[p.zone].push(p.choices[0].name);
      draft.allowSales = false;
      draft.uncertain = true;
      draft.confirmed = {field:s.field,bench:s.bench};
    }
    worker.postMessage(draft);
    return () => worker.terminate();
  }, [s, spots]);
  useEffect(() => {
    const paste = (ev) => {
      if (ev.clipboardData.files[0]) load(ev.clipboardData.files[0]);
    };
    window.addEventListener("paste", paste);
    return () => window.removeEventListener("paste", paste);
  });
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  function save(state = s, pending = url ? spots.length : s.pending || 0) {
    if (privateMode) return;
    let data = [
      { ...state, pending, time: Date.now() },
      ...read().filter((l) => l.id !== state.id),
    ].slice(0, 30);
    try {
      localStorage.setItem("terminal.v1", JSON.stringify(data));
      L(data);
      M("已保存到本机");
    } catch {
      M("浏览器存储已满，未保存");
    }
  }
  function reset(next = blank(), page = 0) {
    matcher.current?.terminate();
    matcher.current = null;
    U("");
    F([]);
    A([]);
    setMarkers([]);
    S(next);
    T(page);
    M("");
    R(null);
  }
  async function capture() {
    if (busy) return;
    B("请选择游戏窗口，截取一帧后立即停止共享…");
    try {
      const frame = await captureFrame();
      await load(frame);
    } catch (err) {
      M(
        err.name === "NotAllowedError"
          ? "已取消或未允许截屏。原对局未改动。"
          : "无法截取画面，请使用系统截图后粘贴。",
      );
    } finally {
      B("");
    }
  }
  async function load(f) {
    if (!f || busy) return;
    B("读取截图并匹配图鉴…");
    T(0);
    let u = URL.createObjectURL(f);
    let stage = "图片解码";

    try {
      const digest = await crypto.subtle.digest("SHA-256", await f.arrayBuffer());
      const imageId = Array.from(new Uint8Array(digest)).join(".");
      if (url && imageId === s.imageId && !s.ocrFailed) {
        M("与当前截图相同，保留已有校正和建议。");
        URL.revokeObjectURL(u);
        return;
      }
      const img = new Image();
      img.src = u;
      await img.decode();
      stage = "画面定位";
      const view = viewport(img);
      if (view !== img) {
        const blob = await new Promise((resolve) =>
          view.toBlob(resolve, "image/jpeg", 0.96),
        );
        if (blob) {
          URL.revokeObjectURL(u);
          u = URL.createObjectURL(blob);
        }
      }
      stage = "识别模块加载";
      const { scan } = await import("./scan");
      stage = "文字识别";
      const r = await scan(view, undefined, spots => {
        if (!spots.length) return;
        const worker = matcher.current ??= new Worker(
          new URL("./identify.worker.js", import.meta.url), { type: "module" },
        );
        worker.onerror = () => {
          worker.terminate();
          if (matcher.current === worker) matcher.current = null;
        };
        worker.postMessage({prepare:true,spots});
      });
      if (
        r.gold == null &&
        !r.shop.length &&
        !Object.keys(r.layers).length &&
        !r.spots.length
      ) {
        M(
          r.ocrFailed
            ? "文字模型未能加载，请检查网络并刷新重试。"
            : "未找到休整期界面。请截取完整游戏窗口，原对局已保留。",
        );
        URL.revokeObjectURL(u);
        return;
      }
      let base = s;
      if (s.round && r.round && r.round < s.round) {
        if (
          !confirm(
            "回合从 " +
              s.round +
              " 回退到 " +
              r.round +
              "。确定开始新局？取消将保留当前局面。",
          )
        ) {
          URL.revokeObjectURL(u);
          return;
        }
        base = blank();
      }
      if (tot || s.round) save();
      const next = {
        ...blank(),
        ...snapshot(base, r),
        ...(imageId === base.imageId && r.round === base.round
          ? { index:base.index, observations:base.observations, past:base.past }
          : {}),
        imageId,
        ocrFailed: !!r.ocrFailed,
        id: base.id,
        known: base.known,
        mode: base.mode,
        targets: base.targets,
        prices: base.prices,
        capacity: base.capacity,
        limit: Math.max(
          1,
          r.spots.filter((t) => t.zone === "field").length + (r.free || 0),
        ),
      };
      B("正在比对战场与待机区外观…");
      stage = "干员匹配";
      let manual = false;
      const found = await new Promise((resolve, reject) => {
        const worker = matcher.current ??= new Worker(
          new URL("./identify.worker.js", import.meta.url),
          { type: "module" },
        );
        worker.onmessage = (e) => {
          worker.onmessage = null;
          resolve(e.data);
        };
        worker.onerror = (e) => {
          worker.terminate();
          matcher.current = null;
          reject(e);
        };
        worker.postMessage({
          spots: r.spots,
          known: base.known,
          layers: r.layers,
        });
      }).catch(async () => {
        try {
          return (await import("./vision")).identify(
            r.spots,
            base.known,
            r.layers,
          );
        } catch {
          manual = true;
          return r.spots.map((p) => ({
            ...p,
            standard: [],
            covered: [],
            choices: [],
          }));
        }
      });
      const auto = found.filter((p) => p.auto && p.auto !== "-");
      for (const p of auto) next[p.zone].push(p.auto);
      next.limit = Math.max(
        1,
        next.limit -
          found.filter((p) => p.auto === "-" && p.zone === "field").length,
      );
      next.keep = base.keep || [];
      const visible = [...next.field, ...next.bench];
      next.elite = base.elite.filter(n => visible.includes(n));
      next.previousElite = base.elite;
      next.allowSales = base.allowSales !== false;
      next.harmonyHigh = !!base.harmonyHigh;
      next.previousLocks = base.lock;
      next.lock = base.lock.filter(
        (n) => next.field.includes(n) || next.bench.includes(n),
      );
      A(auto);
      setMarkers(found.filter((p) => p.marker));
      F(found.filter((p) => !p.auto));
      U(u);
      S(next);
      save(next, found.filter((p) => !p.auto).length);
      M(
        (r.ocrFailed
          ? "文字模型不可用，已保留截图和干员，请补填回合、资金与商店。"
          : "") +
          (manual ? "干员模型不可用，请手动核对人选。" : "") +
          (r.round && base.round
            ? r.round === base.round
              ? "第 " + r.round + " 回合 · 第 " + next.index + " 张截图"
              : "第 " + base.round + " → " + r.round + " 回合，已重新识别"
            : "已读取新画面") +
          (img.width < 1000 ? " · 低分辨率，需核对缺员与价格" : "") +
          " · 自动识别 " +
          auto.length +
          " 名，待核对 " +
          found.filter((p) => !p.auto).length +
          " 处。",
      );
    } catch (err) {
      console.error(err);
      M(
        stage +
          "失败（" +
          (err?.name || "未知错误") +
          "）。" +
          (stage === "图片解码"
            ? "请使用 JPG 或 PNG 图片。"
            : "请刷新页面重试，原对局已保留。"),
      );
      URL.revokeObjectURL(u);
    } finally {
      B("");
    }
  }
  function accept(p, n) {
    const known = [
      { fp: p.fp[0], name: n || "-" },
      ...s.known.filter((k) => k.fp !== p.fp[0]),
    ].slice(0, 60);
    const change = { known };
    if (!n && p.zone === "field") change.limit = Math.max(1, s.limit - 1);
    if (n) {
      if (s.previousElite?.includes(n) && !s.elite.includes(n))
        change.elite = [...s.elite, n];
      if (s.previousLocks?.includes(n) && !s.lock.includes(n))
        change.lock = [...s.lock, n];
      change[p.zone] = [...s[p.zone], n];
      A([...recognized, { ...p, auto: n, learned: n }]);
    }
    patch(change);
    save({ ...s, ...change }, spots.length - 1);
    M(
      spots.length > 1
        ? "剩余 " + (spots.length - 1) + " 处待确认"
        : "已完成核对",
    );
    F(spots.filter((z) => z !== p));
  }
  function approveVisible() {
    if (
      spots.some((p) => p.low) &&
      !confirm("低清画面可能漏掉干员或混入道具。已核对剩余首选和实际人数？")
    )
      return;

    const approved = spots.filter((p) => p.choices[0]);
    const change = {
      field: [...s.field],
      bench: [...s.bench],
      lock: [...s.lock],
      elite: [...s.elite],
    };
    for (const p of approved) {
      const n = p.choices[0].name;
      change[p.zone].push(n);
      if (s.previousElite?.includes(n) && !change.elite.includes(n))
        change.elite.push(n);
      if (s.previousLocks?.includes(n) && !change.lock.includes(n))
        change.lock.push(n);
    }
    const pending = spots.filter((p) => !p.choices[0]);
    A([
      ...recognized,
      ...approved.map((p) => ({ ...p, auto: p.choices[0].name })),
    ]);
    F(pending);
    patch(change);
    save({ ...s, ...change }, pending.length);
    M("已采用 " + approved.length + " 个首选。请核对阵容，再执行买卖。");
  }
  async function refocus(p) {
    const { candidates } = await import("./reference");
    const rows = p.rows === 14 ? 18 : p.rows === 18 ? 34 : 14;
    const choices = candidates(Uint8Array.from(p.sample), p.tier, rows);
    F((old) => old.map((t) => (t === p ? { ...p, rows, choices } : t)));
  }
  function correct(p) {
    const list = s[p.zone].slice(),
      i = list.indexOf(p.auto);
    if (i !== -1) list.splice(i, 1);
    patch({ [p.zone]: list, lock: s.lock.filter((n) => n !== p.auto) });
    A(recognized.filter((z) => z !== p));
    F([{ ...p, auto: "" }, ...spots]);
  }
  const incomplete = !!(
    (spots.length && !preview) ||
    (!url && s.pending) ||
    (!preview && !s.field.length && !s.bench.length && (url || s.time))
  );
  const buys = s.shop
    .filter(
      (p) => o[p.name] && p.cost != null && s.gold != null && p.cost <= s.gold,
    )
    .map((p) => {
      const v = o[p.name],
        links = v[1].filter((k) => k in s.layers),
        focus = v[1].filter((k) => s.targets.includes(k));
      const rate =
        links.reduce((n, k) => n + Math.min(12, s.layers[k] / 10) + 1, 0) +
        focus.length * (s.mode === "转型" ? 12 : 4) +
        Number(v[2].includes("持续叠加")) * (s.mode === "叠层" ? 10 : 2) -
        p.cost * 0.2;
      return { ...p, rate, links, focus, v };
    })
    .sort((x, y) => y.rate - x.rate);
  const old = s.past.at(-1),
    best = (tot || preview) && result?.plans[0];
  const changeShop = (i, p) =>
    patch({ shop: s.shop.map((x, j) => (i === j ? { ...x, ...p } : x)) });
  const targets = (
    <div className="chips">
      {tags.map((k) => (
        <button
          key={k}
          className={s.targets.includes(k) ? "on" : ""}
          onClick={() => patch({ targets: swap(s.targets, k) })}
        >
          {k}
        </button>
      ))}
    </div>
  );
  const prefs = (
    <>
      <h3>
        推荐偏好 <small>STRATEGY</small>
      </h3>
      <div className="chips">
        {modes.map((m) => (
          <button
            key={m}
            className={s.mode === m ? "on" : ""}
            onClick={() => patch({ mode: m })}
          >
            {m}
          </button>
        ))}
      </div>
      <details>
        <summary>
          目标盟约　<span>{s.targets.join(" · ") || "不限"}</span>
        </summary>
        {targets}
      </details>
    </>
  );
  const upload = (
    <div className="row">
      <button className="primary" onClick={() => file.current.click()}>
        <Upload />
        上传截图
      </button>
      {!mobile && navigator.mediaDevices?.getDisplayMedia && (
        <button onClick={capture}>
          <MonitorUp />
          电脑截屏
        </button>
      )}
    </div>
  );
  const find = Object.entries(o)
    .filter(
      ([n, v]) =>
        !s.field.includes(n) &&
        !s.bench.includes(n) &&
        v[1].some((t) => s.targets.includes(t)),
    )
    .sort(([, v], [, u]) => potential(u) - potential(v))
    .slice(0, 5);
  function potential(v) {
    return (
      v[1].filter((t) => s.targets.includes(t)).length * 3 +
      Number(v[2].includes("持续叠加")) * 2 +
      v[0] * 0.1
    );
  }
  return (
    <div
      onDragOver={(ev) => {
        ev.preventDefault();
        G(true);
      }}
      onDragLeave={(ev) => {
        if (!ev.currentTarget.contains(ev.relatedTarget)) G(false);
      }}
      onDrop={(ev) => {
        ev.preventDefault();
        G(false);
        load(ev.dataTransfer.files[0]);
      }}
    >
      {Object.entries({ ops: o, gear: e, items }).map(([k, v]) => (
        <datalist key={k} id={k}>
          {Object.keys(v).map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
      ))}
      <input
        hidden
        type="file"
        accept="image/*"
        ref={file}
        onChange={(ev) => {
          load(ev.target.files[0]);
          ev.target.value = "";
        }}
      />
      <header>
        <div>
          <strong>
            <img width="38" src="/mark.svg" alt="" /> 卫戍终端
          </strong>
          <nav>
            {["作战分析", "阵容模拟", "战术图鉴", "历史对局", "设置"].map(
              (t, i) => {
                const Icon = [
                  ScanLine,
                  Triangle,
                  BookOpen,
                  History,
                  SlidersHorizontal,
                ][i];
                return (
                  <button
                    key={i}
                    className={tab === i ? "selected" : ""}
                    onClick={() => T(i)}
                  >
                    <Icon />
                    {t}
                  </button>
                );
              },
            )}
          </nav>
          <button
            disabled={!!busy}
            onClick={() => {
              if (tot) save();
              reset({ ...blank(), mode: s.mode, targets: s.targets });
            }}
          >
            <Plus />
            新的一局
          </button>
        </div>
      </header>
      <main>
        {(busy || drag) && (
          <div className={busy ? "mask working" : "mask"}>
            {busy || "松开以分析截图"}
          </div>
        )}
        {(msg || privateMode) && (
          <p className="notice">
            {privateMode ? "隐私模式 · 不写入历史　" : ""}
            {msg}
          </p>
        )}
        {tab === 0 && !editing && (
          <>
            <section className="hero">
              <div className="art" aria-hidden="true"></div>
              <div className="heroContent">
                <small>STRONGHOLD PROTOCOL　 /　 03</small>
                <h1>
                  卫戍协议 <em>规程</em>
                </h1>
                <p>上传休整期画面，查看买卖、换人与盟约升档建议。</p>
                {upload}
                <p className="dim">
                  {mobile
                    ? "从相册选择完整横屏截图"
                    : "拖入横屏截图　 /　 Ctrl + V 粘贴"}
                </p>
              </div>
              <div className="heroTag">AMIYA　 /　 RHODES ISLAND</div>
            </section>
            <div className="split landing">
              <section>{prefs}</section>
              <section>
                <h3>
                  最近对局 <small>RECORDS</small>
                </h3>
                {!privateMode && log.length ? (
                  <button className="wide" onClick={() => reset(log[0], 1)}>
                    第 {log[0].round ?? "?"} 回合 · {log[0].mode}
                    <ChevronRight />
                  </button>
                ) : (
                  <p>暂无本地记录</p>
                )}
                <button
                  className="wide"
                  onClick={() =>
                    reset(
                      {
                        ...blank(),
                        round: 6,
                        gold: 6,
                        limit: 3,
                        field: ["灰喉", "拜松"],
                        bench: ["雪猎"],
                        shop: [
                          { name: "截云", cost: 3 },
                          { name: "空弦", cost: 3 },
                          { name: "折光", cost: 2 },
                        ],
                      },
                      1,
                    )
                  }
                >
                  体验示例阵容 <ChevronRight />
                </button>
                <button
                  className="wide"
                  onClick={() =>
                    reset(
                      {
                        ...blank(),
                        round: 9,
                        gold: 2,
                        limit: 6,
                        field: ["拜松", "截云", "风絮", "诗怀雅", "余", "角峰"],
                        bench: ["杰克"],
                        shop: [{ name: "仇白", cost: 3 }],
                      },
                      1,
                    )
                  }
                >
                  试算卖人补六炎 <ChevronRight />
                </button>
              </section>
            </div>
          </>
        )}
        {tab < 2 && editing && (
          <>
            <div className="bar">
              <h2>{tab ? "阵容模拟" : "作战分析"}</h2>
              {upload}
              {!privateMode && <button onClick={() => save()}>保存对局</button>}
            </div>
            <div className="split">
              <div>
                {url && (
                  <section id="review">
                    <div className="gameboard">
                      <a href={url} target="_blank" rel="noreferrer">
                        <img src={url} alt="本次休整期画面" />
                      </a>
                      {spots.map((p, i) => (
                        <button
                          key={p.x + "-" + p.y}
                          className="pin"
                          aria-label={"核对位置 " + (i + 1)}
                          style={{
                            left: (p.x + 20) / 20 + "%",
                            top: (p.y + 20) / 11.25 + "%",
                          }}
                          onClick={() =>
                            document.getElementById("slot" + i)?.focus()
                          }
                        >
                          {i + 1}
                        </button>
                      ))}
                    </div>
                    <p>点击编号核对。点头像可纠正，点 × 排除道具和误检。</p>
                    <div className="reviewbar">
                      {spots.length > 0 && (
                        <button
                          className={spots.some((p) => p.crowd) ? "on" : ""}
                          onClick={() => {
                            const crowd = !spots.some((p) => p.crowd);
                            F(
                              spots.map((p) => ({
                                ...p,
                                crowd,
                                rows: null,
                                choices: crowd ? p.covered : p.standard,
                              })),
                            );
                          }}
                        >
                          {spots.some((p) => p.crowd)
                            ? "恢复普通识别"
                            : "严重遮挡"}
                        </button>
                      )}
                      <span>
                        已识别 {recognized.length} · 待核对 {spots.length}
                      </span>
                      {spots.length > 0 && (
                        <button className="approve" onClick={approveVisible}>
                          采用剩余首选
                        </button>
                      )}
                    </div>
                    {markers.length > 0 && (
                      <details>
                        <summary>
                          已排除 {markers.length} 处疑似红灯装置 · 点开可恢复
                        </summary>
                        <div className="portraits">
                          {markers.map((p) => (
                            <button
                              key={p.x + "-" + p.y}
                              onClick={() => {
                                setMarkers(markers.filter((t) => t !== p));
                                F([
                                  ...spots,
                                  { ...p, auto: "", marker: false },
                                ]);
                                patch({ limit: s.limit + 1 });
                              }}
                            >
                              <img src={p.url} />
                              恢复核对
                            </button>
                          ))}
                        </div>
                      </details>
                    )}
                    <div className="portraits">
                      {recognized.map((p) => (
                        <button
                          key={p.x + "-" + p.y}
                          onClick={() => correct(p)}
                          title={p.learned ? "本局已确认" : p.choices[0]?.skin}
                        >
                          <img src={p.url} />
                          {p.auto}
                          <small>{p.zone === "bench" ? "待机" : "在场"}</small>
                        </button>
                      ))}
                    </div>
                    {spots.map((p, i) => (
                      <div
                        key={p.x + "-" + p.y}
                        className="row verify"
                        id={"slot" + i}
                        tabIndex={-1}
                      >
                        <b>{i + 1}</b>
                        <img width="45" src={p.url} />
                        {p.zone === "field" ? "战场" : "待机"}
                        <button onClick={() => refocus(p)}>
                          {p.rows === 14
                            ? "改看半身"
                            : p.rows === 18
                              ? "恢复全身"
                              : "只看头部"}
                        </button>
                        {p.choices.map((c, idx) => (
                          <button
                            key={c.name}
                            className={idx === 0 ? "preferred" : ""}
                            title={c.skin}
                            onClick={() => accept(p, c.name)}
                          >
                            {c.name}
                          </button>
                        ))}
                        <Pick list={o} change={(n) => accept(p, n)} />
                        <button onClick={() => accept(p, null)}>×</button>
                      </div>
                    ))}
                  </section>
                )}
                <section>
                  <h3>局面校正</h3>
                  <div className="nums">
                    {Object.entries({
                      round: "回合",
                      gold: "资金",
                      limit: "上场上限",
                      capacity: "待机容量",
                      upgrade: "升本费用",
                    }).map(([k, t]) => (
                      <Num
                        key={k}
                        v={s[k]}
                        label={t}
                        set={(v) => patch({ [k]: v })}
                      />
                    ))}
                  </div>
                  {Object.entries({
                    field: "战场",
                    bench: "待机区",
                    gear: "持有装备（未佩戴）",
                  }).map(([k, t]) => (
                    <div key={k}>
                      <h4 id={k==="gear"?"inventory":undefined}>
                        {t} · {s[k].length}
                      </h4>
                      <div className="chips">
                        {s[k].map((n, i) => (
                          <button
                            key={i}
                            onClick={() => {
                              const previous = recognized.find(
                                (p) => p.zone === k && p.auto === n,
                              );
                              if (previous)
                                A(recognized.filter((p) => p !== previous));
                              patch({
                                [k]: s[k].filter((_, j) => i !== j),
                                lock: s.lock.filter((z) => z !== n),
                                elite: s.elite.filter((z) => z !== n),
                              });
                            }}
                          >
                            {n} ×
                          </button>
                        ))}
                        <Pick
                          list={k === "gear" ? e : o}
                          placeholder="输入名称后回车"
                          change={(n) => patch({ [k]: [...s[k], n] })}
                        />
                      </div>
                    </div>
                  ))}
                  <details>
                    <summary>售价、禁止出售、锁定和精锐</summary>
                    <label>
                      <input
                        type="checkbox"
                        checked={s.allowSales !== false}
                        onChange={(ev) =>
                          patch({ allowSales: ev.target.checked })
                        }
                      />{" "}
                      允许卖人补资金或腾待机位
                    </label>
                    <p>
                      按名字设定，普通干员默认
                      1。铸铁和温蒂自动调价，宴、海沫等请按局内实际售价修改。锁定上场者不会出售。
                    </p>
                    {[...new Set([...s.field, ...s.bench])].map((n) => (
                      <div key={n} className="row">
                        {n}
                        <Num
                          label="售价"
                          v={price(s, n)}
                          set={(v) =>
                            patch({ prices: { ...s.prices, [n]: v } })
                          }
                        />
                        <button
                          className={s.keep?.includes(n) ? "on" : ""}
                          onClick={() => patch({ keep: swap(s.keep || [], n) })}
                        >
                          禁售
                        </button>
                        {["lock", "elite"].map((k) => (
                          <button
                            key={k}
                            className={s[k].includes(n) ? "on" : ""}
                            onClick={() => patch({ [k]: swap(s[k], n) })}
                          >
                            {k === "lock" ? "锁定" : "精锐"}
                          </button>
                        ))}
                      </div>
                    ))}
                  </details>
                  <label>
                    <input
                      type="checkbox"
                      checked={!!s.harmonyHigh}
                      onChange={(ev) =>
                        patch({ harmonyHigh: ev.target.checked })
                      }
                    />{" "}
                    调和也计入六人档（默认只补基础激活）
                  </label>
                  <h3 id="shop">调度中心</h3>
                  {s.shop.some((p) => !p.name || p.cost == null) && (
                    <p>请核对下方卡片。只识别到价格的商品不会参与买卖计算。</p>
                  )}
                  {s.shop.map(({ name: n, cost, guess, raw, crop }, i) => (
                    <div className="row" key={i}>
                      {url && crop && (!n || cost == null) && (
                        <a
                          className="card-crop"
                          href={url}
                          target="_blank"
                          rel="noreferrer"
                          aria-label="查看商品原图"
                        >
                          <img
                            src={url}
                            alt="待核对的商店卡片"
                            style={{
                              width: 100 / crop[2] + "%",
                              height: 100 / crop[3] + "%",
                              left: (-100 * crop[0]) / crop[2] + "%",
                              top: (-100 * crop[1]) / crop[3] + "%",
                            }}
                          />
                        </a>
                      )}
                      {n ? (
                        <div className="grow">
                          {n}
                          <p>{o[n]?.[1].join(" / ") || "道具"}</p>
                        </div>
                      ) : (
                        <>
                          {guess && (
                            <button
                              onClick={() => changeShop(i, { name: guess })}
                            >
                              确认 {guess} ?
                            </button>
                          )}
                          <Pick
                            list={items}
                            placeholder={raw ? "核对 " + raw : "补全商品"}
                            change={(name) => changeShop(i, { name })}
                          />
                        </>
                      )}
                      <Num
                        label="费用"
                        v={cost}
                        set={(v) => changeShop(i, { cost: v })}
                      />
                      <button
                        onClick={() =>
                          patch({ shop: s.shop.filter((_, j) => j !== i) })
                        }
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  <Pick
                    list={items}
                    placeholder="添加干员或装备"
                    change={(name) =>
                      patch({
                        shop: [...s.shop, { name, cost: e[name]?.[0] ?? null }],
                      })
                    }
                  />
                  <details>
                    <summary>
                      盟约层数　
                      {Object.keys(s.layers)
                        .map((k) => k + s.layers[k])
                        .join(" · ")}
                    </summary>
                    <div className="nums">
                      {tags.map((k) => (
                        <Num
                          key={k}
                          label={k}
                          v={s.layers[k] ?? 0}
                          set={(v) =>
                            patch({ layers: { ...s.layers, [k]: v } })
                          }
                        />
                      ))}
                    </div>
                  </details>
                </section>
              </div>
              <div>
                <section className="result">
                  <small>TACTICAL REPORT</small>
                  <h2>本回合建议</h2>
                  <Operations s={s} patch={patch} preview={preview}
                    advice={incomplete ? {kind:"check",title:"先核对局面",reason:"确认干员、商品和余额后比较操作。"} : result?.advice}/>
                  {s.observations?.length > 0 && (
                    <details className="observations">
                      <summary>第 {s.round} 回合 · 第 {s.index} 张截图　查看本回合记录</summary>
                      <p>建议只使用最新画面。资金变化包含买卖、刷新等操作。</p>
                      <p>当前资金 {s.gold ?? "未知"} · 当前商店 {s.shop.map(p => p.name || "未识别").join("、") || "未读取"}</p>
                      {s.observations.slice().reverse().map(t => (
                        <p key={t.index}>第 {t.index} 张 · 资金 {t.gold ?? "未知"} · {t.shop.map(p => p.name).join("、") || "未读取"}</p>
                      ))}
                    </details>
                  )}
                  {url && s.ocrFailed && (
                    <button
                      onClick={async () => {
                        const blob = await fetch(url).then((r) => r.blob());
                        await load(blob);
                      }}
                    >
                      重新识别当前截图
                    </button>
                  )}
                  {s.shop.some((p) => !p.name || p.cost == null) && (
                    <button
                      className="wide"
                      onClick={() =>
                        document
                          .getElementById("shop")
                          .scrollIntoView({ behavior: "smooth" })
                      }
                    >
                      核对{" "}
                      {s.shop.filter((p) => !p.name || p.cost == null).length}{" "}
                      件商品 <ChevronRight />
                    </button>
                  )}
                  {!url && s.pending > 0 && (
                    <div className="warn">
                      上次有 {s.pending}{" "}
                      处未确认。本地未保存原图，请重新上传或手动补齐名单。
                      <button onClick={() => patch({ pending: 0 })}>
                        已手动核对
                      </button>
                    </div>
                  )}
                  {spots.length > 0 && (
                    <button
                      className="wide"
                      onClick={() =>
                        document
                          .getElementById("review")
                          ?.scrollIntoView({ behavior: "smooth" })
                      }
                    >
                      核对 {spots.length} 处候选 <ChevronRight />
                    </button>
                  )}
                  {preview && (
                    <div className="preview">
                      <strong>阵容预估 · 暂不卖人</strong>
                      <p>
                        按 {spots.map((p) => p.choices[0].name).join("、")}{" "}
                        试算。若有误，点上方核对即可重算。
                      </p>
                      <button onClick={approveVisible}>
                        确认这 {spots.length} 个首选
                      </button>
                    </div>
                  )}
                  {result?.gear?.length>0 && (
                    <div className="loadout">
                      <div className="loadout-head">
                        <h3>装备搭配</h3>
                        <button onClick={()=>document.getElementById("inventory")?.scrollIntoView({behavior:"smooth"})}>核对持有 {s.gear.length}</button>
                      </div>
                      {result.gear.map((g,i)=>(
                        <div className="gear-line" key={i}>
                          <div><em>{g.held?"持有":g.cost==null?"价格未知":"商店 · "+g.cost+" 金"}</em>
                            <strong>{g.name}{g.partner?" + "+g.partner:""}{g.combo?" → "+g.combo:g.merge?" · 可进阶":""}</strong>
                          </div>
                          {g.target && <div className="gear-target">给 {g.target} · {g.bench?"待机":"在场"}{g.alternate && <span>备选 {g.alternate}</span>}</div>}
                          <p>{g.why}。{!g.affordable?(s.gold!=null && g.cost!=null?"还差 "+(g.cost-s.gold)+" 金。":"先核对资金或价格。"):""}</p>
                          <p className="gear-effect">{g.effect}</p>
                        </div>
                      ))}
                      <p>按已确认干员推荐。商店装备单独估价，请核对已有佩戴和空位。</p>
                    </div>
                  )}
                  {!preview &&
                    (spots.length > 0 ||
                      !s.field.length ||
                      s.gold == null ||
                      s.shop.some((x) => !x.name || x.cost == null)) && (
                      <p className="warn">
                        信息未补齐，仅按已确认阵容试算。缺价商品暂不计算，未知资金按
                        0 处理。
                      </p>
                    )}
                  {buys.length > 0 && incomplete && (
                    <div className="priority">
                      <h4>
                        优先查看　{buys[0].name} · {buys[0].cost} 资金
                      </h4>
                      <p>
                        {buys[0].v[1].join(" / ")}　
                        {buys[0].links
                          .map((k) => k + " " + s.layers[k] + "层")
                          .join(" · ")}
                        　
                        {s.upgrade != null && s.gold >= s.upgrade
                          ? s.gold - buys[0].cost >= s.upgrade
                            ? "购买后仍可升本"
                            : "购买后无法升本"
                          : ""}
                      </p>
                      <details>
                        <summary>单卡比较与转型储备</summary>
                        {buys.map((p, i) => (
                          <div key={i}>
                            <h4>
                              {p.name} · {p.cost}　
                              {p.focus.length
                                ? p.focus.join(" / ") + " 目标牌"
                                : p.v[1].join(" / ")}
                            </h4>
                            <p>{p.v[2]}</p>
                          </div>
                        ))}
                      </details>
                    </div>
                  )}
                  {incomplete ? (
                    <p>
                      按已读层数、目标和持续叠加特质排序。确认场上与待机人选后再比较完整阵容。
                      {!buys.length ? "当前没有确认可买的干员。" : ""}
                    </p>
                  ) : !s.limit ? (
                    "请补充上场上限"
                  ) : !tot && !preview ? (
                    "添加干员或上传画面开始计算"
                  ) : !result ? (
                    "正在搜索组合…"
                  ) : !best ? (
                    "没有可行方案，请检查上场、待机容量和锁定。"
                  ) : (
                    result.plans.map((p, i) => (
                      <details open={!i && !result.advice?.reserveBuy && result.advice?.kind!=="equip"} key={p.key}>
                        <summary>
                          {i ? "备选 " + i : result.advice?.kind==="buy" && !result.advice?.reserveBuy ? "首选" : "阵容试算"}　
                          {p.sell.length
                            ? "　先卖 " + p.sell.join("、") + " → "
                            : "　"}
                          {p.buy.length ? "买 " + p.buy.join("、") : "不买干员"}
                          {p.promotions?.length > 0 && " · 三合一"}
                          　<span>{result.advice?.reserveBuy || result.advice?.kind==="equip" ? "仅算干员" : "余 "+p.balance}</span>
                        </summary>
                        {p.promotions?.map(({name, links, cost}) => (
                          <div className="tier" key={name}>
                            <strong>{preview ? "待核对 · " : ""}三合一 · {name} → 精锐</strong>
                            已有 2 名，花 {cost} 资金买第 3 名。{links.join("、")}已激活。
                            {s.field.filter(n => n === name).length === 2
                              ? "合成后空出 1 个上场位。"
                              : "合成后空出 1 个待机位。"}
                            晋升奖励可免费三选一，比调度中心高一阶（最高Ⅵ阶）。选完再截图，奖励人选尚未计入阵容。
                          </div>
                        ))}
                        {p.buy.length > 0 && s.bench.length >= s.capacity && (
                          <p className="warn">待机区已满。购买前先确认能否直接合成，或腾出待机格。召唤物也可能占格。</p>
                        )}
                        {p.sell.length > 0 && (
                          <p className="warn">
                            出售{" "}
                            {p.sell
                              .map((n,j) => (p.saleZones?.[j] || "") + n + " +" + price(s, n))
                              .join("、")}
                            。资金 {s.gold} + {p.revenue} − {p.cost} ={" "}
                            {p.balance}。请先核对售价。
                          </p>
                        )}
                        {p.high.map((k) => (
                          <div key={k} className="tier">
                            <strong>
                              {result.current.high.includes(k)
                                ? "保持"
                                : "升档"}{" "}
                              · {k}　
                              {result.current.progress[k]?.effective ?? 0} →{" "}
                              {p.progress[k].effective} 人
                            </strong>
                            {tiers[k].effect}
                          </div>
                        ))}
                        {result.current.high
                          .filter((k) => !p.high.includes(k))
                          .map((k) => (
                            <p key={k} className="warn">
                              失去 {k} {tiers[k].high} 人档
                            </p>
                          ))}
                        {result.current.active
                          .filter((k) => !p.active.includes(k))
                          .map((k) => (
                            <p key={k} className="warn">
                              不再激活 {k}
                            </p>
                          ))}
                        {p.active
                          .filter(
                            (k) =>
                              tiers[k].high === p.progress[k].effective + 1,
                          )
                          .map((k) => (
                            <p key={k}>
                              {k} · 还差 1 名到 {tiers[k].high} 人档
                            </p>
                          ))}
                        <p>
                          轮换下场　
                          {p.bench
                            .filter((n,j) => {
                              const leaving = s.field.filter(x=>x===n).length - p.field.filter(x=>x===n).length;
                              return p.bench.slice(0,j).filter(x=>x===n).length < leaving;
                            })
                            .join("、") || "无"}
                        </p>
                        <h4>上场　{p.field.join("、") || "空"}</h4>
                        <p>待机　{p.bench.join("、") || "无"}</p>
                        <div className="chips">
                          {p.active.map((k) => (
                            <b key={k}>{k}</b>
                          ))}
                        </div>
                        <p>
                          预计激活 {p.active.length} 项 · 花费 {p.cost}
                          {s.upgrade != null &&
                            (p.balance >= s.upgrade
                              ? " · 余款可升本"
                              : " · 余款不足升本")}
                        </p>
                      </details>
                    ))
                  )}
                  {!incomplete && tot > 0 && result && (
                    <p>
                      {result.tested.toLocaleString()} 组候选
                      {result.cut ? " · 已达搜索上限" : ""}
                      　按盟约、层数、等阶与偏好估分。已考虑在场且盟约激活的二等一。装备单独推荐，未模拟站位或随机刷新。
                    </p>
                  )}
                </section>
                <section>
                  {prefs}
                  <h3>目标找牌</h3>
                  {find.map(([n, v]) => (
                    <details key={n}>
                      <summary>
                        {n}　<span>{v[1].join(" · ")}</span>
                        {s.shop.some((p) => p.name === n) ? "　商店有售" : ""}
                      </summary>
                      <p>{v[2]}</p>
                    </details>
                  ))}
                  {!result?.gear?.length && s.shop
                    .concat(s.gear.map((name) => ({ name })))
                    .filter((p) => e[p.name])
                    .map(({ name }, i) => (
                      <p key={i}>
                        {name}　{e[name][1]}
                      </p>
                    ))}
                  {old && (
                    <>
                      <h3>上次记录 · 第 {old.round} 回合</h3>
                      <p>{old.field.join("、")}</p>
                      {Object.keys(s.layers)
                        .filter((k) => k in old.layers)
                        .map((k) => (
                          <p key={k}>
                            {k}　{old.layers[k]} → {s.layers[k]}
                          </p>
                        ))}
                    </>
                  )}
                </section>
              </div>
            </div>
          </>
        )}
        {tab === 2 && (
          <section>
            <h2>战术图鉴</h2>
            <div className="chips">
              {["干员", "盟约", "装备"].map((t) => (
                <button
                  className={type === t ? "on" : ""}
                  key={t}
                  onClick={() => {
                    D(t);
                    Q("");
                  }}
                >
                  {t}
                </button>
              ))}
              <input
                placeholder="搜索名称、盟约或效果"
                value={q}
                onChange={(ev) => Q(ev.target.value)}
              />
            </div>
            {Object.entries({ 干员: o, 盟约: a, 装备: e }[type])
              .filter(([k, v]) => (k + v).includes(q))
              .map(([k, v]) => (
                <details key={k}>
                  <summary>
                    {k}　
                    <span>
                      {type === "干员"
                        ? v[0] + "阶　" + v[1].join(" / ")
                        : type === "盟约"
                          ? v[0] + " 人激活"
                          : v[0] + " 资金"}
                    </span>
                  </summary>
                  <p>{v.at(-1)}</p>
                </details>
              ))}
          </section>
        )}
        {tab === 3 && (
          <section>
            <h2>历史对局</h2>
            {privateMode
              ? "隐私模式下隐藏历史"
              : log.length
                ? log.map((l) => (
                    <div className="row" key={l.id}>
                      <button className="grow" onClick={() => reset(l, 1)}>
                        第 {l.round ?? "?"} 回合 · {l.mode}　
                        {new Date(l.time).toLocaleString()}
                      </button>
                      <button
                        onClick={() => {
                          if (confirm("删除本地记录？")) {
                            let r = log.filter((z) => z.id !== l.id);
                            L(r);
                            localStorage.setItem(
                              "terminal.v1",
                              JSON.stringify(r),
                            );
                          }
                        }}
                      >
                        <Trash2 />
                      </button>
                    </div>
                  ))
                : "暂无本地对局"}
          </section>
        )}
        {tab === 4 && (
          <section>
            <h2>本机设置</h2>
            <button
              className={privateMode ? "on" : ""}
              onClick={() => {
                P(!privateMode);
                reset(blank(), 4);
              }}
            >
              <EyeOff />
              隐私模式 · {privateMode ? "开" : "关"}
            </button>
            <p>
              切换时清空当前工作台。隐私模式不保存对局。普通模式在识别成功、上传下一张、新开局或点击保存时写入本机，最多
              30 局，不存原图。共用浏览器配置可见同一份历史。
            </p>
            <p>
              识别适配 16:9
              休整期截图，拍屏请先裁正。模型匹配把握较低时需手动确认，层数不等于激活状态。成长、转型和叠层依据特质标签近似评分。
            </p>
          </section>
        )}
        <footer>
          <a href="https://github.com/rnzfgm/StrongholdLab">GitHub ↗</a>
          <a href="https://prts.wiki/w/阿米娅">阿米娅立绘 © 鹰角网络</a>
          <Shield />
          本机处理 · 非官方玩家工具　
          <a href="https://prts.wiki/w/卫戍协议·规程/PRTS盟约记录">
            数据 PRTS · CC BY-NC-SA 4.0
          </a>
        </footer>
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);

// Avoid starting model downloads on metered connections in data saver mode.
if (!navigator.connection?.saveData) {
  window.addEventListener(
    "load",
    () => import("./scan").then((m) => m.warmModels()).catch(() => {}),
    { once: true },
  );
}
